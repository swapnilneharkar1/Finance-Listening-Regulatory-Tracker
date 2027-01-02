/**
 * treasury-docs.js — collects the documents for quarterly Treasury benchmarking
 * (runs in GitHub Actions after treasury.js, see .github/workflows/treasury.yml).
 *
 * For every company in treasury-sources.js, over the last `quarters` quarters:
 *   • Quarterly financial results and investor presentations, from the company's
 *     NSE announcements (BSE announcements as a fallback)
 *   • Key Information Documents (KIDs) / information memoranda of its debt issues, from
 *     NSE > Corporate Filings > Offer Documents > Debt
 * Each document is downloaded once, its text is saved under data/treasury/docs/<KEY>/ and
 * listed in data/treasury/docs/index.json. The VM's ai-treasury-extract.js then reads
 * those texts with Azure OpenAI and writes data/treasury/quarterly.json.
 * Only text is stored (no PDFs), and documents older than the quarter window are removed.
 *
 * Env: TREASURY_ONLY=BFL,CHOLA   limit to some companies
 *      TREASURY_DOCS_MAX=60      most new documents to download in one run (default 60)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const CONFIG = require('./treasury-sources');
const { pdfToPages } = require('./treasury-extract');
const { unzipPdfs } = require('./treasury');

const OUT = path.join(__dirname, '..', 'data', 'treasury', 'docs');
const INDEX = path.join(OUT, 'index.json');
const LOG = path.join(OUT, 'run-log.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const ONLY = (process.env.TREASURY_ONLY || '').split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
const MAX_NEW = +(process.env.TREASURY_DOCS_MAX || 60);
const MAX_KID_NEW = +(process.env.TREASURY_KIDS_MAX || 15);   // KID zips are large (up to ~40 MB): a batch per run
const YEARS = CONFIG.years || 5;
const QUARTERS = CONFIG.quarters || 8;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 12);
const log = { at: new Date().toISOString(), companies: {}, offerDocs: {} };

/* ── Periods ── */
// Quarter-end date -> label. Indian FY: Q1 Apr–Jun, Q2 Jul–Sep, Q3 Oct–Dec, Q4 Jan–Mar.
function periodOf(d) {
  const m = d.getUTCMonth() + 1, y = d.getUTCFullYear() % 100;
  const q = m <= 3 ? 4 : m <= 6 ? 1 : m <= 9 ? 2 : 3;
  const fy = m <= 3 ? y : y + 1;
  return `Q${q} FY${String(fy).padStart(2, '0')}`;
}
function quarterEndOnOrBefore(d) {
  const y = d.getUTCFullYear();
  const ends = [new Date(Date.UTC(y - 1, 11, 31)), new Date(Date.UTC(y, 2, 31)), new Date(Date.UTC(y, 5, 30)), new Date(Date.UTC(y, 8, 30)), new Date(Date.UTC(y, 11, 31))];
  return ends.filter(e => e <= d).pop();
}
function periodKey(p) { // sortable number: Q1 FY26 -> 261, FY26 -> 265
  const m = String(p).match(/(?:Q([1-4])\s*)?FY\s?(\d{2})/i);
  return m ? +m[2] * 10 + (m[1] ? +m[1] : 5) : 0;
}
function recentPeriods(n) {
  const out = []; let d = quarterEndOnOrBefore(new Date());
  for (let i = 0; i < n; i++) { out.push(periodOf(d)); d = quarterEndOnOrBefore(new Date(d.getTime() - 86400000)); }
  return out; // newest first
}
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
function parseAnyDate(s) {
  s = String(s || '');
  let m = s.match(/(\d{1,2})(?:st|nd|rd|th)?[\s\-.\/,]+([A-Za-z]{3,9})[\s\-.\/,]+(\d{4})/);
  if (m && MONTHS[m[2].slice(0, 3).toLowerCase()] != null) return new Date(Date.UTC(+m[3], MONTHS[m[2].slice(0, 3).toLowerCase()], +m[1]));
  m = s.match(/([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/);
  if (m && MONTHS[m[1].slice(0, 3).toLowerCase()] != null) return new Date(Date.UTC(+m[3], MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2]));
  m = s.match(/(\d{1,2})[\-.\/](\d{1,2})[\-.\/](\d{4})/);
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return null;
}
// "quarter ended September 30, 2026", "Q2 FY27", "Q2FY2027", "H1 FY27", "half year ended 30.09.2026"
function periodFromText(t) {
  const s = String(t || '');
  let m = s.match(/\b(Q[1-4]|H[12]|9M)\s*[-' ]?\s*FY\s*'?(?:20)?(\d{2})(?!\d)/i);
  if (m) {
    const tag = m[1].toUpperCase(), q = tag === 'H1' ? 2 : tag === 'H2' ? 4 : tag === '9M' ? 3 : +tag[1];
    return `Q${q} FY${m[2]}`;
  }
  m = s.match(/(?:quarter|period|half[\s-]*year|year|nine months|months)\s+end(?:ed|ing)\s+(?:on\s+)?([^\n;()]{6,30})/i)
    || s.match(/\bas\s+(?:on|at)\s+([^\n;()]{6,30})/i);
  if (m) {
    const d = parseAnyDate(m[1]);
    if (d && d.getUTCFullYear() > 2015) return periodOf(quarterEndOnOrBefore(new Date(d.getTime() + 86400000 * 3)));
  }
  return null;
}
// Results / presentations come out 3–8 weeks after the quarter: the quarter before the filing date
function periodFromFiling(d) { return d ? periodOf(quarterEndOnOrBefore(new Date(d.getTime() - 86400000 * 12))) : null; }

/* ── Browser session for NSE (NSE refuses plain requests from cloud servers) ── */
// NSE's site now answers on www.nseindia.in (nseindia.com redirects there). API calls are
// made from inside the page, to the page's own address, so cookies and origin match.
let _browser = null, _page = null, _origin = 'https://www.nseindia.in';
const NSE_API_RE = /nseindia\.(?:com|in)\/api\//i;
async function nsePage() {
  if (_page) return _page;
  const puppeteer = require('puppeteer');
  _browser = await puppeteer.launch({ headless: 'new', executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined, args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] });
  _page = await _browser.newPage();
  await _page.setUserAgent(UA);
  for (const start of ['https://www.nseindia.in/companies-listing/corporate-filings-announcements', 'https://www.nseindia.com/companies-listing/corporate-filings-announcements']) {
    const resp = await _page.goto(start, { waitUntil: 'networkidle2', timeout: 60000 }).catch(e => { log.nse = (log.nse || []).concat(`open ${start}: ${e.message}`); return null; });
    const status = resp ? resp.status() : 0;
    log.nse = (log.nse || []).concat(`open ${start}: HTTP ${status} -> ${_page.url()}`);
    if (status && status < 400) { _origin = new URL(_page.url()).origin; break; }
  }
  console.log(`NSE session: ${_origin} (${(log.nse || []).slice(-1)[0]})`);
  return _page;
}
async function nseJson(apiPath) {
  const page = await nsePage();
  const rel = apiPath.startsWith('http') ? (() => { const u = new URL(apiPath); return u.pathname + u.search; })() : apiPath;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const j = await page.evaluate(async u => {
        const r = await fetch(u, { credentials: 'include', headers: { Accept: 'application/json' } });
        if (!r.ok) return { __status: r.status };
        const t = await r.text();
        try { return JSON.parse(t); } catch (e) { return { __status: 'not JSON: ' + t.slice(0, 80) }; }
      }, rel);
      if (j && j.__status) { log.nseApi = (log.nseApi || []).concat(`${rel.slice(0, 90)} -> ${j.__status}`).slice(-40); if (attempt < 3) { await sleep(2500); continue; } }
      return j;
    } catch (e) { log.nseApi = (log.nseApi || []).concat(`${rel.slice(0, 90)} -> ${e.message.slice(0, 80)}`).slice(-40); await sleep(3000); }
  }
  return null;
}
const ddmmyyyy = d => `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`;

/* ── Announcements: results + investor presentations ── */
const IP_RE = /investor\s*presentation|earnings\s*presentation|analysts?\s*(?:\/\s*investors?\s*)?(?:meet\s*)?presentation|investor\s*(?:deck|update)|earnings\s*update|presentation\s*(?:on|for)\s*(?:the\s*)?financial\s*results/i;
const RES_RE = /financial\s*results?|results?\s*for\s*the\s*(?:quarter|half|year|period)/i;
const NOT_RES = /newspaper|publication|advertis|intimation\s+of\s+(?:board|date)|trading\s*window|record\s*date|schedule\s*of\s*(?:analyst|investor)\s*meet|conference\s*call|audio|transcript|monitoring\s*agency/i;

async function nseAnnouncements(symbol, from, to) {
  const out = [];
  // NSE answers best for ranges up to about a year: ask year by year
  for (let end = new Date(to); end > from; end = new Date(end.getTime() - 365 * 86400000)) {
    const start = new Date(Math.max(from.getTime(), end.getTime() - 364 * 86400000));
    const j = await nseJson(`/api/corporate-announcements?index=equities&symbol=${encodeURIComponent(symbol)}&from_date=${ddmmyyyy(start)}&to_date=${ddmmyyyy(end)}`);
    const rows = Array.isArray(j) ? j : Array.isArray(j && j.data) ? j.data : [];
    if (!rows.length && j && j.__status) console.log(`   NSE announcements: ${j.__status}`);
    for (const r of rows) {
      const url = r.attchmntFile || r.attachment || '';
      if (!/^https?:/.test(url)) continue;
      out.push({ url, text: `${r.desc || ''} ${r.attchmntText || ''} ${r.subject || ''}`.replace(/\s+/g, ' ').trim(), date: parseAnyDate(r.an_dt || r.sort_date || r.dt), via: 'NSE' });
    }
    await sleep(1200);
  }
  return out;
}

async function bseAnnouncements(code, from, to) {
  const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
  const out = [];
  for (let pageNo = 1; pageNo <= 15; pageNo++) {
    const api = `https://api.bseindia.com/BseIndiaAPI/api/AnnSubCategoryGetData/w?pageno=${pageNo}&strCat=-1&strPrevDate=${ymd(from)}&strScrip=${code}&strSearch=P&strToDate=${ymd(to)}&strType=C&subcategory=-1`;
    let j = null;
    try {
      const r = await fetch(api, { headers: { 'User-Agent': UA, Accept: 'application/json', Referer: 'https://www.bseindia.com/', Origin: 'https://www.bseindia.com' }, signal: AbortSignal.timeout(30000) });
      if (r.ok) j = await r.json(); else if (pageNo === 1) console.log(`   BSE announcements: HTTP ${r.status}`);
    } catch (e) { if (pageNo === 1) console.log(`   BSE announcements: ${e.message}`); }
    const rows = (j && j.Table) || [];
    if (!rows.length) break;
    for (const r of rows) {
      if (!r.ATTACHMENTNAME) continue;
      out.push({ url: `https://www.bseindia.com/xml-data/corpfiling/AttachLive/${r.ATTACHMENTNAME}`, text: `${r.NEWSSUB || ''} ${r.HEADLINE || ''} ${r.SUBCATNAME || ''}`.replace(/\s+/g, ' ').trim(), date: parseAnyDate(r.NEWS_DT || r.DT_TM), via: 'BSE' });
    }
    await sleep(800);
  }
  return out;
}

function classify(a) {
  if (IP_RE.test(a.text)) return 'presentation';
  if (RES_RE.test(a.text) && !NOT_RES.test(a.text)) return 'results';
  return null;
}

/* ── Debt offer documents (KIDs) ── */
// The page's data API isn't documented: open the page as a browser would, switch to the
// "Debt" view and keep every JSON answer that lists documents. The API addresses seen are
// written to the run log, so they can be pinned later if the page changes.
let _offerDocs = null;
async function offerDocs() {
  if (_offerDocs) return _offerDocs;
  const docs = [], apis = new Set();
  // NSE's own data address for the Debt tab (seen in the run log: /api/corporates/offerdocs?index=…)
  try {
    const to = new Date(), windows = [];
    // every quarter in the quarter window (their KIDs give each quarter-end's borrowing split) …
    for (let i = 0; i < Math.ceil(QUARTERS * 92 / 91) + 1; i++) {
      const end = new Date(to.getTime() - i * 91 * 86400000);
      windows.push([new Date(end.getTime() - 90 * 86400000), end]);
    }
    // … and, for older financial years, the months after each 31 March (KIDs then carry year-end figures)
    for (let y = 1; y <= YEARS; y++) {
      const fyEnd = to.getUTCFullYear() - y + (to.getUTCMonth() >= 3 ? 1 : 0);
      const a = new Date(Date.UTC(fyEnd, 3, 15)), b = new Date(Date.UTC(fyEnd, 8, 30));
      if (b < new Date(to.getTime() - (QUARTERS * 92 + 92) * 86400000)) windows.push([a, b]);
    }
    for (const [start, end] of windows) {
      const api = `/api/corporates/offerdocs?index=debt&from_date=${ddmmyyyy(start)}&to_date=${ddmmyyyy(end)}`;
      const found = docsFromJson(await nseJson(api));
      if (found.length) { apis.add(api); docs.push(...found); }
      await sleep(1000);
    }
  } catch (e) { log.offerDocsDirect = e.message; }
  if (docs.length) {
    log.offerDocs = { direct: true, apis: [...apis], documents: docs.length };
    const seen = new Set();
    return (_offerDocs = docs.filter(d => !seen.has(d.url) && seen.add(d.url)));
  }
  try {
    const page = await nsePage();
    const grab = async resp => {
      try {
        const u = resp.url();
        if (!NSE_API_RE.test(u)) return;
        log.offerApis = (log.offerApis || []).concat(`${u.slice(0, 160)} -> ${resp.status()}`).slice(-30);
        if (!/json/i.test(resp.headers()['content-type'] || '')) return;
        const j = await resp.json();
        if (/index=(equities|sme)\b/i.test(u)) return;           // equity / SME prospectuses are not KIDs
        const found = docsFromJson(j);
        if (found.length) { apis.add(u); docs.push(...found); }
      } catch (e) { /* not JSON */ }
    };
    page.on('response', grab);
    await page.goto(`${_origin}/companies-listing/corporate-filings-offer-documents`, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
    await sleep(2500);
    // switch to "Debt"
    const clicked = await page.evaluate(() => {
      const els = [...document.querySelectorAll('a, button, li, label, span, div[role="tab"], input[type="radio"]')];
      const el = els.find(e => /^\s*debt\s*$/i.test(e.textContent || e.value || '') && e.offsetParent !== null);
      if (el) { el.click(); return true; }
      return false;
    });
    await sleep(6000);
    // widen the date range of every captured API call to the quarter window
    const from = new Date(Date.now() - (QUARTERS * 92 + 30) * 86400000), to = new Date();
    for (const u of [...apis]) {
      if (!/from_?date|fromDate/i.test(u) || /index=(equities|sme)\b/i.test(u)) continue;
      const wide = u.replace(/(from_?date|fromDate)=[^&]*/i, `$1=${ddmmyyyy(from)}`).replace(/(to_?date|toDate)=[^&]*/i, `$1=${ddmmyyyy(to)}`);
      const j = await nseJson(wide);
      const found = docsFromJson(j);
      if (found.length) { apis.add(wide); docs.push(...found); }
    }
    page.off('response', grab);
    log.offerDocs = { clickedDebt: clicked, apis: [...apis], documents: docs.length };
  } catch (e) {
    log.offerDocs = { error: e.message };
  }
  const seen = new Set();
  _offerDocs = docs.filter(d => !seen.has(d.url) && seen.add(d.url));
  return _offerDocs;
}
function docsFromJson(j) {
  const out = [];
  const walk = v => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    const vals = Object.values(v);
    const url = vals.find(x => typeof x === 'string' && /^https?:\/\/.+\.(pdf|zip)(\?|$)/i.test(x));
    if (url) {
      const text = vals.filter(x => typeof x === 'string' && x !== url).join(' | ');
      const date = vals.map(x => typeof x === 'string' ? parseAnyDate(x) : null).filter(Boolean).sort((a, b) => b - a)[0] || null;
      out.push({ url, text, date, via: 'NSE offer documents' });
    }
    vals.forEach(x => { if (x && typeof x === 'object') walk(x); });
  };
  walk(j);
  return out;
}

/* ── Download + text ── */
async function download(url) {
  const asPdfs = buf => {
    if (!buf || buf.length < 5) return null;
    if (buf.slice(0, 5).toString() === '%PDF-') return [{ name: url.split('/').pop(), pdf: buf }];
    if (buf.slice(0, 2).toString() === 'PK') { const p = unzipPdfs(buf); return p.length ? p : null; }
    return null;
  };
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/pdf,*/*', Referer: new URL(url).origin + '/' }, signal: AbortSignal.timeout(180000) });
    if (r.ok) { const got = asPdfs(Buffer.from(await r.arrayBuffer())); if (got) return got; }
  } catch (e) { /* browser next */ }
  try {
    const page = await nsePage();
    const b64 = await page.evaluate(async u => {
      const r = await fetch(u, { credentials: 'include' }); if (!r.ok) return null;
      const a = new Uint8Array(await r.arrayBuffer()); let s = '';
      for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
      return btoa(s);
    }, url);
    if (b64) return asPdfs(Buffer.from(b64, 'base64'));
  } catch (e) { /* give up */ }
  return null;
}

// KIDs run to hundreds of pages: keep only the pages about borrowings, lenders, maturities
const KID_PAGE_RE = /\bISIN\b|INE[0-9A-Z]{9}|holders?|foreign\s+portfolio|\bFPI\b|\bFII\b|borrowing|lender|debenture|\bNCDs?\b|commercial\s*paper|term\s*loan|cash\s*credit|working\s*capital\s*demand|\bECBs?\b|external\s*commercial|sub-?ordinated|perpetual|maturity\s*(?:profile|pattern)|asset\s*liability|\bALM\b|outstanding|securiti[sz]ation|top\s*(?:ten|10)\s*(?:lenders|holders|debt)|cost\s*of\s*(?:funds|borrowing)|investments?/i;
// A debt filing on NSE is a zip of several PDFs, e.g. "BFL ALM Sept 2026", "BFL Q2 Unaudited
// Financials", "BFL CP Disclosure Document", "BFL_GID Series 291 with Annexure", "CP Reval".
// Most useful first, each with its own page budget, so a 500-page GID can't crowd out the ALM.
const FILE_PRIORITY = [
  [/\balm\b|asset[\s_-]*liability/i, 30],
  [/financ|result|balance[\s_-]*sheet|unaudited|audited/i, 40],
  [/disclosure|kid|key[\s_-]*info|placement|memorandum|\bim\b|shelf|tranche/i, 40],
  [/gid|general[\s_-]*info/i, 130],         // lender and facility tables can run over many pages
  [/./, 15],                              // anything else (e.g. CP revaluation), a little
];
async function toText(pdfs, type) {
  const files = pdfs.map(f => ({ ...f, rank: FILE_PRIORITY.findIndex(([re]) => re.test(f.name || '')) }))
    .sort((a, b) => a.rank - b.rank);
  const keep = []; let total = 0, n = 0;
  for (const f of files) {
    let pages;
    try { pages = await pdfToPages(f.pdf); } catch (e) { keep.push({ page: ++n, text: `[${f.name}: could not be read: ${e.message.slice(0, 80)}]`, file: f.name }); continue; }
    total += pages.length;
    const budget = type === 'kid' ? FILE_PRIORITY[f.rank][1] : type === 'presentation' ? 70 : 45;
    let used = 0;
    pages.forEach((lines, i) => {
      n++;
      const t = (Array.isArray(lines) ? lines.join('\n') : String(lines || '')).replace(/[ \t]+/g, ' ').trim();
      if (!t || used >= budget) return;
      // ALM and results files are short and all relevant; long documents: borrowing pages only
      if (type === 'kid' && f.rank >= 2 && !KID_PAGE_RE.test(t)) return;
      keep.push({ page: n, text: (i === 0 ? `[File: ${f.name}]\n` : '') + t, file: f.name });
      used++;
    });
  }
  return { pages: total, kept: keep, files: files.map(f => f.name) };
}

/* Investor presentations often draw the borrowing mix as a chart, so its numbers are not in the
   text. The slides that may hold it (pages about borrowings, and picture-only slides) are saved
   as small images for the VM reader, which reads them with the AI model. Needs pdftoppm
   (poppler-utils, installed by the workflow); skipped quietly without it. */
const { execFileSync } = require('child_process');
const SLIDE_RE = /borrow|funding|liabilit|\bNCDs?\b|debenture|commercial\s*paper|\bECBs?\b|bank\s*loans?|term\s*loans?|securiti[sz]ation|cost\s*of\s*funds|diversif/i;
const MAX_SLIDES = 6, MAX_SLIDE_BACKFILL = +(process.env.TREASURY_SLIDE_BACKFILL || 40);
let HAVE_PDFTOPPM = null;
function pdftoppmOk() {
  if (HAVE_PDFTOPPM == null) { try { execFileSync('pdftoppm', ['-v'], { stdio: 'ignore' }); HAVE_PDFTOPPM = true; } catch (e) { HAVE_PDFTOPPM = false; } }
  return HAVE_PDFTOPPM;
}
async function slideImages(pdfs, key, id) {
  if (!pdftoppmOk()) return [];
  const out = [];
  for (const f of pdfs) {
    let pages; try { pages = await pdfToPages(f.pdf); } catch (e) { continue; }
    const txt = pages.map(l => (Array.isArray(l) ? l.join(' ') : String(l || '')).replace(/\s+/g, ' ').trim());
    const words = txt.map(t => t.length);
    // pages about borrowings first, then picture-only slides (little text); the cover and last pages skipped
    const cand = [...txt.map((t, i) => ({ i, score: SLIDE_RE.test(t) ? 2 + (/borrow|funding|liabilit/i.test(t) ? 1 : 0) : words[i] < 120 && i > 0 && i < txt.length - 1 ? 1 : 0 }))]
      .filter(x => x.score).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, MAX_SLIDES);
    if (!cand.length) continue;
    const tmp = path.join(require('os').tmpdir(), `tpb_${id}.pdf`);
    fs.writeFileSync(tmp, f.pdf);
    fs.mkdirSync(path.join(OUT, key, 'img'), { recursive: true });
    for (const { i } of cand.sort((a, b) => a.i - b.i)) {
      const base = path.join(OUT, key, 'img', `${id}_p${i + 1}`);
      try {
        execFileSync('pdftoppm', ['-f', String(i + 1), '-l', String(i + 1), '-r', '96', '-jpeg', '-jpegopt', 'quality=60', '-singlefile', tmp, base], { stdio: 'ignore', timeout: 60000 });
        if (fs.existsSync(base + '.jpg')) out.push({ page: i + 1, file: path.relative(OUT, base + '.jpg').split(path.sep).join('/') });
      } catch (e) { /* skip this slide */ }
    }
    fs.rmSync(tmp, { force: true });
    break;   // a deck is one PDF
  }
  return out;
}

/* ── Main ── */
async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const index = fs.existsSync(INDEX) ? JSON.parse(fs.readFileSync(INDEX, 'utf8')) : { docs: [] };
  const have = new Set(index.docs.map(d => d.url));
  const window = recentPeriods(QUARTERS);         // newest first
  const oldestKey = periodKey(window[window.length - 1]);
  const from = new Date(Date.now() - (QUARTERS * 92 + 75) * 86400000), to = new Date();
  let downloaded = 0, kidsDownloaded = 0;

  const companies = CONFIG.companies.filter(c => !ONLY.length || ONLY.includes(c.key));
  const offer = await offerDocs();
  console.log(`NSE debt offer documents: ${offer.length} found` + (log.offerDocs.apis ? ` via ${log.offerDocs.apis.length} API call(s)` : ''));

  for (const co of companies) {
    const L = log.companies[co.key] = { results: 0, presentations: 0, kids: 0, new: 0, notes: [] };
    console.log(`\n== ${co.name}`);
    let ann = co.nse ? await nseAnnouncements(co.nse, from, to).catch(e => { L.notes.push('NSE: ' + e.message); return []; }) : [];
    if (!ann.length && co.bse) { ann = await bseAnnouncements(co.bse, from, to); if (ann.length) L.notes.push('used BSE announcements (NSE gave none)'); }
    console.log(`   announcements: ${ann.length}`);

    // one results + one presentation per quarter (the latest filing wins: a revised deck replaces the first)
    const wanted = new Map();
    for (const a of ann.sort((x, y) => (x.date || 0) - (y.date || 0))) {
      const type = classify(a); if (!type) continue;
      const period = periodFromText(a.text) || periodFromFiling(a.date);
      if (!period || periodKey(period) < oldestKey) continue;
      wanted.set(`${type}|${period}`, { ...a, type, period });
    }
    // KIDs for this issuer: one per quarter filed in (its borrowing tables are "as on" the quarter
    // before), so every quarter and every year-end gets an instrument split. NCD / GID documents
    // first: they carry the full borrowing and lender tables; CP documents otherwise.
    if (co.issuer) {
      const re = new RegExp(co.issuer, 'i');
      const mine = offer.filter(d => re.test(d.text) && !/housing/i.test(d.text) && d.date);
      const rank = d => /\bNCD|GID|general\s+info|debenture|bond/i.test(d.text + ' ' + d.url) ? 0 : /\bCP\b|commercial/i.test(d.text + ' ' + d.url) ? 1 : 2;
      const bySlot = new Map();
      for (const d of mine) {
        const slot = periodFromFiling(d.date);
        const cur = bySlot.get(slot);
        if (!cur || rank(d) < rank(cur) || (rank(d) === rank(cur) && d.date > cur.date)) bySlot.set(slot, d);
      }
      for (const [slot, d] of bySlot) wanted.set(`kid|${d.url}`, { ...d, type: 'kid', period: slot });
    }

    for (const d of wanted.values()) {
      L[d.type === 'kid' ? 'kids' : d.type === 'results' ? 'results' : 'presentations']++;
      if (have.has(d.url)) continue;
      if (d.type === 'kid' ? kidsDownloaded >= MAX_KID_NEW : downloaded >= MAX_NEW) { if (!L.notes.includes('download limit reached; rest next run')) L.notes.push('download limit reached; rest next run'); continue; }
      const pdfs = await download(d.url);
      if (d.type === 'kid') kidsDownloaded++; else downloaded++;
      if (!pdfs) { L.notes.push(`could not download ${d.type} ${d.period}: ${d.url}`); continue; }
      let txt;
      try { txt = await toText(pdfs, d.type); } catch (e) { L.notes.push(`could not read ${d.type} ${d.period}: ${e.message}`); continue; }
      if (!txt.kept.length) { L.notes.push(`no text in ${d.type} ${d.period} (scanned?)`); continue; }
      // KIDs say which date their borrowing tables are "as on": use that as the period
      const period = d.type === 'kid' ? (periodFromText(txt.kept.map(p => p.text).join('\n').slice(0, 60000)) || d.period) : d.period;
      const id = sha(d.url);
      const rel = `${co.key}/${period.replace(' ', '_')}__${d.type}__${id}.txt`;
      fs.mkdirSync(path.join(OUT, co.key), { recursive: true });
      const header = `Company: ${co.name}\nType: ${d.type}\nPeriod: ${period}\nFiled: ${d.date ? d.date.toISOString().slice(0, 10) : ''}\nSource: ${d.url}\nTitle: ${d.text.slice(0, 300)}\nFiles: ${(txt.files || []).join(' | ')}\nPages in document: ${txt.pages}\n`;
      fs.writeFileSync(path.join(OUT, rel), header + txt.kept.map(p => `\n=== Page ${p.page} ===\n${p.text}`).join('\n'));
      const images = d.type === 'presentation' ? await slideImages(pdfs, co.key, id) : [];
      index.docs.push({ key: co.key, type: d.type, period, filed: d.date ? d.date.toISOString().slice(0, 10) : null, url: d.url, via: d.via, title: d.text.slice(0, 200), file: rel, id, pages: txt.pages, kept: txt.kept.length, added: new Date().toISOString(),
        ...(d.type === 'presentation' ? { images, images_v: 1 } : {}) });
      have.add(d.url); L.new++;
      console.log(`   + ${d.type} ${period} (${txt.kept.length}/${txt.pages} pages)`);
      await sleep(800);
    }
  }

  // slide images for presentations collected before slides were saved
  if (pdftoppmOk()) {
    let n = 0;
    for (const d of index.docs.filter(x => x.type === 'presentation' && !x.images_v && periodKey(x.period) >= oldestKey)) {
      if (n >= MAX_SLIDE_BACKFILL) { console.log('   slide images: rest next run'); break; }
      const pdfs = await download(d.url); n++;
      if (!pdfs) continue;
      d.images = await slideImages(pdfs, d.key, d.id); d.images_v = 1;
      if (d.images.length) d.added = new Date().toISOString();   // the VM reader reads the deck again, with its slides
      console.log(`   slides ${d.key} ${d.period}: ${d.images.length}`);
      await sleep(500);
    }
  } else console.log('   (pdftoppm not installed: presentation slides not saved)');

  // keep the quarter window only; KIDs: the 2 latest per company
  const keepDocs = [];
  // equity prospectuses picked up by mistake earlier (equity ISINs end in 01…, debt docs live under /content/debt/)
  const isDebt = d => /\/content\/debt\/|(?:^|[_\/])(?:CP|NCD|CD)_|INE\w{5}[0-9A-Z]\w{3}/i.test(d.url) && !/prospectus|DRHP|RHP|\/FP_/i.test(d.url + ' ' + d.title);
  for (const d of index.docs.filter(x => x.type !== 'kid' || isDebt(x))) {
    if (d.type === 'kid') {
      const samePeriod = index.docs.filter(x => x.key === d.key && x.type === 'kid' && isDebt(x) && x.period === d.period).sort((a, b) => String(b.filed).localeCompare(String(a.filed)));
      const inWindow = periodKey(d.period) >= oldestKey || (/^Q4 /.test(d.period) && periodKey(d.period) >= periodKey(window[0]) - YEARS * 10 - 1);
      if (inWindow && samePeriod[0] === d) keepDocs.push(d); else fs.rmSync(path.join(OUT, d.file), { force: true });
    } else if (d.type === 'annual' || d.type === 'annual_consol') keepDocs.push(d);          // annual-report notes: kept with their year (treasury.js manages them)
    else if (periodKey(d.period) >= oldestKey) keepDocs.push(d);
    else { fs.rmSync(path.join(OUT, d.file), { force: true }); for (const im of d.images || []) fs.rmSync(path.join(OUT, im.file), { force: true }); }
  }
  for (const d of index.docs) if (d.type === 'kid' && !isDebt(d)) fs.rmSync(path.join(OUT, d.file), { force: true });
  index.docs = keepDocs.sort((a, b) => a.key.localeCompare(b.key) || periodKey(b.period) - periodKey(a.period));
  index.generated_at = new Date().toISOString();
  index.quarters = window;
  fs.writeFileSync(INDEX, JSON.stringify(index, null, 2));
  fs.writeFileSync(LOG, JSON.stringify(log, null, 2));
  console.log(`\nDone: ${downloaded} downloaded this run, ${index.docs.length} documents kept.`);
  if (_browser) await _browser.close();
}

if (require.main === module) main().catch(async e => { console.error(e); if (_browser) await _browser.close(); process.exit(1); });
module.exports = { periodOf, periodKey, periodFromText, periodFromFiling, parseAnyDate, classify, docsFromJson, recentPeriods };
