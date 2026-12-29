// Plain words for the bottom-line cards (pure): signs, counts, dates and lists, written the
// same way on Macro, Today and the Watchlist.

export const has = v => v !== null && v !== undefined && Number.isFinite(v);
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// +22 · −16 · 0 — signed after rounding, so a tiny move never reads "+0".
export function signed(v, dp = 0) {
  if (!has(v)) return "—";
  const r = Number(v.toFixed(dp));
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(dp)}`;
}

const COUNTS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const count = n => COUNTS[n] ?? String(n);
export const plural = (n, one, many = `${one}s`) => (n === 1 ? one : many);

// ["gold", "copper", "oil"] → "gold, copper and oil"
export const listOf = a => (a.length < 2 ? a[0] || "" : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const monthOf = d => MONTHS[Number(d.slice(5, 7)) - 1];
export const dayMonth = d => `${Number(d.slice(8, 10))} ${monthOf(d)}`;                       // 13 January
export const dayMon = d => `${Number(d.slice(8, 10))} ${monthOf(d).slice(0, 3)}`;             // 13 Jan
export const monYear = d => `${monthOf(d).slice(0, 3)}-${d.slice(2, 4)}`;                     // Nov-27
export const quarterOf = d => `Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}`;

// Do the facts agree with what a price assumes?
export const ANSWER = { yes: "Yes.", early: "Early signs.", mixed: "Mixed.", notyet: "Not yet.", no: "No." };

// 0.5 → "half a point": a gap in yields, to the nearest quarter.
export function points(v) {
  const q = Math.round(Math.abs(v) * 4) / 4;
  return { 0.25: "a quarter point", 0.5: "half a point", 0.75: "three-quarters of a point", 1: "a full point" }[q] || `${Math.abs(v).toFixed(1)} points`;
}

// Rate moves of 25bp in words: 2.2 → "two hikes", 2.6 → "two to three hikes", −1 → "one cut".
export function rateMoves(steps, { more = false } = {}) {
  const a = Math.abs(steps), lo = Math.floor(a), frac = a - lo;
  if (a < 0.4) return "no change";
  const kind = steps > 0 ? "hike" : "cut", again = more ? " more" : "";
  if (frac > 0.25 && frac < 0.75) return lo === 0 ? `perhaps one${again} ${kind}` : `${count(lo)} to ${count(lo + 1)}${again} ${kind}s`;
  const n = Math.round(a);
  return `${count(n)}${again} ${plural(n, kind)}`;
}
