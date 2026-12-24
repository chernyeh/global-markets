import { SOURCE_META } from "../../data/macroSeries.js";
import Tip from "./Tip.jsx";
import { C, MONO, smallMono, useFs, TIER_COLOR } from "./macroStyles.js";
import { fmtStamp } from "../../macroFormat.js";

const isDown = h => !(h.ok > 0 && !h.error);

// Header line: "18 feeds ok", or the ones that are down by name. Feed failures
// used to raise alerts; since Dec 2026 they show here and in the chips at the foot.
export function SourcesDown({ health }) {
  const all = Object.entries(health);
  const down = all.filter(([, h]) => isDown(h));
  if (!down.length) return <span>{all.length ? `all ${all.length} feeds ok` : "feeds not read yet"}</span>;
  return (
    <Tip tip={{ t: `${down.length} of ${all.length} feeds down`, d: down.map(([k, h]) => `${SOURCE_META[k]?.label || k}: ${String(h.error || Object.values(h.errors || {})[0] || "no answer").slice(0, 80)}`),
      r: "Rows that read these feeds show a fallback source (*) or the last stored value. Detail by feed is on the SOURCES line at the foot of the page." }}>
      <span style={{ color: C.amber }}>{down.length} of {all.length} feeds down: {down.slice(0, 3).map(([k]) => SOURCE_META[k]?.short || k).join(", ")}{down.length > 3 ? "…" : ""}</span>
    </Tip>
  );
}

// One chip per source: status, series answered, reliability tier, last fetch.
// A failing source is named with its error so a stale number never passes for
// a current one.
export default function SourceHealth({ health }) {
  const fs = useFs();
  const entries = Object.entries(SOURCE_META).filter(([k]) => health[k]);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
      <span style={smallMono(fs, C.sub)}>SOURCES</span>
      {entries.map(([k, meta]) => {
        const h = health[k];
        const errs = Object.values(h.errors || {});
        const needsKey = errs.some(e => String(e).includes("_API_KEY"));
        const ok = !isDown(h);
        const partial = ok && h.ok < h.requested;
        const color = needsKey ? C.goldDark : !ok ? C.red : partial ? C.amber : C.green;
        const why = needsKey ? `needs ${meta.key} in Vercel` : h.error || (errs[0] ? String(errs[0]).slice(0, 60) : "");
        return (
          <Tip key={k} underline={false} tip={{ t: `${meta.label} — ${meta.tier}`, d: `${h.ok}/${h.requested} series · fetched ${fmtStamp(h.fetchedAt)}${why ? `. ${why}` : ""}` }}><span
            style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, border: `1px solid ${C.line}`, borderRadius: 3, padding: "1px 6px", background: "#fff" }}>
            <span style={{ color }}>●</span> {meta.short} {h.ok}/{h.requested}
            <span style={{ color: TIER_COLOR[meta.tier], marginLeft: 4 }}>{meta.tier === "PRIMARY" ? "P" : meta.tier === "SECONDARY-reliable" ? "S-r" : "S-u"}</span>
            {!ok || needsKey ? <span style={{ color, marginLeft: 4 }}>{needsKey ? "key" : why.slice(0, 28)}</span> : null}
          </span></Tip>
        );
      })}
      <span style={smallMono(fs)}>P = PRIMARY · S-r = SECONDARY-reliable · S-u = SECONDARY-unverified · hover for detail</span>
    </div>
  );
}
