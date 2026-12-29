import { useMemo } from "react";
import { macroView } from "./macroView.js";
import { economyView } from "./economyView.js";
import { linksView } from "./linksView.js";
import { joinPages } from "./pageLinks.js";
import { useToday } from "./useNow.js";

// The conclusions of Macro, Today and the Watchlist, worked out once so the three pages always
// agree: each uses the others' answers. m: the macro hook · w: the watchlist hook · results:
// the results feed. No model, no request of its own.
export function useBottomLines({ m, w, results }) {
  const today = useToday();
  const { series: S, results: signals, layers, paths, pasted, userEvents } = m;
  const { rows, quotes, links, fund } = w, reports = results.byT;
  const macro = useMemo(() => macroView({ S, results: signals, layers, paths, pasted, userEvents, today }), [S, signals, layers, paths, pasted, userEvents, today]);
  const economy = useMemo(() => economyView({ S, paths, dates: fund, today }), [S, paths, fund, today]);
  const names = useMemo(() => linksView({ rows, quotes, links, results: reports, dates: fund, fulcrum: economy.fulcrum, today }), [rows, quotes, links, reports, fund, economy.fulcrum, today]);
  return useMemo(() => joinPages({ macro, economy, names, rows, links }), [macro, economy, names, rows, links]);
}
