// ═══════════════════════════════════════════════════════════════════════════════
// LONDON-LISTED FUNDS — the 🌐 Countries tab's "For SG investors" view (LSE)
// ═══════════════════════════════════════════════════════════════════════════════
// What a Singapore investor buys in London:
//  · ETFs: Irish-domiciled (IE) UCITS funds on their US-dollar lines — 15%
//    US dividend withholding inside the fund instead of 30%, nothing withheld
//    on the way out, and outside the US estate-tax net. Accumulating (Acc)
//    share classes reinvest inside the fund: no cash drag, no FX on each payout.
//  · Closed-end funds (investment companies): Guernsey (GG) and Jersey (JE)
//    funds are not UK-situs; UK-incorporated (GB) investment trusts are, and
//    count toward the £325k UK inheritance-tax nil-rate band
//    (src/data/domicile.js).
//
// Tickers checked against Yahoo on 10 Dec 2026 (Yahoo's own name shows in each
// row's tooltip). Domicile: ISIN prefix / place of incorporation — checked
// against issuer or AIC pages for HFEL (JE00B1GXH751) and FSFL (JE00BD3QJR55);
// the rest from the funds' legal names and known incorporation, SECONDARY.
// Fees: only where well known; src "unverified" = not confirmed this round.
// LSE trusts' discounts to NAV are not on Yahoo: see the AIC (theaic.co.uk).

import { A, AB } from "./asiaEtfs.js";

const L = (t, ccy, c, r, k, n, i, x, extra = {}) => A(t, "LSE", ccy, c, r, k, n, i, x, extra);
const LB = (t, ccy, c, geo, r, seg, n, i, x, extra = {}) => AB(t, "LSE", ccy, c, geo, r, seg, n, i, x, extra);
// Closed-end: dom is GB, GG or JE.
const LC = (t, dom, c, r, k, n, i, x, extra = {}) => L(t, "GBP", c, r, k, n, i, x, { s: "cef", dom, ...extra });
const LCB = (t, dom, c, geo, r, seg, n, i, x, extra = {}) => LB(t, "GBP", c, geo, r, seg, n, i, x, { s: "cef", dom, ...extra });

export const LSE_FUNDS = [
  // ── ETFs · equity (Ireland) ──
  L("VWRA.L", "USD", "World", "Global", "regional", "Vanguard FTSE All-World UCITS ETF (USD Acc)", "Vanguard", "FTSE All-World",
    { tag: "FTSE All-World · Acc", notes: ["Developed and emerging markets, large and mid caps"] }),
  L("VWRD.L", "USD", "World", "Global", "regional", "Vanguard FTSE All-World UCITS ETF (USD Dist)", "Vanguard", "FTSE All-World",
    { tag: "FTSE All-World · Dist", notes: ["Same fund as VWRA, paying dividends out quarterly"] }),
  L("ISAC.L", "USD", "World", "Global", "regional", "iShares MSCI ACWI UCITS ETF (USD Acc)", "iShares", "MSCI ACWI",
    { tag: "MSCI ACWI · Acc", notes: ["Developed and emerging markets (MSCI)"] }),
  L("IWDA.L", "USD", "World", "Global", "regional", "iShares Core MSCI World UCITS ETF (USD Acc)", "iShares", "MSCI World",
    { er: 0.20, src: "unverified", tag: "MSCI World · Acc", notes: ["Developed markets only; the US is about 70%"] }),
  L("XDWD.L", "USD", "World", "Global", "regional", "Xtrackers MSCI World UCITS ETF 1C", "Xtrackers (DWS)", "MSCI World",
    { tag: "MSCI World · Acc", notes: ["Same index as IWDA"] }),
  L("WSML.L", "USD", "World", "Global", "small", "iShares MSCI World Small Cap UCITS ETF (USD Acc)", "iShares", "MSCI World Small Cap",
    { tag: "world small cap · Acc" }),
  L("CSPX.L", "USD", "United States", "Dev. Americas", "core", "iShares Core S&P 500 UCITS ETF (USD Acc)", "iShares", "S&P 500",
    { er: 0.07, src: "unverified", tag: "S&P 500 · Acc, physical", notes: ["Holds the shares: 15% US withholding on dividends inside the fund (US–Ireland treaty)"] }),
  L("VUAA.L", "USD", "United States", "Dev. Americas", "lowcost", "Vanguard S&P 500 UCITS ETF (USD Acc)", "Vanguard", "S&P 500",
    { er: 0.07, src: "unverified", tag: "S&P 500 · Acc, physical", notes: ["Same index as CSPX"] }),
  L("VUSD.L", "USD", "United States", "Dev. Americas", "alt", "Vanguard S&P 500 UCITS ETF (USD Dist)", "Vanguard", "S&P 500",
    { tag: "S&P 500 · Dist", notes: ["Same fund as VUAA, paying dividends out quarterly"] }),
  L("SPXS.L", "USD", "United States", "Dev. Americas", "alt", "Invesco S&P 500 UCITS ETF (USD Acc)", "Invesco", "S&P 500 (swap)",
    { er: 0.05, src: "unverified", tag: "S&P 500 · Acc, swap", notes: [
      "Synthetic: holds a basket of shares and swaps its return for the S&P 500's total return",
      "The swap pays the index dividends with no US withholding (the S&P 500 is a qualified index under the IRC §871(m) rules) — roughly 0.15–0.2 points a year more than a physical fund at today's yield",
      "Adds counterparty risk on the swap banks (collateralised, capped by UCITS rules)"] }),
  L("CNDX.L", "USD", "United States", "Dev. Americas", "sector", "iShares NASDAQ 100 UCITS ETF (USD Acc)", "iShares", "NASDAQ-100",
    { tag: "Nasdaq-100 · Acc" }),
  L("USSC.L", "USD", "United States", "Dev. Americas", "small", "SPDR MSCI USA Small Cap Value Weighted UCITS ETF (USD Acc)", "SPDR (State Street)", "MSCI USA Small Cap Value Weighted",
    { tag: "US small cap value · Acc" }),
  L("EIMI.L", "USD", "Emerging markets", "Global EM", "regional", "iShares Core MSCI EM IMI UCITS ETF (USD Acc)", "iShares", "MSCI EM IMI",
    { er: 0.18, src: "unverified", tag: "MSCI EM IMI · Acc", notes: ["Emerging markets including small caps"] }),
  L("VFEA.L", "USD", "Emerging markets", "Global EM", "regional", "Vanguard FTSE Emerging Markets UCITS ETF (USD Acc)", "Vanguard", "FTSE Emerging",
    { tag: "FTSE EM · Acc", notes: ["FTSE counts Korea as developed, so it is left out"] }),
  L("CPXJ.L", "USD", "Pacific ex Japan", "Dev. Asia-Pac", "regional", "iShares Core MSCI Pacific ex-Japan UCITS ETF (USD Acc)", "iShares", "MSCI Pacific ex Japan",
    { tag: "Australia, HK, SG, NZ · Acc", zones: ["Asia-Pac ex Japan"], notes: ["Developed Asia-Pacific less Japan; Australia is the largest weight"] }),
  L("IJPA.L", "USD", "Japan", "Dev. Asia-Pac", "core", "iShares Core MSCI Japan IMI UCITS ETF (USD Acc)", "iShares", "MSCI Japan IMI",
    { tag: "MSCI Japan IMI · Acc", notes: ["The Irish way into Japan: no Japanese inheritance tax on the fund's units (Japan still withholds on the dividends the fund receives)"] }),
  L("VJPA.L", "USD", "Japan", "Dev. Asia-Pac", "lowcost", "Vanguard FTSE Japan UCITS ETF (USD Acc)", "Vanguard", "FTSE Japan",
    { tag: "FTSE Japan · Acc" }),
  L("NDIA.L", "USD", "India", "EM Asia-Pac", "core", "iShares MSCI India UCITS ETF (USD Acc)", "iShares", "MSCI India",
    { tag: "MSCI India · Acc" }),
  // ── ETFs · bonds (Ireland) ──
  LB("IB01.L", "USD", "US T-bills", "United States", "Dev. Americas", "govt", "iShares $ Treasury Bond 0-1yr UCITS ETF (USD Acc)", "iShares", "ICE US Treasury Short Bond",
    { er: 0.07, src: "unverified", tag: "0–1 year · Acc", notes: ["Near-cash in US dollars: the Irish counterpart of SGOV"] }),
  LB("IBTA.L", "USD", "US Treasuries 1–3y", "United States", "Dev. Americas", "govt", "iShares $ Treasury Bond 1-3yr UCITS ETF (USD Acc)", "iShares", "ICE US Treasury 1-3 Year",
    { tag: "1–3 years · Acc" }),
  LB("CBU0.L", "USD", "US Treasuries 7–10y", "United States", "Dev. Americas", "govt", "iShares $ Treasury Bond 7-10yr UCITS ETF (USD Acc)", "iShares", "ICE US Treasury 7-10 Year",
    { tag: "7–10 years · Acc" }),
  LB("DTLA.L", "USD", "US Treasuries 20y+", "United States", "Dev. Americas", "govt", "iShares $ Treasury Bond 20+yr UCITS ETF (USD Acc)", "iShares", "ICE US Treasury 20+ Year",
    { tag: "20y+ · Acc", notes: ["The Irish counterpart of TLT"] }),
  LB("IDTL.L", "USD", "US Treasuries 20y+", "United States", "Dev. Americas", "govt", "iShares $ Treasury Bond 20+yr UCITS ETF (USD Dist)", "iShares", "ICE US Treasury 20+ Year",
    { tag: "20y+ · Dist" }),
  LB("LQDA.L", "USD", "US IG corporate", "United States", "Dev. Americas", "ig", "iShares $ Corp Bond UCITS ETF (USD Acc)", "iShares", "Markit iBoxx USD Liquid Investment Grade",
    { tag: "USD IG · Acc", notes: ["The Irish counterpart of LQD"] }),
  LB("IHYA.L", "USD", "US high yield", "United States", "Dev. Americas", "hy", "iShares $ High Yield Corp Bond UCITS ETF (USD Acc)", "iShares", "Markit iBoxx USD Liquid High Yield Capped",
    { tag: "USD HY · Acc", notes: ["The Irish counterpart of HYG"] }),
  LB("AGGU.L", "USD", "Global aggregate (USD-hedged)", "World", "Global", "agg", "iShares Core Global Aggregate Bond UCITS ETF (USD Hedged Acc)", "iShares", "Bloomberg Global Aggregate (USD hedged)",
    { er: 0.10, src: "unverified", tag: "hedged to USD · Acc" }),
  LB("VAGU.L", "USD", "Global aggregate (USD-hedged)", "World", "Global", "agg", "Vanguard Global Aggregate Bond UCITS ETF (USD Hedged Acc)", "Vanguard", "Bloomberg Global Aggregate Float Adjusted (USD hedged)",
    { tag: "hedged to USD · Acc" }),
  LB("IEMB.L", "USD", "EM USD sovereign", "Emerging markets", "Global EM", "em", "iShares J.P. Morgan $ EM Bond UCITS ETF (USD Dist)", "iShares", "J.P. Morgan EMBI Global Core",
    { tag: "EM USD · Dist", notes: ["The Irish counterpart of EMB"] }),

  // ── Closed-end funds · UK-incorporated (GB): UK-situs for inheritance tax ──
  LC("SMT.L", "GB", "World", "Global", "cefcore", "Scottish Mortgage Investment Trust", "Baillie Gifford", "Global growth, part unlisted",
    { tag: "Scottish Mortgage · global growth" }),
  LC("FCIT.L", "GB", "World", "Global", "cefcore", "F&C Investment Trust", "Columbia Threadneedle", "Global equities, multi-manager, some private equity",
    { tag: "F&C · global, since 1868" }),
  LC("ALW.L", "GB", "World", "Global", "cefcore", "Alliance Witan", "WTW (multi-manager)", "Global equities, several managers",
    { tag: "Alliance Witan · multi-manager" }),
  LC("MNKS.L", "GB", "World", "Global", "cefcore", "Monks Investment Trust", "Baillie Gifford", "Global growth",
    { tag: "Monks · global growth" }),
  LC("JGGI.L", "GB", "World", "Global", "cefcore", "JPMorgan Global Growth & Income", "J.P. Morgan AM", "Global equities, income paid partly from capital",
    { tag: "JPMorgan · global growth & income" }),
  LC("MYI.L", "GB", "World", "Global", "cefcore", "Murray International Trust", "Aberdeen", "Global equity income, some EM debt",
    { tag: "Murray International · global income" }),
  LC("CTY.L", "GB", "United Kingdom", "Dev. Europe", "cefcore", "City of London Investment Trust", "Janus Henderson", "UK equity income",
    { tag: "City of London · UK income" }),
  LC("RCP.L", "GB", "World", "Global", "multi", "RIT Capital Partners", "J. Rothschild Capital Management", "Listed and private equity, funds, hedges",
    { tag: "RIT · multi-asset" }),
  LC("PNL.L", "GB", "World", "Global", "multi", "Personal Assets Trust", "Troy Asset Management", "Equities, Treasuries/TIPS, gold — capital preservation",
    { tag: "Personal Assets · wealth preservation" }),
  LC("PCT.L", "GB", "World", "Global", "cefsector", "Polar Capital Technology Trust", "Polar Capital", "Global technology",
    { tag: "Polar · technology" }),
  LC("WWH.L", "GB", "World", "Global", "cefsector", "Worldwide Healthcare Trust", "Frostrow / OrbiMed", "Global healthcare and biotech",
    { tag: "Worldwide Healthcare" }),
  LC("BRWM.L", "GB", "World", "Global", "cefsector", "BlackRock World Mining Trust", "BlackRock", "Global miners",
    { tag: "BlackRock · mining" }),
  LC("TEM.L", "GB", "Emerging markets", "Global EM", "cefcountry", "Templeton Emerging Markets Investment Trust", "Franklin Templeton", "Emerging-market equities",
    { tag: "TEMIT · EM equity" }),
  LC("FCSS.L", "GB", "China", "EM Asia-Pac", "cefcountry", "Fidelity China Special Situations", "Fidelity", "Chinese equities, geared, some unlisted",
    { tag: "Fidelity · China" }),
  LC("BGFD.L", "GB", "Japan", "Dev. Asia-Pac", "cefcountry", "Baillie Gifford Japan Trust", "Baillie Gifford", "Japanese growth, small and mid caps",
    { tag: "Baillie Gifford · Japan" }),
  LC("HICL.L", "GB", "UK & Europe", "Dev. Europe", "infra", "HICL Infrastructure", "InfraRed Capital", "Core infrastructure: PPP, regulated utilities",
    { tag: "HICL · core infrastructure" }),
  LC("UKW.L", "GB", "United Kingdom", "Dev. Europe", "infra", "Greencoat UK Wind", "Schroders Greencoat", "UK wind farms",
    { tag: "Greencoat · UK wind" }),
  LC("PIN.L", "GB", "World", "Global", "pe", "Pantheon International", "Pantheon", "Private-equity funds and co-investments",
    { tag: "Pantheon · PE fund of funds" }),
  LC("HGT.L", "GB", "UK & Europe", "Dev. Europe", "pe", "HgCapital Trust", "Hg", "European software and services buyouts",
    { tag: "Hg · software buyouts" }),
  // ── Closed-end funds · Guernsey (GG) and Jersey (JE): not UK-situs ──
  LC("PSH.L", "GG", "United States", "Dev. Americas", "cefcore", "Pershing Square Holdings", "Pershing Square (Bill Ackman)", "Concentrated, mostly US large caps",
    { tag: "Pershing Square · concentrated", other: "PSHD (USD)", notes: ["A dozen or so large, mostly US companies", "A Guernsey fund pays 30% on the US dividends it receives (no treaty) — small here: low-yield holdings"] }),
  LC("HVPE.L", "GG", "World", "Global", "pe", "HarbourVest Global Private Equity", "HarbourVest", "Private-equity funds, secondaries and co-investments",
    { tag: "HarbourVest · PE fund of funds" }),
  LC("NBPE.L", "GG", "United States", "Dev. Americas", "pe", "NB Private Equity Partners", "Neuberger Berman", "Direct private-equity co-investments, mostly US",
    { tag: "NB · PE co-investments" }),
  LC("INPP.L", "GG", "UK & Europe", "Dev. Europe", "infra", "International Public Partnerships", "Amber Infrastructure", "PPP and regulated infrastructure",
    { tag: "INPP · public infrastructure" }),
  LC("TRIG.L", "GG", "UK & Europe", "Dev. Europe", "infra", "The Renewables Infrastructure Group", "InfraRed Capital", "Wind, solar and storage",
    { tag: "TRIG · renewables" }),
  LC("3IN.L", "JE", "UK & Europe", "Dev. Europe", "infra", "3i Infrastructure", "3i", "Economic infrastructure: utilities, transport, data",
    { tag: "3i Infrastructure" }),
  LC("FSFL.L", "JE", "United Kingdom", "Dev. Europe", "infra", "Foresight Solar Fund", "Foresight Group", "Solar farms and storage (UK, Australia)",
    { tag: "Foresight · solar" }),
  LC("HFEL.L", "JE", "Asia ex Japan", "Asia-Pac ex Japan", "cefcountry", "Henderson Far East Income", "Janus Henderson", "Asia-Pacific equity income",
    { tag: "Henderson · Asia income" }),
  LC("FEML.L", "GG", "Emerging markets", "Global EM", "cefcountry", "Fidelity Emerging Markets", "Fidelity", "Emerging-market equities, long/short",
    { tag: "Fidelity · EM equity" }),
  LC("VOF.L", "GG", "Vietnam", "Frontier", "cefcountry", "VinaCapital Vietnam Opportunity Fund", "VinaCapital", "Vietnamese listed and private companies",
    { tag: "VinaCapital · Vietnam" }),
  LC("RICA.L", "GG", "World", "Global", "multi", "Ruffer Investment Company", "Ruffer", "Multi-asset, capital preservation",
    { tag: "Ruffer · wealth preservation" }),
  LC("BHMG.L", "GG", "World", "Global", "multi", "BH Macro", "Brevan Howard", "Global macro hedge fund",
    { tag: "BH Macro · macro hedge fund" }),
  LCB("TFIF.L", "GG", "European ABS", "Europe", "Dev. Europe", "float", "TwentyFour Income Fund", "TwentyFour (Vontobel)", "UK and European asset-backed securities",
    { tag: "TwentyFour · ABS, floating" }),
  LCB("SEQI.L", "GG", "Infrastructure debt", "World", "Global", "multisector", "Sequoia Economic Infrastructure Income Fund", "Sequoia Investment Management", "Private infrastructure loans",
    { tag: "Sequoia · infrastructure loans" }),
  LCB("GCP.L", "JE", "Infrastructure debt", "United Kingdom", "Dev. Europe", "multisector", "GCP Infrastructure Investments", "Gravis Capital", "UK infrastructure loans",
    { tag: "GCP · UK infrastructure loans" }),
];
