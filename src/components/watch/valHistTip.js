// Watchlist valuation history: the range a row's P/E RANGE bar draws, and its tooltip.
// Data: r.vh (api/_phist.js) and r.fh (forward P/E record, /api/alerts).
import { rangeOf } from "../../valuation.js";
import { zWord } from "../valuationZ.js";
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
      v.loss ? "Latest trailing earnings are a loss: no P/E" : null,
      h ? `Now ${x(h.now)} on ${fmtDayY(h.at)}'s close${ok(v.yPe) ? ` · Yahoo shows ${x(v.yPe)}` : ""}` : "P/E: no history (losses or no earnings figures)",
      h && win("1 year (weekly)", h.y1), h && win("3 years (weekly)", h.y3),
      h && !h.y1 ? win(`Since ${fmtDayY(h.first)}`, h.all) : null,
      h?.atHi && `At the 52-week price high (${fmtDayY(h.atHi.d)}): ${x(h.atHi.v)} · at the low (${fmtDayY(h.atLo.d)}): ${x(h.atLo.v)}`,
      rng && ok(rng.z) ? `z-score ${rng.z > 0 ? "+" : ""}${rng.z} against the year's spread: ${zWord(rng.z)}` : null,
      b ? `P/B ${x(b.now)} · 1Y average ${x(b.y1?.avg)} · 3Y average ${x(b.y3?.avg)} (range ${x(b.y3?.min ?? b.all?.min)}–${x(b.y3?.max ?? b.all?.max)})` : null,
      `Forward P/E ${x(f?.fpe)}${fh ? ` · recorded since ${fmtDayY(fh.first)} (${fh.days} days)${fh.y1 ? ` · 1Y average ${x(fh.y1.avg)}` : fh.days >= 20 ? ` · average so far ${x(fh.all?.avg)}` : ""}` : " · its history is recorded from now on (Yahoo keeps none)"}`,
      v.chk?.pe ? `Check: within ${v.chk.pe.med}% (median) of Yahoo's own P/E at the last ${v.chk.pe.n} quarter-ends` : null,
      v.scale && v.scale !== 1 ? `Per listed share: accounts' EPS × ${v.scale} (ADR ratio or units, from Yahoo's trailing EPS)` : null,
      v.fin && v.fin !== v.ccy ? `Accounts in ${v.fin}, price in ${v.ccy}: converted at each week's rate` : null,
    ].filter(Boolean),
    r: `Lower against its own history = cheaper — but check why first: a P/E at the bottom of its range after an earnings jump is a peak-earnings question, not a bargain. ${CAVEATS}`,
    src: SRC,
  };
}

