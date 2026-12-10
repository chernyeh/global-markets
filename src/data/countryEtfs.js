// ═══════════════════════════════════════════════════════════════════════════════
// COUNTRY ETFs — the 🌐 Countries tab (src/components/countries/)
// ═══════════════════════════════════════════════════════════════════════════════
// Core set = Carson Investment Research's country table (46 US-listed ETFs,
// regions as Carson labels them), plus a few single-country funds Carson
// leaves out. Variants = other US-listed ways into the same country: small
// cap, large cap, cheaper FTSE/Morningstar trackers, currency-hedged, factor,
// equal-weight, onshore China A-shares, a sector slice, or another index.
//
// A fund Yahoo has no recent price for (closed, merged, renamed) is hidden
// from the table and listed under "not shown", so a closure never leaves a
// dead row and never needs a code change to notice.
//
// Fees (`er`, % a year, total expense ratio): checked by web search in Nov
// 2026. src "issuer" = the figure came from the issuer's own page, fact sheet
// or shareholder report (PRIMARY); "3rd" = a data site only (SECONDARY);
// "unverified" = not confirmed this round. Where Yahoo returns a live net
// expense ratio the tab shows that, and the tooltip shows both if they differ.
// null = no checked figure here; the tab relies on Yahoo.

export const FEES_CHECKED = "Nov 2026";

// Carson's labels, then the multi-country buckets regional funds sit in:
// Global, Dev. ex-US, Global EM and Asia-Pac ex Japan (the last also a filter
// that gathers the country funds of developed and emerging Asia less Japan).
export const REGIONS = [
  "Global", "Dev. ex-US", "Global EM",
  "Dev. Americas", "Dev. Europe", "Dev. Asia-Pac", "Dev. MEA",
  "EM Americas", "EM Europe", "EM Asia-Pac", "EM MEA", "Frontier", "Standalone",
  "Asia-Pac ex Japan",
];

export const TYPES = [
  { id: "core", label: "core", tip: "The standard country fund — Carson's set, mostly iShares MSCI, cap-weighted." },
  { id: "regional", label: "regional", tip: "Funds that hold a whole region rather than one country — world, developed ex-US, emerging markets, Europe, Asia ex Japan, Latin America, Africa. Each sits in its region, so a region filter shows its regional funds alongside its country funds." },
  { id: "small", label: "small cap", tip: "Smaller companies in the same country — usually more domestic, less export- and index-heavyweight-driven." },
  { id: "large", label: "large cap", tip: "Only the largest names (e.g. FTSE China 50, Nifty 50, DAX)." },
  { id: "lowcost", label: "low-cost", tip: "Same country, cheaper tracker (Franklin FTSE, JPMorgan BetaBuilders, Vanguard) — usually a broader index at a fraction of the fee.",
    how: "Mostly the same companies as the core fund; the difference is index provider, breadth and fee. Check assets and daily volume before switching — a thinly traded fund can cost more in spread than it saves in fee." },
  { id: "hedged", label: "FX-hedged", tip: "The local currency hedged back to US dollars — the local-market equity return without the currency's move against the dollar.",
    how: "Hedged beats unhedged when the local currency falls against the dollar. The hedge also earns the gap between US and local short rates when US rates are higher (as for the yen), and costs it when they are lower." },
  { id: "factor", label: "factor", tip: "A screen or weighting on top of the country index — value, quality (ROE), earnings or dividends — instead of plain market value.",
    how: "Reads as a style bet within the country: the gap to the core fund is the factor's performance there." },
  { id: "equal", label: "equal-weight", tip: "Every stock at the same weight — removes the pull of the index heavyweights." },
  { id: "onshore", label: "onshore A", tip: "Mainland China A-shares listed in Shanghai/Shenzhen, rather than offshore (Hong Kong/US) listings." },
  { id: "sector", label: "sector", tip: "One sector of the country (e.g. China internet)." },
  { id: "alt", label: "other index", tip: "A second issuer's country fund on a different index or weighting." },
];

// t ticker · c country · r region · k type · n fund name · i issuer · x index/what it holds · er fee · src fee source
const E = (t, c, r, k, n, i, x, er = null, src = null, extra = {}) => ({ t, c, r, k, n, i, x, er, src, ...extra });
// Franklin's FTSE trackers: same country, large and mid caps, a fraction of the core fund's fee.
const FT = (t, c, r, core) => E(t, c, r, "lowcost", `Franklin FTSE ${c} ETF`, "Franklin", `FTSE ${c} RIC Capped`, null, null,
  { tag: "FTSE index", notes: ["Large and mid caps (FTSE), cap-weighted", `Cheaper alternative to ${core}`] });

export const COUNTRY_ETFS = [
  // ── Core: Carson's 46 ──
  E("INDA", "India", "EM Asia-Pac", "core", "iShares MSCI India ETF", "iShares", "MSCI India", 0.61, "issuer"),
  E("KWT", "Kuwait", "EM MEA", "core", "iShares MSCI Kuwait ETF", "iShares", "MSCI All Kuwait Select 25/50", 0.75, "issuer"),
  E("ENZL", "New Zealand", "Dev. Asia-Pac", "core", "iShares MSCI New Zealand ETF", "iShares", "MSCI New Zealand IMI 25/50", 0.50, "issuer"),
  E("GREK", "Greece", "EM Europe", "core", "Global X MSCI Greece ETF", "Global X", "MSCI All Greece Select 25/50", 0.56, "3rd"),
  E("EIRL", "Ireland", "Dev. Europe", "core", "iShares MSCI Ireland ETF", "iShares", "MSCI All Ireland Capped", 0.50, "issuer"),
  E("EDEN", "Denmark", "Dev. Europe", "core", "iShares MSCI Denmark ETF", "iShares", "MSCI Denmark IMI 25/50", 0.53, "issuer"),
  E("EWM", "Malaysia", "EM Asia-Pac", "core", "iShares MSCI Malaysia ETF", "iShares", "MSCI Malaysia", 0.49, "issuer"),
  E("QAT", "Qatar", "EM MEA", "core", "iShares MSCI Qatar ETF", "iShares", "MSCI All Qatar Capped"),
  E("EWH", "Hong Kong", "Dev. Asia-Pac", "core", "iShares MSCI Hong Kong ETF", "iShares", "MSCI Hong Kong 25/50", 0.50, "issuer"),
  E("EFNL", "Finland", "Dev. Europe", "core", "iShares MSCI Finland ETF", "iShares", "MSCI Finland IMI 25/50", 0.53, "issuer"),
  E("EWS", "Singapore", "Dev. Asia-Pac", "core", "iShares MSCI Singapore ETF", "iShares", "MSCI Singapore 25/50"),
  E("THD", "Thailand", "EM Asia-Pac", "core", "iShares MSCI Thailand ETF", "iShares", "MSCI Thailand IMI 25/50", 0.59, "issuer"),
  E("EWI", "Italy", "Dev. Europe", "core", "iShares MSCI Italy ETF", "iShares", "MSCI Italy 25/50", 0.50, "3rd"),
  E("GLCR", "Iceland", "Frontier", "core", "GlacierShares Nasdaq Iceland ETF", "GlacierShares", "Nasdaq Iceland", 0.95, "3rd"),
  E("EWJ", "Japan", "Dev. Asia-Pac", "core", "iShares MSCI Japan ETF", "iShares", "MSCI Japan", 0.49, "issuer"),
  E("KSA", "Saudi Arabia", "EM MEA", "core", "iShares MSCI Saudi Arabia ETF", "iShares", "MSCI Saudi Arabia IMI 25/50", 0.75, "issuer"),
  E("ECH", "Chile", "EM Americas", "core", "iShares MSCI Chile ETF", "iShares", "MSCI Chile IMI 25/50"),
  E("EWQ", "France", "Dev. Europe", "core", "iShares MSCI France ETF", "iShares", "MSCI France", 0.49, "issuer"),
  E("EWU", "United Kingdom", "Dev. Europe", "core", "iShares MSCI United Kingdom ETF", "iShares", "MSCI United Kingdom", 0.50, "issuer"),
  E("EWL", "Switzerland", "Dev. Europe", "core", "iShares MSCI Switzerland ETF", "iShares", "MSCI Switzerland 25/50", 0.50, "issuer"),
  E("UAE", "UAE", "EM MEA", "core", "iShares MSCI UAE ETF", "iShares", "MSCI All UAE Capped", 0.59, "issuer"),
  E("EWW", "Mexico", "EM Americas", "core", "iShares MSCI Mexico ETF", "iShares", "MSCI Mexico IMI 25/50", 0.50, "issuer"),
  E("EWY", "South Korea", "EM Asia-Pac", "core", "iShares MSCI South Korea ETF", "iShares", "MSCI Korea 25/50 (daily-capped from Nov 2026)", 0.59, "issuer"),
  E("MCHI", "China", "EM Asia-Pac", "core", "iShares MSCI China ETF", "iShares", "MSCI China", 0.58, "3rd"),
  E("EWK", "Belgium", "Dev. Europe", "core", "iShares MSCI Belgium ETF", "iShares", "MSCI Belgium IMI 25/50", 0.49, "issuer"),
  E("EPHE", "Philippines", "EM Asia-Pac", "core", "iShares MSCI Philippines ETF", "iShares", "MSCI Philippines IMI 25/50", 0.59, "3rd"),
  E("EWO", "Austria", "Dev. Europe", "core", "iShares MSCI Austria ETF", "iShares", "MSCI Austria IMI 25/50"),
  E("EWD", "Sweden", "Dev. Europe", "core", "iShares MSCI Sweden ETF", "iShares", "MSCI Sweden 25/50", 0.50, "3rd"),
  E("ENOR", "Norway", "Dev. Europe", "core", "iShares MSCI Norway ETF", "iShares", "MSCI Norway IMI 25/50", 0.53, "3rd"),
  E("EWC", "Canada", "Dev. Americas", "core", "iShares MSCI Canada ETF", "iShares", "MSCI Canada", 0.50, "issuer"),
  E("EWZ", "Brazil", "EM Americas", "core", "iShares MSCI Brazil ETF", "iShares", "MSCI Brazil 25/50", 0.59, "issuer"),
  E("TUR", "Turkey", "EM Europe", "core", "iShares MSCI Turkey ETF", "iShares", "MSCI Turkey IMI 25/50"),
  E("VNM", "Vietnam", "Frontier", "core", "VanEck Vietnam ETF", "VanEck", "MarketVector Vietnam Local (incl. foreign-listed Vietnam-linked names)", 0.66, "3rd"),
  E("EPOL", "Poland", "EM Europe", "core", "iShares MSCI Poland ETF", "iShares", "MSCI Poland IMI 25/50", 0.59, "issuer"),
  E("EWP", "Spain", "Dev. Europe", "core", "iShares MSCI Spain ETF", "iShares", "MSCI Spain 25/50", 0.50, "3rd"),
  E("SPY", "United States", "Dev. Americas", "core", "SPDR S&P 500 ETF Trust", "SPDR (State Street)", "S&P 500", 0.0945, "unverified", { bench: true }),
  E("EIDO", "Indonesia", "EM Asia-Pac", "core", "iShares MSCI Indonesia ETF", "iShares", "MSCI Indonesia IMI 25/50", 0.59, "3rd"),
  E("EWG", "Germany", "Dev. Europe", "core", "iShares MSCI Germany ETF", "iShares", "MSCI Germany (benchmark change ~1 Dec 2026)", 0.49, "issuer"),
  E("EWA", "Australia", "Dev. Asia-Pac", "core", "iShares MSCI Australia ETF", "iShares", "MSCI Australia", 0.50, "issuer"),
  E("EWN", "Netherlands", "Dev. Europe", "core", "iShares MSCI Netherlands ETF", "iShares", "MSCI Netherlands IMI 25/50", 0.50, "3rd"),
  E("EPU", "Peru", "EM Americas", "core", "iShares MSCI Peru and Global Exposure ETF", "iShares", "MSCI All Peru Capped (incl. foreign-listed Peru-linked names)"),
  E("EZA", "South Africa", "EM MEA", "core", "iShares MSCI South Africa ETF", "iShares", "MSCI South Africa 25/50", 0.59, "issuer"),
  E("COLO", "Colombia", "EM Americas", "core", "Global X MSCI Colombia ETF", "Global X", "MSCI All Colombia Select 25/50", 0.62, "issuer"),
  E("ARGT", "Argentina", "Standalone", "core", "Global X MSCI Argentina ETF", "Global X", "MSCI All Argentina 25/50 (incl. foreign-listed names)", 0.59, "3rd"),
  E("EIS", "Israel", "Dev. MEA", "core", "iShares MSCI Israel ETF", "iShares", "MSCI Israel IMI 25/50", 0.59, "issuer"),
  E("EWT", "Taiwan", "EM Asia-Pac", "core", "iShares MSCI Taiwan ETF", "iShares", "MSCI Taiwan 25/50", 0.59, "issuer"),
  // ── Core: single-country funds Carson leaves out (shown only while Yahoo prices them) ──
  E("EGPT", "Egypt", "EM MEA", "core", "VanEck Egypt Index ETF", "VanEck", "MarketVector Egypt", null, null, { extra: true }),
  E("PAK", "Pakistan", "Frontier", "core", "Global X MSCI Pakistan ETF", "Global X", "MSCI All Pakistan Select 25/50", null, null, { extra: true }),
  E("NGE", "Nigeria", "Frontier", "core", "Global X MSCI Nigeria ETF", "Global X", "MSCI All Nigeria Select 25/50", null, null, { extra: true }),
  E("PGAL", "Portugal", "Dev. Europe", "core", "Global X MSCI Portugal ETF", "Global X", "MSCI All Portugal Plus 25/50", null, null, { extra: true }),

  // ── Variants ── `tag` = what sets the fund apart, shown in the row; `notes` = tooltip lines.
  // Japan
  E("SCJ", "Japan", "Dev. Asia-Pac", "small", "iShares MSCI Japan Small-Cap ETF", "iShares", "MSCI Japan Small Cap", 0.50, "3rd",
    { tag: "MSCI small cap", notes: ["Smaller Japanese companies: MSCI's small-cap band, roughly the bottom 14% of the market by value", "More domestic than EWJ: less weight in exporters and megacaps"] }),
  E("DFJ", "Japan", "Dev. Asia-Pac", "small", "WisdomTree Japan SmallCap Dividend Fund", "WisdomTree", "WisdomTree Japan SmallCap Dividend", 0.58, "3rd",
    { tag: "small cap, dividend-weighted", notes: ["Small Japanese dividend payers, weighted by dividends paid rather than market value", "Leaves out non-payers; tilts to value and higher yield"] }),
  E("EWJE", "Japan", "Dev. Asia-Pac", "equal", "iShares MSCI Japan Equal Weighted ETF", "iShares", "MSCI Japan Equal Weighted", null, null,
    { tag: "MSCI Japan, equal weights", notes: ["The MSCI Japan names, each at the same weight", "One data site lists the fund as closed; shown only while Yahoo prices it"] }),
  E("EWJV", "Japan", "Dev. Asia-Pac", "factor", "iShares MSCI Japan Value ETF", "iShares", "MSCI Japan Value", null, null,
    { tag: "value", notes: ["The cheaper half of MSCI Japan by market value", "Value scored on book-to-price, forward earnings-to-price and dividend yield", "Heavier than EWJ in banks, autos and trading houses; lighter in growth and tech"] }),
  E("JPXN", "Japan", "Dev. Asia-Pac", "factor", "iShares JPX-Nikkei 400 ETF", "iShares", "JPX-Nikkei Index 400", null, null,
    { tag: "quality: ROE screen", notes: ["400 companies scored on 3-year average ROE (40%), 3-year operating profit (40%) and market value (20%)",
      "Extra points for independent outside directors, IFRS accounts and English disclosure",
      "Launched in 2014 by the Tokyo exchange and Nikkei to reward capital efficiency: the governance-reform index",
      "Cap-weighted, each name capped at 1.5%"] }),
  E("DXJ", "Japan", "Dev. Asia-Pac", "hedged", "WisdomTree Japan Hedged Equity Fund", "WisdomTree", "WisdomTree Japan Hedged Equity", null, null,
    { tag: "¥ hedged to USD · exporters, dividend", notes: ["Yen hedged back to US dollars with rolling 1-month forwards", "Holds dividend payers that earn at least 20% of revenue outside Japan: an exporter tilt", "Dividend-weighted, not cap-weighted"] }),
  E("HEWJ", "Japan", "Dev. Asia-Pac", "hedged", "iShares Currency Hedged MSCI Japan ETF", "iShares", "MSCI Japan 100% Hedged to USD", null, null,
    { tag: "¥ hedged to USD · MSCI Japan", notes: ["EWJ's index with the yen hedged back to US dollars", "Holds EWJ plus rolling 1-month yen forwards", "Its gap to EWJ is the yen's move against the dollar, plus the hedge carry"] }),
  E("BBJP", "Japan", "Dev. Asia-Pac", "lowcost", "JPMorgan BetaBuilders Japan ETF", "JPMorgan", "Morningstar Japan Target Market Exposure", null, null,
    { tag: "Morningstar index", notes: ["Large and mid caps, about 85% of Japan's market by value (Morningstar)", "Much the same companies as EWJ, at a lower fee"] }),
  E("FLJP", "Japan", "Dev. Asia-Pac", "lowcost", "Franklin FTSE Japan ETF", "Franklin", "FTSE Japan RIC Capped", null, null,
    { tag: "FTSE index", notes: ["Large and mid caps (FTSE). FTSE's band reaches further into mid caps, so it holds more names than EWJ", "The cheapest Japan tracker here"] }),
  // China
  E("FXI", "China", "EM Asia-Pac", "large", "iShares China Large-Cap ETF", "iShares", "FTSE China 50", null, null,
    { tag: "50 largest, HK-listed", notes: ["China's 50 largest companies listed in Hong Kong", "Heavy in banks, insurers and internet platforms; no mainland A-shares"] }),
  E("GXC", "China", "EM Asia-Pac", "alt", "SPDR S&P China ETF", "SPDR (State Street)", "S&P China BMI", null, null,
    { tag: "S&P, all sizes", notes: ["Broad China across company sizes, on S&P's index"] }),
  E("FLCH", "China", "EM Asia-Pac", "lowcost", "Franklin FTSE China ETF", "Franklin", "FTSE China RIC Capped", null, null,
    { tag: "FTSE index", notes: ["Large and mid caps (FTSE)", "Cheaper alternative to MCHI"] }),
  E("ECNS", "China", "EM Asia-Pac", "small", "iShares MSCI China Small-Cap ETF", "iShares", "MSCI China Small Cap", 0.59, "3rd",
    { tag: "MSCI small cap", notes: ["Smaller Chinese companies (MSCI small-cap band)"] }),
  E("ASHR", "China", "EM Asia-Pac", "onshore", "Xtrackers Harvest CSI 300 China A-Shares ETF", "Xtrackers", "CSI 300", null, null,
    { tag: "CSI 300", notes: ["The 300 largest A-shares listed in Shanghai and Shenzhen", "Mainland market: more domestic, retail-driven and policy-sensitive than Hong Kong listings"] }),
  E("CNYA", "China", "EM Asia-Pac", "onshore", "iShares MSCI China A ETF", "iShares", "MSCI China A Inclusion", null, null,
    { tag: "MSCI China A", notes: ["Large and mid-cap A-shares on MSCI's inclusion index"] }),
  E("KWEB", "China", "EM Asia-Pac", "sector", "KraneShares CSI China Internet ETF", "KraneShares", "CSI Overseas China Internet", null, null,
    { tag: "internet", notes: ["Chinese internet and e-commerce companies listed outside the mainland"] }),
  // India
  E("INDY", "India", "EM Asia-Pac", "large", "iShares India 50 ETF", "iShares", "Nifty 50", null, null,
    { tag: "Nifty 50", notes: ["India's 50 largest companies (NSE Nifty 50)"] }),
  E("SMIN", "India", "EM Asia-Pac", "small", "iShares MSCI India Small-Cap ETF", "iShares", "MSCI India Small Cap", null, null,
    { tag: "MSCI small cap", notes: ["Smaller Indian companies (MSCI small-cap band)"] }),
  E("EPI", "India", "EM Asia-Pac", "factor", "WisdomTree India Earnings Fund", "WisdomTree", "WisdomTree India Earnings", null, null,
    { tag: "earnings-weighted", notes: ["Profitable Indian companies weighted by earnings rather than market value", "Tilts toward cheaper, higher-earning names"] }),
  FT("FLIN", "India", "EM Asia-Pac", "INDA"),
  // Korea, Taiwan, Hong Kong, other Asia-Pac
  FT("FLKR", "South Korea", "EM Asia-Pac", "EWY"),
  FT("FLTW", "Taiwan", "EM Asia-Pac", "EWT"),
  FT("FLHK", "Hong Kong", "Dev. Asia-Pac", "EWH"),
  FT("FLAU", "Australia", "Dev. Asia-Pac", "EWA"),
  E("IDX", "Indonesia", "EM Asia-Pac", "alt", "VanEck Indonesia Index ETF", "VanEck", "MarketVector Indonesia", null, null,
    { tag: "incl. offshore-listed", notes: ["Indonesian companies plus foreign-listed ones earning most of their revenue in Indonesia"] }),
  E("VNAM", "Vietnam", "Frontier", "alt", "Global X MSCI Vietnam ETF", "Global X", "MSCI Vietnam IMI Select 25/50", 0.51, "issuer",
    { tag: "MSCI, local listings", notes: ["Vietnam-listed companies on MSCI's index; VNM also holds Vietnam-linked companies listed abroad"] }),
  // Europe
  E("EWUS", "United Kingdom", "Dev. Europe", "small", "iShares MSCI United Kingdom Small-Cap ETF", "iShares", "MSCI United Kingdom Small Cap", 0.59, "3rd",
    { tag: "MSCI small cap", notes: ["Smaller UK companies: more domestic than the FTSE 100-heavy EWU"] }),
  FT("FLGB", "United Kingdom", "Dev. Europe", "EWU"),
  E("EWGS", "Germany", "Dev. Europe", "small", "iShares MSCI Germany Small-Cap ETF", "iShares", "MSCI Germany Small Cap", null, null,
    { tag: "MSCI small cap", notes: ["Smaller German companies (MSCI small-cap band)"] }),
  E("DAX", "Germany", "Dev. Europe", "large", "Global X DAX Germany ETF", "Global X", "DAX", null, null,
    { tag: "DAX 40", notes: ["Germany's 40 largest companies (the DAX)"] }),
  E("HEWG", "Germany", "Dev. Europe", "hedged", "iShares Currency Hedged MSCI Germany ETF", "iShares", "MSCI Germany 100% Hedged to USD", null, null,
    { tag: "€ hedged to USD · MSCI Germany", notes: ["EWG's index with the euro hedged back to US dollars", "Holds EWG plus rolling 1-month euro forwards"] }),
  FT("FLGR", "Germany", "Dev. Europe", "EWG"),
  FT("FLSW", "Switzerland", "Dev. Europe", "EWL"),
  E("NORW", "Norway", "Dev. Europe", "alt", "Global X MSCI Norway ETF", "Global X", "MSCI Norway IMI Select 25/50", null, null,
    { tag: "Global X, MSCI IMI", notes: ["Norway on MSCI's all-cap index, from a second issuer"] }),
  // Middle East
  FT("FLSA", "Saudi Arabia", "EM MEA", "KSA"),
  E("ISRA", "Israel", "Dev. MEA", "alt", "VanEck Israel ETF", "VanEck", "BlueStar Israel Global", null, null,
    { tag: "incl. US-listed Israeli firms", notes: ["Israeli companies wherever listed, including US-listed tech"] }),
  // Americas
  E("EWZS", "Brazil", "EM Americas", "small", "iShares MSCI Brazil Small-Cap ETF", "iShares", "MSCI Brazil Small Cap", 0.59, "3rd",
    { tag: "MSCI small cap", notes: ["Smaller Brazilian companies: more domestic, less Petrobras, Vale and the big banks"] }),
  FT("FLBR", "Brazil", "EM Americas", "EWZ"),
  FT("FLMX", "Mexico", "EM Americas", "EWW"),
  FT("FLCA", "Canada", "Dev. Americas", "EWC"),
  E("BBCA", "Canada", "Dev. Americas", "lowcost", "JPMorgan BetaBuilders Canada ETF", "JPMorgan", "Morningstar Canada Target Market Exposure", null, null,
    { tag: "Morningstar index", notes: ["Large and mid caps, about 85% of Canada's market by value (Morningstar)", "Cheaper alternative to EWC"] }),
  // United States
  E("RSP", "United States", "Dev. Americas", "equal", "Invesco S&P 500 Equal Weight ETF", "Invesco", "S&P 500 Equal Weight", null, null,
    { tag: "S&P 500, equal weights", notes: ["The S&P 500 names at equal weight, rebalanced quarterly", "Removes the pull of the megacaps: the gap to SPY is breadth"] }),
  E("IWM", "United States", "Dev. Americas", "small", "iShares Russell 2000 ETF", "iShares", "Russell 2000", null, null,
    { tag: "Russell 2000", notes: ["US small caps: the 2,000 companies below the Russell 1000"] }),
  E("VOO", "United States", "Dev. Americas", "lowcost", "Vanguard S&P 500 ETF", "Vanguard", "S&P 500", null, null,
    { tag: "S&P 500", notes: ["Same index as SPY at a lower fee"] }),

  // ── Regional funds: a whole region in one fund. `zones` = further regions it is listed under. ──
  // Global
  E("ACWI", "World", "Global", "regional", "iShares MSCI ACWI ETF", "iShares", "MSCI ACWI", null, null,
    { tag: "MSCI ACWI", notes: ["Large and mid caps across developed and emerging markets", "Roughly two-thirds US: read it against SPY to see the rest of the world's pull"] }),
  E("VT", "World", "Global", "regional", "Vanguard Total World Stock ETF", "Vanguard", "FTSE Global All Cap", null, null,
    { tag: "FTSE, all caps", notes: ["Developed and emerging markets including small caps (about 10,000 stocks)", "Cheaper and broader than ACWI"] }),
  E("ACWX", "World ex-US", "Global", "regional", "iShares MSCI ACWI ex U.S. ETF", "iShares", "MSCI ACWI ex USA", null, null,
    { tag: "MSCI, ex-US", notes: ["Every developed and emerging market except the US, large and mid caps"] }),
  E("VXUS", "World ex-US", "Global", "regional", "Vanguard Total International Stock ETF", "Vanguard", "FTSE Global All Cap ex US", null, null,
    { tag: "FTSE, ex-US, all caps", notes: ["Every market except the US, including small caps and Canada"] }),
  // Developed ex-US
  E("EFA", "Developed ex-US", "Dev. ex-US", "regional", "iShares MSCI EAFE ETF", "iShares", "MSCI EAFE", null, null,
    { tag: "MSCI EAFE", notes: ["Developed markets outside the US and Canada: Europe, Australasia and the Far East", "Large and mid caps; Japan and the UK are the largest countries"] }),
  E("IEFA", "Developed ex-US", "Dev. ex-US", "regional", "iShares Core MSCI EAFE ETF", "iShares", "MSCI EAFE IMI", null, null,
    { tag: "MSCI EAFE + small caps", notes: ["EFA's markets including small caps, at a much lower fee"] }),
  E("VEA", "Developed ex-US", "Dev. ex-US", "regional", "Vanguard FTSE Developed Markets ETF", "Vanguard", "FTSE Developed All Cap ex US", null, null,
    { tag: "FTSE, incl. Canada and Korea", notes: ["Developed markets outside the US, all caps", "Unlike EFA it includes Canada, and South Korea (which FTSE counts as developed)"] }),
  // Global emerging markets
  E("EEM", "Emerging markets", "Global EM", "regional", "iShares MSCI Emerging Markets ETF", "iShares", "MSCI Emerging Markets", null, null,
    { tag: "MSCI EM", notes: ["Large and mid caps across emerging markets; China, Taiwan, India and Korea are the largest", "The most traded EM fund — what most investors mean by GEM"] }),
  E("IEMG", "Emerging markets", "Global EM", "regional", "iShares Core MSCI Emerging Markets ETF", "iShares", "MSCI Emerging Markets IMI", null, null,
    { tag: "MSCI EM + small caps", notes: ["EEM's markets including small caps, at a much lower fee"] }),
  E("VWO", "Emerging markets", "Global EM", "regional", "Vanguard FTSE Emerging Markets ETF", "Vanguard", "FTSE Emerging Markets All Cap China A Inclusion", null, null,
    { tag: "FTSE EM, no Korea", notes: ["Emerging markets, all caps, including mainland China A-shares", "Leaves out South Korea, which FTSE counts as developed"] }),
  E("EMXC", "Emerging markets", "Global EM", "regional", "iShares MSCI Emerging Markets ex China ETF", "iShares", "MSCI Emerging Markets ex China", null, null,
    { tag: "EM ex China", notes: ["MSCI EM without China: Taiwan, India and Korea lead", "The gap to EEM is China's performance"] }),
  E("EEMS", "Emerging markets", "Global EM", "regional", "iShares MSCI Emerging Markets Small-Cap ETF", "iShares", "MSCI Emerging Markets Small Cap", null, null,
    { tag: "EM small cap", notes: ["Smaller emerging-market companies: more domestic, India and Taiwan weigh heavily"] }),
  E("FRDM", "Emerging markets", "Global EM", "regional", "Freedom 100 Emerging Markets ETF", "Life + Liberty", "Life + Liberty Freedom 100 EM", null, null,
    { tag: "freedom-weighted, no state-owned", notes: ["100 EM stocks; countries weighted by personal and economic freedom scores", "Excludes state-owned companies"] }),
  // Europe
  E("VGK", "Europe", "Dev. Europe", "regional", "Vanguard FTSE Europe ETF", "Vanguard", "FTSE Developed Europe All Cap", null, null,
    { tag: "FTSE, incl. UK and Switzerland", notes: ["Developed Europe including the UK and Switzerland, all caps"] }),
  E("IEUR", "Europe", "Dev. Europe", "regional", "iShares Core MSCI Europe ETF", "iShares", "MSCI Europe IMI", null, null,
    { tag: "MSCI, all caps", notes: ["Developed Europe including small caps (MSCI)"] }),
  E("EZU", "Eurozone", "Dev. Europe", "regional", "iShares MSCI Eurozone ETF", "iShares", "MSCI EMU", null, null,
    { tag: "eurozone only", notes: ["Euro-area countries only — no UK, Switzerland or the Nordics outside the euro"] }),
  E("FEZ", "Eurozone", "Dev. Europe", "regional", "SPDR EURO STOXX 50 ETF", "SPDR (State Street)", "EURO STOXX 50", null, null,
    { tag: "Euro Stoxx 50", notes: ["The euro area's 50 largest companies"] }),
  E("HEDJ", "Eurozone", "Dev. Europe", "regional", "WisdomTree Europe Hedged Equity Fund", "WisdomTree", "WisdomTree Europe Hedged Equity", null, null,
    { tag: "€ hedged to USD · exporters", notes: ["Eurozone dividend payers earning most of their revenue outside Europe", "Euro hedged back to US dollars"] }),
  // Asia-Pacific
  E("VPL", "Pacific", "Dev. Asia-Pac", "regional", "Vanguard FTSE Pacific ETF", "Vanguard", "FTSE Developed Asia Pacific All Cap", null, null,
    { tag: "developed, incl. Japan", notes: ["Japan, Australia, Korea, Hong Kong, Singapore and New Zealand; Japan is the largest weight"] }),
  E("IPAC", "Pacific", "Dev. Asia-Pac", "regional", "iShares Core MSCI Pacific ETF", "iShares", "MSCI Pacific IMI", null, null,
    { tag: "developed, incl. Japan", notes: ["Japan, Australia, Hong Kong, Singapore and New Zealand, all caps; Japan is the largest weight"] }),
  E("EPP", "Pacific ex Japan", "Dev. Asia-Pac", "regional", "iShares MSCI Pacific ex Japan ETF", "iShares", "MSCI Pacific ex Japan", null, null,
    { zones: ["Asia-Pac ex Japan"], tag: "developed ex Japan", notes: ["Australia, Hong Kong, Singapore and New Zealand — Australia is the bulk"] }),
  E("AAXJ", "Asia ex Japan", "Asia-Pac ex Japan", "regional", "iShares MSCI All Country Asia ex Japan ETF", "iShares", "MSCI AC Asia ex Japan", 0.72, "3rd",
    { tag: "MSCI AC Asia ex Japan", notes: ["Developed and emerging Asia less Japan: China, Taiwan, India, Korea, Hong Kong, Singapore and ASEAN", "No Australia or New Zealand"] }),
  E("AIA", "Asia ex Japan", "Asia-Pac ex Japan", "regional", "iShares Asia 50 ETF", "iShares", "S&P Asia 50", 0.50, "3rd",
    { tag: "50 largest, no India", notes: ["The 50 largest companies in China/Hong Kong, Taiwan, Korea and Singapore", "No India; very concentrated in the top names"] }),
  E("EEMA", "Emerging Asia", "EM Asia-Pac", "regional", "iShares MSCI Emerging Markets Asia ETF", "iShares", "MSCI EM Asia", 0.49, "3rd",
    { zones: ["Asia-Pac ex Japan"], tag: "MSCI EM Asia", notes: ["Emerging Asia only: China, Taiwan, India, Korea and ASEAN — no Hong Kong or Singapore"] }),
  E("GMF", "Emerging Asia", "EM Asia-Pac", "regional", "SPDR S&P Emerging Asia Pacific ETF", "SPDR (State Street)", "S&P Emerging Asia Pacific BMI", 0.49, "3rd",
    { zones: ["Asia-Pac ex Japan"], tag: "S&P, all caps", notes: ["Emerging Asia across company sizes (S&P)"] }),
  // Americas, Middle East and Africa
  E("ILF", "Latin America", "EM Americas", "regional", "iShares Latin America 40 ETF", "iShares", "S&P Latin America 40", null, null,
    { tag: "Latin America 40", notes: ["40 large caps from Brazil, Mexico, Chile, Peru and Colombia; Brazil is the largest"] }),
  E("AFK", "Africa", "EM MEA", "regional", "VanEck Africa Index ETF", "VanEck", "MarketVector GDP Africa", null, null,
    { tag: "Africa", notes: ["African companies, plus foreign-listed ones earning most of their revenue in Africa"] }),
  E("GULF", "Middle East", "EM MEA", "regional", "WisdomTree Middle East Dividend Fund", "WisdomTree", "WisdomTree Middle East Dividend", null, null,
    { tag: "Middle East dividend", notes: ["Middle East dividend payers (WisdomTree)", "Status unconfirmed — shown only while Yahoo prices it"] }),
];

export const FEE_SRC = {
  issuer: { label: "issuer page / fact sheet / shareholder report", tier: "PRIMARY" },
  exchange: { label: "exchange's ETF list (JPX)", tier: "PRIMARY" },
  "3rd": { label: "data site (not the issuer)", tier: "SECONDARY-reliable" },
  unverified: { label: "not confirmed this round", tier: "SECONDARY-unverified" },
};

// ── Bond funds ───────────────────────────────────────────────────────────────
// `a: "bond"` marks a bond fund; `k` is then its segment (BOND_TYPES), `c` the
// label shown in the table and `geo` the market it lends to (for the
// Asia-Pac ex Japan filter). Region = where the borrowers are. Returns in the
// table are price only; a bond fund's income shows in the YIELD column.
export const BOND_TYPES = [
  { id: "govt", label: "government", tip: "Government and quasi-government bonds: US Treasuries by maturity (0–3 month bills to 20+ years), and in Asia SGS, JGBs, Hong Kong and pan-Asian government bonds." },
  { id: "tips", label: "inflation-linked", tip: "Bonds whose principal rises with the CPI (US TIPS): the real yield is fixed, inflation is paid on top." },
  { id: "agg", label: "aggregate", tip: "The whole investment-grade market in one fund: government, corporate and mortgage bonds (Bloomberg US Aggregate and peers)." },
  { id: "ig", label: "IG corporate", tip: "Investment-grade company bonds (BBB- and above): Treasury yield plus a credit spread." },
  { id: "hy", label: "high yield", tip: "Company bonds rated below investment grade: more income, more default risk — trades closer to equities in a sell-off." },
  { id: "float", label: "floating rate", tip: "Coupons that reset with short rates — floating-rate notes, leveraged loans, AAA CLOs and asset-backed securities. Little rate risk; loans carry credit risk." },
  { id: "mbs", label: "MBS", tip: "US agency mortgage-backed securities: government-guaranteed, but prepayments shorten them when rates fall." },
  { id: "muni", label: "munis", tip: "US state and local government bonds; interest is exempt from US federal tax, so the yield reads low against taxable bonds." },
  { id: "hybrid", label: "pref. & convertible", tip: "Preferred shares and convertible bonds — part bond, part equity." },
  { id: "intl", label: "intl developed", tip: "Government and corporate bonds of developed markets outside the US. Hedged funds strip out the currency; unhedged ones carry it." },
  { id: "em", label: "EM debt", tip: "Emerging-market bonds: in US dollars (sovereign or corporate credit risk) or in local currency (rates and currency risk)." },
  { id: "cash", label: "money market", tip: "Money-market funds: near-cash, the yield is close to the whole return." },
  { id: "multisector", label: "multi-sector credit", tip: "Credit chosen across sectors by the manager — mortgages, high yield, loans, EM debt, private infrastructure loans — usually in closed-end funds and often with leverage." },
  { id: "clo", label: "CLO equity", tip: "The first-loss slice of collateralised loan obligations: equity-like risk paying a bond-like income." },
];

// t ticker · seg segment · c label · geo market · r region · n name · i issuer · x index · extra
const B = (t, seg, c, geo, r, n, i, x, extra = {}) => ({ t, k: seg, a: "bond", c, geo, r, n, i, x, er: extra.er ?? null, src: extra.src ?? null, ...extra });

export const US_BOND_ETFS = [
  // US Treasuries, by maturity
  B("SGOV", "govt", "US T-bills", "United States", "Dev. Americas", "iShares 0-3 Month Treasury Bond ETF", "iShares", "ICE 0-3 Month US Treasury Securities",
    { tag: "0–3 months", notes: ["Treasury bills: close to cash, the yield tracks the Fed funds rate"] }),
  B("BIL", "govt", "US T-bills", "United States", "Dev. Americas", "SPDR Bloomberg 1-3 Month T-Bill ETF", "SPDR (State Street)", "Bloomberg 1-3 Month US Treasury Bill",
    { tag: "1–3 months", notes: ["Treasury bills, 1–3 months"] }),
  B("SHY", "govt", "US Treasuries", "United States", "Dev. Americas", "iShares 1-3 Year Treasury Bond ETF", "iShares", "ICE US Treasury 1-3 Year",
    { tag: "1–3y", notes: ["Short Treasuries: tracks where the market expects the Fed over the next two years"] }),
  B("IEI", "govt", "US Treasuries", "United States", "Dev. Americas", "iShares 3-7 Year Treasury Bond ETF", "iShares", "ICE US Treasury 3-7 Year",
    { tag: "3–7y", notes: ["Intermediate Treasuries"] }),
  B("IEF", "govt", "US Treasuries", "United States", "Dev. Americas", "iShares 7-10 Year Treasury Bond ETF", "iShares", "ICE US Treasury 7-10 Year",
    { tag: "7–10y", notes: ["The 10-year part of the curve: duration about 7 years"] }),
  B("TLH", "govt", "US Treasuries", "United States", "Dev. Americas", "iShares 10-20 Year Treasury Bond ETF", "iShares", "ICE US Treasury 10-20 Year",
    { tag: "10–20y", notes: ["Long Treasuries short of the 20+ year bucket"] }),
  B("TLT", "govt", "US Treasuries", "United States", "Dev. Americas", "iShares 20+ Year Treasury Bond ETF", "iShares", "ICE US Treasury 20+ Year",
    { tag: "20y+", notes: ["Long bond: duration about 16 years — a 1pp rise in yields costs roughly 16%", "The most traded rates fund"] }),
  B("EDV", "govt", "US Treasuries", "United States", "Dev. Americas", "Vanguard Extended Duration Treasury ETF", "Vanguard", "Bloomberg US Treasury STRIPS 20-30 Year",
    { tag: "STRIPS 20–30y", notes: ["Zero-coupon Treasuries: duration about 24 years, the most rate-sensitive of the set"] }),
  B("GOVT", "govt", "US Treasuries", "United States", "Dev. Americas", "iShares US Treasury Bond ETF", "iShares", "ICE US Treasury Core",
    { tag: "all maturities", notes: ["The whole Treasury curve, 1–30 years"] }),
  // Inflation-linked
  B("TIP", "tips", "US TIPS", "United States", "Dev. Americas", "iShares TIPS Bond ETF", "iShares", "ICE US Treasury Inflation Linked",
    { tag: "all maturities", notes: ["Treasury inflation-protected securities, about 6–7 years' duration"] }),
  B("SCHP", "tips", "US TIPS", "United States", "Dev. Americas", "Schwab US TIPS ETF", "Schwab", "Bloomberg US Treasury TIPS",
    { tag: "low-cost", notes: ["Same exposure as TIP at a fraction of the fee"] }),
  B("VTIP", "tips", "US TIPS", "United States", "Dev. Americas", "Vanguard Short-Term Inflation-Protected Securities ETF", "Vanguard", "Bloomberg US TIPS 0-5 Year",
    { tag: "0–5y", notes: ["Short TIPS: mostly an inflation-accrual trade, little rate risk"] }),
  // Aggregate
  B("AGG", "agg", "US aggregate", "United States", "Dev. Americas", "iShares Core US Aggregate Bond ETF", "iShares", "Bloomberg US Aggregate",
    { tag: "Bloomberg Agg", notes: ["Investment-grade US bonds: about 45% Treasuries, 25% mortgages, 25% corporates", "Duration about 6 years"] }),
  B("BND", "agg", "US aggregate", "United States", "Dev. Americas", "Vanguard Total Bond Market ETF", "Vanguard", "Bloomberg US Aggregate Float Adjusted",
    { tag: "Bloomberg Agg", notes: ["Same market as AGG (float-adjusted)"] }),
  // Investment-grade corporate
  B("LQD", "ig", "US IG corporate", "United States", "Dev. Americas", "iShares iBoxx $ Investment Grade Corporate Bond ETF", "iShares", "iBoxx USD Liquid Investment Grade",
    { tag: "long-ish, ~8y duration", notes: ["The most traded IG credit fund; long duration, so rates drive it as much as spreads"] }),
  B("VCSH", "ig", "US IG corporate", "United States", "Dev. Americas", "Vanguard Short-Term Corporate Bond ETF", "Vanguard", "Bloomberg US 1-5 Year Corporate",
    { tag: "1–5y", notes: ["Short IG corporates"] }),
  B("VCIT", "ig", "US IG corporate", "United States", "Dev. Americas", "Vanguard Intermediate-Term Corporate Bond ETF", "Vanguard", "Bloomberg US 5-10 Year Corporate",
    { tag: "5–10y", notes: ["Intermediate IG corporates"] }),
  B("VCLT", "ig", "US IG corporate", "United States", "Dev. Americas", "Vanguard Long-Term Corporate Bond ETF", "Vanguard", "Bloomberg US Long Corporate",
    { tag: "10y+", notes: ["Long IG corporates: duration about 13 years"] }),
  // High yield
  B("HYG", "hy", "US high yield", "United States", "Dev. Americas", "iShares iBoxx $ High Yield Corporate Bond ETF", "iShares", "iBoxx USD Liquid High Yield",
    { tag: "iBoxx HY", notes: ["The most traded junk-bond fund; read as a credit-risk gauge"] }),
  B("JNK", "hy", "US high yield", "United States", "Dev. Americas", "SPDR Bloomberg High Yield Bond ETF", "SPDR (State Street)", "Bloomberg High Yield Very Liquid",
    { tag: "Bloomberg HY", notes: ["Same market as HYG, different index"] }),
  B("USHY", "hy", "US high yield", "United States", "Dev. Americas", "iShares Broad USD High Yield Corporate Bond ETF", "iShares", "ICE BofA US High Yield Constrained",
    { tag: "broad, low-cost", notes: ["Broader high-yield index at a much lower fee than HYG"] }),
  B("SHYG", "hy", "US high yield", "United States", "Dev. Americas", "iShares 0-5 Year High Yield Corporate Bond ETF", "iShares", "Markit iBoxx USD Liquid High Yield 0-5",
    { tag: "0–5y", notes: ["Short junk bonds: mostly credit risk, little rate risk"] }),
  B("ANGL", "hy", "US high yield", "United States", "Dev. Americas", "VanEck Fallen Angel High Yield Bond ETF", "VanEck", "ICE US Fallen Angel High Yield 10% Constrained",
    { tag: "fallen angels", notes: ["Bonds issued as investment grade and since cut to junk — historically bought cheap after forced selling"] }),
  // Floating rate
  B("USFR", "float", "US Treasury floaters", "United States", "Dev. Americas", "WisdomTree Floating Rate Treasury Fund", "WisdomTree", "Bloomberg US Treasury Floating Rate",
    { tag: "Treasury FRNs", notes: ["Two-year Treasury floating-rate notes: a T-bill yield with no rate risk"] }),
  B("FLOT", "float", "US IG floaters", "United States", "Dev. Americas", "iShares Floating Rate Bond ETF", "iShares", "Bloomberg US Floating Rate Note <5 Years",
    { tag: "IG FRNs", notes: ["Investment-grade floating-rate notes, mostly banks"] }),
  B("BKLN", "float", "US leveraged loans", "United States", "Dev. Americas", "Invesco Senior Loan ETF", "Invesco", "Morningstar LSTA US Leveraged Loan 100",
    { tag: "senior loans", notes: ["Floating-rate loans to sub-investment-grade companies: credit risk, little rate risk"] }),
  B("SRLN", "float", "US leveraged loans", "United States", "Dev. Americas", "SPDR Blackstone Senior Loan ETF", "SPDR (State Street) / Blackstone", "Actively managed",
    { tag: "senior loans, active", notes: ["Actively managed leveraged loans"] }),
  B("JAAA", "float", "US AAA CLOs", "United States", "Dev. Americas", "Janus Henderson AAA CLO ETF", "Janus Henderson", "Actively managed",
    { tag: "AAA CLO tranches", notes: ["The top tranche of collateralised loan obligations: floating-rate, AAA-rated, a spread over T-bills"] }),
  // MBS and munis
  B("MBB", "mbs", "US agency MBS", "United States", "Dev. Americas", "iShares MBS ETF", "iShares", "Bloomberg US MBS",
    { tag: "agency MBS", notes: ["Government-guaranteed mortgage pools (Ginnie, Fannie, Freddie)"] }),
  B("VMBS", "mbs", "US agency MBS", "United States", "Dev. Americas", "Vanguard Mortgage-Backed Securities ETF", "Vanguard", "Bloomberg US MBS Float Adjusted",
    { tag: "agency MBS, low-cost", notes: ["Same market as MBB"] }),
  B("MUB", "muni", "US munis", "United States", "Dev. Americas", "iShares National Muni Bond ETF", "iShares", "ICE AMT-Free US National Municipal",
    { tag: "investment grade", notes: ["Tax-exempt state and local bonds; for a non-US holder the tax break is of no use"] }),
  B("VTEB", "muni", "US munis", "United States", "Dev. Americas", "Vanguard Tax-Exempt Bond ETF", "Vanguard", "S&P National AMT-Free Municipal Bond",
    { tag: "investment grade, low-cost", notes: ["Same market as MUB"] }),
  B("HYD", "muni", "US high-yield munis", "United States", "Dev. Americas", "VanEck High Yield Muni ETF", "VanEck", "ICE Broad High Yield Crossover Municipal",
    { tag: "high yield", notes: ["Lower-rated tax-exempt bonds"] }),
  // Preferreds and convertibles
  B("PFF", "hybrid", "US preferreds", "United States", "Dev. Americas", "iShares Preferred and Income Securities ETF", "iShares", "ICE Exchange-Listed Preferred & Hybrid Securities",
    { tag: "preferreds", notes: ["Preferred shares, mostly banks and insurers: long duration plus subordinated credit risk"] }),
  B("CWB", "hybrid", "US convertibles", "United States", "Dev. Americas", "SPDR Bloomberg Convertible Securities ETF", "SPDR (State Street)", "Bloomberg US Convertible Liquid Bond",
    { tag: "convertibles", notes: ["Convertible bonds: moves with the underlying shares, with a bond floor"] }),
  // International developed and global
  B("BNDX", "intl", "Intl bonds ex-US (hedged)", "World ex-US", "Dev. ex-US", "Vanguard Total International Bond ETF", "Vanguard", "Bloomberg Global Aggregate ex-USD Float Adjusted RIC Capped (USD Hedged)",
    { tag: "$-hedged", notes: ["Non-US investment-grade bonds, government and corporate, hedged to US dollars", "Return = foreign yields plus the hedge gain when US rates are higher"] }),
  B("IAGG", "intl", "Intl bonds ex-US (hedged)", "World ex-US", "Dev. ex-US", "iShares Core International Aggregate Bond ETF", "iShares", "Bloomberg Global Aggregate ex USD 10% Issuer Capped (USD Hedged)",
    { tag: "$-hedged", notes: ["Same idea as BNDX"] }),
  B("BWX", "intl", "Intl govt bonds (unhedged)", "World ex-US", "Dev. ex-US", "SPDR Bloomberg International Treasury Bond ETF", "SPDR (State Street)", "Bloomberg Global Treasury ex-US Capped",
    { tag: "unhedged", notes: ["Foreign government bonds in their own currencies: largely a bet against the dollar"] }),
  B("IGOV", "intl", "Intl govt bonds (unhedged)", "World ex-US", "Dev. ex-US", "iShares International Treasury Bond ETF", "iShares", "FTSE World Government Bond Index ex-US Capped",
    { tag: "unhedged", notes: ["Developed-market government bonds ex-US, in local currencies"] }),
  B("BNDW", "agg", "World aggregate", "World", "Global", "Vanguard Total World Bond ETF", "Vanguard", "BND + BNDX (non-US hedged)",
    { tag: "US + intl hedged", notes: ["US aggregate plus the hedged international aggregate in one fund"] }),
  // Emerging markets
  B("EMB", "em", "EM USD sovereign", "Emerging markets", "Global EM", "iShares J.P. Morgan USD Emerging Markets Bond ETF", "iShares", "J.P. Morgan EMBI Global Core",
    { tag: "USD, EMBI", notes: ["Dollar bonds of EM governments and state companies: Treasury yield plus EM sovereign spread"] }),
  B("VWOB", "em", "EM USD sovereign", "Emerging markets", "Global EM", "Vanguard Emerging Markets Government Bond ETF", "Vanguard", "Bloomberg USD EM Government RIC Capped",
    { tag: "USD, low-cost", notes: ["Same market as EMB"] }),
  B("PCY", "em", "EM USD sovereign", "Emerging markets", "Global EM", "Invesco Emerging Markets Sovereign Debt ETF", "Invesco", "DBIQ Emerging Market USD Liquid Balanced",
    { tag: "USD, equal country weights", notes: ["Countries at equal weight: more of the smaller, higher-yielding issuers"] }),
  B("CEMB", "em", "EM USD corporate", "Emerging markets", "Global EM", "iShares J.P. Morgan EM Corporate Bond ETF", "iShares", "J.P. Morgan CEMBI Broad Diversified Core",
    { tag: "USD corporates", notes: ["Dollar bonds of EM companies"] }),
  B("EMHY", "em", "EM USD high yield", "Emerging markets", "Global EM", "iShares J.P. Morgan EM High Yield Bond ETF", "iShares", "J.P. Morgan USD EM High Yield Diversified",
    { tag: "USD, high yield", notes: ["Sub-investment-grade EM dollar bonds, sovereign and corporate"] }),
  B("EMLC", "em", "EM local currency", "Emerging markets", "Global EM", "VanEck J.P. Morgan EM Local Currency Bond ETF", "VanEck", "J.P. Morgan GBI-EM Global Core",
    { tag: "local currency", notes: ["EM government bonds in their own currencies: local rates plus the currencies against the dollar"] }),
  B("LEMB", "em", "EM local currency", "Emerging markets", "Global EM", "iShares J.P. Morgan EM Local Currency Bond ETF", "iShares", "J.P. Morgan GBI-EM Global Diversified 15% Cap",
    { tag: "local currency", notes: ["Same market as EMLC"] }),
  B("EBND", "em", "EM local currency", "Emerging markets", "Global EM", "SPDR Bloomberg Emerging Markets Local Bond ETF", "SPDR (State Street)", "Bloomberg EM Local Currency Government Diversified",
    { tag: "local currency", notes: ["Same market as EMLC, Bloomberg index"] }),
  B("CBON", "em", "China govt & policy bank", "China", "EM Asia-Pac", "VanEck China Bond ETF", "VanEck", "ChinaBond China High Quality Bond",
    { tag: "onshore, CNY", notes: ["Onshore Chinese government, policy-bank and high-grade bonds in renminbi", "Small fund — check spreads"] }),
];
