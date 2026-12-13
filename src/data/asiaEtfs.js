// ═══════════════════════════════════════════════════════════════════════════════
// ASIA-LISTED ETFs — the 🌐 Countries tab's "Asia-listed" view
// ═══════════════════════════════════════════════════════════════════════════════
// A curated list of liquid, unleveraged equity and bond ETFs on the Singapore
// (SGX), Hong Kong (HKEX) and Tokyo (TSE) exchanges — tradable in Asian hours.
// Returns are in each fund's trading currency (the counter in `t`); other
// counters of the same fund are listed in `other`.
//
// Codes were checked by web search in Dec 2026 against exchange lists, issuer
// announcements and data sites. A code Yahoo can't price drops into "not
// shown" by itself, and each row's tooltip carries Yahoo's own name for the
// fund, so a code that has changed hands shows up at a glance.
//
// Fees (`er`, % a year): where a figure was found. src "exchange" = JPX's ETF
// list (PRIMARY; Japanese fees are before consumption tax); "3rd" = a data
// site (SECONDARY). Yahoo rarely returns a fee for Asian listings; null = none
// checked yet.
//
// Domicile (`dom`, src/data/domicile.js): by default the exchange's own
// country — the usual case for SGX, HKEX and TSE funds — overridden where the
// fund is constituted elsewhere: SPY's SGX and Tokyo lines are the US trust;
// 2821 is a Singapore unit trust (SSGA annual report); 3087 is Xtrackers'
// Luxembourg SICAV. N6M/O9P: Singapore unit trusts (BlackRock prospectus,
// June 2026). The view also carries London (src/data/londonFunds.js) and
// closed-end vehicles: S-REITs, business trusts and HK REITs (`s: "cef"`).

// t Yahoo symbol · code shown · xc exchange · ccy trading currency · c label ·
// r region · k type · n name · i issuer · x index · a asset · geo market ·
// dom domicile · s structure ("cef"; ETFs have none)
const HOME_DOM = { SGX: "SG", HKEX: "HK", TSE: "JP", LSE: "IE" };
export const A = (t, xc, ccy, c, r, k, n, i, x, extra = {}) =>
  ({ t, code: t.replace(/\.(SI|HK|T|L)$/, ""), xc, ccy, c, r, k, n, i, x, a: "equity", dom: HOME_DOM[xc], er: null, src: null, ...extra });
export const AB = (t, xc, ccy, c, geo, r, seg, n, i, x, extra = {}) => A(t, xc, ccy, c, r, seg, n, i, x, { a: "bond", geo, ...extra });
// SGX and HKEX closed-end vehicles: REITs and business trusts.
const AT = (t, xc, ccy, c, n, i, x, extra = {}) => A(t, xc, ccy, c, "Dev. Asia-Pac", "reit", n, i, x, { s: "cef", ...extra });

export const EXCHANGES = [
  { id: "SGX", label: "SGX", tip: "Singapore Exchange — trades 9:00–17:00 Singapore time." },
  { id: "HKEX", label: "HKEX", tip: "Hong Kong Exchange — trades 9:30–12:00 and 13:00–16:00 Hong Kong time." },
  { id: "TSE", label: "TSE", tip: "Tokyo Stock Exchange — trades 9:00–11:30 and 12:30–15:30 Tokyo time. Japan-domiciled funds: see the domicile note." },
  { id: "LSE", label: "LSE", tip: "London Stock Exchange — trades 8:00–16:30 London time (16:00–00:30 Singapore time in winter). Irish UCITS ETFs and closed-end funds." },
];

export const ASIA_ETFS = [
  // ── Singapore (SGX) · equity ──
  A("ES3.SI", "SGX", "SGD", "Singapore", "Dev. Asia-Pac", "core", "SPDR Straits Times Index ETF", "SPDR (State Street)", "Straits Times Index",
    { er: 0.28, src: "3rd", tag: "STI", notes: ["Singapore's 30 largest companies; the three banks are about half", "The largest SGX-listed ETF"] }),
  A("G3B.SI", "SGX", "SGD", "Singapore", "Dev. Asia-Pac", "alt", "Amova Singapore STI ETF", "Amova (formerly Nikko AM)", "Straits Times Index",
    { tag: "STI, second tracker", notes: ["Same index as ES3"] }),
  A("Q50.SI", "SGX", "SGD", "Singapore", "Dev. Asia-Pac", "small", "CGS Fullgoal Singapore Next 50 Active ETF", "CGS Fullgoal", "iEdge Singapore Next 50 (active)",
    { tag: "next 50, active", notes: ["The 50 Singapore companies below the STI, actively managed", "New in 2026 — check volume"] }),
  A("CLR.SI", "SGX", "SGD", "Singapore", "Dev. Asia-Pac", "sector", "Lion-Phillip S-REIT ETF", "Lion Global / Phillip", "Morningstar Singapore REIT Yield Focus",
    { er: 0.50, src: "3rd", tag: "S-REITs", notes: ["Singapore REITs, tilted to yield"] }),
  A("SRT.SI", "SGX", "SGD", "Singapore", "Dev. Asia-Pac", "sector", "CSOP iEdge S-REIT Leaders ETF", "CSOP", "iEdge S-REIT Leaders",
    { er: 0.50, src: "3rd", tag: "S-REITs", other: "SRU (USD)", notes: ["The largest, most liquid Singapore REITs"] }),
  A("CFA.SI", "SGX", "SGD", "Asia ex Japan REITs", "Asia-Pac ex Japan", "regional", "Amova-StraitsTrading Asia ex Japan REIT ETF", "Amova (formerly Nikko AM)", "FTSE EPRA Nareit Asia ex Japan Net Total Return REIT",
    { tag: "REITs, Asia ex Japan", other: "COI (USD)", notes: ["REITs across Singapore, Hong Kong, Australia and the rest of Asia ex Japan"] }),
  A("UPD.SI", "SGX", "SGD", "ASEAN", "Asia-Pac ex Japan", "regional", "UOBAM Ping An FTSE ASEAN Dividend Index ETF", "UOB Asset Management / Ping An", "FTSE ASEAN dividend",
    { tag: "ASEAN dividend", other: "UPU (USD)", notes: ["ASEAN dividend payers", "New in 2026 — check volume"] }),
  A("HST.SI", "SGX", "SGD", "China", "EM Asia-Pac", "sector", "Lion-OCBC Securities Hang Seng TECH ETF", "Lion Global / OCBC Securities", "Hang Seng TECH",
    { tag: "Hang Seng TECH", other: "HSS (USD)", notes: ["The 30 largest tech names listed in Hong Kong (Tencent, Alibaba, Meituan, Xiaomi …)"] }),
  A("S27.SI", "SGX", "USD", "United States", "Dev. Americas", "core", "SPDR S&P 500 ETF Trust (SGX line)", "SPDR (State Street)", "S&P 500",
    { dom: "US", tag: "S&P 500, USD", notes: ["SPY's Singapore line, traded in US dollars during Asian hours", "Still the US trust: US-situs for estate tax and 30% US withholding on dividends — CSPX or VUAA on the LSE are the Irish equivalents"] }),
  // ── Singapore (SGX) · bonds ──
  AB("A35.SI", "SGX", "SGD", "SGD govt bonds", "Singapore", "Dev. Asia-Pac", "govt", "ABF Singapore Bond Index Fund", "Nikko AM / Amova", "iBoxx ABF Singapore Bond",
    { er: 0.24, src: "3rd", tag: "SGS & quasi-govt", notes: ["Singapore government and statutory-board bonds", "The first bond ETF listed in Singapore"] }),
  AB("MBH.SI", "SGX", "SGD", "SGD corporate bonds", "Singapore", "Dev. Asia-Pac", "ig", "Amova SGD Investment Grade Corporate Bond ETF", "Amova (formerly Nikko AM)", "Bloomberg SGD Investment Grade Corporate Bond",
    { er: 0.26, src: "3rd", tag: "SGD IG", notes: ["Investment-grade SGD bonds of companies and statutory boards"] }),
  AB("SBO.SI", "SGX", "SGD", "Short-duration bonds", "Asia ex Japan", "Asia-Pac ex Japan", "ig", "LionGlobal Short Duration Bond Fund (Active ETF)", "Lion Global", "Actively managed",
    { tag: "short duration, active", other: "SBV (USD)", notes: ["Short-dated investment-grade Asian bonds, actively managed"] }),
  AB("N6M.SI", "SGX", "USD", "Asian USD credit", "Asia ex Japan", "Asia-Pac ex Japan", "ig", "iShares J.P. Morgan USD Asia Credit Bond ETF", "iShares", "J.P. Morgan Asia Credit Index Core",
    { tag: "USD, mostly IG", other: "QL2", notes: ["US-dollar bonds of Asian governments and companies, mostly investment grade"] }),
  AB("B96.SI", "SGX", "USD", "Asian USD credit", "Asia ex Japan", "Asia-Pac ex Japan", "ig", "Amova Asia Credit Index ETF", "Amova (formerly Nikko AM)", "Asia credit index",
    { tag: "USD", other: "B95 (SGD-hedged)", notes: ["Asian US-dollar credit", "New in 2026 — check volume"] }),
  AB("O9P.SI", "SGX", "USD", "Asian USD high yield", "Asia ex Japan", "Asia-Pac ex Japan", "hy", "iShares Bloomberg USD Asia High Yield Bond ETF", "iShares", "Bloomberg Asia USD High Yield Diversified Credit",
    { tag: "USD, high yield", other: "QL3", notes: ["Sub-investment-grade US-dollar bonds of Asian issuers; China property was a large weight in 2021–23"] }),
  AB("CYC.SI", "SGX", "SGD", "China govt bonds", "China", "EM Asia-Pac", "em", "ICBC CSOP FTSE Chinese Government Bond Index ETF", "ICBC CSOP", "FTSE Chinese Government Bond",
    { er: 0.26, src: "3rd", tag: "onshore CNY", notes: ["Chinese government bonds in renminbi, traded in Singapore dollars"] }),

  // ── Singapore (SGX) · closed-end: S-REITs and business trusts ──
  AT("C38U.SI", "SGX", "SGD", "Singapore", "CapitaLand Integrated Commercial Trust", "CapitaLand Investment", "Singapore malls and offices",
    { tag: "CICT · retail & office" }),
  AT("A17U.SI", "SGX", "SGD", "Singapore", "CapitaLand Ascendas REIT", "CapitaLand Investment", "Business parks, industrial and logistics (SG, US, Australia, UK/Europe)",
    { tag: "CLAR · industrial & business space" }),
  AT("ME8U.SI", "SGX", "SGD", "Singapore", "Mapletree Industrial Trust", "Mapletree", "Industrial and data centres (SG, North America, Japan)",
    { tag: "MIT · industrial & data centres" }),
  AT("AJBU.SI", "SGX", "SGD", "Singapore", "Keppel DC REIT", "Keppel", "Data centres (Asia-Pacific, Europe)",
    { tag: "Keppel DC · data centres" }),
  AT("M44U.SI", "SGX", "SGD", "Singapore", "Mapletree Logistics Trust", "Mapletree", "Logistics across Asia-Pacific",
    { tag: "MLT · Asia logistics" }),
  AT("BUOU.SI", "SGX", "SGD", "Singapore", "Frasers Logistics & Commercial Trust", "Frasers Property", "Logistics and offices (Australia, Europe, SG, UK)",
    { tag: "FLCT · logistics & commercial" }),
  AT("N2IU.SI", "SGX", "SGD", "Singapore", "Mapletree Pan Asia Commercial Trust", "Mapletree", "Offices and malls (SG, HK, China, Japan, Korea)",
    { tag: "MPACT · offices & malls" }),
  AT("J69U.SI", "SGX", "SGD", "Singapore", "Frasers Centrepoint Trust", "Frasers Property", "Singapore suburban malls",
    { tag: "FCT · suburban retail" }),
  AT("C2PU.SI", "SGX", "SGD", "Singapore", "Parkway Life REIT", "Parkway Life (IHH)", "Hospitals (SG) and nursing homes (Japan, France)",
    { tag: "PLife · healthcare property" }),
  AT("A7RU.SI", "SGX", "SGD", "Singapore", "Keppel Infrastructure Trust", "Keppel", "Business trust: utilities, energy and environmental infrastructure",
    { tag: "KIT · business trust, infrastructure" }),
  AT("CJLU.SI", "SGX", "SGD", "Singapore", "NetLink NBN Trust", "NetLink", "Business trust: Singapore's fibre network",
    { tag: "NetLink · business trust, fibre" }),

  // ── Hong Kong (HKEX) · equity ──
  A("2800.HK", "HKEX", "HKD", "Hong Kong", "Dev. Asia-Pac", "core", "Tracker Fund of Hong Kong", "State Street", "Hang Seng Index",
    { tag: "Hang Seng Index", notes: ["The Hang Seng Index; Hong Kong's most traded ETF", "Mostly China-based companies listed in Hong Kong"] }),
  A("2833.HK", "HKEX", "HKD", "Hong Kong", "Dev. Asia-Pac", "alt", "Hang Seng Index ETF", "Hang Seng Investment", "Hang Seng Index",
    { tag: "Hang Seng Index", notes: ["Same index as 2800"] }),
  A("3115.HK", "HKEX", "HKD", "Hong Kong", "Dev. Asia-Pac", "lowcost", "iShares Core Hang Seng Index ETF", "iShares", "Hang Seng Index",
    { tag: "Hang Seng Index", notes: ["Same index as 2800"] }),
  A("3037.HK", "HKEX", "HKD", "Hong Kong", "Dev. Asia-Pac", "lowcost", "CSOP Hang Seng Index ETF", "CSOP", "Hang Seng Index",
    { tag: "Hang Seng Index", notes: ["Same index as 2800"] }),
  A("3110.HK", "HKEX", "HKD", "Hong Kong", "Dev. Asia-Pac", "factor", "Global X Hang Seng High Dividend Yield ETF", "Global X (Mirae)", "Hang Seng High Dividend Yield",
    { tag: "high dividend", notes: ["The highest-yielding Hong Kong stocks: banks, utilities, telecoms, energy"] }),
  A("3031.HK", "HKEX", "HKD", "Hong Kong", "Dev. Asia-Pac", "factor", "Fullgoal Hang Seng HK High Dividend ETF", "Fullgoal", "Hang Seng SCHK High Dividend Low Volatility",
    { tag: "dividend + low volatility", other: "9031 (USD), 83031 (RMB)", notes: ["Hong Kong-listed high-yielders, filtered for low volatility", "Listed March 2026 — check volume. Hong Kong has no value or growth style ETF"] }),
  A("2828.HK", "HKEX", "HKD", "China", "EM Asia-Pac", "core", "Hang Seng China Enterprises Index ETF", "Hang Seng Investment", "Hang Seng China Enterprises",
    { tag: "H-shares (HSCEI)", notes: ["The 50 largest mainland Chinese companies listed in Hong Kong"] }),
  A("2801.HK", "HKEX", "HKD", "China", "EM Asia-Pac", "alt", "iShares Core MSCI China ETF", "iShares", "MSCI China",
    { tag: "MSCI China", other: "9801 (USD)", notes: ["Chinese companies across listings — Hong Kong, US ADRs and A-shares — the HK counterpart of MCHI"] }),
  A("3033.HK", "HKEX", "HKD", "China", "EM Asia-Pac", "sector", "CSOP Hang Seng TECH Index ETF", "CSOP", "Hang Seng TECH",
    { tag: "Hang Seng TECH", notes: ["The 30 largest tech names listed in Hong Kong", "The most traded of the three TECH trackers"] }),
  A("3067.HK", "HKEX", "HKD", "China", "EM Asia-Pac", "sector", "iShares Hang Seng TECH ETF", "iShares", "Hang Seng TECH",
    { tag: "Hang Seng TECH", notes: ["Same index as 3033"] }),
  A("3032.HK", "HKEX", "HKD", "China", "EM Asia-Pac", "sector", "Hang Seng TECH Index ETF", "Hang Seng Investment", "Hang Seng TECH",
    { tag: "Hang Seng TECH", notes: ["Same index as 3033"] }),
  A("2822.HK", "HKEX", "HKD", "China", "EM Asia-Pac", "onshore", "CSOP FTSE China A50 ETF", "CSOP", "FTSE China A50",
    { tag: "A50", other: "82822 (RMB)", notes: ["The 50 largest Shanghai and Shenzhen A-shares"] }),
  A("2823.HK", "HKEX", "HKD", "China", "EM Asia-Pac", "onshore", "iShares China A50 ETF", "iShares", "China A50",
    { tag: "A50", other: "82823 (RMB)", notes: ["The 50 largest A-shares — check the index in Yahoo's name below"] }),
  A("3188.HK", "HKEX", "HKD", "China", "EM Asia-Pac", "onshore", "ChinaAMC CSI 300 Index ETF", "ChinaAMC", "CSI 300",
    { tag: "CSI 300", other: "83188 (RMB)", notes: ["The 300 largest A-shares — the HK counterpart of ASHR"] }),
  A("2846.HK", "HKEX", "HKD", "China", "EM Asia-Pac", "onshore", "iShares Core CSI 300 ETF", "iShares", "CSI 300",
    { tag: "CSI 300", other: "82846 (RMB), 9846 (USD)", notes: ["Same index as 3188"] }),
  A("3010.HK", "HKEX", "HKD", "Asia ex Japan", "Asia-Pac ex Japan", "regional", "iShares Core MSCI AC Asia ex Japan ETF", "iShares", "MSCI AC Asia ex Japan",
    { tag: "MSCI AC Asia ex Japan", notes: ["Developed and emerging Asia less Japan — the HK counterpart of AAXJ"] }),
  A("2836.HK", "HKEX", "HKD", "India", "EM Asia-Pac", "core", "iShares Core S&P BSE SENSEX India ETF", "iShares", "S&P BSE SENSEX",
    { tag: "SENSEX", notes: ["India's 30 largest companies"] }),
  A("3087.HK", "HKEX", "HKD", "Vietnam", "Frontier", "core", "Xtrackers FTSE Vietnam Swap UCITS ETF (HK line)", "Xtrackers (DWS)", "FTSE Vietnam",
    { dom: "LU", tag: "FTSE Vietnam, swap", notes: ["A Luxembourg fund (Xtrackers SICAV)", "Vietnamese large caps through a swap (synthetic replication)"] }),
  A("2830.HK", "HKEX", "HKD", "Saudi Arabia", "EM MEA", "core", "CSOP Saudi Arabia ETF", "CSOP", "FTSE Saudi Arabia",
    { tag: "FTSE Saudi Arabia", other: "82830 (RMB), 9830 (USD)", notes: ["Saudi equities through a Hong Kong feeder"] }),
  A("2834.HK", "HKEX", "HKD", "United States", "Dev. Americas", "sector", "iShares NASDAQ 100 ETF", "iShares", "NASDAQ-100",
    { tag: "Nasdaq-100", other: "9834 (USD)", notes: ["The 100 largest non-financial Nasdaq names, traded in Hong Kong hours"] }),
  // ── Hong Kong (HKEX) · bonds ──
  AB("2821.HK", "HKEX", "USD", "Asian local govt bonds", "Asia ex Japan", "Asia-Pac ex Japan", "govt", "ABF Pan Asia Bond Index Fund", "State Street", "iBoxx ABF Pan-Asia",
    { dom: "SG", tag: "8 Asian markets, local ccy", notes: ["A Singapore unit trust, managed from Singapore", "Local-currency government bonds of China, Hong Kong, Indonesia, Korea, Malaysia, Philippines, Singapore and Thailand"] }),
  AB("2819.HK", "HKEX", "HKD", "HK govt bonds", "Hong Kong", "Dev. Asia-Pac", "govt", "ABF Hong Kong Bond Index Fund", "Hang Seng Investment", "iBoxx ABF Hong Kong",
    { tag: "HKD govt & quasi-govt", notes: ["Hong Kong government and quasi-government bonds", "Fee shown is the management fee (MoneyDJ)"], er: 0.22, src: "3rd" }),
  AB("3199.HK", "HKEX", "HKD", "China govt bonds", "China", "EM Asia-Pac", "em", "ICBC CSOP FTSE Chinese Government and Policy Bank Bond ETF", "ICBC CSOP", "FTSE Chinese Government and Policy Bank Bond",
    { tag: "onshore CNY", other: "83199 (RMB), 9199 (USD)", notes: ["Chinese government and policy-bank bonds in renminbi"] }),
  AB("3141.HK", "HKEX", "HKD", "Asian USD IG credit", "Asia ex Japan", "Asia-Pac ex Japan", "ig", "BMO Asia USD Investment Grade Bond ETF", "BMO", "Bloomberg Asia USD Investment Grade",
    { tag: "USD, IG", notes: ["Investment-grade US-dollar bonds of Asian issuers"] }),
  AB("3433.HK", "HKEX", "HKD", "US Treasuries 20y+", "United States", "Dev. Americas", "govt", "CSOP FTSE US Treasury 20+ Years Index ETF", "CSOP", "FTSE US Treasury 20+ Years",
    { tag: "20y+", notes: ["Long US Treasuries in Hong Kong hours — the HK counterpart of TLT"] }),
  AB("3053.HK", "HKEX", "HKD", "HKD money market", "Hong Kong", "Dev. Asia-Pac", "cash", "CSOP Hong Kong Dollar Money Market ETF", "CSOP", "HKD deposits and short paper",
    { tag: "HKD cash", notes: ["HKD deposits and short-dated paper: the yield tracks HIBOR"] }),
  AB("3096.HK", "HKEX", "HKD", "USD money market", "United States", "Dev. Americas", "cash", "CSOP US Dollar Money Market ETF", "CSOP", "USD deposits and short paper",
    { tag: "USD cash", other: "9096 (USD)", notes: ["USD deposits and short-dated paper, on the HKD counter"] }),

  // ── Hong Kong (HKEX) · closed-end: REITs ──
  AT("0823.HK", "HKEX", "HKD", "Hong Kong", "Link Real Estate Investment Trust", "Link Asset Management", "Malls and car parks (HK, mainland China, Australia, UK, Singapore)",
    { tag: "Link REIT · retail & car parks", notes: ["Asia's largest REIT by market value"] }),

  // ── Tokyo (TSE) · equity ──
  A("1306.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "core", "NEXT FUNDS TOPIX ETF", "Nomura AM", "TOPIX",
    { er: 0.0492, src: "exchange", tag: "TOPIX", notes: ["The broad Tokyo Prime market, cap-weighted", "Japan's largest ETF"] }),
  A("1348.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "lowcost", "MAXIS TOPIX ETF", "Mitsubishi UFJ AM", "TOPIX",
    { er: 0.06, src: "exchange", tag: "TOPIX", notes: ["Same index as 1306"] }),
  A("1475.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "lowcost", "iShares Core TOPIX ETF", "iShares (BlackRock Japan)", "TOPIX",
    { er: 0.045, src: "exchange", tag: "TOPIX", notes: ["Same index as 1306"] }),
  A("1321.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "large", "NEXT FUNDS Nikkei 225 ETF", "Nomura AM", "Nikkei 225",
    { tag: "Nikkei 225, price-weighted", notes: ["225 large caps weighted by share price — Fast Retailing, Tokyo Electron, Advantest and SoftBank Group weigh heavily"] }),
  A("1330.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "large", "Listed Index Fund 225", "Amova (formerly Nikko AM)", "Nikkei 225",
    { er: 0.072, src: "exchange", tag: "Nikkei 225", notes: ["Same index as 1321"] }),
  A("1329.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "large", "iShares Core Nikkei 225 ETF", "iShares (BlackRock Japan)", "Nikkei 225",
    { tag: "Nikkei 225", notes: ["Same index as 1321"] }),
  A("1591.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "factor", "NEXT FUNDS JPX-Nikkei Index 400 ETF", "Nomura AM", "JPX-Nikkei 400",
    { tag: "quality: ROE screen", notes: ["400 companies picked on ROE, operating profit and governance"] }),
  A("1489.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "factor", "NEXT FUNDS Nikkei 225 High Dividend Yield Stock 50 ETF", "Nomura AM", "Nikkei 225 High Dividend Yield Stock 50",
    { tag: "high dividend", notes: ["The 50 highest-yielding Nikkei 225 stocks: trading houses, banks, steel, shipping"] }),
  A("1577.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "factor", "NEXT FUNDS Nomura Japan Equity High Dividend 70 ETF", "Nomura AM", "Nomura Japan Equity High Dividend 70",
    { tag: "high dividend", notes: ["70 high-yielding Japanese stocks"] }),
  // Tokyo has no TOPIX Value or Growth ETF (Dec 2026); the factor funds listed are low volatility,
  // dividend and quality. Codes and names checked against Yahoo on 13 Dec 2026.
  A("1477.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "factor", "iShares MSCI Japan Minimum Volatility (ex-REITs) ETF", "iShares (BlackRock Japan)", "MSCI Japan Minimum Volatility (ex-REITs)",
    { er: 0.19, src: "exchange", tag: "minimum volatility", notes: ["Japanese stocks optimised for the lowest expected volatility: telecoms, rail, food, utilities"] }),
  A("1478.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "factor", "iShares MSCI Japan High Dividend ETF", "iShares (BlackRock Japan)", "MSCI Japan High Dividend Yield",
    { er: 0.19, src: "exchange", tag: "high dividend, quality-screened", notes: ["High-yielding Japanese stocks, screened out where the dividend looks unsustainable"] }),
  A("1399.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "factor", "Listed Index Fund MSCI Japan Equity High Dividend Low Volatility", "Amova (formerly Nikko AM)", "MSCI Japan High Dividend Low Volatility",
    { tag: "dividend + low volatility", notes: ["High yield and low volatility combined: the defensive income end of Japan"] }),
  A("2636.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "factor", "Global X MSCI Governance-Quality Japan ETF", "Global X Japan", "MSCI Japan Governance-Quality",
    { tag: "quality + governance", notes: ["MSCI quality scores (ROE, leverage, earnings stability) combined with governance scores"] }),
  A("2516.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "small", "NEXT FUNDS TSE Growth Market 250 ETF", "Nomura AM", "TSE Growth Market 250",
    { tag: "Growth market", notes: ["The 250 largest stocks on the TSE Growth market (ex-Mothers): young, domestic, loss-making in part"] }),
  A("1615.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "sector", "NEXT FUNDS TOPIX Banks ETF", "Nomura AM", "TOPIX Banks",
    { tag: "banks", notes: ["Japanese banks: the domestic play on BoJ rate rises"] }),
  A("1343.T", "TSE", "JPY", "Japan", "Dev. Asia-Pac", "sector", "NEXT FUNDS Tokyo Stock Exchange REIT Index ETF", "Nomura AM", "TSE REIT Index",
    { er: 0.155, src: "3rd", tag: "J-REITs", notes: ["Japanese REITs — offices, logistics, residential"] }),
  A("1309.T", "TSE", "JPY", "China", "EM Asia-Pac", "onshore", "NEXT FUNDS ChinaAMC SSE 50 ETF", "Nomura AM / ChinaAMC", "SSE 50",
    { tag: "SSE 50", notes: ["The 50 largest Shanghai A-shares"] }),
  A("1678.T", "TSE", "JPY", "India", "EM Asia-Pac", "core", "NEXT FUNDS Indian Stock Index Nifty 50 ETF", "Nomura AM", "Nifty 50",
    { er: 0.95, src: "3rd", tag: "Nifty 50", notes: ["India's 50 largest companies, in yen"] }),
  A("1557.T", "TSE", "JPY", "United States", "Dev. Americas", "core", "SPDR S&P 500 ETF Trust (TSE line)", "SPDR (State Street)", "S&P 500",
    { dom: "US", tag: "S&P 500", notes: ["SPY's Tokyo line: the S&P 500 in yen, so the yen's move against the dollar is in the return", "Still the US trust: US-situs for estate tax"] }),
  A("2558.T", "TSE", "JPY", "United States", "Dev. Americas", "lowcost", "MAXIS S&P 500 ETF", "Mitsubishi UFJ AM", "S&P 500",
    { tag: "S&P 500, unhedged", notes: ["The S&P 500 in yen, unhedged"] }),
  A("1655.T", "TSE", "JPY", "United States", "Dev. Americas", "lowcost", "iShares S&P 500 ETF", "iShares (BlackRock Japan)", "S&P 500",
    { tag: "S&P 500, unhedged", notes: ["The S&P 500 in yen, unhedged"] }),
  A("1545.T", "TSE", "JPY", "United States", "Dev. Americas", "sector", "NEXT FUNDS NASDAQ-100 ETF", "Nomura AM", "NASDAQ-100",
    { tag: "Nasdaq-100, unhedged", notes: ["The Nasdaq-100 in yen"] }),
  A("2631.T", "TSE", "JPY", "United States", "Dev. Americas", "sector", "MAXIS NASDAQ-100 ETF", "Mitsubishi UFJ AM", "NASDAQ-100",
    { tag: "Nasdaq-100, unhedged", notes: ["The Nasdaq-100 in yen"] }),
  A("2559.T", "TSE", "JPY", "World", "Global", "regional", "MAXIS All Country Equity ETF", "Mitsubishi UFJ AM", "MSCI ACWI (incl. Japan)",
    { tag: "MSCI ACWI", notes: ["Developed and emerging markets, Japan included, in yen"] }),
  A("1680.T", "TSE", "JPY", "Developed ex-Japan", "Dev. ex-US", "regional", "Listed Index Fund International Developed Country Equity (MSCI-KOKUSAI)", "Amova (formerly Nikko AM)", "MSCI Kokusai",
    { tag: "MSCI Kokusai", notes: ["Developed markets outside Japan (US about 70%), in yen"] }),
  A("1681.T", "TSE", "JPY", "Emerging markets", "Global EM", "regional", "Listed Index Fund International Emerging Country Equity", "Amova (formerly Nikko AM)", "MSCI Emerging Markets",
    { tag: "MSCI EM", notes: ["Emerging markets, in yen"] }),
  // ── Tokyo (TSE) · bonds ──
  AB("2510.T", "TSE", "JPY", "Japan bonds (all)", "Japan", "Dev. Asia-Pac", "agg", "NEXT FUNDS Japan Bond (NOMURA-BPI) ETF", "Nomura AM", "NOMURA-BPI Overall",
    { er: 0.07, src: "3rd", tag: "NOMURA-BPI", notes: ["The yen bond market: JGBs plus agency and corporate bonds", "Fee before consumption tax"] }),
  AB("2561.T", "TSE", "JPY", "JGBs", "Japan", "Dev. Asia-Pac", "govt", "iShares Core Japan Government Bond ETF", "iShares (BlackRock Japan)", "FTSE Japanese Government Bond",
    { er: 0.06, src: "3rd", tag: "JGBs", notes: ["Japanese government bonds across maturities: falls as the BoJ normalises", "Fee before consumption tax"] }),
  AB("2511.T", "TSE", "JPY", "World govt bonds ex-Japan", "World ex-Japan", "Global", "intl", "NEXT FUNDS Foreign Bond (FTSE WGBI ex-Japan, unhedged) ETF", "Nomura AM", "FTSE World Government Bond ex-Japan",
    { er: 0.12, src: "3rd", tag: "unhedged", notes: ["Developed government bonds outside Japan, in yen: mostly a bet against the yen", "Fee before consumption tax"] }),
  AB("2512.T", "TSE", "JPY", "World govt bonds ex-Japan", "World ex-Japan", "Global", "intl", "NEXT FUNDS Foreign Bond (FTSE WGBI ex-Japan, yen-hedged) ETF", "Nomura AM", "FTSE World Government Bond ex-Japan (JPY hedged)",
    { er: 0.12, src: "3rd", tag: "¥-hedged", notes: ["The same bonds hedged to yen: the hedge costs the gap between foreign and Japanese short rates", "Fee before consumption tax"] }),
  AB("1482.T", "TSE", "JPY", "US Treasuries 7–10y", "United States", "Dev. Americas", "govt", "iShares Core US Treasury 7-10 Year ETF (JPY Hedged)", "iShares (BlackRock Japan)", "FTSE US Treasury 7-10 Years (JPY hedged)",
    { er: 0.14, src: "3rd", tag: "¥-hedged", notes: ["10-year Treasuries hedged to yen", "Fee before consumption tax"] }),
  AB("2621.T", "TSE", "JPY", "US Treasuries 20y+", "United States", "Dev. Americas", "govt", "iShares 20+ Year US Treasury Bond JPY Hedged ETF", "iShares (BlackRock Japan)", "FTSE US Treasury 20+ Years (JPY hedged)",
    { er: 0.14, src: "3rd", tag: "¥-hedged", notes: ["Long Treasuries hedged to yen — the TLT trade for a yen investor", "Fee before consumption tax"] }),
  AB("1496.T", "TSE", "JPY", "US IG corporate", "United States", "Dev. Americas", "ig", "iShares USD Investment Grade Corporate Bond JPY Hedged ETF", "iShares (BlackRock Japan)", "iBoxx USD Liquid Investment Grade (JPY hedged)",
    { er: 0.28, src: "3rd", tag: "¥-hedged", notes: ["LQD's market hedged to yen", "Fee before consumption tax"] }),
  AB("1497.T", "TSE", "JPY", "US high yield", "United States", "Dev. Americas", "hy", "iShares USD High Yield Corporate Bond JPY Hedged ETF", "iShares (BlackRock Japan)", "iBoxx USD Liquid High Yield (JPY hedged)",
    { er: 0.58, src: "3rd", tag: "¥-hedged", notes: ["HYG's market hedged to yen", "Fee before consumption tax"] }),
];
