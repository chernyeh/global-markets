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
    stress: "CoreWeave 2031 bond yields >16% (Nov) on a 9.25% coupon; spreads peaked at 1,195bp in Oct",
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
    gauges: ["L1.neo_basket", "L1.us_dc", "L1.crwv_bond", "L1.orcl_cds"],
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
    id: "rated_corp", cell: "corp:us", unit: "$tn", fmt: v => `$${v}tn`, horizontal: true,
    title: "Rated corporate debt due 2025–29, by region",
    sub: "S&P Global Ratings, financial and non-financial, ≈$12.4tn in all",
    bars: [
      { x: "US", v: 5.9, note: "48% of the total" },
      { x: "Europe", v: 4.5, note: "36%" },
      { x: "Rest of world", v: 1.9, note: "15%" },
    ],
    take: "≈$9.0tn of the $12.4tn is investment grade. Speculative-grade non-financials peak later: $588bn due 2028, ≈$902bn in 2031 (S&P, Oct 2026, via secondary).",
    refs: [
      { t: "S&P Global, corporate debt maturities through 2029", url: "https://investorfactbook.spglobal.com/sp-global-ratings/global-corporate-debt-maturities-through-2029/", tier: P, date: "2025" },
    ],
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

// ── Ahead: the forward red flags (next 12–24 months) ───────────────────────
// What the market is watching, each with a "compared to what". Live tiles are
// computed in src/refiWall.js (refiAhead) from the Macro registry; the static
// facts below are re-read on the report calendar. ORIG_RATES: calendar-year
// averages of daily Treasury yields (FRED DGS10 / DGS5, our computation) for
// the years in which loans maturing in 2027 were written — 10-year loans in
// 2017, 5-year loans in 2022. Loan coupons were these plus a spread; the reset
// on the base rate is the part of the payment shock the market sets every day.
export const ORIG_RATES = { y10_2017: 2.33, y5_2022: 3.0 };
export const FED_HIKE = { date: "2026-09-17", range: "3.75–4.00%", note: "+25bp — the 2026 cuts the market expected did not come" };

export const AHEAD_STATIC = {
  usCre: { value: "$652bn", label: "US CRE due 2027",
    vs: "Trepp: ≈$733bn. Plus whatever of 2026's $875bn is extended — 2024's bar ended 41% above its schedule",
    refs: [{ t: "MBA, Feb 2026", url: "https://www.mba.org/news-and-research/newsroom/news/2026/02/09/17-percent-of-commercial-and-multifamily-mortgage-balances-to-mature-in-2026", tier: P, date: "2026-02-09" },
      { t: "CRE Daily (Trepp): $733bn due 2027", url: "https://www.credaily.com/?p=224597", tier: U, date: "2026" }] },
  cmbsCoupon: { text: "CMBS due 2027: 4.9% average coupon vs ≈6.7% to refinance (+≈180bp)",
    refs: [{ t: "Connect Money: facing the CRE maturity wall", url: "https://www.connectmoney.com/stories/facing-the-cre-maturity-wall-how-owners-are-finding-capital-as-loans-come-due/", tier: U, date: "2026" }] },
  cmbsDq: { value: "7.73%", label: "CMBS delinquency (Nov)",
    vs: "Off the 8.02% Sep peak — the highest since Nov 2020; $71.7bn in special servicing (Oct)",
    flag: "Backward-looking: it counts loans that have already failed. The forward risk is the 2027 maturities",
    refs: [{ t: "CRE Daily: Trepp Nov 2026", url: "https://www.credaily.com/briefs/cmbs-delinquency-rate-falls-14-bps-to-7-73-in-november/", tier: R, date: "2026-12-03" },
      { t: "Bisnow: 2027 test for private credit", url: "https://www.bisnow.com/news/national/capital-markets/2027-brings-a-test-for-private-credit-whether-to-keep-buying-riskier-cre-debt", tier: R, date: "2026-12" }] },
  office: { value: "75%", label: "Class A office loans that need new equity",
    vs: "Of CMBS office loans maturing by Sep 2027 (309 loans, $18.2bn); 61% for Class B/C; 84% of interest-only loans fall short",
    flag: "Refinancing at today's rates and values needs fresh equity, not just a new loan",
    refs: [{ t: "CRE Daily (Trepp): office refinancing gap", url: "https://www.credaily.com/?p=224596", tier: U, date: "2026" }] },
  euro: { label: "Germany: 2026 CRE loans at 1.08%", coupon: 1.08,
    refs: [{ t: "REFIRE: balance sheets have not reset", url: "https://www.refire-online.com/investment/the-market-has-reset-many-balance-sheets-have-not/", tier: R, date: "2026" }] },
  pc: { label: "Private loans due within 2.5 years", value: "$117bn",
    vs: "A record (PitchBook, Jun 2026). BDC non-accruals 3.3% of debt in Q1 2026 (one unverified source) vs 2–2.4% through 2025",
    flag: "BDCs: 11% of collateral matures by end-2027, then 18% in 2028 alone — software is where the wall lands",
    refs: [{ t: "PitchBook, 2027 US private credit outlook", url: "https://pitchbook.com/news/articles/2027-us-private-credit-outlook-more-defaults-a-cautious-return-to-software", tier: R, date: "2026" },
      { t: "Crisil: scaling the repayment wall (Citi, Fitch)", url: "https://integraliq.crisil.com/en/homepage/what-we-think/all-our-thinking/blog/2026/05/scaling-the-repayment-wall-in-private-credit.html", tier: R, date: "2026-05" }] },
  ai: { label: "CoreWeave 2031 bond yield", value: ">16%", date: "2026-11-01",
    vs: "9.25% coupon, issued 2024 at par; spreads peaked at 1,195bp (Oct). Oracle: BBB− since Jul 2026, one notch above high yield",
    flag: "Neocloud debt needs refinancing into a market that is pricing default risk",
    refs: [{ t: "Börse Frankfurt: CoreWeave 9.25% 2031 (USU2069EAB66)", url: "https://live.deutsche-boerse.com/bond/usu2069eab66-coreweave-inc-9-25-31?mic=XFRA", tier: P, date: "live" },
      { t: "TradingView: CoreWeave bonds", url: "https://www.tradingview.com/symbols/NASDAQ-CRWV/bonds/", tier: R, date: "live" },
      { t: "Investing.com: Oracle 5y CDS", url: "https://www.investing.com/rates-bonds/oracle-corporation-cds-5-year-usd-streaming-chart", tier: U, date: "live" },
      { t: "TradingView: Oracle bonds", url: "https://www.tradingview.com/symbols/NYSE-ORCL/bonds/", tier: R, date: "live" }] },
};
