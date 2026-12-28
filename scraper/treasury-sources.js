// Treasury Peer Benchmarking — which NBFCs to benchmark and where their annual reports are.
//
// The collector (treasury.js) finds annual reports automatically, in this order:
//   1. `reports` below — a direct PDF link you add for a specific year (always tried first)
//   2. NSE's annual-reports listing for the `nse` symbol
//   3. the company's own investor pages (`site`), the same pages the FDG document collector uses
//   4. BSE's standard file name for the `bse` scrip code (bseplus/AnnualReport/<code>/<code>03YY.pdf)
// If one copy of a year's report can't be read, the next source is tried.
// If a year is still missing in the run log (data/treasury/run-log.json), paste that year's PDF
// link into `reports`, e.g.  reports: { FY25: 'https://www.example.com/annual-report-2024-25.pdf' }
//
// Quarterly figures (treasury-docs.js + the VM's ai-treasury-extract.js) come from each
// company's NSE filings: quarterly financial results and investor presentations
// (announcements under `nse`), and Key Information Documents of its debt issues
// (NSE > Corporate Filings > Offer Documents > Debt), matched by the `issuer` pattern.
//
// To add a peer, copy one block. `base: true` marks the company every peer is compared with.
module.exports = {
  years: 5,     // how many financial years to keep (e.g. FY22–FY26 when FY26 is the latest)
  quarters: 8,  // how many quarters of results / investor presentations / KIDs to keep
  companies: [
    { key: 'BFL', name: 'Bajaj Finance', short: 'BFL', base: true, nse: 'BAJFINANCE', bse: '500034', issuer: 'bajaj finance (?:limited|ltd)', reports: {},
      site: { domains: ['aboutbajajfinserv.com', 'bajajfinserv.in'],
        pages: ['https://www.aboutbajajfinserv.com/finance-investor-relations-annual-reports'],
        exclude: 'housing|bhfl|allianz|life insurance|general insurance|bajaj finserv (?:ltd|limited)|\\bbfsl\\b|bajaj markets|securities|finserv health|\\bamc\\b|asset management|mutual fund|direct ltd|ventures' } },
    { key: 'MAHINDRA', name: 'Mahindra Finance', short: 'Mahindra', nse: 'M&MFIN', bse: '532720', issuer: 'mahindra (?:&|and) mahindra financial', reports: {},
      site: { domains: ['mahindrafinance.com'],
        pages: ['https://www.mahindrafinance.com/investor-relations/financial-information'],
        exclude: 'rural housing|mrhfl|insurance broking|mibl' } },
    { key: 'SHRIRAM', name: 'Shriram Finance', short: 'Shriram', nse: 'SHRIRAMFIN', bse: '511218', issuer: 'shriram (?:finance|transport finance)', reports: {},
      site: { domains: ['shriramfinance.in'], pages: ['https://www.shriramfinance.in/investors/annual-reports'] } },
    { key: 'CHOLA', name: 'Cholamandalam Finance', short: 'Chola', nse: 'CHOLAFIN', bse: '511243', issuer: 'cholamandalam investment', reports: {},
      site: { domains: ['cholamandalam.com'], pages: ['https://www.cholamandalam.com/investors/annual-reports'],
        exclude: '\\bcll\\b|leasing|cholamandalam securities|\\bcsec\\b|home finance|\\bchfl\\b' } },
    // Listed on NSE in 2025: older years come from the company website.
    { key: 'HDB', name: 'HDB Financial Services', short: 'HDB', nse: 'HDBFS', issuer: 'hdb financial', reports: {},
      site: { domains: ['hdbfs.com'], pages: ['https://www.hdbfs.com/investor/dur62-annual-report'] } },
    { key: 'TATACAP', name: 'Tata Capital', short: 'Tata Capital', nse: 'TATACAPITAL', issuer: 'tata capital (?:limited|ltd|financial services)', reports: {},
      site: { domains: ['tatacapital.com'], pages: ['https://www.tatacapital.com/about-us/investor-information-and-financials.html'],
        exclude: 'tchfl|housing finance|\\btcfsl\\b|\\btmfl\\b|tata motors finance|tata securities|tata cleantech|\\btccl\\b|moneyfy|wealth' } },
    { key: 'MUTHOOT', name: 'Muthoot Finance', short: 'Muthoot', nse: 'MUTHOOTFIN', bse: '533398', issuer: 'muthoot finance', reports: {} },
    // Aditya Birla Finance (ABFL) was merged into Aditya Birla Capital in 2025: its lending
    // book and borrowings are now reported by Aditya Birla Capital (standalone).
    { key: 'ABFL', name: 'Aditya Birla Finance (ABCL)', short: 'ABFL', nse: 'ABCAPITAL', bse: '540691', issuer: 'aditya birla (?:finance|capital)', reports: {} },
    { key: 'LTF', name: 'L&T Finance', short: 'L&T Finance', nse: 'LTF', bse: '533519', issuer: 'l\\s*&\\s*t finance|l and t finance', reports: {} },
    { key: 'POONAWALLA', name: 'Poonawalla Fincorp', short: 'Poonawalla', nse: 'POONAWALLA', bse: '524000', issuer: 'poonawalla fincorp', reports: {} },
    { key: 'SUNDARAM', name: 'Sundaram Finance', short: 'Sundaram', nse: 'SUNDARMFIN', bse: '590071', issuer: 'sundaram finance (?:limited|ltd)', reports: {} },
    { key: 'IIFL', name: 'IIFL Finance', short: 'IIFL', nse: 'IIFL', bse: '532636', issuer: 'iifl finance', reports: {} },
  ],
};
