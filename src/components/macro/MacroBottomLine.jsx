import { BottomCard } from "./bottomParts.jsx";
import ThreeSteps from "./ThreeSteps.jsx";
import { MOVE_BLOCKS } from "../../macroView.js";
import { PERIOD } from "../../moves.js";
import { USUAL } from "../../data/usualMoves.js";
import { has, signed } from "../../words.js";
import { sourceTitle } from "../../macroFormat.js";

const HOW = { t: "How to read the bars", d: "Each move is divided by the usual size of a move over the same period, so basis points and percent compare. A bar twice as long is twice as unusual.",
  r: "Solid = in the top or bottom 5% of that series' own moves. Histories start between 1962 and 2007; high-yield spreads have three years only. Prices are green up and red down; yields and spreads are amber." };

// The second card of the Macro page, under the central banks: what the markets say, then the
// three steps to it. Every word and figure comes from src/macroView.js.
export default function MacroBottomLine({ view, series, right, open, onToggle, onJump }) {
  const text = r => (has(r.v) ? `${signed(r.v, r.unit === "%" ? 1 : 0)}${r.unit}` : "—");
  const blocks = period => {
    const by = Object.fromEntries(view.moves[period].map(r => [r.id, r]));
    return MOVE_BLOCKS.map(b => ({ label: b.label, rows: b.ids.map(id => {
      const r = by[id], u = USUAL[id][period], dp = r.unit === "%" ? 1 : 0;
      return { id, label: r.label, text: text(r), size: r.z, odd: r.odd, hue: r.unit === "bp" ? "amber" : null,
        tip: { t: r.label, d: `${text(r)} in ${PERIOD[period].words}. Its usual move over that time is ${u.usual.toFixed(dp)}${r.unit}, up or down.`,
          r: `Unusual is below ${signed(u.lo, dp)}${r.unit} or above ${signed(u.hi, dp)}${r.unit}: the lowest and highest 5% of its moves since ${USUAL[id].from}.`, src: series[id] ? sourceTitle(series[id]) : null } };
    }) }));
  };
  return (
    <BottomCard kicker="MARKETS" row="markets" right={right} headline={view.headline || "Macro data has not loaded yet."}>
      <ThreeSteps view={view} start="m3" how={HOW} hint="Bar: size against its usual move. Solid: unusual" blocks={blocks} open={open} onToggle={onToggle} onJump={onJump} />
    </BottomCard>
  );
}
