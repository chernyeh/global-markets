import { useMemo } from "react";
import { macroView } from "./macroView.js";
import { economyView } from "./economyView.js";
import { linksView } from "./linksView.js";
import { joinPages } from "./pageLinks.js";
import { useToday } from "./useNow.js";

// A conclusion that can't be worked out never takes the app down with it: its page reads as it
// does before the data load, and the console says why.
const safely = (work, empty) => { try { return work(); } catch (e) { console.error("Bottom line:", e); return empty(); } };

// The conclusions of Macro, Today and the Watchlist, worked out once so the three pages always
// agree: each uses the others' answers. m: the macro hook · w: the watchlist hook · results:
// the results feed. No model, no request of its own.
export function useBottomLines({ m, w, results }) {
  const today = useToday();
  const { series: S, results: signals, layers, paths, pasted, userEvents } = m;
  const { rows, quotes, links, fund } = w, reports = results.byT;
  const macro = useMemo(() => safely(() => macroView({ S, results: signals, layers, paths, pasted, userEvents, today }), () => macroView({ S: {}, results: {}, today })), [S, signals, layers, paths, pasted, userEvents, today]);
  const economy = useMemo(() => safely(() => economyView({ S, paths, dates: fund, today }), () => economyView({ S: {}, today })), [S, paths, fund, today]);
  const names = useMemo(() => safely(() => linksView({ rows, quotes, links, results: reports, dates: fund, fulcrum: economy.fulcrum, today }), () => linksView({ rows: [], links: null, today })), [rows, quotes, links, reports, fund, economy.fulcrum, today]);
  return useMemo(() => safely(() => joinPages({ macro, economy, names, rows, links }), () => ({ macro, economy, names })), [macro, economy, names, rows, links]);
}
