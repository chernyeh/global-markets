/* global process */
// Decisions due: what is waiting, putting it off, and saving both. Invented names only.
import test from "node:test";
import assert from "node:assert/strict";
import { buildRows } from "../src/watchRows.js";
import { bringBackEntry, cleanDesk, isPaused, isQuiet, mergeDesk, needsPush, putOffEntry } from "../src/decisionDesk.js";
import { costOfWaiting, delayDates, guardLine, openDecisions, priceOn, rewardToRisk, sinceDeferral, sortDecisions } from "../src/decisionsDue.js";

const TODAY = "2026-12-24", NOW = Date.parse(`${TODAY}T04:00:00Z`);
const ID = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const deferral = (n, date, price, over = {}) => ({ id: ID(n), date, type: "didnt_buy", price, currency: "USD", kind: "WATCH_NOTE", declined: null, reason: "WATCH until the order book turns", ...over });
const deferrals = l => ({ count: l.length, oldest: l[0].date, list: l });
const quote = (last, over = {}) => ({ last, currency: "USD", ...over });

const LIST = {
  watch: [{ ticker: "ZZZB", name: "Northwind Chips" }, { ticker: "ZZZC", name: "Quiet Foods" }, { ticker: "ZZZD", name: "Not Due Corp" }],
  hold: [{ ticker: "ZZZA", name: "Orchard Devices", currency: "USD", stop_loss: 80 }],
  theses: {
    ZZZA: { ticker: "ZZZA", price_currency: "USD", next_review_date: "2026-11-12", action_verb: "HOLD", conviction_score: 7 },
    ZZZB: { ticker: "ZZZB", price_currency: "USD", next_review_date: "2026-08-01", entry_price: 50, action_verb: "WATCH", conviction_score: 5, bear_price: 40, base_price: 90 },
    ZZZD: { ticker: "ZZZD", next_review_date: "2027-03-01" },
    ZZZE: { ticker: "ZZZE", company_name: "Offlist Harbour", next_review_date: "2026-12-24" },
  },
  deferrals: { ZZZB: deferrals([deferral(1, "2026-07-06", 40), deferral(2, "2026-10-07", 55)]), ZZZC: deferrals([deferral(3, "2026-12-01", 20)]) },
};
const QUOTES = { ZZZA: quote(100), ZZZB: quote(48), ZZZC: quote(21), ZZZD: quote(10) };
const see = (desk, over = {}) => {
  const list = over.list || LIST, quotes = over.quotes || QUOTES;
  const rows = buildRows(list, quotes, {}, {}, [], NOW);
  return sortDecisions(openDecisions({ decisions: [], alerts: [], screen: null, desk, today: TODAY, ...over, rows, list, quotes }), desk, TODAY);
};
const keys = l => l.map(x => x.key);

test("one line per name; a reached level is worth a look now, the rest can wait", () => {
  const s = see(null);
  assert.deepEqual(keys(s.now), ["n:ZZZB"]);                       // at 48, below its 50 entry price
  assert.equal(s.now[0].defers.length, 2);
  assert.deepEqual(keys(s.later), ["n:ZZZA", "n:ZZZC", "n:ZZZE"]); // held first, then longest waiting; one is on neither list
  assert.equal(s.later[2].offList, true);
  assert.equal(s.now[0].waited, 171);
});

test("a level you already declined, with a reason, is not raised again", () => {
  const list = { ...LIST, deferrals: { ...LIST.deferrals, ZZZB: deferrals([deferral(1, "2026-10-07", 50, { kind: "ENTRY_REACHED", declined: "FDA letter" })]) } };
  const s = see(null, { list });
  assert.ok(!keys(s.now).includes("n:ZZZB"));
  assert.equal(s.later.find(x => x.key === "n:ZZZB").waitingFor, "FDA letter");
});

test("putting one off takes it away until its date, and counts how often", () => {
  const desk = { items: { "n:ZZZB": { at: 1, until: "2026-12-31", n: 2, why: "year end" } }, pause: null };
  const s = see(desk);
  assert.equal(s.now.length, 0);
  assert.deepEqual([s.off[0].key, s.off[0].until, s.off[0].times], ["n:ZZZB", "2026-12-31", 2]);
  const back = see({ items: { "n:ZZZB": { at: 1, until: TODAY, n: 2 } }, pause: null });
  assert.deepEqual([keys(back.now), back.now[0].times], [["n:ZZZB"], 2]);
});

test("pausing sets the whole list aside, except a holding whose stop is crossed since", () => {
  const paused = { items: {}, pause: { at: 1, until: "2027-01-07" } };
  const quiet = see(paused);
  assert.deepEqual([quiet.now.length, quiet.later.length, quiet.off.length, quiet.paused], [0, 0, 4, "2027-01-07"]);
  const fell = { ...QUOTES, ZZZA: quote(75), ZZZC: quote(1) };
  assert.deepEqual(keys(see(paused, { quotes: fell }).now), ["n:ZZZA"]);
  // Already crossed when the list was paused: you knew, so it stays quiet.
  assert.equal(see({ items: {}, pause: { ...paused.pause, risk: { ZZZA: ["stop"] } } }, { quotes: fell }).now.length, 0);
  assert.equal(isPaused(paused, "2027-01-07"), false);
  assert.equal(isQuiet({ items: { "m:7": { at: 1, until: "2027-01-01" } } }, "m:7", TODAY), true);
  assert.equal(isQuiet(null, "m:7", TODAY), false);
});

test("a decision closes the line until something new comes up", () => {
  const done = { at: 1, done: "no_action", day: TODAY, review: "2026-08-01", defers: [ID(1), ID(2)] };
  const s = see({ items: { "n:ZZZB": done }, pause: null });
  assert.ok(![...s.now, ...s.later].some(x => x.key === "n:ZZZB"));
  assert.deepEqual(keys(s.decided), ["n:ZZZB"]);
  const open = (e, list) => see({ items: { "n:ZZZB": e }, pause: null }, { list }).now.length;
  assert.equal(open({ ...done, again: TODAY }), 1);                 // the day you asked to look again
  assert.equal(open({ ...done, defers: [ID(1)] }), 1);              // a deferral it didn't answer
  assert.equal(open(done, { ...LIST, theses: { ...LIST.theses, ZZZB: { ...LIST.theses.ZZZB, next_review_date: "2026-12-20" } } }), 1);
});

test("a name you asked to look at again, then put off, still comes back", () => {
  const done = { at: 1, done: "no_action", day: "2026-09-24", again: TODAY, review: "2026-08-01", defers: [ID(1), ID(2)] };
  const all = desk => { const s = see({ items: { "n:ZZZB": desk }, pause: null }); return [...s.now, ...s.later].find(x => x.key === "n:ZZZB"); };
  const off = putOffEntry(done, all(done), "2027-01-07", "", 2);
  assert.equal(all(off), undefined);
  assert.equal(all(bringBackEntry(off, TODAY, 3)).again, TODAY);
  const later = "2027-01-07", rows = buildRows(LIST, QUOTES, {}, {}, [], NOW), desk = { items: { "n:ZZZB": off }, pause: null };
  assert.ok(openDecisions({ rows, list: LIST, quotes: QUOTES, decisions: [], alerts: [], desk, today: later }).some(x => x.key === "n:ZZZB" && !x.review));
  assert.equal(putOffEntry({ at: 1, until: "2026-12-20", n: 2 }, { risk: [] }, "2027-01-07", "", 2).n, 3);
});

test("macro deferrals, unanswered ACT alerts and overdue Screen names join the list", () => {
  const alerts = [{ id: "a1", at: NOW, sev: "act", kind: "signal", title: "Signal met" }, { id: "a2", at: NOW, sev: "watch", kind: "signal" }, { id: "a3", at: NOW, sev: "act", kind: "signal", read: true }];
  const decisions = [{ id: "d1", decision: "deferred", due_date: "2026-12-20", note: "CPI" }, { id: "d2", decision: "deferred", due_date: "2027-01-20" }, { id: "d3", decision: "acted", alert_id: "a9" }];
  const screen = { candidates: [{ t: "ZZZS", name: "Screen Pick", due: "2026-12-10", overdue: true }, { t: "ZZZT", due: "2026-12-30", overdue: false }] };
  const over = { list: { theses: {}, deferrals: {} }, alerts, decisions, screen };
  const s = see(null, over);
  assert.deepEqual([keys(s.now), keys(s.later)], [["a:a1", "m:d1"], ["s:ZZZS"]]);
  // An alert put off for longer than the week alerts are kept comes back from its own copy, until answered.
  const gone = { items: { "a:old": { at: 1, until: "2026-12-20", n: 1, snap: { title: "Signal met", at: NOW - 3e9 } }, "a:a9": { at: 1, until: "2026-12-20", n: 1, snap: { title: "x" } } }, pause: null };
  assert.deepEqual(keys(see(gone, { ...over, alerts: [] }).now), ["a:old", "m:d1"]);
});

test("the figures: move since a deferral against the index, reward to risk, what waiting cost", () => {
  const spark = [["2026-10-05", 100], ["2026-10-12", 107], ["2026-12-21", 120]];
  assert.equal(priceOn(spark, "2026-10-07"), 102);
  assert.equal(priceOn(spark, "2026-10-01"), null);
  const m = sinceDeferral(deferral(1, "2026-10-07", 50), quote(55), { last: 122.4, spark });
  assert.deepEqual([m.chg.toFixed(1), m.idx.toFixed(1)], ["10.0", "20.0"]);
  assert.equal(sinceDeferral(deferral(1, "2026-10-07", 50, { currency: "JPY" }), quote(55)), null);
  assert.equal(sinceDeferral(deferral(1, "2026-10-07", 500), quote(55)), null);                                  // 9×: a split, not a move
  assert.equal(sinceDeferral(deferral(1, "2026-10-07", 500, { currency: "GBp" }), quote(5.5, { currency: "GBP" })).chg.toFixed(0), "10");
  const t = { price_currency: "USD", bear_price: 40, base_price: 90 };
  assert.deepEqual([rewardToRisk(t, quote(50)).ratio, rewardToRisk(t, quote(50)).pass], [4, true]);
  assert.equal(rewardToRisk({ ...t, quality_tier: "C" }, quote(52)).pass, false);
  assert.equal(rewardToRisk(t, quote(39)).belowBear, true);
  assert.equal(rewardToRisk(t, quote(50, { currency: "JPY" })), null);
  const moved = (chg, idx) => ({ moved: { chg, idx }, movedType: "didnt_buy" });
  assert.deepEqual(costOfWaiting([moved(10, 5), moved(-4, 5), moved(6, 5)]), { verdict: "Waiting has cost you", n: 3, up: 2, med: 6, idxN: 3, rel: 1 });
  assert.equal(costOfWaiting([moved(10, 5)]), null);
  assert.match(costOfWaiting([moved(10, 25), moved(4, 25), moved(6, 25)]).verdict, /index did better/);
  assert.match(costOfWaiting([moved(-10, null), moved(-4, null), moved(6, null)]).verdict, /saved/);
  assert.match(guardLine(see(null).now[0]), /fortification/);
});

test("dates offered: after results only when they are near", () => {
  assert.deepEqual(delayDates({ nextResults: "2027-01-28" }, TODAY).map(d => d.until), ["2026-12-31", "2027-01-23", "2027-01-29"]);
  assert.equal(delayDates({ nextResults: "2027-08-28" }, TODAY).length, 2);
});

test("two copies merge entry by entry, the later one winning", () => {
  const a = { items: { "n:A": { at: 5, until: "2027-01-01" }, "n:B": { at: 1, until: "2027-01-01" } }, pause: { at: 9, until: null } };
  const b = { items: { "n:B": { at: 2, done: "acted" }, "n:C": { at: 1, until: "2027-01-01" } }, pause: { at: 3, until: "2027-01-01" } };
  const m = mergeDesk(a, b);
  assert.deepEqual([m.items["n:A"].at, m.items["n:B"].done, m.items["n:C"].at, m.pause.until], [5, "acted", 1, null]);
  const logged = { items: { "n:B": { at: 2, done: "acted", log: "x" } } };
  assert.equal(mergeDesk(b, logged).items["n:B"].log, "x");
  assert.equal(mergeDesk(logged, b).items["n:B"].log, "x");
  assert.equal(needsPush(a, b), true);
  assert.equal(needsPush(logged, logged), false);
  assert.equal(needsPush(b, b), true);                               // decided but not logged yet
});

test("only known fields are stored, and old entries go", () => {
  const d = cleanDesk({ items: { "n:ZZZB": { at: NOW, until: "2027-01-01", n: 1, evil: "x", risk: ["stop"] }, "x:bad": { at: NOW, until: "2027-01-01" }, "n:Z Z": { at: NOW, until: "2027-01-01" },
    "n:ZZZC": { at: NOW, until: "soon" }, "n:ZZZD": { at: NOW - 40 * 864e5, gone: true }, "n:ZZZE": { at: NOW, done: "acted", defers: [ID(1), "1);drop"] } }, pause: { at: NOW, until: "2027-01-01" } }, NOW);
  assert.deepEqual(d.items, { "n:ZZZB": { at: NOW, until: "2027-01-01", n: 1, risk: ["stop"] }, "n:ZZZE": { at: NOW, done: "acted", defers: [ID(1)] } });
});

test("server: a decision closes the deferrals and is logged once; undo takes both back", async t => {
  Object.assign(process.env, { SUPABASE_URL: "https://db.example.com", SUPABASE_SECRET_KEY: "k", GLOOMBERG_USER_ID: "user-1" });
  const db = { kv: null, log: [], defers: [{ id: ID(1), reason: "WATCH", resolved: false }, { id: ID(2), reason: null, resolved: false }, { id: ID(3), reason: "other", resolved: false }] };
  const json = v => new Response(JSON.stringify(v), { status: 200, headers: { "content-type": "application/json" } });
  t.mock.method(globalThis, "fetch", async (url, o = {}) => {
    const u = new URL(url), table = u.pathname.split("/").pop(), q = u.searchParams, method = o.method || "GET", body = o.body ? JSON.parse(o.body) : null;
    if (table === "gm_kv") { if (method === "POST") { db.kv = body[0].value; return json([]); } return json(db.kv ? [{ value: db.kv }] : []); }
    if (table === "gm_decisions") {
      if (method === "POST") { const r = { ...body[0], id: ID(900 + db.log.length) }; db.log.push(r); return json([r]); }
      if (method === "DELETE") { db.log = db.log.filter(r => `eq.${r.id}` !== q.get("id")); return json([]); }
      return json(db.log.filter(r => `eq.${r.alert_id}` === q.get("alert_id")));
    }
    if (table === "deferred_decisions") {
      assert.equal(q.get("user_id"), "eq.user-1");
      if (method === "PATCH") { Object.assign(db.defers.find(d => `eq.${d.id}` === q.get("id")), body); return json([]); }
      return json(db.defers.filter(d => q.get("id").includes(d.id) && q.get("resolved") === `eq.${d.resolved}`));
    }
    throw new Error(`unexpected ${method} ${table}`);
  });
  const { syncDesk } = await import("../api/_desk.js");
  const at = Date.now(), entry = { at, done: "no_action", day: TODAY, note: "thesis broken", defers: [ID(1), ID(2)] };
  const first = await syncDesk({ items: { "n:ZZZB": entry }, pause: null });
  assert.deepEqual(first.errors, []);
  assert.ok(first.desk.items["n:ZZZB"].log);
  assert.deepEqual(db.defers.map(d => [d.resolved, d.reason]), [[true, `WATCH | Resolved ${TODAY}: thesis broken`], [true, `Resolved ${TODAY}: thesis broken`], [false, "other"]]);
  // The same request again (its answer was lost): nothing is done twice.
  await syncDesk({ items: { "n:ZZZB": entry }, pause: null });
  db.kv = null;
  await syncDesk({ items: { "n:ZZZB": entry }, pause: null });
  assert.equal(db.log.length, 1);
  assert.equal(db.defers[0].reason, `WATCH | Resolved ${TODAY}: thesis broken`);
  const undone = await syncDesk({ items: { "n:ZZZB": { at: at + 1, gone: true, undo: { at, day: TODAY, note: "thesis broken", defers: [ID(1), ID(2)] } } }, pause: null });
  assert.deepEqual(undone.desk.items["n:ZZZB"], { at: at + 1, gone: true });
  assert.equal(db.log.length, 0);
  assert.deepEqual(db.defers.map(d => [d.resolved, d.reason]), [[false, "WATCH"], [false, null], [false, "other"]]);
});

test("a results date that has passed gives way to the next one", () => {
  const f = earn => ({ ZZZA: { earn, earnEst: true } }), list = d => ({ hold: [{ ticker: "ZZZA", name: "Orchard Devices" }], theses: { ZZZA: { next_results_date: d } } });
  const next = (d, earn) => buildRows(list(d), {}, f(earn), {}, [], NOW)[0].nextResults;
  assert.deepEqual(next("2026-11-01", "2027-02-02"), { date: "2027-02-02", src: "Yahoo", est: true });
  assert.equal(next("2027-01-20", "2027-02-02").src, "thesis");
  assert.equal(next("2026-11-01", null).date, "2026-11-01");
});
