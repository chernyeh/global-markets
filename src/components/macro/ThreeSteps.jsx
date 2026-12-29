import { useState } from "react";
import { Bars, Caption, HowTo, IfThen, PeriodChips, PricedRows, Step, Timeline } from "./bottomParts.jsx";
import { useNarrow } from "./macroStyles.js";

// The three steps under a conclusion, the same on Macro and on Today's Economy card: what
// moved, what that prices in, what settles it. `view` is macroView's or economyView's answer;
// blocks(period) turns its moves into bars; `start` is the period shown first.
export default function ThreeSteps({ view, start, hint, how, blocks, floor, open, onToggle, onJump }) {
  const [period, setPeriod] = useState(start);
  const wide = !useNarrow(980);
  return (
    // On a wide screen the assumptions sit beside the moves; on a phone the steps run 1, 2, 3.
    <div style={wide ? { display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.15fr)", gridTemplateRows: "auto 1fr", columnGap: 32 } : undefined}>
      <Step n={1} title="What moved" right={<PeriodChips value={period} onChange={setPeriod} />}>
        <HowTo tip={how}>{hint}</HowTo>
        <Bars blocks={blocks(period)} floor={floor} />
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
  );
}
