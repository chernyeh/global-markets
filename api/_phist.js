// Watchlist valuation history (/api/watch?kind=phist): each stock's trailing P/E and P/B, EV
// multiples, cash-flow and payout yields, tangible book and ROE over three to four years, rebuilt from Yahoo's reported accounts and weekly closes (src/stockValuation.js).
// Per stock: one fundamentals-timeseries request; weekly closes and exchange rates come in
// batches of up to 100 symbols; the v7 quote (Gloomberg's proxy) gives the unit check.

import { fetchYahooHistory, get } from "./macro.js";
import { fetchFundamentals } from "./_watchlist.js";
import { majorCurrency } from "../src/data/watchMarkets.js";
import { stockHistory } from "../src/stockValuation.js";

// Our key → Yahoo's line. Yahoo returns nothing for TotalRevenue, EBITDA or DilutedEPS here
// (checked 22 Dec 2026), hence OperatingRevenue and NormalizedEBITDA.
const FLOWS = { NI: "NetIncomeCommonStockholders", EBITDA: "NormalizedEBITDA", OP: "OperatingIncome", REV: "OperatingRevenue", FCF: "FreeCashFlow",
  DIV: "CommonStockDividendPaid", CDIV: "CashDividendsPaid", BB: "RepurchaseOfCapitalStock" };
const LEVELS = { SH: "OrdinarySharesNumber", EQ: "StockholdersEquity", TB: "TangibleBookValue", DEBT: "TotalDebt",
  CSTI: "CashCashEquivalentsAndShortTermInvestments", CASH: "CashAndCashEquivalents", MI: "MinorityInterest", PREF: "PreferredStock" };
const KEY = { quarterlyPeRatio: "YPE", quarterlyPbRatio: "YPB", quarterlyEnterprisesValueEBITDARatio: "YEV" };
for (const [k, n] of Object.entries({ ...FLOWS, ...LEVELS })) { KEY[`annual${n}`] = k; KEY[`quarterly${n}`] = `Q${k}`; }
for (const [k, n] of Object.entries(FLOWS)) KEY[`trailing${n}`] = `T${k}`;
const TYPES = Object.keys(KEY);

async function accounts(sym, signal) {
  const p2 = Math.floor(Date.now() / 1000), p1 = p2 - 6 * 365 * 86400;
  const url = `https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(sym)}?type=${TYPES.join(",")}&period1=${p1}&period2=${p2}`;
  const j = await (await get(url, { signal, timeoutMs: 9000, headers: { Accept: "application/json" } })).json();
  const rows = {};
  let fin = null;
  for (const res of j?.timeseries?.result || []) {
    const t = res.meta?.type?.[0];
    if (!KEY[t]) continue;
    rows[KEY[t]] = (res[t] || []).filter(x => x?.asOfDate && Number.isFinite(x.reportedValue?.raw))
      .map(x => { if (/NetIncome|Equity/.test(t)) fin = fin || x.currencyCode || null; return { d: x.asOfDate, v: x.reportedValue.raw, p: x.periodType || null }; });
  }
  return { rows, fin };
}

export async function stockHistories(symbols, signal) {
  const out = {}, errors = {};
  const [{ out: q }, acc] = await Promise.all([
    fetchFundamentals(symbols, signal),
    (async () => {
      const r = {};
      let i = 0;
      const worker = async () => {
        while (i < symbols.length) {
          const s = symbols[i++];
          try { r[s] = await accounts(s, signal); } catch (e) { r[s] = { error: e.name === "AbortError" ? "timeout" : e.message }; }
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      return r;
    })(),
  ]);
  // Trading currency (major units) and the accounts' currency → the exchange rates needed.
  const meta = {};
  for (const s of symbols) {
    const { ccy, div } = majorCurrency(q[s]?.ccy);
    const fin = acc[s]?.fin || q[s]?.fcy || ccy;
    meta[s] = { ccy, div, fin, fx: ccy && fin && fin !== ccy ? `${fin}${ccy}=X` : null };
  }
  const ids = [...new Set([...symbols, ...symbols.map(s => meta[s].fx).filter(Boolean)])];
  const w = { series: {}, errors: {} };
  for (let i = 0; i < ids.length; i += 100) {
    const r = await fetchYahooHistory(ids.slice(i, i + 100), signal);
    Object.assign(w.series, r.series || {}); Object.assign(w.errors, r.errors || {});
  }
  for (const s of symbols) {
    const a = acc[s], m = meta[s];
    if (!a || a.error) { errors[s] = a?.error || "no accounts"; continue; }
    const ser = w.series[s];
    if (!ser?.points?.length) { errors[s] = w.errors[s] || "no weekly prices"; continue; }
    const div = majorCurrency(ser.currency || q[s]?.ccy).div;
    const prices = ser.points.filter(p => p[1] > 0).map(p => [p[0], p[1] / div]);
    const fx = m.fx ? (w.series[m.fx]?.points || []).filter(p => p[1] > 0) : null;
    if (m.fx && !fx.length) { errors[s] = `no ${m.fin}→${m.ccy} rate`; continue; }
    const quote = q[s] ? { eps: q[s].eps, pe: q[s].pe, px: q[s].px != null ? q[s].px / m.div : null, mcap: q[s].mcap } : null;
    const yq = { pe: a.rows.YPE || [], pb: a.rows.YPB || [], ev: a.rows.YEV || [] };
    const h = stockHistory({ rows: a.rows, prices, fx, quote, yq });
    if (h) out[s] = { ...h, ccy: m.ccy, fin: m.fin };
    else errors[s] = "no earnings or book figures";
  }
  return { out, errors };
}
