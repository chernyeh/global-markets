/* global process */
// Scheduled alert check for the macro monitor — the "while the app is closed"
// half of the alerts. A Supabase job calls it every 3 hours on weekdays and every 6 at
// weekends (supabase/alerts-schedule.sql); Vercel Cron calls it once a day as a backup.
//
// GET /api/alerts  (Authorization: Bearer <CRON_SECRET, or the Supabase job's own token>)
// Each run: fetch every source directly, evaluate the playbook signals with the
// settings synced from the app (hand-set signals, paste-ins, release consensus),
// diff against the last run with the same alert engine the browser uses, add
// new FOMC statements/minutes and ECB decisions from the banks' own feeds, add a
// once-a-day reminder of deferred decisions that are due, store everything in
// Supabase (gm_ tables) and push to Telegram. Then the watchlist: prices for
// every Gloomberg watchlist name and holding, checked against your levels
// (alert price, thesis Munger/entry/exit/invalidation, holding target/stop)
// and for big daily moves — pushed as you set on the Watchlist tab.

import { Buffer } from "node:buffer";
import { createHash, timingSafeEqual } from "node:crypto";
import { fetchSourceDirect } from "./macro.js";
import { kvGet, kvSet, insertAlerts, listDecisions, supabaseConfigured } from "./_supabase.js";
import { sendMessage, formatAlert, formatDigest, telegramConfigured } from "./_telegram.js";
import { collectMacro, resolveMacro } from "../src/macroData.js";
import { evaluateSignals } from "../src/macroSignals.js";
import { evaluateLayers } from "../src/macroLayers.js";
import { updateAlerts, SEV_RANK } from "../src/macroAlerts.js";
import { parseRss } from "../src/macroSpeech.js";
import { loadCoverage } from "./_watchlist.js";
import { isQuiet } from "../src/decisionDesk.js";
import { buildRows } from "../src/watchRows.js";
import { seriesStats, evaluateWatchAlerts, pushable } from "../src/watchCalc.js";
import { fetchFundamentals } from "./_watchlist.js";
import { addSnapshot } from "../src/valuation.js";
import { addFpe } from "../src/stockValuation.js";
import { refreshWpr } from "./_wpr.js";
import { COUNTRY_ETFS } from "../src/data/countryEtfs.js";
import { ASIA_ETFS } from "../src/data/asiaEtfs.js";
import { LSE_FUNDS } from "../src/data/londonFunds.js";

export const config = { maxDuration: 120 };

const OFFICIAL = [
  { bank: "Fed", url: "https://www.federalreserve.gov/feeds/press_monetary.xml", re: /FOMC statement|Minutes of the Federal Open Market Committee/i },
  { bank: "ECB", url: "https://www.ecb.europa.eu/rss/press.html", re: /monetary policy decisions|monetary policy statement|account of the monetary policy meeting/i },
  { bank: "BoJ", url: "https://www.boj.or.jp/en/rss/whatsnew.xml", re: /^Statement on Monetary Policy|^Change in the Guideline for Money Market Operations|Summary of Opinions at the Monetary Policy Meeting|Minutes of the Monetary Policy Meeting/i },
];

const sha256 = s => createHash("sha256").update(s).digest();
// Vercel Cron sends CRON_SECRET. The Supabase job sends a random 64-digit hex token that only
// its Vault holds; gm_kv "cron_auth" has that token's SHA-256, so neither place can leak the other.
export async function authorised(req) {
  const sent = String(req.headers?.authorization || "").replace(/^Bearer /, "");
  if (!sent) return false;
  if (process.env.CRON_SECRET && timingSafeEqual(sha256(sent), sha256(process.env.CRON_SECRET))) return true;
  if (!/^[0-9a-f]{64}$/.test(sent) || !supabaseConfigured()) return false;
  const want = (await kvGet("cron_auth").catch(() => null))?.value?.sha256;
  return /^[0-9a-f]{64}$/.test(want || "") && timingSafeEqual(sha256(sent), Buffer.from(want, "hex"));
}
const today = () => new Date().toISOString().slice(0, 10);

async function officialAlerts(seen, signal, now, baseline) {
  const out = [];
  for (const f of OFFICIAL) {
    try {
      const r = await fetch(f.url, { signal, headers: { "User-Agent": "GlobalMarketsWire/1.0 (macro monitor)" } });
      for (const it of parseRss(await r.text())) {
        if (!f.re.test(it.title) || now - it.ts > 3 * 86400000) continue;
        const key = it.link || it.title;
        if (seen.has(key)) continue;
        seen.add(key);
        if (!baseline) out.push({ kind: "official", ref: key, sev: "watch", title: `${f.bank}: ${it.title}`, detail: `Published ${it.date}. ${it.link}` });
      }
    } catch { /* a feed hiccup only delays the alert to the next run */ }
  }
  return out;
}

// Watchlist check: same rows and alert rules as the browser (src/watchRows.js,
// src/watchCalc.js); its own state in gm_kv so the browser and the server
// each fire once per crossing.
async function watchCheck(now, signal) {
  const list = await loadCoverage();
  const base = buildRows(list, {}, {}, {}, []);
  if (!base.length) return { names: 0, priced: 0, fresh: [], prefs: list.prefs, tickers: [] };
  const syms = [...new Set([...base.map(r => r.ticker), ...base.map(r => r.benchSym).filter(Boolean)])];
  const quotes = {};
  for (let i = 0; i < syms.length; i += 100) {
    const r = await fetchSourceDirect("yahoo", syms.slice(i, i + 100), null, signal);
    for (const [k, s] of Object.entries(r.series || {})) { const st = seriesStats(s); if (st) quotes[k] = st; }
  }
  const rows = buildRows(list, quotes, {}, {}, [], now);
  const prev = (await kvGet("watch_alert_state"))?.value || null;
  const { state, fresh } = evaluateWatchAlerts(prev, rows, { now, prefs: list.prefs });
  await kvSet("watch_alert_state", state);
  return { names: rows.length, priced: rows.filter(r => r.q).length, fresh, prefs: list.prefs, tickers: [...new Set(base.map(r => r.ticker))] };
}

// The Countries tab's equity ETFs: Yahoo's trailing P/E (and P/B where it has one), recorded
// once per US trading day, by the first run after the close. Yahoo keeps no P/E history for funds, so this is the history
// the RANGE column draws (src/valuation.js); each record is gm_kv "val_hist".
const VAL_SYMS = [...new Set([...COUNTRY_ETFS, ...ASIA_ETFS, ...LSE_FUNDS].filter(e => e.a !== "bond" && e.s !== "cef").map(e => e.t))];
async function valSnapshot(signal) {
  // Dated by the US close it reflects: today's after 21:00 UTC (Vercel Cron, 22:17), else the
  // previous day's (the Supabase job, from 00:23). A weekend "close" is Friday's again: skipped.
  const at = new Date(Date.now() - (new Date().getUTCHours() >= 21 ? 0 : 86400000));
  if (at.getUTCDay() === 0 || at.getUTCDay() === 6) return { skipped: "no new close" };
  const close = at.toISOString().slice(0, 10);
  const prev = (await kvGet("val_hist"))?.value || null;
  if (prev?.last === close) return { skipped: "done for this close" };
  const { out, errors } = await fetchFundamentals(VAL_SYMS, signal);
  if (!Object.keys(out).length) return { error: Object.values(errors)[0] || "no data" };
  const next = addSnapshot(prev, close, out);
  await kvSet("val_hist", { ...next, last: close });
  return { recorded: Object.keys(out).length, of: VAL_SYMS.length, close };
}

// The watchlist's forward P/E, once per UTC day (Yahoo keeps no history of it; src/stockValuation.js).
// gm_kv "watch_fpe" is private: it names the watchlist's tickers.
async function fpeSnapshot(tickers, signal) {
  if (!tickers?.length) return { skipped: "no names" };
  const day = new Date().toISOString().slice(0, 10);
  const prev = (await kvGet("watch_fpe"))?.value || null;
  if (prev?.last === day) return { skipped: "done today" };
  const { out, errors } = await fetchFundamentals(tickers, signal);
  if (!Object.keys(out).length) return { error: Object.values(errors)[0] || "no data" };
  const next = addFpe(prev, day, out);
  await kvSet("watch_fpe", { ...next, last: day });
  return { recorded: Object.values(out).filter(x => x.fpe > 0).length, of: tickers.length, day };
}

export default async function handler(req, res) {
  if (!await authorised(req)) { res.status(401).json({ error: "unauthorised" }); return; }
  if (!supabaseConfigured()) { res.status(500).json({ error: "SUPABASE_SECRET_KEY is not set (Vercel env or GitHub secrets)" }); return; }
  const now = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 105000);
  try {
    const [stateRec, settingsRec, tgRec] = await Promise.all([kvGet("server_alert_state"), kvGet("settings"), kvGet("telegram")]);
    const settings = settingsRec?.value || {};
    const prev = stateRec?.value || null;

    const raw = await collectMacro(r => fetchSourceDirect(r.src, r.ids, r.start, ctl.signal));
    const series = resolveMacro(raw);
    const paths = raw.sources?.cbw?.paths || {};
    const results = evaluateSignals(series, { manual: settings.manual || {}, pasted: settings.pasted || {}, paths });
    const layers = evaluateLayers(series, results, { paths, pasted: settings.pasted || {}, now });
    // The decision log feeds the fortification check (an add rule met a week with nothing logged).
    const decisions = await listDecisions(60).catch(() => null);
    const { newAlerts, ...state } = updateAlerts(prev, { results, series, layers, decisions, now });

    const seen = new Set(prev?.seenOfficial || []);
    const extra = await officialAlerts(seen, ctl.signal, now, !prev);
    state.seenOfficial = [...seen].slice(-100);

    // Deferred decisions that are due: one reminder a day, none for those put off on Decisions
    // due (the day is carried
    // forward explicitly — updateAlerts only returns its own fields).
    state.dueNotified = prev?.dueNotified || null;
    if (state.dueNotified !== today()) {
      try {
        const desk = (await kvGet("decision_desk"))?.value;
        const due = (await listDecisions(365)).filter(d => d.decision === "deferred" && !d.resolved && d.due_date && d.due_date <= today() && !isQuiet(desk, `m:${d.id}`, today()));
        if (due.length) {
          extra.push({ kind: "decision", ref: "due", sev: "watch",
            title: `${due.length} deferred decision${due.length > 1 ? "s are" : " is"} due`,
            detail: due.slice(0, 4).map(d => `${d.signal_id ? `Signal ${d.signal_id.replace(/^s/, "")}` : "Alert"}: ${d.note || d.value_at || ""} (due ${d.due_date})`).join(" · "),
            guard: "If no new fact would change it, decide now — waiting longer is fortification, not diligence." });
        }
        state.dueNotified = today();
      } catch { /* retried next run */ }
    }

    const all = [...newAlerts, ...extra.map((a, i) => ({ ...a, id: `${now}-x${i}`, at: now }))];

    // Push: individual messages for up to four alerts, else one digest.
    const tg = tgRec?.value || {};
    const minRank = SEV_RANK[tg.minSev || "watch"] ?? 1;
    const toPush = all.filter(a => (SEV_RANK[a.sev] ?? 0) >= minRank);
    const appUrl = process.env.APP_URL || (req.headers?.host ? `https://${req.headers.host}` : null);
    const pushed = new Set();
    let pushError = null;
    if (toPush.length && telegramConfigured() && tg.chatId && !tg.paused) {
      try {
        if (toPush.length <= 4) {
          for (const a of toPush) { await sendMessage(tg.chatId, formatAlert(a, appUrl)); pushed.add(a.id); }
        } else {
          await sendMessage(tg.chatId, formatDigest(toPush, appUrl));
          toPush.forEach(a => pushed.add(a.id));
        }
      } catch (e) { pushError = e.message; }
    } else if (toPush.length) {
      pushError = !telegramConfigured() ? "TELEGRAM_BOT_TOKEN not set" : !tg.chatId ? "Telegram chat not linked" : "push paused";
    }

    await insertAlerts(all.map(a => ({
      id: `srv-${a.id}`, at: new Date(a.at).toISOString(), origin: "server", kind: a.kind, ref: a.ref || null, sev: a.sev,
      title: a.title, detail: a.detail || null, action: a.action || null, guard: a.guard || null,
      pushed: pushed.has(a.id), push_error: pushed.has(a.id) || !toPush.includes(a) ? null : pushError,
    })));

    // ── Watchlist (skipped if the macro half left too little time) ──
    let watch = null, tickers = null;
    if (Date.now() - now < 75000) {
      try {
        const w = await watchCheck(now, ctl.signal);
        tickers = w.tickers;
        const toSend = w.fresh.filter(a => pushable(a, w.prefs));
        const sent = new Set();
        let wErr = null;
        if (toSend.length && telegramConfigured() && tg.chatId && !tg.paused) {
          const link = { title: "Watchlist", linkLabel: "Open the watchlist" };
          try {
            if (toSend.length <= 4) for (const a of toSend) { await sendMessage(tg.chatId, formatAlert(a, appUrl, link.linkLabel)); sent.add(a.id); }
            else { await sendMessage(tg.chatId, formatDigest(toSend, appUrl, link)); toSend.forEach(a => sent.add(a.id)); }
          } catch (e) { wErr = e.message; }
        } else if (toSend.length) {
          wErr = !telegramConfigured() ? "TELEGRAM_BOT_TOKEN not set" : !tg.chatId ? "Telegram chat not linked" : "push paused";
        }
        await insertAlerts(w.fresh.map(a => ({
          id: `srv-${a.id}`, at: new Date(a.at).toISOString(), origin: "server", kind: "watch", ref: a.ref, sev: a.sev,
          title: a.title, detail: a.detail || null, action: null, guard: null,
          pushed: sent.has(a.id), push_error: sent.has(a.id) || !toSend.includes(a) ? null : wErr,
        })));
        watch = { names: w.names, priced: w.priced, alerts: w.fresh.length, pushed: sent.size, pushError: wErr };
      } catch (e) { watch = { error: e.message }; }
    } else watch = { skipped: "out of time" };

    // ── Countries tab: the ETFs' P/E, once a day (retried next run if out of time) ──
    let val = null;
    if (Date.now() - now < 90000) {
      try { val = await valSnapshot(ctl.signal); } catch (e) { val = { error: e.message }; }
    } else val = { skipped: "out of time" };
    // Watchlist: forward P/E, once a day.
    let fpe = null;
    if (tickers && Date.now() - now < 88000) {
      try { fpe = await fpeSnapshot(tickers, ctl.signal); } catch (e) { fpe = { error: e.message }; }
    } else fpe = { skipped: tickers ? "out of time" : "watchlist not read" };
    // World PE Ratio's monthly P/E history (api/_wpr.js): up to 8 pages a run, each about weekly.
    let wpr = null;
    if (Date.now() - now < 85000) {
      try {
        const r = await refreshWpr((await kvGet("val_wpr"))?.value, ctl.signal);
        if (r.tried) await kvSet("val_wpr", r.rec);
        wpr = { fetched: r.fetched, tried: r.tried, missing: r.left };
      } catch (e) { wpr = { error: e.message }; }
    } else wpr = { skipped: "out of time" };

    const summary = {
      at: now, ms: Date.now() - now, baseline: !prev, alerts: all.length, pushed: pushed.size, pushError, watch, val, fpe, wpr,
      sources: Object.fromEntries(Object.entries(raw.health).map(([k, h]) => [k, `${h.ok}/${h.requested}${h.error ? ` ${h.error}` : ""}`])),
    };
    await kvSet("server_alert_state", { ...state, alerts: (state.alerts || []).slice(0, 40), lastRun: summary });
    res.status(200).json({ ok: true, ...summary });
  } catch (e) {
    res.status(500).json({ error: e.message });
  } finally {
    clearTimeout(timer);
  }
}
