// ═══════════════════════════════════════════════════════════════════════════════
// US-LISTED CLOSED-END FUNDS — the 🌐 Countries tab, US-listed view (CEFs)
// ═══════════════════════════════════════════════════════════════════════════════
// A curated set of liquid US closed-end funds across equity, option income,
// sector, country and credit. A closed-end fund has a fixed pool of shares:
// its price floats against its net asset value (NAV) at a discount or a
// premium, and many borrow (leverage) to raise income.
//
// `nav` = Yahoo's NAV series for the fund (the "X…X" mutual-fund symbol),
// used for the P/NAV column; null where Yahoo carries none (ADX's is XADEX,
// QQQX's XQQQX, GF's XGFNX; CET, TY, SPXX, MXF, TWN, JOF, ARDC, OXLC and ECC
// have none). Tickers and NAV symbols checked against Yahoo on 10 Dec 2026;
// one that stops pricing drops into "not shown" by itself.
//
// Every fund here is US-domiciled: for a Singapore investor, 30% withholding
// on dividends (less on qualifying interest — src/data/domicile.js CEF_WHT)
// and US-situs for estate tax.

// Equity CEF types (bond CEFs use the bond segments in countryEtfs.js).
export const CEF_TYPES = [
  { id: "cefcore", label: "diversified", tip: "Broad equity portfolios — US or global, often internally managed and decades old.",
    how: "Compare the P/NAV with the fund's own history: a wider discount than usual is the cheap entry; a premium means paying more than the assets are worth." },
  { id: "option", label: "option income", tip: "Equity funds that write call options on the portfolio or an index: more income now, upside capped in a strong rally.",
    how: "Lags the index in fast rallies and cushions only a little in sell-offs; the payout includes option premium and often return of capital." },
  { id: "cefsector", label: "sector", tip: "One sector: technology, healthcare, energy, mining." },
  { id: "cefcountry", label: "country & EM", tip: "A single country, a region or emerging markets, run actively.",
    how: "Shown with the market's core ETF when stocks of both kinds are on (‘both’): the gap is the manager plus the move in the discount." },
  { id: "infra", label: "infrastructure", tip: "Utilities, infrastructure and renewables: regulated or contracted cash flows, long-dated and sensitive to interest rates." },
  { id: "reit", label: "REITs & trusts", tip: "Property and business trusts — REIT funds in the US, S-REITs and business trusts on SGX, REITs in Hong Kong.",
    how: "Not funds in the narrow sense: S-REITs and HK REITs own and run their assets. Closed-end all the same — the price trades against book NAV." },
  { id: "pe", label: "private equity", tip: "Listed funds that hold unlisted companies or private-equity fund stakes.",
    how: "NAV is an appraisal that lags the market by a quarter or more; discounts of 20–40% are common and close only with realisations or buybacks." },
  { id: "multi", label: "multi-asset", tip: "Wealth-preservation, macro and multi-asset funds: equities, bonds, gold and hedges in one portfolio." },
  { id: "special", label: "specialist assets", tip: "One unusual asset: physical uranium, ships, pharma royalties, battery storage, digital infrastructure.",
    how: "Few comparables and thin trading: the discount can stay wide for years, and the NAV is often a valuer's estimate." },
];

// t ticker · c market · r region · k type · n name · i manager · x strategy · nav NAV symbol
const Q = (t, c, r, k, n, i, x, nav, extra = {}) => ({ t, c, r, k, n, i, x, nav, s: "cef", dom: "US", er: null, src: null, ...extra });
// Bond CEFs: seg = bond segment, c label, geo market lent to.
const QB = (t, seg, c, geo, r, n, i, x, nav, extra = {}) => Q(t, c, r, seg, n, i, x, nav, { a: "bond", geo, ...extra });

export const US_CEFS = [
  // ── Equity · diversified ──
  Q("BRW", "World", "Global", "multi", "Saba Capital Income & Opportunities Fund", "Saba Capital (Boaz Weinstein)", "Discounted closed-end funds, SPACs, credit; activist", "XBRWX",
    { tag: "Saba · CEF arbitrage", notes: ["Buys other closed-end funds at wide discounts and campaigns to close them (tenders, liquidations)", "Also credit and SPACs; the fund itself has traded at a discount"] }),
  Q("ADX", "United States", "Dev. Americas", "cefcore", "Adams Diversified Equity Fund", "Adams Funds", "Actively managed US large caps", "XADEX",
    { tag: "Adams · US large cap", notes: ["Internally managed"] }),
  Q("GAM", "United States", "Dev. Americas", "cefcore", "General American Investors", "General American Investors", "Actively managed US equities", "XGAMX",
    { tag: "General American · US, value-leaning", notes: ["Internally managed, concentrated"] }),
  Q("CET", "United States", "Dev. Americas", "cefcore", "Central Securities Corporation", "Central Securities", "Concentrated US equities", null,
    { tag: "Central Securities · concentrated", notes: ["Internally managed; long-held, concentrated positions", "No NAV series on Yahoo — check the fund's weekly NAV"] }),
  Q("USA", "United States", "Dev. Americas", "cefcore", "Liberty All-Star Equity Fund", "ALPS (multi-manager)", "US large caps, several managers", "XUSAX",
    { tag: "Liberty All-Star · multi-manager" }),
  Q("TY", "United States", "Dev. Americas", "cefcore", "Tri-Continental Corporation", "Columbia Threadneedle", "US large caps", null,
    { tag: "Tri-Continental · US large cap" }),
  Q("GDV", "United States", "Dev. Americas", "cefcore", "Gabelli Dividend & Income Trust", "Gabelli", "US dividend payers", "XGDVX",
    { tag: "Gabelli · dividend payers" }),
  Q("RVT", "United States", "Dev. Americas", "cefcore", "Royce Small-Cap Trust", "Royce", "US small caps", "XRVTX",
    { tag: "Royce · US small cap" }),
  Q("ASG", "United States", "Dev. Americas", "cefcore", "Liberty All-Star Growth Fund", "ALPS (multi-manager)", "US growth, small to large", "XASGX",
    { tag: "Liberty All-Star · growth" }),
  // ── Equity · option income ──
  Q("ETY", "United States", "Dev. Americas", "option", "Eaton Vance Tax-Managed Diversified Equity Income Fund", "Eaton Vance (Morgan Stanley)", "US large caps + index call writing", "XETYX",
    { tag: "Eaton Vance · index calls" }),
  Q("ETV", "United States", "Dev. Americas", "option", "Eaton Vance Tax-Managed Buy-Write Opportunities Fund", "Eaton Vance (Morgan Stanley)", "S&P 500 and Nasdaq-100 calls on a US portfolio", "XETVX",
    { tag: "Eaton Vance · buy-write" }),
  Q("EOS", "United States", "Dev. Americas", "option", "Eaton Vance Enhanced Equity Income Fund II", "Eaton Vance (Morgan Stanley)", "US large-cap growth + calls", "XEOSX",
    { tag: "Eaton Vance · growth + calls" }),
  Q("EXG", "World", "Global", "option", "Eaton Vance Tax-Managed Global Diversified Equity Income Fund", "Eaton Vance (Morgan Stanley)", "Global equities + index calls", "XEXGX",
    { tag: "Eaton Vance · global + calls" }),
  Q("QQQX", "United States", "Dev. Americas", "option", "Nuveen Nasdaq 100 Dynamic Overwrite Fund", "Nuveen", "Nasdaq-100 stocks, calls on part of the portfolio", "XQQQX",
    { tag: "Nuveen · Nasdaq-100 overwrite" }),
  Q("SPXX", "United States", "Dev. Americas", "option", "Nuveen S&P 500 Dynamic Overwrite Fund", "Nuveen", "S&P 500 stocks, calls on part of the portfolio", null,
    { tag: "Nuveen · S&P 500 overwrite" }),
  Q("BDJ", "United States", "Dev. Americas", "option", "BlackRock Enhanced Equity Dividend Trust", "BlackRock", "US dividend payers + calls", "XBDJX",
    { tag: "BlackRock · dividend + calls" }),
  Q("CII", "United States", "Dev. Americas", "option", "BlackRock Enhanced Large Cap Core Fund", "BlackRock", "US large caps + calls", "XCIIX",
    { tag: "BlackRock · large cap + calls" }),
  // ── Equity · sector ──
  Q("BST", "United States", "Dev. Americas", "cefsector", "BlackRock Science and Technology Trust", "BlackRock", "Global technology + calls", "XBSTX",
    { tag: "BlackRock · technology + calls" }),
  Q("STK", "United States", "Dev. Americas", "cefsector", "Columbia Seligman Premium Technology Growth Fund", "Columbia Threadneedle", "US technology + calls", "XSTKX",
    { tag: "Seligman · technology + calls" }),
  Q("HQH", "United States", "Dev. Americas", "cefsector", "Aberdeen Healthcare Investors", "Aberdeen (formerly abrdn / Tekla)", "Healthcare and biotech, incl. private companies", "XHQHX",
    { tag: "Aberdeen · healthcare & biotech" }),
  Q("THQ", "United States", "Dev. Americas", "cefsector", "Aberdeen Healthcare Opportunities Fund", "Aberdeen (formerly abrdn / Tekla)", "Healthcare equities and some debt", "XTHQX",
    { tag: "Aberdeen · healthcare income" }),
  Q("PEO", "United States", "Dev. Americas", "cefsector", "Adams Natural Resources Fund", "Adams Funds", "Energy and materials", "XPEOX",
    { tag: "Adams · energy & materials" }),
  Q("KYN", "United States", "Dev. Americas", "cefsector", "Kayne Anderson Energy Infrastructure Fund", "Kayne Anderson", "Midstream energy (pipelines), leveraged", "XKYNX",
    { tag: "Kayne Anderson · midstream energy" }),
  // ── Equity · infrastructure and real estate ──
  Q("UTF", "World", "Global", "infra", "Cohen & Steers Infrastructure Fund", "Cohen & Steers", "Global listed infrastructure + preferreds", "XUTFX",
    { tag: "Cohen & Steers · infrastructure" }),
  Q("UTG", "United States", "Dev. Americas", "infra", "Reaves Utility Income Fund", "Reaves", "US utilities and telecoms", "XUTGX",
    { tag: "Reaves · utilities" }),
  Q("BUI", "World", "Global", "infra", "BlackRock Utilities, Infrastructure & Power Opportunities Trust", "BlackRock", "Utilities and power + calls", "XBUIX",
    { tag: "BlackRock · utilities & power" }),
  Q("RQI", "United States", "Dev. Americas", "reit", "Cohen & Steers Quality Income Realty Fund", "Cohen & Steers", "US REITs + preferreds, leveraged", "XRQIX",
    { tag: "Cohen & Steers · US REITs" }),
  Q("RNP", "United States", "Dev. Americas", "reit", "Cohen & Steers REIT and Preferred and Income Fund", "Cohen & Steers", "US REITs and preferreds", "XRNPX",
    { tag: "Cohen & Steers · REITs & preferreds" }),
  // ── Equity · country and EM ──
  Q("MXF", "Mexico", "EM Americas", "cefcountry", "The Mexico Fund", "Impulsora del Fondo México", "Mexican equities", null,
    { tag: "Mexico Fund" }),
  Q("IFN", "India", "EM Asia-Pac", "cefcountry", "Aberdeen India Fund", "Aberdeen (formerly abrdn)", "Indian equities", "XIFNX",
    { tag: "Aberdeen India Fund" }),
  Q("TWN", "Taiwan", "EM Asia-Pac", "cefcountry", "The Taiwan Fund", "The Taiwan Fund, Inc.", "Taiwanese equities", null,
    { tag: "Taiwan Fund" }),
  Q("JOF", "Japan", "Dev. Asia-Pac", "cefcountry", "Japan Smaller Capitalization Fund", "Nomura", "Japanese small caps", null,
    { tag: "Nomura · Japan small cap" }),
  Q("GF", "Germany", "Dev. Europe", "cefcountry", "The New Germany Fund", "DWS", "German small and mid caps", "XGFNX",
    { tag: "DWS · German mid & small" }),
  Q("EMF", "Emerging markets", "Global EM", "cefcountry", "Templeton Emerging Markets Fund", "Franklin Templeton", "Emerging-market equities", "XEMFX",
    { tag: "Templeton · EM equity" }),

  // ── Credit ──
  QB("PDI", "multisector", "Multi-sector credit", "World", "Global", "PIMCO Dynamic Income Fund", "PIMCO", "Mortgages, high yield, EM, leveraged", "XPDIX",
    { tag: "PIMCO · flagship income fund", notes: ["Non-agency mortgages, high yield and EM debt, with leverage"] }),
  QB("PDO", "multisector", "Multi-sector credit", "World", "Global", "PIMCO Dynamic Income Opportunities Fund", "PIMCO", "Mortgages, high yield, EM, leveraged", "XPDOX",
    { tag: "PIMCO · income opportunities" }),
  QB("PTY", "multisector", "Multi-sector credit", "World", "Global", "PIMCO Corporate & Income Opportunity Fund", "PIMCO", "Corporate and mortgage credit, leveraged", "XPTYX",
    { tag: "PIMCO · corporate & income" }),
  QB("DSL", "multisector", "Multi-sector credit", "World", "Global", "DoubleLine Income Solutions Fund", "DoubleLine", "EM and US credit, leveraged", "XDSLX",
    { tag: "DoubleLine · EM-heavy" }),
  QB("BIT", "multisector", "Multi-sector credit", "United States", "Dev. Americas", "BlackRock Multi-Sector Income Trust", "BlackRock", "US credit across sectors", "XBITX",
    { tag: "BlackRock · multi-sector" }),
  QB("GOF", "multisector", "Multi-sector credit", "United States", "Dev. Americas", "Guggenheim Strategic Opportunities Fund", "Guggenheim", "Credit + covered calls", "XGOFX",
    { tag: "Guggenheim · strategic" }),
  QB("HYT", "hy", "US high yield", "United States", "Dev. Americas", "BlackRock Corporate High Yield Fund", "BlackRock", "US high-yield bonds, leveraged", "XHYTX",
    { tag: "BlackRock · high yield" }),
  QB("ARDC", "hy", "US high yield", "United States", "Dev. Americas", "Ares Dynamic Credit Allocation Fund", "Ares", "Loans, high yield and CLO debt", null,
    { tag: "Ares · credit allocation" }),
  QB("JQC", "float", "US leveraged loans", "United States", "Dev. Americas", "Nuveen Credit Strategies Income Fund", "Nuveen", "Senior loans and high yield", "XJQCX",
    { tag: "Nuveen · credit strategies" }),
  QB("JFR", "float", "US leveraged loans", "United States", "Dev. Americas", "Nuveen Floating Rate Income Fund", "Nuveen", "Senior secured loans, leveraged", "XJFRX",
    { tag: "Nuveen · floating rate" }),
  QB("VVR", "float", "US leveraged loans", "United States", "Dev. Americas", "Invesco Senior Income Trust", "Invesco", "Senior secured loans, leveraged", "XVVRX",
    { tag: "Invesco · senior loans" }),
  QB("EFR", "float", "US leveraged loans", "United States", "Dev. Americas", "Eaton Vance Senior Floating-Rate Trust", "Eaton Vance (Morgan Stanley)", "Senior secured loans, leveraged", "XEFRX",
    { tag: "Eaton Vance · senior loans" }),
  QB("FRA", "float", "US leveraged loans", "United States", "Dev. Americas", "BlackRock Floating Rate Income Strategies Fund", "BlackRock", "Senior secured loans", "XFRAX",
    { tag: "BlackRock · floating rate" }),
  QB("OXLC", "clo", "US CLO equity", "United States", "Dev. Americas", "Oxford Lane Capital", "CLO equity and junior tranches", null,
    { tag: "Oxford Lane · CLO equity", notes: ["The first-loss slice of loan securitisations: equity-like risk", "NAV published monthly, not on Yahoo"] }),
  QB("ECC", "clo", "US CLO equity", "United States", "Dev. Americas", "Eagle Point Credit Company", "CLO equity and junior tranches", null,
    { tag: "Eagle Point · CLO equity", notes: ["The first-loss slice of loan securitisations: equity-like risk", "NAV published monthly, not on Yahoo"] }),
  QB("JPC", "hybrid", "US preferreds", "United States", "Dev. Americas", "Nuveen Preferred & Income Opportunities Fund", "Nuveen", "Preferreds and contingent capital, leveraged", "XJPCX",
    { tag: "Nuveen · preferreds" }),
  QB("FFC", "hybrid", "US preferreds", "United States", "Dev. Americas", "Flaherty & Crumrine Preferred and Income Securities Fund", "Flaherty & Crumrine", "Bank and insurer preferreds, leveraged", "XFFCX",
    { tag: "Flaherty & Crumrine · preferreds" }),
  QB("FPF", "hybrid", "US preferreds", "United States", "Dev. Americas", "First Trust Intermediate Duration Preferred & Income Fund", "First Trust / Stonebridge", "Preferreds, intermediate duration", "XFPFX",
    { tag: "First Trust · preferreds" }),
  QB("AVK", "hybrid", "US convertibles", "United States", "Dev. Americas", "Advent Convertible and Income Fund", "Advent", "Convertibles and high yield", "XAVKX",
    { tag: "Advent · convertibles" }),
  QB("NCV", "hybrid", "US convertibles", "United States", "Dev. Americas", "Virtus Convertible & Income Fund", "Virtus", "Convertibles and high yield", "XNCVX",
    { tag: "Virtus · convertibles" }),
  QB("NEA", "muni", "US munis", "United States", "Dev. Americas", "Nuveen AMT-Free Quality Municipal Income Fund", "Nuveen", "Investment-grade munis, leveraged", "XNEAX",
    { tag: "Nuveen · quality munis" }),
  QB("NAD", "muni", "US munis", "United States", "Dev. Americas", "Nuveen Quality Municipal Income Fund", "Nuveen", "Investment-grade munis, leveraged", "XNADX",
    { tag: "Nuveen · quality munis" }),
  QB("NVG", "muni", "US munis", "United States", "Dev. Americas", "Nuveen AMT-Free Municipal Credit Income Fund", "Nuveen", "Munis incl. lower-rated, leveraged", "XNVGX",
    { tag: "Nuveen · muni credit" }),
  QB("EMD", "em", "EM debt", "Emerging markets", "Global EM", "Western Asset Emerging Markets Debt Fund", "Franklin Templeton (Western Asset)", "EM sovereign and corporate debt", "XEMDX",
    { tag: "Western Asset · EM debt" }),
  QB("TEI", "em", "EM debt", "Emerging markets", "Global EM", "Templeton Emerging Markets Income Fund", "Franklin Templeton", "EM sovereign debt, some local currency", "XTEIX",
    { tag: "Templeton · EM income" }),
];
