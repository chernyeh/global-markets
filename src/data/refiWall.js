// ═══════════════════════════════════════════════════════════════════════════════
// REFI WALL — the static map (the 🧱 Refi wall tab)
// ═══════════════════════════════════════════════════════════════════════════════
// What is due, where, and how stressed — one cell per asset class × region.
// The schedule moves slowly (rating agencies, the MBA, the IMF and the OECD
// revise it once or twice a year), so it is kept here by hand and re-read on the
// report calendar below; the live readings that say whether the wall is being
// refinanced are stress-layer indicators (src/data/macroLayers.js, Layer 1–2
// detail rows), listed per cell in `gauges`.
//
// Cell fields
//   size     the size of the wall, headline
//   ctx      "compared to what": share of the stock, change on the year before
//   points   supporting facts, one line each (shown on hover)
//   refs     [{ t, url, tier, date }] — tier: PRIMARY / SECONDARY-reliable /
//            SECONDARY-unverified (the app's scheme); date = publication date
//   next     { date, approx, what } — when this cell should next be re-read
//   gauges   stress-layer indicator ids (live, or hand-entered "manual" rows)
//   none     why a cell has no listed gauge
//
// Reviewed 10 Dec 2026. Figures from different studies use different scopes and
// dates; where sources conflict the cell says so rather than picking one.

export const WALL_REVIEWED = "2026-12-10";

const P = "PRIMARY", R = "SECONDARY-reliable", U = "SECONDARY-unverified";

export const REGIONS = [
  { id: "us", label: "US" },
  { id: "eu", label: "Europe" },
  { id: "apac", label: "Asia-Pacific" },
];

export const ASSETS = [
  { id: "cre", label: "Commercial real estate", short: "CRE",
    tip: { t: "Commercial real estate", d: "Mortgages on offices, apartments, retail, industrial and hotels, held by banks, CMBS, life insurers and debt funds.",
      w: "Loans written at 2016–21 rates reset to today's on refinancing; where values have fallen, the borrower must add equity or the lender must extend.",
      r: "Size = loans maturing. The live rows say whether that is getting done: delinquencies, lending standards and the prices of the landlords and lenders." } },
  { id: "corp", label: "Corporate & leveraged credit", short: "Corporate",
    tip: { t: "Rated corporate bonds and loans", d: "Investment-grade and speculative-grade bonds, leveraged loans and revolvers rated by S&P.",
      w: "The speculative-grade wall keeps being pushed out by amend-and-extend deals: stress shows up as wider spreads and distressed exchanges, not maturity defaults.",
      r: "Regional splits are S&P's 2025–29 window; spreads are ICE BofA indices via FRED." } },
  { id: "pc", label: "Private credit", short: "Private credit",
    tip: { t: "Private credit", d: "Direct lending by BDCs, private funds and insurers' credit arms, mostly floating-rate loans to private-equity-owned companies.",
      w: "No public maturity schedule: stress shows as payment-in-kind (PIK) interest, non-accruals, redemption queues and the share prices of the managers.",
      r: "AUM shares are Preqin's (2024). Non-accruals and tender requests come from filings — entered by hand on the Macro tab." } },
  { id: "ai", label: "AI & data centres", short: "AI / DC",
    tip: { t: "AI and data-centre debt", d: "Hyperscaler bonds, off-balance-sheet lease vehicles, construction loans for leased campuses, GPU-backed loans and data-centre ABS.",
      w: "Not a classic 2026–27 maturity wall: hyperscaler bonds run to 2049–2065. The refinancing risk is construction loans that need a takeout on completion, GPU-backed loans whose collateral loses value faster than the loan amortises, and neocloud high yield.",
      r: "So track GPU rents, advance rates and takeout deals (Layer 1 on the Macro tab) more than maturity dates." } },
];

export const WALL = {
  // ── Commercial real estate ────────────────────────────────────────────────
  "cre:us": {
    size: "$875bn due 2026 · $652bn 2027",
    ctx: "17% of $5.0tn commercial and multifamily mortgages; down 9% from $957bn due in 2025",
    stress: "CMBS delinquency 7.73% (Nov), off its 8.02% Sep peak — but 2027 loans refinance ≈180bp above their coupons",
    points: [
      "Banks hold $396bn of the 2026 maturities (21% of their CRE book); CMBS, CLO and ABS $200bn (25%); life insurers $76bn (10%); agencies $39bn (4%)",
      "By property: 17% of office and 13% of multifamily balances mature in 2026",
      "Balances are unpaid principal at 31 Dec 2025 — amortisation makes the amounts due somewhat smaller",
      "Trepp CMBS delinquency 7.73% in Nov 2026, the second monthly fall, as office cures outweighed new delinquencies",
    ],
    refs: [
      { t: "MBA, 2025 CRE Survey of Loan Maturity Volumes", url: "https://www.mba.org/news-and-research/newsroom/news/2026/02/09/17-percent-of-commercial-and-multifamily-mortgage-balances-to-mature-in-2026", tier: P, date: "2026-02-09" },
      { t: "Trepp via CRE Daily, Nov 2026 delinquency", url: "https://www.credaily.com/briefs/cmbs-delinquency-rate-falls-14-bps-to-7-73-in-november/", tier: R, date: "2026-12-03" },
    ],
    next: { date: "2027-02-09", approx: true, what: "MBA loan maturity survey (Feb)" },
    gauges: ["L2.us_cre_dq", "L2.us_cre_sloos", "L2.cmbs_dq", "L2.us_office", "L2.us_cre_lend", "L2.kre"],
  },
  "cre:eu": {
    size: "≈€185bn due 2026",
    ctx: "Funding gap ≈€75–90bn over about three years (Colliers, Empira — methods differ)",
    stress: "Germany: 2026 loans carry a 1.08% average coupon — ≈+3pp on refinancing",
    points: [
      "Germany: more than €40bn matures in 2026 at an average 1.08% (REFIRE); KPMG puts the German debt gap at €77bn by 2028",
      "Share of CRE debt maturing 2025–27: UK 79%, Germany 45%, France 43% (Bayes)",
      "The UK is less exposed in money terms: alternative lenders hold ≈40% of UK CRE lending against ≈10% in continental Europe",
      "Banks are amending and extending rather than forcing sales — the equity shortfall is deferred, not closed",
    ],
    refs: [
      { t: "REFIRE: the market has reset, balance sheets have not", url: "https://www.refire-online.com/investment/the-market-has-reset-many-balance-sheets-have-not/", tier: R, date: "2026" },
      { t: "Bayes Business School, European CRE lending", url: "https://www.bayes.citystgeorges.ac.uk/news-and-events/news/2025/july/european-commercial-real-estate-markets-diverge-in-stuttering-recovery", tier: P, date: "2025-07" },
      { t: "Property Forum: financing gap close to €90bn (Empira)", url: "https://www.property-forum.eu/news/loan-financing-gap-in-european-real-estate-close-to-eur90-billion/19721", tier: R, date: "2025" },
      { t: "Colliers: maturity wall and geopolitical tensions", url: "https://www.colliers.com/en-pt/countries/portugal/success-cases/debt-advisory-maturity-wall-refinancing-risk-upon-geopolitical-tensions", tier: R, date: "2026" },
    ],
    next: { date: "2027-06-30", approx: true, what: "Bayes European CRE lending report (mid-year)" },
    gauges: ["L2.eu_prop"],
  },
  "cre:apac": {
    size: "No consolidated 2026 figure",
    ctx: "Hong Kong is the pressure point; Australia's offices had the largest gap in CBRE's earlier (2024–26) work",
    stress: "HK listed property: 30% of debt due within a year, 73% within three",
    points: [
      "Hong Kong REITs, REOCs and developers: 30% of debt due within 12 months, 73% within three years, up from 53% in FY2023 (Savills)",
      "New World Development is seeking a two-year extension on ≈HK$88bn of loans; Hang Lung has cash and undrawn lines to cover its needs",
      "Australia: the A$200bn private-credit market is in its first real workout cycle",
      "Mainland China: construction finance is available, other lending to developers largely restricted",
    ],
    refs: [
      { t: "Savills, APAC capital markets, Sep 2026", url: "https://www.savills.com.sg/research_articles/166122/238795-0/apac-capital-markets--market-pulse-and-lookahead---september-2026", tier: R, date: "2026-09" },
      { t: "ION Analytics: Hong Kong stressed property", url: "https://ionanalytics.com/insights/debtwire/hong-kong-stressed-distressed-property-report-weaker-property-developers-forced-asset-sellers-amid-refinancing-woes-insights/", tier: R, date: "2026" },
      { t: "Lexology, APAC real estate Q3 2026", url: "https://www.lexology.com/library/detail.aspx?g=db31a8a8-2f74-487b-bcbf-bbfc26ed4e17", tier: R, date: "2026-10" },
      { t: "CBRE, the debt funding gap for APAC real estate (older)", url: "https://www.cbrevietnam.com/vi-vn/insights/reports/the-debt-funding-gap-for-asia-pacific-real-estate", tier: R, date: "2024" },
    ],
    next: { date: "2027-03-15", approx: true, what: "ADB Asia Bond Monitor (Mar)" },
    gauges: ["L2.hk_prop", "L2.jreit"],
  },

  // ── Corporate and leveraged credit ────────────────────────────────────────
  "corp:us": {
    size: "≈$5.9tn rated debt due 2025–29",
    ctx: "48% of ≈$12.4tn global rated maturities; ≈$9.0tn of the total is investment grade",
    stress: "Spec-grade peak pushed to 2031 (≈$902bn global)",
    points: [
      "2027 spec-grade non-financial maturities fell 18% between 1 Jul and 1 Oct 2026; 'B-' and below fell 23% — issuers are extending",
      "Estimates of US spec-grade needs conflict: ≈$397bn in 2026 and $416bn in 2027 (one secondary source) vs $227bn due Jul 2026–Jul 2027 (S&P default study) — different scopes",
      "About half of US spec-grade debt is floating-rate leveraged loans",
    ],
    refs: [
      { t: "S&P Global Ratings, global refinancing (via Maalot)", url: "https://www.maalot.co.il/Publications/FTS20250903140705.pdf", tier: P, date: "2025-09-03" },
      { t: "ANI on S&P: lower-rated repayments to hit $222bn in 2028", url: "https://aninews.in/news/business/corporate-debt-repayments-for-lower-rated-firms-to-hit-usd-222-billion-in-2028-sampp-global20261029123425/", tier: R, date: "2026-10-29" },
      { t: "Axis Intelligence, maturity wall statistics", url: "https://axis-intelligence.com/corporate-debt-maturity-wall-statistics/", tier: U, date: "2026" },
    ],
    next: { date: "2027-01-20", approx: true, what: "S&P corporate maturities, quarterly update" },
    gauges: ["L2.hy_oas", "L2.ig_oas"],
  },
  "corp:eu": {
    size: "≈$4.5tn rated debt due 2025–29",
    ctx: "36% of global rated maturities",
    stress: "Spec-grade default rate 2.6% (Jun 2026), seen at 3–3.75% by mid-2027",
    points: [
      "S&P's forecasts differ by date: 3% by June 2027, 3.75% by March 2027",
      "Fitch expects 4.0–4.5% defaults on European leveraged loans",
    ],
    refs: [
      { t: "ANI on S&P maturities and defaults", url: "https://aninews.in/news/business/corporate-debt-repayments-for-lower-rated-firms-to-hit-usd-222-billion-in-2028-sampp-global20261029123425/", tier: R, date: "2026-10-29" },
      { t: "Gordon Kerr, European credit: private credit defaults", url: "https://europeancredit.substack.com/p/private-credit-defaults", tier: U, date: "2026" },
    ],
    next: { date: "2027-01-20", approx: true, what: "S&P corporate maturities, quarterly update" },
    gauges: ["L2.eu_hy"],
  },
  "corp:apac": {
    size: "≈$1.9tn rated debt due 2025–29 (all regions ex US and Europe)",
    ctx: "15% of global rated maturities; Asia's dollar corporates are mostly investment grade",
    stress: "Read the spreads: Asia EM corporates (mostly IG) and EM high yield",
    points: [
      "S&P's 'rest of world' covers Asia-Pacific, Latin America, the Middle East and Africa — no Asia-only figure was found",
      "EM high yield includes Chinese and Hong Kong developers' dollar bonds; Hong Kong developer bond maturities were put at US$7.1bn in 2026 vs US$4.2bn in 2025 (Reuters, LSEG data, Aug 2025)",
    ],
    refs: [
      { t: "S&P Global Ratings, global refinancing (via Maalot)", url: "https://www.maalot.co.il/Publications/FTS20250903140705.pdf", tier: P, date: "2025-09-03" },
      { t: "Malay Mail / Reuters: Hong Kong CRE crisis", url: "https://www.malaymail.com/news/money/2025/08/18/fire-sales-and-defaults-deepen-hong-kong-commercial-real-estate-crisis/188047", tier: R, date: "2025-08-18" },
    ],
    next: { date: "2027-03-15", approx: true, what: "ADB Asia Bond Monitor (Mar)" },
    gauges: ["L2.asia_ig", "L2.em_hy"],
  },

  // ── Private credit ────────────────────────────────────────────────────────
  "pc:us": {
    size: "≈63% of ≈$1.7tn global private credit",
    ctx: "BDCs: 11% of collateral matures by end-2027 and 18% in 2028 — against 21% over three years for leveraged loans",
    stress: "Non-accruals 3.3% of BDC debt (Q1 2026) vs 2–2.4% through 2025",
    points: [
      "PitchBook: a record ≈$117bn of private loans due within 2.5 years (Jun 2026)",
      "Non-cash (PIK) interest was 8% of BDC interest in 2025 (Fitch); Lincoln International rated 58% of 2025 PIK as poor quality",
      "Octus: over $3bn of non-accrual loans mature through 2027; software is the sector where the wall lands in 2027–28",
      "IMF (Oct 2026 GFSR): AI-disruption worries over software loans were linked to elevated redemptions from semi-liquid private-credit funds in H1 2026",
      "The 3.3% non-accrual figure is from a single unverified source — check it against the BDCs' own 10-Qs",
    ],
    refs: [
      { t: "Crisil: scaling the repayment wall in private credit (Citi, Fitch)", url: "https://integraliq.crisil.com/en/homepage/what-we-think/all-our-thinking/blog/2026/05/scaling-the-repayment-wall-in-private-credit.html", tier: R, date: "2026-05" },
      { t: "PitchBook, 2027 US private credit outlook", url: "https://pitchbook.com/news/articles/2027-us-private-credit-outlook-more-defaults-a-cautious-return-to-software", tier: R, date: "2026" },
      { t: "IMF Global Financial Stability Report, Oct 2026", url: "https://www.imf.org/en/publications/gfsr/issues/2026/10/13/global-financial-stability-report-october-2026", tier: P, date: "2026-10-13" },
      { t: "nextfin: non-accruals jump", url: "https://nextfin.ai/en/news/private-credit-s-17-billion-warning-non-accruals-jump-as-the-industry-faces-its-first-real-stress-test-cef5ee1f54", tier: U, date: "2026" },
    ],
    next: { date: "2027-02-25", approx: true, what: "BDC Q4 10-Ks: non-accruals and PIK (Feb–Mar)" },
    gauges: ["L2.bizd", "L2.alt_mgrs", "L2.bdc_nonaccrual", "L2.bdc_tenders"],
  },
  "pc:eu": {
    size: "≈29% of global private credit (Preqin, 2024)",
    ctx: "European direct lending ≈$400bn of ≈$1.3tn (Adams Street); Europe's share of fundraising fell to 23% in H1 2026 from 29%",
    stress: "No public maturity schedule; recoveries on defaulted loans below the US",
    points: [
      "SUERF: European defaults are rising from a low base, on a small sample (10 defaults, $469m of disclosed holdings vs $6.1bn in the US)",
      "Estimates of Europe's share differ by base: ≈20% of $1.7tn in one 2026 overview",
    ],
    refs: [
      { t: "Apollo: Europe's private credit moment (Preqin data)", url: "https://www.apollo.com/content/dam/apolloaem/documents/insights/apollo-europes-private-credit-moment-wp.pdf", tier: R, date: "2025" },
      { t: "Adams Street: the case for European private credit", url: "https://www.adamsstreetpartners.com/wp-content/uploads/2026/10/2026-10-20-Private-Credit-Case-for-Europe_P.pdf", tier: R, date: "2026-10-20" },
      { t: "SUERF: private credit in Europe and emerging risks", url: "https://www.suerf.org/publications/suerf-policy-notes-and-briefs/private-credit-in-europe-and-emerging-risks/", tier: R, date: "2026" },
    ],
    next: { date: "2027-05-20", approx: true, what: "ECB Financial Stability Review (May)" },
    gauges: ["L2.eu_alts"],
  },
  "pc:apac": {
    size: "Australia ≈A$200bn — the region's largest market",
    ctx: "Small next to the US and Europe; in its first workout cycle",
    stress: "Extensions: Affinity Education's A$650m loan due Aug 2026 pushed to Sep 2029",
    points: [
      "Basel III/IV capital charges are pushing CRE lending from banks to private debt in Australia, Korea and Hong Kong",
    ],
    refs: [
      { t: "Lexology, APAC real estate Q3 2026", url: "https://www.lexology.com/library/detail.aspx?g=db31a8a8-2f74-487b-bcbf-bbfc26ed4e17", tier: R, date: "2026-10" },
    ],
    next: { date: "2027-03-15", approx: true, what: "RBA Financial Stability Review (Mar/Apr)" },
    gauges: ["L2.au_pc"],
  },

  // ── AI and data centres ───────────────────────────────────────────────────
  "ai:us": {
    size: "Hyperscalers ≈$300bn of bonds in 2026, ≈$440bn forecast for 2027",
    ctx: "Long-dated (to 2049–65) — the risk is takeouts, GPU collateral and neocloud high yield, not maturities",
    stress: "CoreWeave: ≈$35bn of debt, ≈80% secured on GPUs — the takeout risk sits in construction and GPU loans",
    points: [
      "Meta's Hyperion vehicle: $27.3bn of bonds due 2049, off Meta's balance sheet, serviced by Meta's lease",
      "Oracle-leased sites in Texas and Wisconsin: ≈$38bn of construction debt; banks reportedly struggled to place it in April",
      "CoreWeave: ≈$35bn of debt, ≈80% secured on GPUs; Moody's rated an $8.5bn GPU-backed delayed-draw loan A3",
      "US data-centre ABS ≈$25bn a year",
      "Issuance, not maturities: ≈$300bn of direct global bonds from the five hyperscalers in 2026 (Goldman) against ≈$121bn in 2025 and ≈$28bn a year in 2020–24 (BofA, US dollar IG only) — scopes differ",
      "2027 is split: Goldman ≈$440bn global; Citi, Barclays and BofA expect US-dollar supply to fall 10–20% as some moves to other currencies",
      "Deal sizes conflict between sources (Oracle's Michigan financing: $10bn, $14bn or $16bn) — check filings before relying on one",
    ],
    refs: [
      { t: "coloprice: AI data-centre financing", url: "https://coloprice.com/guides/ai-data-center-financing/", tier: U, date: "2026" },
      { t: "Motion and Madness: AI debt in October 2026", url: "https://www.motionandmadness.com/p/ai-debt-in-october-2026-how-the-buildout", tier: U, date: "2026-10" },
      { t: "Core Insights: data-centre debt structure 2026", url: "https://www.coradvisors.net/2026/12/ai-data-center-financing-debt-structure-2026.html", tier: U, date: "2026-12" },
      { t: "IMF Global Financial Stability Report, Oct 2026", url: "https://www.imf.org/en/publications/gfsr/issues/2026/10/13/global-financial-stability-report-october-2026", tier: P, date: "2026-10-13" },
      { t: "The Edge (Bloomberg): tech bond supply in 2027", url: "https://theedgemalaysia.com/node/828617", tier: R, date: "2026-12-06" },
    ],
    next: { date: "2027-02-25", approx: true, what: "Hyperscaler and Nvidia Q4 results (late Jan–Feb)" },
    gauges: ["L1.neo_basket", "L1.us_dc"],
  },
  "ai:eu": {
    size: "Small: data-centre ABS under €1bn a year",
    ctx: "Against ≈$25bn a year in the US; ≈€7bn of European data-centre project finance had closed by Nov 2025",
    stress: "Construction debt depends on a capital-markets takeout that is still being built",
    points: [
      "Vantage €720m ABS (Berlin, Frankfurt); Yondr £532m debut ABS (London); EdgeConneX Europe 2026-1, the first CMBS-style deal",
      "Hyperscalers' European-currency bonds: Meta €9bn (Nov 2026); Alphabet 100-year sterling bond (Feb 2026)",
      "No listed pure-play European data-centre owner to track",
    ],
    refs: [
      { t: "Hogan Lovells: Europe's data-centre securitisations", url: "https://www.hoganlovells.com/de/publications/straddling-two-structures-unpacking-europe-s-data-centre-securitisations", tier: R, date: "2026-05" },
      { t: "Swissinfo (Bloomberg): Europe data-centre bonds", url: "https://www.swissinfo.ch/eng/ai-race-fires-up-market-for-europe-data-center-backed-bonds/90742801", tier: R, date: "2026" },
      { t: "Norton Rose Fulbright: data-centre financing in Europe", url: "https://www.nortonrosefulbright.com/en/knowledge/publications/754217e6/data-centre-financing-a-european-perspective", tier: R, date: "2025" },
    ],
    next: { date: "2027-05-20", approx: true, what: "ECB Financial Stability Review (May)" },
    gauges: [],
    none: "No listed proxy — the Euro high-yield row under Corporate is the nearest market read.",
  },
  "ai:apac": {
    size: "Bank-funded: Johor, Japan, Australia",
    ctx: "For an SG investor, the nearest exposure: Johor construction loans on Singapore and Malaysian bank books",
    stress: "Construction loans that need a takeout on completion",
    points: [
      "Princeton Digital Group: ≈US$1.3bn for its Johor JH1 campus (Affin, HSBC, Maybank, OCBC, Standard Chartered, UOB), within a US$5bn debt plan",
      "DayOne's Johor bank loan: US$3.7bn or ≈US$7.2bn depending on the source",
      "AirTrunk's US$9bn Japan commitment; Firmus (Australia) $10bn facility led by Blackstone; Japan's state-backed computing project disclosed a ¥800bn cost overrun",
      "26.5GW of APAC data-centre capacity under construction or planned at end-June 2026 (Cushman & Wakefield)",
    ],
    refs: [
      { t: "Mingtiandi: PDG secures $1.3bn for Johor", url: "https://www.mingtiandi.com/real-estate/crelist/roundup-pdg-secures-1-3b-for-johor-data-centre-campus/", tier: R, date: "2026" },
      { t: "Asia Times: Asia's data-centre boom starting to bleed cash", url: "https://asiatimes.com/2026/12/ai-crunch-spread-asias-data-center-boom-starting-to-bleed-cash/", tier: U, date: "2026-12" },
      { t: "Marcus Today: who funds AI debt", url: "https://marcustoday.com.au/2026/10/who-funds-ai-debt-and-who-is-stretched/", tier: U, date: "2026-10" },
    ],
    next: { date: "2027-02-20", approx: true, what: "OCBC, UOB, DBS FY results — data-centre loan disclosure (Feb)" },
    gauges: ["L1.apac_dc"],
  },
};

// Report calendar: when the static map should be re-read. Approximate dates are
// last year's release pattern (≈ on the page).
export const REFI_CALENDAR = [
  { date: "2027-01-06", approx: true, what: "Trepp CMBS delinquency (Dec)", cells: ["cre:us"], tier: R },
  { date: "2027-01-20", approx: true, what: "S&P corporate maturities, quarterly update", cells: ["corp:us", "corp:eu", "corp:apac"], tier: P },
  { date: "2027-02-02", approx: true, what: "Fed Senior Loan Officer Survey (Jan) — CRE standards", cells: ["cre:us"], tier: P },
  { date: "2027-02-09", approx: true, what: "MBA loan maturity survey", cells: ["cre:us"], tier: P },
  { date: "2027-02-20", approx: true, what: "OCBC, UOB, DBS FY results", cells: ["ai:apac"], tier: P },
  { date: "2027-02-25", approx: true, what: "Bank CRE delinquency, Q4 (Fed via FRED)", cells: ["cre:us"], tier: P },
  { date: "2027-02-25", approx: true, what: "BDC Q4 10-Ks: non-accruals, PIK (to mid-Mar)", cells: ["pc:us"], tier: P },
  { date: "2027-03-10", approx: true, what: "OECD Global Debt Report", cells: ["corp:us", "corp:eu", "corp:apac"], tier: P },
  { date: "2027-03-15", approx: true, what: "ADB Asia Bond Monitor", cells: ["cre:apac", "corp:apac"], tier: P },
  { date: "2027-04-14", approx: true, what: "IMF Global Financial Stability Report", cells: ["pc:us", "ai:us"], tier: P },
  { date: "2027-04-25", approx: true, what: "Fed Financial Stability Report", cells: ["cre:us", "pc:us"], tier: P },
  { date: "2027-05-20", approx: true, what: "ECB Financial Stability Review", cells: ["cre:eu", "pc:eu", "ai:eu"], tier: P },
  { date: "2027-06-30", approx: true, what: "Bayes European CRE lending report", cells: ["cre:eu"], tier: P },
];

// Paid trackers in the source list (Trepp, PitchBook LCD, 9fin, Octus, MSCI
// Real Assets) have no free feed: their public summaries are entered by hand
// into the cells above and the Layer 1–2 manual rows.
export const PAID_SOURCES = "Trepp, PitchBook LCD, 9fin, Octus and MSCI Real Assets have no free feed — their public summaries are entered by hand.";

// ── The wall in numbers: what falls due each year ──────────────────────────
// Annual buckets only: free maturity schedules are published by year (MBA,
// S&P, Colliers). Quarterly or monthly schedules exist only in paid sets
// (Trepp, PitchBook LCD, S&P Capital IQ). Each bar is the figure as published
// at the time (a survey's own vintage), so a later year's bar can grow as
// loans are extended into it — the ghost outline shows that for US CRE 2024.
// kind: "act" published figure · "avg" an average we derived (shown hatched)
//       · "fcst" a forecast (hatched).
// Sources shared by the charts and the impact model below.
const WSJ_PE = { t: "WSJ (PitchBook): a $300bn debt wall over PE-backed companies", url: "https://www.wsj.com/finance/investing/a-300-billion-debt-wall-is-looming-over-private-equity-backed-companies-d6359497", tier: R, date: "2026-10-27" };
const MBA26 = { t: "MBA, Feb 2026", url: "https://www.mba.org/news-and-research/newsroom/news/2026/02/09/17-percent-of-commercial-and-multifamily-mortgage-balances-to-mature-in-2026", tier: P, date: "2026-02-09" };
const CM_CMBS = { t: "Connect Money: CMBS due 2027, 4.9% vs ≈6.7%", url: "https://www.connectmoney.com/stories/facing-the-cre-maturity-wall-how-owners-are-finding-capital-as-loans-come-due/", tier: U, date: "2026" };
const CREDIQ = { t: "CRE Daily (CRED iQ): maturing CMBS 5.44% vs 6.58%", url: "https://www.credaily.com/briefs/the-cmbs-maturity-wall-hides-a-sharp-refinancing-reset/", tier: U, date: "2026" };
const TREPP_OFF = { t: "CRE Daily (Trepp): 75% of Class A office loans need equity", url: "https://www.credaily.com/?p=224596", tier: U, date: "2026" };
const TREPP_DQ = { t: "CRE Daily: Trepp CMBS delinquency, Nov 2026", url: "https://www.credaily.com/briefs/cmbs-delinquency-rate-falls-14-bps-to-7-73-in-november/", tier: R, date: "2026-12-03" };
const PB_PC = { t: "PitchBook, 2027 US private credit outlook", url: "https://pitchbook.com/news/articles/2027-us-private-credit-outlook-more-defaults-a-cautious-return-to-software", tier: R, date: "2026" };
const CRISIL = { t: "Crisil: scaling the repayment wall (Citi, Fitch)", url: "https://integraliq.crisil.com/en/homepage/what-we-think/all-our-thinking/blog/2026/05/scaling-the-repayment-wall-in-private-credit.html", tier: R, date: "2026-05" };
// Scale: what each pool is large or small against.
const MBA_STOCK = { t: "MBA: commercial and multifamily mortgage debt crosses $5tn, Q1 2026", url: "https://www.mba.org/news-and-research/newsroom/news/2026/06/18/commercial-and-multifamily-mortgage-debt-outstanding-crosses--5-trillion-in-first-quarter-2026", tier: P, date: "2026-06-18" };
const MBA_ORIG = { t: "MBA: CRE borrowing and lending $706bn in 2025", url: "https://www.mba.org/news-and-research/newsroom/news/2026/04/28/mba-annual-report-finds-total-commercial-real-estate-borrowing-and-lending-increased-40-percent-in-2025", tier: P, date: "2026-04-28" };
const LSTA = { t: "MetLife IM (Morningstar LSTA): US leveraged loans $1.49tn, Sep 2026", url: "https://www.metlife.com/investments/global/insights/investment-perspectives/leveraged-finance-asset-allocation-insights-markets-hit-an-ai-inflection-point/", tier: R, date: "2026" };
const MAPLES = { t: "Maples: US CLOs ≈$1tn, ≈65% of the loan market", url: "https://maples.com/knowledge/bringing-you-closer-an-insightful-clo-qa", tier: R, date: "2026" };
const SP_CCC = { t: "S&P: CLO CCC baskets above 7.5% are carried at market value", url: "https://www.spglobal.com/ratings/en/research/articles/230428-scenario-analysis-how-rising-u-s-bsl-clo-ccc-baskets-could-affect-junior-overcollateralization-test-cushio-12716329", tier: R, date: "2023-04-28" };
const PB_DRY = { t: "PitchBook 2025 Annual US PE Breakdown: dry powder ≈$1.1tn", url: "https://pitchbook.brightspotcdn.com/8c/8b/0621ec674566a564da64b1a53874/2025-annual-us-pe-breakdown.pdf", tier: R, date: "2026" };
const MCK_DL = { t: "McKinsey: closed-end direct-lending dry powder ≈$500bn, H1 2025", url: "https://www.mckinsey.com/industries/private-capital/our-insights/global-private-markets-report/private-credit", tier: R, date: "2025" };
const RE_DRY = { t: "CRE Daily: ≈$250bn of real-estate dry powder targeting North America", url: "https://www.credaily.com/?p=213294", tier: U, date: "2026" };
const FDIC_QBP = { t: "FDIC Quarterly Banking Profile: equity $2.6tn; CRE risk sits with larger-concentration banks", url: "https://www.fdic.gov/quarterly-banking-profile/quarterly-banking-profile-q4-2025", tier: P, date: "2026" };
const REFIRE = { t: "REFIRE: balance sheets have not reset", url: "https://www.refire-online.com/investment/the-market-has-reset-many-balance-sheets-have-not/", tier: R, date: "2026" };
const COLLIERS = { t: "Colliers: maturity wall", url: "https://www.colliers.com/en-pt/countries/portugal/success-cases/debt-advisory-maturity-wall-refinancing-risk-upon-geopolitical-tensions", tier: R, date: "2026" };

export const WALL_CHARTS = [
  {
    id: "us_cre", cell: "cre:us", unit: "$bn", fmt: v => `$${v}bn`,
    title: "US commercial and multifamily mortgages maturing",
    sub: "MBA survey, each year as published that February · 2028 not yet published in the free release",
    bars: [
      { x: "2024", v: 929, ghost: 659, note: "20% of $4.7tn outstanding. At end-2022 only $659bn was scheduled for 2024 (outline): the gap is 2023 loans extended into 2024" },
      { x: "2025", v: 957, note: "20% of $4.8tn outstanding; +3% on 2024" },
      { x: "2026", v: 875, note: "17% of $5.0tn; −9% on 2025. Banks $396bn, CMBS/CLO/ABS $200bn, life insurers $76bn, agencies $39bn" },
      { x: "2027", v: 652, note: "≈13% of $5.0tn (our division). As scheduled at end-2025 — extensions out of 2026 will add to it, as they did to 2024. Trepp's estimate: ≈$733bn" },
    ],
    take: "The peak has passed on paper, but 2024's bar was 41% above what was scheduled two years earlier — watch whether 2027 grows the same way.",
    refs: [
      { t: "MBA, Feb 2024", url: "https://www.mba.org/news-and-research/newsroom/news/2024/02/12/20-percent-of-commercial-and-multifamily-mortgage-balances-mature-in-2024", tier: P, date: "2024-02-12" },
      { t: "MBA, Feb 2025", url: "https://mba.org/news-and-research/newsroom/news/2025/02/10/20-percent-of-commercial-and-multifamily-mortgage-balances-mature-in-2025", tier: P, date: "2025-02-10" },
      { t: "MBA, Feb 2026", url: "https://www.mba.org/news-and-research/newsroom/news/2026/02/09/17-percent-of-commercial-and-multifamily-mortgage-balances-to-mature-in-2026", tier: P, date: "2026-02-09" },
    ],
  },
  {
    id: "eu_cre", cell: "cre:eu", unit: "€bn", fmt: v => `€${v}bn`,
    title: "European commercial real-estate loans maturing",
    sub: "Two studies with different scopes — read the levels, not the year-on-year",
    bars: [
      { x: "2025", v: 130, note: "≈€130bn (Authority, secondary — unverified)" },
      { x: "2026", v: 185, note: "≈€185bn, the peak year in Colliers' work" },
      { x: "26–28", v: 206, kind: "avg", note: "Average a year of ≈€617bn due 2026–28, with ≈€74bn (12%) unfunded (Authority — unverified; our division by three)" },
    ],
    take: "Smaller than the US wall ($875bn due 2026), but it refinances from ≈1% coupons (Germany 1.08% in 2026), so the jump in interest cost per loan is larger.",
    refs: [
      { t: "Colliers: maturity wall", url: "https://www.colliers.com/en-pt/countries/portugal/success-cases/debt-advisory-maturity-wall-refinancing-risk-upon-geopolitical-tensions", tier: R, date: "2026" },
      { t: "Authority: European real-estate maturity wall", url: "https://www.authority.inc/intelligence/european-real-estate-maturity-wall", tier: U, date: "2026" },
    ],
  },
  {
    id: "ai_bonds", cell: "ai:us", unit: "$bn", fmt: v => `$${v}bn`,
    title: "Hyperscaler bond issuance (borrowing, not maturities)",
    sub: "Alphabet, Amazon, Meta, Microsoft, Oracle — scopes differ, see each bar",
    bars: [
      { x: "2020–24", v: 28, kind: "avg", note: "Average a year, US-dollar investment grade (BofA via Reuters)" },
      { x: "2025", v: 121, note: "US-dollar investment grade (BofA via Reuters)" },
      { x: "2026", v: 300, note: "≈$300bn direct global issuance, all currencies (Goldman Sachs, Dec 2026) — wider scope than the bars to its left" },
      { x: "2027F", v: 440, kind: "fcst", note: "Goldman forecast, global. Citi, Barclays and BofA expect US-dollar supply to fall 10–20% — the debt may move to other currencies rather than shrink" },
    ],
    take: "AI debt is a borrowing wall, not a maturity wall: these bonds run to 2049–65. The refinancing risk sits in construction loans and GPU-backed credit that need a takeout.",
    refs: [
      { t: "Reuters via Yahoo: hyperscalers drive US issuance", url: "https://finance.yahoo.com/news/ai-hyperscalers-drive-higher-us-225314460.html", tier: R, date: "2025–26" },
      { t: "The Edge (Bloomberg): tech bond supply in 2027", url: "https://theedgemalaysia.com/node/828617", tier: R, date: "2026-12-06" },
    ],
  },
  {
    id: "pe_loans", cell: "pc:us", unit: "$bn", fmt: v => `$${v}bn`,
    title: "PE-backed leveraged loans maturing",
    sub: "Below-investment-grade loans, PitchBook via WSJ (Oct 2026)",
    bars: [
      { x: "2023–25", v: 60, kind: "avg", note: "Average due two years ahead, 2023–25 — what a normal wall looked like" },
      { x: "2027", v: 17, note: "≈$17bn (read off the WSJ chart)" },
      { x: "2028", v: 140, note: "≈$140bn; software and IT services ≈ a third" },
      { x: "2029", v: 160, note: "≈$160bn; ≈25% of 2028–29 loans rated CCC+ or below" },
    ],
    take: "2028's $140bn is ≈2.3x the ≈$60bn typically due two years out in 2023–25, built from 2021's seven-year buyout loans. Floating rate, so the cost shock is already paid — the test is whether lenders roll them at all.",
    refs: [WSJ_PE],
  },
];

// ── Debt outstanding, quarter by quarter (live) ────────────────────────────
// The stock, not the schedule: the whole pool that has to be rolled over as it
// matures. `due`: what a study says of it falls due soon, where one does. Series are in the Macro registry (group "refi").
export const DEBT_STOCK = [
  { id: "creLoans", cell: "cre:us", ccy: "$", title: "US bank CRE loans", sub: "Fed H.8, all commercial banks, monthly",
    due: "MBA counts $396bn of banks' commercial and multifamily mortgages due in 2026 — 21% of the bank book it measures (H.8's total is wider: construction and owner-occupied loans included).",
    read: "Still rising while maturities are high: banks are extending and re-lending, not shrinking their exposure." },
  { id: "ndfiLoans", cell: "pc:us", ccy: "$", title: "US bank loans to non-bank lenders", sub: "Fed H.8 — private credit, BDCs, funds, mortgage REITs",
    read: "How banks fund private credit. Fast growth = leverage building outside banks; a fall = the back-leverage being pulled.",
    breaks: { "2025Q1": "† Jan 2025 alone added ≈$210bn (+17% in a month). Most likely a reporting reclassification of existing loans rather than new lending — our reading, not confirmed against the H.8 release notes. It inflates 2025's growth." } },
  { id: "nfcDebt", cell: "corp:us", ccy: "$", title: "US corporate debt (bonds + loans)", sub: "Fed Z.1, non-financial companies, quarterly",
    due: "S&P: ≈$5.9tn of rated US corporate debt (financials included) falls due 2025–29 — ≈$1.2tn a year on average.",
    read: "Quarterly, ≈10 weeks after the quarter ends." },
  { id: "ezNfcLoans", cell: "corp:eu", ccy: "€", title: "Euro-area bank loans to companies", sub: "ECB, MFI loans to non-financial corporations, monthly",
    read: "Europe funds companies through banks more than bonds — this is the main channel, CRE included." },
];

// ── The impact: what refinancing 2027–28 costs ────────────────────────────
// Not more facts — the facts put together: how much falls due, at what coupon
// it was written, what it refinances at now, and what that breaks. The sums
// and ratios are computed in src/refiWall.js (refiImpact); every input below
// carries its source and tier, and every assumption is named in `assume`.
//
// ORIG: calendar-year averages of daily rates (FRED DGS10, DGS5, SOFR — our
// computation) for the years in which 2027–28 maturities were written:
// 10-year CRE loans in 2017, 5-year loans in 2022, 7-year buyout loans in 2021.
export const ORIG = { t10_2017: 2.33, t5_2022: 3.0, sofr_2021: 0.04 };

export const IMPACT = {
  // US CRE: fixed-rate, the coupon shock is still ahead.
  cre: { due2027: 652, due2027alt: 733, coupon: 4.9, refi: 6.7, couponAlt: 5.44, refiAlt: 6.58,
    dscr0: 1.5, dscrMin: 1.25, officeEquity: 75, cmbsDq: 7.73, cmbsPeak: 8.02,
    refs: [MBA26, CM_CMBS, CREDIQ, TREPP_OFF, TREPP_DQ] },
  // PE-backed leveraged loans: floating rate, the coupon shock is already paid.
  lev: { due: { 2027: 17, 2028: 140, 2029: 160 }, avg2y_2023_25: 60, cccShare: 0.25, software: "≈⅓ of 2028–29",
    bofaDefault: 4, refs: [WSJ_PE] },
  // Private credit: floating; the stress shows up as interest paid in kind.
  pc: { dueWithin: 117, window: "within 2.5 years of Jun 2026 (≈ by end-2028)", pik: 8, bdc2028: 18, refs: [PB_PC, CRISIL] },
  // European CRE: written at ≈1%.
  eu: { due2026: 185, coupon: 1.08, refs: [COLLIERS, REFIRE] },
  // Scale: the denominators — what each pool and each gap is large or small against.
  scale: {
    creStock: 5000, creOrig2025: 706,                                  // MBA, $bn
    holders2026: { banks: 396, cmbs: 200, credit: 163, life: 76, agency: 39 }, // MBA: 2026 maturities by holder ($875bn); 2027 split not published
    levMarket: 1490, cloShare: 0.65, cloAum: 1000, cccCap: 0.075,      // Morningstar LSTA, Maples, S&P
    peDry: 1100, dlDry: 500, reDryNA: 250, pcGlobal: 1700, bankEqFallback: 2568, // PitchBook, McKinsey, CRE Daily (U), FDIC
    refs: { cre: [MBA_STOCK, MBA_ORIG, FDIC_QBP, RE_DRY], lev: [LSTA, MAPLES, SP_CCC, PB_DRY], pc: [MCK_DL] },
  },
  assume: [
    "Pools are summed as published; PitchBook's PE-backed loans and private-credit loans may overlap a little — not checked",
    "Typical CRE loan: interest-only, written at 1.5x debt cover; lenders now ask 1.25x (common underwriting levels, not a measured average)",
    "Coupon then/now for US CRE is the CMBS sample (4.9% → ≈6.7%, unverified); the range uses CRED iQ (+1.1pp) and the live 10y reset since 2017",
    "Floating-rate loans: the base-rate rise since 2021 (SOFR) is already in their interest bill; spreads at refinancing are not modelled",
    "Who holds 2027's CRE maturities: MBA's 2026 split by holder (banks ≈45%) is used — the 2027 split is not published",
    "CLOs are assumed to hold the maturing PE loans in proportion to their ≈65% market share; the 7.5% CCC allowance is a cap across all US CLOs, part of which is already used by existing CCC loans",
    "Dry powder is committed, uninvested capital, global or regional as labelled and of differing dates (H1 2025 to 2026) — a measure of capacity, not a promise to refinance",
  ],
};
