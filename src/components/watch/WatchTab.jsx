import NamesView from "./NamesView.jsx";
import RadarView from "./RadarView.jsx";
import { useRadar } from "../../radarMonitor.js";

// ◎ Watchlist → Watchlist Names (synced with Gloomberg: prices, valuation, news, levels)
// and Watchlist Screen (TOPIX 500, S&P 500 and ASX 200 screened for resets with a change
// underway). The Screen's hook lives here so its state survives switching between the two;
// it loads only while the Screen is open.
export default function WatchTab({ view, w, m, results, setAppKey }) {
  const R = useRadar({ active: view === "screen", m, w });
  return view === "screen" ? <RadarView R={R} w={w} m={m} /> : <NamesView w={w} results={results} setAppKey={setAppKey} />;
}
