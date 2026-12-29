// What this browser keeps between visits.
//
// Two places: small settings and anything you typed stay in localStorage (about 5 million
// characters for the whole app); downloads that can be fetched again (headlines, prices,
// valuations, briefs) live in IndexedDB, which has room for hundreds of megabytes. Before
// Dec 2026 everything shared localStorage, which had come close to full, and a save that
// didn't fit was lost without a word. Now a failed save shows in the page header.

export const SK = {
  pages:     "gm_pages_v1",   // the view last open under each tab (src/pages.js)
  articles:  "gm_arts_v4",
  summaries: "gm_briefs_v4",
  lastFetch: "gm_fetch_v4",
  watchlist: "gm_watch_v4",   // keywords of the Themes view (removed Dec 2026); kept until "Clear cache"
  fontScale: "gm_fontscale_v1",
  synthModel: "gm_synthmodel_v1",
  topicDials: "gm_topicdials_v1",
  customTopics: "gm_customtopics_v1",
  // Macro monitor (src/macroMonitor.js)
  macroData:   "gm_macro_data_v1",
  macroAlerts: "gm_macro_alerts_v1",
  macroManual: "gm_macro_manual_v1",
  macroPasted: "gm_macro_pasted_v1",
  macroScen:   "gm_macro_scen_v1",
  macroEvents: "gm_macro_events_v1",
  macroNotify: "gm_macro_notify_v1",
  macroSpeech: "gm_macro_speech_v1",
  macroRead:   "gm_macro_read_v1",
  macroSyncAt: "gm_macro_syncat_v1",
  macroDecisions: "gm_macro_decisions_v1",
  macroServerRead: "gm_macro_srvread_v1",
  decisionDesk: "gm_decision_desk_v1",   // decisions put off or made (src/useDecisionDesk.js)
  // Watchlist names board (src/watchMonitor.js)
  watchList:      "gm_watch_list_v1",
  watchQuotes:    "gm_watch_quotes_v1",
  watchFund:      "gm_watch_fund_v1",
  watchAlertState:"gm_watch_alertstate_v1",
  watchAlerts:    "gm_watch_alerts_v1",
  watchDismissed: "gm_watch_dismissed_v1",
  watchLocalTried:"gm_watch_localtried_v1",
  filings: "gm_filings_v1",      // announcements for your names, by ticker
  filingsView: "gm_filings_view_v1",
  results: "gm_results_v1",      // results reactions (Rule 10) for your names, by ticker
  watchView:      "gm_watch_view_v1",   // which Watchlist view was open; read once into `pages` (Dec 2026)
  watchRemoved:   "gm_watch_removed_v1",
  watchBs:        "gm_watch_bs_v1",
  watchPh:        "gm_watch_ph_v2",   // valuation history (api/_phist.js); v2 adds EV multiples, yields, ROE
  watchFh:        "gm_watch_fh_v1",   // forward P/E as recorded (gm_kv "watch_fpe")
  watchLinks:     "gm_watch_links_v1",   // which part of the market each name follows (api/_links.js), weekly
  // Countries tab (src/components/countries/)
  countryQuotes:  "gm_country_quotes_v1",
  countryView:    "gm_country_view_v1",
  countrySub:     "gm_country_sub_v1",
  asiaQuotes:     "gm_asia_quotes_v1",
  asiaView:       "gm_asia_view_v1",
  // Watchlist Screen (src/radarMonitor.js)
  radarUni:       "gm_radar_uni_v1",
  radarScreen:    "gm_radar_screen_v1",
  radarFund:      "gm_radar_fund_v1",
  radarBs:        "gm_radar_bs_v2",
  radarState:     "gm_radar_state_v1",
  radarSummary:   "gm_radar_summary_v1",
  radarView:      "gm_radar_view_v1",
};


// Old keys with nothing left to read them; removed by "Clear cache".
const RETIRED = ["gm_watchhits_v4", "gm_em_cluster_v1", "gm_em_fetch_v1", SK.watchlist];
// Kept in IndexedDB: the large ones, all of which can be downloaded again …
const DOWNLOADS = new Set([SK.articles, SK.summaries, SK.macroData, SK.macroSpeech, SK.macroRead,
  SK.watchList, SK.watchQuotes, SK.watchFund, SK.watchBs, SK.watchPh, SK.watchFh, SK.watchLinks, SK.filings, SK.results,
  SK.countryQuotes, SK.asiaQuotes, SK.radarUni, SK.radarScreen, SK.radarFund, SK.radarBs, SK.radarState]);
// … except the Screen's own record (your marks on its names), which "Clear cache" leaves alone.
const YOURS = new Set([SK.radarState]);

const DB = "global-markets", STORE = "kv", OPEN_MS = 3000;
let dbPromise = null;
// The database, or null where the browser has none (some private windows) or it doesn't open.
function openDb() {
  dbPromise ||= new Promise(resolve => {
    if (typeof indexedDB === "undefined") { resolve(null); return; }
    const late = setTimeout(() => resolve(null), OPEN_MS);
    const done = v => { clearTimeout(late); resolve(v); };
    try {
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
      rq.onsuccess = () => {
        const db = rq.result;
        db.onversionchange = () => { db.close(); dbPromise = null; };
        db.onclose = () => { dbPromise = null; };
        done(db);
      };
      rq.onerror = () => done(null);
      rq.onblocked = () => done(null);
    } catch { done(null); }
  });
  return dbPromise;
}
const run = (db, mode, fn) => new Promise((resolve, reject) => {
  const tx = db.transaction(STORE, mode);
  const rq = fn(tx.objectStore(STORE));
  tx.oncomplete = () => resolve(rq?.result);
  tx.onerror = tx.onabort = () => reject(tx.error || rq?.error || new Error("storage error"));
});

// The last failed save, for the page header: { key, message } or null once a save works again.
let problem = null;
const watchers = new Set();
export const storageProblem = () => problem;
export function onStorageProblem(fn) { watchers.add(fn); return () => watchers.delete(fn); }
function report(key, err) {
  if (!err && problem?.key !== key) return;
  problem = err ? { key, message: err.name === "QuotaExceededError" ? "this browser's storage for the app is full" : err.message || String(err) } : null;
  if (err) console.warn("Not saved:", key, err);
  watchers.forEach(fn => fn(problem));
}

const parse = s => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsDrop = k => { try { localStorage.removeItem(k); } catch { /* storage blocked */ } };

export async function sGet(k) {
  if (!DOWNLOADS.has(k)) return parse(lsGet(k));
  const old = lsGet(k);              // saved before the move to IndexedDB, or while it was unavailable
  const db = await openDb();
  if (!db) return parse(old);
  try {
    const got = await run(db, "readonly", s => s.get(k));
    if (got !== undefined || old === null) return parse(got);
    await run(db, "readwrite", s => s.put(old, k));
    lsDrop(k);
    return parse(old);
  } catch { return parse(old); }
}

export async function sSet(k, v) {
  try {
    const text = JSON.stringify(v ?? null);
    const db = DOWNLOADS.has(k) ? await openDb() : null;
    if (db) { await run(db, "readwrite", s => s.put(text, k)); lsDrop(k); }
    else localStorage.setItem(k, text);
    report(k, null);
  } catch (e) { report(k, e); }
}

// Empties the downloads only: settings, pasted values, alerts and dials stay.
export async function clearDownloads() {
  const gone = [...DOWNLOADS].filter(k => !YOURS.has(k));
  [...gone, SK.lastFetch, ...RETIRED].forEach(lsDrop);
  const db = await openDb();
  if (db) await run(db, "readwrite", s => { gone.forEach(k => s.delete(k)); }).catch(() => {});
}
