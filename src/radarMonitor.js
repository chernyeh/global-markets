// ═══════════════════════════════════════════════════════════════════════════════
// WATCHLIST SCREEN — state hook (Watchlist tab → Watchlist Screen)
// ═══════════════════════════════════════════════════════════════════════════════
// Universe: TOPIX 500, S&P 500, S&P/ASX 200 (/api/radar?kind=universe, 12 h).
// Runs only while the view is open:
//   1 prices for every name (≈1,200; /api/radar?kind=screen in chunks of 150,
//     CDN 1 h) → Gate 1, the pool
//   2 valuations for pool names (/api/watch?kind=fund: English name, ADV, P/B…)
//   3 change scan: 12 months of headlines per pool name (/api/radar?kind=changes),
//     tagged by Haiku into dated change events (management, shareholders,
//     strategy, capital, bids, policy, guidance, results) — 40 names a run,
//     each re-scanned after 7 days; stored with the radar's state
//   4 balance sheets for names with a change (kind=bs) → Gate 4
//   5 daily closes for names with results/guidance events → Rule 10
// Gate 3 reads the Macro tab's own series (m.series) — no extra fetch.
// State (events, decisions, your drivers, first-flagged dates) is kept in
// Supabase gm_kv radar_state with the app key, and in this browser.

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { SK, sGet, sSet } from "./storage.js";
import { getAppKey } from "./macroSync.js";
import { ask, callClaude, MODEL_CLASSIFY, mapLimit } from "./api.js";
import { watchApi } from "./watchMonitor.js";
import { poolTest, changeStatus, rule10, driverStatus, trapCheck, bsSummary, tierOf, rankScore, trimPrompt, advUsd, decideBy,
  isCompanyOutlet, CHANGE_CATS, RADAR_RULES, DEFAULT_WEIGHTS } from "./radarCalc.js";
import { defaultDrivers } from "./data/radarExposures.js";
import { usdRates, netCashView } from "./netCash.js";

export const RADAR_MARKETS = [
  { id: "JP", label: "Japan", idx: "1306.T", idxLabel: "TOPIX" },
  { id: "US", label: "US", idx: "^GSPC", idxLabel: "S&P 500" },
  { id: "AU", label: "Australia", idx: "^AXJO", idxLabel: "ASX 200" },
];
const IDX = Object.fromEntries(RADAR_MARKETS.map(m => [m.id, m.idx]));
const marketOfT = t => (/\.T$/.test(t) ? "JP" : /\.AX$/.test(t) ? "AU" : /\./.test(t) ? null : "US");

const HOUR = 3600000, DAY = 24 * HOUR;
const UNI_MS = 24 * HOUR, SCREEN_MS = HOUR, FUND_MS = DAY, BS_MS = 7 * DAY, RESCAN_MS = 7 * DAY;
const SCAN_PER_RUN = 40;
const today = () => new Date().toISOString().slice(0, 10);

async function radarApi(kind, { method = "GET", body, query = {} } = {}) {
  const qs = new URLSearchParams({ kind, ...query }).toString();
  const r = await ask(`/api/radar?${qs}`, {
    method, body: body === undefined ? undefined : JSON.stringify(body),
    headers: { "Content-Type": "application/json", "x-gm-key": getAppKey() },
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || `HTTP ${r.status}`); e.status = r.status; throw e; }
  return j;
}

// ─── Headline tagging (Haiku) ───────────────────────────────────────────────
const CATS = Object.keys(CHANGE_CATS).filter(k => k !== "R10");
const TAG_SYSTEM = `You tag news headlines about listed companies into dated CHANGE EVENTS for an investor screening for changes in a company's medium-term outlook.
For each company you get numbered headlines (date, outlet, title; some in Japanese). Group headlines that report the same event. Output only events that are about THIS company (ignore namesakes, e.g. a "House Intel committee" is not Intel Corp), and only these categories:
CEO (new/departing CEO or president), CFO, BOARD (chair, directors, governance), ACTIVIST (activist or notable investor stake, campaign, shareholder proposal, large-shareholding report), TAKEOVER (bid, tender offer, MBO, merger approach), STRATEGY (medium-term plan, restructuring, divestment, spin-off, exiting a business, cost-of-capital plan, major acquisition), CAPITAL (buyback, dividend policy, cross-shareholding sales, equity raise or dilution), POLICY (government or regulatory action aimed at the company or its industry: tariffs, subsidies, price caps, licences), INSIDER (director or insider buying/selling), GUIDANCE (forecast raised or cut, profit warning), RESULTS (only when the headline says results beat or missed expectations/consensus/forecasts), LEGAL (lawsuit, probe, fine), ACCOUNTING (restatement, auditor exit, irregularities).
Skip stock-price commentary, "should you buy" pieces, product news, analyst ratings and anything else.
dir: +1 if the event improves the medium-term outlook for minority shareholders, -1 if it worsens it, 0 if neutral or unclear (e.g. routine succession). Abrupt CFO/CEO exits without a successor, dilutive raises, guidance cuts, accounting problems are -1. Activist stakes, buybacks, outsider turnaround CEOs, restructuring that exits losses, unwinding cross-holdings are usually +1. A diversifying acquisition is usually -1.
mat: 3 = can change the medium-term outlook (CEO change, activist campaign, bid, major restructuring, accounting problem); 2 = notable (CFO, buyback of 2%+ of shares, guidance change, policy affecting the business); 1 = minor.
what: at most 12 English words, factual, no adjectives beyond the headline's.
Return only JSON: {"TICKER":[{"h":[headline numbers],"cat":"CEO","dir":1,"mat":3,"what":"..."}]} — an empty list for a company with no such events. Never invent an event that no headline reports.`;

async function tagHeadlines(batch) {
  const body = batch.map(b => `### ${b.t} — ${b.name}${b.nl ? ` (${b.nl})` : ""}\n${b.items.map((it, i) => `${i + 1}. ${it.d} · ${it.outlet || "?"} · ${it.title}`).join("\n")}`).join("\n\n");
  const text = await callClaude(body, 3500, { model: MODEL_CLASSIFY, system: TAG_SYSTEM, throwOnError: true, timeoutMs: 60000 });
  const m = String(text).replace(/```json|```/g, "").match(/\{[\s\S]*\}/);
  return m ? JSON.parse(m[0]) : {};
}

// Model tags → stored events: dated by the earliest headline, confirmed when a
// company release or 2+ outlets report it.
function toEvents(tags, items) {
  const out = [];
  for (const e of Array.isArray(tags) ? tags : []) {
    if (!CATS.includes(e.cat) || !Array.isArray(e.h)) continue;
    const hs = e.h.map(i => items[Number(i) - 1]).filter(Boolean).sort((a, b) => (a.d < b.d ? -1 : 1));
    if (!hs.length) continue;
    const outlets = new Set(hs.map(h => (h.outlet || "").toLowerCase()).filter(Boolean));
    const company = hs.some(h => isCompanyOutlet(h.outlet));
    const lead = hs.find(h => isCompanyOutlet(h.outlet)) || hs[0];
    out.push({ d: hs[0].d, cat: e.cat, dir: Math.sign(Number(e.dir) || 0), mat: Math.min(3, Math.max(1, Number(e.mat) || 1)),
      what: String(e.what || "").slice(0, 160), conf: company || outlets.size >= 2, n: outlets.size || 1,
      title: lead.title, link: lead.link, outlet: lead.outlet });
  }
  return out.sort((a, b) => (a.d < b.d ? 1 : -1)).slice(0, 12);
}

export function useRadar({ active, m, w }) {
  const [uni, setUni] = useState({});          // { JP: { names, src, tier, asOf, error, at } }
  const [screen, setScreen] = useState({});    // { sym: stats }
  const [screenMeta, setScreenMeta] = useState({ at: null, errors: {}, error: null, busy: false });
  const [fund, setFund] = useState({});        // { sym: { ...f, at } }
  const [bs, setBs] = useState({});            // { sym: { rows, ccy, at } }
  const [closes, setCloses] = useState({});    // { sym: [[d, c]] } (this session only)
  const [st, setSt] = useState({ ev: {}, dec: {}, exp: {}, seen: {}, pin: {}, hide: {}, cfg: {} });
  const [stMeta, setStMeta] = useState({ server: false, error: null });
  const [scan, setScan] = useState({ busy: false, done: 0, total: 0, error: null, at: null });
  const [ready, setReady] = useState(false);
  const stRef = useRef(st);
  useEffect(() => { stRef.current = st; }, [st]);
  const busy = useRef({ uni: false, screen: false, fund: false, bs: false, scan: false, closes: false });

  // Restore the last session.
  useEffect(() => {
    Promise.all([sGet(SK.radarUni), sGet(SK.radarScreen), sGet(SK.radarFund), sGet(SK.radarBs), sGet(SK.radarState)]).then(([u, s, f, b, rs]) => {
      if (u) setUni(u);
      if (s?.screen) { setScreen(s.screen); setScreenMeta(x => ({ ...x, at: s.at, errors: s.errors || {} })); }
      if (f) setFund(f);
      if (b) setBs(b);
      if (rs) setSt({ ev: {}, dec: {}, exp: {}, seen: {}, pin: {}, hide: {}, cfg: {}, ...rs });
      setReady(true);
    });
  }, []);

  // ── State: server (with the app key) and this browser ──
  const saveLocal = useCallback(next => { sSet(SK.radarState, next); }, []);
  const loadState = useCallback(async () => {
    if (!getAppKey()) return;
    try {
      const { state } = await radarApi("state");
      const next = { ev: {}, dec: {}, exp: {}, seen: {}, pin: {}, hide: {}, cfg: {}, ...(state || {}) };
      // Scans made in this browser before the key was entered are kept.
      for (const [k, v] of Object.entries(stRef.current.ev || {})) if (!next.ev[k] || next.ev[k].at < v.at) next.ev[k] = v;
      setSt(next); saveLocal(next); setStMeta({ server: true, error: null });
    } catch (e) { setStMeta({ server: false, error: e.status === 401 ? "app key not accepted" : e.message }); }
  }, [saveLocal]);

  const patchState = useCallback(async patch => {
    const cur = stRef.current;
    const next = { ...cur };
    for (const [part, vals] of Object.entries(patch)) {
      next[part] = { ...(cur[part] || {}) };
      for (const [k, v] of Object.entries(vals)) { if (v === null) delete next[part][k]; else next[part][k] = v; }
    }
    stRef.current = next;
    setSt(next); saveLocal(next);
    if (!getAppKey()) return { ok: true, local: true };
    try { await radarApi("state", { method: "POST", body: patch }); setStMeta({ server: true, error: null }); return { ok: true }; }
    catch (e) { setStMeta(s => ({ ...s, error: `not saved to the server: ${e.message}` })); return { ok: false, error: e.message }; }
  }, [saveLocal]);

  // ── 1. Universe ──
  const loadUni = useCallback(async (force = false) => {
    if (busy.current.uni) return;
    busy.current.uni = true;
    try {
      const got = await Promise.all(RADAR_MARKETS.map(async mk => {
        const cur = uni[mk.id];
        if (!force && cur?.names?.length && Date.now() - cur.at < UNI_MS) return [mk.id, cur];
        try { const j = await radarApi("universe", { query: { m: mk.id } }); return [mk.id, { ...j, at: Date.now() }]; }
        // Keep the last good list; show the error beside it.
        catch (e) { return [mk.id, { ...(cur || { names: [] }), error: e.message, at: cur?.at || 0 }]; }
      }));
      const next = Object.fromEntries(got);
      setUni(next); sSet(SK.radarUni, next);
      return next;
    } finally { busy.current.uni = false; }
  }, [uni]);

  // Your own names (watchlist + held) in the three markets, for trim prompts.
  const ownTickers = useMemo(() => (w?.rows || []).filter(r => marketOfT(r.ticker)).map(r => r.ticker), [w?.rows]);

  // ── 2. Prices ──
  const loadScreen = useCallback(async (u = uni, force = false) => {
    if (busy.current.screen) return;
    if (!force && screenMeta.at && Date.now() - screenMeta.at < SCREEN_MS) return;
    const syms = [...new Set([...RADAR_MARKETS.map(x => x.idx), ...Object.values(u).flatMap(x => (x.names || []).map(n => n.t)), ...ownTickers])];
    if (syms.length < 4) return;
    busy.current.screen = true;
    setScreenMeta(x => ({ ...x, busy: true, error: null, done: 0, total: syms.length }));
    const out = {}, errors = {};
    let failed = 0;
    const chunks = [];
    for (let i = 0; i < syms.length; i += 150) chunks.push(syms.slice(i, i + 150));
    await mapLimit(chunks, 2, async c => {
      try { const j = await radarApi("screen", { query: { symbols: c.join(",") } }); Object.assign(out, j.screen || {}); Object.assign(errors, j.errors || {}); }
      catch (e) { failed++; c.forEach(s => { errors[s] = e.message; }); }
      setScreenMeta(x => ({ ...x, done: (x.done || 0) + c.length }));
    });
    const at = Date.now();
    setScreen(prev => ({ ...prev, ...out }));
    setScreenMeta({ at, errors, error: failed ? `${failed} of ${chunks.length} price requests failed` : null, busy: false, done: syms.length, total: syms.length });
    sSet(SK.radarScreen, { screen: { ...screen, ...out }, errors, at });
    busy.current.screen = false;
  }, [uni, ownTickers, screen, screenMeta.at]);

  // Universe rows with their market, index and own-name flags.
  const watchSet = useMemo(() => new Map((w?.rows || []).map(r => [r.ticker, r])), [w?.rows]);
  const names = useMemo(() => {
    const out = [];
    for (const mk of RADAR_MARKETS) for (const n of uni[mk.id]?.names || []) out.push({ ...n, m: mk.id });
    const have = new Set(out.map(n => n.t));
    // Your names outside the indices still get trim prompts.
    for (const t of ownTickers) if (!have.has(t)) { const r = watchSet.get(t); out.push({ t, m: marketOfT(t), n: r?.name, sec: r?.sector || null, own: true }); }
    return out;
  }, [uni, ownTickers, watchSet]);

  const pool = useMemo(() => {
    const p = {};
    for (const n of names) p[n.t] = poolTest(screen[n.t], screen[IDX[n.m]]);
    return p;
  }, [names, screen]);

  // Names worth a closer look: the pool, your own names near a 52-week high, and every name you
  // moved to a list or took off the radar (so it keeps being scanned and can come back).
  const focus = useMemo(() => names.filter(n => pool[n.t]?.pass || st.pin[n.t] || st.hide[n.t]
    || (watchSet.has(n.t) && (screen[n.t]?.pos52 ?? 0) >= RADAR_RULES.nearHighPos)), [names, pool, watchSet, screen, st.pin, st.hide]);

  // ── 3. Valuations (English name, ADV) for focus names ──
  const loadFund = useCallback(async list => {
    if (busy.current.fund) return;
    const need = list.filter(n => !fund[n.t] || Date.now() - fund[n.t].at > FUND_MS).map(n => n.t);
    if (!need.length) return;
    busy.current.fund = true;
    try {
      const got = {};
      for (let i = 0; i < need.length; i += 150) {
        try {
          const j = await watchApi("fund", { query: { symbols: need.slice(i, i + 150).join(",") } });
          for (const [k, v] of Object.entries(j.fund || {})) got[k] = { ...v, at: Date.now() };
        } catch { /* shown as missing names / ADV */ }
      }
      setFund(prev => { const next = { ...prev, ...got }; sSet(SK.radarFund, next); return next; });
    } finally { busy.current.fund = false; }
  }, [fund]);

  // ── 4. Change scan ──
  const nameEn = useCallback(n => n.n || fund[n.t]?.name || null, [fund]);
  const scanNames = useCallback(async (list, { force = false } = {}) => {
    if (busy.current.scan) return;
    const todo = list.filter(n => force || !stRef.current.ev[n.t] || Date.now() - stRef.current.ev[n.t].at > RESCAN_MS).slice(0, force ? list.length : SCAN_PER_RUN);
    if (!todo.length) return;
    busy.current.scan = true;
    setScan({ busy: true, done: 0, total: todo.length, error: null, at: null });
    const fetched = [];
    let errors = 0, lastErr = null;
    await mapLimit(todo, 3, async n => {
      try {
        const name = nameEn(n);
        const j = await radarApi("changes", { query: { t: n.t, ...(name ? { n: name } : {}), ...(n.nl ? { nl: n.nl } : {}) } });
        fetched.push({ n, name: name || n.nl || n.t, items: (j.items || []).slice(0, 40), err: j.errors?.length ? j.errors.join("; ") : null });
      } catch (e) { errors++; lastErr = e.message; }
      setScan(s => ({ ...s, done: s.done + 1 }));
    });
    // Tag five names per model call; names with no headlines are stored as scanned with no events.
    const patch = {};
    const withNews = fetched.filter(f => f.items.length);
    for (const f of fetched.filter(f => !f.items.length)) patch[f.n.t] = { at: Date.now(), n: 0, items: [], err: f.err };
    const batches = [];
    for (let i = 0; i < withNews.length; i += 5) batches.push(withNews.slice(i, i + 5));
    await mapLimit(batches, 2, async b => {
      try {
        const tags = await tagHeadlines(b.map(f => ({ t: f.n.t, name: f.name, nl: f.n.nl, items: f.items })));
        for (const f of b) patch[f.n.t] = { at: Date.now(), n: f.items.length, items: toEvents(tags[f.n.t], f.items), err: f.err };
      } catch (e) { errors++; lastErr = `tagging: ${e.message}`; }
    });
    if (Object.keys(patch).length) await patchState({ ev: patch });
    setScan({ busy: false, done: todo.length, total: todo.length, error: errors ? `${errors} failed${lastErr ? ` — ${lastErr}` : ""}` : null, at: Date.now() });
    busy.current.scan = false;
  }, [nameEn, patchState]);

  // ── 5. Balance sheets, 6. closes for Rule 10 ──
  const loadBs = useCallback(async syms => {
    if (busy.current.bs) return;
    const need = syms.filter(t => !bs[t] || Date.now() - bs[t].at > BS_MS);
    if (!need.length) return;
    busy.current.bs = true;
    try {
      const got = {};
      for (let i = 0; i < need.length; i += 25) {
        try {
          const j = await radarApi("bs", { query: { v: "2", symbols: need.slice(i, i + 25).join(",") } });
          for (const t of need.slice(i, i + 25)) got[t] = j.bs?.[t] ? { ...j.bs[t], at: Date.now() } : { rows: null, err: j.errors?.[t] || "no data", at: Date.now() };
        } catch { /* retried next open */ }
      }
      setBs(prev => { const next = { ...prev, ...got }; sSet(SK.radarBs, next); return next; });
    } finally { busy.current.bs = false; }
  }, [bs]);

  const loadCloses = useCallback(async syms => {
    if (busy.current.closes) return;
    const need = [...new Set(syms)].filter(t => !closes[t]);
    if (!need.length) return;
    busy.current.closes = true;
    try {
      const got = {};
      for (let i = 0; i < need.length; i += 40) {
        try { const j = await radarApi("closes", { query: { symbols: need.slice(i, i + 40).join(",") } }); Object.assign(got, j.closes || {}); }
        catch { /* Rule 10 waits for the next open */ }
      }
      need.forEach(t => { if (!got[t]) got[t] = []; });
      setCloses(prev => ({ ...prev, ...got }));
    } finally { busy.current.closes = false; }
  }, [closes]);

  // ── Rows ──
  const S = m?.series;
  const strict = useMemo(() => (m?.layers?.layers || []).filter(L => L.n <= 3 && L.tone === "red").length >= 2, [m?.layers]);
  const fx = useMemo(() => ({ usdjpy: S?.usdjpy?.last || null, audusd: S?.audusd?.last || null }), [S]);
  const rates = useMemo(() => usdRates(S), [S]);

  const rows = useMemo(() => focus.map(n => {
    const s = screen[n.t], f = fund[n.t], own = watchSet.get(n.t) || null;
    const ev = st.ev[n.t];
    const r10 = rule10(ev?.items, closes[n.t], closes[IDX[n.m]]);
    const change = changeStatus(ev ? { ...ev, items: [...(ev.items || []), ...r10] } : null, Date.now(), { preset: st.cfg?.weights || DEFAULT_WEIGHTS, m: n.m });
    const mine = st.exp[n.t];
    const drivers = mine?.length ? mine : defaultDrivers(n.m, n);
    const macro = drivers.map(d => driverStatus(S, d.id, d.s));
    const bsum = bs[n.t]?.rows ? bsSummary(bs[n.t].rows, bs[n.t].ccy) : null;
    const trap = trapCheck(bs[n.t] ? bsum : null, n.sec);
    if (bs[n.t] && !bs[n.t].rows && trap.status === "pending") { trap.status = "na"; trap.notes = [`no annual figures from Yahoo (${bs[n.t].err})`]; }
    const base = { ...n, name: nameEn(n) || n.nl || n.t, st: s, idx: screen[IDX[n.m]], pool: pool[n.t], f, adv: advUsd(f, s?.last, fx),
      ev, change, r10, drivers, drvSrc: mine?.length ? "yours" : drivers.length ? "default" : "none", macro, bs: bsum, trap, own, held: !!own?.hold,
      nc: netCashView(bs[n.t]?.rows ? bs[n.t] : null, f, rates, n.sec) };
    const g = tierOf({ ...base, strict });
    // Your lists: "traps" always wins; "watching" holds a name on the list unless the gates make it a
    // candidate. A name you removed stays off until a new material change (materiality 2+) is dated
    // after the day you removed it — then it comes back, marked.
    const pin = st.pin[n.t] || null, hide = st.hide[n.t] || null;
    const back = !!hide && change.events.some(e => e.cat !== "R10" && e.mat >= 2 && hide.at && e.d > hide.at);
    const gateNote = g.tier === "none" ? "not in the pool (Gate 1)" : g.tier === "pool" ? (g.missing[0] || "no qualifying change") : g.tier === "trap" ? `gates say trap — ${g.why}` : null;
    const t = pin?.list === "trap" ? { tier: "trap", missing: [], why: pin.why || "you moved it here" }
      : pin?.list === "watching" && g.tier !== "candidate" ? { tier: "watching", missing: g.tier === "watching" ? g.missing : [gateNote].filter(Boolean) }
      : g;
    const trim = own ? trimPrompt(s, change, r10) : null;
    const seen = st.seen[n.t] || null;
    const dec = st.dec[n.t] || null;
    const due = t.tier === "candidate" ? decideBy(seen?.tier === "candidate" ? seen.d : today()) : null;
    return { ...base, ...t, gate: g.tier, pin, hide, removed: !!hide && !back, back, trim, score: t.tier === "candidate" || t.tier === "watching" ? rankScore(base) : null, seen, dec, due,
      overdue: !!(due && !dec && due < today()) || !!(dec?.d === "watch" && dec.review && dec.review < today()) };
  }), [focus, screen, fund, watchSet, st, closes, S, bs, pool, fx, rates, strict, nameEn]);

  // ── Run when the view is open ──
  useEffect(() => {
    if (!ready || !active) return;
    let stop = false;
    (async () => {
      const u = (await loadUni()) || uni;
      if (stop) return;
      await loadScreen(u);
      loadState();
    })();
    return () => { stop = true; };
  }, [ready, active]); // eslint-disable-line react-hooks/exhaustive-deps

  // After prices: names and ADV for the focus list, then the change scan (deepest resets first).
  const focusKey = focus.map(n => n.t).join(",");
  useEffect(() => {
    if (!active || !focus.length) return;
    loadFund(focus);
  }, [active, focusKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const fundKey = Object.keys(fund).length;
  useEffect(() => {
    if (!active || !focus.length) return;
    const order = [...focus].sort((a, b) => (screen[a.t]?.offHi ?? 0) - (screen[b.t]?.offHi ?? 0));
    // Wait for the English names of Tokyo listings (from valuations) unless they failed to come.
    const ready2 = order.filter(n => n.m !== "JP" || fund[n.t] || n.nl);
    scanNames(ready2);
  }, [active, focusKey, fundKey > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  // Balance sheets for every name on the screen (net cash ÷ market cap), names with a change first (Gate 4).
  const needBs = [...rows].sort((a, b) => Number(["positive", "mixed", "negative"].includes(b.change.status)) - Number(["positive", "mixed", "negative"].includes(a.change.status)))
    .map(r => r.t).join(",");
  // bsCount: re-run after a load finishes, for names that arrived while it ran.
  const bsCount = Object.keys(bs).length;
  useEffect(() => { if (active && needBs) loadBs(needBs.split(",")); }, [active, needBs, bsCount]); // eslint-disable-line react-hooks/exhaustive-deps
  const needCloses = rows.filter(r => (r.ev?.items || []).some(e => e.cat === "RESULTS" || e.cat === "GUIDANCE")).flatMap(r => [r.t, IDX[r.m]]).join(",");
  useEffect(() => { if (active && needCloses) loadCloses(needCloses.split(",")); }, [active, needCloses]); // eslint-disable-line react-hooks/exhaustive-deps

  // First-flagged dates (the decision clock) and the summary the Watchlist Names view's bottom line reads.
  const tierKey = rows.filter(r => r.tier === "candidate" || r.tier === "watching").map(r => `${r.t}:${r.tier}`).join(",");
  useEffect(() => {
    if (!active) return;
    const patch = {};
    for (const r of rows) {
      if (r.tier === "candidate" && r.seen?.tier !== "candidate") patch[r.t] = { d: today(), tier: "candidate", px: r.st?.last ?? null };
      else if (r.tier === "watching" && !r.seen) patch[r.t] = { d: today(), tier: "watching", px: r.st?.last ?? null };
    }
    if (Object.keys(patch).length) patchState({ seen: patch });
  }, [active, tierKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!active || !rows.length || screenMeta.busy) return;
    const live = rows.filter(r => !r.removed);
    const cand = live.filter(r => r.tier === "candidate").sort((a, b) => b.score - a.score);
    sSet(SK.radarSummary, {
      at: Date.now(),
      candidates: cand.map(r => ({ t: r.t, name: r.name, due: r.due, dec: r.dec?.d || null, overdue: r.overdue })),
      watching: live.filter(r => r.tier === "watching").length, traps: live.filter(r => r.tier === "trap").length,
      trims: live.filter(r => r.trim).map(r => ({ t: r.t, name: r.name, why: r.trim.why, held: r.held })),
      pool: rows.filter(r => r.pool?.pass).length,
    });
  }, [active, rows, screenMeta.busy]);

  const decide = useCallback((t, dec) => patchState({ dec: { [t]: dec ? { ...dec, at: today() } : null } }), [patchState]);
  // Lists you control. Moving a name to a list puts it back on the radar if you had removed it;
  // removing it takes it off any list.
  const pinTo = useCallback((t, list, why = null) => patchState({ pin: { [t]: { list, at: today(), why } }, hide: { [t]: null } }), [patchState]);
  const unpin = useCallback(t => patchState({ pin: { [t]: null } }), [patchState]);
  const removeName = useCallback((t, why = null) => patchState({ hide: { [t]: { at: today(), why } }, pin: { [t]: null } }), [patchState]);
  const restore = useCallback(t => patchState({ hide: { [t]: null } }), [patchState]);
  const setWeights = useCallback(id => patchState({ cfg: { weights: id } }), [patchState]);
  // English names for index names outside the pool (JPX lists Tokyo names in Japanese only):
  // fetched once, the first time you search, then kept for a day.
  const [namesBusy, setNamesBusy] = useState(false);
  const loadNames = useCallback(async () => {
    const need = names.filter(n => !n.n && !fund[n.t]);
    if (!need.length || busy.current.fund) return;
    setNamesBusy(true);
    try { await loadFund(need); } finally { setNamesBusy(false); }
  }, [names, fund, loadFund]);
  // Any index name not on the radar yet, for "→ watching / → traps" from the find box.
  const findUniverse = useCallback(q => {
    const s = String(q || "").trim().toLowerCase();
    if (s.length < 2) return [];
    const on = new Set(focus.map(n => n.t));
    return names.filter(n => !on.has(n.t) && (n.t.toLowerCase().includes(s) || (nameEn(n) || "").toLowerCase().includes(s) || (n.nl || "").includes(q.trim())))
      .slice(0, 8).map(n => ({ ...n, name: nameEn(n) || n.nl || n.t, st: screen[n.t] || null }));
  }, [names, focus, nameEn, screen]);
  const setDrivers = useCallback((t, list) => patchState({ exp: { [t]: list?.length ? list : null } }), [patchState]);
  const rescan = useCallback(list => scanNames(list, { force: true }), [scanNames]);
  const refresh = useCallback(async () => { const u = await loadUni(true); await loadScreen(u || uni, true); }, [loadUni, loadScreen, uni]);

  const unscanned = focus.filter(n => !st.ev[n.t]).length;
  return {
    ready, uni, screenMeta, rows, names, focus, st, stMeta, scan, unscanned, strict, closesLoaded: Object.keys(closes).length,
    decide, setDrivers, rescan, refresh, pinTo, unpin, removeName, restore, setWeights, findUniverse, loadNames, namesBusy, weights: st.cfg?.weights || DEFAULT_WEIGHTS, scanMore: () => scanNames([...focus].sort((a, b) => (screen[a.t]?.offHi ?? 0) - (screen[b.t]?.offHi ?? 0))),
    priced: names.filter(n => screen[n.t]).length,
  };
}
