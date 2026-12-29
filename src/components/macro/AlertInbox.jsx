import { useState } from "react";
import { C, PLAIN, SERIF, kickerStyle, smallMono, useFs, chipBtn } from "./macroStyles.js";
import { fmtDate } from "../../macroFormat.js";
import { telegramOn } from "../../macroSync.js";
import { DecisionForm } from "./DecisionLog.jsx";
import AlertRow, { Dismiss } from "./AlertRow.jsx";
import Tip from "./Tip.jsx";

const DECIDED = { acted: ["✓ acted", C.green], deferred: ["⏸ deferred", C.goldDark], no_action: ["— no action", C.sub] };

// Sits under the Economy card on Today, with the same rows as the Watchlist's alerts (AlertRow).
// ACT alerts ask what you did — acted, deferred with a review date, or no action — for the
// decision log; WATCH and INFO close with ×. Closed alerts stay in the history.
export default function AlertInbox({ m, today, onOpenTab }) {
  const { alerts, unread, markRead, notify, toggleNotify, decisions, logDecision, results } = m;
  const fs = useFs();
  const [all, setAll] = useState(false);
  const [deciding, setDeciding] = useState(null);
  const list = all ? alerts : alerts.filter(a => !a.read).slice(0, 6);
  const canNotify = typeof Notification !== "undefined";
  const byAlert = Object.fromEntries(decisions.filter(d => d.alert_id).map(d => [d.alert_id, d]));

  const decide = async (a, f) => {
    const sigRef = a.kind === "signal" || a.kind === "fortify";
    const r = sigRef ? results?.[a.ref] : null;
    await logDecision({ ...f, alert_id: a.id, signal_id: sigRef ? a.ref : null,
      status_at: r?.status || a.sev, value_at: (r?.value ? String(r.value) : a.detail || "").slice(0, 300) });
    setDeciding(null);
    if (!a.read) markRead([a.id]);
  };

  return (
    <div style={{ borderTop: `1px solid ${C.line2}`, marginTop: 8, paddingTop: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 3 }}>
        <Tip underline={false} tip={{ t: "Alerts", d: "Checked in the app every 10 minutes while it is open; the scheduled server check pushes to Telegram when the app is closed. Alerts fire when a signal changes status, a stress layer turns, a market makes an outsized daily move, or a central bank moves. A data feed failing is not an alert: it shows as “feeds down” under the alerts, with the detail in Macro → Setup.",
          r: "ACT alerts ask what you did (acted, deferred with a review date, or no action) for the decision log. WATCH and INFO close with ×. Closed alerts stay in the history." }}>
          <span style={{ ...kickerStyle(fs), ...(unread ? {} : { color: C.ink }) }}>ALERTS{unread ? ` · ${unread}` : ""}</span>
        </Tip>
        {telegramOn(m.sync.status) ? <span style={smallMono(fs, C.green)}>Telegram push on</span> : (
          <button type="button" className="gm-jump" onClick={() => onOpenTab("macro", "setup")} style={{ ...PLAIN, ...smallMono(fs, C.sub) }}>Telegram push off, see <span style={{ color: C.red, textDecoration: "underline", textDecorationColor: `${C.red}66`, textUnderlineOffset: 3 }}>Setup ›</span></button>
        )}
        <span style={{ marginLeft: "auto", display: "flex", gap: 4, flexWrap: "wrap" }}>
          {canNotify && <button onClick={toggleNotify} style={chipBtn(notify, C.ink)}>{notify ? "browser alerts on" : "browser alerts off"}</button>}
          {unread > 0 && <button onClick={() => markRead("all")} style={chipBtn(false, C.ink)}>dismiss all</button>}
          {alerts.length > 0 && <button onClick={() => setAll(a => !a)} style={chipBtn(all, C.ink)}>{all ? "new only" : `history (${alerts.length})`}</button>}
          <button onClick={() => onOpenTab("decisions")} style={chipBtn(false, C.ink)}>decision log ({decisions.length})</button>
        </span>
      </div>
      {list.length === 0 ? (
        <div style={{ ...smallMono(fs), padding: "2px 0" }}>
          {alerts.length ? "None new." : "None yet — the first refresh sets a baseline; signal changes and outsized moves will show here."}
        </div>
      ) : list.map(a => {
        const d = byAlert[a.id];
        const decidable = (a.sev === "act" && a.kind !== "decision") || a.kind === "fortify";
        return (
          <AlertRow key={a.id} a={a} dim={a.read && !d}
            controls={<>
              {decidable && !d && deciding !== a.id && <button onClick={() => setDeciding(a.id)} style={chipBtn(false, C.ink)}>decide</button>}
              {!a.read && !decidable && <Dismiss onClick={() => markRead([a.id])} />}
            </>}>
            {a.action && <div style={{ fontFamily: SERIF, fontSize: fs(11.5), color: C.ink, marginTop: 1 }}><b style={{ color: C.green }}>→</b> {a.action}</div>}
            {a.guard && <div style={{ fontFamily: SERIF, fontSize: fs(11.5), color: C.sub }}><b style={{ color: C.goldDark }}>⚑ No action unless:</b> {a.guard}</div>}
            {d && <div style={{ ...smallMono(fs, DECIDED[d.decision]?.[1]), marginTop: 2 }}>
              {DECIDED[d.decision]?.[0]}{d.due_date ? ` · review ${fmtDate(d.due_date)}` : ""}{d.note ? ` · ${d.note}` : ""}</div>}
            {a.server && !a.pushed && a.pushError && <div style={smallMono(fs, C.goldDark)}>not sent to Telegram: {a.pushError}</div>}
            {decidable && !d && deciding === a.id && <DecisionForm today={today} fs={fs} onCancel={() => setDeciding(null)} onSave={f => decide(a, f)} />}
          </AlertRow>
        );
      })}
    </div>
  );
}
