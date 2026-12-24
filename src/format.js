// Small text and time helpers shared by the news pages, the alerts and the watchlist.

export function timeAgo(ms) {
  if(!ms) return "";
  const d=(Date.now()-ms)/60000;
  if(d<1) return "just now";
  if(d<60) return `${Math.round(d)}m ago`;
  if(d<1440) return `${Math.round(d/60)}h ago`;
  return `${Math.round(d/1440)}d ago`;
}

// Time-window options for scoping briefings/summaries by how recent their
// source articles are. h:0 ("All") disables the filter and uses every article.
export const WINDOW_OPTIONS = [
  { h:3, label:"3h" }, { h:6, label:"6h" }, { h:12, label:"12h" },
  { h:24, label:"24h" }, { h:48, label:"48h" }, { h:0, label:"All" },
];

// True when an article falls inside the given window (in hours). hours<=0 means
// no limit. Uses pubDate when present, else the time the article was fetched.
export function withinWindow(a, hours) {
  if (!hours || hours <= 0) return true;
  const t = a.pubDate ? new Date(a.pubDate).getTime() : (a.fetchedAt || 0);
  return t > 0 && (Date.now() - t) < hours * 60 * 60 * 1000;
}

// Maps a briefing-generation failure to a short, human-readable message for the UI.
export function humanizeBriefError(e) {
  const m = e?.message || "";
  if (m === "AbortError" || e?.name === "AbortError") return "Timed out — briefing took too long. Try a shorter time window.";
  if (m.includes("429")) return "Rate limited — retry shortly.";
  if (m.includes("529")) return "Service busy — retry shortly.";
  // 5xx (incl. Vercel's 504) means the synthesis exceeded the serverless time
  // limit. A shorter window / fewer articles is the fix, not a plain retry.
  if (/(^|_)5\d\d/.test(m)) return "Server timed out on a large briefing — try a shorter time window.";
  if (m === "empty_response") return "No briefing returned. Retry.";
  return `Couldn't generate briefing (${m || "unknown error"}). Retry.`;
}
