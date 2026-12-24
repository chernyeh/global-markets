import Tip from "./Tip.jsx";
import { C, MONO, useFs, UNUSUAL } from "./macroStyles.js";

// The colour rule for moves, shown in the same place on the Macro and
// Watchlist headers: a tap-able key, with the rule behind it.
export default function ColourKey() {
  const fs = useFs();
  return (
    <Tip underline={false} tip={{ t: "How moves are coloured (both pages)", d: "Prices — equities, commodities, FX — are green when up and red when down. Yields, spreads, volatility and ratios stay grey: up is neither good nor bad by itself.",
      r: "Bold on an amber tint = an unusual move: past the series' alert threshold on Macro; 2.5σ or more against the name's previous 60 daily moves on the Watchlist." }}>
      <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.mute, whiteSpace: "nowrap" }}>
        colours: <span style={{ color: C.green }}>+up</span> <span style={{ color: C.red }}>−down</span> <span style={{ color: C.sub }}>±yield</span>{" "}
        <span style={{ ...UNUSUAL, color: C.ink }}>unusual</span>
      </span>
    </Tip>
  );
}
