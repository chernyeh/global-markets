import { C, MONO, SERIF, smallMono, useFs } from "./macroStyles.js";
import { timeAgo } from "../helpers.jsx";

// One alert row, the same on the Macro and Watchlist pages: severity chip ·
// title and detail (plus anything the page adds) · when, and the controls.
const SEV = {
  act:   { label: "ACT",   color: "#fff", bg: C.red },
  watch: { label: "WATCH", color: C.amber, bg: C.amberBg },
  info:  { label: "INFO",  color: C.blue, bg: C.blueBg },
};

export function Dismiss({ onClick, label = "Dismiss" }) {
  const fs = useFs();
  return (
    <button onClick={onClick} aria-label={label} title={label}
      style={{ border: "none", background: "none", color: C.faint, cursor: "pointer", fontSize: fs(13), lineHeight: 1, padding: "0 2px" }}>×</button>
  );
}

export default function AlertRow({ a, dim = false, controls = null, children = null }) {
  const fs = useFs();
  const s = SEV[a.sev] || SEV.info;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "48px minmax(0,1fr) auto", gap: 8, padding: "4px 0", borderTop: `1px solid ${C.line2}`, opacity: dim ? 0.6 : 1 }}>
      <span style={{ fontFamily: MONO, fontSize: fs(8.5), fontWeight: 700, color: s.color, background: s.bg, borderRadius: 3, padding: "2px 0", textAlign: "center", height: "fit-content" }}>{s.label}</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink, fontWeight: 600 }}>{a.title}</div>
        {a.detail && <div style={{ fontFamily: MONO, fontSize: fs(9.5), color: C.sub }}>{a.detail}</div>}
        {children}
      </div>
      <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
        <div style={smallMono(fs)}>{timeAgo(a.at)}</div>
        {a.pushed && <div style={smallMono(fs, C.green)}>sent to Telegram</div>}
        <div style={{ display: "flex", gap: 3, justifyContent: "flex-end", alignItems: "center", marginTop: 1 }}>{controls}</div>
      </div>
    </div>
  );
}
