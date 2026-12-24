// The Focus dials' state (News → Breaking): levels per topic, your own topics, presets
// and the 72-hour fade. Lives in App because the dials also steer the briefs and the
// Macro headlines, so they must be loaded and lapse whichever tab is open.

import { useState, useEffect, useRef, useCallback } from "react";
import { SK, sGet, sSet } from "./storage.js";
import { setTopicDials, setCustomTopics, normalizeDialRecords, expireDials, levelsOf, applyPreset } from "./topicDials.js";

const CHECK_MS = 5 * 60 * 1000;

export function useTopicDials() {
  // Records { [topicId]: { level, setAt, pinned } } — see src/topicDials.js
  const [dials, setDials] = useState({});
  const [customTopics, setCustom] = useState([]);   // [{ id, terms }]
  const [lapsed, setLapsed] = useState([]);         // Up/Focus settings that just faded
  const [presetUndo, setPresetUndo] = useState(null);
  const [, tick] = useState(0);                     // re-render so countdowns stay current
  const ref = useRef({});

  // Module copy first (the scoring functions read it), then React state.
  const apply = useCallback((records, save = true) => {
    setTopicDials(levelsOf(records)); ref.current = records; setDials(records);
    if (save) sSet(SK.topicDials, records);
  }, []);
  const choose = useCallback(next => apply(normalizeDialRecords(next)), [apply]);
  // Lapse Up/Focus settings past 72h and say so in the strip.
  const lapse = useCallback(records => {
    const { records: kept, expired } = expireDials(records);
    if (expired.length) setLapsed(p => [...p.filter(e => !expired.some(x => x.id === e.id)), ...expired]);
    return kept;
  }, []);

  useEffect(() => {
    (async () => {
      // Custom topics first: dial records on them are only valid once they exist.
      const [ct, td] = await Promise.all([sGet(SK.customTopics), sGet(SK.topicDials)]);
      if (Array.isArray(ct)) setCustom(setCustomTopics(ct));
      if (td && typeof td === "object") {
        const kept = lapse(normalizeDialRecords(td));
        apply(kept, JSON.stringify(kept) !== JSON.stringify(td));
      }
    })();
    const id = setInterval(() => {
      const kept = lapse(ref.current);
      if (Object.keys(kept).length !== Object.keys(ref.current).length) choose(kept);
      tick(t => t + 1);
    }, CHECK_MS);
    return () => clearInterval(id);
  }, [apply, choose, lapse]);

  // Custom topics change the topic set, so dials on a removed topic are dropped
  // and every article re-matches (setCustomTopics clears the match cache).
  const chooseCustom = useCallback(list => {
    const clean = setCustomTopics(list);
    setCustom(clean); sSet(SK.customTopics, clean);
    choose(ref.current);
  }, [choose]);
  // Presets replace the dials in one step; what was there is kept so it can be undone.
  const choosePreset = useCallback(preset => { setPresetUndo(ref.current); choose(applyPreset(ref.current, preset)); }, [choose]);
  const undoPreset = useCallback(() => { if (presetUndo) { choose(presetUndo); setPresetUndo(null); } }, [presetUndo, choose]);
  const restoreLapsed = useCallback(() => {
    const now = Date.now(), next = { ...ref.current };
    lapsed.forEach(({ id, level }) => { if (!next[id]) next[id] = { level, setAt: now, pinned: false }; });
    choose(next); setLapsed([]);
  }, [lapsed, choose]);
  const raise = useCallback(ids => { const next = { ...ref.current }; ids.forEach(id => { next[id] = { level: "up", pinned: false }; }); choose(next); }, [choose]);

  return { dials, choose, customTopics, chooseCustom, lapsed, restoreLapsed, clearLapsed: () => setLapsed([]), choosePreset, undoPreset, canUndoPreset: !!presetUndo, raise };
}
