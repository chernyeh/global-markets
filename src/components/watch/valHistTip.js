// Watchlist valuation history: the range a row's P/E RANGE bar draws, and its tooltip.
// Data: r.vh (api/_phist.js) and r.fh (forward P/E record, /api/alerts).
import { rangeOf } from "../../valuation.js";
import { isFinancial } from "../../netCash.js";
import { zCol, zWord } from "../valuationZ.js";
import { fmtX, fmtDayY, ok } from "./watchFormat.js";

export const x = v => (ok(v) ? fmtX(v) : "—");
const win = (label, w) => w && `${label}: average ${x(w.avg)}; range ${x(w.min)} (${fmtDayY(w.minAt)}) to ${x(w.max)} (${fmtDayY(w.maxAt)})`;

export const peRange = r => (r.vh?.pe ? rangeOf(r.vh.pe, r.vh.pe.now) : null);

export const SRC = "Rebuilt by this app: weekly closes (Yahoo) ÷ net income to common shareholders per share, or book value per share, from Yahoo's fundamentals timeseries — each figure in force from period end + 60 days (full year) or + 45 days (quarter), converted at that week's exchange rate · SECONDARY-reliable. Forward P/E: Yahoo v7, recorded daily from 18 Dec 2026 · SECONDARY-reliable";
export const CAVEATS = "Reported (GAAP/IFRS) earnings, so one-offs move it; the report lag is an approximation of the results date; a loss leaves no P/E; above 200× is left out as not meaningful.";

export function valHistTip(r) {
  const v = r.vh, f = r.f, fh = r.fh;
  if (!v || v.err) return { t: `${r.name} — valuation history`, d: [v?.err ? `Not available: ${v.err}` : "Loading…"], src: SRC };
  const h = v.pe, b = v.pb, rng = peRange(r);
  return {
    t: `${r.name} — trailing P/E ${x(h?.now)}`,
    d: [
      v.loss ? `Latest trailing earnings are a loss as reported: no P/E${v.yPe > 0 ? ` (Yahoo shows ${x(v.yPe)}: its EPS leaves out some items, such as discontinued operations)` : ""}` : null,
      h && !ok(h.now) ? null : h ? `Now ${x(h.now)} on ${fmtDayY(h.at)}'s close${ok(v.yPe) ? ` · Yahoo shows ${x(v.yPe)}` : ""}` : "P/E: no history (losses or no earnings figures)",
      h && win("1 year (weekly)", h.y1), h && win("3 years (weekly)", h.y3),
      h && !h.y1 ? win(`Since ${fmtDayY(h.first)}`, h.all) : null,
      h?.atHi && `At the 52-week price high (${fmtDayY(h.atHi.d)}): ${x(h.atHi.v)} · at the low (${fmtDayY(h.atLo.d)}): ${x(h.atLo.v)}`,
      rng && ok(rng.z) ? `z-score ${rng.z > 0 ? "+" : ""}${rng.z} against the year's spread: ${zWord(rng.z)}` : null,
      b ? `P/B ${x(b.now)} · 1Y average ${x(b.y1?.avg)} · 3Y average ${x(b.y3?.avg)} (range ${x(b.y3?.min ?? b.all?.min)}–${x(b.y3?.max ?? b.all?.max)})` : null,
      `Forward P/E ${x(f?.fpe)}${fh ? ` · recorded since ${fmtDayY(fh.first)} (${fh.days} days)${fh.y1 ? ` · 1Y average ${x(fh.y1.avg)}` : fh.days >= 20 ? ` · average so far ${x(fh.all?.avg)}` : ""}` : " · its history is recorded from now on (Yahoo keeps none)"}`,
      v.chk?.pe ? `Check: within ${v.chk.pe.med}% (median) of Yahoo's own P/E at the last ${v.chk.pe.n} quarter-ends` : null,
      v.scale && v.scale !== 1 ? `Per listed share: accounts' EPS × ${v.scale} (ADR or share-class ratio, from Yahoo's trailing EPS)` : null,
      v.fin && v.fin !== v.ccy ? `Accounts in ${v.fin}, price in ${v.ccy}: converted at each week's rate` : null,
    ].filter(Boolean),
    r: `Lower against its own history = cheaper — but check why first: a P/E at the bottom of its range after an earnings jump is a peak-earnings question, not a bargain. ${CAVEATS}`,
    src: SRC,
  };
}


// ─── The opened row's further metrics, chosen by the kind of company ───────────
export const pc = v => (ok(v) ? `${v.toFixed(1)}%` : "—");
const EV_DEF = "EV = market cap + total debt (incl. leases) + minorities and preferred − cash and short-term investments. Listed stakes in other companies are not deducted.";
const SRC_X = "Yahoo fundamentals timeseries and weekly closes, rebuilt by this app · SECONDARY-reliable";
// A financial with real EV figures (Visa, SGX) is read like any company. Banks and insurers have no
// EBITDA at Yahoo; an exchange holding members' margin (HKEX: net cash 1.9× EV) has no meaningful EV.
const evFits = ex => ok(ex.evEbitda?.now) && Math.abs(ex.ev?.nd ?? 999) <= 25;
export function companyKind(r) {
  const ex = r.vh?.ex;
  if (isFinancial(r.sector, r.f?.sec) && !(ex && evFits(ex))) return "fin";
  return r.sector === "Real Estate" || r.f?.sec === "Real Estate" ? "re" : "co";
}

// rows: { k (label), h (stats), fmt, tone, rng, tip, note, noteAmber }
export function extraRows(r) {
  const v = r.vh, ex = v?.ex;
  if (!ex) return [];
  const kind = companyKind(r), ev = ex.ev, pay = ex.pay || {};
  // `side`: +1 a multiple (low = cheap), −1 a yield (high = cheap), 0 not a price signal (no colour).
  const row = (k, h, fmt, side, d, how, more = {}) => {
    if (!h) return null;
    const g = rangeOf(h, h.now), rng = g && { ...g, z: side && ok(g.z) ? g.z * side : null };
    return { k, h, fmt, rng, tone: rng ? zCol(rng.z) : undefined, tip: { t: k, d, r: how, src: SRC_X }, ...more };
  };
  const nd = ev && !ev.neg && kind === "co" && ev.nd >= 35 ? `net debt ${ev.nd.toFixed(0)}% of EV` : null;
  const evNote = ev?.neg ? { note: "net cash exceeds market cap" } : nd ? { note: nd, noteAmber: true } : {};
  const evD = [EV_DEF, ev && !ev.neg ? `Now: net ${ev.nd >= 0 ? "debt" : "cash"} is ${Math.abs(ev.nd).toFixed(0)}% of EV` : null,
    ev?.debtNil ? "Yahoo has no debt line for it: debt taken as nil" : null,
    nd ? "Where the group has a finance arm (carmakers, equipment lenders), funding for customer loans sits in this debt and inflates every EV multiple" : null].filter(Boolean);
  const chk = v.chk?.ev;
  const ebitda = row("EV/EBITDA", ex.evEbitda, x, 1, ["Enterprise value ÷ trailing 12-month normalised EBITDA (Yahoo's, before unusual items)", ...evD,
    chk ? `Check: within ${chk.med}% (median) of Yahoo's own EV/EBITDA at the last ${chk.n} quarter-ends${chk.med > 25 ? " — a wide gap: treat with care" : ""}` : null].filter(Boolean),
    "Compare it with the company's own past and with close peers; it ignores how capital-hungry the business is — EV/operating profit doesn't.", evNote);
  const op = row("EV/operating profit", ex.evOp, x, 1, ["Enterprise value ÷ trailing 12-month operating income, after depreciation", ...evD], "Against EV/EBITDA, the gap is depreciation: wide for capital-heavy businesses.", ebitda ? {} : evNote);
  const sales = row("EV/sales", ex.evSales, x, 1, ["Enterprise value ÷ trailing 12-month revenue. Shown where there is no operating profit to value", ...evD], "Only as good as the margin the company can eventually earn.");
  const fcf = row("FCF yield", ex.fcfY, pc, -1, "Trailing 12-month free cash flow (operating cash flow less capex) ÷ market cap", "Higher = cheaper. A heavy investment year lowers it, a working-capital release raises it; a finance arm's lending can turn it negative.");
  const only = pay.div && !pay.bb ? "dividends only" : pay.bb && !pay.div ? "buybacks only" : null;
  const payout = row("Dividends + buybacks", ex.payY, pc, 0, ["Cash paid out in dividends and share repurchases over the trailing 12 months ÷ market cap. Gross: new shares issued are not deducted",
    only ? `Yahoo has no ${only === "dividends only" ? "buyback" : "dividend"} figure for it now, so this counts ${only}` : null].filter(Boolean),
    "Set it against the FCF yield: a payout above it is funded from cash or debt.", only ? { note: only } : {});
  const ptbv = row("P/tangible book", ex.ptbv, x, 1, "Price ÷ (shareholders' equity less goodwill and intangibles) per share", "Read with ROE: a bank earning its cost of equity is worth about book.");
  const roe = row("ROE", ex.roe, pc, 0, "Trailing 12-month net income to common shareholders ÷ latest reported equity", "Not a price: it says what multiple of book is deserved. A P/B below its past with ROE unchanged is a cheaper stock; with ROE down, it may not be.");
  const rows = kind === "fin" ? [ptbv, roe, payout]
    : kind === "re" ? [ok(ex.evEbitda?.now) ? ebitda : op, payout]
    : [ebitda, op, ok(ex.evOp?.now) ? null : sales, fcf, payout];
  return rows.filter(Boolean);
}
