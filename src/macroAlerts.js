// ═══════════════════════════════════════════════════════════════════════════════
// MACRO MONITOR — in-app alerts (Phase 1; push via Telegram is Phase 4)
// ═══════════════════════════════════════════════════════════════════════════════
// updateAlerts(state, { results, series, health }) → next state. Pure function:
// the hook persists the state and shows browser notifications for new alerts.
//
// Kinds
//   signal  an auto signal changed status. To "met" = ACT; to "partial" = WATCH;
//           easing back = INFO. A 24h cooldown per signal stops a value hovering
//           at a threshold from firing repeatedly (it only re-fires if more severe).
//   move    a series' latest daily move passed its `move` threshold — once per
//           series per data date. INFO.
//   source  a data source started failing — once per source per day. INFO.
//   leadcb  a lead central bank moved (WATCH if it is a turn or ends a long
//           hold, else INFO), or the lead banks started moving together
//           (WATCH) — src/macroLeadBanks.js
//   layer   a stress layer turned red or green (WATCH) or left red/green (INFO);
//           a daily-data layer indicator flipped to bearish or all-clear (INFO)
//           — src/macroLayers.js. Indicators read from board signals are left
//           to those signals' own alerts.
//   fortify an add rule (signals 20, 21) has been met for 7 days with no
//           decision logged against it (WATCH) — the spec's FORTIFY_CHECK.
//           Needs the decision log (`decisions`); skipped without it.
// The first run records a baseline and raises nothing, so opening the page for
// the first time doesn't flood the inbox with every signal already in place.

import { SIGNAL_MAP } from "./data/macroSignals.js";
import { SOURCE_META } from "./data/macroSeries.js";
import { leadAlertUpdate } from "./macroLeadBanks.js";
import { layerLine } from "./macroLayers.js";

const DAY = 86400000;
const MAX_ALERTS = 120;
export const SEV_RANK = { info: 0, watch: 1, act: 2 };
const RANK = { na: -1, unset: -1, not: 0, partial: 1, met: 2 };
const STATUS_WORD = { met: "met", partial: "partly met", not: "not met" };

export const emptyAlertState = () => ({ baseline: false, last: {}, alerts: [], moves: {}, srcDown: {}, flips: 0, lead: null, leadCluster: null,
  layerTone: {}, indStatus: {}, metAt: {}, fortified: {} });
const FORTIFY_IDS = ["s20", "s21"];
const FORTIFY_DAYS = 7;
const IND_WORD = { bearish: "bearish", all_clear: "all-clear", neutral: "neutral" };

const sg = (v, dp) => `${Number(Math.abs(v).toFixed(dp)) === 0 ? "±" : v > 0 ? "+" : "−"}${Math.abs(v).toFixed(dp)}`;
const fmtMove = (s, v) => (s.chg === "pct" ? `${sg(v, 1)}%` : s.chg === "bp" ? `${sg(v, 0)}bp` : sg(v, 2));

export function updateAlerts(prev, { results, series, health, layers = null, decisions = null, now = Date.now() }) {
  const st = { ...emptyAlertState(), ...(prev || {}) };
  const last = { ...st.last };
  const moves = { ...st.moves };
  const srcDown = { ...st.srcDown };
  const fresh = [];
  let flips = st.flips || 0;
  const today = new Date(now).toISOString().slice(0, 10);

  // Signals
  for (const [id, r] of Object.entries(results || {})) {
    const sig = SIGNAL_MAP[id];
    if (!sig?.auto) continue;
    const before = last[id];
    if (r.status === "na") continue;          // data gap: keep the last known status
    last[id] = r.status;
    if (!st.baseline || before === undefined || before === r.status) continue;
    flips++;
    const up = RANK[r.status] > RANK[before];
    const sev = r.status === "met" ? "act" : up ? "watch" : "info";
    const recent = st.alerts.find(a => a.kind === "signal" && a.ref === id && now - a.at < DAY);
    if (recent && SEV_RANK[recent.sev] >= SEV_RANK[sev]) continue;
    fresh.push({
      kind: "signal", ref: id, sev,
      title: `Signal ${sig.n} ${up ? "now" : "no longer"} ${STATUS_WORD[up ? r.status : before]}: ${sig.label}`,
      detail: `${r.value}${up ? "" : ` (now ${STATUS_WORD[r.status]})`}`,
      action: r.status === "met" ? sig.action : null,
      guard: up ? sig.guard : null,
    });
  }

  // Daily moves
  for (const s of Object.values(series || {})) {
    if (!s.move || s.chg1d === null || s.chg1d === undefined || !s.lastDate || s.hidden) continue;
    const hit = s.upOnly ? s.chg1d >= s.move : Math.abs(s.chg1d) >= s.move;
    if (!hit || moves[s.id] === s.lastDate) continue;
    moves[s.id] = s.lastDate;
    if (!st.baseline) continue;
    fresh.push({ kind: "move", ref: s.id, sev: "info",
      title: `${s.label} ${fmtMove(s, s.chg1d)} on ${s.lastDate}`,
      detail: `Threshold ${s.upOnly ? "+" : "±"}${s.move}${s.chg === "pct" ? "%" : "bp"} for a daily move.` });
  }

  // Sources
  for (const [src, h] of Object.entries(health || {})) {
    const down = !!h.error || (h.requested > 0 && h.ok === 0);
    if (!down) { delete srcDown[src]; continue; }
    if (srcDown[src] === today) continue;
    srcDown[src] = today;
    if (!st.baseline) continue;
    const firstErr = h.error || Object.values(h.errors || {})[0] || "no data";
    fresh.push({ kind: "source", ref: src, sev: "info",
      title: `${SOURCE_META[src]?.label || src} unavailable`,
      detail: `${firstErr}. Tiles fall back to another source where one is listed; otherwise they show the last stored value with its date.` });
  }

  // Lead central banks
  const lb = leadAlertUpdate(st, series || {}, { today });
  if (st.baseline) fresh.push(...lb.fresh);

  // Stress layers
  const layerTone = { ...(st.layerTone || {}) }, indStatus = { ...(st.indStatus || {}) };
  const cooled = ref => st.alerts.some(a => a.kind === "layer" && a.ref === ref && now - a.at < DAY);
  for (const L of layers?.layers || []) {
    const before = layerTone[L.id];
    if (L.tone === "na") continue;
    layerTone[L.id] = L.tone;
    if (!st.baseline || before === undefined || before === L.tone) continue;
    const into = L.tone === "red" || L.tone === "green";
    if (!into && before !== "red" && before !== "green") continue;
    if (cooled(L.id)) continue;
    fresh.push({ kind: "layer", ref: L.id, sev: into ? "watch" : "info",
      title: `Stress layer ${L.n} (${L.name}) ${into ? `turned ${L.tone}` : `no longer ${before}`}`,
      detail: layerLine(L),
      guard: into ? "one of the board's rules (signals 19–21) fires — a layer colour is a count, not a trade." : null });
  }
  for (const x of Object.values(layers?.indicators || {})) {
    if (x.ind.detail || (x.ind.feed && x.ind.feed !== "auto") || !IND_WORD[x.status]) continue;
    const before = indStatus[x.id];
    indStatus[x.id] = x.status;
    if (!st.baseline || before === undefined || before === x.status || x.status === "neutral" || cooled(x.id)) continue;
    fresh.push({ kind: "layer", ref: x.id, sev: "info",
      title: `${x.id} ${x.ind.name} now ${IND_WORD[x.status]}`,
      detail: `${x.now || ""}${x.now ? " · " : ""}${x.status === "bearish" ? `bearish when ${x.ind.bearText}` : `all-clear when ${x.ind.clearText}`} (was ${IND_WORD[before] || before})` });
  }

  // Fortification check: an add rule met for a week with nothing logged.
  const metAt = { ...(st.metAt || {}) }, fortified = { ...(st.fortified || {}) };
  for (const id of FORTIFY_IDS) {
    const r = results?.[id];
    if (r?.status === "met") metAt[id] ||= now;
    else if (r && r.status !== "na") { delete metAt[id]; delete fortified[id]; }
  }
  if (decisions && st.baseline) {
    for (const [id, at] of Object.entries(metAt)) {
      if (now - at < FORTIFY_DAYS * DAY || fortified[id] === at) continue;
      const logged = decisions.some(d => d.signal_id === id && Date.parse(d.created_at || 0) >= at);
      if (logged) continue;
      fortified[id] = at;
      const sig = SIGNAL_MAP[id];
      fresh.push({ kind: "fortify", ref: id, sev: "watch",
        title: `Fortification check: signal ${sig.n} (${sig.short}) met ${Math.floor((now - at) / DAY)} days ago, no action logged`,
        detail: `${sig.label}. The pre-set action is the decision: log acted, deferred (naming the reading you are waiting for) or no action. "Waiting for more information" is not an action unless you can name the reading that would change it.`,
        action: sig.action });
    }
  }

  const stamped = fresh.map((a, i) => ({ ...a, id: `${now}-${i}`, at: now, read: false }));
  return {
    baseline: true, last, moves, srcDown, flips, lead: lb.lead, leadCluster: lb.leadCluster, layerTone, indStatus, metAt, fortified,
    alerts: [...stamped, ...st.alerts].slice(0, MAX_ALERTS),
    newAlerts: stamped,
  };
}

export const unreadCount = st => (st?.alerts || []).filter(a => !a.read).length;
