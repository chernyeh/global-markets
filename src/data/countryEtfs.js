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

export const REGIONS = [
  "Dev. Americas", "Dev. Europe", "Dev. Asia-Pac", "Dev. MEA",
  "EM Americas", "EM Europe", "EM Asia-Pac", "EM MEA", "Frontier", "Standalone",
];

export const TYPES = [
  { id: "core", label: "core", tip: "The standard country fund — Carson's set, mostly iShares MSCI, cap-weighted." },
  { id: "small", label: "small cap", tip: "Smaller companies in the same country — usually more domestic, less export- and index-heavyweight-driven." },
  { id: "large", label: "large cap", tip: "Only the largest names (e.g. FTSE China 50, Nifty 50, DAX)." },
  { id: "lowcost", label: "low-cost", tip: "Same country, cheaper tracker (Franklin FTSE, JPMorgan BetaBuilders, Vanguard) — usually a broader index at a fraction of the fee." },
  { id: "hedged", label: "FX-hedged", tip: "Currency hedged back to USD — the local-currency equity return without the FX move." },
  { id: "factor", label: "factor", tip: "Value, dividend, earnings-weighted or quality screens." },
  { id: "equal", label: "equal-weight", tip: "Every stock at the same weight — removes the pull of the index heavyweights." },
  { id: "onshore", label: "onshore A", tip: "Mainland China A-shares listed in Shanghai/Shenzhen, rather than offshore (Hong Kong/US) listings." },
  { id: "sector", label: "sector", tip: "One sector of the country (e.g. China internet)." },
  { id: "alt", label: "other index", tip: "A second issuer's country fund on a different index or weighting." },
];

// t ticker · c country · r region · k type · n fund name · i issuer · x index/what it holds · er fee · src fee source
const E = (t, c, r, k, n, i, x, er = null, src = null, extra = {}) => ({ t, c, r, k, n, i, x, er, src, ...extra });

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

  // ── Variants ──
  // Japan
  E("SCJ", "Japan", "Dev. Asia-Pac", "small", "iShares MSCI Japan Small-Cap ETF", "iShares", "MSCI Japan Small Cap", 0.50, "3rd"),
  E("DFJ", "Japan", "Dev. Asia-Pac", "small", "WisdomTree Japan SmallCap Dividend Fund", "WisdomTree", "WisdomTree Japan SmallCap Dividend (dividend-weighted)", 0.58, "3rd"),
  E("EWJE", "Japan", "Dev. Asia-Pac", "equal", "iShares MSCI Japan Equal Weighted ETF", "iShares", "MSCI Japan Equal Weighted — status unclear (one data site lists it as closed)"),
  E("EWJV", "Japan", "Dev. Asia-Pac", "factor", "iShares MSCI Japan Value ETF", "iShares", "MSCI Japan Value"),
  E("JPXN", "Japan", "Dev. Asia-Pac", "factor", "iShares JPX-Nikkei 400 ETF", "iShares", "JPX-Nikkei 400 (screens on ROE, operating profit and governance)"),
  E("DXJ", "Japan", "Dev. Asia-Pac", "hedged", "WisdomTree Japan Hedged Equity Fund", "WisdomTree", "WisdomTree Japan Hedged Equity (dividend payers, exporter tilt, yen hedged)"),
  E("HEWJ", "Japan", "Dev. Asia-Pac", "hedged", "iShares Currency Hedged MSCI Japan ETF", "iShares", "MSCI Japan 100% hedged to USD"),
  E("BBJP", "Japan", "Dev. Asia-Pac", "lowcost", "JPMorgan BetaBuilders Japan ETF", "JPMorgan", "Morningstar Japan Target Market Exposure"),
  E("FLJP", "Japan", "Dev. Asia-Pac", "lowcost", "Franklin FTSE Japan ETF", "Franklin", "FTSE Japan RIC Capped"),
  // China
  E("FXI", "China", "EM Asia-Pac", "large", "iShares China Large-Cap ETF", "iShares", "FTSE China 50 (Hong Kong-listed large caps)"),
  E("GXC", "China", "EM Asia-Pac", "alt", "SPDR S&P China ETF", "SPDR (State Street)", "S&P China BMI"),
  E("FLCH", "China", "EM Asia-Pac", "lowcost", "Franklin FTSE China ETF", "Franklin", "FTSE China RIC Capped"),
  E("ECNS", "China", "EM Asia-Pac", "small", "iShares MSCI China Small-Cap ETF", "iShares", "MSCI China Small Cap", 0.59, "3rd"),
  E("ASHR", "China", "EM Asia-Pac", "onshore", "Xtrackers Harvest CSI 300 China A-Shares ETF", "Xtrackers", "CSI 300 (Shanghai/Shenzhen A-shares)"),
  E("CNYA", "China", "EM Asia-Pac", "onshore", "iShares MSCI China A ETF", "iShares", "MSCI China A Inclusion"),
  E("KWEB", "China", "EM Asia-Pac", "sector", "KraneShares CSI China Internet ETF", "KraneShares", "CSI Overseas China Internet"),
  // India
  E("INDY", "India", "EM Asia-Pac", "large", "iShares India 50 ETF", "iShares", "Nifty 50"),
  E("SMIN", "India", "EM Asia-Pac", "small", "iShares MSCI India Small-Cap ETF", "iShares", "MSCI India Small Cap"),
  E("EPI", "India", "EM Asia-Pac", "factor", "WisdomTree India Earnings Fund", "WisdomTree", "WisdomTree India Earnings (earnings-weighted)"),
  E("FLIN", "India", "EM Asia-Pac", "lowcost", "Franklin FTSE India ETF", "Franklin", "FTSE India RIC Capped"),
  // Korea, Taiwan, Hong Kong
  E("FLKR", "South Korea", "EM Asia-Pac", "lowcost", "Franklin FTSE South Korea ETF", "Franklin", "FTSE South Korea RIC Capped"),
  E("FLTW", "Taiwan", "EM Asia-Pac", "lowcost", "Franklin FTSE Taiwan ETF", "Franklin", "FTSE Taiwan RIC Capped"),
  E("FLHK", "Hong Kong", "Dev. Asia-Pac", "lowcost", "Franklin FTSE Hong Kong ETF", "Franklin", "FTSE Hong Kong RIC Capped"),
  // Other Asia-Pac
  E("FLAU", "Australia", "Dev. Asia-Pac", "lowcost", "Franklin FTSE Australia ETF", "Franklin", "FTSE Australia RIC Capped"),
  E("IDX", "Indonesia", "EM Asia-Pac", "alt", "VanEck Indonesia Index ETF", "VanEck", "MarketVector Indonesia (incl. foreign-listed Indonesia-linked names)"),
  E("VNAM", "Vietnam", "Frontier", "alt", "Global X MSCI Vietnam ETF", "Global X", "MSCI Vietnam IMI Select 25/50", 0.51, "issuer"),
  // Europe
  E("EWUS", "United Kingdom", "Dev. Europe", "small", "iShares MSCI United Kingdom Small-Cap ETF", "iShares", "MSCI United Kingdom Small Cap", 0.59, "3rd"),
  E("FLGB", "United Kingdom", "Dev. Europe", "lowcost", "Franklin FTSE United Kingdom ETF", "Franklin", "FTSE UK RIC Capped"),
  E("EWGS", "Germany", "Dev. Europe", "small", "iShares MSCI Germany Small-Cap ETF", "iShares", "MSCI Germany Small Cap"),
  E("DAX", "Germany", "Dev. Europe", "large", "Global X DAX Germany ETF", "Global X", "DAX (40 largest)"),
  E("HEWG", "Germany", "Dev. Europe", "hedged", "iShares Currency Hedged MSCI Germany ETF", "iShares", "MSCI Germany 100% hedged to USD"),
  E("FLGR", "Germany", "Dev. Europe", "lowcost", "Franklin FTSE Germany ETF", "Franklin", "FTSE Germany RIC Capped"),
  E("FLSW", "Switzerland", "Dev. Europe", "lowcost", "Franklin FTSE Switzerland ETF", "Franklin", "FTSE Switzerland RIC Capped"),
  E("NORW", "Norway", "Dev. Europe", "alt", "Global X MSCI Norway ETF", "Global X", "MSCI Norway IMI 25/50"),
  // Middle East
  E("FLSA", "Saudi Arabia", "EM MEA", "lowcost", "Franklin FTSE Saudi Arabia ETF", "Franklin", "FTSE Saudi Arabia RIC Capped"),
  E("ISRA", "Israel", "Dev. MEA", "alt", "VanEck Israel ETF", "VanEck", "BlueStar Israel Global (incl. US-listed Israeli companies)"),
  // Americas
  E("EWZS", "Brazil", "EM Americas", "small", "iShares MSCI Brazil Small-Cap ETF", "iShares", "MSCI Brazil Small Cap", 0.59, "3rd"),
  E("FLBR", "Brazil", "EM Americas", "lowcost", "Franklin FTSE Brazil ETF", "Franklin", "FTSE Brazil RIC Capped"),
  E("FLMX", "Mexico", "EM Americas", "lowcost", "Franklin FTSE Mexico ETF", "Franklin", "FTSE Mexico RIC Capped"),
  E("FLCA", "Canada", "Dev. Americas", "lowcost", "Franklin FTSE Canada ETF", "Franklin", "FTSE Canada RIC Capped"),
  E("BBCA", "Canada", "Dev. Americas", "lowcost", "JPMorgan BetaBuilders Canada ETF", "JPMorgan", "Morningstar Canada Target Market Exposure"),
  // United States
  E("RSP", "United States", "Dev. Americas", "equal", "Invesco S&P 500 Equal Weight ETF", "Invesco", "S&P 500 Equal Weight"),
  E("IWM", "United States", "Dev. Americas", "small", "iShares Russell 2000 ETF", "iShares", "Russell 2000"),
  E("VOO", "United States", "Dev. Americas", "lowcost", "Vanguard S&P 500 ETF", "Vanguard", "S&P 500"),
];

export const FEE_SRC = {
  issuer: { label: "issuer page / fact sheet / shareholder report", tier: "PRIMARY" },
  "3rd": { label: "data site (not the issuer)", tier: "SECONDARY-reliable" },
  unverified: { label: "not confirmed this round", tier: "SECONDARY-unverified" },
};
