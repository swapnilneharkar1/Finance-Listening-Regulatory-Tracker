/* ── Treasury Peer Benchmarking dashboards (injected by the Streamlit app) ──
   Data: window.__TREASURY__ (data/treasury/benchmark.json, built weekly by scraper/treasury.js).
   Adds a "Treasury Peer Benchmarking" card with dashboard sub-tabs. Charts are plain SVG. */
(function () {
  // Standalone (window.__TREASURY__) and consolidated (window.__TREASURY_CONSOL__) figures: one switch
  // at the top of every Treasury tab. Consolidated figures come only from consolidated statements.
  const DATA = { standalone: window.__TREASURY__, consolidated: window.__TREASURY_CONSOL__ || null };
  if (!DATA.standalone || typeof REGULATORS === 'undefined') return;
  const CAN_EDIT = !!window.__TPB_CAN_EDIT__;
  // 12 peers: distinct hues first, then darker variants; a company keeps its colour in both views
  const COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#0e7490', '#b45309', '#be123c', '#4d7c0f', '#7c3aed'];
  const COLOR_OF = {};
  [...(DATA.standalone.companies || []), ...((DATA.consolidated || {}).companies || [])].forEach(c => { if (!COLOR_OF[c.key]) COLOR_OF[c.key] = COLORS[Object.keys(COLOR_OF).length % COLORS.length]; });
  let BASIS = 'standalone', BASIS_WORD = 'standalone';
  let T, AUTO, companies, base, NO_BASE, peers, studies, QUARTERS, HAS_Q, HAS_LENDERS, HAS_DETAIL, TABS;
  function setBasis(b) {
    BASIS = b; BASIS_WORD = b;
    T = DATA[b] || { companies: [], years: [], method: 'auto', source: 'Consolidated financial statements', pending: true };
    T.companies = T.companies || [];
    T.years = T.years || [];
    AUTO = T.method === 'auto';
    companies = T.companies.map(c => Object.assign(c, { color: COLOR_OF[c.key] || COLORS[0] }));
    base = companies.find(c => c.base) || companies.find(c => /bajaj/i.test(c.name));
    NO_BASE = companies.length > 0 && !base;   // peers collected, Bajaj Finance not read yet
    peers = companies.filter(c => c !== base);
    studies = T.studies || [];
    // Quarterly figures (results, investor presentations, KIDs) — see scraper/treasury-quarterly.js
    QUARTERS = (T.quarters || []).slice();
    HAS_Q = companies.some(c => c.quarterly && c.quarterly.borrowing && c.quarterly.borrowing.periods.length);
    HAS_LENDERS = companies.some(c => c.quarterly && c.quarterly.lenders);
    HAS_DETAIL = companies.some(c => c.quarterly && Object.keys(c.quarterly.detail || {}).length);
    TABS = (!companies.length || NO_BASE) ? [{ label: 'Overview', kind: 'empty' }] : [
      { label: 'Overview', kind: 'overview' },
      { label: 'Borrowing Mix', kind: 'mix', part: 'borrowing' },
      { label: 'Investment Mix', kind: 'mix', part: 'investments' },
      { label: 'Cost & KPIs', kind: 'kpi' },
      { label: 'Quarterly View', kind: 'quarterly' },   // always shown: says what it is waiting for until figures arrive
      ...(HAS_LENDERS ? [{ label: 'Lender Mix', kind: 'lenders' }] : []),
      ...(HAS_DETAIL ? [{ label: 'Borrowing Detail (KID)', kind: 'detail' }] : []),
      ...(peers.length ? [{ label: `${base.short} vs Peers`, kind: 'compare' }] : []),
      ...companies.map(c => ({ label: c.name, kind: 'company', company: c })),
      ...(studies.length ? [{ label: 'Insights', kind: 'insights' }] : []),
    ];
    if (typeof REGULATORS !== 'undefined' && REGULATORS.TREASURY) REGULATORS.TREASURY.tabs = TABS.map(t => ({ label: t.label, cat: 'Benchmarking', src: '' }));
    SECTIONS = T.ai_sections || {};
    if (typeof state !== 'undefined' && state) { state.year = T.default_year; state.companyYear = {}; state.ovYear = null; state.qPeriod = null; }
  }
  setBasis('standalone');
  // switch the view; stays on the same tab where the other view has it
  function switchBasis(b) {
    if (b === BASIS) return;
    const label = (TABS[currentTabIdx] || TABS[0]).label;
    setBasis(b);
    const i = TABS.findIndex(t => t.label === label);
    currentTabIdx = i >= 0 ? i : 0;
    renderSubtabs();
    loadTab();
  }

  REGULATORS.TREASURY = {
    name: 'Treasury Peer Benchmarking',
    color: '#0f2d52',
    tabs: TABS.map(t => ({ label: t.label, cat: 'Benchmarking', src: '' })),
  };

  // Card in the regulator grid
  const grid = document.getElementById('regulatorGrid');
  if (grid && !grid.querySelector('[data-reg="TREASURY"]')) {
    grid.insertAdjacentHTML('beforeend',
      `<button class="reg-btn reg-treasury" data-reg="TREASURY" onclick="selectReg('TREASURY')">
         <span class="reg-name">Treasury Peer Benchmarking</span>
         <span class="reg-full">NBFC Borrowing &amp; Investment Mix</span>
         <span class="reg-count reg-count-label" id="count-TREASURY">${companies.length ? `${companies.length} NBFCs · ${T.default_year || ''}` : 'Awaiting first run'}</span>
       </button>`);
  }

  // Dashboard container next to the news table
  const panel = document.querySelector('.content-panel');
  const tableWrap = panel && panel.querySelector('.table-wrap');
  const controls = panel && panel.querySelector('.controls-bar');
  const view = document.createElement('div');
  view.className = 'tpb'; view.id = 'tpbView'; view.hidden = true;
  if (tableWrap) tableWrap.after(view);
  const tip = document.createElement('div');
  tip.className = 'tpb-tip'; tip.hidden = true;
  document.body.appendChild(tip);

  var state = { year: T.default_year, unit: 'share', companyYear: {} };

  // ── Hook into the portal's tab loading ──
  const origLoadTab = loadTab;
  loadTab = async function (force) {
    if (currentReg === 'TREASURY') {
      if (controls) controls.style.display = 'none';
      if (tableWrap) tableWrap.style.display = 'none';
      view.hidden = false;
      const title = document.querySelector('#subtabBar .panel-title');
      if (title && title.firstChild) title.firstChild.textContent = 'Treasury Peer Benchmarking ';
      const pc = document.getElementById('panelCount'); if (pc) pc.textContent = companies.length;
      const fi = document.getElementById('footerInfo'); if (fi) fi.textContent = `Source: ${T.source}`;
      const ft = document.getElementById('footerTime'); if (ft) ft.textContent = companies.length ? `${companies.length} NBFCs · ${T.years[0]}–${T.years[T.years.length - 1]}` : 'Not collected yet';
      render();
      return;
    }
    if (controls) controls.style.display = '';
    if (tableWrap) tableWrap.style.display = '';
    view.hidden = true;
    return origLoadTab(force);
  };
  const origCounts = populateAllCounts;
  populateAllCounts = function () {
    origCounts();
    const el = document.getElementById('count-TREASURY');
    if (el) { el.textContent = companies.length ? `${companies.length} NBFCs · ${T.default_year || ''}` : 'Awaiting first run'; el.classList.remove('reg-count-zero'); }
  };
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (currentReg === 'TREASURY') render(); }, 150); });

  // ── Formatting ──
  const pct = (v, d = 1) => v == null || isNaN(v) ? '—' : (v * 100).toFixed(d) + '%';
  const pp = v => v == null || isNaN(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(1) + ' pp';
  const bps = v => v == null || isNaN(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.round(Math.abs(v * 10000)) + ' bps';
  const cr = v => v == null || isNaN(v) ? '—' : '₹' + Math.round(v).toLocaleString('en-IN') + ' cr';
  const crAxis = v => {
    const a = Math.abs(v);
    if (a >= 1e5) return +(v / 1e5).toFixed(2) + 'L';
    if (a >= 1e3) return +(v / 1e3).toFixed(1) + 'K';
    return String(Math.round(v));
  };
  const fy = y => y;

  // ── DOM helpers ──
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k != null) el.append(k.nodeType ? k : document.createTextNode(String(k)));
    return el;
  }
  const NS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, ...kids) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
    for (const k of kids.flat()) if (k != null) el.append(k.nodeType ? k : document.createTextNode(String(k)));
    return el;
  }
  function card(title, sub, ...body) {
    return h('div', { class: 'tpb-card' }, h('h3', { text: title }), sub ? h('div', { class: 'sub', text: sub }) : null, ...body);
  }
  function tile(k, v, d) {
    const dd = h('div', { class: 'd' });
    if (Array.isArray(d)) d.forEach(x => dd.append(typeof x === 'string' ? document.createTextNode(x) : x)); else if (d) dd.textContent = d;
    return h('div', { class: 'tpb-tile' }, h('div', { class: 'k', text: k }), h('div', { class: 'v', text: v }), d ? dd : null);
  }
  function legend(items) {
    return h('div', { class: 'tpb-legend' }, items.map(it =>
      h('span', {}, h('i', { class: it.kind || '', style: `background:${it.color}` }), it.label)));
  }
  function table(cols, rows, opts = {}) {
    const thead = h('thead', {}, h('tr', {}, cols.map(c => h('th', { class: c.num ? 'n' : '', text: c.label }))));
    const tbody = h('tbody', {}, rows.map(r => h('tr', { class: r._class || '' },
      cols.map(c => { const v = c.get(r); const td = h('td', { class: (c.num ? 'n ' : '') + (c.cls ? c.cls(r) : ''), text: v }); return td; }))));
    const t = h('div', { class: 'tpb-table-wrap' }, h('table', {}, thead, tbody));
    if (opts.open) return t;
    return h('details', {}, h('summary', { text: opts.summary || 'Show table' }), t);
  }

  // ── Tooltip ──
  function showTip(evt, title, rows) {
    tip.replaceChildren(h('div', { class: 't', text: title }),
      ...rows.map(r => h('div', { class: 'r' }, h('i', { style: `background:${r.color || '#898781'}` }), h('b', { text: r.value }), h('span', { text: r.label }))));
    tip.hidden = false;
    const pad = 14, w = tip.offsetWidth, hh = tip.offsetHeight;
    let x = evt.clientX + pad, y = evt.clientY + pad;
    if (x + w > window.innerWidth - 8) x = evt.clientX - w - pad;
    if (y + hh > window.innerHeight - 8) y = evt.clientY - hh - pad;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  const hideTip = () => { tip.hidden = true; };

  // Round tick steps (1, 2, 5 × 10^k) so axes read 0 / 10% / 20%, 0 / 1L / 2L.
  function niceStep(range, target = 4) {
    if (!(range > 0)) return 1;
    const raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  }
  function niceMax(v) { const st = niceStep(v); return Math.ceil(v / st - 1e-9) * st; }
  function ticks(max) { const st = niceStep(max), out = []; for (let t = 0; t <= max + st / 2; t += st) out.push(+t.toFixed(10)); return out; }
  function hbarPath(x0, x1, y, hgt, r = 4) {
    const w = x1 - x0; if (Math.abs(w) < 0.5) return '';
    r = Math.min(r, hgt / 2, Math.abs(w));
    if (w > 0) return `M${x0},${y}H${x1 - r}Q${x1},${y} ${x1},${y + r}V${y + hgt - r}Q${x1},${y + hgt} ${x1 - r},${y + hgt}H${x0}Z`;
    return `M${x0},${y}H${x1 + r}Q${x1},${y} ${x1},${y + r}V${y + hgt - r}Q${x1},${y + hgt} ${x1 + r},${y + hgt}H${x0}Z`;
  }
  const width = el => Math.max(320, (el.clientWidth || view.clientWidth - 40));

  // ── Chart: grouped horizontal bars (categories × series) + optional peer-average tick ──
  function groupedBars(holder, { categories, series, fmt, axisFmt, avg, labelSeries }) {
    const W = width(holder), labelW = Math.min(170, W * 0.32), right = 56;
    const barH = 7, gap = 2, groupPad = 14;
    const groupH = series.length * (barH + gap) - gap;
    const H = categories.length * (groupH + groupPad) + 26;
    const max = niceMax(1.08 * Math.max(0.0001, ...categories.flatMap(c => series.map(sr => sr.values[c] || 0)), ...(avg ? categories.map(c => avg[c] || 0) : [])));
    const x = v => labelW + (W - labelW - right) * (v / max);
    const svg = s('svg', { width: W, height: H, role: 'img' });
    ticks(max).forEach(t => {
      svg.append(s('line', { x1: x(t), x2: x(t), y1: 0, y2: H - 22, stroke: t === 0 ? '#c3c2b7' : '#e1e0d9', 'stroke-width': 1 }));
      svg.append(s('text', { x: x(t), y: H - 8, 'text-anchor': 'middle', 'font-size': 11, fill: '#898781' }, axisFmt(t)));
    });
    categories.forEach((c, gi) => {
      const y0 = gi * (groupH + groupPad) + 4;
      const g = s('g', {});
      g.append(s('text', { x: labelW - 10, y: y0 + groupH / 2 + 4, 'text-anchor': 'end', 'font-size': 12, fill: '#1a2030' }, c));
      series.forEach((sr, si) => {
        const v = sr.values[c]; if (v == null) return;
        const y = y0 + si * (barH + gap);
        g.append(s('path', { class: 'bar', d: hbarPath(x(0), x(v), y, barH), fill: sr.color }));
        const lbl = fmt(v);
        if (labelSeries && sr === labelSeries && v > 0 && !/^0(\.0+)?%$/.test(lbl)) {
          let lx = x(v) + 5; const tw = lbl.length * 6.2;
          const ax = avg && avg[c] != null ? x(avg[c]) : null;
          if (ax != null && ax > lx - 8 && ax < lx + tw + 4) lx = ax + 6;   // step past the peer-average tick
          g.append(s('text', { x: lx, y: y + barH, 'font-size': 10.5, fill: '#5a6474' }, lbl));
        }
      });
      if (avg && avg[c] != null)
        g.append(s('line', { x1: x(avg[c]), x2: x(avg[c]), y1: y0 - 3, y2: y0 + groupH + 3, stroke: '#52514e', 'stroke-width': 2, 'stroke-linecap': 'round' }));
      const hit = s('rect', { class: 'hit', x: 0, y: y0 - groupPad / 2, width: W, height: groupH + groupPad });
      const rows = () => [...series.map(sr => ({ color: sr.color, label: sr.name, value: fmt(sr.values[c]) })),
        ...(avg && avg[c] != null ? [{ color: '#52514e', label: 'Peer average', value: fmt(avg[c]) }] : [])];
      hit.addEventListener('pointermove', e => { g.classList.add('hl'); showTip(e, c, rows()); });
      hit.addEventListener('pointerleave', () => { g.classList.remove('hl'); hideTip(); });
      g.append(hit);
      svg.append(g);
    });
    holder.replaceChildren(svg);
  }

  // ── Chart: diverging bars (gap vs peer average) ──
  function divergingBars(holder, rows) {
    const W = width(holder), labelW = Math.min(170, W * 0.34), barH = 14, rowH = 30;
    const H = rows.length * rowH + 26;
    const m = niceMax(1.3 * Math.max(0.001, ...rows.map(r => Math.abs(r.gap || 0))));
    const mid = labelW + (W - labelW) / 2, half = (W - labelW) / 2 - 52;
    const x = v => mid + half * (v / m);
    const svg = s('svg', { width: W, height: H, role: 'img' });
    ticks(m).flatMap(t => t ? [-t, t] : [0]).forEach(t => {
      svg.append(s('line', { x1: x(t), x2: x(t), y1: 0, y2: H - 22, stroke: t === 0 ? '#c3c2b7' : '#e1e0d9', 'stroke-width': 1 }));
      svg.append(s('text', { x: x(t), y: H - 8, 'text-anchor': 'middle', 'font-size': 11, fill: '#898781' }, t === 0 ? '0' : pp(t).replace(' pp', '')));
    });
    rows.forEach((r, i) => {
      const y = i * rowH + 6, g = s('g', {});
      g.append(s('text', { x: labelW - 10, y: y + barH / 2 + 4, 'text-anchor': 'end', 'font-size': 12, fill: '#1a2030' }, r.metric));
      const v = r.gap || 0;
      g.append(s('path', { class: 'bar', d: hbarPath(x(0), x(v), y, barH), fill: v >= 0 ? '#2a78d6' : '#e34948' }));
      g.append(s('text', { x: v >= 0 ? x(v) + 6 : x(v) - 6, y: y + barH / 2 + 4, 'text-anchor': v >= 0 ? 'start' : 'end', 'font-size': 11, fill: '#5a6474' }, pp(v)));
      const hit = s('rect', { class: 'hit', x: 0, y: y - 6, width: W, height: rowH });
      hit.addEventListener('pointermove', e => { g.classList.add('hl'); showTip(e, r.metric, [
        { color: base.color, label: base.short, value: pct(r.bfl) },
        { color: '#52514e', label: 'Peer average', value: pct(r.peer) },
        { color: v >= 0 ? '#2a78d6' : '#e34948', label: 'Gap', value: pp(v) }]); });
      hit.addEventListener('pointerleave', () => { g.classList.remove('hl'); hideTip(); });
      g.append(hit); svg.append(g);
    });
    holder.replaceChildren(svg);
  }

  // ── Chart: line chart by FY with crosshair ──
  function lineChart(holder, { years, series, fmt, axisFmt, minZero = true, height = 240 }) {
    const W = width(holder), H = height, L = 52, R = 16, Tp = 10, B = 26;
    const vals = series.flatMap(sr => years.map(y => sr.values[y]).filter(v => v != null));
    if (!vals.length) { holder.replaceChildren(h('div', { class: 'tpb-empty', text: 'No data in the Excel for this chart.' })); return; }
    let lo = minZero ? 0 : Math.min(...vals), hi = Math.max(...vals);
    if (!minZero) { const pad = (hi - lo) * 0.25 || hi * 0.05; lo = Math.max(0, lo - pad); hi = hi + pad; }
    const st = niceStep(hi - lo);
    lo = Math.floor(lo / st + 1e-9) * st; hi = Math.ceil(hi / st - 1e-9) * st;
    const xs = i => L + (W - L - R) * (years.length === 1 ? 0.5 : i / (years.length - 1));
    const y = v => Tp + (H - Tp - B) * (1 - (v - lo) / (hi - lo || 1));
    const svg = s('svg', { width: W, height: H, role: 'img' });
    for (let t = lo; t <= hi + st / 2; t += st) {
      svg.append(s('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), stroke: Math.abs(t) < 1e-12 ? '#c3c2b7' : '#e1e0d9', 'stroke-width': 1 }));
      svg.append(s('text', { x: L - 8, y: y(t) + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#898781' }, axisFmt(t)));
    }
    years.forEach((yr, i) => svg.append(s('text', { x: xs(i), y: H - 8, 'text-anchor': 'middle', 'font-size': 11, fill: '#898781' }, fy(yr))));
    series.forEach(sr => {
      let d = '', pen = false;
      years.forEach((yr, i) => { const v = sr.values[yr]; if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + xs(i) + ',' + y(v); pen = true; });
      svg.append(s('path', { d, fill: 'none', stroke: sr.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      years.forEach((yr, i) => { const v = sr.values[yr]; if (v != null) svg.append(s('circle', { cx: xs(i), cy: y(v), r: 4, fill: sr.color, stroke: '#fff', 'stroke-width': 2 })); });
    });
    const cross = s('line', { y1: Tp, y2: H - B, stroke: '#898781', 'stroke-width': 1, visibility: 'hidden' });
    svg.append(cross);
    const hit = s('rect', { class: 'hit', x: L, y: 0, width: W - L - R, height: H - B });
    hit.addEventListener('pointermove', e => {
      const rect = svg.getBoundingClientRect(), px = e.clientX - rect.left;
      let bi = 0, bd = 1e9; years.forEach((_, i) => { const dd = Math.abs(xs(i) - px); if (dd < bd) { bd = dd; bi = i; } });
      cross.setAttribute('x1', xs(bi)); cross.setAttribute('x2', xs(bi)); cross.setAttribute('visibility', 'visible');
      const yr = years[bi];
      showTip(e, yr, series.map(sr => ({ color: sr.color, label: sr.name, value: fmt(sr.values[yr]) }))
        .sort((a, b) => (parseFloat(String(b.value).replace(/[^\d.-]/g, '')) || -1e9) - (parseFloat(String(a.value).replace(/[^\d.-]/g, '')) || -1e9)));
    });
    hit.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); hideTip(); });
    svg.append(hit);
    holder.replaceChildren(svg);
  }

  // ── Data helpers ──
  const partOf = (c, part) => part === 'borrowing' ? c.borrowing : c.investments;
  function yearsFor(part) {
    const set = new Set(); companies.forEach(c => (partOf(c, part)?.years || []).forEach(y => set.add(y)));
    return [...set].sort((a, b) => +a.slice(2) - +b.slice(2));
  }
  function mixValues(c, part, year, unit) {
    const p = partOf(c, part); if (!p || !p.years.includes(year)) return null;
    const out = {}; const src = unit === 'amount' ? p.mix.amounts : p.mix.shares;
    for (const cat of p.mix.categories) out[cat] = src[cat][year];
    return out;
  }
  function peerAvg(cats, part, year, unit) {
    const out = {};
    cats.forEach(cat => {
      const vs = peers.map(c => mixValues(c, part, year, unit)).filter(Boolean).map(m => m[cat] || 0);
      out[cat] = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
    });
    return out;
  }

  function filters(...kids) { return h('div', { class: 'tpb-filters' }, ...kids); }
  function yearSelect(years, value, onchange, label = 'Financial year') {
    const sel = h('select', { 'aria-label': label, onchange: e => onchange(e.target.value) }, years.map(y => h('option', { value: y, text: y })));
    sel.value = years.includes(value) ? value : years[years.length - 1];
    return [h('label', { text: label }), sel];
  }
  function seg(options, value, onchange) {
    return h('div', { class: 'tpb-seg', role: 'group' }, options.map(o =>
      h('button', { type: 'button', 'aria-pressed': String(o.value === value), onclick: () => onchange(o.value), text: o.label })));
  }

  // ── Views ──
  function render() {
    hideTip();
    const tab = TABS[currentTabIdx] || TABS[0];
    view.replaceChildren(basisBar());
    try {
      ({ overview: renderOverview, mix: renderMix, kpi: renderKpi, compare: renderCompare, company: renderCompany, insights: renderInsights, empty: renderEmpty,
         quarterly: renderQuarterly, lenders: renderLenders, detail: renderDetail })[tab.kind](tab);
    } catch (e) {
      console.error(e);
      view.replaceChildren(h('div', { class: 'tpb-empty', text: 'Could not draw this dashboard: ' + e.message }));
    }
  }


  function basisBar() {
    const missing = BASIS === 'consolidated' && DATA.consolidated ? (DATA.consolidated.no_consolidated || []) : [];
    const nameOf = k => ((DATA.standalone.companies || []).find(c => c.key === k) || { short: k }).short;
    return h('div', { class: 'tpb-basis' },
      h('span', { class: 'tpb-basis-lab', text: 'Financial statements' }),
      seg([{ value: 'standalone', label: 'Standalone' }, { value: 'consolidated', label: 'Consolidated' }], BASIS, switchBasis),
      h('span', { class: 'tpb-basis-note', text: BASIS === 'consolidated'
        ? 'Group figures from consolidated statements only; nothing is taken from standalone reports.' + (missing.length ? ` No consolidated figures found for: ${missing.map(nameOf).join(', ')}.` : '')
        : 'Company\u2019s own (standalone) figures.' }));
  }

  // ── Design pieces: hero band, sparkline, funding-mix stack, league table ──
  const MIX_COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6'];
  const OTHER_COLOR = '#b4b2a9';
  const inkOn = c => (c === '#eda100' ? '#0b0b0b' : '#ffffff');
  const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th');
  // rank of `who` among companies with a value (1 = highest, or lowest when asc)
  function rankOf(who, get, asc) {
    const vals = companies.map(c => ({ c, v: get(c) })).filter(x => x.v != null && !isNaN(x.v));
    vals.sort((a, b) => asc ? a.v - b.v : b.v - a.v);
    const i = vals.findIndex(x => x.c === who);
    return i < 0 ? null : { n: i + 1, of: vals.length };
  }
  function sparkline(values, { w = 128, hgt = 34, color = '#ffffff', fmt = v => v } = {}) {
    const pts = values.filter(p => p.v != null && !isNaN(p.v));
    if (pts.length < 2) return null;
    const vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || Math.abs(hi) || 1;
    const x = i => 4 + i * (w - 8) / (pts.length - 1), y = v => hgt - 5 - (v - lo) / span * (hgt - 10);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
    const svg = s('svg', { width: w, height: hgt, viewBox: `0 0 ${w} ${hgt}`, class: 'tpb-spark', role: 'img',
      'aria-label': pts.map(p => `${p.y} ${fmt(p.v)}`).join(', ') },
      s('path', { d, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: 0.95 }),
      s('circle', { cx: x(pts.length - 1), cy: y(pts[pts.length - 1].v), r: 3.5, fill: color }));
    svg.append(s('title', {}, pts.map(p => `${p.y}: ${fmt(p.v)}`).join('  ·  ')));
    return svg;
  }
  const series = (obj, years) => (years || Object.keys(obj || {}).sort((a, b) => +a.slice(2) - +b.slice(2))).map(y => ({ y, v: (obj || {})[y] }));

  function heroKpi(label, value, sub, rank, spark) {
    return h('div', { class: 'tpb-hk' },
      h('div', { class: 'tpb-hk-top' }, h('span', { class: 'k', text: label }), rank ? h('span', { class: 'tpb-rank', text: rank }) : null),
      h('div', { class: 'v' + (/^[₹+−\-\d]/.test(String(value)) ? '' : ' txt'), text: value }),
      h('div', { class: 'tpb-hk-bot' }, h('span', { class: 'd' }, ...(Array.isArray(sub) ? sub : [sub || ''])), spark));
  }
  function hero(title, meta, kpis, accent, actions) {
    return h('section', { class: 'tpb-hero', style: accent ? `--tpb-accent:${accent}` : null },
      h('div', { class: 'tpb-hero-head' },
        h('div', {}, h('div', { class: 'tpb-eyebrow', text: 'Treasury Peer Benchmarking' }), h('h2', { text: title }), h('div', { class: 'tpb-hero-meta', text: meta })),
        actions || null),
      h('div', { class: 'tpb-hero-kpis' }, kpis.filter(Boolean)));
  }

  // 100% stacked bars: one row per company (or per year), segments = instruments
  function mixStack(holder, part, year, unit) {
    return stackRows(holder, companies.map(c => {
      const p = partOf(c, part);
      return { label: c.short, bold: c === base, title: `${c.name} · ${year}`, m: mixValues(c, part, year, 'share'),
        amount: k => p && p.mix.amounts[k] && p.mix.amounts[k][year], missing: `not available for ${year}` };
    }), part, unit);
  }
  // label inside a bar segment: ₹ crore when the ₹ view is on (shortened to fit), else the share
  const segText = (unit, share, amount, w) => {
    if (unit !== 'amount') return w > 40 ? (share * 100).toFixed(0) + '%' : '';
    if (amount == null) return '';
    const full = Math.round(amount).toLocaleString('en-IN');
    if (full.length * 6.6 + 10 < w) return full;
    const k = amount >= 100000 ? (amount / 100000).toFixed(1) + 'L' : amount >= 1000 ? (amount / 1000).toFixed(amount >= 10000 ? 0 : 1) + 'k' : String(Math.round(amount));
    return k.length * 6.6 + 8 < w ? k : '';
  };
  function stackRows(holder, rowsC, part, unit) {
    const totals = {};
    rowsC.forEach(({ m }) => m && Object.entries(m).forEach(([k, v]) => { totals[k] = (totals[k] || 0) + (v || 0); }));
    const cats = Object.keys(totals).filter(k => totals[k] > 0).sort((a, b) => totals[b] - totals[a]);
    const top = cats.slice(0, cats.length > 8 ? 7 : 8), rest = cats.filter(k => !top.includes(k));
    const keys = rest.length ? [...top, 'Other'] : top;
    const color = k => k === 'Other' ? OTHER_COLOR : MIX_COLORS[top.indexOf(k)] || OTHER_COLOR;
    const W = width(holder), labelW = Math.min(150, W * 0.24), barH = 26, gap = 14, padT = 4;
    const H = padT + rowsC.length * (barH + gap);
    const svg = s('svg', { width: W, height: H, role: 'img', 'aria-label': `${part === 'borrowing' ? 'Borrowing' : 'Investment'} mix` });
    rowsC.forEach((row, i) => {
      const { m } = row, y = padT + i * (barH + gap);
      svg.append(s('text', { x: labelW - 12, y: y + barH / 2 + 4, 'text-anchor': 'end', 'font-size': 12.5, 'font-weight': row.bold ? 700 : 500, fill: '#1a2030' }, row.label));
      if (!m) { svg.append(s('text', { x: labelW, y: y + barH / 2 + 4, 'font-size': 12, fill: '#898781' }, row.missing || 'not available')); return; }
      const vals = keys.map(k => ({ k, v: k === 'Other' ? rest.reduce((a, r) => a + (m[r] || 0), 0) : (m[k] || 0) })).filter(x => x.v > 0.0005);
      const sum = vals.reduce((a, x) => a + x.v, 0) || 1, avail = W - labelW - 4 - (vals.length - 1) * 2;
      let x = labelW;
      vals.forEach((seg, j) => {
        const w = Math.max(1, seg.v / sum * avail), first = j === 0, last = j === vals.length - 1, r = 5;
        const g = s('g', {});
        const path = first && last ? `M${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + barH - r}Q${x + w},${y + barH} ${x + w - r},${y + barH}H${x + r}Q${x},${y + barH} ${x},${y + barH - r}V${y + r}Q${x},${y} ${x + r},${y}Z`
          : first ? `M${x + r},${y}H${x + w}V${y + barH}H${x + r}Q${x},${y + barH} ${x},${y + barH - r}V${y + r}Q${x},${y} ${x + r},${y}Z`
          : last ? `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + barH - r}Q${x + w},${y + barH} ${x + w - r},${y + barH}H${x}Z`
          : `M${x},${y}H${x + w}V${y + barH}H${x}Z`;
        g.append(s('path', { d: path, fill: color(seg.k), class: 'bar' }));
        const amount = row.amount ? (seg.k === 'Other' ? rest.reduce((a, r) => a + (row.amount(r) || 0), 0) : row.amount(seg.k)) : null;
        const lab = segText(unit, seg.v / sum, amount, w);
        if (lab) g.append(s('text', { x: x + w / 2, y: y + barH / 2 + 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: inkOn(color(seg.k)), 'pointer-events': 'none' }, lab));
        const hit = s('rect', { x, y: y - 3, width: w + 2, height: barH + 6, class: 'hit' });
        hit.addEventListener('mousemove', e => { g.classList.add('hl'); showTip(e, row.title || row.label, [{ color: color(seg.k), value: pct(seg.v / sum), label: seg.k + (seg.k === 'Other' ? ` (${rest.join(', ')})` : '') }, ...(amount ? [{ value: cr(amount), label: 'amount' }] : [])]); });
        hit.addEventListener('mouseleave', () => { g.classList.remove('hl'); hideTip(); });
        g.append(hit); svg.append(g);
        x += w + 2;
      });
    });
    holder.replaceChildren(svg);
    return keys.map(k => ({ color: color(k), label: k }));
  }

  // Columns over the years (single series), value on each column, growth below the axis
  function columnChart(holder, { years, values, color, fmt, axisFmt }) {
    const pts = years.map(y => ({ y, v: values[y] })).filter(p => p.v != null);
    if (!pts.length) { holder.replaceChildren(h('div', { class: 'tpb-empty', text: 'No data.' })); return; }
    const W = width(holder), Hh = 230, L = 48, R = 10, Tp = 22, B = 40;
    const max = niceMax(Math.max(...pts.map(p => p.v)) * 1.08), bw = Math.min(56, (W - L - R) / pts.length * 0.56);
    const xs = i => L + (W - L - R) * (i + 0.5) / pts.length, y = v => Tp + (Hh - Tp - B) * (1 - v / max);
    const svg = s('svg', { width: W, height: Hh, role: 'img', 'aria-label': pts.map(p => `${p.y} ${fmt(p.v)}`).join(', ') });
    ticks(max).forEach(t => {
      svg.append(s('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), stroke: t ? '#eef0f3' : '#c3c2b7' }));
      svg.append(s('text', { x: L - 8, y: y(t) + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#898781' }, axisFmt(t)));
    });
    pts.forEach((p, i) => {
      const x0 = xs(i) - bw / 2, y0 = y(p.v), base0 = y(0), r = Math.min(5, bw / 2, base0 - y0), g = s('g', {});
      g.append(s('path', { d: `M${x0},${base0}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + bw - r}Q${x0 + bw},${y0} ${x0 + bw},${y0 + r}V${base0}Z`, fill: color, class: 'bar' }));
      g.append(s('text', { x: xs(i), y: y0 - 7, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 600, fill: '#1a2030' }, axisFmt(p.v)));
      g.append(s('text', { x: xs(i), y: Hh - B + 16, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#52514e' }, p.y));
      const prev = pts[i - 1], gr = prev ? p.v / prev.v - 1 : null;
      if (gr != null) g.append(s('text', { x: xs(i), y: Hh - B + 31, 'text-anchor': 'middle', 'font-size': 10.5, 'font-weight': 600, fill: gr >= 0 ? '#006300' : '#b42318' }, (gr >= 0 ? '+' : '−') + Math.abs(gr * 100).toFixed(1) + '%'));
      const hit = s('rect', { x: xs(i) - (W - L - R) / pts.length / 2, y: Tp - 10, width: (W - L - R) / pts.length, height: Hh - Tp - B + 10, class: 'hit' });
      hit.addEventListener('mousemove', e => { g.classList.add('hl'); showTip(e, p.y, [{ color, value: fmt(p.v), label: 'total borrowings' }, ...(gr != null ? [{ value: (gr >= 0 ? '+' : '−') + Math.abs(gr * 100).toFixed(1) + '%', label: `vs ${prev.y}` }] : [])]); });
      hit.addEventListener('mouseleave', () => { g.classList.remove('hl'); hideTip(); });
      g.append(hit); svg.append(g);
    });
    holder.replaceChildren(svg);
  }

  // Scorecard: the CFO table — value, prior year, change, peer average, rank, trend
  function scorecard(c, year) {
    const others = companies.filter(x => x !== c), b = c.borrowing, inv = c.investments;
    const prevOf = y => 'FY' + String(+y.slice(2) - 1).padStart(2, '0'), py = prevOf(year);
    const growthOf = (x, y) => { const t = x.borrowing.total; return t[y] != null && t[prevOf(y)] ? t[y] / t[prevOf(y)] - 1 : null; };
    const top3Of = (x, y) => { const m = mixValues(x, 'borrowing', y, 'share'); return m ? Object.values(m).sort((a, z) => z - a).slice(0, 3).reduce((a, v) => a + (v || 0), 0) : null; };
    const metrics = [
      { name: 'Total borrowings', get: (x, y) => x.borrowing.total[y], fmt: cr, delta: (a, z) => growth(a, z), asc: false },
      { name: 'Borrowing growth (YoY)', get: growthOf, fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(1) + '%', delta: (a, z) => pp(a - z), asc: false },
      { name: 'Average borrowing cost', get: (x, y) => x.borrowing.avg_cost && x.borrowing.avg_cost[y], fmt: v => pct(v, 2), delta: (a, z) => bps(a - z), asc: true, better: 'low' },
      { name: 'Finance cost', get: (x, y) => x.borrowing.finance_cost && x.borrowing.finance_cost[y], fmt: cr, delta: (a, z) => growth(a, z), asc: false },
      { name: 'Investment book', get: (x, y) => x.investments && x.investments.total[y], fmt: cr, delta: (a, z) => growth(a, z), asc: false },
      { name: 'Top-3 funding concentration', get: top3Of, fmt: v => pct(v), delta: (a, z) => pp(a - z), asc: true, better: 'low' },
    ];
    const rows = metrics.map(mt => {
      const v = mt.get(c, year), p = mt.get(c, py);
      const ov = others.map(x => mt.get(x, year)).filter(x => x != null && !isNaN(x));
      const avg = ov.length ? ov.reduce((a, z) => a + z, 0) / ov.length : null;
      const rk = rankOf(c, x => mt.get(x, year), mt.asc);
      const trend = sparkline((b.years || []).map(y => ({ y, v: mt.get(c, y) })), { w: 96, hgt: 26, color: '#0f2d52', fmt: mt.fmt });
      return { mt, v, p, avg, rk, trend };
    }).filter(r => r.v != null && !isNaN(r.v));
    return h('div', { class: 'tpb-table-wrap' }, h('table', { class: 'tpb-score' },
      h('thead', {}, h('tr', {}, ['Metric', year, py, 'Change', `Peer avg (${others.length})`, 'Rank', 'Trend'].map((t, i) => h('th', { class: i && i < 6 ? 'n' : '', text: t })))),
      h('tbody', {}, rows.map(r => {
        const vsAvg = r.avg != null ? r.v - r.avg : null, good = vsAvg == null || !r.mt.better ? null : (r.mt.better === 'low' ? vsAvg <= 0 : vsAvg >= 0); // only where lower/higher is clearly better
        return h('tr', {},
          h('td', {}, h('b', { text: r.mt.name })),
          h('td', { class: 'n tpb-score-v', text: r.mt.fmt(r.v) }),
          h('td', { class: 'n', text: r.p != null && !isNaN(r.p) ? r.mt.fmt(r.p) : '—' }),
          h('td', { class: 'n', text: r.p != null && !isNaN(r.p) ? r.mt.delta(r.v, r.p) : '—' }),
          h('td', { class: 'n' }, r.avg != null ? r.mt.fmt(r.avg) : '—', good != null ? h('span', { class: 'tpb-flag ' + (good ? 'good' : 'bad'), title: good ? 'better than peer average' : 'worse than peer average', text: good ? '▲ better' : '▼ worse' }) : null),
          h('td', { class: 'n' }, r.rk ? h('span', { class: 'tpb-rankpill' + (r.rk.n === 1 ? ' first' : ''), text: `${r.rk.n} / ${r.rk.of}` }) : '—'),
          h('td', {}, r.trend || ''));
      }))));
  }
  function othersAvgMix(c, part, year, cats) {
    const out = {};
    const ms = companies.filter(x => x !== c).map(x => mixValues(x, part, year, 'share')).filter(Boolean);
    cats.forEach(k => { out[k] = ms.length ? ms.reduce((a, m) => a + (m[k] || 0), 0) / ms.length : null; });
    return out;
  }

  // League table: size, growth, cost and investment book of every NBFC, bars inline
  const prevFY = y => 'FY' + String(+String(y).slice(2) - 1).padStart(2, '0');
  const isValidated = (c, part, y) => ((c.validated_years || {})[part] || []).includes(y);
  function leagueTable(year) {
    const prev = prevFY(year);
    const lq = (typeof latestQ === 'function') ? latestQ('borrowing') : null;
    const g = (a, b) => a != null && b ? a / b - 1 : null;
    const rows = companies.map(c => {
      const b = c.borrowing, inv = c.investments, q = c.quarterly;
      return { c, tot: b.total[year], totP: b.total[prev], growth: g(b.total[year], b.total[prev]), cost: b.avg_cost && b.avg_cost[year],
               inv: inv && inv.total[year], invP: inv && inv.total[prev], invG: inv ? g(inv.total[year], inv.total[prev]) : null,
               qTot: q && lq ? q.borrowing.total[lq] : null, qInv: q && lq && q.investments ? q.investments.total[lq] : null };
    }).sort((a, b) => (b.tot || 0) - (a.tot || 0));
    const baseCost = rows.find(r => r.c === base)?.cost;
    const tick = (c, part, y) => (c.validated || []).some(v => v.startsWith(y + ' ' + part)) ? h('span', { class: 'tpb-ok', title: 'Corrected by Treasury', text: '✔' }) : null;
    const gCell = v => h('td', { class: 'n ' + (v == null ? '' : v >= 0 ? 'pos' : 'neg'), text: v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(1) + '%' });
    const amt = (v, c, part, y) => h('td', { class: 'n' }, v != null ? cr(v) : '—', v != null ? tick(c, part, y) : null);
    const head = [['NBFC', ''], [`Borrowings ${year}`, 'n'], [`Borrowings ${prev}`, 'n'], ['YoY', 'n'], ...(lq ? [[`Borrowings ${lq}`, 'n']] : []),
                  [`Avg cost ${year}`, 'n'], [`vs ${base.short}`, 'n'], [`Investments ${year}`, 'n'], [`Investments ${prev}`, 'n'], ['YoY', 'n'], ...(lq ? [[`Investments ${lq}`, 'n']] : [])];
    return h('div', { class: 'tpb-table-wrap' }, h('table', { class: 'tpb-league' },
      h('thead', {}, h('tr', {}, head.map(([t, cl]) => h('th', { class: cl, text: t })))),
      h('tbody', {}, rows.map(r => h('tr', { class: r.c === base ? 'is-base' : '' },
        h('td', {}, h('span', { class: 'tpb-dot', style: `background:${r.c.color}` }), h('b', { text: r.c.short }), r.c === base ? h('span', { class: 'tpb-basetag', text: 'base' }) : null),
        amt(r.tot, r.c, 'borrowing', year), amt(r.totP, r.c, 'borrowing', prev), gCell(r.growth),
        ...(lq ? [h('td', { class: 'n', text: r.qTot != null ? cr(r.qTot) : '—' })] : []),
        h('td', { class: 'n', text: pct(r.cost, 2) }),
        h('td', { class: 'n', text: r.c === base || r.cost == null || baseCost == null ? '—' : bps(r.cost - baseCost) }),
        amt(r.inv, r.c, 'investments', year), amt(r.invP, r.c, 'investments', prev), gCell(r.invG),
        ...(lq ? [h('td', { class: 'n', text: r.qInv != null ? cr(r.qInv) : '—' })] : []))))));
  }

  // BFL vs peer average for any year (the collector drafts this only for the default year)
  function summaryFor(part, yr) {
    const book = c => part === 'borrowing' ? c.borrowing : c.investments;
    const cats = [...new Set(companies.flatMap(c => book(c) ? book(c).mix.categories : []))].filter(k => !/not split/.test(k));
    // a company with a book that year but nothing in a category counts as 0%, not as missing
    const share = (c, k) => { const b = book(c); return b && b.total && b.total[yr] != null ? ((b.mix.shares[k] || {})[yr] ?? 0) : null; };
    const rows = cats.map(k => {
      const bv = share(base, k), pv = peers.map(c => share(c, k)).filter(v => v != null);
      const peer = pv.length ? pv.reduce((a, v) => a + v, 0) / pv.length : null;
      return { metric: k, bfl: bv, peer, gap: bv != null && peer != null ? bv - peer : null };
    }).filter(r => (r.bfl || 0) > 0.0005 || (r.peer || 0) > 0.0005);
    if (part === 'borrowing') {
      const pc = peers.map(c => c.borrowing.avg_cost && c.borrowing.avg_cost[yr]).filter(v => v != null);
      const bc = base.borrowing.avg_cost && base.borrowing.avg_cost[yr];
      if (bc != null && pc.length) rows.push({ metric: 'Average borrowing cost', bfl: bc, peer: pc.reduce((a, v) => a + v, 0) / pc.length, gap: bc - pc.reduce((a, v) => a + v, 0) / pc.length });
    }
    return rows.length ? { kind: part === 'borrowing' ? 'borrowing' : 'investment', fy: yr, rows } : null;
  }

  /* ══ Detailed tables, laid out like the Treasury workbook ══
     Sections with subtotals, ₹ crore and % of total for every year, finance cost and average
     cost, and where each year's figures come from. Click an instrument for its lenders (KID). */
  const SECTIONS_ORDER = ['Debt Securities', 'Borrowings (other than debt securities)', 'Deposits', 'Subordinated Liabilities'];
  const sectionOf = r => {
    const s0 = String(r.section || '').toLowerCase();
    if (/borrow|other\s+than/.test(s0)) return SECTIONS_ORDER[1];      // "Borrowings (other than debt securities)" first
    if (/debt\s*secur/.test(s0)) return SECTIONS_ORDER[0];
    if (/deposit/.test(s0)) return SECTIONS_ORDER[2];
    if (/subordinat/.test(s0)) return SECTIONS_ORDER[3];
    const k = r.category || '';
    if (/NCDs|Commercial paper|ECB bonds|Debt securities/.test(k)) return SECTIONS_ORDER[0];
    if (k === 'Deposits') return SECTIONS_ORDER[2];
    if (k === 'Subordinated debt') return SECTIONS_ORDER[3];
    return SECTIONS_ORDER[1];
  };
  const LENDER_INST = { 'Secured NCDs': /ncd|debenture|bond/i, 'Unsecured NCDs': /ncd|debenture|bond/i, 'Commercial paper': /\bcp\b|commercial/i,
    'Bank term loans': /term\s*loan|bank|\btl\b/i, 'FI & NHB loans': /nhb|sidbi|nabard|refinance|institution/i, 'Cash credit & WCDL': /cash\s*credit|wcdl|overdraft|working/i,
    'ECB loans': /ecb|external/i, 'ECB bonds': /ecb|external|bond|note/i, 'Securitisation': /securiti|ptc|assignment/i, 'Subordinated debt': /sub-?ord|tier/i };
  const V = x => x == null ? null : (typeof x === 'object' ? x.v : x);
  // the latest KID lists for a company (secured / unsecured facilities, NCDs by ISIN, CP / NCD holders, foreign)
  function kidLists(c) {
    const q = c.quarterly; if (!q) return null;
    const ps = Object.keys(q.detail || {}).filter(p => q.detail[p].lists).sort((a, b) => qKey(a) - qKey(b));
    const p = ps[ps.length - 1];
    return p ? { p, ...q.detail[p].lists } : null;
  }
  function lenderPanel(c, cat) {
    const L = kidLists(c);
    const box = (title, cols, rows) => {
      const tot = rows.reduce((a, r) => a + (r._amt || 0), 0);
      return h('div', { class: 'tpb-xl-lenders' }, h('b', { text: `${title} — ${c.short}, KID as on ${L.as_of || L.p}${L.filed ? ' (filed ' + L.filed + ')' : ''}. Shares add to 100% of the items listed.` }),
        table([...cols, { label: '₹ crore', num: 1, get: r => r._amt != null ? cr(r._amt) : '—' }, { label: '% of listed', num: 1, get: r => tot && r._amt != null ? pct(r._amt / tot) : '—' }],
          rows.sort((x, y) => (y._amt || 0) - (x._amt || 0)), { open: true }),
        L.url ? h('div', { class: 'tpb-q-src' }, 'Source: ', h('a', { href: L.url, target: '_blank', rel: 'noopener', text: 'KID document' })) : null);
    };
    if (L) {
      const fac = re => [...(L.secured_facilities || []), ...(L.unsecured_facilities || [])].filter(f => re.test(f.facility_type || '') || re.test(f.lender || ''));
      const groupBy = (rows, key) => { const m = new Map(); for (const r of rows) { const k = r[key]; const o = m.get(k) || { name: k, _amt: 0, n: 0 }; o._amt += V(r.outstanding) || 0; o.n++; m.set(k, o); } return [...m.values()]; };
      if (cat === 'Bank term loans' || cat === 'Cash credit & WCDL' || cat === 'FI & NHB loans') {
        const re = cat === 'Bank term loans' ? /term/i : cat === 'Cash credit & WCDL' ? /cash\s*credit|wcdl|working|overdraft|\bcc\b|\bod\b/i : /nhb|sidbi|nabard|refinance|institution/i;
        const rows = groupBy(fac(re), 'lender');
        if (rows.length) return box(`${cat}: by lender`, [{ label: 'Lender', get: r => r.name }, { label: 'Facilities', num: 1, get: r => r.n }], rows);
      }
      if (/NCDs/.test(cat) && (L.ncd_holders || []).length) return box('Top debt / NCD holders', [{ label: 'Holder', get: r => r.name }], L.ncd_holders.map(r => ({ ...r, _amt: V(r.amount) })));
      if (/NCDs/.test(cat) && (L.ncds || []).length) {
        const sec = cat === 'Secured NCDs';
        const rows = L.ncds.filter(n => n.secured === sec).map(n => ({ ...n, _amt: V(n.amount) }));
        if (rows.length) return box(`${cat} outstanding, by ISIN`, [{ label: 'ISIN', get: r => r.isin }, { label: 'Coupon', num: 1, get: r => r.coupon ? pct(V(r.coupon), 2) : '—' }, { label: 'Maturity', get: r => r.maturity || '' }], rows);
      }
      if (cat === 'Commercial paper' && (L.cp_holders || []).length) return box('Top 10 commercial paper holders', [{ label: 'Holder', get: r => r.name }], L.cp_holders.map(r => ({ ...r, _amt: V(r.amount) })));
      if (/ECB/.test(cat) && (L.foreign_borrowings || []).length) return box('Borrowings from foreign lenders / FPIs', [{ label: 'Lender', get: r => r.lender }, { label: 'Type', get: r => r.type }], L.foreign_borrowings.map(r => ({ ...r, _amt: V(r.amount) })));
    }
    return h('div', { class: 'tpb-xl-lenders' }, `No lender-wise detail for ${cat} in ${c.short}'s latest Key Information Document yet. It appears here once a KID listing it has been read.`);
  }
  function sourceCell(c, part, y) {
    const s0 = c.sources && c.sources[y];
    if (!s0) return '—';
    const book = part === 'borrowing' ? c.borrowing : c.investments;
    const noteRow = book && book.rows.find(r => r.src === 'annual-note' && r.values[y] != null);
    if (noteRow) {
      const pages = [...new Set(book.rows.filter(r => r.src === 'annual-note' && r.values[y] != null).map(r => r.pages && r.pages[y]).filter(Boolean))].sort((a, b) => a - b);
      return h('a', { href: ((noteRow.urls && noteRow.urls[y]) || noteRow.url) + (pages[0] ? '#page=' + pages[0] : ''), target: '_blank', rel: 'noopener', text: `Annual report notes, p.${pages.slice(0, 3).join(', ')}${pages.length > 3 ? '…' : ''}` });
    }
    const what = s0.via === 'quarterly filings' ? s0.report + ' filing' : 'Annual report' + (s0.pages && (s0.pages[part === 'borrowing' ? 'borrowings' : 'investments']) ? ' p.' + s0.pages[part === 'borrowing' ? 'borrowings' : 'investments'] : '');
    return s0.url ? h('a', { href: s0.url, target: '_blank', rel: 'noopener', text: what }) : what;
  }
  function excelTable(c, part) {
    const book = part === 'borrowing' ? c.borrowing : c.investments;
    if (!book || !book.years.length) return h('div', { class: 'tpb-empty', text: `No ${part === 'borrowing' ? 'borrowing' : 'investment'} figures for ${c.short} yet.` });
    const years = book.years.slice();
    const tot = y => book.total[y];
    const num = v => v == null ? '' : Math.abs(v) < 0.005 ? '–' : v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const shr = (v, y) => v == null || !tot(y) ? '' : Math.abs(v) < 0.005 ? '–' : (v / tot(y) * 100).toFixed(1) + '%';
    const first = years[0], last = years[years.length - 1];
    // each year once, with its ₹ crore and/or % of total; header and first column stay in view.
    // View: ₹ and % / ₹ only / % only, and all years or the latest 3 (state kept while the page is open)
    const mode = state.xlCols || 'both', showA = mode !== 'pct', showP = mode !== 'amt';
    const shownYears = state.xlYears === 'recent' ? years.slice(-3) : years;
    const per = (showA ? 1 : 0) + (showP ? 1 : 0);
    const NCOL = shownYears.length * per + 2;
    // shorter label on screen (numbering and note references dropped); the full wording on hover and in the download
    const shortLabel = t => String(t || '').replace(/^\s*\((?:[ivx]{1,4}|[a-h])\)\s+/i, '').replace(/^\s*(?:[a-h]|[ivx]{1,4})[.)]\s+/i, '')
      .replace(/\s*\((?:refer|see)[^()]*(?:\([^()]*\)[^()]*)*\)?/ig, '').replace(/\s*refer\s+notes?\s+below/ig, '').replace(/\*+/g, '').replace(/\s{2,}/g, ' ').trim();
    const f0 = shownYears[0];
    const head = [h('tr', { class: 'tpb-xl-h1' }, h('th', { class: 'tpb-xl-corner', text: part === 'borrowing' ? 'Instrument' : 'Instrument / bucket' }),
        ...shownYears.map(y => h('th', { class: 'c tpb-xl-yr', colspan: String(per), text: y })),
        h('th', { class: 'n', text: `${last} vs ${f0}` })),
      h('tr', { class: 'tpb-xl-h2' }, h('th', { class: 'tpb-xl-corner' }), ...shownYears.flatMap(y => [...(showA ? [h('th', { class: 'n tpb-xl-yr', text: '₹ cr' })] : []), ...(showP ? [h('th', { class: 'n' + (showA ? '' : ' tpb-xl-yr'), text: '%' })] : [])]), h('th', { class: 'n', text: 'share' }))];
    const cells = (vals, y) => [...(showA ? [h('td', { class: 'n tpb-xl-yr', text: num(vals[y]) })] : []), ...(showP ? [h('td', { class: 'n tpb-xl-pc' + (showA ? '' : ' tpb-xl-yr'), text: shr(vals[y], y) })] : [])];
    const tr = (label, vals, cls, onclick) => {
      const full = typeof label === 'string' ? label : (label.getAttribute && label.getAttribute('data-full')) || label.textContent;
      const row = h('tr', { class: cls || '' }, h('td', { class: 'tpb-xl-label' + (onclick ? ' tpb-xl-click' : ''), title: (onclick ? 'Show lenders · ' : '') + full, 'data-full': full, onclick }, typeof label === 'string' ? shortLabel(label) : label),
        ...shownYears.flatMap(y => cells(vals, y)),
        h('td', { class: 'n', text: vals[f0] != null && vals[last] != null && tot(f0) && tot(last) ? pp(vals[last] / tot(last) - vals[f0] / tot(f0)) : '' }));
      return row;
    };
    // a section's lines can be folded away (its total stays); state kept while the page is open
    state.xlFold = state.xlFold || {};
    const foldKey = sec => `${c.key}|${part}|${sec}`;
    const secRow = sec => {
      const btn = h('button', { type: 'button', class: 'tpb-xl-fold', 'aria-expanded': String(!state.xlFold[foldKey(sec)]), text: state.xlFold[foldKey(sec)] ? '+' : '−' });
      const row = h('tr', { class: 'tpb-xl-sec' }, h('td', { class: 'tpb-xl-label' }, btn, ' ', sec), h('td', { colspan: String(NCOL - 1) }));
      const toggle = () => {
        const shut = !state.xlFold[foldKey(sec)]; state.xlFold[foldKey(sec)] = shut;
        btn.textContent = shut ? '+' : '−'; btn.setAttribute('aria-expanded', String(!shut));
        row.closest('tbody').querySelectorAll(`tr[data-sec="${CSS.escape(sec)}"]`).forEach(x => { x.hidden = shut; });
      };
      row.addEventListener('click', toggle);
      return row;
    };
    const body = h('tbody');
    const rowsBySec = new Map();
    const items = book.rows.filter(r => Object.keys(r.values || {}).length);
    if (part === 'borrowing') {
      for (const r of items) { const k = sectionOf(r); if (!rowsBySec.has(k)) rowsBySec.set(k, []); rowsBySec.get(k).push(r); }
      const secSum = {};
      for (const sec of SECTIONS_ORDER) {
        const list = rowsBySec.get(sec); if (!list) continue;
        body.append(secRow(sec));
        const sum = {};
        for (const r of list) {
          for (const y of years) if (r.values[y] != null) sum[y] = (sum[y] || 0) + r.values[y];
          const row = tr(r.src === 'annual-note' ? h('span', { 'data-full': r.label, title: `${r.label} — Note ${r.note || ''}${Object.keys(r.pages || {}).length ? ' · ' + Object.entries(r.pages).map(([y, p]) => y + ' p.' + p).join(', ') : ''}`, text: shortLabel(r.label) }) : r.label, r.values, '',
            r.category && LENDER_INST[r.category] ? e => {
              const nx = row.nextElementSibling;
              if (nx && nx.classList.contains('tpb-xl-drill')) { nx.remove(); return; }
              row.after(h('tr', { class: 'tpb-xl-drill', 'data-sec': sec }, h('td', { colspan: String(NCOL) }, lenderPanel(c, r.category))));
            } : null);
          row.setAttribute('data-sec', sec); row.hidden = !!state.xlFold[foldKey(sec)];
          body.append(row);
        }
        secSum[sec] = sum;
        body.append(tr('Total ' + sec, sum, 'tpb-xl-sub'));
      }
      const diff = {};
      for (const y of years) { const s1 = Object.values(secSum).reduce((a, o) => a + (o[y] || 0), 0); if (tot(y) != null && Math.abs(tot(y) - s1) > Math.max(1, tot(y) * 0.001)) diff[y] = tot(y) - s1; }
      if (Object.keys(diff).length) body.append(tr('Difference to reported total (not split)', diff, 'tpb-xl-diff'));
      body.append(tr('Total borrowings', Object.fromEntries(years.map(y => [y, tot(y)])), 'tpb-xl-total'));
      const extra = (label, obj, fmt) => body.append(h('tr', { class: 'tpb-xl-extra' }, h('td', { class: 'tpb-xl-label', text: label }),
        ...shownYears.flatMap(y => [h('td', { class: 'n tpb-xl-yr', text: obj && obj[y] != null ? fmt(obj[y]) : '' }), ...(per > 1 ? [h('td', {})] : [])]), h('td', {})));
      extra('Finance cost', book.finance_cost, num);
      extra('Average borrowing', book.avg_borrowing, num);
      extra('Average borrowing cost (%)', book.avg_cost, v => (v * 100).toFixed(2) + '%');
    } else {
      for (const r of items) body.append(tr(r.label, r.values, ''));
      const s1 = {}; for (const y of years) s1[y] = items.reduce((a, r) => a + (r.values[y] || 0), 0);
      const diff = {}; for (const y of years) if (tot(y) != null && Math.abs(tot(y) - s1[y]) > Math.max(1, tot(y) * 0.001)) diff[y] = tot(y) - s1[y];
      if (Object.keys(diff).length) body.append(tr('Difference to reported total (not split)', diff, 'tpb-xl-diff'));
      body.append(tr('Total investments', Object.fromEntries(years.map(y => [y, tot(y)])), 'tpb-xl-total'));
      if (book.net) body.append(tr('Total net investments (after impairment allowance)', book.net, 'tpb-xl-extra'));
    }
    const srcRow = h('tr', { class: 'tpb-xl-src' }, h('td', { class: 'tpb-xl-label', text: 'Source' }), ...shownYears.map(y => h('td', { class: 'n tpb-xl-yr', colspan: String(per) }, sourceCell(c, part, y))), h('td', {}));
    body.append(srcRow);
    const tableEl = h('table', { class: 'tpb-xl tpb-xl-compact' }, h('thead', {}, ...head), body);
    const secs = [...body.querySelectorAll('tr.tpb-xl-sec')];
    const foldAll = shut => secs.forEach(r => { const sec = r.textContent.replace(/^[+−]\s*/, '').trim(); if (!!state.xlFold[foldKey(sec)] !== shut) r.click(); });
    const tools = h('div', { class: 'tpb-xl-tools' },
      seg([{ value: 'both', label: '₹ and %' }, { value: 'amt', label: '₹ only' }, { value: 'pct', label: '% only' }], mode, v => { state.xlCols = v; render(); }),
      years.length > 3 ? seg([{ value: 'all', label: `All years (${years.length})` }, { value: 'recent', label: 'Latest 3' }], state.xlYears === 'recent' ? 'recent' : 'all', v => { state.xlYears = v; render(); }) : null,
      secs.length ? h('button', { type: 'button', class: 'tpb-edit', onclick: () => foldAll(false), text: '⊞ Expand all' }) : null,
      secs.length ? h('button', { type: 'button', class: 'tpb-edit', onclick: () => foldAll(true), text: '⊟ Collapse all' }) : null,
      h('span', { class: 'foot', text: 'Hover a line for its full wording as printed. Header and instrument column stay in view while scrolling.' }));
    return h('div', {}, tools, h('div', { class: 'tpb-table-wrap tpb-xl-wrap' }, tableEl));
  }
  /* ══ Download as Excel ══
     The detailed tables (and summary / league table) as a real .xlsx, built in the browser. */
  // Minimal .xlsx writer (no outside library, so it works on any network): sheets of
  // strings / numbers, number formats for ₹ and %, bold title row, column widths.
  const _crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = _crcT[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zipStore(files) {          // files: [{name, data: string}] -> Blob (ZIP, stored)
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    for (const f of files) {
      const name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
      const head = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0)];
      parts.push(new Uint8Array(head), name, data);
      central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), name);
      off += head.length + name.length + data.length;
    }
    const csize = central.reduce((a, x) => a + x.length, 0);
    const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(csize), ...u32(off), ...u16(0)]);
    return new Blob([...parts, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const xmlEsc = v => String(v).replace(/&/g, '&amp;').replace(/\x3c/g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const colName = i => { let s0 = ''; i++; while (i) { const m = (i - 1) % 26; s0 = String.fromCharCode(65 + m) + s0; i = Math.floor((i - 1) / 26); } return s0; };
  function buildXlsx(sheets) {        // sheets: [{name, rows: [[cell]]}]; cell = string | {v, z}
    const STY = { '#,##0.00': 1, '0.0%': 2, '0.00%': 3 };   // style ids (0 = default, 4 = bold)
    const sheetXml = sh => {
      const width = Math.max(1, ...sh.rows.map(r => r.length));
      const cols = `<cols><col min="1" max="1" width="50" customWidth="1"/>${width > 1 ? `<col min="2" max="${width}" width="15" customWidth="1"/>` : ''}</cols>`;
      const rows = sh.rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((c, ci) => {
        const ref = colName(ci) + (ri + 1);
        if (c && typeof c === 'object') return Number.isFinite(c.v) ? `<c r="${ref}" s="${STY[c.z] || 0}"><v>${c.v}</v></c>` : '';
        if (c === '' || c == null) return '';
        return `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="4"' : ''}><is><t xml:space="preserve">${xmlEsc(c)}</t></is></c>`;
      }).join('') + '</row>').join('');
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols}<sheetData>${rows}</sheetData></worksheet>`;
    };
    const files = [
      { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
      { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sh, i) => `<sheet name="${xmlEsc(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="12"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf numFmtId="10" applyNumberFormat="1"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>` },
      ...sheets.map((sh, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(sh) })),
    ];
    return zipStore(files);
  }
  // a rendered table -> rows of cells (numbers as numbers, % as fractions)
  function tableToAoa(tbl) {
    const out = [], carry = [];          // carry[i] = rows a rowspan cell still covers in column i
    for (const tr of tbl.querySelectorAll('tr')) {
      if (tr.classList.contains('tpb-xl-drill')) continue;   // lender panels opened on screen
      const row = [];
      const fill = () => { while (carry[row.length] > 0) { carry[row.length]--; row.push(''); } };
      for (const cell of tr.children) {
        fill();
        const rs = +(cell.getAttribute('rowspan') || 1); if (rs > 1) carry[row.length] = rs - 1;
        let t = ((cell.getAttribute && cell.getAttribute('data-full')) || cell.textContent || '').replace(/\s+/g, ' ').trim().replace(/ \(auto\)$/, '').replace(/^[+−] (?=\D)/, '');
        const span = +(cell.getAttribute('colspan') || 1);
        let v = t;
        const n = t.replace(/[₹,\s]|cr$/g, '').replace(/^−/, '-').replace(/✔$/, '');
        if (/^[+-]?\d+(\.\d+)?%$/.test(n)) v = { v: parseFloat(n) / 100, t: 'n', z: '0.0%' };
        else if (/^[+-]?\d+(\.\d+)?$/.test(n) && !/^FY|^Q\d/.test(t)) v = { v: parseFloat(n), t: 'n', z: '#,##0.00' };
        else if (t === '–') v = { v: 0, t: 'n', z: '#,##0.00' };
        row.push(v);
        for (let i = 1; i < span && span < 6; i++) row.push('');
      }
      fill();
      out.push(row);
    }
    return out;
  }
  const safeName = (n, used) => { let s0 = String(n).replace(/[\[\]\*\?\/\\:]/g, ' ').slice(0, 31); let i = 2; while (used.has(s0)) s0 = s0.slice(0, 28) + ' ' + i++; used.add(s0); return s0; };
  function download(fileName, sheets) {   // sheets: [{name, title, table: <table> | rows}]
    const used = new Set();
    const blob = buildXlsx(sheets.map(sh => ({ name: safeName(sh.name, used), rows: [[sh.title], [], ...(Array.isArray(sh.table) ? sh.table : tableToAoa(sh.table))] })));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = fileName + '.xlsx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const dlButton = (label, fn) => h('button', { type: 'button', class: 'tpb-edit tpb-dl', onclick: async e => {
    const b = e.currentTarget, old = b.textContent; b.disabled = true; b.textContent = 'Preparing…';
    try { await fn(); } finally { b.disabled = false; b.textContent = old; }
  }, text: label });
  const stamp = () => new Date().toISOString().slice(0, 10);
  // the full benchmarking workbook: summary, league table, then each NBFC's borrowing and investment tables
  async function downloadAll() {
    const yr = (T.summary.find(t => t.kind === 'borrowing') || {}).fy || T.default_year;
    const sheets = [];
    const sm = [['Metric', `${base.short} ${yr}`, `Peer avg ${yr}`, 'Gap vs peer avg', 'Remarks']];
    for (const part of ['borrowing', 'investments']) {
      const t = T.summary.find(x => x.kind === (part === 'borrowing' ? 'borrowing' : 'investment') && x.fy === yr) || summaryFor(part, yr);
      if (!t) continue;
      sm.push([], [part === 'borrowing' ? 'Borrowing instrument contribution mix' : 'Investment instrument contribution mix']);
      for (const r of t.rows) sm.push([r.metric, { v: r.bfl ?? 0, t: 'n', z: '0.00%' }, { v: r.peer ?? 0, t: 'n', z: '0.00%' }, { v: r.gap ?? 0, t: 'n', z: '0.00%' }, r.remark || '']);
    }
    sheets.push({ name: 'Summary', title: `${base.name} vs peers, ${yr} (peer average excludes ${base.short})`, table: sm });
    sheets.push({ name: 'League table', title: `Peer league table, ${yr}`, table: leagueTable(yr).querySelector('table') });
    for (const c of companies) {
      const parts = [['borrowing', 'Borrowings'], ['investments', 'Investments']].filter(([p]) => p === 'borrowing' ? c.borrowing.years.length : c.investments && c.investments.years.length);
      if (!parts.length) continue;
      const aoa = [];
      for (const [p, label] of parts) {
        const tbl = excelTable(c, p).querySelector('table');
        if (!tbl) continue;
        if (aoa.length) aoa.push([], []);
        aoa.push([`${c.name} – ${label} (₹ crore, ${BASIS_WORD})`], ...tableToAoa(tbl));
      }
      sheets.push({ name: c.short, title: `${c.name} – detailed tables`, table: aoa });
    }
    await download(`Treasury_Peer_Benchmarking_${stamp()}`, sheets);
  }
  function excelCard(c, part) {
    const name = part === 'borrowing' ? 'borrowing' : 'investment';
    const tbl = excelTable(c, part);
    return card(`${c.name}: detailed ${name} table (₹ crore, ${BASIS_WORD})`,
      `Every line as reported in the company's filings, grouped like the balance sheet, with the document each year comes from (click to open it at the source) so each figure can be ticked against the report.${part === 'borrowing' ? ' Click an instrument to see its lenders from the latest KID.' : ''}`,
      h('div', { class: 'tpb-dl-row' },
        dlButton('⬇ Download this table (Excel)', () => download(`${c.short}_${name}_table_${stamp()}`, [{ name: `${c.short} ${name}`, title: `${c.name} – ${name} (₹ crore, ${BASIS_WORD})`, table: tbl.querySelector('table') || [] }])),
        dlButton('⬇ Download all NBFCs (Excel)', downloadAll)),
      tbl);
  }
  function excelPicker(part) {
    const list = companies.filter(c => part === 'borrowing' ? c.borrowing.years.length : c.investments && c.investments.years.length);
    const c = list.includes(state.xlCompany) ? state.xlCompany : base;
    const wrap = h('div');
    wrap.append(filters(h('label', { text: 'Company' }), seg(list.map(x => ({ value: x.key, label: x.short })), c.key, v => { state.xlCompany = list.find(x => x.key === v); render(); })));
    wrap.append(excelCard(c, part));
    return wrap;
  }

  // Sequential blue ramp (light -> dark) for the heatmap cells
  const BLUES = ['#eef4fc', '#cde2fb', '#b7d3f6', '#9ec5f4', '#86b6ef', '#6da7ec', '#5598e7', '#3987e5', '#2a78d6', '#256abf', '#1c5cab'];
  function heatTable(part, year, cats) {
    const vals = companies.map(c => ({ c, m: mixValues(c, part, year, 'share') }));
    const max = Math.max(0.0001, ...vals.flatMap(({ m }) => m ? cats.map(k => m[k] || 0) : []));
    const avg = peerAvg(cats, part, year, 'share');
    const cell = v => {
      if (v == null) return h('td', { class: 'n tpb-heat', text: '—' });
      const i = Math.min(BLUES.length - 1, Math.round(Math.sqrt(v / max) * (BLUES.length - 1)));
      return h('td', { class: 'n tpb-heat', style: `background:${v > 0.0005 ? BLUES[i] : '#fafbfc'};color:${i >= 7 ? '#fff' : '#1a2030'}`, text: v > 0.0005 ? pct(v) : '–' });
    };
    return h('div', { class: 'tpb-table-wrap' }, h('table', { class: 'tpb-heatmap' },
      h('thead', {}, h('tr', {}, h('th', { text: 'Instrument' }), ...vals.map(({ c }) => h('th', { class: 'n' + (c === base ? ' is-base' : ''), text: c.short })), h('th', { class: 'n', text: 'Peer avg' }))),
      h('tbody', {}, cats.filter(k => vals.some(({ m }) => m && (m[k] || 0) > 0.0005)).map(k => h('tr', {}, h('td', { text: k }),
        ...vals.map(({ c, m }) => { const td = cell(m ? (m[k] || 0) : null); if (c === base) td.classList.add('is-base'); return td; }),
        h('td', { class: 'n tpb-heat-avg', text: avg[k] != null ? pct(avg[k]) : '—' }))))));
  }

  // Ranked horizontal bars: one value per company, base company highlighted, optional average line
  // dots: true -> dot plot on a zoomed scale (small differences such as borrowing cost stay visible)
  function rankBars(holder, rows, { fmt, avg, avgLabel, asc = true, dots = false, tickFmt }) {
    rows = rows.filter(r => r.v != null && !isNaN(r.v)).sort((a, b) => asc ? a.v - b.v : b.v - a.v);
    if (!rows.length) { holder.replaceChildren(h('div', { class: 'tpb-empty', text: 'No data for this year.' })); return; }
    const W = width(holder), labelW = Math.min(150, W * 0.26), valW = 96, barH = 22, gap = 12, padT = 22, axisH = 20;
    const vs = rows.map(r => r.v).concat(avg != null ? [avg] : []);
    let lo = 0, hi = niceMax(Math.max(...vs) * 1.04);
    if (dots) { const span = Math.max(...vs) - Math.min(...vs) || Math.abs(vs[0]) * 0.1 || 1, st = niceStep(span * 1.6, 4);
      lo = Math.floor((Math.min(...vs) - span * 0.3) / st) * st; hi = Math.ceil((Math.max(...vs) + span * 0.3) / st) * st; }
    const plotW = W - labelW - valW - 12, x = v => labelW + (v - lo) / (hi - lo) * plotW;
    const H = padT + rows.length * (barH + gap) + axisH;
    const svg = s('svg', { width: W, height: H, role: 'img', 'aria-label': rows.map(r => `${r.c.short} ${fmt(r.v)}`).join(', ') });
    const st = niceStep(hi - lo, 4), tks = []; for (let t = lo; t <= hi + st / 2; t += st) tks.push(+t.toFixed(10));
    tks.forEach(t => {
      svg.append(s('line', { x1: x(t), x2: x(t), y1: padT - 6, y2: H - axisH, stroke: '#eef0f3' }));
      svg.append(s('text', { x: x(t), y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: '#898781' }, (tickFmt || fmt)(t)));
    });
    rows.forEach((r, i) => {
      const y = padT + i * (barH + gap), cy = y + barH / 2, isBase = r.c === base, col = isBase ? '#0f2d52' : '#86b6ef', g = s('g', {});
      g.append(s('text', { x: labelW - 12, y: cy + 4, 'text-anchor': 'end', 'font-size': 12.5, 'font-weight': isBase ? 700 : 500, fill: '#1a2030' }, `${i + 1}. ${r.c.short}`));
      if (dots) {
        g.append(s('line', { x1: labelW, x2: x(r.v), y1: cy, y2: cy, stroke: isBase ? '#0f2d52' : '#cde2fb', 'stroke-width': 2 }));
        g.append(s('circle', { cx: x(r.v), cy, r: 7, fill: col, stroke: '#fff', 'stroke-width': 2, class: 'bar' }));
      } else {
        g.append(s('path', { d: hbarPath(labelW, x(r.v), y, barH, 5), fill: col, class: 'bar' }));
      }
      g.append(s('text', { x: W - 4, y: cy + 4, 'text-anchor': 'end', 'font-size': 12.5, 'font-weight': isBase ? 700 : 600, fill: '#1a2030', 'font-variant-numeric': 'tabular-nums' }, fmt(r.v)));
      const hit = s('rect', { x: 0, y: y - gap / 2, width: W, height: barH + gap, class: 'hit' });
      hit.addEventListener('mousemove', e => { g.classList.add('hl'); showTip(e, r.c.name, [{ color: col, value: fmt(r.v), label: r.label || '' }, ...(avg != null ? [{ color: '#52514e', value: fmt(avg), label: avgLabel }] : [])]); });
      hit.addEventListener('mouseleave', () => { g.classList.remove('hl'); hideTip(); });
      g.append(hit); svg.append(g);
    });
    if (avg != null) {
      svg.append(s('line', { x1: x(avg), x2: x(avg), y1: padT - 8, y2: H - axisH, stroke: '#52514e', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));
      svg.append(s('text', { x: x(avg), y: padT - 11, 'text-anchor': 'middle', 'font-size': 11, fill: '#52514e', 'font-weight': 600 }, `${avgLabel} ${fmt(avg)}`));
    }
    holder.replaceChildren(svg);
  }
  const heroControls = (...kids) => h('div', { class: 'tpb-hero-pick' }, ...kids);

  // ── AI summaries ("how it was generated") and methodology panels ──
  var SECTIONS = T.ai_sections || {};
  const fmtDate = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); };
  function aiCard(key, title, ruleText, scope) {
    const x = SECTIONS[key];
    const text = x ? x.text : ruleText;
    if (!text) return null;
    const chip = x && x.edited ? h('span', { class: 'chip', text: `edited by ${x.edited.by}` })
      : x ? h('span', { class: 'chip tpb-ai', text: 'AI summary' }) : h('span', { class: 'chip', text: 'Rule-based draft' });
    const how = h('details', { class: 'tpb-how-inline' }, h('summary', { text: 'How this summary was generated' }),
      h('ul', { class: 'tpb-how-list' },
        x ? [h('li', { text: `Written by Azure OpenAI (${x.model || 'model'}) on ${fmtDate(x.at)}, on the Treasury VM, from the figures in ${scope || 'this dashboard'} only.` }),
             h('li', { text: 'Every number in the text is checked against those figures; if the AI quotes a number that is not in the data, the text is rejected and the rule-based draft is shown instead.' }),
             h('li', { text: 'It is redrafted automatically when the figures change (a new annual report), and hidden until then if it no longer matches.' }),
             x.edited ? h('li', { text: `Edited by ${x.edited.by} on ${fmtDate(x.edited.at)}; the edit replaces the AI text.` }) : null]
          : [h('li', { text: 'Built by fixed rules from the figures on this page (largest values, gaps to the peer average, ranks).' }),
             h('li', { text: 'An AI-written version replaces it after the next run of the Treasury AI commentary on the VM.' })],
        CAN_EDIT ? h('li', { text: 'Treasury users can rewrite it with "Edit commentary".' }) : null));
    return h('div', { class: 'tpb-card tpb-aicard' },
      h('div', { class: 'tpb-aicard-head' }, h('span', { class: 'tpb-ai-ico', text: '✦' }), h('h3', { text: title }), chip, h('span', { style: 'flex:1' }), editButton()),
      h('div', { class: 'tpb-summary' }, String(text).split(/\n+/).map(p => h('p', { text: p }))), how);
  }
  const HOW = {
    common: [
      `Source: each NBFC\'s published annual report (${BASIS_WORD} financial statements), downloaded automatically from NSE, the company website or BSE.`,
      `Figures are read from the ${BASIS_WORD} balance sheet and the notes to it; each breakdown must add up to its balance-sheet line (±1.5%), otherwise only the balance-sheet total is used and marked "(not split)".`,
      'All amounts are converted to ₹ crore. Each year uses that year\'s own report; if it is missing, the previous-year column of the next report is used.',
      'Where a March-quarter investor presentation or financial results give the borrowing / investment split, that split is used for the financial year instead of the annual report (it is closer to how each company reports its funding mix). Figures marked "Treasury-corrected" were entered by the Treasury team and override everything else.',
      `Peer average = simple (unweighted) average of the peers, excluding ${base ? base.short : 'the base company'}.`,
    ],
    mix: ['Share = instrument ÷ the company\'s total borrowings (or investments) at year end.',
      'Instrument groups: Secured NCDs = public issue + private placement; Bank term loans exclude cash credit / WCDL; Deposits = public, corporate and inter-corporate deposits; Subordinated debt includes perpetual debt.',
      'Top-3 concentration = combined share of the three largest instruments (lower = more diversified).'],
    quarterly: ['Quarterly figures are read from each NBFC\'s quarterly financial results, investor presentations and debt Key Information Documents (KIDs), collected daily from NSE (BSE as a fallback) and read with Azure OpenAI on the Treasury VM.',
      'A figure is kept only if the number is printed in the document; the documents used are linked in each table. Totals: financial results first, then the presentation. Instrument split: presentation first, then the KID. Lender groups, top lenders and maturity profile: KID first.',
      'Where only percentages are disclosed, amounts = percentage × total borrowings. Any part of the total that the filings do not break down is shown as "not split".',
      'Cost of funds is the figure each company reports for the quarter (definitions can differ slightly between companies).'],
    cost: ['Average borrowing cost = finance cost for the year ÷ average of opening and closing total borrowings.',
      'Total borrowings = debt securities + borrowings (other than debt securities) + deposits + subordinated liabilities.',
      'Ranks: 1 = lowest cost / largest book.'],
    compare: ['Size ratio = BFL\'s total borrowings ÷ the peer\'s. Cost gap = BFL\'s average borrowing cost minus the peer\'s, in basis points (negative = BFL cheaper).',
      'Mix differences are BFL\'s share minus the peer\'s share of the same instrument, in percentage points.'],
  };
  function howCard(...kinds) {
    const items = [...HOW.common, ...kinds.flatMap(k => HOW[k] || [])];
    return h('details', { class: 'tpb-card tpb-how' }, h('summary', { text: 'How these figures are calculated' }),
      h('ul', { class: 'tpb-how-list' }, items.map(t => h('li', { text: t }))),
      h('div', { class: 'foot', text: 'Sources and page numbers for every figure are on each NBFC\'s tab.' }));
  }

  // ── Rule-based drafts (shown until the AI version exists) ──
  const fyBefore = y => 'FY' + String(+y.slice(2) - 1).padStart(2, '0');
  const top3of = m => m ? Object.values(m).sort((a, b) => b - a).slice(0, 3).reduce((a, v) => a + (v || 0), 0) : null;
  function ruleMix(part, year) {
    const bm = mixValues(base, part, year, 'share'); if (!bm) return '';
    const cats = Object.keys(bm), avg = peerAvg(cats, part, year, 'share'), what = part === 'borrowing' ? 'borrowings' : 'investments';
    const top = cats.slice().sort((a, b) => bm[b] - bm[a]).slice(0, 3);
    const gaps = cats.filter(k => avg[k] != null).map(k => ({ k, g: bm[k] - avg[k] })).sort((a, b) => Math.abs(b.g) - Math.abs(a.g)).slice(0, 2);
    return `${base.short}'s ${what} in ${year} are led by ${top.map(k => `${k} (${pct(bm[k])})`).join(', ')}. ` +
      (gaps.length ? `The biggest differences from the peer average are ${gaps.map(x => `${x.k} (${pp(x.g)})`).join(' and ')}. ` : '') +
      `Its top three instruments make up ${pct(top3of(bm))} of ${what}.`;
  }
  function ruleCost(year) {
    const r = companies.filter(c => c.borrowing.avg_cost && c.borrowing.avg_cost[year] != null).sort((a, b) => a.borrowing.avg_cost[year] - b.borrowing.avg_cost[year]);
    if (!r.length) return '';
    const i = r.indexOf(base), pc = peers.map(c => c.borrowing.avg_cost && c.borrowing.avg_cost[year]).filter(v => v != null);
    const pa = pc.length ? pc.reduce((a, v) => a + v, 0) / pc.length : null;
    return `In ${year}, ${r[0].short} has the lowest average borrowing cost (${pct(r[0].borrowing.avg_cost[year], 2)}) and ${r[r.length - 1].short} the highest (${pct(r[r.length - 1].borrowing.avg_cost[year], 2)}). ` +
      (i >= 0 ? `${base.short} ranks ${ord(i + 1)} of ${r.length} at ${pct(base.borrowing.avg_cost[year], 2)}` + (pa != null ? `, ${bps(base.borrowing.avg_cost[year] - pa)} against the peer average of ${pct(pa, 2)}.` : '.') : '');
  }
  function ruleCompany(c, year) {
    const b = c.borrowing, py = fyBefore(year), g = b.total[year] && b.total[py] ? b.total[year] / b.total[py] - 1 : null;
    const m = mixValues(c, 'borrowing', year, 'share'), top = m ? Object.keys(m).sort((a, z) => m[z] - m[a])[0] : null;
    const cr_ = rankOf(c, x => x.borrowing.avg_cost && x.borrowing.avg_cost[year], true);
    return `${c.name} had total borrowings of ${cr(b.total[year])} in ${year}` + (g != null ? ` (${g >= 0 ? '+' : '−'}${Math.abs(g * 100).toFixed(1)}% on ${py})` : '') + '. ' +
      (b.avg_cost && b.avg_cost[year] != null ? `Its average borrowing cost was ${pct(b.avg_cost[year], 2)}` + (cr_ ? `, ${ord(cr_.n)} lowest of ${cr_.of}` : '') + '. ' : '') +
      (top ? `The largest funding source is ${top} at ${pct(m[top])} of borrowings.` : '');
  }
  function compareFacts(c, year) {
    const b1 = base.borrowing, b2 = c.borrowing, py = fyBefore(year);
    const gr = b => b.total[year] != null && b.total[py] ? b.total[year] / b.total[py] - 1 : null;
    const c1 = b1.avg_cost && b1.avg_cost[year], c2 = b2.avg_cost && b2.avg_cost[year];
    const m1 = mixValues(base, 'borrowing', year, 'share'), m2 = mixValues(c, 'borrowing', year, 'share');
    const diffs = m1 && m2 ? [...new Set([...Object.keys(m1), ...Object.keys(m2)])].map(k => ({ k, a: m1[k] || 0, b: m2[k] || 0, d: (m1[k] || 0) - (m2[k] || 0) })).sort((a, z) => Math.abs(z.d) - Math.abs(a.d)) : [];
    return { ratio: b1.total[year] && b2.total[year] ? b1.total[year] / b2.total[year] : null, g1: gr(b1), g2: gr(b2), c1, c2,
      gap: c1 != null && c2 != null ? c1 - c2 : null, diffs, t1: top3of(m1), t2: top3of(m2) };
  }
  function ruleCompare(c, year) {
    const f = compareFacts(c, year);
    const parts = [];
    if (f.ratio) parts.push(`${base.short}'s borrowing book is ${f.ratio.toFixed(1)}x ${c.short}'s in ${year}.`);
    if (f.gap != null) parts.push(`Its average borrowing cost is ${pct(f.c1, 2)} against ${pct(f.c2, 2)} for ${c.short} (${bps(f.gap)}).`);
    if (f.diffs.length) parts.push(`The biggest funding-mix differences are ${f.diffs.slice(0, 2).map(x => `${x.k} (${pct(x.a)} vs ${pct(x.b)})`).join(' and ')}.`);
    if (f.g1 != null && f.g2 != null) parts.push(`Borrowings grew ${pct(f.g1)} at ${base.short} and ${pct(f.g2)} at ${c.short} on ${fyBefore(year)}.`);
    return parts.join(' ');
  }

  // ── BFL vs Peers ──
  function renderCompare() {
    const yr = T.default_year;
    if (!state.peer || !peers.includes(state.peer)) state.peer = peers[0];
    const c = state.peer, f = compareFacts(c, yr);

    view.append(hero(`${base.name} vs ${c.name} · ${yr}`, `Head-to-head comparison from the ${BASIS_WORD} annual reports. Pick a peer:`, [
      f.ratio ? heroKpi('Size of borrowing book', `${f.ratio.toFixed(1)}x`, `${base.short} ${cr(base.borrowing.total[yr])} · ${c.short} ${cr(c.borrowing.total[yr])}`, null, null) : null,
      f.gap != null ? heroKpi('Borrowing cost gap', bps(f.gap), `${base.short} ${pct(f.c1, 2)} · ${c.short} ${pct(f.c2, 2)}`, f.gap <= 0 ? `${base.short} cheaper` : `${c.short} cheaper`, null) : null,
      f.g1 != null && f.g2 != null ? heroKpi('Borrowing growth', pp(f.g1 - f.g2), `${base.short} ${pct(f.g1)} · ${c.short} ${pct(f.g2)}`, f.g1 >= f.g2 ? `${base.short} faster` : `${c.short} faster`, null) : null,
      f.t1 != null && f.t2 != null ? heroKpi('Top-3 concentration', pp(f.t1 - f.t2), `${base.short} ${pct(f.t1)} · ${c.short} ${pct(f.t2)}`, f.t1 <= f.t2 ? `${base.short} more diversified` : `${c.short} more diversified`, null) : null,
    ], c.color, heroControls(h('div', { class: 'tpb-seg' }, peers.map(p => h('button', { type: 'button', 'aria-pressed': String(p === c), onclick: () => { state.peer = p; render(); }, text: p.short }))))));

    view.append(aiCard(`compare:${c.key}`, `${base.short} vs ${c.short}: summary`, ruleCompare(c, yr), `the ${base.short} and ${c.short} annual reports`));

    // every peer at once
    const all = peers.map(p => ({ p, f: compareFacts(p, yr) }));
    view.append(card(`${base.short} against every peer, ${yr}`, 'Click a row to open that comparison. Negative cost gap = ' + base.short + ' borrows cheaper.',
      h('div', { class: 'tpb-table-wrap' }, h('table', { class: 'tpb-league' },
        h('thead', {}, h('tr', {}, ['Peer', `${base.short} size vs peer`, 'Cost gap', 'Growth gap', 'Biggest funding-mix difference', 'Top-3 concentration gap'].map((t, i) => h('th', { class: i && i < 4 ? 'n' : '', text: t })))),
        h('tbody', {}, all.map(({ p, f: g }) => h('tr', { class: p === c ? 'is-base' : '', style: 'cursor:pointer', onclick: () => { state.peer = p; render(); } },
          h('td', {}, h('span', { class: 'tpb-dot', style: `background:${p.color}` }), h('b', { text: p.short })),
          h('td', { class: 'n', text: g.ratio ? `${g.ratio.toFixed(1)}x` : '—' }),
          h('td', { class: 'n ' + (g.gap == null ? '' : g.gap <= 0 ? 'pos' : 'neg'), text: g.gap == null ? '—' : bps(g.gap) }),
          h('td', { class: 'n', text: g.g1 != null && g.g2 != null ? pp(g.g1 - g.g2) : '—' }),
          h('td', { text: g.diffs[0] ? `${g.diffs[0].k}: ${pct(g.diffs[0].a)} vs ${pct(g.diffs[0].b)} (${pp(g.diffs[0].d)})` : '—' }),
          h('td', { text: g.t1 != null && g.t2 != null ? pp(g.t1 - g.t2) : '—' }))))))));

    // side-by-side metrics
    const rowsM = [
      ['Total borrowings', x => x.borrowing.total[yr], cr, (a, b) => `${(a / b).toFixed(1)}x`],
      ['Borrowing growth (YoY)', x => { const t = x.borrowing.total; return t[yr] != null && t[fyBefore(yr)] ? t[yr] / t[fyBefore(yr)] - 1 : null; }, v => pct(v), (a, b) => pp(a - b)],
      ['Average borrowing cost', x => x.borrowing.avg_cost && x.borrowing.avg_cost[yr], v => pct(v, 2), (a, b) => bps(a - b)],
      ['Finance cost', x => x.borrowing.finance_cost && x.borrowing.finance_cost[yr], cr, (a, b) => `${(a / b).toFixed(1)}x`],
      ['Investment book', x => x.investments && x.investments.total[yr], cr, (a, b) => `${(a / b).toFixed(1)}x`],
      ['Top-3 funding concentration', x => top3of(mixValues(x, 'borrowing', yr, 'share')), v => pct(v), (a, b) => pp(a - b)],
    ];
    const costHolder = h('div', { class: 'tpb-chart' });
    view.append(h('div', { class: 'tpb-grid2' },
      card('Side by side', `${yr}. Difference = ${base.short} relative to ${c.short}.`, h('div', { class: 'tpb-table-wrap' }, h('table', { class: 'tpb-score' },
        h('thead', {}, h('tr', {}, ['Metric', base.short, c.short, 'Difference'].map((t, i) => h('th', { class: i ? 'n' : '', text: t })))),
        h('tbody', {}, rowsM.map(([name, get, fmt, diff]) => { const a = get(base), b = get(c); return h('tr', {},
          h('td', {}, h('b', { text: name })), h('td', { class: 'n tpb-score-v', text: a != null ? fmt(a) : '—' }), h('td', { class: 'n', text: b != null ? fmt(b) : '—' }),
          h('td', { class: 'n', text: a != null && b != null && b !== 0 ? diff(a, b) : '—' })); }))))),
      card('Borrowing cost over time', `${base.short} and ${c.short}.`, legend([{ color: base.color, label: base.short, kind: 'line' }, { color: c.color, label: c.short, kind: 'line' }]), costHolder)));
    const cy = T.years.filter(y => (base.borrowing.avg_cost || {})[y] != null || (c.borrowing.avg_cost || {})[y] != null);
    requestAnimationFrame(() => lineChart(costHolder, { years: cy, series: [{ name: base.short, color: base.color, values: base.borrowing.avg_cost || {} }, { name: c.short, color: c.color, values: c.borrowing.avg_cost || {} }], fmt: v => pct(v, 2), axisFmt: v => +(v * 100).toFixed(2) + '%', minZero: false, height: 230 }));

    // mix side by side
    const grid2 = h('div', { class: 'tpb-grid2' });
    [['borrowing', 'Borrowing mix'], ['investments', 'Investment mix']].forEach(([part, label]) => {
      const m1 = mixValues(base, part, yr, 'share'), m2 = mixValues(c, part, yr, 'share'); if (!m1 || !m2) return;
      const cats = [...new Set([...Object.keys(m1), ...Object.keys(m2)])].filter(k => (m1[k] || 0) + (m2[k] || 0) > 0.0005).sort((a, z) => ((m1[z] || 0) + (m2[z] || 0)) - ((m1[a] || 0) + (m2[a] || 0)));
      const holder = h('div', { class: 'tpb-chart' });
      const ser = [{ name: base.short, color: base.color, values: m1 }, { name: c.short, color: c.color, values: m2 }];
      grid2.append(card(`${label}, ${yr}`, `Share of total ${part === 'borrowing' ? 'borrowings' : 'investments'}.`, legend(ser.map(x => ({ color: x.color, label: x.name }))), holder,
        table([{ label: 'Instrument', get: r => r }, { label: base.short, num: 1, get: r => pct(m1[r] || 0) }, { label: c.short, num: 1, get: r => pct(m2[r] || 0) },
               { label: 'Difference', num: 1, get: r => pp((m1[r] || 0) - (m2[r] || 0)), cls: r => (m1[r] || 0) >= (m2[r] || 0) ? 'pos' : 'neg' }], cats)));
      requestAnimationFrame(() => groupedBars(holder, { categories: cats, series: ser, fmt: pct, axisFmt: v => Math.round(v * 100) + '%', labelSeries: ser[0] }));
    });
    view.append(grid2);
    view.append(howCard('compare', 'mix', 'cost'));
  }

  function renderOverview() {
    const ovYears = (T.years || []).filter(y => companies.some(c => c.borrowing.total[y] != null));
    const defYr = ((T.summary.find(t => t.kind === 'borrowing') || {}).fy) || T.default_year;
    const yr = ovYears.includes(state.ovYear) ? state.ovYear : defYr;
    // the drafted summary tables are for the default year; other years are worked out here
    const bt = (T.summary.find(t => t.kind === 'borrowing' && t.fy === yr)) || summaryFor('borrowing', yr);
    const it = (T.summary.find(t => t.kind === 'investment' && t.fy === yr)) || summaryFor('investments', yr);
    const costRow = bt && bt.rows.find(r => /cost/i.test(r.metric));
    const b = base.borrowing, inv = base.investments;
    const py = prevYear(b.years, yr);
    const costRank = rankOf(base, c => c.borrowing.avg_cost && c.borrowing.avg_cost[yr], true);
    const sizeRank = rankOf(base, c => c.borrowing.total[yr]);
    const gRank = rankOf(base, c => { const p = c.borrowing.total['FY' + String(+yr.slice(2) - 1).padStart(2, '0')]; return p ? c.borrowing.total[yr] / p - 1 : null; });
    const g = py && b.total[py] ? b.total[yr] / b.total[py] - 1 : null;
    view.append(hero(`${base.name} vs ${peers.length} peers · ${yr}`,
      AUTO ? `${BASIS === 'consolidated' ? 'Consolidated' : 'Standalone'} annual reports · ${peers.map(p => p.short).join(', ')} · updated ${String(T.generated_at || '').slice(0, 10)}` : `Source: ${T.source}`,
      [costRow ? heroKpi('Average borrowing cost', pct(costRow.bfl, 2), [`Peer avg ${pct(costRow.peer, 2)} · `, h('b', { text: bps(costRow.gap) })],
          costRank ? (costRank.n === 1 ? 'Lowest' : `${ord(costRank.n)} lowest`) + ` of ${costRank.of}` : null, sparkline(series(b.avg_cost), { fmt: v => pct(v, 2) })) : null,
       heroKpi('Total borrowings', cr(b.total[yr]), g != null ? [h('b', { text: growth(b.total[yr], b.total[py]) }), ` vs ${py}`] : '',
          sizeRank ? (sizeRank.n === 1 ? 'Largest' : `${ord(sizeRank.n)} largest`) + ` of ${sizeRank.of}` : null, sparkline(series(b.total, b.years), { fmt: cr })),
       g != null ? heroKpi('Borrowing growth', (g >= 0 ? '+' : '−') + Math.abs(g * 100).toFixed(1) + '%', `${py} → ${yr}`,
          gRank ? (gRank.n === 1 ? 'Fastest' : `${ord(gRank.n)} fastest`) + ` of ${gRank.of}` : null, null) : null,
       inv ? heroKpi('Investment book', cr(inv.total[yr]), inv.total[prevYear(inv.years, yr)] ? [h('b', { text: growth(inv.total[yr], inv.total[prevYear(inv.years, yr)]) }), ` vs ${prevYear(inv.years, yr)}`] : '',
          null, sparkline(series(inv.total, inv.years), { fmt: cr })) : null],
      null, h('div', { class: 'tpb-hero-pick' }, ...yearSelect(ovYears, yr, v => { state.ovYear = v; render(); }),
        seg([{ value: 'share', label: '% of total' }, { value: 'amount', label: '₹ crore' }], state.unit, v => { state.unit = v; render(); }),
        editButton(), fixButton(), dlButton('⬇ Download (Excel)', downloadAll))));
    const missing = Object.entries(T.missing || {}).filter(([, v]) => v && v.length);
    if (missing.length) {
      const names = Object.fromEntries((T.companies || []).map(c => [c.key, c.short]));
      view.append(h('details', { class: 'tpb-card', style: 'padding:10px 16px' },
        h('summary', { text: `Data not yet available for some NBFCs / years (${missing.length})` }),
        h('ul', { class: 'tpb-obs' }, missing.map(([k, v]) => h('li', {}, h('b', { text: names[k] || k }), h('div', { text: v.join(', ') })))),
        h('div', { class: 'foot', text: 'Years are filled in automatically when the report is found. For anything not on NSE/BSE, a direct PDF link can be added in scraper/treasury-sources.js.' })));
    }

    if (T.overview_summary && T.overview_summary.text) SECTIONS['summary:overview'] = T.overview_summary;
    view.append(aiCard('summary:overview', 'Executive summary', [ruleMix('borrowing', yr), ruleCost(yr)].filter(Boolean).join(' '), 'all the dashboards'));

    // Funding mix of every NBFC side by side
    const stackHolder = h('div', { class: 'tpb-chart' }), stackLegend = h('div');
    const ovUnit = state.unit;
    view.append(card(`Funding mix at a glance, ${yr}${ovUnit === 'amount' ? ' (₹ crore)' : ''}`, ovUnit === 'amount' ? 'Borrowings by instrument, ₹ crore (L = lakh crore), every NBFC on the same 0–100% scale. Hover a segment for the amount and share.' : 'Share of total borrowings by instrument, every NBFC on the same scale. Hover a segment for the amount.',
      stackLegend, stackHolder,
      table([{ label: 'NBFC', get: r => r.c.short }, ...base.borrowing.mix.categories.map(k => ({ label: k, num: 1, get: r => { const m = mixValues(r.c, 'borrowing', yr, ovUnit); return m && m[k] ? (ovUnit === 'amount' ? cr(m[k]) : pct(m[k])) : '—'; } })),
             ...(ovUnit === 'amount' ? [{ label: 'Total', num: 1, get: r => cr(r.c.borrowing.total[yr]) }] : [])],
        companies.map(c => ({ c })))));
    requestAnimationFrame(() => stackLegend.replaceChildren(legend(mixStack(stackHolder, 'borrowing', yr, ovUnit))));

    view.append(card('Peer league table', `Sorted by size of borrowing book, ${yr} vs ${prevFY(yr)}${latestQ('borrowing') ? ' and the latest quarter (' + latestQ('borrowing') + ')' : ''}. Figures are read from each company's filings; Treasury corrections are marked ✔.`,
      (() => { const lt = leagueTable(yr); return h('div', {}, h('div', { class: 'tpb-dl-row' }, dlButton('⬇ Download league table (Excel)', () => download(`League_table_${yr}_${stamp()}`, [{ name: 'League table', title: `Peer league table, ${yr}`, table: lt.querySelector('table') }]))), lt); })()));

    view.append(h('h4', { class: 'tpb-section', text: `Where ${base.short} differs from the peer average` }));
    const grid2 = h('div', { class: 'tpb-grid2' });
    [[bt, 'Borrowing mix'], [it, 'Investment mix']].forEach(([t, name]) => {
      if (!t) return;
      const rows = t.rows.filter(r => !/cost/i.test(r.metric) && r.gap != null);
      const chart = h('div', { class: 'tpb-chart' });
      const c = card(`${name}: ${base.short} vs peer average, ${t.fy || yr}`,
        `Gap in percentage points of the total book. Blue = ${base.short} higher than peers, red = lower.`,
        legend([{ color: '#2a78d6', label: `${base.short} above peer avg` }, { color: '#e34948', label: `${base.short} below peer avg` }]),
        chart,
        h('ul', { class: 'tpb-obs' }, t.rows.filter(r => r.remark).map(r => h('li', {}, h('b', { text: r.metric }), h('span', { class: 'chip', text: /cost/i.test(r.metric) ? bps(r.gap) : pp(r.gap) }), edited(r), h('div', { text: r.remark })))),
        table([{ label: 'Metric', get: r => r.metric }, { label: base.short, num: 1, get: r => pct(r.bfl) },
               { label: 'Peer avg', num: 1, get: r => pct(r.peer) }, { label: 'Gap', num: 1, get: r => pp(r.gap), cls: r => r.gap >= 0 ? 'pos' : 'neg' }], t.rows),
        h('div', { class: 'foot', text: AUTO ? `Peer average = simple average of ${peers.map(p => p.short).join(', ')} for ${t.fy}. Remarks are drafted from the numbers${CAN_EDIT ? ' and can be edited' : ''}.` : `Source: "${t.title}" table in ${T.source}. Peer average as calculated in the Excel.` }));
      grid2.append(c);
      requestAnimationFrame(() => divergingBars(chart, rows));
    });
    view.append(grid2);
    if (!bt && !it) view.append(h('div', { class: 'tpb-empty', text: 'No BFL-vs-peer summary table found in the Excel.' }));
    view.append(howCard('mix', 'cost'));
  }

  function renderMix(tab) {
    const part = tab.part, years = yearsFor(part);
    if (!years.length) { view.append(h('div', { class: 'tpb-empty', text: 'No data in the Excel for this view.' })); return; }
    const year = years.includes(state.year) ? state.year : years[years.length - 1];
    const unit = state.unit;
    const fmt = unit === 'amount' ? cr : pct;
    const axisFmt = unit === 'amount' ? crAxis : (v => +(v * 100).toFixed(1) + '%');
    const present = companies.filter(c => mixValues(c, part, year, unit));
    const masterCats = part === 'borrowing' ? T.borrowing_categories : T.investment_categories;
    const cats = masterCats.filter(cat => present.some(c => (mixValues(c, part, year, unit) || {})[cat] > 0));
    const series = present.map(c => ({ name: c.short, color: c.color, values: mixValues(c, part, year, unit) || {} }));
    const avg = peerAvg(cats, part, year, unit);
    const missing = companies.filter(c => !present.includes(c));
    const bs = series.find(x => x.name === base.short);

    const what = part === 'borrowing' ? 'Borrowing mix' : 'Investment mix', book = part === 'borrowing' ? 'borrowings' : 'investments';
    // headline numbers for the base company
    const bShare = mixValues(base, part, year, 'share');
    const shAvg = peerAvg(cats, part, year, 'share');
    const sorted = bShare ? cats.slice().sort((a, b) => (bShare[b] || 0) - (bShare[a] || 0)) : [];
    const gaps = bShare ? cats.map(k => ({ k, g: (bShare[k] || 0) - (shAvg[k] || 0) })).filter(x => shAvg[x.k] != null).sort((a, b) => Math.abs(b.g) - Math.abs(a.g)) : [];
    const top3 = m => m ? Object.values(m).sort((a, b) => b - a).slice(0, 3).reduce((a, v) => a + (v || 0), 0) : null;
    const peerTop3 = peers.map(c => top3(mixValues(c, part, year, 'share'))).filter(v => v != null);
    const pTop3 = peerTop3.length ? peerTop3.reduce((a, v) => a + v, 0) / peerTop3.length : null;
    const used = bShare ? cats.filter(k => (bShare[k] || 0) > 0.0005).length : 0;
    view.append(hero(`${what} · ${year}`,
      (part === 'borrowing' ? `How ${base.short} and ${peers.length} peers fund themselves` : `Where ${base.short} and ${peers.length} peers hold their investments`) + (missing.length ? ` · no ${year} data for ${missing.map(c => c.short).join(', ')}` : ''),
      [sorted[0] ? heroKpi(`${base.short}'s largest ${part === 'borrowing' ? 'source' : 'holding'}`, sorted[0], `${pct(bShare[sorted[0]])} of ${book} · peers ${pct(shAvg[sorted[0]])}`, null, null) : null,
       gaps[0] ? heroKpi('Biggest gap vs peers', gaps[0].k, [h('b', { text: pp(gaps[0].g) }), ` · ${base.short} ${pct(bShare[gaps[0].k])} vs ${pct(shAvg[gaps[0].k])}`], null, null) : null,
       bShare ? heroKpi('Top-3 concentration', pct(top3(bShare)), pTop3 != null ? [`Peer avg ${pct(pTop3)} · `, h('b', { text: pp(top3(bShare) - pTop3) })] : '', null, null) : null,
       bShare ? heroKpi('Instruments in use', String(used), `of ${cats.length} categories across peers`, null, null) : null],
      null, heroControls(...yearSelect(years, year, v => { state.year = v; render(); }),
        seg([{ value: 'share', label: '% of total' }, { value: 'amount', label: '₹ crore' }], unit, v => { state.unit = v; render(); }))));

    view.append(aiCard(part === 'borrowing' ? 'summary:borrowing_mix' : 'summary:investment_mix', `${what}: summary`, ruleMix(part, year), `the ${what.toLowerCase()} dashboard`));
    const stackHolder = h('div', { class: 'tpb-chart' }), stackLegend = h('div');
    view.append(card(`${what} at a glance, ${year}${unit === 'amount' ? ' (₹ crore)' : ''}`, `Each NBFC's total ${book}, on the same 0–100% scale${unit === 'amount' ? '; the figures are ₹ crore (L = lakh crore)' : ''}. Hover a segment for the amount and share.`, stackLegend, stackHolder));
    requestAnimationFrame(() => stackLegend.replaceChildren(legend(mixStack(stackHolder, part, year, unit))));

    view.append(card(`Instrument heatmap, ${year}`, `Darker = larger share of the company's ${book}. ${base.short}'s column is outlined.`, heatTable(part, year, cats)));

    const chart = h('div', { class: 'tpb-chart' });
    view.append(card(`${what} by instrument, ${year}${unit === 'amount' ? ' (₹ crore)' : ''}`,
      unit === 'share' ? `Share of each company's total ${part === 'borrowing' ? 'borrowings' : 'investments'}. Hover a row for exact values.` : 'Outstanding amount, ₹ crore. Hover a row for exact values.',
      legend([...series.map(sr => ({ color: sr.color, label: sr.name })), ...(peers.length ? [{ color: '#52514e', label: 'Peer average (excl. ' + base.short + ')', kind: 'tick' }] : [])]),
      chart,
      table([{ label: 'Instrument', get: r => r.cat }, ...series.map(sr => ({ label: sr.name, num: 1, get: r => fmt(sr.values[r.cat]) })),
             { label: 'Peer avg', num: 1, get: r => fmt(avg[r.cat]) },
             ...(bs && unit === 'share' ? [{ label: `${base.short} vs peers`, num: 1, get: r => pp((bs.values[r.cat] || 0) - (avg[r.cat] || 0)), cls: r => ((bs.values[r.cat] || 0) - (avg[r.cat] || 0)) >= 0 ? 'pos' : 'neg' }] : [])],
            cats.map(cat => ({ cat }))),
      h('div', { class: 'foot', text: (part === 'borrowing'
        ? `Instruments grouped from the ${AUTO ? 'borrowing notes of each annual report' : 'company sheets'}: Secured NCDs = public issue + private placement; Bank term loans exclude cash credit/WCDL (shown separately); Deposits = public, corporate and inter-corporate deposits. "(not split)" = a note whose breakdown could not be read, shown at its balance-sheet total. `
        : `Instruments grouped from the ${AUTO ? 'investments note of each annual report' : 'company sheets'}: Subsidiaries, associates & JVs = strategic holdings; Other = InvITs, security receipts, VCF and similar. `)
        + `Shares are of each company's own total. Source: ${AUTO ? `annual reports (${BASIS_WORD})` : T.source}.` })));
    requestAnimationFrame(() => groupedBars(chart, { categories: cats, series, fmt, axisFmt, avg: peers.length ? avg : null, labelSeries: bs }));
    view.append(howCard('mix'));
    view.append(h('h4', { class: 'tpb-section', text: 'Detailed table (as reported)' }));
    view.append(excelPicker(tab.part === 'investments' ? 'investments' : 'borrowing'));
  }

  function renderKpi() {
    const years = T.years;
    const mk = (get) => companies.map(c => ({ name: c.short, color: c.color, values: Object.fromEntries(years.map(y => [y, get(c, y)])) }));
    const costSeries = mk((c, y) => c.borrowing.avg_cost[y] ?? null);
    const totSeries = mk((c, y) => c.borrowing.total[y] ?? null);
    const fcSeries = mk((c, y) => c.borrowing.finance_cost[y] ?? null);
    const invSeries = mk((c, y) => c.investments ? (c.investments.total[y] ?? null) : null);
    const latest = c => { if (c.borrowing.avg_cost[T.default_year] != null) return T.default_year; const ys = c.borrowing.years.filter(y => c.borrowing.avg_cost[y] != null); return ys[ys.length - 1]; };

    const yr = T.default_year, b = base.borrowing;
    const pyr = 'FY' + String(+yr.slice(2) - 1).padStart(2, '0');
    const costOf = c => c.borrowing.avg_cost && c.borrowing.avg_cost[yr];
    const peerCosts = peers.map(costOf).filter(v => v != null);
    const peerAvgCost = peerCosts.length ? peerCosts.reduce((a, v) => a + v, 0) / peerCosts.length : null;
    const cheapest = peers.filter(c => costOf(c) != null).sort((a, z) => costOf(a) - costOf(z))[0];
    const costRank = rankOf(base, costOf, true);
    const fcg = b.finance_cost[yr] && b.finance_cost[pyr] ? b.finance_cost[yr] / b.finance_cost[pyr] - 1 : null;
    view.append(hero(`Cost & KPIs · ${yr}`, `Borrowing cost, size and investment book across ${companies.length} NBFCs · ${years[0]}–${years[years.length - 1]}`, [
      costOf(base) != null ? heroKpi(`${base.short} borrowing cost`, pct(costOf(base), 2), b.avg_cost[pyr] != null ? [h('b', { text: bps(costOf(base) - b.avg_cost[pyr]) }), ` vs ${pyr}`] : '',
        costRank ? (costRank.n === 1 ? 'Lowest' : `${ord(costRank.n)} lowest`) + ` of ${costRank.of}` : null, sparkline(series(b.avg_cost), { fmt: v => pct(v, 2) })) : null,
      peerAvgCost != null ? heroKpi('Peer average cost', pct(peerAvgCost, 2), costOf(base) != null ? [`${base.short} is `, h('b', { text: bps(costOf(base) - peerAvgCost) }), ' vs peers'] : '', null, null) : null,
      cheapest ? heroKpi('Cheapest peer', `${cheapest.short} · ${pct(costOf(cheapest), 2)}`, costOf(base) != null ? [`${base.short} `, h('b', { text: bps(costOf(base) - costOf(cheapest)) }), ' vs it'] : '', null, null) : null,
      fcg != null ? heroKpi(`${base.short} finance cost`, cr(b.finance_cost[yr]), [h('b', { text: (fcg >= 0 ? '+' : '−') + Math.abs(fcg * 100).toFixed(1) + '%' }), ` vs ${pyr}`], null, sparkline(series(b.finance_cost, b.years), { fmt: cr })) : null,
    ]));

    view.append(aiCard('summary:cost_kpis', 'Cost & KPIs: summary', ruleCost(yr), 'the Cost & KPIs dashboard'));
    const rankHolder = h('div', { class: 'tpb-chart' }), sizeHolder = h('div', { class: 'tpb-chart' });
    const top = h('div', { class: 'tpb-grid2' },
      card(`Borrowing cost ranking, ${yr}`, 'Lowest cost first, on a zoomed scale. Dashed line = peer average (excluding ' + base.short + ').', rankHolder),
      card(`Borrowing book ranking, ${yr}`, 'Total borrowings at year end, largest first.', sizeHolder));
    view.append(top);
    requestAnimationFrame(() => {
      rankBars(rankHolder, companies.map(c => ({ c, v: costOf(c), label: 'avg borrowing cost' })), { fmt: v => pct(v, 2), tickFmt: v => +(v * 100).toFixed(2) + '%', avg: peerAvgCost, avgLabel: 'Peer avg', dots: true });
      rankBars(sizeHolder, companies.map(c => ({ c, v: c.borrowing.total[yr], label: 'total borrowings' })), { fmt: cr, tickFmt: crAxis, asc: false });
    });
    view.append(h('h4', { class: 'tpb-section', text: 'Trends' }));

    const lg = legend(companies.map(c => ({ color: c.color, label: c.short, kind: 'line' })));
    const charts = [
      ['Average borrowing cost', AUTO ? 'Finance cost ÷ average of opening and closing borrowings.' : 'Finance cost ÷ average borrowings, as calculated in each sheet.', costSeries, v => pct(v, 2), v => +(v * 100).toFixed(1) + '%', false],
      ['Total borrowings', 'Outstanding borrowings at year end, ₹ crore.', totSeries, cr, crAxis, true],
      ['Finance cost', 'Interest and finance cost for the year, ₹ crore.', fcSeries, cr, crAxis, true],
      ['Investment book', 'Total (gross) investments at year end, ₹ crore.', invSeries, cr, crAxis, true],
    ];
    const grid2 = h('div', { class: 'tpb-grid2 tpb-wide' });
    charts.forEach(([title, sub, series, fmt, axisFmt, zero]) => {
      const holder = h('div', { class: 'tpb-chart' });
      grid2.append(card(title, sub, lg.cloneNode(true), holder,
        table([{ label: 'Company', get: r => r.name }, ...years.map(y => ({ label: y, num: 1, get: r => fmt(r.values[y]) }))], series)));
      requestAnimationFrame(() => lineChart(holder, { years, series, fmt, axisFmt, minZero: zero }));
    });
    view.append(grid2);
    view.append(h('div', { class: 'foot', style: 'font-size:11.5px;color:#898781', text:
      AUTO ? 'CRAR, Tier I / Tier II capital and LCR (BRD KPIs) are not extracted yet.' : 'BRD KPIs not yet in the Excel: CRAR, Tier I / Tier II capital, LCR and other regulatory ratios.' }));
    view.append(howCard('cost'));
  }

  function renderCompany(tab) {
    const c = tab.company, b = c.borrowing, inv = c.investments;
    const years = b.years;
    const year = years.includes(state.companyYear[c.name]) ? state.companyYear[c.name] : (years.includes(T.default_year) ? T.default_year : years[years.length - 1]);
    const pv = prevYear(years, year);
    const shares = b.mix.shares;
    const topCat = b.mix.categories.slice().sort((a, z) => (shares[z][year] || 0) - (shares[a][year] || 0))[0];
    const cost = b.avg_cost[year], pcost = b.avg_cost[pv];
    const costRank = rankOf(c, x => x.borrowing.avg_cost && x.borrowing.avg_cost[year], true);
    const sizeRank = rankOf(c, x => x.borrowing.total[year]);
    const yearPick = h('div', { class: 'tpb-hero-pick' }, ...yearSelect(years, year, v => { state.companyYear[c.name] = v; render(); }));
    view.append(hero(c.name + (c === base ? ' (base)' : ''), `${BASIS === 'consolidated' ? 'Consolidated' : 'Standalone'} annual reports · ${years[0]}–${years[years.length - 1]}`, [
      heroKpi(`Total borrowings, ${year}`, cr(b.total[year]), b.total[pv] ? [h('b', { text: growth(b.total[year], b.total[pv]) }), ` vs ${pv}`] : '',
        sizeRank ? (sizeRank.n === 1 ? 'Largest' : `${ord(sizeRank.n)} largest`) + ` of ${sizeRank.of}` : null, sparkline(series(b.total, years), { fmt: cr })),
      heroKpi(`Average borrowing cost, ${year}`, pct(cost, 2), pcost != null && cost != null ? [h('b', { text: bps(cost - pcost) }), ` vs ${pv}`] : '',
        costRank ? (costRank.n === 1 ? 'Lowest' : `${ord(costRank.n)} lowest`) + ` of ${costRank.of}` : null, sparkline(series(b.avg_cost), { fmt: v => pct(v, 2) })),
      topCat ? heroKpi(`Largest funding source, ${year}`, topCat, `${pct(shares[topCat][year])} of borrowings`, null, null) : null,
      inv ? heroKpi(`Investment book, ${year}`, cr(inv.total[year]), inv.total[pv] ? [h('b', { text: growth(inv.total[year], inv.total[pv]) }), ` vs ${pv}`] : '', null, sparkline(series(inv.total, inv.years), { fmt: cr })) : null,
    ], c.color, yearPick));

    view.append(aiCard(`summary:company:${c.key}`, `${c.short}: summary`, ruleCompany(c, year), `${c.short}'s annual reports`));
    view.append(excelCard(c, 'borrowing'));
    if (c.investments && c.investments.years.length) view.append(excelCard(c, 'investments'));

    if (c !== base) {
      const f = compareFacts(c, year);
      view.append(h('div', { class: 'tpb-card tpb-cmp' },
        h('div', { class: 'tpb-aicard-head' }, h('h3', { text: `Compared with ${base.short}, ${year}` }), h('span', { style: 'flex:1' }),
          h('button', { type: 'button', class: 'tpb-edit', onclick: () => { state.peer = c; const i = TABS.findIndex(t => t.kind === 'compare'); const btn = document.querySelectorAll('#subtabBar .subtab')[i]; if (btn) btn.click(); }, text: 'Open full comparison →' })),
        h('div', { class: 'tpb-cmp-grid' },
          h('div', {}, h('div', { class: 'k', text: 'Size of borrowing book' }), h('div', { class: 'v', text: f.ratio ? `${base.short} is ${f.ratio.toFixed(1)}x` : '—' })),
          h('div', {}, h('div', { class: 'k', text: 'Borrowing cost gap' }), h('div', { class: 'v', text: f.gap != null ? `${bps(f.gap)} (${f.gap <= 0 ? base.short + ' cheaper' : c.short + ' cheaper'})` : '—' })),
          h('div', {}, h('div', { class: 'k', text: 'Biggest funding-mix difference' }), h('div', { class: 'v', text: f.diffs[0] ? `${f.diffs[0].k} ${pp(f.diffs[0].d)}` : '—' }))),
        h('div', { class: 'tpb-summary' }, h('p', { text: (SECTIONS[`compare:${c.key}`] || {}).text || ruleCompare(c, year) })),
        h('div', { class: 'foot', text: SECTIONS[`compare:${c.key}`] ? 'AI summary — see "How this summary was generated" on the comparison tab.' : 'Rule-based draft; the AI version appears after the next AI commentary run.' })));
    }
    // Scorecard
    view.append(card(`Scorecard, ${year}`, `${c.short} against the other ${companies.length - 1} NBFCs. Rank 1 = largest; for cost and concentration rank 1 = lowest. ▲/▼ marks better or worse than peers where lower is clearly better.`, scorecard(c, year)));

    // Trends: borrowing book and cost vs peers
    const others = companies.filter(x => x !== c);
    const bookHolder = h('div', { class: 'tpb-chart' }), costHolder = h('div', { class: 'tpb-chart' });
    const peerCost = Object.fromEntries(T.years.map(y => { const v = others.map(x => x.borrowing.avg_cost && x.borrowing.avg_cost[y]).filter(v => v != null); return [y, v.length ? v.reduce((a, z) => a + z, 0) / v.length : null]; }));
    const costYears = T.years.filter(y => (b.avg_cost && b.avg_cost[y] != null) || peerCost[y] != null);
    view.append(h('div', { class: 'tpb-grid2' },
      card('Borrowing book', 'Total borrowings at year end, ₹ crore; growth on the previous year below each column.', bookHolder),
      card('Borrowing cost vs peers', `${c.short} against the simple average of the other NBFCs.`,
        legend([{ color: c.color, label: c.short, kind: 'line' }, { color: '#52514e', label: 'Peer average', kind: 'line' }]), costHolder)));
    requestAnimationFrame(() => {
      columnChart(bookHolder, { years, values: b.total, color: c.color, fmt: cr, axisFmt: crAxis });
      lineChart(costHolder, { years: costYears, series: [{ name: c.short, color: c.color, values: b.avg_cost || {} }, { name: 'Peer average', color: '#52514e', values: peerCost }], fmt: v => pct(v, 2), axisFmt: v => +(v * 100).toFixed(2) + '%', minZero: false, height: 230 });
    });

    // Funding mix over time
    const mixYears = years.filter(y => mixValues(c, 'borrowing', y, 'share'));
    if (mixYears.length) {
      const mtHolder = h('div', { class: 'tpb-chart' }), mtLegend = h('div');
      view.append(card('Funding mix over time', `Share of ${c.short}'s total borrowings by instrument, each year. Hover a segment for the amount.`, mtLegend, mtHolder));
      requestAnimationFrame(() => mtLegend.replaceChildren(legend(stackRows(mtHolder, mixYears.slice().reverse().map(y => ({
        label: y, bold: y === year, title: `${c.name} · ${y}`, m: mixValues(c, 'borrowing', y, 'share'),
        amount: k => b.mix.amounts[k] && b.mix.amounts[k][y] })), 'borrowing'))));
    }

    // Mix vs the peer average (other NBFCs)
    const grid2 = h('div', { class: 'tpb-grid2' });
    const vsPeers = (part, label) => {
      const p = partOf(c, part); if (!p || !p.years.includes(year)) return;
      const cats = p.mix.categories.filter(cat => (p.mix.shares[cat][year] || 0) >= 0.0005);
      const avg = othersAvgMix(c, part, year, cats);
      const holder = h('div', { class: 'tpb-chart' });
      grid2.append(card(`${label} vs peer average, ${year}`, `Share of total ${part === 'borrowing' ? 'borrowings' : 'investments'} by instrument; the tick is the average of the other NBFCs.`,
        legend([{ color: c.color, label: c.short }, { color: '#52514e', label: 'Peer average', kind: 'tick' }]), holder,
        table([{ label: 'Instrument', get: r => r }, { label: 'Share', num: 1, get: r => pct(p.mix.shares[r][year]) }, { label: 'Peer avg', num: 1, get: r => pct(avg[r]) },
               { label: 'Gap', num: 1, get: r => avg[r] == null ? '—' : pp(p.mix.shares[r][year] - avg[r]), cls: r => (p.mix.shares[r][year] - (avg[r] || 0)) >= 0 ? 'pos' : 'neg' },
               { label: '₹ crore', num: 1, get: r => cr(p.mix.amounts[r][year]) }], cats)));
      const only = { name: c.short, color: c.color, values: Object.fromEntries(cats.map(cat => [cat, p.mix.shares[cat][year]])) };
      requestAnimationFrame(() => groupedBars(holder, { categories: cats, series: [only], fmt: pct, axisFmt: v => Math.round(v * 100) + '%', avg: others.length ? avg : null, labelSeries: only }));
    };
    vsPeers('borrowing', 'Borrowing mix'); vsPeers('investments', 'Investment mix');
    view.append(grid2);

    if (c.readouts && c.readouts.length) {
      view.append(card('Key readouts', AUTO ? `Drafted from ${c.short}'s figures${CAN_EDIT ? '; Treasury can edit them' : ''}.` : `From the ${c.sheet} sheet.`,
        h('ul', { class: 'tpb-obs' }, c.readouts.map(r => h('li', {}, h('b', { text: r.area }), edited(r), h('div', { text: r.text })))),
        editButton()));
    }
    if (c.sources && Object.keys(c.sources).length) {
      const PG = { debt_securities: 'Debt securities', borrowings: 'Borrowings', deposits: 'Deposits', subordinated: 'Subordinated', investments: 'Investments', finance_cost: 'Finance costs' };
      const ys = Object.keys(c.sources).sort((a, b) => +a.slice(2) - +b.slice(2));
      const rows = ys.map(y => Object.assign({ fy: y }, c.sources[y]));
      const tbl = h('div', { class: 'tpb-table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Year', 'Annual report', 'Column used', `Pages (${BASIS_WORD} statements)`, 'Unit'].map(t => h('th', { text: t })))),
        h('tbody', {}, rows.map(r => h('tr', {},
          h('td', { text: r.fy }),
          h('td', {}, r.url && /^https?:/.test(r.url) ? h('a', { href: r.url, target: '_blank', rel: 'noopener', text: `${r.report} report (${r.via})` }) : `${r.report} report (${r.via})`),
          h('td', { text: r.column }),
          h('td', { text: Object.entries(r.pages || {}).map(([k, p]) => `${PG[k] || k} p.${p}`).join(' · ') }),
          h('td', { text: r.unit || '' }))))));
      view.append(card('Sources', `Every figure on this page comes from the ${BASIS_WORD} financial statements in these annual reports.`, tbl,
        (c.warnings || []).length ? h('ul', { class: 'tpb-obs' }, c.warnings.map(w => h('li', { text: w }))) : null));
    }
    const detail = (p, title) => {
      if (!p) return null;
      const rows = p.rows.map(r => Object.assign({}, r));
      rows.push({ label: 'Total', values: p.total, _class: 'tot' });
      return card(title, AUTO ? '₹ crore, line items as reported in the annual-report notes.' : `₹ crore, as reported in the ${c.sheet} sheet.`,
        table([{ label: 'Instrument', get: r => r.label }, { label: 'Group', get: r => r.category || '' },
               ...p.years.map(y => ({ label: y, num: 1, get: r => r.values[y] == null ? '—' : Math.round(r.values[y]).toLocaleString('en-IN') }))],
              rows, { summary: 'Show detailed table' }));
    };
    view.append(detail(b, 'Detailed borrowings') || '', detail(inv, 'Detailed investments') || '');
    view.append(howCard('mix', 'cost'));
  }

  function renderEmpty() {
    if (BASIS === 'consolidated' && (T.pending || !companies.length)) {
      view.append(card('Consolidated figures are on their way', '',
        h('div', { class: 'tpb-empty', text: 'The consolidated balance sheets and notes are read from the same annual reports by the next "Treasury Peer Benchmarking" run, and the consolidated quarterly figures by the VM reader (run-ai-treasury.bat). Nothing is shown here until a company\u2019s own consolidated statements have been read; standalone figures are never used in their place.' })));
      return;
    }
    if (BASIS === 'consolidated' && NO_BASE) {
      view.append(card('Bajaj Finance consolidated figures not available yet', '',
        h('div', { class: 'tpb-empty', text: `Consolidated statements have been read for ${companies.map(c => c.short).join(', ')}, but not yet for Bajaj Finance.` })));
      return;
    }
    if (NO_BASE) {
      view.append(card('Bajaj Finance figures not available yet', '',
        h('div', { class: 'tpb-empty', text: `Annual reports have been read for ${companies.map(c => c.short).join(', ')}, but not yet for Bajaj Finance, so there is nothing to compare against. The dashboards appear once the next run reads Bajaj Finance's report.` })));
      return;
    }
    view.append(card('No benchmark data yet', '',
      h('div', { class: 'tpb-empty', text: 'The annual reports have not been collected yet. In GitHub, open Actions → "Treasury Peer Benchmarking" → Run workflow. The dashboards appear here once it finishes.' })));
  }

  // Edit commentary (Treasury users): opens the portal's edit screen
  function editButton() {
    if (!CAN_EDIT) return null;
    return h('button', { type: 'button', class: 'tpb-edit', onclick: () => {
      try { const b = window.parent.document.querySelector('.st-key-tpbedit button'); if (b) b.click(); } catch (e) {}
    }, text: '✎ Edit commentary' });
  }
  // Correct figures (Treasury users): opens the portal's corrections screen
  function fixButton() {
    if (!CAN_EDIT || BASIS === 'consolidated') return null;   // corrections apply to the standalone figures
    return h('button', { type: 'button', class: 'tpb-edit', onclick: () => {
      try { const b = window.parent.document.querySelector('.st-key-tpbfix button'); if (b) b.click(); } catch (e) {}
    }, text: '✎ Correct figures' });
  }
  const edited = r => !r ? null
    : r.edited ? h('span', { class: 'chip', title: `Edited by ${r.edited.by} on ${String(r.edited.at || '').slice(0, 10)}`, text: 'edited' })
    : r.ai ? h('span', { class: 'chip tpb-ai', title: 'Drafted by AI from the extracted figures', text: 'AI draft' }) : null;

  function renderInsights() {
    studies.forEach(st => {
      view.append(card(st.title, st.questions.length ? 'Questions covered: ' + st.questions.join(' · ') : '',
        table(st.columns.map((col, i) => ({ label: col, get: r => r[i] || '' })), st.rows, { open: true })));
    });
  }

  /* ══ Quarterly figures: results, investor presentations and debt KIDs ══ */
  const qKey = p => { const m = String(p).match(/(?:Q([1-4])\s*)?FY\s?(\d{2})/i); return m ? +m[2] * 10 + (m[1] ? +m[1] : 5) : 0; };
  const qPrev = (p, n = 1) => { const k = qKey(p); let fy = Math.floor(k / 10), q = k % 10 - n; while (q < 1) { q += 4; fy -= 1; } return `Q${q} FY${String(fy).padStart(2, '0')}`; };
  const Q = c => c.quarterly || null;
  const qBook = (c, part) => { const q = Q(c); return q ? (part === 'lenders' ? q.lenders : part === 'investments' ? q.investments : q.borrowing) : null; };
  const qShares = (c, part, p) => { const b = qBook(c, part); if (!b || !b.periods.includes(p)) return null; const o = {}; b.mix.categories.forEach(k => { o[k] = (b.mix.shares[k] || {})[p]; }); return o; };
  const qPeriodsFor = part => [...new Set(companies.flatMap(c => (qBook(c, part) || { periods: [] }).periods))].sort((a, b) => qKey(a) - qKey(b));
  const latestQ = part => { const ps = qPeriodsFor(part); const withBase = ps.filter(p => (qBook(base, part) || { periods: [] }).periods.includes(p)); return (withBase.length ? withBase : ps).slice(-1)[0]; };
  const qFigCount = () => companies.filter(c => Q(c)).length;
  const sourceLine = (c, p) => {
    const s = Q(c) && Q(c).sources[p]; if (!s) return '';
    return (s.documents || []).map(d => `${d.type}${d.filed ? ' (' + d.filed + ')' : ''}`).join(', ');
  };
  const docLinks = (c, p) => {
    const s = Q(c) && Q(c).sources[p]; if (!s || !(s.documents || []).length) return null;
    return h('span', { class: 'tpb-q-src' }, ...s.documents.map((d, i) => [i ? ' · ' : '', h('a', { href: d.url, target: '_blank', rel: 'noopener', text: d.type + (d.filed ? ' ' + d.filed : '') })]).flat());
  };
  function validatedNote(c) {
    return (c.validated || []).length ? h('span', { class: 'chip', title: c.validated.join(', '), text: 'Treasury-corrected' }) : null;
  }

  function renderQuarterly() {
    const part = state.qPart || 'borrowing';
    const periods = qPeriodsFor(part === 'cost' ? 'borrowing' : part);
    const p = periods.includes(state.qPeriod) ? state.qPeriod : latestQ('borrowing');
    if (!p) {
      const st = T.quarterly_status || {};
      view.append(card('Quarterly figures are on their way', '', h('div', { class: 'tpb-empty' },
        h('p', { text: 'This view fills in three steps:' }),
        h('ol', {},
          h('li', { text: `GitHub collects each NBFC\u2019s quarterly results, investor presentations and debt KIDs from NSE (daily). ${st.documents != null ? 'Documents collected so far: ' + st.documents + '.' : 'Nothing collected yet.'}` }),
          h('li', { text: `The Treasury VM reads them with Azure OpenAI (run-ai-treasury.bat). ${st.extracted_at ? 'Last read: ' + String(st.extracted_at).slice(0, 16).replace('T', ' ') + '.' : 'Not run yet.'}` }),
          h('li', { text: 'The next "Treasury Peer Benchmarking" run puts the figures on these dashboards.' })))));
      return;
    }
    const pq = qPrev(p), py = qPrev(p, 4);
    const tot = (c, per) => (Q(c) && Q(c).borrowing.total[per]) ?? null;
    const cof = (c, per) => (Q(c) && Q(c).borrowing.cost[per]) ?? null;
    const invT = (c, per) => (Q(c) && Q(c).investments && Q(c).investments.total[per]) ?? null;
    const g = (a, b) => a != null && b ? a / b - 1 : null;
    const gTxt = v => v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(1) + '%';
    const peerCost = peers.map(c => cof(c, p)).filter(v => v != null);
    const peerAvgCost = peerCost.length ? peerCost.reduce((a, v) => a + v, 0) / peerCost.length : null;

    view.append(hero(`Quarterly View · ${p}`, `Borrowings, funding mix, cost of funds and investments from quarterly results, investor presentations and KIDs · ${qFigCount()} NBFCs · ${periods[0]}–${periods[periods.length - 1]}`, [
      tot(base, p) != null ? heroKpi(`${base.short} borrowings`, cr(tot(base, p)), [h('b', { text: gTxt(g(tot(base, p), tot(base, pq))) }), ` QoQ · `, h('b', { text: gTxt(g(tot(base, p), tot(base, py))) }), ' YoY'], null,
        sparkline(periods.map(x => ({ y: x, v: tot(base, x) })), { fmt: cr })) : null,
      cof(base, p) != null ? heroKpi(`${base.short} cost of funds`, pct(cof(base, p), 2), cof(base, pq) != null ? [h('b', { text: bps(cof(base, p) - cof(base, pq)) }), ` vs ${pq}`] : '', null,
        sparkline(periods.map(x => ({ y: x, v: cof(base, x) })), { fmt: v => pct(v, 2) })) : null,
      peerAvgCost != null ? heroKpi('Peer average cost of funds', pct(peerAvgCost, 2), cof(base, p) != null ? [`${base.short} `, h('b', { text: bps(cof(base, p) - peerAvgCost) }), ' vs peers'] : '', null, null) : null,
      invT(base, p) != null ? heroKpi(`${base.short} investment book`, cr(invT(base, p)), [h('b', { text: gTxt(g(invT(base, p), invT(base, pq))) }), ' QoQ'], null, null) : null,
    ], null, h('div', { class: 'tpb-hero-pick' }, ...yearSelect(qPeriodsFor('borrowing'), p, v => { state.qPeriod = v; render(); }, 'Quarter'), fixButton())));

    // League table for the quarter
    const rows = companies.filter(c => Q(c)).map(c => ({ c, prevTot: tot(c, pq), tot: tot(c, p), qoq: g(tot(c, p), tot(c, pq)), prevCost: cof(c, pq), cost: cof(c, p), prevInv: invT(c, pq), inv: invT(c, p) }))
      .sort((a, b) => (b.tot || 0) - (a.tot || 0));
    const baseCost = cof(base, p);
    const qHead = ['NBFC', `Borrowings ${pq}`, `Borrowings ${p}`, 'QoQ', `Cost of funds ${pq}`, `Cost of funds ${p}`, `vs ${base.short}`, `Investments ${pq}`, `Investments ${p}`, 'Source'];
    const qTable = h('table', { class: 'tpb-league' },
        h('thead', {}, h('tr', {}, qHead.map((t, i) => h('th', { class: i && i < qHead.length - 1 ? 'n' : '', text: t })))),
        h('tbody', {}, rows.map(r => h('tr', { class: r.c === base ? 'is-base' : '' },
          h('td', {}, h('span', { class: 'tpb-dot', style: `background:${r.c.color}` }), h('b', { text: r.c.short }), validatedNote(r.c)),
          h('td', { class: 'n tpb-prev', text: r.prevTot != null ? cr(r.prevTot) : '—' }),
          h('td', { class: 'n', text: r.tot != null ? cr(r.tot) : '—' }),
          h('td', { class: 'n ' + (r.qoq == null ? '' : r.qoq >= 0 ? 'pos' : 'neg'), text: gTxt(r.qoq) }),
          h('td', { class: 'n tpb-prev', text: pct(r.prevCost, 2) }),
          h('td', { class: 'n', text: pct(r.cost, 2) }),
          h('td', { class: 'n', text: r.c === base || r.cost == null || baseCost == null ? '—' : bps(r.cost - baseCost) }),
          h('td', { class: 'n tpb-prev', text: r.prevInv != null ? cr(r.prevInv) : '—' }),
          h('td', { class: 'n', text: r.inv != null ? cr(r.inv) : '—' }),
          h('td', { class: 'tpb-q-srccell' }, docLinks(r.c, p) || '—')))));
    view.append(card(`Peer league table, ${pq} vs ${p}`, `Totals from each quarter\u2019s financial results (balance sheet, where published) or investor presentation, checked against the company\u2019s audited year-end totals; cost of funds as reported by each company. "—" = not in that quarter\u2019s filings.`,
      h('div', { class: 'tpb-dl-row' }, dlButton('⬇ Download this table (Excel)', () => download(`Quarterly_league_${p.replace(' ', '_')}_${stamp()}`, [{ name: 'League table', title: `Peer league table, ${pq} vs ${p}`, table: qTable }]))),
      h('div', { class: 'tpb-table-wrap' }, qTable)));

    // Mix for the quarter
    const segBar = filters(h('label', { text: 'Show' }), seg([{ value: 'borrowing', label: 'Borrowing mix' }, { value: 'investments', label: 'Investment mix' }], part === 'investments' ? 'investments' : 'borrowing', v => { state.qPart = v; render(); }));
    const mp = part === 'investments' ? 'investments' : 'borrowing';
    const holder = h('div', { class: 'tpb-chart' });
    const lgHolder = h('div');
    view.append(card(`${mp === 'borrowing' ? 'Funding' : 'Investment'} mix at a glance, ${p}`, `Share of each ${mp === 'borrowing' ? 'instrument in total borrowings' : 'category in the investment book'}; hover for ₹ crore. "Not split" = part of the total the filings don\u2019t break down.`, segBar, lgHolder, holder));
    requestAnimationFrame(() => {
      const keys = stackRows(holder, companies.filter(c => Q(c)).map(c => {
        const b = qBook(c, mp);
        return { label: c.short, bold: c === base, title: `${c.name} · ${p}`, m: qShares(c, mp, p), amount: k => b && b.mix.amounts[k] && b.mix.amounts[k][p], missing: `not available for ${p}` };
      }), mp);
      lgHolder.replaceChildren(legend(keys));
    });

    // Heatmap of instrument shares for the quarter
    const cats = [...new Set(companies.flatMap(c => (qBook(c, mp) || { mix: { categories: [] } }).mix.categories))];
    const vals = companies.filter(c => Q(c)).map(c => ({ c, m: qShares(c, mp, p) }));
    const avgOf = k => { const v = vals.filter(x => x.c !== base && x.m).map(x => x.m[k] || 0); return v.length ? v.reduce((a, z) => a + z, 0) / v.length : null; };
    const maxV = Math.max(0.0001, ...vals.flatMap(({ m }) => m ? cats.map(k => m[k] || 0) : []));
    const cell = v => {
      if (v == null) return h('td', { class: 'n tpb-heat', text: '—' });
      const i = Math.min(BLUES.length - 1, Math.round(Math.sqrt(v / maxV) * (BLUES.length - 1)));
      return h('td', { class: 'n tpb-heat', style: `background:${v > 0.0005 ? BLUES[i] : '#fafbfc'};color:${i >= 7 ? '#fff' : '#1a2030'}`, text: v > 0.0005 ? pct(v) : '–' });
    };
    view.append(card(`${mp === 'borrowing' ? 'Instrument' : 'Investment'} heatmap, ${p}`, 'Darker = larger share. Peer avg excludes ' + base.short + '.',
      h('div', { class: 'tpb-table-wrap' }, h('table', { class: 'tpb-heatmap' },
        h('thead', {}, h('tr', {}, h('th', { text: mp === 'borrowing' ? 'Instrument' : 'Category' }), ...vals.map(({ c }) => h('th', { class: 'n' + (c === base ? ' is-base' : ''), text: c.short })), h('th', { class: 'n', text: 'Peer avg' }))),
        h('tbody', {}, cats.filter(k => vals.some(({ m }) => m && (m[k] || 0) > 0.0005)).map(k => h('tr', {}, h('td', { text: k }),
          ...vals.map(({ c, m }) => { const td = cell(m ? (m[k] || 0) : null); if (c === base) td.classList.add('is-base'); return td; }),
          h('td', { class: 'n tpb-heat-avg', text: avgOf(k) != null ? pct(avgOf(k)) : '—' }))))))));

    // Trends over the quarters
    view.append(h('h4', { class: 'tpb-section', text: `Quarterly trends, ${periods[0]}–${periods[periods.length - 1]}` }));
    const withQ = companies.filter(c => Q(c));
    const mk = get => withQ.map(c => ({ name: c.short, color: c.color, values: Object.fromEntries(periods.map(x => [x, get(c, x)])) }));
    const pick = state.qInst && cats.includes(state.qInst) ? state.qInst : cats.filter(k => !/not split/.test(k))[0];
    const instSel = h('select', { 'aria-label': 'Instrument', onchange: e => { state.qInst = e.target.value; render(); } }, cats.map(k => h('option', { value: k, text: k })));
    if (pick) instSel.value = pick;
    const lg = legend(withQ.map(c => ({ color: c.color, label: c.short, kind: 'line' })));
    const grid = h('div', { class: 'tpb-grid2 tpb-wide' });
    [
      ['Cost of funds', 'As reported by each company for the quarter.', mk(cof), v => pct(v, 2), v => +(v * 100).toFixed(1) + '%', false, null],
      ['Total borrowings', 'Outstanding at quarter end, ₹ crore.', mk(tot), cr, crAxis, true, null],
      [`Share of ${pick || 'instrument'} in ${mp === 'borrowing' ? 'borrowings' : 'investments'}`, 'Pick another instrument:', mk((c, x) => { const m = qShares(c, mp, x); return m ? (m[pick] || 0) : null; }), v => pct(v), v => +(v * 100).toFixed(0) + '%', true, instSel],
      ['Investment book', 'Total investments at quarter end, ₹ crore.', mk(invT), cr, crAxis, true, null],
    ].forEach(([title, sub, series, fmt, axisFmt, zero, extra]) => {
      const ch = h('div', { class: 'tpb-chart' });
      grid.append(card(title, sub, extra, lg.cloneNode(true), ch,
        table([{ label: 'Company', get: r => r.name }, ...periods.map(x => ({ label: x, num: 1, get: r => fmt(r.values[x]) }))], series)));
      requestAnimationFrame(() => lineChart(ch, { years: periods, series, fmt, axisFmt, minZero: zero }));
    });
    view.append(grid);
    view.append(howCard('quarterly'));
  }

  function renderLenders() {
    const periods = qPeriodsFor('lenders');
    const p = periods.includes(state.lPeriod) ? state.lPeriod : latestQ('lenders');
    if (!p) { view.append(card('No lender break-up yet', '', h('div', { class: 'tpb-empty', text: 'Lender categories come from KIDs and investor presentations once they have been read.' }))); return; }
    const with_ = companies.filter(c => Q(c) && Q(c).lenders);
    const bl = qBook(base, 'lenders');
    const top = bl && bl.periods.includes(p) ? bl.mix.categories.slice().sort((a, b) => (bl.mix.shares[b][p] || 0) - (bl.mix.shares[a][p] || 0))[0] : null;
    view.append(hero(`Lender Mix · ${p}`, `Who lends to each NBFC: banks, mutual funds, insurance companies, financial institutions, retail / HNI, foreign lenders · from KIDs and investor presentations`, [
      top ? heroKpi(`${base.short} largest lender group`, top, [h('b', { text: pct(bl.mix.shares[top][p]) }), ' of borrowings'], null, null) : null,
      bl && bl.mix.shares.Banks && bl.mix.shares.Banks[p] != null ? heroKpi(`${base.short} bank funding`, pct(bl.mix.shares.Banks[p]), (() => {
        const pv = with_.filter(c => c !== base).map(c => qShares(c, 'lenders', p)).filter(Boolean).map(m => m.Banks || 0);
        return pv.length ? ['peers ', h('b', { text: pct(pv.reduce((a, v) => a + v, 0) / pv.length) })] : '';
      })(), null, null) : null,
    ], null, h('div', { class: 'tpb-hero-pick' }, ...yearSelect(periods, p, v => { state.lPeriod = v; render(); }, 'Quarter'), fixButton())));
    const holder = h('div', { class: 'tpb-chart' }), lg = h('div');
    view.append(card(`Borrowings by lender category, ${p}`, 'Share of total borrowings; hover for ₹ crore. Categories as disclosed in each company\u2019s KID or presentation.', lg, holder));
    requestAnimationFrame(() => {
      const keys = stackRows(holder, with_.map(c => {
        const b = qBook(c, 'lenders');
        return { label: c.short, bold: c === base, title: `${c.name} · ${p}`, m: qShares(c, 'lenders', p), amount: k => b.mix.amounts[k] && b.mix.amounts[k][p], missing: `not disclosed for ${p}` };
      }), 'borrowing');
      lg.replaceChildren(legend(keys));
    });
    const cats = [...new Set(with_.flatMap(c => qBook(c, 'lenders').mix.categories))];
    view.append(card(`Lender categories, ${p}`, 'Share of total borrowings by lender group.',
      table([{ label: 'Lender category', get: r => r.k }, ...with_.map(c => ({ label: c.short, num: 1, get: r => { const m = qShares(c, 'lenders', p); return m ? pct(m[r.k] || 0) : '—'; } }))],
        cats.map(k => ({ k })), { open: true })));
    const trendHolder = h('div', { class: 'tpb-chart' });
    const series = with_.map(c => ({ name: c.short, color: c.color, values: Object.fromEntries(periods.map(x => { const m = qShares(c, 'lenders', x); return [x, m ? (m.Banks || 0) : null]; })) }));
    view.append(card('Share of bank funding over the quarters', '', legend(with_.map(c => ({ color: c.color, label: c.short, kind: 'line' }))), trendHolder));
    requestAnimationFrame(() => lineChart(trendHolder, { years: periods, series, fmt: v => pct(v), axisFmt: v => +(v * 100).toFixed(0) + '%', minZero: true }));
    view.append(howCard('quarterly'));
  }

  function renderDetail() {
    const list = companies.filter(c => Q(c) && Object.keys(Q(c).detail || {}).length);
    const c = list.includes(state.dCompany) ? state.dCompany : (list.includes(base) ? base : list[0]);
    const ps = Object.keys(Q(c).detail).sort((a, b) => qKey(a) - qKey(b));
    const p = ps.includes(state.dPeriod) ? state.dPeriod : ps[ps.length - 1];
    const d = Q(c).detail[p];
    const coSel = h('select', { 'aria-label': 'Company', onchange: e => { state.dCompany = list.find(x => x.key === e.target.value); render(); } }, list.map(x => h('option', { value: x.key, text: x.name })));
    coSel.value = c.key;
    view.append(hero(`Borrowing Detail · ${c.short} · ${p}`, `Top lenders and maturity profile from the latest Key Information Document (KID) / information memorandum${d.as_of ? ' · as on ' + d.as_of : ''}`, [
      (d.top_lenders || []).length ? heroKpi('Top lender', d.top_lenders[0].name, d.top_lenders[0].share != null ? [h('b', { text: pct(d.top_lenders[0].share) }), ' of borrowings'] : (d.top_lenders[0].amount ? cr(d.top_lenders[0].amount) : ''), null, null) : null,
      (d.top_lenders || []).length ? heroKpi(`Top ${Math.min(10, d.top_lenders.length)} lenders`, pct(d.top_lenders.reduce((a, t) => a + (t.share || 0), 0)), 'of total borrowings', null, null) : null,
      (d.maturity || []).length ? heroKpi('Due within 1 year', (() => { const m = d.maturity.filter(x => /(?:up\s*to|within|<|less than|0\s*-\s*)\s*(?:1|12)\s*(?:year|yr|month)|^\s*(?:1|one)\s*year/i.test(x.bucket)); return m.length ? pct(m.reduce((a, x) => a + (x.share || 0), 0)) : '—'; })(), 'of borrowings, as bucketed in the KID', null, null) : null,
    ], null, h('div', { class: 'tpb-hero-pick' }, h('label', { text: 'Company' }), coSel, ...(ps.length > 1 ? yearSelect(ps, p, v => { state.dPeriod = v; render(); }, 'As on') : []))));
    const grid = h('div', { class: 'tpb-grid2' });
    if ((d.top_lenders || []).length) grid.append(card('Top lenders', 'As listed in the document (amount or share as disclosed).',
      table([{ label: '#', get: r => r.i }, { label: 'Lender', get: r => r.name }, { label: 'Instrument', get: r => r.instrument || '' }, { label: '₹ crore', num: 1, get: r => r.amount != null ? cr(r.amount) : '—' }, { label: 'Share', num: 1, get: r => r.share != null ? pct(r.share) : '—' }],
        d.top_lenders.map((t, i) => ({ ...t, i: i + 1 })), { open: true })));
    if ((d.maturity || []).length) {
      const holder = h('div', { class: 'tpb-chart' });
      grid.append(card('Maturity profile of borrowings', 'Share of borrowings falling due in each bucket, as disclosed.', holder,
        table([{ label: 'Bucket', get: r => r.bucket }, { label: '₹ crore', num: 1, get: r => r.amount != null ? cr(r.amount) : '—' }, { label: 'Share', num: 1, get: r => r.share != null ? pct(r.share) : '—' }], d.maturity)));
      requestAnimationFrame(() => groupedBars(holder, { categories: d.maturity.map(m => m.bucket), series: [{ name: c.short, color: c.color, values: Object.fromEntries(d.maturity.map(m => [m.bucket, m.share || 0])) }], fmt: v => pct(v), axisFmt: v => +(v * 100).toFixed(0) + '%' }));
    }
    view.append(grid);
    const L = d.lists;
    if (L) {
      const amt = x => V(x) != null ? cr(V(x)) : '—';
      const sumOf = (rows, k) => rows.reduce((a, r) => a + (V(r[k]) || 0), 0);
      const lcard = (title, sub, cols, rows, totalKey) => rows && rows.length ? view.append(card(`${title} (${rows.length})`, sub + (totalKey ? ` Total listed: ${cr(sumOf(rows, totalKey))}.` : ''), table(cols, rows, { open: rows.length <= 25 }))) : null;
      view.append(h('h4', { class: 'tpb-section', text: `From the KID${L.as_of ? ' as on ' + L.as_of : ''}${L.filed ? ', filed ' + L.filed : ''}` }));
      lcard('Outstanding secured loan facilities', 'Each facility as listed: lender, type, sanctioned and outstanding (₹ crore).',
        [{ label: 'Lender', get: r => r.lender }, { label: 'Facility', get: r => r.facility_type }, { label: 'Sanctioned', num: 1, get: r => amt(r.sanctioned) }, { label: 'Outstanding', num: 1, get: r => amt(r.outstanding) }], L.secured_facilities, 'outstanding');
      lcard('Outstanding unsecured loan facilities', '', [{ label: 'Lender', get: r => r.lender }, { label: 'Facility', get: r => r.facility_type }, { label: 'Outstanding', num: 1, get: r => amt(r.outstanding) }], L.unsecured_facilities, 'outstanding');
      lcard('NCDs / bonds outstanding, by ISIN', 'As listed with ISIN.', [{ label: 'ISIN', get: r => r.isin }, { label: 'Secured', get: r => r.secured ? 'Secured' : 'Unsecured' }, { label: '₹ crore', num: 1, get: r => amt(r.amount) }, { label: 'Coupon', num: 1, get: r => r.coupon ? pct(V(r.coupon), 2) : '—' }, { label: 'Maturity', get: r => r.maturity || '' }], L.ncds, 'amount');
      lcard('Top 10 commercial paper holders', '', [{ label: 'Holder', get: r => r.name }, { label: '₹ crore', num: 1, get: r => amt(r.amount) }, { label: 'Share', num: 1, get: r => r.share ? pct(V(r.share)) : '—' }], L.cp_holders, 'amount');
      lcard('Top 10 debt / NCD holders', '', [{ label: 'Holder', get: r => r.name }, { label: '₹ crore', num: 1, get: r => amt(r.amount) }, { label: 'Share', num: 1, get: r => r.share ? pct(V(r.share)) : '—' }], L.ncd_holders, 'amount');
      lcard('Borrowings from foreign lenders / FPIs', '', [{ label: 'Lender', get: r => r.lender }, { label: 'Type', get: r => r.type }, { label: '₹ crore', num: 1, get: r => amt(r.amount) }], L.foreign_borrowings, 'amount');
      if (L.url) view.append(h('div', { class: 'foot tpb-q-foot' }, 'Source: ', h('a', { href: L.url, target: '_blank', rel: 'noopener', text: 'KID document' })));
    }
    const inst = qBook(c, 'borrowing');
    if (inst && inst.periods.includes(p)) {
      view.append(card(`Instrument-wise outstanding, ${p}`, 'From the same quarter\u2019s filings.',
        table([{ label: 'Instrument', get: r => r.k }, { label: '₹ crore', num: 1, get: r => cr(inst.mix.amounts[r.k][p]) }, { label: 'Share', num: 1, get: r => pct(inst.mix.shares[r.k][p]) }],
          inst.mix.categories.filter(k => inst.mix.amounts[k][p]).sort((a, b) => inst.mix.amounts[b][p] - inst.mix.amounts[a][p]).map(k => ({ k })), { open: true })));
    }
    const src = docLinks(c, p);
    if (src) view.append(h('div', { class: 'foot tpb-q-foot' }, 'Documents read: ', src));
    view.append(howCard('quarterly'));
  }

  function prevYear(years, y) { const i = years.indexOf(y); return i > 0 ? years[i - 1] : null; }
  function growth(a, b) { if (a == null || !b) return ''; const g = a / b - 1; return (g >= 0 ? '+' : '−') + Math.abs(g * 100).toFixed(1) + '%'; }
})();
