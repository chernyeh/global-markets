// How big is a usual move? Works it out from each series' whole history and writes
// src/data/usualMoves.js. Run it about once a year; a year adds little to decades of data:
//   node scripts/usual-moves.mjs
// Free sources, no key: FRED's download files (PRIMARY) and Yahoo's daily closes
// (SECONDARY-reliable). Every move is measured with src/moves.js, as the app measures it.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const OUT = new URL("../src/data/usualMoves.js", import.meta.url);
if (!existsSync(OUT)) writeFileSync(OUT, "export const USUAL = {};\n");   // src/moves.js imports it
const { PERIODS, moveOver, moveAgainst, addDays, indexAt } = await import("../src/moves.js");

const UA = { "User-Agent": "Mozilla/5.0" };
const today = new Date().toISOString().slice(0, 10);
async function fred(id) {
  const r = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=1950-01-01`, { headers: UA, signal: AbortSignal.timeout(40000) });
  if (!r.ok) throw new Error(`${id}: HTTP ${r.status}`);
  return (await r.text()).trim().split("\n").slice(1).map(l => l.split(",")).filter(x => x[1] && x[1] !== "." && Number.isFinite(+x[1])).map(x => [x[0], +x[1]]);
}
async function yahoo(sym) {
  const u = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?period1=0&period2=${Math.floor(Date.now() / 1000)}&interval=1d&events=split`;
  const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(40000) });
  if (!r.ok) throw new Error(`${sym}: HTTP ${r.status}`);
  const c = (await r.json()).chart.result[0], q = c.indicators.quote[0].close;
  return c.timestamp.map((t, i) => [new Date(t * 1000).toISOString().slice(0, 10), q[i]]).filter(x => x[1] > 0);
}

// ── The series on the Macro page, and the share groups on Today ──
const SERIES = {
  ust2y: ["fred", "DGS2", { bp: true }], ust10y: ["fred", "DGS10", { bp: true }], bei10y: ["fred", "T10YIE", { bp: true }],
  hyOas: ["fred", "BAMLH0A0HYM2", { bp: true }], dxy: ["yahoo", "DX-Y.NYB"], brent: ["yahoo", "BZ=F"], gold: ["yahoo", "GC=F"], copper: ["yahoo", "HG=F"],
};
const GROUPS = { banks: ["KRE"], housing: ["ITB"], shoppers: ["XRT"], truckers: ["ODFL", "JBHT", "LSTR", "WERN"], factories: ["XLI"], chips: ["SMH"], havens: ["XLP", "XLU", "XLV"] };
const BENCH = "RSP";

const ids = [...new Set([...Object.values(GROUPS).flat(), BENCH])];
const [series, groups, baa, cpi, dff] = await Promise.all([
  Promise.all(Object.entries(SERIES).map(async ([id, [src, key]]) => [id, await (src === "fred" ? fred : yahoo)(key)])).then(Object.fromEntries),
  Promise.all(ids.map(async s => [s, await yahoo(s)])).then(Object.fromEntries),
  fred("BAA10Y"), fred("CPILFESL"), fred("DFF"),
]);

const round = v => Number(v.toPrecision(3));
function spread(xs) {
  const s = [...xs].sort((a, b) => a - b), q = p => s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
  return { usual: round(Math.sqrt(xs.reduce((a, x) => a + x * x, 0) / xs.length)), lo: round(q(0.05)), hi: round(q(0.95)) };
}
const every3rd = pts => pts.filter((_, i) => i % 3 === 0).map(p => p[0]);

const usual = {};
for (const [id, [, , opt]] of Object.entries(SERIES)) {
  const p = series[id];
  usual[id] = { from: p[0][0].slice(0, 4) };
  for (const h of PERIODS) usual[id][h.id] = spread(every3rd(p).filter(d => addDays(d, -h.days) >= p[0][0]).map(d => moveOver(p, h.days, { ...opt, end: d })).filter(v => v !== null));
}
for (const [id, members] of Object.entries(GROUPS)) {
  const lists = members.map(m => groups[m]), bench = groups[BENCH];
  const from = [...lists, bench].map(l => l[0][0]).sort().at(-1);
  usual[id] = { from: from.slice(0, 4) };
  for (const h of PERIODS) usual[id][h.id] = spread(every3rd(bench).filter(d => addDays(d, -h.days) >= from).map(d => moveAgainst(lists, bench, h.days, d)).filter(v => v !== null));
}

// ── The playbook's bond trigger, tested: two core CPI prints in a row at 0.2% or less with
// the Fed hiking (funds rate up 40bp or more in six months). The release is taken as the 14th
// of the following month. How often was the 10-year yield lower three months later?
const t10 = series.ust10y, soft = v => Math.round(v * 10) / 10 <= 0.2;
const mom = cpi.slice(1).map((p, i) => [p[0], (p[1] / cpi[i][1] - 1) * 100]);
const release = d => `${addDays(`${d.slice(0, 7)}-28`, 5).slice(0, 7)}-14`;
const fires = mom.map((_, i) => i).filter(i => i >= 2 && mom[i][0] >= "1983" && soft(mom[i][1]) && soft(mom[i - 1][1]) && !soft(mom[i - 2][1]))
  .map(i => release(mom[i][0])).filter(d => { const j = indexAt(dff, d); return dff[j][1] - dff[indexAt(dff, addDays(d, -182))][1] >= 0.4; });
const after = fires.map(d => { const i = indexAt(t10, d); return i + 63 < t10.length ? (t10[i + 63][1] - t10[i][1]) * 100 : null; }).filter(v => v !== null);
const bondTrigger = { n: after.length, lower3m: after.filter(v => v < 0).length, since: 1983 };

const line = (id, u) => `  ${id}: { from: ${u.from}, ${PERIODS.map(h => `${h.id}: { usual: ${u[h.id].usual}, lo: ${u[h.id].lo}, hi: ${u[h.id].hi} }`).join(", ")} },`;
const text = `// GENERATED by scripts/usual-moves.mjs on ${today}. Don't edit by hand: run the script again.
// How big a usual move is over 1, 3 and 6 months, from each series' whole history:
//   usual  root-mean-square move · lo, hi  the bottom and top 5% · from  first year of data
// Yields and spreads in basis points (FRED), prices in percent (Yahoo daily closes). Share
// groups are measured against the equal-weighted S&P 500 (RSP). FRED carries only three
// years of the high-yield spread, so its "usual" is a short one.
export const USUAL = {
${Object.entries(usual).map(([id, u]) => line(id, u)).join("\n")}
};

// Baa corporate yield less the 10-year, in basis points: average since ${baa[0][0].slice(0, 4)} (FRED BAA10Y).
export const BAA_AVERAGE = { bp: ${Math.round(baa.reduce((a, p) => a + p[1], 0) / baa.length * 100)}, since: ${baa[0][0].slice(0, 4)} };

// After two soft core CPI prints in a row with the Fed hiking: how often the 10-year yield
// was lower three months later (FRED CPILFESL, DFF, DGS10).
export const BOND_TRIGGER_RECORD = ${JSON.stringify(bondTrigger).replace(/"(\w+)":/g, " $1: ").replace(/,/g, ",").replace("}", " }")};
`;
writeFileSync(OUT, text);
console.log(readFileSync(OUT, "utf8"));
