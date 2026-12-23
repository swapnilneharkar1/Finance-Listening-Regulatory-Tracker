// Source configuration — one entry per regulator, each with its tabs.
// This mirrors the REGULATORS config in the frontend HTML. If you add/change
// a source here, also update the matching entry in regulatory_tracker_live.html
// (used there only for labels / "Visit Source" links, not for fetching anymore).

// Shared keyword list for the NEWSLETTER sources below — matches articles about NBFCs and
// India's major banks specifically, out of each outlet's much broader general business feed.
// Extend this list any time a specific bank/NBFC needs to be tracked that isn't covered yet.
// Internal controls, ICFR/IFC, audit trail, audit opinions, accounting fraud, NBFC lending
// controls, SOX and AI-governance terms. Added to both lists below, so every filtered
// Newsletter outlet also keeps articles on these topics. Matched as a phrase anywhere in the
// article's title or description, ignoring upper/lower case.
const CONTROLS_AUDIT_KEYWORDS = [
  'internal financial controls', 'ifc failure', 'ifc deficiency', 'ifc weakness', 'ifc inadequacy',
  'ineffective internal financial controls', 'internal control failure', 'internal control weakness',
  'internal control deficiency', 'material weakness in internal controls',
  'significant deficiency in internal controls', 'inadequate internal controls',
  'deficiencies in internal financial controls', 'internal controls not operating effectively',
  'internal controls over financial reporting', 'icfr deficiency', 'icfr material weakness', 'icfr failure',
  'internal control breakdown', 'control design deficiency', 'operating effectiveness failure',
  'control environment weakness', 'failure of key controls', 'management override of controls',
  'ineffective financial reporting controls', 'control deficiencies identified by auditors',
  'internal control lapses', 'weak internal control framework', 'internal controls not commensurate',
  'financial control irregularities', 'itgc deficiency', 'itgc failure', 'itgc weakness',
  'it general controls', 'ineffective it controls', 'unauthorized access', 'excessive privileges',
  'inappropriate system access', 'access control deficiency', 'privileged access misuse',
  'administrator access abuse', 'superuser access', 'privileged account compromise',
  'segregation of duties failure', 'sod conflict', 'incompatible access rights', 'conflicting system roles',
  'access recertification failure', 'user access review deficiency', 'dormant user accounts',
  'unmonitored privileged access', 'shared administrator credentials', 'inadequate password controls',
  'unauthorized system changes', 'unapproved production changes', 'change management failure',
  'configuration control failure', 'unauthorized configuration changes', 'application control failure',
  'automated control failure', 'application control deficiency', 'data integrity failure',
  'financial data manipulation', 'database manipulation', 'interface control failure',
  'data transfer failure', 'system integration failure', 'batch processing failure',
  'incomplete batch processing', 'duplicate batch processing', 'erp control weakness', 'sap control failure',
  'oracle erp control deficiency', 'direct database modification', 'production access violation',
  'emergency change without approval', 'developer access to production', 'unauthorized master data changes',
  'system control bypass', 'failure of automated reconciliations', 'it operations control failure',
  'backup failure', 'recovery control deficiency', 'cyber incident affecting financial reporting',
  'ransomware affecting accounting systems', 'financial system outage', 'core banking system failure',
  'accounting system disruption', 'third-party it control failure', 'soc 1 qualification',
  'service organization control deficiency', 'cloud access control failure', 'cloud configuration weakness',
  'cloud financial data exposure', 'automated transaction processing error',
  'system-generated accounting error', 'unauthorized journal posting', 'audit trail failure',
  'audit trail deficiency', 'audit trail non-compliance', 'edit log not maintained', 'edit log disabled',
  'edit log tampering', 'accounting software audit trail', 'accounting software non-compliance',
  'accounting records altered', 'unauthorized alteration of books', 'audit logs not preserved',
  'missing audit logs', 'deleted audit logs', 'audit trail not operational', 'audit trail not enabled',
  'audit trail manipulation', 'tampering with audit trail', 'auditor qualification on audit trail',
  'auditor observation on edit logs', 'rule 3(1) audit trail', 'rule 11(g) audit trail',
  'transaction traceability failure', 'missing transaction history', 'inadequate system auditability',
  'incomplete audit trail', 'financial records manipulation', 'accounting entry modification',
  'incomplete system logs', 'unreliable audit evidence', 'unauthorized log deletion',
  'privileged user log modification', 'log monitoring failure', 'log retention deficiency',
  'audit trail was not enabled', 'audit trail was not maintained',
  'audit trail was not operated throughout the year', 'audit trail feature was disabled',
  'audit trail has been tampered with', 'audit trail could not be verified', 'edit log feature not enabled',
  'audit trail not preserved', 'accounting software without audit trail', 'non-compliance with rule 11(g)',
  'financial statement misstatement', 'material misstatement', 'financial reporting irregularities',
  'accounting irregularities', 'financial statement restatement', 'restated financial results',
  'incorrect accounting treatment', 'accounting errors', 'financial statement manipulation',
  'financial results manipulation', 'earnings manipulation', 'earnings management', 'inflated profits',
  'revenue recognition irregularities', 'fictitious revenue', 'expense understatement',
  'improper expense capitalization', 'asset overstatement', 'fictitious assets',
  'asset valuation irregularities', 'liability understatement', 'unrecorded liabilities',
  'inadequate provisioning', 'provision understatement', 'inaccurate financial disclosures',
  'misleading financial statements', 'consolidation errors', 'subsidiary accounting irregularities',
  'undisclosed related party transactions', 'related party accounting irregularities',
  'fraudulent journal entries', 'unauthorized journal entries', 'reconciliation discrepancies',
  'unreconciled balances', 'accounting estimate manipulation', 'valuation manipulation',
  'financial close control failure', 'period-end reporting errors', 'disclosure control deficiency',
  'ineffective disclosure controls', 'delayed financial reporting', 'delayed audited results',
  'accounting scandal', 'accounting fraud', 'financial reporting fraud', 'material accounting error',
  'prior period adjustment', 'financial results withdrawn', 'financial statements unreliable',
  'non-reliance on financial statements', 'financial statements should no longer be relied upon',
  'big r restatement', 'little r revision', 'sec item 4.02', 'qualified audit opinion',
  'qualified auditor report', 'adverse audit opinion', 'adverse opinion on internal controls',
  'disclaimer of opinion', 'auditor disclaimer', 'modified audit report', 'modified audit opinion',
  'going concern uncertainty', 'material uncertainty related to going concern', 'audit scope limitation',
  'scope limitation', 'insufficient audit evidence', 'material audit adjustments',
  'uncorrected audit misstatements', 'statutory auditor resignation', 'auditor abruptly resigns',
  'auditor management disagreement', 'disagreement with statutory auditor', 'auditor observations',
  'auditor identified deficiencies', 'auditor raises concerns', 'auditor flags irregularities',
  'audit failure', 'audit quality failure', 'audit deficiencies', 'audit inspection findings',
  'auditor independence violation', 'conflict of interest', 'auditor negligence', 'professional misconduct',
  'auditor penalized', 'audit firm sanctioned', 'audit committee concerns',
  'auditor communication to audit committee', 'auditor reports fraud', 'auditor identifies suspected fraud',
  'auditor questions accounting treatment', 'auditor unable to verify', 'auditor expressed reservations',
  'auditor flagged discrepancies', 'auditor raised red flags', 'auditor refused to sign',
  'auditor withdrew audit opinion', 'auditor resigned citing concerns', 'auditor reported material weakness',
  'auditor identified control deficiencies', 'auditor reported inadequate internal controls',
  'auditor could not obtain sufficient audit evidence', 'disagreement between management and auditors',
  'nfra audit inspection', 'nfra disciplinary order', 'nfra penalty', 'nfra auditor misconduct',
  'nfra audit quality deficiency', 'icai disciplinary action', 'icai audit negligence',
  'sebi auditor action', 'statutory audit irregularities', 'audit firm debarment',
  'audit quality review findings', 'pcaob inspection findings', 'pcaob audit deficiencies',
  'pcaob enforcement action', 'sec accounting enforcement', 'sec auditor sanctions',
  'frc audit quality inspection', 'frc enforcement action', 'iaasb auditing standards',
  'audit firm independence violation', 'audit partner misconduct', 'audit firm quality control deficiencies',
  'audit documentation deficiencies', 'corporate accounting fraud', 'financial fraud',
  'employee financial fraud', 'insider fraud', 'management fraud', 'executive financial misconduct',
  'management override', 'override of financial controls', 'unauthorized financial transactions',
  'fraudulent transactions', 'fictitious journal entries', 'manipulated accounting records',
  'misappropriation of funds', 'asset misappropriation', 'embezzlement', 'diversion of company funds',
  'unauthorized payments', 'fraudulent vendor payments', 'fictitious vendors', 'vendor payment fraud',
  'employee collusion', 'management collusion', 'concealment of financial losses', 'fabricated profits',
  'whistleblower alleges accounting fraud', 'corporate governance failure', 'governance lapses',
  'forensic audit', 'forensic investigation', 'accounting fraud investigation',
  'financial misconduct investigation', 'round-tripping transactions', 'fictitious sales',
  'inflated receivables', 'evergreening of loans', 'fund diversion', 'siphoning of funds',
  'falsification of accounts', 'concealment of liabilities', 'unauthorized write-offs',
  'fabricated invoices', 'fraudulent disbursements', 'misuse of customer funds',
  'misappropriation of loan proceeds', 'loan accounting irregularities', 'incorrect loan classification',
  'npa misclassification', 'npa understatement', 'asset quality misreporting',
  'asset classification irregularities', 'ecl calculation errors', 'inadequate ecl provisioning',
  'loan impairment irregularities', 'impairment understatement', 'incorrect interest recognition',
  'inflated interest income', 'unauthorized loan disbursement', 'fraudulent loan disbursement',
  'loan restructuring irregularities', 'unauthorized loan write-offs', 'irregular write-offs',
  'loan management system failure', 'lms accounting errors', 'collection accounting discrepancies',
  'unaccounted collections', 'loan ledger reconciliation failure', 'bank reconciliation discrepancies',
  'securitization accounting irregularities', 'derecognition errors', 'co-lending accounting discrepancies',
  'co-lending reconciliation failure', 'customer account manipulation', 'incorrect customer balances',
  'rbi reporting discrepancies', 'incorrect regulatory returns', 'capital adequacy misreporting',
  'crar calculation errors', 'nbfc fraud', 'lending fraud', 'financial institution accounting fraud',
  'core lending system failure', 'automated loan processing errors', 'incorrect npa disclosure',
  'incorrect provisioning disclosure', 'rbi supervisory findings', 'rbi inspection observations',
  'rbi regulatory action', 'rbi penalty for accounting irregularities', 'rbi action on internal controls',
  'nbfc governance lapses', 'nbfc audit qualification', 'nbfc financial misstatement',
  'nbfc control deficiencies', 'incorrect dpd classification', 'incorrect stage 2 classification',
  'incorrect stage 3 classification', 'ecl model deficiencies', 'loan book discrepancies',
  'loan portfolio misreporting', 'incorrect interest reversal', 'loan origination system control failure',
  'collection reconciliation failure', 'disbursement reconciliation failure',
  'lending platform control deficiencies', 'sarbanes-oxley act', 'sox compliance', 'sox 404', 'sox 302',
  'sox control failure', 'sox deficiency', 'sox material weakness', 'sox significant deficiency',
  'sox remediation', 'sox non-compliance', 'sox audit findings', 'sox itgc deficiencies', 'icfr remediation',
  'ineffective icfr', 'coso framework', 'coso internal control', 'coso control deficiency',
  'management assessment of internal controls', 'disclosure controls and procedures',
  'disclosure controls ineffective', 'internal controls not effective', 'material weakness remediation',
  'control deficiency remediation failure', 'recurring material weakness', 'unremediated material weakness',
  'pcaob as 2201', 'sec internal control disclosure', 'ai governance failure', 'ai control weakness',
  'ai accounting errors', 'ai-generated financial reporting errors', 'automated financial control failure',
  'ai decision-making errors', 'algorithmic decision errors', 'autonomous process control failure',
  'ai agent unauthorized transaction', 'agentic ai control failure', 'ai agent excessive privileges',
  'unauthorized ai system access', 'ai-enabled financial fraud', 'ai-assisted accounting manipulation',
  'ai data integrity failure', 'ai model data manipulation', 'ai audit failure', 'ai assurance deficiency',
  'ai regulatory compliance failure', 'model risk management failure', 'inadequate model validation',
  'automated ecl model error', 'ai credit risk model failure', 'robotic process automation failure',
  'rpa control failure', 'inadequate human oversight of ai', 'human-in-the-loop control failure',
  'third-party ai control failure', 'ai vendor risk', 'agentic ai governance',
  'autonomous financial transactions', 'ai-driven financial misstatement', 'algorithmic control failure',
  'ai model drift', 'ai-generated accounting entries', 'unauthorized autonomous transactions',
  'ai auditability', 'ai decision traceability', 'ai system accountability', 'ai-generated audit evidence',
  'automated control override', 'section 134(5)(e)', 'section 143(3)(i)', 'rule 3(1)', 'rule 11(g)',
  'mca internal controls', 'mca audit trail notification', 'sebi financial reporting',
  'sebi accounting irregularities', 'rbi internal control guidelines', 'nfra audit findings',
  'nfra financial reporting', 'icai guidance on ifc', 'icai auditing standards',
  'ind as accounting irregularities', 'ind as non-compliance', 'caro 2020 adverse remarks',
  'caro reporting deficiencies', 'sebi lodr non-compliance', 'audit committee failures',
  'companies act amendment', 'audit trail amendment', 'ifc reporting requirements',
  'internal control reporting amendment', 'rbi governance circular', 'rbi supervisory action',
  'nfra inspection report', 'nfra enforcement order', 'sebi financial disclosure violations',
  'sebi lodr regulation 30', 'auditor resignation disclosure', 'accounting standards amendment',
  'sec icfr weakness', 'sec sox failure', 'frc audit quality failure', 'frc corporate reporting review',
  'esma financial reporting irregularities', 'eba internal governance failures', 'acra audit deficiencies',
  'mas financial reporting failures', 'asic financial reporting misconduct',
  'apra audit quality deficiencies', 'cpab audit inspection findings',
  'csa financial reporting deficiencies', 'iasb financial reporting', 'ifac audit quality',
  'coso internal control framework', 'iia internal audit findings', 'global accounting scandal',
  'international audit failure', 'cross-border accounting fraud', 'global financial reporting enforcement',
  'auditor independence enforcement', 'internal control regulatory reforms',
  'corporate reporting enforcement', 'audit quality inspection', 'financial reporting investigation',
  'auditor resignation before audit completion', 'delayed audited financial results',
  'delay in annual report', 'auditor management dispute', 'accounting disagreement',
  'unexplained financial discrepancies', 'accounting mismatch', 'accounting practices under scrutiny',
  'whistleblower complaint on financial irregularities', 'forensic audit ordered',
  'forensic investigation initiated', 'company revises financial statements',
  'unexplained accounting adjustments', 'unusual journal entries', 'cfo resigns amid accounting concerns',
  'audit committee investigation', 'audit committee flags irregularities', 'financial results under review',
  'accounting system error', 'financial reporting system disruption', 'controls circumvented',
  'internal checks bypassed', 'regulator identifies governance deficiencies',
];

const BANK_NBFC_KEYWORDS = [
  'nbfc', 'non-banking financial', 'non banking financial',
  'rbi', 'reserve bank of india', 'monetary policy', 'repo rate',
  'state bank of india', ' sbi ', 'hdfc bank', 'hdfc ltd', 'icici bank',
  'axis bank', 'kotak mahindra bank', 'indusind bank', 'yes bank',
  'idfc first bank', 'idbi bank', 'canara bank', 'punjab national bank',
  'union bank of india', 'bank of baroda', 'bank of india', 'uco bank',
  'central bank of india', 'federal bank', 'south indian bank', 'karur vysya',
  'rbl bank', 'au small finance', 'equitas', 'ujjivan',
  'bajaj finance', 'bajaj finserv', 'muthoot finance', 'muthoot capital',
  'shriram finance', 'l&t finance', 'cholamandalam investment',
  'mahindra finance', 'tata capital', 'poonawalla fincorp',
  'aditya birla finance', 'piramal finance', 'manappuram finance',
  'housing finance', 'gold loan', 'microfinance', 'mfi sector',
  'psu bank', 'public sector bank', 'private sector bank', 'nbfc-mfi',
  ...CONTROLS_AUDIT_KEYWORDS,
];

// Broader term set for GLOBAL outlets (Reuters, CNBC, Yahoo Finance, MarketWatch,
// Financial Times) — the India-specific list above will almost never match their
// coverage, since they rarely mention Indian banks/NBFCs by name. These outlets are
// still useful for macro context (global rate moves, regulatory trends, major bank
// earnings) that can indirectly affect Indian NBFC operations, so filtered on broader
// banking/finance-sector terms instead of specific Indian entity names.
const GLOBAL_BANKING_KEYWORDS = [
  'bank', 'banking', 'banks', 'lender', 'lending',
  'central bank', 'federal reserve', 'fed rate', 'interest rate', 'rate hike', 'rate cut',
  'monetary policy', 'financial regulator', 'banking regulator', 'banking crisis',
  'credit rating', 'sovereign debt', 'basel', 'capital requirement',
  'nbfc', 'non-bank lender', 'shadow bank', 'fintech lending',
  'rbi', 'reserve bank of india', 'sebi', 'indian market', 'india rate',
  'emerging market bank', 'global bank', 'bank earnings', 'bank stock',
  ...CONTROLS_AUDIT_KEYWORDS,
];

// Differentiates two tabs pulling from the same TaxGuru feed: Law Updates (circulars,
// notifications, amendments, Finance Bill changes) vs Case Laws (actual tribunal/court
// rulings). TaxGuru mixes both in one feed, so we split by keyword rather than needing two
// separate source URLs.
const TAX_LAW_UPDATE_KEYWORDS = [
  'notification', 'circular', 'cbdt', 'cbic', 'amendment', 'finance bill', 'finance act',
  'gst council', 'gst rate', 'income-tax rules', 'income tax rules', 'itr form',
  'due date extended', 'clarification', 'press release', 'budget 202',
];
const TAX_CASE_LAW_KEYWORDS = [
  'itat', 'tribunal', 'high court', 'supreme court', 'hc ', ' sc ', 'judgment', 'judgement',
  'ruling', 'order', 'aar ', 'aaar', 'bench', 'appeal', 'writ petition', 'quash', 'held that',
  'deletes', 'allows', 'dismisses', 'upholds',
];

// Differentiates Indirect Tax case laws (CESTAT/customs/excise/GST tribunal rulings) from
// TaxGuru's mixed feed, the same way TAX_LAW_UPDATE/CASE_LAW keywords do for Direct Tax.
const TAX_INDIRECT_CASE_LAW_KEYWORDS = [
  'cestat', 'customs', 'excise', 'gst tribunal', 'gstat', 'aar ', 'aaar',
  'anti-profiteering', 'naa ', 'high court', 'supreme court', 'writ petition',
  'input tax credit', 'itc ', 'show cause notice', 'appellate', 'tribunal', 'ruling',
];

module.exports = {
  TAXATION: {
    tabs: [
      // ── Direct Tax (Income Tax) ──
      {
        // Confirmed directly from incometaxindia.gov.in's own official RSS subscription
        // page (/tax-feeds) — a real, dedicated department feed, not a guessed URL.
        key: 'TAXATION_0', label: 'Income Tax Circulars', cat: 'Circulars',
        rss: 'https://www.incometaxindia.gov.in/circular-rss-feed/-/asset_publisher/bxhj/rss',
        rssHeadlessFallback: true,
        src: 'https://www.incometaxindia.gov.in/circulars',
        // Confirmed via debug HTML: this page's actual circular list is a Liferay "client
        // extension" widget that loads its content asynchronously — the standard settle
        // wait wasn't enough, resulting in an empty page shell being captured. Longer wait.
        htmlParse: 'generic', headless: true, extraWaitMs: 15000, pierceShadowDOM: true, fetchDescFromDocument: true
      },
      {
        key: 'TAXATION_1', label: 'Income Tax Notifications', cat: 'Notifications',
        rss: 'https://www.incometaxindia.gov.in/notification-rss-feed/-/asset_publisher/bxhj/rss',
        rssHeadlessFallback: true,
        src: 'https://www.incometaxindia.gov.in/notifications',
        htmlParse: 'generic', headless: true, extraWaitMs: 15000, pierceShadowDOM: true, fetchDescFromDocument: true
      },
      {
        // itatonline.org — a well-known, long-running free resource for Indian Income Tax
        // Appellate Tribunal (ITAT) and higher-court case law. RSS URL follows the standard
        // WordPress /feed/ convention but wasn't individually confirmed — the existing
        // preferHtml-style RSS→HTML fallback in scrapeTab handles a wrong guess gracefully.
        // /archives/ turned out to be a taxonomy/browse page (court names, judge names,
        // section tags), not a judgment listing — confirmed against real captured output,
        // which was scraping "Bombay High Court" and "Abhay Ahuja J" as if they were case
        // titles. /archives/category/all-judgements/ is the real listing with actual
        // judgment content, confirmed via live search results.
        // The generic parser was still grabbing the site's persistent sidebar (court/judge/
        // section taxonomy links: /archives/court/..., /archives/judges/..., /archives/
        // section/...) instead of real judgment entries, confirmed against actual captured
        // output ("Bombay High Court", "Abhay Ahuja J..." as if they were case titles).
        // Switched to the dateless link-list parser with those exact patterns excluded.
        key: 'TAXATION_2', label: 'Direct Tax Case Laws', cat: 'Case Law',
        rss: null,
        src: 'https://itatonline.org/archives/category/all-judgements/',
        htmlParse: 'linklist', headless: true,
        linkMustExclude: ['/archives/court/', '/archives/judges/', '/archives/section/', '/archives/category/', '/archives/tag/'],
        // Confirmed against real captured output: this page also has each judgment's bench
        // members, bare dates, and "Read more"/nav links as their own separately-clickable
        // elements (e.g. "Atul Jasani", "April 24, 2021", "Read more ›" were all leaking
        // through as if they were case titles). Real case titles have a distinctive,
        // recognizable shape instead — "X vs. Y (Court Name)" — so requiring that pattern
        // directly is far more precise than trying to exclude every junk category one by one.
        titleMustMatch: /\bvs?\.?\s.+\([^)]*(court|tribunal|itat|aar|aaar)[^)]*\)/i, fetchDescFromDocument: true
      },
      // ── Indirect Tax (GST, Customs, Central Excise) ──
      {
        // cbic-gst.gov.in is CBIC's actual current GST portal domain (confirmed via live
        // content, distinct from the older cbic.gov.in used here previously) — real recent
        // circulars visible directly on this page as of research time.
        key: 'TAXATION_3', label: 'Indirect Tax Circulars', cat: 'Circulars',
        rss: null,
        src: 'https://cbic-gst.gov.in/circulars-cgst.html',
        htmlParse: 'generic', headless: true, fetchDescFromDocument: true
      },
      {
        // No confirmed direct notifications-only URL — CBIC's portal mixes notification
        // announcements into its homepage ticker. Using the homepage itself; the generic
        // parser's date-required passes should still filter to real dated items.
        key: 'TAXATION_4', label: 'Indirect Tax Notifications', cat: 'Notifications',
        rss: null,
        src: 'https://cbic-gst.gov.in/',
        // The CBIC home page has no dated list, so the generic parser found 0 rows: take the
        // notification / circular / instruction PDF links from its "What's New" blocks instead.
        htmlParse: 'linklist', headless: true, fetchDescFromDocument: true, maxRows: 40,
        linkMustInclude: 'pdf/',
        linkMustExclude: ['Citizens_Charter', 'public-notice-st', 'GST-An-Update', 'ovw-short', 'sectoral-working', 'Guidance-Note', 'letter-trade', 'procedure-locate'],
        titleMustMatch: /notif|circular|clarif|instruction|seeks to|advisory no|amendment|regulariz|guideline|press release|corrigendum|procedure to be/i
      },
      {
        // Same TaxGuru feed as Law Updates/Direct Tax Case Laws, filtered instead to
        // indirect-tax-specific tribunal/court keywords (CESTAT, customs, excise, GST AAR).
        key: 'TAXATION_5', label: 'Indirect Tax Case Laws', cat: 'Case Law',
        rss: 'https://taxguru.in/feed',
        src: 'https://taxguru.in/type/goods-and-service-tax',
        htmlParse: 'generic', keywordFilter: TAX_INDIRECT_CASE_LAW_KEYWORDS, maxAgeDays: 5, fetchDescFromDocument: true
      },
      // ── General ──
      {
        // Confirmed real, established RSS feed (98K+ Facebook followers, long-running site)
        // via independent RSS directory listings — taxguru.in covers day-to-day tax law
        // updates, amendments, and commentary across Income Tax, GST, and Company Law.
        key: 'TAXATION_6', label: 'Law Updates', cat: 'Law Update',
        rss: 'https://taxguru.in/feed',
        src: 'https://taxguru.in/type/income-tax',
        htmlParse: 'generic', fetchDescFromDocument: true
      },
    ]
  },
  NEWSLETTER: {
    tabs: [
      {
        // indianexpress.com/feed/ is EVERY article on the site — politics, sports,
        // entertainment, all mixed in — so on any given run almost nothing matches a
        // banking keyword purely by chance. Switched to their actual Business section feed.
        // Also hit an intermittent 403 on plain fetch (confirmed it works fine most runs —
        // 3 real rows were captured previously) — added headless fallback for resilience,
        // same pattern already proven for Business Standard's similar intermittent block.
        key: 'NEWSLETTER_0', label: 'Indian Express', cat: 'News',
        rss: 'https://indianexpress.com/section/business/feed/',
        rssHeadlessFallback: true,
        // indianexpress.com now returns 403 to GitHub's cloud IPs (the feed still opens fine in a
        // normal browser), so fall back to Google News limited to Indian Express business stories.
        // Two searches: banking/finance stories first (the business section alone is mostly
        // non-banking news, so few items pass the keyword filter), then the whole business section.
        rssAlt: ['https://news.google.com/rss/search?q=site:indianexpress.com+(bank+OR+banks+OR+NBFC+OR+RBI+OR+lender+OR+loan+OR+%22microfinance%22+OR+%22housing+finance%22)+when:5d&hl=en-IN&gl=IN&ceid=IN:en',
                 'https://news.google.com/rss/search?q=site:indianexpress.com/article/business+when:7d&hl=en-IN&gl=IN&ceid=IN:en'],
        stripTitleSuffix: /\s+[-–|]\s+The Indian Express\s*$/i,
        src: 'https://indianexpress.com/section/business/banking-and-finance/',
        htmlParse: 'generic', keywordFilter: BANK_NBFC_KEYWORDS, maxAgeDays: 5, fetchDescFromDocument: true
      },
      {
        key: 'NEWSLETTER_1', label: 'Times Now', cat: 'News',
        rss: null,
        src: 'https://www.timesnownews.com/business-economy',
        htmlParse: 'generic', headless: true, keywordFilter: BANK_NBFC_KEYWORDS, maxAgeDays: 5, fetchDescFromDocument: true
      },
      {
        // The .cfm "RSS" URL previously here wasn't real news content — it was silently
        // returning stock ticker/quote pages (economictimes.../hdfc-bank-ltd/stocks/...)
        // with no dates at all. Switched to a confirmed-working article listing page instead.
        key: 'NEWSLETTER_2', label: 'Economic Times', cat: 'News',
        rss: null,
        src: 'https://economictimes.indiatimes.com/news/economy/articlelist/1286551815.cms',
        htmlParse: 'generic', keywordFilter: BANK_NBFC_KEYWORDS, maxAgeDays: 5, fetchDescFromDocument: true
      },
      {
        // The RSS feed itself has real dates but 403s a plain HTTP fetch — confirmed it
        // opens fine in a real browser, so try it again via headless before falling back to
        // the HTML card parser (which has no dates on this site's listing page at all).
        key: 'NEWSLETTER_3', label: 'Business Standard', cat: 'News',
        rss: 'https://www.business-standard.com/rss/latest.rss',
        rssHeadlessFallback: true,
        src: 'https://www.business-standard.com/finance',
        htmlParse: 'bs_smallcard', headless: true, keywordFilter: BANK_NBFC_KEYWORDS, maxAgeDays: 5, fetchDescFromDocument: true
      },
      // Reuters Business removed — killed its public RSS in 2020, the Google News RSS
      // workaround was unreliable for automated traffic (401), and direct headless scraping
      // of reuters.com hit Akamai bot protection (401) too. Confirmed independently (a plain
      // fetch from an unrelated tool got the same block), so this isn't fixable without paid
      // anti-bot/residential-proxy infrastructure. Re-add if that tradeoff becomes worth it.
      //
      // CNBC Business, MarketWatch Top Stories, and Financial Times removed — all three
      // fetched successfully (no HTTP errors) on every run but consistently returned 0 rows
      // after keyword filtering across many consecutive runs, even after: fixing CNBC's feed
      // ID, switching MarketWatch to a more rate-focused feed, and broadening the global
      // keyword list twice. Unlike Indian Express/Moneycontrol (confirmed working at least
      // some of the time, just intermittently blocked), these three never produced usable
      // content, so removing rather than continuing to guess. Re-add with a fresh look if
      // ever revisited.
      {
        key: 'NEWSLETTER_4', label: 'Yahoo Finance', cat: 'News',
        // news/rssindex was retired by Yahoo (HTTP 404): topstories feed, then Google News for Yahoo Finance
        rss: 'https://finance.yahoo.com/rss/topstories',
        rssAlt: ['https://news.google.com/rss/search?q=site:finance.yahoo.com+(bank+OR+banking+OR+lender)+when:7d&hl=en-US&gl=US&ceid=US:en'],
        stripTitleSuffix: /\s+[-–|]\s+Yahoo Finance\s*$/i,
        src: 'https://finance.yahoo.com/topic/banking/',
        htmlParse: 'generic', keywordFilter: GLOBAL_BANKING_KEYWORDS, maxAgeDays: 5, fetchDescFromDocument: true
      },
      {
        // MCtopnews.xml turned out to be unreliable in practice (debug dump showed it
        // landing on an unrelated article page instead of real feed content). latestnews.xml
        // is confirmed across multiple independent RSS directories as the real, stable feed
        // — but has also hit an intermittent 404. Added headless fallback the same way as
        // Indian Express/Business Standard rather than hunting for yet another URL.
        // The RSS URL now returns HTTP 404 even via the headless-browser retry (not just
        // the plain fetch) — that's a different signal than the earlier intermittent
        // block, since headless replicates a real browser and still failed. Most likely
        // the URL itself has moved or been retired on Moneycontrol's end, not worth
        // continuing to guess at RSS variants. Going straight to headless HTML scraping
        // of the actual banks-news page instead, same proven approach as Business
        // Standard and ETBFSI.
        // Confirmed via debug HTML: the fetch lands on the correct page (canonical URL
        // matches, "bank" mentioned 232 times) but the date-requiring generic parser found
        // 0 rows — same root cause already fixed once for ETBFSI: real articles exist, but
        // this page doesn't have a date in plain text immediately next to each link.
        // Switched to the dateless link-list parser instead.
        key: 'NEWSLETTER_5', label: 'Moneycontrol', cat: 'News',
        rss: null,
        src: 'https://www.moneycontrol.com/news/business/banks/',
        htmlParse: 'linklist', headless: true, keywordFilter: BANK_NBFC_KEYWORDS, maxAgeDays: 5, fetchDescFromDocument: true
      },
      {
        // ETBFSI is Economic Times' dedicated Banking/Financial Services/Insurance vertical
        // — confirmed real domain via ETBFSI's own social profiles. No keyword filter here:
        // everything on this vertical is already BFSI-relevant by definition, so filtering
        // by bank-name keywords would just discard genuinely relevant coverage that happens
        // not to name a specific bank (e.g. sector-wide fintech/regulatory pieces).
        // Confirmed real, relevant articles genuinely exist here (RBI rate pause, Bajaj
        // Housing Finance coverage) — the generic date-requiring parser was rejecting all
        // of them because publish dates aren't in plain text near the article links on this
        // site. Switched to the dateless link-list parser instead; no keyword filter applies
        // here anyway, so losing date precision costs nothing relevance-wise.
        key: 'NEWSLETTER_6', label: 'ETBFSI', cat: 'News',
        rss: null,
        src: 'https://bfsi.economictimes.indiatimes.com/',
        htmlParse: 'linklist', headless: true, linkMustInclude: '/articles/',
        // The listing page has no dates at all, but each article's own page shows a real
        // "Published On ..." date (confirmed) — fetched via standard SEO metadata instead
        // of screen-scraping that exact phrase, since the visible text format may vary.
        fetchDateFromArticle: true, fetchDescFromDocument: true
      },
    ]
  },
  SEBI: {
    tabs: [
      { key: 'SEBI_0', label: 'Circulars',           cat: 'Circulars',          sebiPaginate: 12, preferHtml: true, rss: 'https://www.sebi.gov.in/sebirss.xml', linkFilter: '/legal/circulars/',        src: 'https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=1&ssid=7&smid=0' , fetchDescFromDocument: true },
      { key: 'SEBI_1', label: 'Master Circulars',    cat: 'Master Circular',    sebiPaginate: 6, preferHtml: true, rss: 'https://www.sebi.gov.in/sebirss.xml', linkFilter: '/legal/master-circulars/', src: 'https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=1&ssid=6&smid=0' , fetchDescFromDocument: true },
      { key: 'SEBI_2', label: 'Informal Guidance',   cat: 'Informal Guidance',  rss: null,  src: 'https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=2&ssid=10&smid=0', htmlParse: 'generic' , fetchDescFromDocument: true },
      { key: 'SEBI_3', label: 'Consultation Papers', cat: 'Consultation Paper', sebiPaginate: 12, preferHtml: true, rss: 'https://www.sebi.gov.in/sebirss.xml', linkFilter: '/reports-and-statistics/', src: 'https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=4&ssid=38&smid=35' , fetchDescFromDocument: true },
      { key: 'SEBI_4', label: "FAQ's",               cat: 'FAQ',                rss: null,  src: 'https://www.sebi.gov.in/sebiweb/other/OtherAction.do', htmlParse: 'linklist' , fetchDescFromDocument: true },
      { key: 'SEBI_5', label: 'Insider Trading',     cat: 'Insider Trading',    rss: null,  src: 'https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=2&ssid=11&smid=0', htmlParse: 'generic' , fetchDescFromDocument: true },
      { key: 'SEBI_6', label: 'Orders of AO',        cat: 'Orders',             sebiPaginate: 12, preferHtml: true, rss: 'https://www.sebi.gov.in/sebirss.xml', linkFilter: '/enforcement/orders/', src: 'https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=2&ssid=9&smid=6' , fetchDescFromDocument: true },
    ], fetchDescFromDocument: true
  },
  RBI: {
    tabs: [
      { key: 'RBI_0', label: 'Notifications',       cat: 'Notifications',       preferHtml: true, htmlParse: 'rbi_dated_docs', rss: 'https://www.rbi.org.in/notifications_rss.xml', src: 'https://www.rbi.org.in/Scripts/NotificationUser.aspx' , fetchDescFromDocument: true },
      { key: 'RBI_1', label: 'Master Directions',   cat: 'Master Directions',   rss: null, src: 'https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx', htmlParse: 'rbi_dated_docs' , fetchDescFromDocument: true },
      { key: 'RBI_2', label: 'Master Circulars',    cat: 'Master Circulars',    rss: null, src: 'https://www.rbi.org.in/scripts/BS_ViewMasterCirculardetails.aspx', htmlParse: 'rbi_dated_docs' , fetchDescFromDocument: true },
      { key: 'RBI_3', label: 'Draft Notifications', cat: 'Draft Notifications', rss: null, src: 'https://www.rbi.org.in/Scripts/DraftNotificationsGuildelines.aspx', htmlParse: 'rbi_dated_docs' , fetchDescFromDocument: true },
    ], fetchDescFromDocument: true
  },
  BSE: {
    tabs: [
      { key: 'BSE_0', label: 'Circulars to Listed Co.', cat: 'Circular', rss: null, src: 'https://www.bseindia.com/corporates/CirularToListedComp.html', htmlParse: 'generic', headless: true , fetchDescFromDocument: true },
    ], fetchDescFromDocument: true
  },
  NSE: {
    tabs: [
      { key: 'NSE_0', label: 'Circulars (Equity)', cat: 'Circular', rss: null, src: 'https://www.nseindia.com/companies-listing/circular-for-listed-companies-equity-market', htmlParse: 'nse_next_data' , fetchDescFromDocument: true },
    ], fetchDescFromDocument: true
  },
  IRDAI: {
    tabs: [
      { key: 'IRDAI_0', label: 'Notifications', cat: 'Notifications', rss: null, src: 'https://irdai.gov.in/notifications', htmlParse: 'generic' , fetchDescFromDocument: true },
      { key: 'IRDAI_1', label: 'Circulars',     cat: 'Circulars',     rss: null, src: 'https://irdai.gov.in/circulars', htmlParse: 'generic' , fetchDescFromDocument: true },
      { key: 'IRDAI_2', label: 'Guidelines',    cat: 'Guidelines',    rss: null, src: 'https://irdai.gov.in/guidelines', htmlParse: 'generic' , fetchDescFromDocument: true },
    ], fetchDescFromDocument: true
  },
  IEPFA: {
    tabs: [
      { key: 'IEPFA_0', label: 'Rules',              cat: 'Rules',    rss: null, src: 'https://www.iepf.gov.in/content/iepf/global/master/Home/Notifications/rules.html', htmlParse: 'generic', headless: true , fetchDescFromDocument: true },
      { key: 'IEPFA_1', label: 'Notices & Circulars',cat: 'Circular', rss: null, src: 'https://www.iepf.gov.in/content/iepf/global/master/Home/Notifications/notices-and-circulars.html', htmlParse: 'generic', headless: true , fetchDescFromDocument: true },
      { key: 'IEPFA_2', label: 'Orders 7(3)&7(7)',   cat: 'Orders',   rss: null, src: 'https://www.iepf.gov.in/content/iepf/global/master/Home/Notifications/notices-and-orders-under-rule-7-3----7-7-.html', htmlParse: 'generic', headless: true , fetchDescFromDocument: true },
    ]
  },
  MCA: {
    tabs: [
      { key: 'MCA_0', label: "What's New",           cat: 'Updates', rss: null, src: 'https://www.mca.gov.in/content/mca/global/en/home.html', htmlParse: 'mca_marquee', headless: true, warmupUrl: 'https://www.mca.gov.in/content/mca/global/en/home.html' , fetchDescFromDocument: true },
      { key: 'MCA_1', label: 'ROC Adj. Orders',      cat: 'Orders',  rss: null, src: 'https://www.mca.gov.in/content/mca/global/en/data-and-reports/rd-roc-info/roc-adjudication-orders.html', htmlParse: 'generic', headless: true, clickButtonText: 'Filter', warmupUrl: 'https://www.mca.gov.in/content/mca/global/en/home.html' , fetchDescFromDocument: true },
      { key: 'MCA_2', label: 'ROC Adj. (Off-sys)',   cat: 'Orders',  rss: null, src: 'https://www.mca.gov.in/content/mca/global/en/data-and-reports/rd-roc-info/roc-adjudication-orders/archive.html', htmlParse: 'generic', headless: true, clickButtonText: 'Filter', warmupUrl: 'https://www.mca.gov.in/content/mca/global/en/home.html' , fetchDescFromDocument: true },
      { key: 'MCA_3', label: 'RD Adj. Orders',       cat: 'Orders',  rss: null, src: 'https://www.mca.gov.in/content/mca/global/en/data-and-reports/rd-roc-info/rd-adjudication-orders.html', htmlParse: 'generic', headless: true, clickButtonText: 'Filter', warmupUrl: 'https://www.mca.gov.in/content/mca/global/en/home.html' , fetchDescFromDocument: true },
      { key: 'MCA_4', label: 'RD Adj. (Off-sys)',    cat: 'Orders',  rss: null, src: 'https://www.mca.gov.in/content/mca/global/en/data-and-reports/rd-roc-info/rd-adjudication-orders/archive.html', htmlParse: 'generic', headless: true, clickButtonText: 'Filter', warmupUrl: 'https://www.mca.gov.in/content/mca/global/en/home.html' , fetchDescFromDocument: true },
    ], fetchDescFromDocument: true
  },
  NFRA: {
    tabs: [
      { key: 'NFRA_0', label: 'Circulars',           cat: 'Circulars',          rss: null, src: 'https://nfra.gov.in/document-category/circulars/', htmlParse: 'generic' , fetchDescFromDocument: true },
      { key: 'NFRA_1', label: 'Orders',              cat: 'Orders',             rss: null, src: 'https://nfra.gov.in/document-category/orders/', htmlParse: 'generic' , fetchDescFromDocument: true },
      { key: 'NFRA_2', label: 'Consultation Papers', cat: 'Consultation Paper', rss: null, src: 'https://nfra.gov.in/document-category/consultation-papers/', htmlParse: 'generic' , fetchDescFromDocument: true },
      { key: 'NFRA_3', label: 'Inspection Reports',  cat: 'Inspection Report',  rss: null, src: 'https://nfra.gov.in/document-category/inspection-reports/', htmlParse: 'generic' , fetchDescFromDocument: true },
    ]
  },
  PCAOB: {
    tabs: [
      // pcaobus.org returns HTTP 403 to GitHub's cloud IPs: fall back to Google News limited to pcaobus.org
      { key: 'PCAOB_0', label: 'Updates & News', cat: 'News',        rss: null, src: 'https://pcaobus.org/all-updates-and-news-releases', htmlParse: 'generic', headless: true , fetchDescFromDocument: true,
        rssAlt: ['https://news.google.com/rss/search?q=site:pcaobus.org+when:30d&hl=en-US&gl=US&ceid=US:en'], stripTitleSuffix: /\s+[-–|]\s+(PCAOB|pcaobus\.org)\s*$/i },
      { key: 'PCAOB_1', label: 'Enforcement',    cat: 'Enforcement', rss: null, src: 'https://pcaobus.org/all-enforcement-updates', htmlParse: 'generic', headless: true , fetchDescFromDocument: true,
        rssAlt: ['https://news.google.com/rss/search?q=site:pcaobus.org+(enforcement+OR+sanctions+OR+settled+OR+disciplinary)+when:30d&hl=en-US&gl=US&ceid=US:en'], stripTitleSuffix: /\s+[-–|]\s+(PCAOB|pcaobus\.org)\s*$/i },
      { key: 'PCAOB_2', label: 'Inspection Reports', cat: 'Inspection Report', rss: null, src: 'https://pcaobus.org/docs/default-source/generated-reports/inspecton-reports-xml.xml', htmlParse: 'pcaob_xml' , fetchDescFromDocument: true },
    ]
  }
};
