import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAppKey } from "./macroSync.js";
import { SK, sGet, sSet } from "./storage.js";
import { localDay, useNow } from "./useNow.js";
import { watchApi } from "./watchMonitor.js";
import { EMPTY_DESK, bringBackEntry, mergeDesk, needsPush, putOffEntry, unsettled } from "./decisionDesk.js";
import { openDecisions, sortDecisions } from "./decisionsDue.js";
import { shortName } from "./filings.js";
import { SIGNAL_MAP } from "./data/macroSignals.js";
import { fmtDate } from "./macroFormat.js";

// ══════════════════════════════════════════════════════════════
// DECISIONS DUE — state hook
// ══════════════════════════════════════════════════════════════
// Lives in App so Today, the badges and the holdings card all respect what you put off.
// Every answer is saved in this browser first and then sent to the server (api/_desk.js),
// which merges it with other browsers' copies and carries out decisions on names. If the
// server can't be reached it is sent again when the list next loads.

const TOAST_MS = 15000;

export const titleOf = x => (x.kind === "name" ? shortName(x.r) : x.kind === "screen" ? x.name || x.ticker : x.kind === "alert" ? x.a.title
  : SIGNAL_MAP[x.d.signal_id]?.label || x.d.note || "Macro decision");
const SNAP = a => ({ title: a.title, detail: a.detail, action: a.action, guard: a.guard, ref: a.ref, kind: a.kind, sev: a.sev, at: a.at });

export function useDecisionDesk({ w, m, view }) {
  const today = localDay(useNow());
  const [mine, setMine] = useState(EMPTY_DESK);
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [toast, setToast] = useState(null);
  const mineRef = useRef(EMPTY_DESK), sending = useRef(false), more = useRef(false);

  useEffect(() => { sGet(SK.decisionDesk).then(d => { if (d?.items) { mineRef.current = mergeDesk(mineRef.current, d); setMine(mineRef.current); } setReady(true); }); }, []);
  // The Watchlist Screen's candidates, from its last run.
  useEffect(() => { sGet(SK.radarSummary).then(setScreen); }, [view]);

  const keep = useCallback(next => { mineRef.current = next; setMine(next); sSet(SK.decisionDesk, next); }, []);

  const { reload } = w, { syncAll, logDecision, resolveDecision, markRead } = m;
  const push = useCallback(async () => {
    if (!getAppKey()) return;
    if (sending.current) { more.current = true; return; }
    sending.current = true;
    try {
      let carried = false;
      do {
        more.current = false;
        carried ||= unsettled(mineRef.current).length > 0;
        const { desk, errors } = await watchApi("desk", { method: "POST", body: { desk: mineRef.current } });
        keep(mergeDesk(mineRef.current, desk));
        setSaveError(errors?.length ? errors[0] : null);
      } while (more.current);
      if (carried) { reload(); syncAll(); }      // Gloomberg's deferrals and the decision log have changed
    } catch (e) { setSaveError(e.message); }
    finally { sending.current = false; }
  }, [keep, reload, syncAll]);

  const serverDesk = w.list?.desk;
  useEffect(() => { if (ready && serverDesk && needsPush(mineRef.current, serverDesk)) push(); }, [ready, serverDesk, push]);

  const desk = useMemo(() => mergeDesk(mine, serverDesk), [mine, serverDesk]);
  const open = useMemo(() => openDecisions({ rows: w.rows, list: w.list, quotes: w.quotes, decisions: m.decisions, alerts: m.alerts, screen, desk, today }),
    [w.rows, w.list, w.quotes, m.decisions, m.alerts, screen, desk, today]);
  const groups = useMemo(() => sortDecisions(open, desk, today), [open, desk, today]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(t => (t === toast ? null : t)), TOAST_MS);
    return () => clearTimeout(id);
  }, [toast]);

  const put = useCallback(patch => { keep(mergeDesk({ items: patch.items || {}, pause: patch.pause || null }, mergeDesk(mineRef.current, serverDesk))); push(); }, [keep, push, serverDesk]);
  const entry = key => mergeDesk(mineRef.current, serverDesk).items[key];

  const bringBack = key => {
    const e = entry(key);
    if (e?.until) put({ items: { [key]: bringBackEntry(e, today) } });
    setToast(null);
  };
  const putOff = (x, until, why) => {
    put({ items: { [x.key]: { ...putOffEntry(entry(x.key), x, until, why), ...(x.kind === "alert" ? { snap: SNAP(x.a) } : {}) } } });
    if (x.kind === "alert") markRead([x.a.id]);
    setToast({ text: `${titleOf(x)}: back on ${fmtDate(until)}`, undo: () => bringBack(x.key) });
  };
  const resume = () => { put({ pause: { at: Date.now(), until: null } }); setToast(null); };
  const pauseAll = until => {
    const risk = Object.fromEntries(open.filter(x => x.risk.length).map(x => [x.ticker, x.risk]));
    put({ pause: { at: Date.now(), until, risk } });
    setToast({ text: `All decisions set aside until ${fmtDate(until)}`, undo: resume });
  };
  const undoDecision = key => {
    const e = entry(key);
    if (e?.done) put({ items: { [key]: { at: Date.now(), gone: true, undo: { at: e.at, log: e.log, day: e.day, note: e.note, defers: e.defers } } } });
    setToast(null);
  };
  const decide = async (x, { decision, note, again }) => {
    const label = decision === "acted" ? "acted" : "no action";
    if (x.kind === "name") {
      const t = x.thesis, px = x.r.q?.last ? `${x.r.q.currency || ""} ${x.r.q.last}`.trim() : null;
      const facts = [px, x.hit && `${x.hit.label} ${x.hit.value} reached`, x.review && `review was due ${x.review}`, x.defers.length && `deferred ${x.defers.length}×, first ${x.movedFrom}`,
        x.rr?.ratio && `reward to risk ${x.rr.ratio.toFixed(1)}:1`, x.times && `put off ${x.times}×`].filter(Boolean).join(" · ");
      put({ items: { [x.key]: { at: Date.now(), done: decision, note, day: today, again, facts, review: t?.next_review_date <= today ? t.next_review_date : null, defers: x.defers.map(d => d.id) } } });
      setToast({ text: `${titleOf(x)}: ${label}${again ? `, next look ${fmtDate(again)}` : ""}`, undo: () => undoDecision(x.key) });
      return;
    }
    if (entry(x.key)) put({ items: { [x.key]: { at: Date.now(), gone: true } } });   // answered: the note that it was put off goes
    if (x.kind === "macro") {
      await logDecision({ decision, note, signal_id: x.d.signal_id, value_at: x.d.note ? `was waiting for: ${x.d.note}`.slice(0, 300) : null });
      await resolveDecision(x.d.id, true);
    } else if (x.kind === "alert") {
      const sig = ["signal", "fortify"].includes(x.a.kind) ? x.a.ref : null, r = sig ? m.results?.[sig] : null;
      await logDecision({ decision, note, alert_id: x.a.id, signal_id: sig, status_at: r?.status || x.a.sev, value_at: String(r?.value || x.a.detail || "").slice(0, 300) });
      markRead([x.a.id]);
    }
    setToast({ text: `${titleOf(x)}: ${label}, in the decision log`, undo: null });
  };

  // How each name stands, for the pages that mention it: waiting, put off, or nothing open.
  const byTicker = useMemo(() => new Map([...groups.now, ...groups.later].filter(x => x.kind === "name").map(x => [x.ticker, { waiting: true }])
    .concat(groups.off.filter(x => x.kind === "name").map(x => [x.ticker, { until: x.until }]))), [groups]);
  const waiting = [...groups.now, ...groups.later];
  return {
    today, ...groups, open, waiting: waiting.length, byTicker, saveError, toast, closeToast: () => setToast(null),
    macroDue: groups.now.filter(x => x.kind === "macro").map(x => x.d), screenDue: waiting.some(x => x.kind === "screen"),
    putOff, bringBack, pauseAll, resume, decide, undoDecision,
  };
}
