// ═══════════════════════════════════════════════════════════════════════════════
// COMMODITIES AND INFLATION — the card's rows and words (pure)
// ═══════════════════════════════════════════════════════════════════════════════
//   pricesView(S) → { asOf, headline, groups: [{ label, rows }], cpi: { months, rows, caption } }
// Commodities: the latest price and its move over one month, three months and a year.
// CPI: each component's yearly rate now, about three and six months earlier, and its history.
// BLS did not collect October 2025, so October 2026 has no yearly rate; an earlier month
// stands in wherever a column would land on it.

import { moveOver } from "./moves.js";
import { monthlyChanges } from "./macroData.js";
import { has, monthOf } from "./words.js";

export const PRICE_GROUPS = [
  { label: "ENERGY", rows: [["brent", "Brent oil"], ["wti", "WTI oil"], ["rbob", "Gasoline"], ["hoil", "Diesel"], ["ttf", "Europe gas"], ["hh", "US gas"]] },
  { label: "METALS", rows: [["gold", "Gold"], ["silver", "Silver"], ["copper", "Copper"], ["alu", "Aluminium"], ["cnOre", "Iron ore"]] },
  { label: "FOOD", rows: [["ffpi", "FAO index"], ["wheat", "Wheat"], ["corn", "Corn"], ["soy", "Soybeans"], ["rice", "Rice"], ["sugar", "Sugar"], ["coffee", "Coffee"], ["cattle", "Cattle"]] },
];
// `part` marks an item inside the group above it; `lead` the four groups CPI divides into.
export const CPI_ROWS = [
  { id: "cpiNsa", label: "All items" },
  { id: "coreNsa", label: "Core" },
  { id: "foodHome", label: "Groceries", lead: "groceries" },
  { id: "foodAway", label: "Eating out" },
  { id: "energyNsa", label: "Energy", lead: "energy" },
  { id: "gasNsa", label: "Gasoline", part: true },
  { id: "elecNsa", label: "Electricity", part: true },
  { id: "goodsNsa", label: "Core goods", lead: "core goods" },
  { id: "usedNsa", label: "Used cars", part: true },
  { id: "servNsa", label: "Core services", lead: "core services" },
  { id: "shelterNsa", label: "Shelter", part: true },
  { id: "servXNsa", label: "Ex shelter", part: true },
];

const back = (ym, k) => { const [y, m] = ym.split("-").map(Number); return new Date(Date.UTC(y, m - 1 - k, 1)).toISOString().slice(0, 7); };
// A monthly series moves by calendar month; a daily one by days.
function move(s, months, days) {
  if (s.freq !== "M") {
    const v = moveOver(s.points, days), [d0, v0] = s.points[0], [d1, v1] = s.points.at(-1);
    // Yahoo sends exactly one year, so the first close can fall a few days short of it.
    const span = (Date.parse(d1) - Date.parse(d0)) / 86400000;
    return v === null && span < days && days - span <= 10 && days > 300 && v0 > 0 ? (v1 / v0 - 1) * 100 : v;
  }
  const at = new Map(s.points.map(([d, v]) => [d.slice(0, 7), v])), end = s.points.at(-1), from = at.get(back(end[0].slice(0, 7), months));
  return from > 0 ? (end[1] / from - 1) * 100 : null;
}

const one = v => v.toFixed(1);
const NEAR = 0.3;                      // a change in a yearly rate too small to call

const way = v => `${v > 0 ? "up" : "down"} ${Math.abs(v).toFixed(0)}%`;
// Oil over three months, and over the year where that runs the other way; food over the year.
function priceWords(by) {
  const { m3, y1 } = by.brent, food = by.ffpi.y1;
  const turned = has(m3) && has(y1) && Math.abs(m3) >= 1 && Math.abs(y1) >= 5 && m3 * y1 < 0;
  return [
    has(m3) && `Brent is ${Math.abs(m3) < 1 ? "flat" : way(m3)} in three months${turned ? ` but ${way(y1)} on the year` : ""}.`,
    has(food) && `World food prices are ${Math.abs(food) < 1 ? "flat" : way(food)} on the year.`,
  ].filter(Boolean).join(" ") || null;
}

function cpiView(S) {
  const rate = id => (S[id]?.points?.length ? monthlyChanges(S[id].points).filter(c => has(c.yoy)) : []);
  const all = rate("cpiNsa"), last = all.at(-1)?.month;
  if (!last) return { months: [], rows: [], caption: null, words: null };
  const upTo = ym => all.filter(c => c.month <= ym).at(-1)?.month ?? null;
  const months = [...new Set([upTo(back(last, 6)), upTo(back(last, 3)), last])].filter(Boolean);
  const rows = CPI_ROWS.map(r => {
    const h = rate(r.id).filter(c => c.month <= last), at = new Map(h.map(c => [c.month, c.yoy]));
    return { ...r, points: h.map(c => [`${c.month}-01`, c.yoy]), values: months.map(m => at.get(m) ?? null) };
  });
  const now = r => r.values.at(-1), was = r => (months.length > 1 ? r.values.at(-2) : null);
  const since = months.length > 1 ? monthOf(`${months.at(-2)}-01`) : null;
  // Compared as printed, to one decimal, so the words never disagree with the figures.
  const diff = r => (has(now(r)) && has(was(r)) ? Number(one(now(r))) - Number(one(was(r))) : null);
  const turn = (r, tol) => { const d = diff(r); return d === null ? null : d > tol - 0.01 ? "up" : d < 0.01 - tol ? "down" : "flat"; };
  const head = rows[0], t = turn(head, 0.1);
  const words = `US inflation is ${one(now(head))}%${t === "flat" ? `, the same as in ${since}` : t ? `, ${t} from ${one(was(head))}% in ${since}` : ""}.`;
  const leads = rows.filter(r => r.lead);
  const part = (dir, verb) => {
    const x = leads.filter(r => turn(r, NEAR) === dir);
    return x.length ? `${verb}: ${x.map(r => `${r.lead}, ${one(was(r))}% to ${one(now(r))}%`).join("; ")}.` : null;
  };
  const caption = !since ? null : [part("up", `Faster than in ${since}`), part("down", "Slower")].filter(Boolean).join(" ")
    || (leads.every(r => turn(r, NEAR)) ? `None of the main groups has moved much since ${since}.` : null);
  return { months, rows, caption, words };
}

export function pricesView(S) {
  const by = {};
  const groups = PRICE_GROUPS.map(g => ({ label: g.label, rows: g.rows.map(([id, label]) => {
    const s = S[id], ok = s?.points?.length > 0;
    return (by[id] = { id, label, ok, stale: !!(ok && s.stale), m1: ok && !s.stale ? move(s, 1, 30) : null, m3: ok && !s.stale ? move(s, 3, 91) : null, y1: ok && !s.stale ? move(s, 12, 365) : null });
  }) }));
  const { words, ...cpi } = cpiView(S);
  return { asOf: S.brent?.lastDate || S.wti?.lastDate || null, headline: [priceWords(by), words].filter(Boolean).join(" ") || null, groups, cpi };
}
