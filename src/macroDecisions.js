// ═══════════════════════════════════════════════════════════════════════════════
// MACRO MONITOR — the triggers board, grouped by the position each signal changes
// ═══════════════════════════════════════════════════════════════════════════════
// Reads the signal results (src/macroSignals.js) and the board layout
// (DECISIONS, TRADES, COMBOS in src/data/macroSignals.js) and answers, per
// position, "what does the playbook say to do now?". Rules are the playbook's:
//   Long bonds   any ▼ met → hold off; 4 of 6 ▲ met → buy in thirds; #2 alone →
//                the first third.
//   Equity risk  any ▼ met → cut further; #20 met → add the first tranche;
//                #16 met with #17 quiet, #1 and #3 both met, or #21 met →
//                deploy the next tranche; ▲ and ▼ at once → mixed.
// Nothing here changes a position: it only says which rule has fired.

import { SIGNAL_MAP, DECISIONS, TRADES, COMBOS } from "./data/macroSignals.js";
import { buildCalendar, nextFomc, fmtDay } from "./data/macroCalendar.js";

const NONE = { status: "na", value: "—" };
export const sigOf = id => COMBOS[id] || SIGNAL_MAP[id];

// A combo row is met when all its parts are; partly when any part is met or partly.
export function resultOf(id, results) {
  const c = COMBOS[id];
  if (!c) return results[id] || NONE;
  const parts = c.parts.map(p => results[p]?.status);
  const met = parts.filter(s => s === "met").length;
  const status = met === parts.length ? "met" : met || parts.includes("partial") ? "partial" : "not";
  return { status, value: `${met} of ${parts.length} met`, short: `${met} of ${parts.length} met` };
}

// When a signal you set gets its answer (a date or the next FOMC), and the next
// data release that can move a data signal.
export function dueOf(sig, today) {
  if (sig?.due) {
    const d = sig.due;
    if (d.fomc) { const m = nextFomc(today); return m ? { date: m.end, label: fmtDay(m.end), what: d.what } : null; }
    return { date: d.date, label: d.label || `${d.approx ? "≈" : ""}${fmtDay(d.date)}`, what: d.what, past: d.date < today };
  }
  if (sig?.dueRelease) {
    const e = buildCalendar().find(x => x.release && x.date >= today && (sig.dueRelease === "any" || x.release.id === sig.dueRelease));
    return e ? { date: e.date, label: `${e.approx ? "≈" : ""}${fmtDay(e.date)}`, what: e.release.label, release: true } : null;
  }
  return null;
}

// The board's one-line reading for a row: now, and how far is left to go.
export function readingOf(sig, r, today) {
  const due = dueOf(sig, today);
  if (r.status === "unset") {
    if (!due) return "your call — not set";
    return due.past ? `was due ${due.label} — set it` : `decides ${due.label} · ${due.what}`;
  }
  if (r.manual) return `your call: ${{ met: "met", partial: "partly met", not: "not met" }[r.status] || r.status}`;
  const now = r.short || r.value;
  if (r.status === "na") return due?.release ? `${now} · next ${due.label}` : now;
  return due?.release && r.status !== "met" ? `${now} · next ${due.label}` : now;
}

const tag = ids => ids.map(id => sigOf(id).short).join(", ");
const quiet = st => st !== "met" && st !== "partial";

// The verdict chip on a decision block: { tone: good|bad|warn|wait, text, why }.
export function decisionVerdict(dec, results) {
  const st = id => resultOf(id, results).status;
  const upMet = dec.up.ids.filter(id => st(id) === "met");
  const downMet = dec.down.ids.filter(id => st(id) === "met");
  const partial = [...dec.up.ids, ...dec.down.ids].filter(id => st(id) === "partial");
  const downPartial = dec.down.ids.some(id => st(id) === "partial");
  const waiting = { tone: downPartial ? "warn" : "wait", text: dec.id === "bonds" ? "WAIT" : "HOLD",
    why: partial.length ? `${tag(partial)} partly` : "nothing met" };

  if (dec.id === "bonds") {
    if (downMet.length) return { tone: "bad", text: "HOLD OFF", why: `${tag(downMet)} met` };
    if (upMet.length >= 4) return { tone: "good", text: "BUY IN THIRDS", why: `${upMet.length} of 6 met` };
    if (upMet.includes("s2")) return { tone: "good", text: "ADD THE FIRST THIRD", why: "core CPI met" };
    return waiting;
  }
  if (dec.id === "equity") {
    const next = (st("s16") === "met" && quiet(st("s17"))) || st("s1+s3") === "met" || st("s21") === "met";
    const first = st("s20") === "met";
    if (downMet.length && (next || first)) return { tone: "warn", text: "MIXED", why: "▲ and ▼ both met — check the guards" };
    if (downMet.length) return { tone: "bad", text: "CUT FURTHER", why: `${tag(downMet)} met` };
    if (next) return { tone: "good", text: "DEPLOY NEXT TRANCHE",
      why: st("s1+s3") === "met" ? "Fed done + core PCE met" : st("s21") === "met" ? "capex held + calmer low" : "capitulation met, Rule 10 quiet" };
    if (first) return { tone: "good", text: "ADD FIRST TRANCHE", why: "money and AI all-clears met" };
    return waiting;
  }
  return waiting;
}

// A trade side's status. `onNot` reads a signal you set the other way round:
// setting the truce (#9) "not met" lights the ▼ side.
const FLIP = { met: "not", partial: "partial", not: "met", unset: "unset", na: "na" };
export function sideStatus(side, results) {
  const r = results[side.sig] || NONE;
  return side.onNot ? (r.manual ? FLIP[r.status] : r.status === "unset" ? "unset" : "not") : r.status;
}

// Where each signal sits on the board and what that block now says, for the
// verdict line ("Long US bonds: add the first third").
function placeOf(id, results) {
  for (const d of DECISIONS) {
    for (const k of ["up", "down"]) if (d[k].ids.includes(id)) return { kind: k, tag: d.tag, where: `${d.short}: ${decisionVerdict(d, results).text.toLowerCase()}` };
  }
  for (const t of TRADES) {
    for (const k of ["up", "down"]) if (t[k]?.sig === id && !t[k].onNot) return { kind: k, tag: t.tag, where: `${t.label}: ${t[k].then.split(/[;—,]/)[0].trim()}` };
  }
  return { kind: null, tag: "", where: "" };
}

// The line above the board: what fired, what's close, which of your calls fall due.
export function boardSummary(results, today) {
  const order = [...new Set([...DECISIONS.flatMap(d => [...d.up.ids, ...d.down.ids]), ...TRADES.flatMap(t => [t.up?.sig, t.down?.sig])])]
    .filter(id => id && !COMBOS[id]);
  const fired = order.filter(id => results[id]?.status === "met").map(id => ({ id, sig: SIGNAL_MAP[id], ...placeOf(id, results) }));
  const closest = order.filter(id => results[id]?.status === "partial")
    .map(id => ({ id, sig: SIGNAL_MAP[id], text: readingOf(SIGNAL_MAP[id], results[id], today), ...placeOf(id, results) }));
  const due = order.filter(id => results[id]?.status === "unset")
    .map(id => ({ id, sig: SIGNAL_MAP[id], due: dueOf(SIGNAL_MAP[id], today) }))
    .sort((a, b) => ((a.due?.date || "9") < (b.due?.date || "9") ? -1 : 1));
  return { fired, closest, due };
}
