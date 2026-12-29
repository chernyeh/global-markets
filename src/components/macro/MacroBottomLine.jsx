import { useState } from "react";
import { BottomCard, Step, PeriodChips, HowTo, Bars, Caption, PricedRows, Timeline, IfThen } from "./bottomParts.jsx";
import { useNarrow } from "./macroStyles.js";
import { MOVE_BLOCKS } from "../../macroView.js";
import { PERIOD } from "../../moves.js";
import { USUAL } from "../../data/usualMoves.js";
import { has, signed } from "../../words.js";
import { sourceTitle } from "../../macroFormat.js";

const HOW = { t: "How to read the bars", d: "Each move is divided by the usual size of a move over the same period, so basis points and percent compare. A bar twice as long is twice as unusual.",
  r: "Solid = in the top or bottom 5% of that series' own moves. Histories start between 1962 and 2007; high-yield spreads have three years only. Prices are green up and red down; yields and spreads are amber." };

// The first card of the Macro page: the conclusion, then the three steps to it. Every word
// and figure comes from src/macroView.js.
export default function MacroBottomLine({ view, series, right, open, onToggle, onJump }) {
  const [period, setPeriod] = useState("m3");
  const wide = !useNarrow(980);
  const text = r => (has(r.v) ? `${signed(r.v, r.unit === "%" ? 1 : 0)}${r.unit}` : "—");
  const by = Object.fromEntries(view.moves[period].map(r => [r.id, r]));
  const blocks = MOVE_BLOCKS.map(b => ({ label: b.label, rows: b.ids.map(id => {
    const r = by[id], u = USUAL[id][period], dp = r.unit === "%" ? 1 : 0;
    return { id, label: r.label, text: text(r), size: r.z, odd: r.odd, hue: r.unit === "bp" ? "amber" : null,
      tip: { t: r.label, d: `${text(r)} in ${PERIOD[period].words}. Its usual move over that time is ${u.usual.toFixed(dp)}${r.unit}, up or down.`,
        r: `Unusual is below ${signed(u.lo, dp)}${r.unit} or above ${signed(u.hi, dp)}${r.unit}: the lowest and highest 5% of its moves since ${USUAL[id].from}.`, src: series[id] ? sourceTitle(series[id]) : null } };
  }) }));
  return (
    <BottomCard kicker="BOTTOM LINE" right={right} headline={view.headline || "Macro data has not loaded yet."}>
      {/* On a wide screen the assumptions sit beside the moves; on a phone the steps run 1, 2, 3. */}
      <div style={wide ? { display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.15fr)", columnGap: 32 } : undefined}>
        <Step n={1} title="What moved" right={<PeriodChips value={period} onChange={setPeriod} />}>
          <HowTo tip={HOW}>Bar: size against its usual move. Solid: unusual</HowTo>
          <Bars blocks={blocks} />
          <Caption>{view.captions[period]}</Caption>
        </Step>
        {view.rows.length > 0 && (
          <Step n={2} title="What that prices in" right="do the facts agree?" style={wide ? { gridColumn: 2, gridRow: "1 / span 2" } : undefined}>
            <PricedRows rows={view.rows} fulcrum={view.fulcrum} open={open} onToggle={onToggle} onJump={onJump} />
          </Step>
        )}
        <Step n={3} title="What settles it">
          <Timeline events={view.settle.events} />
          <IfThen pairs={view.settle.ifs} />
        </Step>
      </div>
    </BottomCard>
  );
}
