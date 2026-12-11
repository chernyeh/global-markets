// ═══════════════════════════════════════════════════════════════════════════════
// MACRO MONITOR — stress layers (Market Stress Monitor spec v1.0, 27 Nov 2026,
// built from the Bear-Market Playbook rev 55)
// ═══════════════════════════════════════════════════════════════════════════════
// Six layers ranked by lead time. Each indicator turns its reading into a
// status — bearish, neutral or all-clear — with the spec's rules (§3, §4.1);
// src/macroLayers.js evaluates them and the three portfolio rules built on
// them (CUT_HEDGE, ADD_T1, ADD_REST = board signals 19, 20, 21).
// Thresholds are the spec's and, as it says, judgement and illustrative.
//
// Indicator fields
//   id, layer, name     the spec's id (L1.neo_basket …); display name
//   series              registry id in src/data/macroSeries.js (the reading)
//   transform           "level" (default) | "mom" | "yoy" — monthly % change,
//                       compared on the published one-decimal figure
//   show                how "now" is written: level | fromHigh | vsMa | rel63 | mom | yoy | odds
//   bear, clear         rules: { op, … } or { any: [...] } / { all: [...] }; an op
//                       may read another series with `of` (operators: src/macroLayers.js)
//   bearText, clearText the rule in words, shown on the card
//   feed                "auto" (default) · "signal" (status read from board signals:
//                       bearIf / clearIf = [[signalId, status], …]) · "fed" (meeting
//                       odds from Central Bank Watch) · "rule10" ·
//                       "manual" (no free feed — entered by hand from Phase B;
//                       shown with the spec's baseline, never counted)
//   detail              true = shown under the layer but not counted in its colour
//                       (CPI components: the breadth signal on the board covers them)
//   baseline            { v, date, tag } — the spec's reading on 27 Nov (manual rows)
//
// Layer field detailLabel names the fold its detail rows sit under. The refi-wall
// rows (L1.us_dc … L2.au_pc, added 10 Dec 2026 for the 🧱 Refi wall tab) are
// detail: shown on both tabs, never counted in a layer's colour or in rule 19.
// Two were promoted to counted rows on 11 Dec 2026 at the user's request —
// L2.eu_hy and L2.us_cre_dq: they count in Layer 2's colour and rule 19 and
// raise flip alerts. All refi-wall thresholds are this build's judgement, not
// the spec's — illustrative. To let another count, remove its detail flag.

export const LAYERS = [
  { n: 1, id: "L1", name: "AI credit", lead: "the fuse · weeks to months ahead",
    tip: { t: "Layer 1 · AI credit — the fuse", d: "Neocloud equity and debt, GPU rental prices, lenders' terms, Nvidia's backstops and the AI-infrastructure IPO window.",
      w: "The playbook's credit-accident scenario starts here: stress in AI-debt reaches lenders and hyperscalers before it shows in broad spreads.",
      r: "Only the neocloud basket has a free daily feed; bond, CDS, GPU-rent and deal-term readings are entered by hand (Phase B)." },
    detailLabel: "DATA-CENTRE LANDLORDS (REFI WALL TAB) · DETAIL, NOT COUNTED IN THE COLOUR" },
  { n: 2, id: "L2", name: "Private credit & lenders", lead: "1–3 quarters ahead",
    tip: { t: "Layer 2 · Private credit and lenders", d: "Listed BDCs, the alternative managers that run private-credit funds, and US credit spreads.",
      w: "Redemption queues, marks and spreads show whether AI-credit stress is spreading to the funds and banks that lend to it. Since 11 Dec 2026 the euro high-yield spread and US bank CRE delinquency count here too.",
      r: "Tender requests and non-accruals come from filings (entered by hand, Phase B)." },
    detailLabel: "REFI WALL · CRE AND NON-US CREDIT · DETAIL, NOT COUNTED IN THE COLOUR" },
  { n: 3, id: "L3", name: "Price of money", lead: "6–9 months ahead (Jun–Sep 2027)",
    tip: { t: "Layer 3 · Price of money, 6–9 months out", d: "Fed pricing, Treasury yields, real yields and breakevens, core inflation and wages, the dollar, the yen and JGBs, jobless claims.",
      w: "In this regime the equity low comes when yields peak. An all-clear here (Fed done, dollar rolling over, core at 0.2% twice) is one half of the first add (rule ADD_T1).",
      r: "CPI components sit under the layer as detail and do not change its colour — the services-breadth signal on the board covers them." },
    detailLabel: "CPI COMPONENTS · DETAIL, NOT COUNTED IN THE COLOUR" },
  { n: 4, id: "L4", name: "AI demand", lead: "9–12 months ahead",
    tip: { t: "Layer 4 · AI demand", d: "Hyperscaler capex, memory prices, Korea and Taiwan exports, TSMC sales, semiconductor shares and AI usage.",
      w: "Whether the spending that funds Layer 1 is still growing. A capex cut on the Q4 calls is signal 15 on the board.",
      r: "Most inputs are monthly or quarterly releases entered by hand (Phase B); the SOX vs its 200-day average is daily." } },
  { n: 5, id: "L5", name: "Market internals", lead: "coincident",
    tip: { t: "Layer 5 · Market internals and positioning", d: "Volatility, breadth, Rule 10 and foreign flows and margin in Taiwan and Korea.",
      w: "Tells you whether the market is still being sold or is starting to shrug off bad news — the lower-low-on-less-fear pattern that marked real lows.",
      r: "Taiwan and Korea flows and margin balances are entered by hand until their fetchers arrive (Phase D)." } },
  { n: 6, id: "L6", name: "Event risk", lead: "dated events",
    tip: { t: "Layer 6 · Event risk", d: "Tariffs and the US–China truce, Treasury supply, France, oil — read from the board's own signals.",
      w: "Binary events that can move every other layer at once. The spec tracks them through the news classifier (Phase D); until then the board's signals stand in.",
      r: "Bearish = the board signal went the wrong way (truce lapsed, larger coupons, OAT–Bund above 200bp); all-clear = the right way." } },
];
export const LAYER_MAP = Object.fromEntries(LAYERS.map(l => [l.n, l]));

const T_UNV = "SECONDARY-unverified", T_REL = "SECONDARY-reliable";
const manual = (id, layer, name, bearText, clearText, extra = {}) => ({ id, layer, name, feed: "manual", bearText, clearText, ...extra });
// Refi-wall detail rows: a listed basket (new 52-week low / back above its
// 200-day average) or a credit spread (a jump in 20 sessions or a ceiling /
// lower 4 weeks running).
const basket = (id, layer, name, series, note) => ({ id, layer, name, series, show: "fromHigh", detail: true,
  bear: { op: "new_low", window: 252 }, clear: { op: "above_ma", window: 200 },
  bearText: "new 52-week low", clearText: "back above its 200-day average", note });
const spread = (id, name, series, jump, cap, note) => ({ id, layer: 2, name, series, detail: true,
  bear: { any: [{ op: "chg_gt", window: 20, value: jump }, { op: "gt", value: cap }] }, clear: { op: "falling_for_weeks", value: 4 },
  bearText: `+${jump}bp in 20 sessions, or above ${cap}bp`, clearText: "lower 4 weeks running", note });
const cpi = (id, name, series, b, c, n2 = 2, transform = "mom") => ({ id, layer: 3, name, series, transform, show: transform, detail: true,
  bear: { op: "gte_for_n", value: b, n: 2 }, clear: { op: "lte_for_n", value: c, n: n2 },
  bearText: `≥${b}% m/m two months running`, clearText: `≤${c}% m/m ${n2 === 3 ? "three" : "two"} months running` });

export const LAYER_INDICATORS = [
  // ── Layer 1: AI credit ─────────────────────────────────────────────────────
  { id: "L1.neo_basket", layer: 1, name: "Neocloud basket (EW)", series: "neoBasket", show: "fromHigh",
    bear: { any: [{ op: "new_low", window: 252 }, { op: "chg_pct_lt", window: 10, value: -20 }] },
    clear: { all: [{ op: "higher_low" }, { op: "above_ma", window: 50 }] },
    bearText: "new 52-week low, or −20% in 10 sessions", clearText: "a higher low and back above its 50-day average",
    note: "CRWV NBIS IREN APLD CIFR WULF HUT CORZ, equal weight. Spec baseline 25 Nov: CRWV −69%, NBIS −72%, IREN −82% from 2026 highs (SECONDARY-unverified)." },
  manual("L1.crwv_bond", 1, "CoreWeave 2031 bond yield", "new 1-year high, or +1.0pp in 20 sessions", "1.5pp below its peak and falling 4 weeks",
    { baseline: { v: ">16%", date: "2026-11-01", tag: T_UNV }, src: "LSEG (not callable from the server) or news",
      links: [{ t: "Börse Frankfurt", url: "https://live.deutsche-boerse.com/bond/usu2069eab66-coreweave-inc-9-25-31?mic=XFRA" },
        { t: "TradingView", url: "https://www.tradingview.com/symbols/NASDAQ-CRWV/bonds/" }] }),
  manual("L1.crwv_cds", 1, "CoreWeave 5y CDS", "above 1,500bp, or +200bp in 20 sessions", "300bp below its peak and falling 4 weeks",
    { baseline: { v: "1,155–1,289bp", date: "2026-11-18", tag: T_UNV }, src: "LSEG or news" }),
  manual("L1.orcl_cds", 1, "Oracle 5y CDS", "new 1-year high, or a downgrade to high yield", "falling 4 weeks",
    { baseline: { v: "rated BBB− since Jul 2026", date: null, tag: null }, src: "LSEG or news",
      links: [{ t: "Investing.com CDS", url: "https://www.investing.com/rates-bonds/oracle-corporation-cds-5-year-usd-streaming-chart" },
        { t: "TradingView bonds", url: "https://www.tradingview.com/symbols/NYSE-ORCL/bonds/" }] }),
  manual("L1.hyper_spread", 1, "Hyperscaler 10y spread vs non-AI industrials", "+25bp in 20 sessions", "falling 4 weeks",
    { baseline: { v: "+50bp vs +20bp YTD", date: "2026-11-19", tag: T_REL }, src: "LSEG or news" }),
  manual("L1.gpu_b200", 1, "B200 rent ($/GPU-hr)", "below $8.00, or −25% from the year's high", "within ±5% for 4 weeks",
    { baseline: { v: "$9.07", date: "2026-11-25", tag: T_UNV }, src: "Ornn (Bloomberg), SemiAnalysis index, getdeploying.com" }),
  manual("L1.gpu_b300", 1, "B300 rent ($/GPU-hr)", "below $10.00 — about where new builds stop paying", "within ±5% for 4 weeks",
    { baseline: { v: "$10.87", date: "2026-11-25", tag: T_UNV } }),
  manual("L1.gpu_h200", 1, "H200 rent ($/GPU-hr)", "below $5.00", "within ±5% for 4 weeks",
    { baseline: { v: "$6.53", date: "2026-11-25", tag: T_UNV } }),
  manual("L1.advance_rate", 1, "GPU-loan advance rate", "below 50% of collateral", "back to 65% or more",
    { baseline: { v: "50% (cut from 80%)", date: "2026-11-26", tag: T_UNV }, src: "deal news" }),
  manual("L1.nvda_backstops", 1, "Nvidia neocloud commitments / guarantees", "commitments cut by $2bn+, or a guarantee called", "flat or rising",
    { baseline: { v: "$32bn / $118bn ($105bn for OpenAI Ohio)", date: "2026-10-25", tag: T_REL }, src: "Nvidia filings (next: Q4 10-K, late Feb)" }),
  manual("L1.ipo_window", 1, "AI-infrastructure IPO window", "an IPO pulled, priced below range, or a down round", "an IPO priced at or above range",
    { baseline: { v: "Firmus shelved (Oct); Nscale target $30–35bn vs investor counters $16–19bn", date: "2026-11-01", tag: T_REL } }),
  basket("L1.us_dc", 1, "US data-centre REITs (EW)", "usDc",
    "Equinix and Digital Realty, equal weight: the landlords whose hyperscaler leases back data-centre construction loans and ABS."),
  basket("L1.apac_dc", 1, "Asia-Pac data centres (EW)", "apacDc",
    "Keppel DC REIT and Digital Core REIT (SGX) and NextDC (ASX), equal weight in local currency. Johor and Japan builds are bank-funded (OCBC, UOB, Maybank among the underwriters) and need takeouts on completion."),

  // ── Layer 2: private credit and lenders ────────────────────────────────────
  { id: "L2.bizd", layer: 2, name: "BDC ETF (BIZD) vs S&P", series: "bizdRel", show: "rel63",
    bear: { all: [{ op: "chg_pct_lt", window: 63, value: -10 }, { op: "chg_gt", of: "spx", window: 63, value: 0 }] },
    clear: { op: "above_ma", of: "bizd", window: 200 },
    bearText: "lags the S&P by more than 10% over 3 months while the S&P is up", clearText: "BIZD back above its 200-day average" },
  { id: "L2.alt_mgrs", layer: 2, name: "Alt managers (EW)", series: "altBasket", show: "fromHigh",
    bear: { op: "new_low", window: 252 }, clear: { op: "above_ma", window: 200 },
    bearText: "new 52-week low", clearText: "back above its 200-day average",
    note: "OWL APO ARES BX KKR, equal weight. Spec baseline: OWL ≈−45% over the year to Oct (SECONDARY-reliable)." },
  { id: "L2.hy_oas", layer: 2, name: "US high-yield OAS", series: "hyOas",
    bear: { any: [{ op: "chg_gt", window: 20, value: 100 }, { op: "gt", value: 500 }] }, clear: { op: "falling_for_weeks", value: 4 },
    bearText: "+100bp in 20 sessions, or above 500bp", clearText: "lower 4 weeks running" },
  { id: "L2.ig_oas", layer: 2, name: "US investment-grade OAS", series: "igOas",
    bear: { op: "chg_gt", window: 20, value: 25 }, clear: { op: "falling_for_weeks", value: 4 },
    bearText: "+25bp in 20 sessions", clearText: "lower 4 weeks running" },
  manual("L2.bdc_tenders", 2, "Non-traded BDC tender requests", "higher than last quarter, or redemptions suspended, a cap cut or a NAV markdown", "below 5% of shares",
    { baseline: { v: "OCIC 16.8%, OTIC 39.0%, peers 10–17% (Q3)", date: "2026-10-02", tag: T_REL }, src: "EDGAR SC TO-I / 8-K, shareholder letters — Q4 letters early Jan 2027" }),
  manual("L2.bdc_nonaccrual", 2, "Listed BDC non-accruals (median ARCC, OBDC, BXSL, FSK)", "+0.5pp in a quarter", "flat or lower",
    { src: "10-Q / 10-K — next: Feb–Mar 2027" }),
  manual("L2.cmbs_dq", 2, "US CMBS delinquency (Trepp)", "above the 8.02% September peak, or +25bp in a month", "below 7.0%",
    { baseline: { v: "7.73% Nov, 2nd monthly fall; peak 8.02% Sep", date: null, tag: T_REL }, src: "Trepp monthly delinquency report (≈ first week of the month), via CRE Daily / MBA Newslink" }),
  // Refi wall — US commercial real estate
  // Counted (promoted 11 Dec 2026): no detail flag.
  { id: "L2.us_cre_dq", layer: 2, name: "US bank CRE delinquency", series: "creDq", show: "qoq",
    bear: { any: [{ op: "chg_gt", window: 1, value: 0.2 }, { op: "gt", value: 2.0 }] }, clear: { op: "falling_for_n", n: 2 },
    bearText: "+20bp on the quarter, or above 2.0%", clearText: "lower two quarters running (tightened 11 Dec 2026 — one dip is noise)",
    note: "Commercial real estate loans (ex farmland) 30+ days past due or non-accrual, all US commercial banks (Fed, via FRED DRCRELEXFACBS). Quarterly, ≈8 weeks after quarter end." },
  { id: "L2.us_cre_sloos", layer: 2, name: "Banks tightening CRE standards", series: "creSloos", show: "qoq", detail: true,
    bear: { op: "gt", value: 20 }, clear: { op: "lt", value: 0 },
    bearText: "a net 20%+ of banks tightening", clearText: "net easing (below zero)",
    note: "Fed Senior Loan Officer Survey: net % of banks tightening standards on CRE loans secured by nonfarm nonresidential property (FRED SUBLPDRCSN). Quarterly — Jan, Apr, Jul, Oct surveys." },
  basket("L2.us_office", 2, "US office REITs (EW)", "usOffice", "BXP, Vornado and SL Green, equal weight: office owners with the largest 2026–27 refinancing needs in New York, Boston and San Francisco."),
  basket("L2.us_cre_lend", 2, "US CRE lenders (EW)", "usCreLend", "Blackstone Mortgage Trust, Apollo Commercial RE Finance and Starwood Property Trust, equal weight: transitional CRE loans that need extensions or refinancing."),
  basket("L2.kre", 2, "Regional banks (KRE)", "kre", "SPDR S&P Regional Banking ETF. Banks hold $396bn (21%) of the 2026 CRE maturities (MBA)."),
  // Refi wall — Europe and Asia-Pacific
  // Counted (promoted 11 Dec 2026): detail switched off.
  // Bearish rule widened 11 Dec 2026 to catch a slow grind (+75bp over ≈3 months), not only a 20-session jump.
  { ...spread("L2.eu_hy", "Euro high-yield OAS", "euHyOas", 100, 500, "ICE BofA Euro High Yield Index option-adjusted spread, via FRED (BAMLHE00EHYIOAS). The US high-yield row's rules plus a 3-month leg for a slow grind."), detail: false,
    bear: { any: [{ op: "chg_gt", window: 20, value: 100 }, { op: "chg_gt", window: 63, value: 75 }, { op: "gt", value: 500 }] },
    bearText: "+100bp in 20 sessions, +75bp in 63 sessions (≈3 months), or above 500bp" },
  basket("L2.eu_prop", 2, "European property (EW)", "euProp", "Vonovia, Aroundtown, LEG (Germany), SBB (Sweden), Unibail-Rodamco-Westfield and Landsec, equal weight in local currency: Europe's most refinancing-exposed listed landlords."),
  basket("L2.eu_alts", 2, "European private-markets managers (EW)", "euAlts", "ICG, CVC, EQT and Tikehau, equal weight in local currency: Europe's listed private-credit and buyout managers."),
  spread("L2.asia_ig", "Asia EM corporate OAS", "asiaOas", 30, 200, "ICE BofA Asia Emerging Markets Corporate Plus Index OAS, via FRED (BAMLEMRACRPIASIAOAS) — mostly investment grade, so the thresholds are tighter."),
  spread("L2.em_hy", "EM high-yield corporate OAS", "emHyOas", 100, 600, "ICE BofA High Yield Emerging Markets Corporate Plus Index OAS, via FRED (BAMLEMHBHYCRPIOAS). Global EM, not Asia alone; it includes Chinese and Hong Kong developers' dollar bonds."),
  basket("L2.hk_prop", 2, "Hong Kong property (EW)", "hkProp", "New World Development, Henderson Land, Sun Hung Kai Properties and Hang Lung Properties, equal weight. New World is extending ≈HK$88bn of loans by two years."),
  basket("L2.jreit", 2, "J-REITs (1343.T)", "jreit", "NEXT FUNDS REIT index ETF, Tokyo: Japanese REITs refinance at rising JGB yields."),
  basket("L2.au_pc", 2, "Australian listed private credit (EW)", "auPc", "Metrics Master Income Trust and Qualitas Real Estate Income Fund (ASX), equal weight. They normally trade near NAV, so a slide is a discount opening."),

  // ── Layer 3: price of money, 6–9 months out ────────────────────────────────
  { id: "L3.fed_done", layer: 3, name: "Fed signals it is done", feed: "signal", clearIf: [["s1", "met"]],
    bearText: "—", clearText: "statement or presser says hikes are over (board signal 1, your call)" },
  { id: "L3.fed_next", layer: 3, name: "Next FOMC odds", feed: "fed", show: "odds",
    bear: { op: "fed_p50_gt", value: 25 }, clear: { op: "fed_holdcut_gt", value: 60 },
    bearText: "a hike of 50bp or more priced above 25%", clearText: "hold or cut priced above 60%",
    note: "Central Bank Watch meeting odds (SECONDARY-unverified). Spec baseline 25 Nov: 9 Dec +25bp ≈96%, Jan ≈60%." },
  { id: "L3.us2y", layer: 3, name: "US 2-yr yield", series: "ust2y",
    bear: { op: "chg_gt", window: 20, value: 0.25 }, clear: { op: "below_peak_by", value: 0.35 },
    bearText: "+25bp in 20 sessions", clearText: "35bp below its 1-year peak" },
  { id: "L3.us10y", layer: 3, name: "US 10-yr yield", series: "ust10y",
    bear: { op: "gt", value: 5.36 }, clear: { op: "below_peak_by", value: 0.40 },
    bearText: "above the 5.36% high (7 Oct)", clearText: "40bp below its 1-year peak" },
  { id: "L3.real10", layer: 3, name: "10-yr real yield (TIPS)", series: "real10y",
    bear: { op: "gt", value: 3.15 }, clear: { op: "below_peak_by", value: 0.30 },
    bearText: "above the 3.15% record (Nov 2008)", clearText: "30bp below its 1-year peak" },
  { id: "L3.be10", layer: 3, name: "10-yr breakeven", series: "bei10y",
    bear: { op: "gt", value: 2.5 }, clear: { op: "between", low: 2.0, high: 2.4 },
    bearText: "above 2.50%", clearText: "between 2.0% and 2.4%" },
  { id: "L3.be5y5y", layer: 3, name: "5y5y inflation expectation", series: "infl5y5",
    bear: { op: "gt", value: 2.6 }, clear: { op: "lt", value: 2.4 }, bearText: "above 2.6%", clearText: "below 2.4%" },
  { id: "L3.termprem", layer: 3, name: "10-yr term premium", series: "tp10y",
    bear: { op: "chg_gt", window: 20, value: 0.20 }, clear: { op: "lt", value: 0.80 },
    bearText: "+20bp in 20 sessions", clearText: "below 0.80%" },
  { id: "L3.core_cpi", layer: 3, name: "Core CPI m/m", series: "coreCpi", transform: "mom", show: "mom",
    bear: { op: "gte_for_n", value: 0.3, n: 2 }, clear: { op: "lte_for_n", value: 0.2, n: 2 },
    bearText: "≥0.3% two months running", clearText: "≤0.2% two months running" },
  { id: "L3.core_pce", layer: 3, name: "Core PCE m/m", series: "corePce", transform: "mom", show: "mom",
    bear: { op: "gte_for_n", value: 0.3, n: 2 }, clear: { op: "lte_for_n", value: 0.2, n: 2 },
    bearText: "≥0.3% two months running", clearText: "≤0.2% two months running" },
  { id: "L3.wages", layer: 3, name: "Avg hourly earnings m/m", series: "ahe", transform: "mom", show: "mom",
    bear: { op: "gte_for_n", value: 0.4, n: 2 }, clear: { op: "lte_for_n", value: 0.3, n: 3 },
    bearText: "≥0.4% two months running", clearText: "≤0.3% three months running" },
  { id: "L3.dollar", layer: 3, name: "Broad trade-weighted dollar", series: "usdBroad", show: "fromHigh",
    bear: { op: "new_high", window: 252 }, clear: { op: "below_peak_by_pct", value: 3 },
    bearText: "new 1-year high", clearText: "3% below its 1-year peak — a dollar peak marked Asian lows (1998, 2016, 2022)" },
  { id: "L3.usdjpy", layer: 3, name: "USD/JPY", series: "usdjpy",
    bear: { op: "chg_pct_lt", window: 10, value: -5 }, clear: { op: "range_pct_for_weeks", value: 3, weeks: 4 },
    bearText: "−5% in 10 sessions — a fast yen surge, carry unwinding (Aug 2024)", clearText: "within ±3% for 4 weeks" },
  { id: "L3.jgb10", layer: 3, name: "10-yr JGB yield", series: "jgb10",
    bear: { op: "gt", value: 3.0 }, clear: { op: "below_peak_by", value: 0.25 },
    bearText: "above 3.0%", clearText: "25bp below its 1-year peak" },
  { id: "L3.claims", layer: 3, name: "Jobless claims, 4-wk avg", series: "claims4w",
    bear: { op: "chg_pct_gt", window: 8, value: 15 }, clear: { op: "falling_for_weeks", value: 4 },
    bearText: "+15% in 8 weeks", clearText: "lower 4 weeks running" },
  manual("L3.sofr_sep27", 3, "SOFR futures, Sep 2027", "+15bp in 20 sessions", "below the fed funds midpoint (cuts priced for H2 2027)",
    { baseline: { v: ">80bp of hikes priced by Sep 2027", date: "2026-11-16", tag: T_REL }, src: "CME SR3 via LSEG, or the Atlanta Fed tracker on the Fed card" }),
  // CPI components — detail, not counted (the services-breadth signal covers them)
  cpi("L3.cpi_oer", "OER", "sa_SEHC", 0.3, 0.2, 3),
  cpi("L3.cpi_rent", "Rent of primary residence", "sa_SEHA", 0.3, 0.2, 3),
  cpi("L3.cpi_hospital", "Hospital services", "sa_SEMD01", 0.5, 0.3),
  cpi("L3.cpi_dental", "Dental services", "sa_SEMC02", 0.5, 0.3),
  cpi("L3.cpi_autoins", "Motor vehicle insurance", "sa_SETE", 0.5, 0.2),
  cpi("L3.cpi_repair", "Vehicle maintenance & repair", "sa_SETD", 0.5, 0.3),
  cpi("L3.cpi_water", "Water, sewer & trash", "sa_SEHG", 0.4, 0.3),
  cpi("L3.cpi_elec", "Electricity", "cpiElec", 0.5, 0.2),
  { id: "L3.cpi_gas", layer: 3, name: "Gasoline y/y", series: "cpiGas", transform: "yoy", show: "yoy", detail: true,
    bear: { op: "gt", value: 5 }, clear: { op: "lt", value: 0 }, bearText: "above +5% y/y", clearText: "below 0% y/y — base effects should get there Mar–Jun 2027" },
  { ...cpi("L3.cpi_air", "Airline fares", "cpiAir", 1.0, 0), clear: { op: "lt", value: 0 }, clearText: "falling m/m" },
  { ...cpi("L3.cpi_lodging", "Lodging away from home", "sa_SEHB", 1.0, 0), clear: { op: "lt", value: 0 }, clearText: "falling m/m" },
  { ...cpi("L3.cpi_coregoods", "Core goods", "coreGoods", 0.3, 0.1), note: "Tariff pass-through shows here." },
  cpi("L3.cpi_svc_xen", "Services less energy", "coreServ", 0.35, 0.25),

  // ── Layer 4: AI demand, 9–12 months out ────────────────────────────────────
  { id: "L4.capex27", layer: 4, name: "Hyperscaler 2027 capex", feed: "signal", bearIf: [["s15", "met"]], clearIf: [["s15", "not"]],
    bearText: "cut on the Q4 calls (board signal 15 met)", clearText: "held or raised after the Q4 calls (set signal 15 \"not met\")",
    note: "Spec baseline: 2027 consensus ≈$900–935bn (Koyfin, 31 Oct, SECONDARY-unverified). Koyfin consensus entry arrives in Phase B." },
  { id: "L4.sox", layer: 4, name: "Semiconductors (SOX)", series: "sox", show: "vsMa",
    bear: { op: "below_ma", window: 200 }, clear: { op: "above_ma", window: 200 },
    bearText: "below its 200-day average", clearText: "above its 200-day average" },
  manual("L4.capex_ocf", 4, "Capex / operating cash flow above 100%", "all four hyperscalers", "one or none",
    { baseline: { v: "3 of 4 (Q3)", date: "2026-09-30", tag: null }, src: "10-Q" }),
  manual("L4.dram_contract", 4, "DRAM contract price, q/q", "0% or lower", "1Q27 contracts still rising",
    { baseline: { v: "≈+20% (4Q26e) after +40%, +80%", date: "2026-10-20", tag: T_REL }, src: "TrendForce" }),
  manual("L4.kr_chip_exports", 4, "Korea chip exports (daily average)", "down m/m two releases running", "up m/m",
    { baseline: { v: "+331% y/y (1–10 Nov); total +112%", date: "2026-11-10", tag: T_REL }, src: "Korea Customs, 1st / 11th / 21st" }),
  manual("L4.tw_export_orders", 4, "Taiwan export orders y/y", "below −20%", "at or above the previous month", { src: "MOEA, ≈20th" }),
  manual("L4.tsmc_sales", 4, "TSMC monthly revenue m/m", "−10% or worse, twice", "a new monthly high", { src: "TSMC IR / MOPS, ≈10th" }),
  manual("L4.ai_usage", 4, "Corporate AI token spend growth", "decelerating 2 months", "re-accelerating",
    { baseline: { v: "growth slowed through Oct", date: "2026-11-15", tag: T_UNV }, src: "Ramp AI index or equivalent" }),

  // ── Layer 5: market internals and positioning ──────────────────────────────
  { id: "L5.vix", layer: 5, name: "VIX", series: "vix",
    bear: { op: "gt", value: 30 }, clear: { op: "lower_low_less_fear" },
    bearText: "above 30", clearText: "S&P near a 3-month low with VIX ≤75% of its 3-month spike (lower low on less fear)" },
  { id: "L5.breadth", layer: 5, name: "Equal- vs cap-weight (RSP/SPY)", series: "ewRatio",
    bear: { op: "new_low_in_both" }, clear: { op: "rising_for_weeks", value: 4 },
    bearText: "ratio and S&P both at 3-month lows", clearText: "ratio higher 4 weeks running" },
  { id: "L5.rule10", layer: 5, name: "Rule 10 (good news that fails to lift)", feed: "rule10",
    bearText: "a beat that fails to lift in the last 30 days (board signal 17 met)", clearText: "two misses that did not hurt in 30 days" },
  manual("L5.tw_foreign", 5, "Taiwan foreign net buy/sell (20-day)", "below −NT$300bn", "above zero",
    { baseline: { v: "−NT$994bn in Oct (record)", date: "2026-10-31", tag: T_REL }, src: "TWSE BFI82U (fetcher in Phase D)" }),
  manual("L5.kr_foreign", 5, "Korea foreign net buy/sell, KOSPI (20-day)", "below −₩10tn", "above zero", { src: "KRX data portal" }),
  manual("L5.leverage", 5, "Margin balances (China, Korea)", "rising while the index falls", "falling 4 weeks",
    { baseline: { v: "China requirement to 80% from 30 Nov; Korea forced-sale deferral ends 31 Jan 2027", date: null, tag: null }, src: "SSE/SZSE; KOFIA" }),

  // ── Layer 6: event risk (board signals until the news classifier, Phase D) ──
  { id: "L6.truce", layer: 6, name: "US–China truce", feed: "signal", bearIf: [["s9", "not"]], clearIf: [["s9", "met"]],
    bearText: "lapses or rare-earth controls return (signal 9 not met)", clearText: "extended past 10 Jan (signal 9 met)" },
  { id: "L6.refunding", layer: 6, name: "Treasury supply", feed: "signal", bearIf: [["s6", "not"]], clearIf: [["s6", "met"]],
    bearText: "larger coupons at the refunding (signal 6 not met)", clearText: "coupon sizes held (signal 6 met)" },
  { id: "L6.france", layer: 6, name: "France (OAT–Bund)", feed: "signal", bearIf: [["s8b", "met"]], clearIf: [["s8", "met"]],
    bearText: "above 200bp with no ECB response (signal 8b)", clearText: "below 100bp (signal 8)" },
  { id: "L6.oil", layer: 6, name: "Oil (Brent)", feed: "signal", clearIf: [["s7", "met"]],
    bearText: "—", clearText: "below $90 for 5 sessions, curve easing (signal 7)" },
];

// The portfolio rules (spec §4.3) as board signals.
export const LAYER_RULES = [
  { id: "s19", code: "CUT_HEDGE", short: "cut/hedge", need: 3, window: 30 },
  { id: "s20", code: "ADD_T1", short: "first tranche", need: 2, window: 14,
    l3: ["L3.fed_done", "L3.dollar", "L3.core_cpi", "L3.core_pce"] },
  { id: "s21", code: "ADD_REST", short: "rest", need: 2, window: 14 },
];
export const LAYER_RULE_IDS = LAYER_RULES.map(r => r.id);
