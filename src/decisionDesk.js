// What you did with each open decision: put it off to a date, or decided it. Pure; the
// browser (src/useDecisionDesk.js) and the server (api/_desk.js) share it.
//
//   desk = { items: { [key]: entry }, pause: entry }
//   key    n:TICKER (a name) · m:ID (a macro deferral) · a:ID (an ACT alert) · s:TICKER (the Screen)
//   entry  put off   { at, until, n, why, risk, snap }   n = times put off · risk = stops already crossed then
//                    (and again, review, defers, carried over from an earlier decision)
//          decided   { at, done, note, again, review, defers, facts, log }   what it answered, and when to look again
//          reopened  { at, gone: true, undo }            undo = what the server has to take back
//   pause  the whole list put off: { at, until, risk }   until null = not paused
//
// Every entry carries the time it was made. Two copies (this browser, the server, your
// phone) merge entry by entry, and the later one wins.

export const EMPTY_DESK = { items: {}, pause: null };
const DAY = 86400000, MAX_ITEMS = 500;
const KEY_RE = /^[nmas]:[A-Za-z0-9^=.&|:_-]{1,90}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const OUTCOMES = ["acted", "no_action"];

const day = v => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
const text = (v, n) => (v === null || v === undefined || String(v).trim() === "" ? null : String(v).trim().slice(0, n));
const strs = (v, n, len) => (Array.isArray(v) ? v : []).slice(0, n).map(x => String(x).slice(0, len));
const tidy = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && !(Array.isArray(v) && !v.length)));
export const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

function cleanEntry(e) {
  const at = Number(e?.at);
  if (!(at > 0)) return null;
  if (e.gone) return tidy({ at, gone: true, undo: e.undo ? tidy({ log: text(e.undo.log, 60), at: Number(e.undo.at) || null, note: text(e.undo.note, 600), day: day(e.undo.day),
    defers: strs(e.undo.defers, 40, 40).filter(d => UUID_RE.test(d)) }) : null });
  if (OUTCOMES.includes(e.done)) return tidy({ at, done: e.done, note: text(e.note, 600), day: day(e.day), again: day(e.again), review: day(e.review), facts: text(e.facts, 300),
    defers: strs(e.defers, 40, 40).filter(d => UUID_RE.test(d)), log: text(e.log, 60) });
  if (!day(e.until)) return null;
  const s = e.snap;
  return tidy({ at, until: e.until, n: Math.max(0, Math.min(999, Math.round(Number(e.n) || 0))), why: text(e.why, 300), risk: strs(e.risk, 8, 20),
    again: day(e.again), review: day(e.review), defers: strs(e.defers, 40, 40).filter(d => UUID_RE.test(d)),
    snap: s ? tidy({ title: text(s.title, 200), detail: text(s.detail, 400), action: text(s.action, 400), guard: text(s.guard, 400), ref: text(s.ref, 40), kind: text(s.kind, 20), sev: text(s.sev, 10), at: Number(s.at) || null }) : null });
}
function cleanPause(p) {
  const at = Number(p?.at);
  if (!(at > 0)) return null;
  const risk = Object.fromEntries(Object.entries(p.risk || {}).slice(0, 200).map(([t, l]) => [String(t).slice(0, 20), strs(l, 8, 20)]).filter(([, l]) => l.length));
  return { at, until: day(p.until), ...(Object.keys(risk).length ? { risk } : {}) };
}

// Known fields only, capped, with entries that no longer matter dropped.
export function cleanDesk(desk, now = Date.now()) {
  const old = e => (e.gone ? !e.undo && now - e.at > 30 * DAY : now - Math.max(e.at, Date.parse(e.until || e.again || 0) || 0) > 400 * DAY);
  const items = Object.entries(desk?.items || {}).filter(([k]) => KEY_RE.test(k)).map(([k, e]) => [k, cleanEntry(e)])
    .filter(([, e]) => e && !old(e)).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_ITEMS);
  return { items: Object.fromEntries(items), pause: cleanPause(desk?.pause) };
}

// The later entry wins. At the same moment it is the same entry, and the copy the server
// has already carried out (logged, or undone) is the one to keep.
const settled = e => (e?.done ? !!e.log : e?.gone ? !e.undo : true);
const later = (a, b) => (!a ? b : !b ? a : a.at !== b.at ? (a.at > b.at ? a : b) : settled(b) && !settled(a) ? b : a);
export function mergeDesk(a, b) {
  const items = { ...(a?.items || {}) };
  for (const [k, e] of Object.entries(b?.items || {})) items[k] = later(items[k], e);
  return { items, pause: later(a?.pause, b?.pause) || null };
}

// Entries the server still has to carry out: decisions to log, and undos.
export const unsettled = desk => Object.entries(desk?.items || {}).filter(([k, e]) => k.startsWith("n:") && !settled(e));
// Has `mine` anything the server's copy lacks?
export function needsPush(mine, server) {
  if (unsettled(mine).length) return true;
  if ((mine?.pause?.at || 0) > (server?.pause?.at || 0)) return true;
  return Object.entries(mine?.items || {}).some(([k, e]) => e.at > (server?.items?.[k]?.at || 0));
}

export const isPaused = (desk, today) => !!desk?.pause?.until && desk.pause.until > today;
// Put off, on its own or with the whole list: nothing should ask about it yet.
export const isQuiet = (desk, key, today) => isPaused(desk, today) || (desk?.items?.[key]?.until || "") > today;

// Putting line `x` off, given its last entry `e`. What an earlier decision answered stays
// answered; if the line is here because you asked to look again, that date moves with it.
export const putOffEntry = (e, x, until, why, now = Date.now()) => ({ at: now, until, n: (e?.until ? e.n || 0 : 0) + 1, why: why || null, risk: x.risk || [],
  again: x.again ? until : e?.again || null, review: e?.review || null, defers: e?.defers || null });
export const bringBackEntry = (e, today, now = Date.now()) => ({ ...e, at: now, until: today, n: Math.max(0, (e.n || 1) - 1), again: e.again === e.until ? today : e.again || null });
