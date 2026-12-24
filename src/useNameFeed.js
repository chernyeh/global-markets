// One feed per name (filings, or the results check) for the names you hold or watch: asked
// for eight to a call, sorted, so a repeat load is answered by the CDN's copy; kept in this
// browser between visits; a failed read keeps the last good answer and is tried again.

import { useState, useEffect, useRef, useCallback } from "react";
import { sGet, sSet } from "./storage.js";
import { mapLimit } from "./api.js";
import { googleTranslate } from "./translate.js";
import { watchApi } from "./watchMonitor.js";

const BATCH = 8;
export const nameArgs = r => [r.ticker, r.name, r.meta?.local || "", r.meta?.localShort || "", (r.meta?.aliases || []).slice(0, 2), r.meta?.bench || ""];

// → { byT, busy, ready, now, load(force), save(fn) }; the stored record also carries `tr`,
// translated titles (Filings).
export function useNameFeed({ kind, storeKey, staleMs, rows, active }) {
  const [store, setStore] = useState({ byT: {}, tr: {} });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const running = useRef(false), ref = useRef(store), rowsRef = useRef(rows);
  // Prices redraw the rows every few minutes; the feed is asked again only when the names change.
  const names = rows.map(r => r.ticker).join(",");
  useEffect(() => { rowsRef.current = rows; }, [rows]);

  const save = useCallback(fn => { const next = fn(ref.current); ref.current = next; setStore(next); sSet(storeKey, next); }, [storeKey]);
  useEffect(() => {
    sGet(storeKey).then(s => { if (s?.byT) { ref.current = { byT: s.byT, tr: s.tr || {} }; setStore(ref.current); } setReady(true); });
  }, [storeKey]);

  const load = useCallback(async (force = false) => {
    const rows = rowsRef.current;
    if (running.current || !rows.length) return;
    const t0 = Date.now(), had = t => ref.current.byT[t];
    const due = rows.filter(r => force || !had(r.ticker)?.at || t0 - had(r.ticker).at > staleMs).sort((a, b) => (a.ticker < b.ticker ? -1 : 1));
    if (!due.length) return;
    running.current = true; setBusy(true);
    const chunks = [];
    for (let i = 0; i < due.length; i += BATCH) chunks.push(due.slice(i, i + BATCH));
    await mapLimit(chunks, 3, async chunk => {
      let got = null, failed = "no answer";
      try { got = (await watchApi(kind, { query: { names: JSON.stringify(chunk.map(nameArgs)) } }))[kind]; } catch (e) { failed = e.message; }
      const at = Date.now();
      save(s => ({ ...s, byT: { ...s.byT, ...Object.fromEntries(chunk.map(r => {
        const f = got?.[r.ticker], old = s.byT[r.ticker];
        return [r.ticker, !f || (f.error && old?.at) ? { ...(old || {}), error: f?.error || failed } : { ...f, at }];
      })) } }));
    });
    running.current = false; setBusy(false); setNow(Date.now());
  }, [save, kind, staleMs]);
  useEffect(() => {
    if (!ready || !active) return;
    const id = setTimeout(() => load(), 50);
    return () => clearTimeout(id);
  }, [ready, active, names, load]);

  return { byT: store.byT, tr: store.tr, ready, busy, now, load, save };
}

// Titles not in English, translated as they come into view and kept in the feed's record.
export function useTranslated(shown, { tr, save }) {
  const wanted = shown.filter(x => x.lang && !tr[x.title]).map(x => x.title).join("\n");
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    const langs = Object.fromEntries(shown.map(x => [x.title, x.lang]));
    mapLimit(wanted.split("\n"), 4, async t => [t, await googleTranslate(t, langs[t])]).then(pairs => {
      const got = pairs.filter(p => Array.isArray(p) && p[1] && p[1] !== p[0]);
      if (live && got.length) save(s => ({ ...s, tr: Object.fromEntries([...Object.entries(s.tr), ...got].slice(-600)) }));
    });
    return () => { live = false; };
  }, [wanted]); // eslint-disable-line react-hooks/exhaustive-deps
}
