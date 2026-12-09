// Watchlist Screen bottom line: six questions answered from the radar's own
// numbers (no model involved) — same shape as src/watchSummary.js, drawn by
// components/macro/BottomLine.jsx. Plus the one-line question the Watchlist Names view
// adds from the radar's last run (radarLine).

import { RADAR_RULES } from "./radarCalc.js";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = d => (d ? `${Number(d.slice(8, 10))} ${MON[Number(d.slice(5, 7)) - 1]}` : "—");
const short = r => (r.name.length > 24 ? `${r.name.slice(0, 23)}…` : r.name);
const many = (shortItems, fullItems = shortItems, n = 3) => ({ detail: shortItems.slice(0, n).join("; "), detailAll: fullItems.length > n ? fullItems : null, detailShown: n });
const sgn = v => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v).toFixed(v && Math.abs(v) < 10 ? 1 : 0)}`;

export function radarBottomLine(R) {
  const rows = R.rows;
  // Before the first prices arrive there is nothing to say yet — not "none".
  if (!R.priced) {
    const sm = R.screenMeta;
    const msg = sm.busy ? `Pricing the universe… ${sm.done || 0} of ${sm.total || "—"}` : sm.error ? `No prices — ${sm.error}` : "Waiting for prices…";
    return [{ id: "net", q: "How wide is the net?", tip: { t: "The pool (Gate 1)", d: "Every name in TOPIX 500, the S&P 500 and the ASX 200 is priced first (about 20 seconds on a cold start; cached for an hour after)." },
      a: msg, tone: sm.error ? "bad" : "neutral" }];
  }
  const out = [];
  const all = rows;
  const removed = all.filter(r => r.removed);
  // Names you removed are left out of every answer until a new change brings them back.
  const live = all.filter(r => !r.removed);
  const cand = live.filter(r => r.tier === "candidate").sort((a, b) => b.score - a.score);
  const open = cand.filter(r => !r.dec);
  const overdue = live.filter(r => r.overdue);
  const top = open.slice(0, RADAR_RULES.weeklyCap);
  out.push({ id: "cand", q: "Candidates to decide?",
    tip: { t: "Candidates", d: "Names that pass all four gates: near a 52-week low (or 30%+ off the high, in the bottom quarter of the range) and behind the home index; a confirmed, net-positive change in the last 12 months; the sector's macro driver no longer getting worse; and a balance sheet that passes.",
      r: `Ranked by the change's strength, the depth of the reset and a macro turn. At most ${RADAR_RULES.weeklyCap} are put forward at once; each gets a decision (+ watchlist, watch with what you're waiting for, or pass) within ${RADAR_RULES.decideDays} days of first being flagged.` },
    a: !cand.length ? "None this run" : `${open.length} to decide${overdue.length ? ` · ${overdue.length} overdue` : ""}${cand.length > open.length ? ` · ${cand.length - open.length} decided` : ""}`,
    tone: overdue.length ? "act" : open.length ? "good" : "neutral",
    ...(top.length ? many(top.map(r => `${short(r)} by ${day(r.due)}`), open.map(r => `${r.name} (${r.t}) — decide by ${day(r.due)}`), 3) : {}),
    ...(open.length > RADAR_RULES.weeklyCap ? { extra: `${open.length - RADAR_RULES.weeklyCap} more held back — decide on these first` } : {}) });

  const watching = live.filter(r => r.tier === "watching");
  const byYou = rs => rs.filter(r => r.pin).length;
  const reasons = {};
  for (const r of watching) for (const m of r.missing) {
    const k = /worsening/.test(m) ? "macro still worsening" : /not confirmed/.test(m) ? "change not confirmed" : /stress regime/.test(m) ? "stress regime: needs 2 confirmed" : /balance sheet/.test(m) ? "balance sheet not checked" : /offset/.test(m) ? "negatives offset" : m;
    reasons[k] = (reasons[k] || 0) + 1;
  }
  out.push({ id: "watching", q: "What are the watching names missing?",
    tip: { t: "Watching", d: "In the pool, with a positive (or mixed) change — but one gate is still open. Each name's row says which.",
      r: "These move up to candidate without any action from you once the missing piece arrives (a second outlet or a company release confirming the change, the macro driver turning, the balance sheet loading)." },
    a: watching.length ? `${watching.length} watching${byYou(watching) ? ` (${byYou(watching)} put there by you)` : ""}` : "None", tone: "neutral",
    ...(watching.length ? { detail: Object.entries(reasons).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(" · ") } : {}) });

  const traps = live.filter(r => r.tier === "trap");
  out.push({ id: "traps", q: "Any traps at the lows?",
    tip: { t: "Traps", d: "In the pool, but the change is net negative (e.g. an abrupt CFO exit, an accounting problem, a dilutive raise, good results that failed to lift the price) or the balance sheet fails (net debt over 4× EBITDA, negative EBITDA, or operating cash flow under half of operating profit over 3 years).",
      r: "Cheap for a reason, so far. A trap stays here until the negative change ages out (12 months) or something positive outweighs it." },
    a: traps.length ? `${traps.length} trap${traps.length > 1 ? "s" : ""}${byYou(traps) ? ` (${byYou(traps)} by you)` : ""}` : "None flagged", tone: traps.length ? "bad" : "neutral",
    ...(traps.length ? many(traps.map(r => `${short(r)}: ${r.why}`), traps.map(r => `${r.name} (${r.t}): ${r.why}`), 2) : {}) });

  const trims = live.filter(r => r.trim);
  out.push({ id: "trim", q: "Trim prompts on your names?",
    tip: { t: "Trim prompts", d: `Your held or watchlist names in the top ${Math.round((1 - RADAR_RULES.nearHighPos) * 100)}% of their 52-week range with a negative change, or good results that failed to lift the price (Rule 10).`,
      r: "The other side of the radar, aimed at riding winners on house money: a change for the worse at a high is when to re-underwrite the position." },
    a: trims.length ? `${trims.length} name${trims.length > 1 ? "s" : ""}` : "None", tone: trims.length ? "warn" : "neutral",
    ...(trims.length ? many(trims.map(r => `${short(r)}${r.held ? " (held)" : ""}: ${r.trim.why}`), trims.map(r => `${r.name}${r.held ? " (held)" : ""}: ${r.trim.why}`), 2) : {}) });

  // Macro drivers across the focus list: one line per driver, counted by how many names lean on it.
  const drv = {};
  for (const r of live) for (const m of r.macro || []) {
    const k = `${m.id}:${m.s}`;
    if (!drv[k]) drv[k] = { ...m, n: 0 };
    drv[k].n++;
  }
  const list = Object.values(drv);
  const turning = list.filter(d => d.status === "turning"), worse = list.filter(d => d.status === "worsening");
  const fmt = d => `${d.label} ${d.s > 0 ? "↑" : "↓"} for ${d.n} name${d.n > 1 ? "s" : ""} (1M ${sgn(d.d1 * d.s)}${d.unit === "bp" ? "bp" : "%"} their way)`;
  out.push({ id: "macro", q: "Which macro drivers are turning?",
    tip: { t: "Macro drivers (Gate 3)", d: "Each name's sector driver from the Macro tab's own series (defaults by sector; set your own in a row). turning = it moved against the stock over 3–6 months and has turned its way in the last month; worsening = still against it over 1 and 3 months, which holds a name back from candidate.",
      r: "↑ / ↓ = the direction that helps the stocks (e.g. USD/JPY ↑ helps Japanese exporters). Changes are signed so + means the stocks' way." },
    a: turning.length || worse.length ? [turning.length ? `${turning.length} turning` : null, worse.length ? `${worse.length} worsening` : null].filter(Boolean).join(" · ") : list.length ? "No turns" : "No drivers mapped",
    tone: turning.length ? "good" : worse.length ? "warn" : "neutral",
    ...(turning.length ? { list: turning.map(d => ({ label: "turning", text: fmt(d) })), listShown: 4 } : {}),
    ...(worse.length ? { extra: `worsening: ${worse.map(d => `${d.label} ${d.s > 0 ? "↑" : "↓"} (${d.n})`).join("; ")}` } : {}) });

  const pool = all.filter(r => r.pool?.pass);
  const back = live.filter(r => r.back);
  const by = m => pool.filter(r => r.m === m).length;
  out.push({ id: "net", q: "How wide is the net?",
    tip: { t: "The pool (Gate 1)", d: `Within ${RADAR_RULES.nearLowPct}% of the 52-week low, or ${-RADAR_RULES.deepOffHighPct}%+ below the high and in the bottom quarter of the range — and at least ${-RADAR_RULES.rel3mPp}pp behind the home index over 3 months (or ${-RADAR_RULES.rel6mPp}pp over 6), so the fall is the company's, not the market's.`,
      r: `Every pool name is scanned for change events: ${40} a run, deepest resets first, each re-scanned after 7 days. In a stress regime (two or more of Stress layers 1–3 red on the Macro tab) a candidate needs two confirmed positive changes, not one.` },
    a: `${pool.length} in the pool of ${R.priced.toLocaleString()} priced`, tone: "neutral",
    detail: `Japan ${by("JP")} · US ${by("US")} · Australia ${by("AU")} · ${R.unscanned ? `${R.unscanned} not yet scanned` : "all scanned"}${removed.length ? ` · ${removed.length} removed by you` : ""}${R.strict ? " · stress regime: 2 confirmed changes needed" : ""}`,
    ...(back.length ? { extra: `back after you removed them (a new change since): ${back.map(r => r.name).join("; ")}` } : {}) });
  return out;
}

// The Watchlist Names view's seventh question, from the radar's last run (SK.radarSummary).
export function radarLine(sum) {
  const tip = { t: "Watchlist Screen", d: "From the last run of Watchlist → Watchlist Screen: candidates (near a 52-week low, behind the index, a confirmed positive change, macro no longer worsening, balance sheet passes) and trim prompts on your names.",
    r: "Open Watchlist Screen to refresh it; it runs only while open." };
  if (!sum) return { id: "radar", q: "Watchlist Screen: anything to decide?", tip, a: "Not run yet — open Watchlist Screen", tone: "neutral" };
  const open = (sum.candidates || []).filter(c => !c.dec);
  const overdue = (sum.candidates || []).filter(c => c.overdue);
  const ago = Math.max(0, Math.round((Date.now() - sum.at) / 86400000));
  const parts = [open.length ? `${open.length} candidate${open.length > 1 ? "s" : ""} to decide` : "No candidates", overdue.length ? `${overdue.length} overdue` : null,
    sum.trims?.length ? `${sum.trims.length} trim prompt${sum.trims.length > 1 ? "s" : ""}` : null].filter(Boolean);
  const names = [...open.map(c => `${c.name} by ${day(c.due)}`), ...(sum.trims || []).map(t => `trim? ${t.name}`)];
  return { id: "radar", q: "Watchlist Screen: anything to decide?", tip,
    a: parts.join(" · "), tone: overdue.length ? "act" : open.length ? "good" : sum.trims?.length ? "warn" : "neutral",
    ...(names.length ? many(names.map(s => (s.length > 34 ? `${s.slice(0, 33)}…` : s)), names, 3) : {}),
    extra: `run ${ago === 0 ? "today" : `${ago} day${ago > 1 ? "s" : ""} ago`} · ${sum.pool ?? 0} in the pool` };
}
