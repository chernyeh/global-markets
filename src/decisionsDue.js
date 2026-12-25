// ══════════════════════════════════════════════════════════════
// DECISIONS DUE — what is waiting for an answer, and how pressing it is (pure)
// ══════════════════════════════════════════════════════════════
// One line per name, however many reviews and deferrals it has: Gloomberg logs a deferral
// for every WATCH note, so the two mostly overlap. Four sources: theses past their review
// date and open deferrals (Gloomberg), macro deferrals that are due, ACT alerts nobody has
// answered, and Watchlist Screen candidates past their decide-by date.
//
// Putting something off is a normal answer (src/decisionDesk.js). A line comes back on its
// date, or earlier only if you hold the name and its price crosses a stop or invalidation
// level it had not crossed when you put it off.

import { majorCurrency } from "./data/watchMarkets.js";
import { isMet, levelsFor } from "./watchCalc.js";
import { addDays, isPaused } from "./decisionDesk.js";

const T = t => String(t || "").toUpperCase().trim();
const DAY = 86400000;
const between = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
const num = v => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const SELL = new Set(["didnt_trim", "didnt_sell"]);
// Your own words on what you are waiting for, without the verb they usually open with.
const said = s => { const t = String(s || "").replace(/^[\s\-–—•]*(WATCH|HOLD)\b[\s\-–—:.,]*/i, "").trim(); return t ? t[0].toUpperCase() + t.slice(1) : null; };

// Reward to risk at the live price, as Gloomberg works it out (view v_thesis_live): base case
// plus dividends to the horizon, over the drop to the bear case. The bar depends on quality:
// 2:1 for tier A, 4:1 for tier C, 3:1 otherwise.
export function rewardToRisk(thesis, q) {
  const bear = num(thesis?.bear_price), base = num(thesis?.base_price);
  if (bear === null || base === null || !q?.last) return null;
  const { ccy, div } = majorCurrency(thesis.price_currency);
  if (ccy && q.currency && ccy !== majorCurrency(q.currency).ccy) return null;
  const px = q.last, lo = bear / div, hi = (base + (num(thesis.dividends_to_horizon) || 0)) / div;
  if (hi / px > 20 || px / hi > 20) return null;
  const need = num(thesis.hurdle_payoff) || { A: 2, C: 4 }[String(thesis.quality_tier || "").toUpperCase()] || 3;
  if (px <= lo) return { ratio: null, need, pass: false, belowBear: true };
  const ratio = (hi - px) / (px - lo);
  return { ratio, need, pass: ratio >= need };
}

// A price on a past date, read off the quote's weekly points (straight line between them).
export function priceOn(spark, date) {
  if (!spark?.length || date < spark[0][0]) return null;
  for (let i = spark.length - 1; i >= 0; i--) {
    if (spark[i][0] > date) continue;
    const nx = spark[i + 1];
    return nx ? spark[i][1] + (nx[1] - spark[i][1]) * (between(spark[i][0], date) / between(spark[i][0], nx[0])) : spark[i][1];
  }
  return null;
}

// The move since a deferral, and the index's over the same days. Null when the currencies
// differ or the price is out by more than 3× (a split or a unit mix-up, not a move).
export function sinceDeferral(d, q, benchQ) {
  const { ccy, div } = majorCurrency(d.currency);
  const p0 = num(d.price) / div;
  if (!(p0 > 0) || !q?.last || (ccy && q.currency && ccy !== majorCurrency(q.currency).ccy)) return null;
  const k = q.last / p0;
  if (k > 3 || k < 1 / 3) return null;
  const b0 = priceOn(benchQ?.spark, d.date);
  return { chg: (k - 1) * 100, idx: b0 && benchQ?.last ? (benchQ.last / b0 - 1) * 100 : null };
}

const RANK = { risk: 0, alert: 1, macro: 2, sell: 3, buy: 4 };

function nameItem(r, list, today, prior) {
  const key = `n:${r.ticker}`, t = r.thesis;
  const defers = list.deferrals?.[r.ticker]?.list || [];
  // What an earlier decision already answered (kept when the line is later put off).
  const review = t?.next_review_date && t.next_review_date <= today && prior?.review !== t.next_review_date ? t.next_review_date : null;
  const open = defers.filter(d => !(prior?.defers || []).includes(d.id));
  const again = prior?.again && prior.again <= today ? prior.again : null;
  if (!review && !open.length && !again) return null;

  const px = r.q?.last ?? null;
  const met = px ? r.levels.filter(l => l.ccyOk && isMet(l, px)) : [];
  // A level you have already declined, with a reason, is not news until something else changes.
  const declined = open.filter(d => /_REACHED$/.test(d.kind || ""));
  const fresh = l => l.side === "risk" || !declined.some(d => (d.kind === "EXIT_REACHED") === (l.side === "sell"));
  const held = !!r.hold;
  const hit = met.filter(l => (l.side === "buy" || held) && fresh(l)).sort((a, b) => RANK[a.side] - RANK[b.side])[0] || null;
  const oldest = open.reduce((m, d) => (!m || d.date < m.date ? d : m), null);
  const newest = open.reduce((m, d) => (!m || d.date > m.date ? d : m), null);
  const nextResults = [t?.next_results_date, r.f?.earn].filter(d => d && d >= today).sort()[0] || null;
  const since = [review, oldest?.date, again].filter(Boolean).sort()[0];
  return {
    key, kind: "name", r, ticker: r.ticker, held, offList: !!r.offList, thesis: t,
    review, again, defers: open, met, hit, risk: held ? met.filter(l => l.side === "risk").map(l => l.key) : [],
    now: !!hit, rank: hit ? RANK[hit.side] : 9, since, waited: between(since, today),
    moved: oldest ? sinceDeferral(oldest, r.q, r.benchQ) : null, movedFrom: oldest?.date || null, movedType: oldest?.type || null,
    rr: rewardToRisk(t, r.q), nextResults,
    waitingFor: said(newest?.declined) || said(newest?.reason) || said(t?.action_and_deadline), planned: said(t?.action_and_deadline),
  };
}

// Everything open, before any delay is applied.
export function openDecisions({ rows, list, quotes, decisions, alerts, screen, desk, today }) {
  const out = [], items = desk?.items || {};
  if (list) {
    const seen = new Set((rows || []).map(r => r.ticker));
    // A thesis or deferral can outlive its name's place on both lists.
    const off = [...new Set([...Object.keys(list.theses || {}), ...Object.keys(list.deferrals || {})].map(T))].filter(t => t && !seen.has(t)).map(t => {
      const thesis = list.theses?.[t] || null, q = quotes?.[t] || null;
      return { ticker: t, name: thesis?.company_name || t, thesis, q, f: null, levels: levelsFor({ thesis }, q?.currency, q?.last), offList: true };
    });
    for (const r of [...(rows || []), ...off]) { const x = nameItem(r, list, today, items[`n:${r.ticker}`]); if (x) out.push(x); }
  }
  for (const d of decisions || []) {
    if (d.decision !== "deferred" || d.resolved || !d.due_date || d.due_date > today) continue;
    out.push({ key: `m:${d.id}`, kind: "macro", d, now: true, rank: RANK.macro, since: d.due_date, waited: between(d.due_date, today), waitingFor: d.note || null, risk: [] });
  }
  const answered = new Set((decisions || []).map(d => d.alert_id).filter(Boolean));
  const alertItem = (id, a) => {
    const date = new Date(a.at || Date.now()).toISOString().slice(0, 10);
    return { key: `a:${id}`, kind: "alert", a: { ...a, id }, now: true, rank: RANK.alert, since: date, waited: Math.max(0, between(date, today)), waitingFor: a.guard || a.detail || null, risk: [] };
  };
  const listed = new Set();
  for (const a of alerts || []) {
    const decidable = (a.sev === "act" && a.kind !== "decision") || a.kind === "fortify";
    // Dismissing an alert drops it; putting it off marks it read too, but keeps an entry.
    if (!decidable || answered.has(a.id) || (a.read && !items[`a:${a.id}`]?.until)) continue;
    listed.add(a.id); out.push(alertItem(a.id, a));
  }
  // The alert list only goes back a week, so one put off for longer comes back from its own copy.
  for (const [k, e] of Object.entries(items)) {
    const id = k.slice(2);
    if (k.startsWith("a:") && e.until && e.snap && !listed.has(id) && !answered.has(id)) out.push(alertItem(id, e.snap));
  }
  for (const c of screen?.candidates || []) {
    if (!c.overdue && !(c.due && !c.dec && c.due < today)) continue;   // the date may have passed since the Screen last ran
    const since = c.due && c.due < today ? c.due : today;
    out.push({ key: `s:${T(c.t)}`, kind: "screen", ticker: T(c.t), name: c.name, now: false, rank: 9, since, waited: between(since, today), risk: [],
      waitingFor: c.dec === "watch" ? "the review date you gave it on the Screen has passed" : null });
  }
  return out;
}

const byNow = (a, b) => a.rank - b.rank || !!b.held - !!a.held || (b.thesis?.conviction_score || 0) - (a.thesis?.conviction_score || 0) || b.waited - a.waited;
const byLater = (a, b) => !!b.held - !!a.held || !!b.rr?.pass - !!a.rr?.pass || b.waited - a.waited || (a.key < b.key ? -1 : 1);

// → { now, later, off, decided, paused }: worth a look now, can wait, put off (soonest back
// first) and decided in the last 30 days. When the whole list is paused everything is in
// `off`, except a holding whose stop has been crossed since.
export function sortDecisions(open, desk, today) {
  const paused = isPaused(desk, today);
  const now = [], later = [], off = [];
  for (const x of open) {
    const e = desk?.items?.[x.key];
    const own = e?.until && e.until > today ? e.until : null;
    const until = [own, paused ? desk.pause.until : null].filter(Boolean).sort().pop() || null;
    const known = [...(own ? e.risk || [] : []), ...(paused ? desk.pause.risk?.[x.ticker] || [] : [])];
    const early = !!until && x.risk.some(l => !known.includes(l));
    const y = { ...x, times: e?.until ? e.n || 0 : 0, putOffWhy: e?.until ? e.why || null : null, until, own, early };
    if (until && !early) off.push(y); else (y.now || early ? now : later).push(y);
  }
  now.sort(byNow); later.sort(byLater);
  off.sort((a, b) => (a.until < b.until ? -1 : a.until > b.until ? 1 : byNow(a, b)));
  const cut = addDays(today, -30), waiting = new Set(open.map(x => x.key));
  const decided = Object.entries(desk?.items || {}).filter(([k, e]) => e.done && !waiting.has(k) && (e.day || "") >= cut)
    .map(([key, e]) => ({ key, ticker: key.slice(2), ...e })).sort((a, b) => b.at - a.at);
  return { now, later, off, decided, paused: paused ? desk.pause.until : null };
}

// Dates offered when putting something off.
export function delayDates(x, today) {
  const res = x?.nextResults;
  return [{ id: "1w", label: "1 week", until: addDays(today, 7) }, { id: "1m", label: "1 month", until: addDays(today, 30) },
    ...(res && between(today, res) <= 120 ? [{ id: "res", label: "after results", until: addDays(res, 1) }] : [])];
}

// Has waiting cost anything? The move since each name's oldest open "didn't buy" or "didn't
// add", against its index over the same days. Up = a gain missed; down = a loss avoided.
const median = v => { const s = [...v].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
export function costOfWaiting(items) {
  const all = items.filter(x => x.moved && !SELL.has(x.movedType));
  if (all.length < 3) return null;
  const pairs = all.filter(x => x.moved.idx !== null);
  const rel = median(pairs.map(x => x.moved.chg - x.moved.idx));
  const med = median(all.map(x => x.moved.chg)), beat = pairs.length >= 3 ? rel : null;
  // Missed gains count as a cost only where the index didn't do better over the same days.
  const verdict = med > 2 ? (beat !== null && beat < 0 ? "You missed a rise, but the index did better" : "Waiting has cost you") : med < -2 ? "Waiting has saved you money" : "Waiting has made little difference";
  return { verdict, n: all.length, up: all.filter(x => x.moved.chg > 0).length, med, idxN: pairs.length, rel: beat };
}

// The one line worth reading before deciding: your own rules, applied to this name.
export function guardLine(x) {
  const t = x.thesis;
  if (!t) return null;
  if (x.rr?.pass && t.action_verb === "WATCH") return `Reward to risk is ${x.rr.ratio.toFixed(1)}:1 against the ${x.rr.need}:1 you ask for, and the call is still WATCH. If no new fact would change it, more work is fortification, not diligence.`;
  if (t.conviction_score >= 5 && t.conviction_score <= 6) return `Conviction ${t.conviction_score} with a finished note is a decision put off, not a decision made. The facts that would settle it are below.`;
  return null;
}
