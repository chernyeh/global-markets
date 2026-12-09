// ═══════════════════════════════════════════════════════════════════════════════
// Net cash as a share of market cap — both Watchlist views (Names and Screen)
// ═══════════════════════════════════════════════════════════════════════════════
// Net cash = cash and short-term investments (cash alone where Yahoo has no
// short-term investments line) less total debt, from the latest balance sheet
// Yahoo carries — the interim one (quarter in Japan, the US and the UK; half-year
// in Australia and Hong Kong) when it is newer than the year-end. Total debt is
// Yahoo's figure, which includes lease liabilities where the company reports them.
// The balance sheet is in the reporting currency (USD for BHP and BP, CNY for
// Tencent) and market cap in the trading currency's main unit (Yahoo gives BP's
// in pounds though the price is in pence), so net cash is converted at the
// Macro tab's latest FX before dividing. Not shown for banks, insurers and other
// financials (deposits and float are the business) or for funds.
// Pure: no React, no fetch.

import { majorCurrency } from "./data/watchMarkets.js";
import { FINANCIAL_SECTORS } from "./data/radarExposures.js";

const ok = v => v !== null && v !== undefined && Number.isFinite(v);

// USD for one unit of each currency, from the Macro tab's series (S = m.series).
export function usdRates(S) {
  const last = id => (ok(S?.[id]?.last) && S[id].last > 0 ? S[id].last : null);
  const inv = id => (last(id) ? 1 / last(id) : null);
  const r = { USD: 1, EUR: last("eurusd"), GBP: last("gbpusd"), AUD: last("audusd"), NZD: last("nzdusd"),
    JPY: inv("usdjpy"), SGD: inv("usdsgd"), CNY: inv("usdcnh"), INR: inv("usdinr"), IDR: inv("usdidr"), THB: inv("usdthb"),
    CAD: inv("usdcad"), BRL: inv("usdbrl"), SEK: inv("usdsek"), CHF: inv("usdchf"), KRW: inv("usdkrw"), NOK: inv("usdnok") };
  // Through the SGD crosses (units per 1 SGD) for the rest, and as a fallback.
  if (r.SGD) for (const q of ["eur", "gbp", "jpy", "cny", "hkd", "aud", "myr", "thb", "idr", "php", "inr", "krw", "twd"]) {
    const x = last(`sgd${q}`), k = q.toUpperCase();
    if (!r[k] && x) r[k] = r.SGD / x;
  }
  r.CNH = r.CNY;
  return Object.fromEntries(Object.entries(r).filter(([, v]) => ok(v) && v > 0));
}

export function fxConvert(amount, from, to, rates) {
  if (!ok(amount)) return null;
  if (!from || !to || from === to) return amount;
  const a = rates?.[from], b = rates?.[to];
  return a && b ? (amount * a) / b : null;
}

// rows: the balance-sheet endpoint's { TotalDebt: [{d, v}], QTotalDebt: [...], … }.
// → the latest date with both debt and cash: { d, debt, cash, cashKind, interim }.
export function latestBalance(rows) {
  if (!rows) return null;
  const at = {};
  const put = (key, field, interim) => (rows[key] || []).forEach(x => {
    if (!x?.d || !ok(x.v)) return;
    const e = (at[x.d] ||= { d: x.d, interim: false });
    if (e[field] === undefined) e[field] = x.v;
    if (interim) e.interim = true;
  });
  for (const [pre, interim] of [["", false], ["Q", true]]) {
    put(`${pre}TotalDebt`, "debt", interim);
    put(`${pre}CashCashEquivalentsAndShortTermInvestments`, "cashSti", interim);
    put(`${pre}CashAndCashEquivalents`, "cashOnly", interim);
    put(`${pre}TotalLiabilitiesNetMinorityInterest`, "liab", interim);
  }
  // Yahoo leaves the debt line out altogether for a company with no borrowings (Nintendo): where no
  // period has one but the balance sheet exists (total liabilities), debt is taken as nil.
  const noDebtLine = !(rows.TotalDebt?.length || rows.QTotalDebt?.length);
  const dates = Object.keys(at).sort().reverse();
  for (const d of dates) {
    const e = at[d];
    const cash = ok(e.cashSti) ? e.cashSti : ok(e.cashOnly) ? e.cashOnly : null;
    const debtNil = !ok(e.debt) && noDebtLine && ok(e.liab);
    if ((ok(e.debt) || debtNil) && ok(cash)) {
      return { d, debt: debtNil ? 0 : e.debt, debtNil, cash, cashKind: ok(e.cashSti) ? "cash and short-term investments" : "cash", interim: e.interim };
    }
  }
  return null;
}

export const isFinancial = (sec, yahooSec) =>
  FINANCIAL_SECTORS.has(sec) || /^(banking|banks?\b|financ|insurance)/i.test(sec || "") || yahooSec === "Financial Services";

// bs: { rows, ccy } (reporting currency); f: valuations ({ mcap, ccy, sec, type }).
// → { status: "cash" | "debt" | "na", pct (net ÷ market cap, %), net (trading currency), … , why }
export function netCashView(bs, f, rates, sec) {
  if (f?.type && f.type !== "EQUITY") return { status: "na", why: "a fund, not a company" };
  if (isFinancial(sec, f?.sec)) return { status: "na", why: "a financial — net cash doesn't measure its balance sheet" };
  if (!bs) return { status: "na", why: "balance sheet not loaded" };
  const b = latestBalance(bs.rows);
  if (!b) return { status: "na", why: "Yahoo has no debt and cash figures for it" };
  const net = b.cash - b.debt;
  const ccy = majorCurrency(f?.ccy).ccy, fin = bs.ccy || ccy;
  if (!ok(f?.mcap) || f.mcap <= 0 || !ccy) return { status: "na", why: "no market cap", ...b, net: null, netFin: net, finCcy: fin };
  const netQ = fxConvert(net, fin, ccy, rates);
  if (!ok(netQ)) return { status: "na", why: `no ${fin}→${ccy} rate in the Macro tab`, ...b, netFin: net, finCcy: fin };
  return { status: net > 0 ? "cash" : "debt", pct: (netQ / f.mcap) * 100, net: netQ, netFin: net, finCcy: fin, ccy, mcap: f.mcap,
    d: b.d, interim: b.interim, cash: b.cash, debt: b.debt, debtNil: b.debtNil, cashKind: b.cashKind, converted: fin !== ccy };
}
