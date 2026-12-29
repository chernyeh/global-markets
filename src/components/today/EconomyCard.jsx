import { BottomCard } from "../macro/bottomParts.jsx";
import ThreeSteps from "../macro/ThreeSteps.jsx";
import { ECON_BLOCKS } from "../../economyView.js";
import { PERIOD } from "../../moves.js";
import { USUAL } from "../../data/usualMoves.js";
import { has, signed } from "../../words.js";

const HOW = { t: "How to read the bars", d: "Each group's shares against the average US stock, the equal-weighted S&P 500 (RSP). Banks KRE, builders ITB, retailers XRT, industrials XLI, AI chips SMH. Truckers are Old Dominion, J.B. Hunt, Landstar and Werner. Safe havens are staples, utilities and health care (XLP, XLU, XLV).",
  r: "Solid = in the top or bottom 5% of that group's own moves. Histories start between 2003 and 2006. Shares move before the data do, so this is what investors expect, not what has happened.", src: "Yahoo daily closes · SECONDARY-reliable" };

// The second card on Today: the economy read from US shares, in the same three steps as Macro.
// Every word and figure comes from src/economyView.js; its conclusion is in the card above.
export default function EconomyCard({ view, open, onToggle, onJump }) {
  const blocks = period => {
    const by = Object.fromEntries(view.moves[period].map(r => [r.id, r])), { words } = PERIOD[period];
    return ECON_BLOCKS.map(b => ({ label: b.label, rows: b.ids.map(id => {
      const r = by[id], u = USUAL[id][period];
      return { id, label: r.label, text: has(r.v) ? signed(r.v, 1) : "—", size: r.v, odd: r.odd,
        tip: { t: r.label, d: `${has(r.v) ? `${signed(r.v, 1)}%` : "No price"} against the average stock in ${words}. Its usual gap over that time is ${u.usual.toFixed(1)}%, up or down.`,
          r: `Unusual is below ${signed(u.lo, 1)}% or above ${signed(u.hi, 1)}%: the lowest and highest 5% since ${USUAL[id].from}.` } };
    }) }));
  };
  return (
    <BottomCard kicker="ECONOMY" right="read from US shares" style={{ paddingTop: 12 }}>
      <div style={{ marginTop: 9 }}>
        <ThreeSteps view={view} start="m1" how={HOW} hint="% against the average stock. Solid: unusual" blocks={blocks} floor={2} open={open} onToggle={onToggle} onJump={onJump} />
      </div>
    </BottomCard>
  );
}
