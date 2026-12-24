import { useState } from "react";
import Tip from "../macro/Tip.jsx";
import { C, MONO, SERIF, kickerStyle, smallMono, chipBtn, inputStyle, useFs } from "../macro/macroStyles.js";
import { fmtPx, fmtPct, fmtPp, fmtX, fmtBig, fmtDayY, fmtNcPct, netCashTip } from "./watchFormat.js";
import { CHANGE_CATS, DRIVER_STATUS, RADAR_RULES } from "../../radarCalc.js";
import { DRIVER_CHOICES } from "../../data/radarExposures.js";
import { arrow, dirColor, fmtDrv, statusColor } from "./radarFormat.js";

const KV = ({ k, v, fs, tip, tone }) => (
  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "2px 0", borderBottom: `1px solid ${C.line2}` }}>
    <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub }}>{tip ? <Tip tip={tip}>{k}</Tip> : k}</span>
    <span style={{ fontFamily: MONO, fontSize: fs(10), color: tone || C.ink, textAlign: "right" }}>{v}</span>
  </div>
);

// Gloomberg's sector list for a name added from here (src/data/watchMarkets.js GB_SECTORS).
const GB_SECTOR = {
  "Financials": "Banking & Finance", "Information Technology": "Technology", "Health Care": "Healthcare", "Real Estate": "Real Estate",
  "Consumer Staples": "Consumer Staples", "Consumer Discretionary": "Consumer Discretionary", "Industrials": "Industrials", "Energy": "Energy",
  "Utilities": "Utilities", "Materials": "Materials", "Communication Services": "Communications", "Communication": "Communications",
  "Banks": "Banking & Finance", "Insurance": "Banking & Finance", "Securities & Commodity Futures": "Banking & Finance", "Other Financing Business": "Banking & Finance",
  "Information & Communication": "Technology", "Electric Appliances": "Technology", "Precision Instruments": "Technology", "Pharmaceutical": "Healthcare",
  "Foods": "Consumer Staples", "Fishery, Agriculture & Forestry": "Consumer Staples", "Retail Trade": "Consumer Discretionary", "Transportation Equipment": "Consumer Discretionary",
  "Textiles & Apparels": "Consumer Discretionary", "Machinery": "Industrials", "Construction": "Industrials", "Wholesale Trade": "Industrials", "Land Transportation": "Industrials",
  "Marine Transportation": "Industrials", "Air Transportation": "Industrials", "Warehousing & Harbor Transportation": "Industrials", "Services": "Industrials",
  "Metal Products": "Industrials", "Glass & Ceramics Products": "Industrials", "Other Products": "Industrials", "Chemicals": "Materials", "Iron & Steel": "Materials",
  "Nonferrous Metals": "Materials", "Pulp & Paper": "Materials", "Rubber Products": "Materials", "Mining": "Energy", "Oil & Coal Products": "Energy", "Electric Power & Gas": "Utilities",
};
const COUNTRY = { JP: "Japan", US: "United States", AU: "Australia" };
const EXCH = { JP: "TSE", US: "US", AU: "ASX" };
const IDX_LABEL = { JP: "TOPIX", US: "S&P 500", AU: "ASX 200" };
const plusDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const sgnUnit = (v, unit) => (v === null || v === undefined ? "—" : unit === "bp" ? `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v).toFixed(0)}bp` : fmtPct(v));
const positives = r => r.change.events.filter(e => e.dir > 0 && CHANGE_CATS[e.cat]?.agent);

// The radar's findings as the opening lines of your deep-dive template, plus a dated timeline (rule 9).
function noteHeader(r, today) {
  const s = r.st;
  const lines = [
    `ticker:                  ${EXCH[r.m]}: ${r.t.replace(/\.(T|AX)$/, "")}`,
    `company_name:            ${r.name}${r.nl && r.nl !== r.name ? ` (${r.nl})` : ""}`,
    `currency:                ${s?.ccy || ""}`,
    `date_completed:          [YYYY-MM-DD]`,
    `price_at_analysis:       [live spot] (radar close ${s?.ccy || ""} ${fmtPx(s?.last)} on ${s?.lastDate || "—"})`,
    "",
    `--- Watchlist Screen, ${today} (tier: ${r.tier}) ---`,
    `Reset: ${fmtPct(s?.offHi)} from the 52-week high (${fmtPx(s?.hi52)}), ${fmtPct(s?.upLo)} above the low (${fmtPx(s?.lo52)}); ${fmtPp(r.pool?.rel3m)} vs ${IDX_LABEL[r.m]} over 3M, ${fmtPp(r.pool?.rel6m)} over 6M`,
    "Timeline (change events, 12 months):",
    ...(r.change.events.length ? r.change.events.slice().reverse().map(e => `  ${e.d}  ${arrow(e.dir)} ${CHANGE_CATS[e.cat]?.label || e.cat}: ${e.what}${e.outlet ? ` — ${e.outlet}` : ""}${e.conf ? " [confirmed]" : " [single source — SECONDARY-unverified]"}${e.link ? ` ${e.link}` : ""}`) : ["  none found"]),
    `Macro: ${r.macro.length ? r.macro.map(d => `${fmtDrv(d)} ${DRIVER_STATUS[d.status]?.label} (1M ${sgnUnit(d.d1, d.unit)}, 3M ${sgnUnit(d.d3, d.unit)}, 6M ${sgnUnit(d.d6, d.unit)})`).join("; ") : "no driver set"}`,
    `Balance sheet${r.bs?.bsDate ? ` (${r.bs.bsDate}${r.bs.bsInterim ? ", interim" : ""})` : ""}: ${r.nc?.status === "cash" ? `net cash ${r.nc.ccy} ${fmtBig(r.nc.net)} = ${fmtNcPct(r.nc.pct)} of market cap; ` : r.nc?.status === "debt" ? `net debt ${r.nc.ccy} ${fmtBig(-r.nc.net)} = ${fmtNcPct(-r.nc.pct)} of market cap; ` : ""}${r.trap.notes.join("; ") || "—"}`,
    `Liquidity: ${r.adv ? `ADV ≈ USD ${fmtBig(r.adv)} a day${r.adv < RADAR_RULES.thinUsd ? " — THIN: higher hurdle rate, smaller size" : ""}` : "ADV not loaded"}`,
    r.missing?.length ? `Open gates: ${r.missing.join("; ")}` : null,
    "Sources: prices Yahoo (SECONDARY-reliable); headlines Google News (SECONDARY — confirm each event in the company's own release / TDnet / EDGAR / ASX before relying on it).",
  ].filter(x => x !== null);
  return lines.join("\n");
}

function Drivers({ r, R, m, fs }) {
  const [edit, setEdit] = useState(null);
  const S = m?.series || {};
  const label = id => S[id]?.label || id;
  const start = () => setEdit((r.drivers.length ? r.drivers : [{ id: DRIVER_CHOICES[0], s: 1 }]).map(d => ({ ...d })));
  const save = async () => { await R.setDrivers(r.t, edit.filter(d => d.id)); setEdit(null); };
  const sel = { ...inputStyle, fontSize: fs(10), padding: "2px 4px" };
  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 3 }}>
        <Tip tip={{ t: "Macro drivers (Gate 3)", d: "Changes over about 1, 3 and 6 months in the Macro tab's own series, signed so + is the stock's way. The first driver decides the gate.",
          r: "Defaults are conventional sector sensitivities, not a measured beta for this company — set the ones that drive this name's earnings." }}>
          <span style={kickerStyle(fs)}>MACRO DRIVERS · {r.drvSrc === "yours" ? "YOURS" : r.drvSrc === "default" ? "SECTOR DEFAULT" : "NONE SET"}</span>
        </Tip>
        {!edit && <button onClick={start} style={{ ...chipBtn(false, C.ink), marginLeft: "auto" }}>✎ set</button>}
      </div>
      {!edit && r.macro.map((d, i) => (
        <KV key={i} fs={fs} k={`${i + 1}. ${fmtDrv(d)}`} tip={DRIVER_STATUS[d.status]?.tip}
          v={<span><b style={{ color: statusColor(d.status), fontWeight: 600 }}>{DRIVER_STATUS[d.status]?.label}</b> · 1M {sgnUnit(d.d1 === null || d.d1 === undefined ? null : d.d1 * d.s, d.unit)} · 3M {sgnUnit(d.d3 === null || d.d3 === undefined ? null : d.d3 * d.s, d.unit)} · 6M {sgnUnit(d.d6 === null || d.d6 === undefined ? null : d.d6 * d.s, d.unit)}</span>} />
      ))}
      {!edit && !r.macro.length && <div style={{ ...smallMono(fs), padding: "2px 0" }}>No driver set for {r.sec || "this sector"} — the gate is left open. ✎ set one if a macro series drives this name.</div>}
      {edit && (
        <div style={{ display: "grid", gap: 4 }}>
          {edit.map((d, i) => (
            <div key={i} style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <select value={d.id} onChange={e => setEdit(x => x.map((y, j) => (j === i ? { ...y, id: e.target.value } : y)))} style={sel} aria-label="Driver">
                {[...new Set([...DRIVER_CHOICES, d.id])].map(id => <option key={id} value={id}>{label(id)}</option>)}
              </select>
              <select value={d.s} onChange={e => setEdit(x => x.map((y, j) => (j === i ? { ...y, s: Number(e.target.value) } : y)))} style={sel} aria-label="Which way helps">
                <option value={1}>↑ helps</option><option value={-1}>↓ helps</option>
              </select>
              <button onClick={() => setEdit(x => x.filter((_, j) => j !== i))} aria-label="Remove driver" style={{ border: "none", background: "none", color: C.faint, cursor: "pointer" }}>×</button>
            </div>
          ))}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {edit.length < 3 && <button onClick={() => setEdit(x => [...x, { id: DRIVER_CHOICES[0], s: 1 }])} style={chipBtn(false, C.ink)}>+ driver</button>}
            <button onClick={save} style={chipBtn(true, C.ink)}>save</button>
            {r.drvSrc === "yours" && <button onClick={async () => { await R.setDrivers(r.t, null); setEdit(null); }} style={chipBtn(false, C.ink)}>sector default</button>}
            <button onClick={() => setEdit(null)} style={chipBtn(false, C.ink)}>cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

// Your lists: put a name on watching or traps whatever the gates say, take it off the radar, or hand it back to the gates.
function Lists({ r, R, fs }) {
  const [removing, setRemoving] = useState(false);
  const [why, setWhy] = useState("");
  const btn = { ...chipBtn(false, C.ink), padding: "3px 10px", fontSize: 10 };
  const gate = r.gate === "none" ? "not in the pool" : r.gate;
  const where = r.removed ? `Removed by you on ${fmtDayY(r.hide.at)}${r.hide.why ? ` — ${r.hide.why}` : ""}. It comes back by itself if a new change of materiality 2+ is dated after that day.`
    : r.pin ? `On ${r.pin.list === "trap" ? "traps" : "watching"} because you put it there on ${fmtDayY(r.pin.at)}${r.pin.why ? ` (${r.pin.why})` : ""}. The gates alone say: ${gate}.`
    : `On ${r.tier === "trap" ? "traps" : r.tier} by the gates.${r.back ? " Back after you removed it: a new change is dated since." : ""}`;
  const remove = async () => { await R.removeName(r.t, why.trim() || null); setRemoving(false); setWhy(""); };
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
      <Tip tip={{ t: "Your lists", d: ["→ watching keeps a name on the watching list even if it leaves the pool (it moves up to candidate by itself if all four gates pass).",
        "→ traps keeps it on traps whatever the gates say.", "× remove takes it off the radar's lists; it is still scanned and comes back, marked, when a new change of materiality 2+ is dated after the day you removed it."],
        r: "Saved with the radar's state (Supabase with the app key, and this browser). + watchlist on the line below adds the name to your Gloomberg watchlist — a separate list." }}>
        <span style={kickerStyle(fs)}>LISTS</span>
      </Tip>
      <span style={{ fontFamily: SERIF, fontSize: fs(12), color: C.sub, flex: "1 1 260px" }}>{where}</span>
      {r.pin?.list !== "watching" && <button onClick={() => R.pinTo(r.t, "watching")} style={btn}>→ watching</button>}
      {r.pin?.list !== "trap" && <button onClick={() => R.pinTo(r.t, "trap")} style={btn}>→ traps</button>}
      {r.pin && <button onClick={() => R.unpin(r.t)} style={btn} title="Take your list choice off: the gates decide again">gates decide</button>}
      {r.removed || r.back ? <button onClick={() => R.restore(r.t)} style={btn}>{r.back ? "keep it back" : "restore"}</button>
        : <button onClick={() => setRemoving(x => !x)} style={{ ...btn, ...(removing ? { background: C.ink, color: "#fff", borderColor: C.ink } : {}) }}>× remove…</button>}
      {removing && (
        <span style={{ display: "flex", gap: 6, flex: "1 1 100%" }}>
          <input value={why} onChange={e => setWhy(e.target.value)} autoFocus placeholder="why (optional) — e.g. no edge in this sector" onKeyDown={e => e.key === "Enter" && remove()}
            style={{ ...inputStyle, fontSize: fs(10.5), padding: "4px 6px", flex: "1 1 260px" }} />
          <button onClick={remove} style={{ ...chipBtn(true, C.ink), padding: "4px 12px", fontSize: 10 }}>remove from radar</button>
        </span>
      )}
    </div>
  );
}

function Decide({ r, R, w, today, fs }) {
  const [mode, setMode] = useState(null);
  const [why, setWhy] = useState("");
  const [review, setReview] = useState(plusDays(today, 30));
  const [err, setErr] = useState(null);
  const [copied, setCopied] = useState(false);
  const d = r.dec;
  const inp = { ...inputStyle, fontSize: fs(10.5), padding: "4px 6px" };
  const add = async () => {
    setErr(null);
    const pos = positives(r);
    const reason = `Watchlist Screen ${today}: ${pos.length ? pos.slice(0, 3).map(e => `${e.what} (${e.d})`).join("; ") : "flagged"}. ${fmtPct(r.st?.offHi)} off the 52-week high.`;
    const item = { ticker: r.t, name: r.name, sector: GB_SECTOR[r.sec] || "", country: COUNTRY[r.m] || "", asset_type: "Stock", reason_added: reason.slice(0, 900) };
    const meta = { purpose: ["invest"], ...(r.m === "JP" && r.nl ? { local: r.nl, localSrc: "user" } : {}) };
    const res = await w.addName(item, meta);
    if (!res.ok) { setErr(res.error); return; }
    await R.decide(r.t, { d: "add", why: reason.slice(0, 400) });
  };
  const save = async kind => {
    if (!why.trim()) { setErr(kind === "watch" ? "say what you are waiting for" : "say why you are passing"); return; }
    setErr(null);
    await R.decide(r.t, { d: kind, why: why.trim(), review: kind === "watch" ? review : null });
    setMode(null); setWhy("");
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(noteHeader(r, today)); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { setErr("clipboard not available in this browser"); }
  };
  const canDecide = r.tier === "candidate" || r.tier === "watching" || r.tier === "trap" || r.trim;
  return (
    <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 8, paddingTop: 8 }}>
      <Lists r={r} R={R} fs={fs} />
      <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
        <span style={kickerStyle(fs)}>DECISION</span>
        {d ? (
          <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink }}>
            <b>{d.d === "add" ? "Added to your watchlist" : d.d === "watch" ? "Watching" : "Passed"}</b> on {fmtDayY(d.at)}{d.why ? ` — ${d.why}` : ""}{d.review ? ` · review ${fmtDayY(d.review)}` : ""}
            {r.overdue && <b style={{ color: C.red }}> · review date passed</b>}
          </span>
        ) : r.due ? (
          <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: r.overdue ? C.red : C.ink }}>
            Decide by <b>{fmtDayY(r.due)}</b>. If the reward-to-risk passes 3:1 and you still choose to watch, write down the one fact that would change it — otherwise it is fortification, not diligence.
          </span>
        ) : <span style={{ fontFamily: SERIF, fontSize: fs(12), color: C.sub }}>{r.tier === "watching" ? `Not a candidate yet — ${r.missing.join("; ")}.` : r.tier === "trap" ? `Trap: ${r.why}.` : r.trim ? `Trim prompt: ${r.trim.why}.` : "In the pool; no qualifying change."}</span>}
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
        {canDecide && !r.own && <button onClick={add} disabled={w.busy || d?.d === "add"} style={{ ...chipBtn(false, C.red), color: C.red, borderColor: `${C.red}66`, padding: "3px 10px", fontSize: 10 }}>+ watchlist</button>}
        {r.own && <span style={smallMono(fs)}>{r.held ? "held" : "on your watchlist"} — see Watchlist Names</span>}
        {canDecide && <button onClick={() => setMode(x => (x === "watch" ? null : "watch"))} style={{ ...chipBtn(mode === "watch", C.ink), padding: "3px 10px", fontSize: 10 }}>watch…</button>}
        {canDecide && <button onClick={() => setMode(x => (x === "pass" ? null : "pass"))} style={{ ...chipBtn(mode === "pass", C.ink), padding: "3px 10px", fontSize: 10 }}>pass…</button>}
        {d && <button onClick={() => R.decide(r.t, null)} style={{ ...chipBtn(false, C.ink), padding: "3px 10px", fontSize: 10 }}>clear decision</button>}
        <Tip underline={false} tip="Copies the opening fields of your deep-dive template, filled from the radar, with a dated timeline of the change events and their sources — to paste into the note.">
          <button onClick={copy} style={{ ...chipBtn(copied, C.ink), padding: "3px 10px", fontSize: 10 }}>{copied ? "copied ✓" : "⧉ copy note header"}</button>
        </Tip>
        {err && <span style={smallMono(fs, C.red)}>⚠ {err}</span>}
      </div>
      {mode && (
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
          <input value={why} onChange={e => setWhy(e.target.value)} autoFocus placeholder={mode === "watch" ? "waiting for… (the one fact that would change it)" : "why pass…"}
            onKeyDown={e => e.key === "Enter" && save(mode)} style={{ ...inp, flex: "1 1 260px" }} />
          {mode === "watch" && <label style={smallMono(fs)}>review <input type="date" value={review} onChange={e => setReview(e.target.value)} style={inp} /></label>}
          <button onClick={() => save(mode)} style={{ ...chipBtn(true, C.ink), padding: "4px 12px", fontSize: 10 }}>save</button>
        </div>
      )}
    </div>
  );
}

export default function RadarDetail({ r, R, w, m, today }) {
  const fs = useFs();
  const s = r.st, f = r.f, c = r.change;
  const thin = r.adv !== null && r.adv !== undefined && r.adv < RADAR_RULES.thinUsd;
  return (
    <div onClick={e => e.stopPropagation()}
      style={{ position: "sticky", left: 0, width: "min(100%, calc(100vw - 64px))", background: "#fff", border: `1px solid ${C.line}`, borderRadius: 8,
        padding: "10px 12px", margin: "4px 0 10px", cursor: "default", animation: "fadeIn 0.2s ease" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
        <span style={{ fontFamily: SERIF, fontSize: fs(14), fontWeight: 700, color: C.ink }}>{r.name}</span>
        <span style={smallMono(fs)}>{r.t}{r.nl && r.nl !== r.name ? ` · ${r.nl}` : ""} · {COUNTRY[r.m]} · {r.sec || "—"}{r.ind ? ` · ${r.ind}` : ""}{r.size ? ` · TOPIX ${r.size}` : ""}</span>
        {r.missing?.length > 0 && <span style={{ ...smallMono(fs, C.amber), marginLeft: "auto" }}>open: {r.missing.join(" · ")}</span>}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(260px,100%),1fr))", gap: 14 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 3 }}>
            <Tip tip={{ t: "Change timeline", d: "Dated change events from 12 months of headlines (English, and Japanese for Tokyo names), tagged by a model and grouped where several headlines report one event. Dated by the earliest headline.",
              r: "✓ = a company release or 2+ outlets. Headlines are SECONDARY: confirm an event in the company's own release (TDnet, EDGAR, ASX) before relying on it." }}>
              <span style={kickerStyle(fs)}>CHANGE TIMELINE · 12 MONTHS</span>
            </Tip>
            <button onClick={() => R.rescan([r])} disabled={R.scan.busy} style={{ ...chipBtn(false, C.ink), marginLeft: "auto" }}>{R.scan.busy ? "scanning…" : "↺ re-scan"}</button>
          </div>
          <div style={{ maxHeight: 280, overflowY: "auto" }}>
            {c.events.map((e, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: `${Math.max(64, fs(64))}px 14px minmax(0,1fr)`, gap: 4, padding: "3px 0", borderBottom: `1px solid ${C.line2}`, alignItems: "baseline" }}>
                <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub }}>{fmtDayY(e.d)}</span>
                <span style={{ fontFamily: MONO, fontSize: fs(10), color: dirColor(e.dir) }}>{arrow(e.dir)}</span>
                <span style={{ minWidth: 0 }}>
                  <Tip underline={false} tip={e.score !== undefined ? { t: "How much it counts", d: [`materiality ${e.mat} × recency ${(e.base / (e.mat || 1)).toFixed(2)} = ${e.base.toFixed(2)}`,
                    `× ${e.mult} for ${CHANGE_CATS[e.cat]?.label || e.cat} ${e.dir > 0 ? "improving" : "worsening"} the outlook (${c.preset})`, e.decay < 1 ? `× ${e.decay} as a repeat of the same kind of change` : null, `= ${e.score}`].filter(Boolean) } : null}>
                    <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.mute, letterSpacing: "0.05em", marginRight: 5 }}>{(CHANGE_CATS[e.cat]?.label || e.cat).toUpperCase()}{e.mat >= 3 ? " · MAJOR" : ""}{e.score !== undefined ? ` · ${e.dir > 0 ? "+" : "−"}${e.score}` : ""}</span>
                  </Tip>
                  <span style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink }}>{e.what}</span>
                  {e.title && <span style={{ display: "block", ...smallMono(fs), fontSize: fs(10), lineHeight: 1.35 }}>
                    {e.link ? <a href={e.link} target="_blank" rel="noreferrer" style={{ color: C.sub }}>{e.title.length > 110 ? `${e.title.slice(0, 110)}…` : e.title}</a> : e.title}
                    {" · "}{e.outlet || "—"}{e.n > 1 ? ` + ${e.n - 1} more outlet${e.n > 2 ? "s" : ""}` : ""}{e.conf ? <b style={{ color: C.green }}> ✓</b> : " · single source"}
                  </span>}
                </span>
              </div>
            ))}
            {!c.events.length && <div style={{ ...smallMono(fs), padding: "4px 0" }}>{c.status === "unscanned" ? "Not scanned yet — it is in the queue (deepest resets first), or ↺ re-scan now." : r.ev?.err && !r.ev?.n ? `⚠ ${r.ev.err}` : `No change events in ${r.ev?.n || 0} headlines.`}</div>}
          </div>
          {r.ev && <div style={{ ...smallMono(fs), marginTop: 3, fontSize: fs(10) }}>Scanned {fmtDayY(new Date(r.ev.at).toISOString().slice(0, 10))} · {r.ev.n} headlines · net +{c.pos} / −{c.neg} ({c.preset}){r.r10?.length ? ` · Rule 10 checked on ${r.r10.length} event${r.r10.length > 1 ? "s" : ""}` : ""}</div>}
        </div>

        <div>
          <div style={{ ...kickerStyle(fs), marginBottom: 3 }}>THE RESET (GATE 1)</div>
          <KV fs={fs} k="Last" v={s ? `${s.ccy || ""} ${fmtPx(s.last)} · ${fmtDayY(s.lastDate)}` : "—"} />
          <KV fs={fs} k="52-week range" v={s ? `${fmtPx(s.lo52)} – ${fmtPx(s.hi52)}` : "—"} />
          <KV fs={fs} k="Off the high · above the low" v={s ? `${fmtPct(s.offHi)} · ${fmtPct(s.upLo)}` : "—"} />
          <KV fs={fs} k={`vs ${IDX_LABEL[r.m]} 3M · 6M`} v={`${fmtPp(r.pool?.rel3m)} · ${fmtPp(r.pool?.rel6m)}`} />
          <KV fs={fs} k="High · low set" v={s ? `${s.dHi} · ${s.dLo} sessions ago` : "—"} />
          <KV fs={fs} k="P/E fwd · P/B · yield" v={f ? `${fmtX(f.fpe)} · ${fmtX(f.pb)} · ${f.dy !== null && f.dy !== undefined ? `${f.dy.toFixed(1)}%` : "—"}` : "—"} />
          <KV fs={fs} k="Market cap" v={f?.mcap ? `${f.ccy || ""} ${fmtBig(f.mcap)}` : "—"} />
          <KV fs={fs} k="Traded a day (3M)" tip={`Thin = under USD ${RADAR_RULES.thinUsd / 1e6}m a day: a slow exit — use a higher hurdle rate and a smaller position.`}
            v={r.adv ? `USD ${fmtBig(r.adv)}${thin ? " · thin" : ""}` : "—"} tone={thin ? C.amber : undefined} />
          <div style={{ marginTop: 8 }}>
            <Tip tip={{ t: "Balance sheet (Gate 4)", d: "Latest annual figures from Yahoo's fundamentals timeseries (consolidated). Refinancing dates and covenants are not in this feed — check the annual report.", src: "Yahoo · SECONDARY-reliable" }}>
              <span style={kickerStyle(fs)}>BALANCE SHEET (GATE 4){r.bs?.bsDate ? ` · ${fmtDayY(r.bs.bsDate).toUpperCase()}${r.bs.bsInterim ? " INTERIM" : ""}` : ""}</span>
            </Tip>
            {r.nc && (r.nc.status === "cash" || r.nc.status === "debt") && (
              <KV fs={fs} k={r.nc.status === "cash" ? "Net cash · % of market cap" : "Net debt · % of market cap"} tip={netCashTip(r)}
                v={`${r.nc.ccy} ${fmtBig(Math.abs(r.nc.net))} · ${fmtNcPct(Math.abs(r.nc.pct))}`} />
            )}
            {r.trap.notes.filter(n => !(n === "net cash" && r.nc?.status === "cash")).map((n, i) => <div key={i} style={{ fontFamily: MONO, fontSize: fs(10), color: r.trap.status === "fail" ? C.red : r.trap.status === "warn" ? C.amber : C.ink, padding: "2px 0", borderBottom: `1px solid ${C.line2}` }}>{n}</div>)}
          </div>
        </div>

        <Drivers r={r} R={R} m={m} fs={fs} />
      </div>

      <Decide r={r} R={R} w={w} today={today} fs={fs} />
    </div>
  );
}
