/**
 * treasury-quarterly.js — puts the quarterly figures (data/treasury/quarterly.json, read from
 * results, investor presentations and KIDs by the VM's ai-treasury-extract.js) and Treasury's
 * own corrections (portal store, "treasury_overrides") into the benchmark built by treasury.js.
 *
 *   • every company gets `quarterly`: the last quarters' borrowing mix (by instrument and by
 *     lender category), investment mix, cost of funds, top lenders and maturity profile
 *   • a March quarter ("Q4 FY26") is also the financial-year-end position: where it has an
 *     instrument split, it replaces the annual-report figures for that year (FY26), which
 *     often could only be read as balance-sheet totals
 *   • corrections typed in by Treasury win over everything, for annual and quarterly figures
 * Priority on the dashboards: Treasury correction > results / presentation / KID > annual report.
 */
'use strict';

const periodKey = p => { const m = String(p).match(/(?:Q([1-4])\s*)?FY\s?(\d{2})/i); return m ? +m[2] * 10 + (m[1] ? +m[1] : 5) : 0; };
const fyOfQ4 = p => { const m = String(p).match(/^Q4\s*FY(\d{2})$/i); return m ? 'FY' + m[1] : null; };
const TYPE_NAME = { results: 'financial results', presentation: 'investor presentation', kid: 'KID' };

function mixOf(amounts, periods, total, cats) {
  const a = {}, s = {};
  const used = cats.filter(c => periods.some(p => (amounts[c] || {})[p]));
  for (const c of used) { a[c] = {}; s[c] = {}; for (const p of periods) { a[c][p] = (amounts[c] || {})[p] || 0; s[c][p] = total[p] ? a[c][p] / total[p] : null; } }
  return { categories: used, amounts: a, shares: s };
}

// amounts by category + reported total -> totals that add up (unexplained remainder shown as "not split")
function settle(amounts, reported, notSplit) {
  const sum = Object.values(amounts).reduce((x, v) => x + (v || 0), 0);
  if (reported == null) return { amounts, total: sum || null };
  // parts far larger than the stated total = a unit mix-up (₹ lakh vs crore) or double counting: keep the total only
  if (sum > reported * 1.15) return { amounts: notSplit ? { [notSplit]: reported } : {}, total: reported, rejected: true };
  if (sum > reported * 1.02) return { amounts, total: sum };     // a little larger: trust the parts
  const rest = reported - sum;
  if (rest > reported * 0.02 && notSplit) amounts = { ...amounts, [notSplit]: rest };
  return { amounts, total: reported };
}

function buildQuarterly(qc, cats, limit) {
  const periods = Object.keys(qc.periods || {}).filter(p => /^Q[1-4] FY\d{2}$/.test(p)).sort((a, b) => periodKey(a) - periodKey(b)).slice(-limit);
  const b = { total: {}, amounts: {}, cost: {}, finance_cost: {} }, l = { total: {}, amounts: {} }, i = { total: {}, amounts: {} };
  const detail = {}, sources = {};
  for (const p of periods) {
    const x = qc.periods[p], bo = x.borrowing || {};
    const inst = Object.fromEntries(Object.entries(bo.instruments || {}).map(([k, v]) => [k, v.v]));
    const st = settle(inst, bo.total, 'Borrowings (not split)');
    if (st.total) {
      b.total[p] = st.total;
      for (const [k, v] of Object.entries(st.amounts)) (b.amounts[k] = b.amounts[k] || {})[p] = v;
    }
    if (bo.cost_of_funds != null) b.cost[p] = bo.cost_of_funds;
    if (bo.finance_cost != null) b.finance_cost[p] = bo.finance_cost;
    const lend = Object.fromEntries(Object.entries(bo.lenders || {}).map(([k, v]) => [k, v.v]));
    const ls = settle(lend, Object.keys(lend).length ? bo.total : null, 'Others');
    if (ls.total && Object.keys(lend).length) { l.total[p] = ls.total; for (const [k, v] of Object.entries(ls.amounts)) (l.amounts[k] = l.amounts[k] || {})[p] = v; }
    const inv = x.investments || {}, icat = Object.fromEntries(Object.entries(inv.categories || {}).map(([k, v]) => [k, v.v]));
    const is = settle(icat, inv.total, 'Other investments');
    if (is.total) { i.total[p] = is.total; for (const [k, v] of Object.entries(is.amounts)) (i.amounts[k] = i.amounts[k] || {})[p] = v; }
    if ((bo.top_lenders || []).length || (bo.maturity || []).length || bo.lists) {
      detail[p] = {
        lists: bo.lists || null,
        top_lenders: (bo.top_lenders || []).map(t => ({ name: t.name, instrument: t.instrument, amount: t.amount ? t.amount.v : (t.share && bo.total ? t.share.v * bo.total : null), share: t.share ? t.share.v : (t.amount && bo.total ? t.amount.v / bo.total : null) })),
        maturity: (bo.maturity || []).map(m => ({ bucket: m.bucket, amount: m.amount ? m.amount.v : (m.share && bo.total ? m.share.v * bo.total : null), share: m.share ? m.share.v : (m.amount && bo.total ? m.amount.v / bo.total : null) })),
        as_of: x.as_of,
      };
    }
    sources[p] = { as_of: x.as_of, fields: Object.fromEntries(Object.entries(x.sources || {}).map(([k, v]) => [k, `${TYPE_NAME[v.type] || v.type}${v.filed ? ' filed ' + v.filed : ''}`])),
                   documents: (x.documents || []).map(d => ({ type: TYPE_NAME[d.type] || d.type, url: d.url, filed: d.filed, notes: d.notes })) };
  }
  const bp = periods.filter(p => b.total[p] != null), lp = periods.filter(p => l.total[p] != null), ip = periods.filter(p => i.total[p] != null);
  return {
    periods,
    borrowing: { periods: bp, total: b.total, mix: mixOf(b.amounts, bp, b.total, [...new Set([...cats.borrowing, 'Borrowings (not split)'])]), cost: b.cost, finance_cost: b.finance_cost },
    lenders: lp.length ? { periods: lp, total: l.total, mix: mixOf(l.amounts, lp, l.total, cats.lenders) } : null,
    investments: ip.length ? { periods: ip, total: i.total, mix: mixOf(i.amounts, ip, i.total, [...new Set([...cats.investments, 'Other investments'])]) } : null,
    detail, sources,
  };
}

// Replace a financial year's annual-report split with the March-quarter split
// Fill a financial year's split from the March quarter's documents (results, presentation, KID).
// The annual report's audited total stays; only the split is taken from the quarterly documents,
// and only when it explains more of the total than the annual report's own notes did. Anything
// still unexplained stays visible as "not split".
function overlayYear(c, fy, q, part, cats, mixFn, label) {
  const src = part === 'borrowing' ? q.borrowing : q.investments;
  const qp = fy.replace(/^FY/, 'Q4 FY');
  if (!src || src.total[qp] == null) return false;
  const isNS = k => /not split|^Other /.test(k);
  const cs = src.mix.categories.filter(k => src.mix.amounts[k][qp] && !isNS(k));
  if (cs.length < 2) return false;
  let book = part === 'borrowing' ? c.borrowing : c.investments;
  if (!book) { book = c.investments = { years: [], rows: [], total: {}, mix: null }; }
  const total = book.total[fy] != null ? book.total[fy] : src.total[qp];
  const qSplit = cs.reduce((a, k) => a + src.mix.amounts[k][qp], 0);
  if (qSplit > total * 1.05) return false;                              // doesn't fit the audited total
  const arSplit = book.rows.filter(r => r.values[fy] != null && !isNS(r.category || '')).reduce((a, r) => a + r.values[fy], 0);
  if (book.total[fy] != null && qSplit <= arSplit + total * 0.02) return false;   // annual report already as good
  book.rows = book.rows.map(r => { const v = { ...r.values }, pg = { ...(r.pages || {}) }; delete v[fy]; delete pg[fy]; return { ...r, values: v, pages: pg }; }).filter(r => Object.keys(r.values).length);
  for (const k of cs) book.rows.push({ label: `${k} (${label})`, category: k, values: { [fy]: src.mix.amounts[k][qp] }, pages: {} });
  const rest = total - qSplit;
  if (rest > total * 0.005) book.rows.push({ label: `${part === 'borrowing' ? 'Borrowings' : 'Investments'} not split in the filings`, category: part === 'borrowing' ? 'Borrowings (not split)' : 'Other investments', values: { [fy]: rest }, pages: {} });
  book.total[fy] = total;
  if (!book.years.includes(fy)) book.years = [...book.years, fy].sort((a, b) => periodKey(a) - periodKey(b));
  book.mix = mixFn(book.rows, book.years, book.total, cats);
  return true;
}

/* ── Annual-report notes read on the VM (quarterly.json → periods["FY26"].annual) ──
   Each section (debt securities, borrowings, deposits, subordinated, investments) is used only
   if its lines add up to the note's printed total (±1.5%); the lines keep the report's wording. */
const B_RULES = [
  [/external\s+commercial\s+bond|senior\s+secured\s+note|dollar\s+(senior|bond)|\busd\b.*(note|bond)|masala/i, 'ECB bonds'],
  [/commercial\s+paper/i, 'Commercial paper'],
  [/unsecured.*(ncd|debenture)|(ncd|debenture).*unsecured/i, 'Unsecured NCDs'],
  [/subordinat|perpetual|tier\s*ii/i, 'Subordinated debt'],
  [/compulsorily\s+convertible|\bccd\b/i, 'Other borrowings'],
  [/secured.*(ncd|debenture)|\bncds?\b|non[\s-]*convertible|debenture|bond/i, 'Secured NCDs'],
  [/external\s+commercial\s+borrowing|\becb\b/i, 'ECB loans'],
  [/securiti[sz]/i, 'Securitisation'],
  [/\brepo\b|repurchase|treps|cblo|csgl|tri[\s-]*party|tri-?party/i, 'Repo, TREPS & CBLO'],
  [/cash\s+credit|wcdl|working\s+capital|overdraft/i, 'Cash credit & WCDL'],
  [/deposit/i, 'Deposits'],
  [/national\s+housing|\bnhb\b|financial\s+institution|refinance|sidbi|nabard|corporates?\b|mudra/i, 'FI & NHB loans'],
  [/term\s+loan|from\s+banks?|bank\s+loan/i, 'Bank term loans'],
];
const I_RULES = [
  [/treasury\s+bill|t[\s-]*bill/i, 'Treasury bills'], [/\bstrips?\b/i, 'STRIPS'], [/government\s+sec|g[\s-]*sec|state\s+development|sdl/i, 'Government securities'],
  [/mutual\s+fund/i, 'Mutual funds'], [/certificates?\s+of\s+deposit/i, 'Certificates of deposit'], [/commercial\s+paper/i, 'Commercial paper'],
  [/pass\s+through|\bptcs?\b/i, 'PTCs'], [/treps|repo|tri[\s-]*party/i, 'TREPS & repo'], [/fixed\s+deposit|term\s+deposit/i, 'Fixed deposits'],
  [/subsidiar|associate|joint\s+venture|limited|ltd\b|private/i, 'Subsidiaries, associates & JVs'],
  [/bond|ncd|debenture|convertible\s+note|market\s+linked|debt\s+securit/i, 'Bonds & NCDs'], [/equity|ccps|cccps|share|invit|reit/i, 'Equity'],
];
const catOf = (label, rules, dflt) => { for (const [re, k] of rules) if (re.test(label)) return k; return dflt; };
const SECTION_NAME = { debt_securities: 'Debt Securities', borrowings: 'Borrowings (other than debt securities)', deposits: 'Deposits', subordinated: 'Subordinated Liabilities' };
const sectionKeyOfCat = cat => /NCDs|Commercial paper|ECB bonds|Debt securities/.test(cat) ? 'debt_securities' : cat === 'Deposits' ? 'deposits' : cat === 'Subordinated debt' ? 'subordinated' : 'borrowings';

function applyAnnualNotes(c, qc, cats, mixFn) {
  const done = [];
  for (const [fy, per] of Object.entries((qc && qc.periods) || {})) {
    if (!/^FY\d{2}$/.test(fy) || !per.annual) continue;
    const { lines, section_totals: st = {}, url } = per.annual;
    const ok = sec => {
      const all = lines.filter(l => l.section === sec), t = st[sec] && st[sec].v;
      if (!all.length || !t) return null;
      return pickLines(all, t);
    };
    const label = `${fy} annual report, note`;
    // borrowings
    const secs = ['debt_securities', 'borrowings', 'deposits', 'subordinated'].filter(ok);
    if (secs.length) {
      const b = c.borrowing;
      b.rows = b.rows.map(r => {
        const sk = r.section ? (/borrow|other\s+than/i.test(r.section) ? 'borrowings' : /debt\s*secur/i.test(r.section) ? 'debt_securities' : /deposit/i.test(r.section) ? 'deposits' : /subordinat/i.test(r.section) ? 'subordinated' : sectionKeyOfCat(r.category || ''))
                           : (/^Debt securities/.test(r.category) ? 'debt_securities' : /^Borrowings/.test(r.category) ? 'borrowings' : sectionKeyOfCat(r.category || ''));
        if (!secs.includes(sk) || r.values[fy] == null) return r;
        const v = { ...r.values }, pg = { ...(r.pages || {}) }; delete v[fy]; delete pg[fy]; return { ...r, values: v, pages: pg };
      }).filter(r => Object.keys(r.values).length);
      for (const sec of secs) for (const l of ok(sec)) {
        let cat = catOf(l.label, B_RULES, 'Other borrowings');
        if (sec === 'deposits') cat = 'Deposits'; else if (sec === 'subordinated') cat = 'Subordinated debt';
        else if (sec === 'debt_securities' && !/NCDs|Commercial paper|ECB bonds/.test(cat)) cat = /unsecured/i.test(l.label) ? 'Unsecured NCDs' : 'Secured NCDs';
        b.rows.push({ label: l.label, category: cat, section: SECTION_NAME[sec], values: { [fy]: l.amount.v }, pages: { [fy]: l.amount.page }, src: 'annual-note', note: l.note, url, urls: { [fy]: url } });
      }
      if (b.total[fy] == null) b.total[fy] = secs.reduce((a, k) => a + st[k].v, 0);
      if (!b.years.includes(fy)) b.years = [...b.years, fy].sort((x, y) => periodKey(x) - periodKey(y));
      b.mix = mixFn(b.rows, b.years, b.total, cats.borrowing);
      done.push(`${fy} borrowings (${secs.length} note${secs.length > 1 ? 's' : ''})`);
    }
    // investments
    const inv = ok('investments');
    if (inv) {
      let book = c.investments;
      if (!book) book = c.investments = { years: [], rows: [], total: {}, mix: null };
      book.rows = book.rows.map(r => { if (r.values[fy] == null) return r; const v = { ...r.values }; delete v[fy]; return { ...r, values: v }; }).filter(r => Object.keys(r.values).length);
      for (const l of inv) book.rows.push({ label: l.label, category: catOf(l.label, I_RULES, 'Other investments'), values: { [fy]: l.amount.v }, pages: { [fy]: l.amount.page }, src: 'annual-note', note: l.note, url, urls: { [fy]: url } });
      book.total[fy] = st.investments.v;
      if (!book.years.includes(fy)) book.years = [...book.years, fy].sort((x, y) => periodKey(x) - periodKey(y));
      book.mix = mixFn(book.rows, book.years, book.total, [...new Set([...cats.investments, 'Other investments'])]);
      done.push(`${fy} investments`);
    }
    if (done.length) c.sources[fy] = { ...(c.sources[fy] || {}), notes_url: url };
  }
  if (done.length) {
    mergeYearRows(c.borrowing);
    if (c.investments) mergeYearRows(c.investments);
  }
  return done;
}

/* Note lines the reader returned for one section -> the set that adds up to the note's printed total.
   Notes often print more than one breakdown of the same total (by instrument, then "In India /
   Outside India", "At amortised cost" sub-totals) or the previous year's column as well, so the
   breakdown is looked for among those shapes; a figure is never changed, only chosen. */
const SUBTOTAL_RE = /^\s*(\(?[a-z0-9]{1,3}[.)]\s*)?(total|sub-?\s*total|at amortised cost|at fair value|in india|outside india|borrowings in india|borrowings outside india|carried at amortised cost|gross|net)\b/i;
function pickLines(all, t) {
  const sum = ls => ls.reduce((a, l) => a + l.amount.v, 0);
  const fits = (ls, tol = 0.015) => ls.length && Math.abs(sum(ls) - t) <= Math.max(1, t * tol);
  const useful = ls => !(ls.length === 1 && SUBTOTAL_RE.test(ls[0].label));   // a lone sub-total is not a split
  const seen = new Set(), uniq = all.filter(l => { const k = l.label.toLowerCase() + '|' + l.amount.v; return !seen.has(k) && seen.add(k); });
  const noSub = all.filter(l => !SUBTOTAL_RE.test(l.label));
  const bases = [all, uniq, noSub];
  for (const ls of bases) if (fits(ls) && useful(ls)) return ls;
  // one run of consecutive lines (first table, or the current-year half), longest first
  for (const src of [noSub, all]) {
    for (let len = src.length - 1; len >= 2; len--)
      for (let i = 0; i + len <= src.length; i++) { const w = src.slice(i, i + len); if (fits(w, 0.003)) return w; }   // tighter: a chosen run must match closely
  }
  // current / previous year alternating line by line
  for (const src of [noSub, all]) for (const off of [0, 1]) { const w = src.filter((_, i) => i % 2 === off); if (w.length >= 2 && fits(w, 0.003)) return w; }
  const one = all.find(l => Math.abs(l.amount.v - t) <= Math.max(1, t * 0.015) && !SUBTOTAL_RE.test(l.label));
  return one ? [one] : null;
}

/* Each year's note arrives as its own rows; put the same line of different years on one row
   (same section, category and wording, ignoring case, punctuation, '*' and plurals). */
function mergeYearRows(book) {
  if (!book || !Array.isArray(book.rows)) return;
  // wording that changes from year to year without changing the line: numbering ("(i)", "a."),
  // cross-references ("(Refer Note 19.1 and 19.2)", "refer notes below"), brackets, '*', plurals
  const norm = t => {
    let x = String(t || '').toLowerCase().replace(/developement/g, 'development').replace(/\*/g, ' ');
    x = x.replace(/^[^()]{0,40}?\((?:[ivx]{1,4}|[a-h])\)\s+/, ' ');   // "Term loan (ii) From others" -> "From others"
    for (let i = 0; i < 4 && /\([^()]*\)/.test(x); i++) x = x.replace(/\([^()]*\)/g, ' ');
    x = x.replace(/\([^)]*$/, ' ');   // a bracket the label was cut off in
    x = x.replace(/principle/g, 'principal').replace(/convertable/g, 'convertible').replace(/reedemable/g, 'redeemable');
    x = x.replace(/\brefer(?:red)?\s+(?:to\s+)?notes?\b[^-–;]*/g, ' ').replace(/\b\d+(?:\.\d+)+\b/g, ' ').replace(/^\s*(?:[ivx]+|[a-h]|\d{1,2})[.)]\s+/, ' ');
    return x.replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean).map(w => w.length > 3 ? w.replace(/s$/, '') : w).join(' ');
  };
  const out = [], groups = new Map();
  // latest year first, so the row keeps the latest wording and order
  const yr = r => Math.max(...Object.keys(r.values).map(periodKey));
  const rows = book.rows.map((r, i) => ({ r, i })).sort((a, b) => (yr(b.r) - yr(a.r)) || (a.i - b.i)).map(x => x.r);
  // a line read automatically from an older report (no note reader then) joins the same note line
  const mergeable = r => r.src === 'annual-note' || (r.category && !/balance sheet total|not split/i.test(r.label || ''));
  const secOf = r => {
    const x = String(r.section || '').toLowerCase();
    if (/borrow|other\s+than/.test(x)) return 'B'; if (/debt\s*secur/.test(x)) return 'D'; if (/deposit/.test(x)) return 'P'; if (/subordinat/.test(x)) return 'S';
    const k = r.category || '';
    return /NCDs|Commercial paper|ECB bonds|Debt securities/.test(k) ? 'D' : k === 'Deposits' ? 'P' : k === 'Subordinated debt' ? 'S' : 'B';
  };
  for (const r of rows) {
    if (!mergeable(r)) { out.push(r); continue; }
    const k = [secOf(r), r.category || '', norm(r.label)].join('|');
    const list = groups.get(k) || [];
    const g = list.find(g => Object.keys(r.values).every(y => g.values[y] == null));
    if (g) {
      Object.assign(g.values, r.values); g.pages = { ...(r.pages || {}), ...(g.pages || {}) };
      g.urls = { ...(r.urls || {}), ...(g.urls || {}) };
      if (r.src === 'annual-note' && g.src !== 'annual-note') Object.assign(g, { src: 'annual-note', section: r.section, note: r.note, label: r.label, url: r.url });
    } else {
      const n = { ...r, values: { ...r.values }, pages: { ...(r.pages || {}) }, urls: { ...(r.urls || {}) } };
      list.push(n); groups.set(k, list); out.push(n);
    }
  }
  // balance-sheet totals and other rows first (as before), then note lines in the latest year's order
  const notes = out.filter(r => r.src === 'annual-note'), first = {};
  notes.forEach((r, i) => { const k = (r.section || '') + '|' + r.category; if (first[k] == null) first[k] = i; });
  const pos = new Map(notes.map((r, i) => [r, i]));
  notes.sort((a, b) => first[(a.section || '') + '|' + a.category] - first[(b.section || '') + '|' + b.category] || pos.get(a) - pos.get(b));
  book.rows = [...out.filter(r => r.src !== 'annual-note'), ...notes];
}

/* Treasury corrections: { KEY: { period: { "borrowing:<category>"|"borrowing:total"|"investments:<category>"|
   "investments:total"|"lenders:<category>"|"cost": {v, by, at} } } }  (amounts in ₹ crore, cost as a fraction) */
function applyOverrides(c, ov, cats, mixFn) {
  const applied = [];
  for (const [period, fields] of Object.entries(ov || {})) {
    const isQ = /^Q/.test(period);
    for (const [field, o] of Object.entries(fields || {})) {
      if (!o || o.v == null || isNaN(+o.v)) continue;
      const [part, cat] = field.split(':');
      const v = +o.v;
      if (isQ) {
        const q = c.quarterly; if (!q) continue;
        if (part === 'cost') { q.borrowing.cost[period] = v; applied.push(`${period} cost`); continue; }
        const book = q[part]; if (!book) continue;
        if (cat === 'total') book.total[period] = v;
        else {
          book.mix.amounts[cat] = book.mix.amounts[cat] || {};
          const old = book.mix.amounts[cat][period] || 0;
          book.mix.amounts[cat][period] = v;
          if (!book.mix.categories.includes(cat)) book.mix.categories.push(cat);
          if (!fields[`${part}:total`]) book.total[period] = (book.total[period] || 0) + (v - old);   // total moves with the part
        }
        if (!book.periods.includes(period)) book.periods = [...book.periods, period].sort((a, b) => periodKey(a) - periodKey(b));
        for (const k of book.mix.categories) { book.mix.amounts[k] = book.mix.amounts[k] || {}; book.mix.shares[k] = book.mix.shares[k] || {}; for (const p of book.periods) book.mix.shares[k][p] = book.total[p] ? (book.mix.amounts[k][p] || 0) / book.total[p] : null; }
      } else {
        if (part === 'cost') { c.borrowing.avg_cost[period] = v; applied.push(`${period} cost`); continue; }
        if (part === 'lenders') continue;
        const book = part === 'borrowing' ? c.borrowing : c.investments; if (!book) continue;
        if (cat === 'total') book.total[period] = v;
        else {
          const old = book.rows.filter(r => r.category === cat).reduce((a, r) => a + (r.values[period] || 0), 0);
          if (!fields[`${part}:total`]) book.total[period] = (book.total[period] || 0) + (v - old);   // total moves with the part
          book.rows = book.rows.map(r => r.category === cat ? { ...r, values: Object.fromEntries(Object.entries(r.values).filter(([y]) => y !== period)) } : r);
          book.rows.push({ label: `${cat} (corrected by Treasury)`, category: cat, values: { [period]: v }, pages: {} });
        }
        if (!book.years.includes(period)) book.years = [...book.years, period].sort((a, b) => periodKey(a) - periodKey(b));
        book.mix = mixFn(book.rows, book.years, book.total, part === 'borrowing' ? cats.borrowing : cats.investments);
      }
      applied.push(`${period} ${field}`);
    }
  }
  return applied;
}

/* A quarter's total borrowings must fit the company's own audited year-end totals. Some documents
   print a part (deposits only, one segment) or another unit where the AI read "total borrowings";
   the figure that reads most like the trend between year-ends (from the period's own documents) is
   kept, and a quarter with no believable figure shows no total rather than a wrong one. */
function checkQuarterTotals(c, qc, docs, key) {
  const fixed = [], annual = (c.borrowing && c.borrowing.total) || {};
  const fyNum = p => +String(p).match(/FY(\d{2})/)[1], qNum = p => +String(p)[1];
  const quarterTotal = x => {
    const bo = (x && x.borrowing) || {}, inst = Object.fromEntries(Object.entries(bo.instruments || {}).map(([k, v]) => [k, v.v]));
    return settle(inst, bo.total, 'Borrowings (not split)').total || null;
  };
  const qps = Object.keys(qc.periods || {}).filter(p => /^Q[1-4] FY\d{2}$/.test(p));
  const combined = Object.fromEntries(qps.map(p => [p, quarterTotal(qc.periods[p])]));
  const vals = Object.values(combined).filter(v => v > 0).sort((a, b) => a - b);
  const median = vals.length ? vals[Math.floor(vals.length / 2)] : null;
  for (const p of qps) {
    const y = fyNum(p), n = qNum(p), prev = annual['FY' + (y - 1)], cur = annual['FY' + y], prev2 = annual['FY' + (y - 2)];
    let expected = null, tol = 0.25;
    if (prev && cur) { expected = prev + (cur - prev) * n / 4; tol = 0.15; }
    else if (prev) expected = prev * (1 + Math.min(0.4, Math.max(0, prev2 ? prev / prev2 - 1 : 0.15)) * n / 4);
    else if (cur) expected = cur;
    else if (median) { expected = median; tol = 0.5; }
    if (!expected) continue;
    const cands = [{ v: combined[p], from: 'combined' }, ...Object.values(docs)
      .filter(d => d.key === key && d.period === p && d.result && d.result.borrowing_total && d.result.borrowing_total.v > 0)
      .map(d => ({ v: d.result.borrowing_total.v, from: d.type }))].filter(x => x.v > 0);
    if (combined[p] > 0 && Math.abs(combined[p] / expected - 1) <= tol) continue;   // the filing's own figure fits
    const ok = cands.filter(x => Math.abs(x.v / expected - 1) <= tol).sort((a, b) => Math.abs(a.v - expected) - Math.abs(b.v - expected));
    const best = ok[0] ? ok[0].v : null, was = combined[p];
    if (best != null && was != null && Math.abs(best - was) <= Math.max(1, was * 0.005)) continue;
    const bo = qc.periods[p].borrowing = { ...(qc.periods[p].borrowing || {}) };
    if (best == null) {
      if (was == null) continue;
      delete bo.total; bo.instruments = {};
      fixed.push(`${p} ${Math.round(was)} dropped (no document figure near ${Math.round(expected)})`);
    } else {
      bo.total = best;
      const sum = Object.values(bo.instruments || {}).reduce((a, v) => a + ((v && v.v) || 0), 0);
      if (sum > best * 1.02) bo.instruments = {};             // that split belonged to the figure just replaced
      fixed.push(`${p} ${was == null ? 'none' : Math.round(was)} -> ${Math.round(best)} (${ok[0].from})`);
    }
  }
  // the same total in two quarters running = one document filed under the wrong quarter; keep the later
  const tot = p => { const bo = qc.periods[p].borrowing || {}; return settle(Object.fromEntries(Object.entries(bo.instruments || {}).map(([k, v]) => [k, v.v])), bo.total, 'x').total; };
  const sorted = qps.slice().sort((a, b) => periodKey(a) - periodKey(b));
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i], b = sorted[i + 1], va = tot(a), vb = tot(b);
    if (va && vb && (fyNum(b) * 4 + qNum(b)) - (fyNum(a) * 4 + qNum(a)) === 1 && Math.abs(va - vb) < 0.5) {
      qc.periods[a].borrowing = { ...qc.periods[a].borrowing, instruments: {} }; delete qc.periods[a].borrowing.total;
      fixed.push(`${a} dropped (same figure as ${b})`);
    }
  }
  return fixed;
}

/**
 * @param companies  benchmark companies from treasury.js (changed in place; may be added to)
 * @param config     treasury-sources.js
 * @param quarterly  parsed quarterly.json or null
 * @param overrides  { KEY: {...} } or null
 * @param cats       { borrowing, investments, lenders }
 * @param mixFn      treasury.js mix()
 */
function applyQuarterly(companies, config, quarterly, overrides, cats, mixFn) {
  const notes = [];
  const qcs = (quarterly && quarterly.companies) || {};
  for (const co of config.companies) {
    let c = companies.find(x => x.key === co.key);
    const qc = qcs[co.key];
    if (!c && !qc && !(overrides || {})[co.key]) continue;
    if (!c) { // no annual report read yet: start from the quarterly figures
      c = { key: co.key, name: co.name, short: co.short, sheet: 'quarterly filings', base: !!co.base,
            borrowing: { years: [], rows: [], subtotals: [], total: {}, mix: { categories: [], amounts: {}, shares: {} }, finance_cost: {}, avg_borrowing: {}, avg_cost: {} },
            investments: null, sources: {}, warnings: [] };
      companies.push(c);
    }
    if (qc) {
      const nd = applyAnnualNotes(c, qc, cats, mixFn);     // the notes to accounts first: they are the audited split
      if (nd.length) notes.push(`${co.key}: split from annual-report notes for ${nd.join(', ')}`);
      const fixed = checkQuarterTotals(c, qc, quarterly.docs || {}, co.key);
      if (fixed.length) notes.push(`${co.key}: quarter totals checked against the annual balance sheets: ${fixed.join('; ')}`);
      c.quarterly = buildQuarterly(qc, cats, config.quarters || 8);
      const allQ = buildQuarterly(qc, cats, 99);          // year-ends older than the quarter window too
      for (const p of Object.keys(qc.periods || {})) {
        const fy = fyOfQ4(p); if (!fy) continue;
        const label = `${p} ${Object.values(allQ.sources[p] ? allQ.sources[p].fields : {})[0] || 'filing'}`;
        const b = overlayYear(c, fy, allQ, 'borrowing', cats.borrowing, mixFn, label);
        const i = overlayYear(c, fy, allQ, 'investments', [...new Set([...cats.investments, 'Other investments'])], mixFn, label);
        if (b || i) {
          c.sources[fy] = { ...(c.sources[fy] || {}), report: p, via: 'quarterly filings', column: `${p} (${[b && 'borrowings', i && 'investments'].filter(Boolean).join(' and ')} from ${label})`, unit: 'crore' };
          c.warnings = (c.warnings || []).filter(w => !w.startsWith(fy + ':') || !(b && /Debt securities|Borrowings/.test(w)));
          notes.push(`${co.key} ${fy}: ${[b && 'borrowing', i && 'investment'].filter(Boolean).join(' + ')} split from ${p}`);
        }
      }
    }
    const ov = (overrides || {})[co.key];
    if (ov) {
      const done = applyOverrides(c, ov, cats, mixFn);
      if (done.length) { c.validated = done; notes.push(`${co.key}: ${done.length} Treasury correction(s)`); }
    }
  }
  return notes;
}

/* ── Treasury's validated workbook (data/treasury/validated.json or uploaded in the portal) ──
   Replaces the automatic figures for every year the workbook has; rows keep the workbook's own
   labels and sections, so the dashboards' detailed tables read exactly like the workbook. */
const SECTION_OF = cat => /NCDs|Commercial paper|ECB bonds|Debt securities/.test(cat) ? 'Debt Securities'
  : cat === 'Deposits' ? 'Deposits' : cat === 'Subordinated debt' ? 'Subordinated Liabilities' : 'Borrowings (other than debt securities)';

function applyValidated(companies, config, wb, cats, mixFn) {
  const notes = [];
  if (!wb || !wb.companies) return notes;
  const label = `Treasury workbook${wb.uploaded_at ? ' (' + String(wb.uploaded_at).slice(0, 10) + ')' : ''}`;
  for (const co of config.companies) {
    const w = wb.companies[co.key]; if (!w) continue;
    let c = companies.find(x => x.key === co.key);
    if (!c) {
      c = { key: co.key, name: co.name, short: co.short, sheet: 'Treasury workbook', base: !!co.base,
            borrowing: { years: [], rows: [], subtotals: [], total: {}, mix: { categories: [], amounts: {}, shares: {} }, finance_cost: {}, avg_borrowing: {}, avg_cost: {} },
            investments: null, sources: {}, warnings: [] };
      companies.push(c);
    }
    c.validated_years = c.validated_years || {};
    c.excel = { readouts: w.readouts || [], sheet: w.sheet, title: w.title, source: label };
    const apply = (part, src) => {
      if (!src) return;
      const totalRow = src.rows.find(r => r.kind === 'total');
      const years = src.years.filter(fy => totalRow && totalRow.values[fy] != null);
      if (!years.length) return;
      let book = part === 'borrowing' ? c.borrowing : c.investments;
      if (!book) book = c.investments = { years: [], rows: [], total: {}, mix: null };
      book.rows = book.rows.map(r => ({ ...r, values: Object.fromEntries(Object.entries(r.values).filter(([y]) => !years.includes(y))),
                                             pages: Object.fromEntries(Object.entries(r.pages || {}).filter(([y]) => !years.includes(y))) }))
                           .filter(r => Object.keys(r.values).length);
      for (const r of src.rows.filter(x => x.kind === 'item')) {
        const values = Object.fromEntries(years.filter(y => r.values[y] != null).map(y => [y, r.values[y]]));
        if (Object.keys(values).length) book.rows.push({ label: r.label, category: r.category, section: r.section || (part === 'borrowing' ? SECTION_OF(r.category) : ''), values, pages: {}, src: 'workbook' });
      }
      for (const y of years) book.total[y] = totalRow.values[y];
      book.years = [...new Set([...(book.years || []), ...years])].sort((a, b) => periodKey(a) - periodKey(b));
      book.mix = mixFn(book.rows, book.years, book.total, part === 'borrowing' ? cats.borrowing : [...new Set([...cats.investments, 'Other investments'])]);
      if (part === 'investments') {
        const net = src.rows.find(r => r.kind === 'net');
        if (net) book.net = Object.fromEntries(years.map(y => [y, net.values[y]]));
      }
      if (part === 'borrowing') {
        for (const y of years) {
          if (src.finance_cost && src.finance_cost[y] != null) book.finance_cost[y] = src.finance_cost[y];
          if (src.avg_borrowing && src.avg_borrowing[y] != null) book.avg_borrowing[y] = src.avg_borrowing[y];
          if (src.avg_cost && src.avg_cost[y] != null) book.avg_cost[y] = src.avg_cost[y];
        }
      }
      c.validated_years[part] = years;
      c.excel[part] = { years: src.years, rows: src.rows, finance_cost: src.finance_cost, avg_borrowing: src.avg_borrowing, avg_cost: src.avg_cost };
      for (const y of years) c.sources[y] = { ...(c.sources[y] || {}), validated: true, via: label };
      c.warnings = (c.warnings || []).filter(wn => !years.some(y => wn.startsWith(y + ':')));
    };
    apply('borrowing', w.borrowing);
    apply('investments', w.investments);
    notes.push(`${co.key}: workbook figures for ${[...(c.validated_years.borrowing || []), ...(c.validated_years.investments || [])].filter((v, i, a) => a.indexOf(v) === i).join(', ')}`);
  }
  return notes;
}

module.exports = { pickLines, checkQuarterTotals, mergeYearRows, applyQuarterly, applyValidated, applyAnnualNotes, periodKey, buildQuarterly, settle };
