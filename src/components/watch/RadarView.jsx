import { useMemo, useState, useEffect } from "react";
import BottomLine from "../macro/BottomLine.jsx";
import Tip from "../macro/Tip.jsx";
import { Dots } from "../helpers.jsx";
import { C, MONO, SERIF, card, smallMono, chipBtn, useFs, TIER_COLOR } from "../macro/macroStyles.js";
import { fmtStamp } from "../../macroFormat.js";
import { radarBottomLine } from "../../radarSummary.js";
import { RADAR_RULES, WEIGHT_PRESETS } from "../../radarCalc.js";
import { RADAR_MARKETS } from "../../radarMonitor.js";
import { fmtDay } from "./watchFormat.js";
import RadarBoard from "./RadarBoard.jsx";

const localDay = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

const ABOUT = { t: "Watchlist Screen", d: [
  "Screens TOPIX 500, S&P 500 and S&P/ASX 200 for stocks where bad news is in the price and something at the company has changed.",
  `Gate 1 — the pool: within ${RADAR_RULES.nearLowPct}% of the 52-week low, or ${-RADAR_RULES.deepOffHighPct}%+ off the high and in the bottom quarter of the range; and behind the home index.`,
  "Gate 2 — change: 12 months of headlines (English, plus Japanese for Tokyo names) tagged into dated events; net positive and confirmed by a company release or 2+ outlets.",
  "Gate 3 — macro: the sector's driver in the Macro tab no longer getting worse.",
  `Gate 4 — balance sheet: net debt ≤ ${RADAR_RULES.ndEbitdaFail}× EBITDA, positive EBITDA, OCF ≥ ${RADAR_RULES.convFail * 100}% of OP.`,
], r: `Runs only while this view is open. Candidates are capped at ${RADAR_RULES.weeklyCap} at a time and each needs a decision within ${RADAR_RULES.decideDays} days. Headlines are SECONDARY sources — confirm an event in the company's own filing before acting.` };

function Health({ R }) {
  const fs = useFs();
  const sm = R.screenMeta;
  const errs = Object.keys(sm.errors || {}).length;
  const bsN = R.rows.filter(r => r.bs).length;
  return (
    <div style={{ ...card, padding: "8px 14px", display: "flex", flexWrap: "wrap", gap: "2px 14px", ...smallMono(fs) }}>
      {RADAR_MARKETS.map(mk => {
        const u = R.uni[mk.id];
        return (
          <Tip key={mk.id} underline={false} tip={u ? { t: `${u.label || mk.label} — ${u.src}`, d: `${u.names?.length || 0} names${u.asOf ? ` as of ${u.asOf}` : ""}${u.fallback ? " (fallback source)" : ""}. Read ${u.at ? fmtStamp(u.at) : "—"}.`, src: `${u.url || ""} · ${u.tier || ""}` } : "not loaded"}>
            <span>{mk.label}: {u?.names?.length || 0}{u?.asOf ? ` · ${fmtDay(u.asOf)}` : ""} <span style={{ color: TIER_COLOR[u?.tier] || C.mute }}>{u?.tier ? u.tier.replace("SECONDARY-", "SEC-") : ""}</span>
              {u?.error ? <b style={{ color: C.red }}> ⚠ {u.error}</b> : null}</span>
          </Tip>
        );
      })}
      <Tip underline={false} tip="Yahoo Finance spark endpoint, 1 year of daily closes reduced to the screen's statistics · SECONDARY-reliable">
        <span>prices {R.priced}/{R.names.length}{sm.at ? ` · ${fmtStamp(sm.at)}` : ""}{sm.busy ? " · loading" : ""}{errs ? ` · ${errs} unpriced` : ""}{sm.error ? <b style={{ color: C.red }}> ⚠ {sm.error}</b> : null}</span>
      </Tip>
      <Tip underline={false} tip="Google News (12 months; English, plus Japanese for Tokyo names) tagged by Haiku · SECONDARY">
        <span>scanned {R.focus.length - R.unscanned}/{R.focus.length}{R.scan.busy ? ` · scanning ${R.scan.done}/${R.scan.total}` : ""}{R.scan.error ? <b style={{ color: C.red }}> ⚠ {R.scan.error}</b> : null}</span>
      </Tip>
      <Tip underline={false} tip="Yahoo fundamentals timeseries, annual · SECONDARY-reliable"><span>balance sheets {bsN}</span></Tip>
      <Tip underline={false} tip={R.stMeta.server ? "Change events, decisions, your drivers and first-flagged dates are saved to Supabase (gm_kv radar_state) and this browser." : "Saved in this browser only — enter the app key (Macro → Setup) to keep them across devices."}>
        <span>state: {R.stMeta.server ? "synced" : "this browser"}{R.stMeta.error ? <b style={{ color: C.red }}> ⚠ {R.stMeta.error}</b> : null}</span>
      </Tip>
    </div>
  );
}

export default function RadarView({ R, w, m }) {
  const fs = useFs();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(id); }, []);
  const today = localDay(now);
  const summary = useMemo(() => radarBottomLine(R), [R]);

  if (!R.ready) return <div style={{ textAlign: "center", padding: 60, fontFamily: MONO, fontSize: 11, color: C.mute }}><Dots /> loading the radar…</div>;
  const lastPx = R.rows.map(r => r.st?.lastDate).filter(Boolean).sort().pop();
  const scanLeft = R.unscanned;
  return (
    <div className="gm-macro" style={{ animation: "fadeIn 0.3s ease" }}>
      <style>{".gm-macro *{font-family:inherit}"}</style>
      <div style={{ ...card, padding: "14px 16px", marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
          <div style={{ minWidth: 0 }}>
            <Tip tip={ABOUT} underline={false}><span style={{ fontFamily: SERIF, fontSize: fs(16), color: C.ink, fontWeight: 700 }}>Watchlist Screen</span></Tip>
            <div style={{ ...smallMono(fs), marginTop: 1 }}>
              TOPIX 500 · S&P 500 · ASX 200 — {R.screenMeta.busy ? `pricing ${R.screenMeta.done || 0} of ${R.screenMeta.total || "…"}` : `${R.priced.toLocaleString()} priced`} · prices to {lastPx ? fmtDay(lastPx) : "—"}
              {R.strict && <Tip underline={false} tip="Two or more of the Macro tab's Stress layers 1–3 are red: a candidate needs two confirmed positive changes, not one."><span style={{ color: C.amber }}> · stress regime</span></Tip>}
            </div>
            <div style={{ display: "flex", gap: 4, alignItems: "center", flexWrap: "wrap", marginTop: 4 }}>
              <Tip underline={false} tip={{ t: "How much each kind of change counts", d: "Every event scores materiality (1–3) × recency × the preset's weight for its kind and direction. The presets other than \"as built\" also count repeats of the same kind of change at ½, ¼ … so many headlines about one event don't outweigh a different, bigger change.",
                r: "Open a row and hover an event's score in its timeline to see the sum. Your choice is saved with the radar's state." }}>
                <span style={smallMono(fs)}>change weights:</span>
              </Tip>
              {Object.entries(WEIGHT_PRESETS).map(([id, p]) => (
                <Tip key={id} underline={false} tip={{ t: p.label, d: p.tip }}>
                  <button onClick={() => R.setWeights(id)} style={chipBtn(R.weights === id, C.ink)}>{p.short}</button>
                </Tip>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            {(R.scan.busy || scanLeft > 0) && (
              <button onClick={R.scanMore} disabled={R.scan.busy} style={{ ...chipBtn(false, C.ink), padding: "4px 10px", fontSize: 10 }}
                title="Scan the next names in the pool for change events (deepest resets first)">
                {R.scan.busy ? <>scanning {R.scan.done}/{R.scan.total}</> : `scan next ${Math.min(40, scanLeft)} of ${scanLeft}`}
              </button>
            )}
            <button onClick={R.refresh} disabled={R.screenMeta.busy} style={{ ...chipBtn(false, C.ink), padding: "4px 10px", fontSize: 10 }}>{R.screenMeta.busy ? <Dots /> : "⟳ refresh"}</button>
          </div>
        </div>
        <BottomLine rows={summary} />
      </div>

      <RadarBoard R={R} w={w} m={m} today={today} />

      <Health R={R} />
    </div>
  );
}
