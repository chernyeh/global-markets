/* global process */
// The shell: tabs, saving in the browser, the scheduler's sign-in, minimum text size.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { TABS, COVER, isView, tabOf, viewFor } from "../src/pages.js";

test("five tabs; every view has one home, and a tab reopens where you left it", () => {
  assert.equal(TABS.length, 5);
  const ids = TABS.flatMap(t => t.views.map(v => v.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(isView(COVER));
  const news = TABS.find(t => t.id === "news");
  assert.equal(tabOf("opinions"), news);
  assert.equal(viewFor(news, { news: "opinions" }), "opinions");
  assert.equal(viewFor(news, { news: "gone" }), news.views[0].id);
  assert.equal(viewFor(news, null), news.views[0].id);
});

test("saving: a save that doesn't fit is reported, and cleared once it works again", async t => {
  const kept = new Map();
  let room = true;
  globalThis.localStorage = { getItem: k => kept.get(k) ?? null, removeItem: k => kept.delete(k),
    setItem: (k, v) => { if (!room) throw Object.assign(new Error("full"), { name: "QuotaExceededError" }); kept.set(k, v); } };
  t.mock.method(console, "warn", () => {});
  const { sGet, sSet, SK, onStorageProblem, clearDownloads } = await import("../src/storage.js");
  const seen = [];
  onStorageProblem(p => seen.push(p?.message ?? null));
  await sSet(SK.macroManual, { s1: "met" });
  assert.deepEqual(await sGet(SK.macroManual), { s1: "met" });
  room = false;
  await sSet(SK.macroManual, { s1: "not" });
  assert.match(seen.at(-1), /full/);
  room = true;
  await sSet(SK.macroManual, { s1: "not" });
  assert.equal(seen.at(-1), null);
  // "Clear cache" empties downloads, never what you typed.
  await sSet(SK.articles, [1]);
  await clearDownloads();
  assert.equal(await sGet(SK.articles), null);
  assert.deepEqual(await sGet(SK.macroManual), { s1: "not" });
});

test("scheduled check: only the scheduler's own secrets are accepted", async t => {
  const token = "ab".repeat(32), hash = createHash("sha256").update(token).digest("hex");
  process.env.CRON_SECRET = "vercel-side"; process.env.SUPABASE_URL = "https://db.example.com"; process.env.SUPABASE_SECRET_KEY = "k";
  let stored = [{ value: { sha256: hash }, updated_at: "2026-12-24T00:00:00Z" }], asked = 0;
  t.mock.method(globalThis, "fetch", async () => { asked++; return new Response(JSON.stringify(stored), { status: 200, headers: { "content-type": "application/json" } }); });
  const { authorised } = await import("../api/alerts.js");
  const as = v => authorised({ headers: v === undefined ? {} : { authorization: v } });
  assert.equal(await as("Bearer vercel-side"), true);
  assert.equal(asked, 0);
  assert.equal(await as(`Bearer ${token}`), true);
  assert.equal(await as(`Bearer ${"cd".repeat(32)}`), false);
  assert.equal(await as(`Bearer ${hash}`), false);           // the stored hash is not a way in
  const before = asked;
  for (const v of [undefined, "", "Bearer ", "Bearer undefined", "Bearer guess"]) assert.equal(await as(v), false);
  assert.equal(asked, before);                               // a wrong shape never reaches the database
  stored = [];
  assert.equal(await as(`Bearer ${token}`), false);
});

test("no text is set below 10px", () => {
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(jsx?|css)$/.test(e.name) ? [`${d}/${e.name}`] : []));
  const small = [];
  for (const f of walk("src")) readFileSync(f, "utf8").split("\n").forEach((l, i) => {
    for (const m of l.matchAll(/font-?size\s*:\s*(?:fs\()?["']?(\d+(?:\.\d+)?)/gi)) if (+m[1] >= 2 && +m[1] < 10) small.push(`${f}:${i + 1} ${m[0]}`);
  });
  assert.deepEqual(small, []);
});
