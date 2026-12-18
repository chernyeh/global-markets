// Valuation range bar and z-score wording, shared by the Countries tab (ETF P/E, CEF P/NAV)
// and the Watchlist (stocks' trailing P/E): lowest to highest over 3 years (else 1 year), the
// last year shaded, the average as a tick, the dot = now, coloured by the z-score against the
// 1-year spread (green ≤ −1 cheaper than usual, red ≥ +1 dearer). Dashed = an approximation.
import { C } from "./macro/macroStyles.js";
import { ok } from "./watch/watchFormat.js";
import { zCol } from "./valuationZ.js";


export function ValRangeBar({ g, w }) {
  const H = 12, pad = 4, span = g.hi - g.lo || 1;
  const x = v => pad + (w - 2 * pad) * Math.max(0, Math.min(1, (v - g.lo) / span));
  const col = g.approx ? C.mute : zCol(g.z);
  return (
    <svg width={w} height={H} role="img" aria-label={`${g.label} range ${g.lo.toFixed(1)} to ${g.hi.toFixed(1)}, now ${g.now.toFixed(1)}`} style={{ display: "block" }}>
      <line x1={pad} x2={w - pad} y1={H / 2} y2={H / 2} stroke={g.approx ? C.faint : C.line} strokeWidth={2} strokeDasharray={g.approx ? "2 2" : undefined} />
      {g.in1 && <line x1={x(g.in1[0])} x2={x(g.in1[1])} y1={H / 2} y2={H / 2} stroke={C.faint} strokeWidth={2} />}
      {ok(g.avg) && <line x1={x(g.avg)} x2={x(g.avg)} y1={2} y2={H - 2} stroke={C.sub} strokeWidth={1} />}
      <circle cx={x(g.now)} cy={H / 2} r={3} fill={g.approx ? C.card : col} stroke={col} strokeWidth={1.3} />
    </svg>
  );
}
