// Calls to the app's own server when the host turns an address away, and pages whose code is gone.
import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers";
import { ask } from "../src/api.js";
import { mayReopen, reopened } from "../src/reopen.js";

const turn = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r)); };
const refusal = () => new Response("<html>", { status: 403, headers: { "x-vercel-mitigated": "challenge", "retry-after": "30" } });
let start = Date.now();
// A server that answers each call with `answer(call number)`, and a clock moved by hand.
function server(t, answer) {
  const asked = [];
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: start += 3600000 });
  t.mock.method(Math, "random", () => 0);
  t.mock.method(globalThis, "fetch", async (url, opts) => { asked.push([url, opts?.method || "GET"]); return answer(asked.length); });
  return asked;
}

test("a refusal holds back every call for as long as the host asks, then the refused one asks again", async t => {
  const asked = server(t, n => (n === 1 ? refusal() : new Response("ok")));
  const a = ask("/api/a", { method: "POST" }); await turn();
  const b = ask("/api/b"); await turn();
  assert.deepEqual(asked, [["/api/a", "POST"]]);
  t.mock.timers.tick(29000); await turn(); assert.equal(asked.length, 1);
  t.mock.timers.tick(1500); await turn();
  assert.deepEqual([(await a).status, (await b).status], [200, 200]);
  assert.deepEqual(asked.slice(1).sort(), [["/api/a", "POST"], ["/api/b", "GET"]]);
});

test("it gives up after three tries, and an ordinary 403 is an answer, not a refusal", async t => {
  const asked = server(t, refusal), a = ask("/api/a");
  for (let i = 0; i < 4; i++) { await turn(); t.mock.timers.tick(31000); }
  assert.equal((await a).status, 403); assert.equal(asked.length, 3);
  const own = server.bind(null, t); t.mock.timers.reset(); const once = own(() => new Response("{}", { status: 403 }));
  assert.equal((await ask("/api/chat", { method: "POST" })).status, 403); assert.equal(once.length, 1);
});

test("a time limit runs for each try, not over the wait", async t => {
  let limits = 0;
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: start += 3600000 });
  t.mock.method(Math, "random", () => 0);
  t.mock.method(globalThis, "fetch", (url, { signal }) => (limits++ ? new Promise((_, no) => signal.addEventListener("abort", () => no(signal.reason))) : Promise.resolve(refusal())));
  const a = ask("/api/a", { timeoutMs: 10000 }).catch(e => e.name);
  await turn(); t.mock.timers.tick(30500); await turn(); assert.equal(limits, 2);
  t.mock.timers.tick(9000); await turn(); assert.equal(await Promise.race([a, "waiting"]), "waiting");
  t.mock.timers.tick(1500); assert.equal(await a, "AbortError");
});

test("a page whose code is gone reloads the app once and comes back to it, never in a loop", t => {
  const held = new Map();
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: k => held.get(k) ?? null, setItem: (k, v) => held.set(k, v) } });
  t.after(() => { delete globalThis.sessionStorage; });
  assert.equal(reopened(1e6), null);
  assert.equal(mayReopen("macro", 1e6), true);
  assert.equal(reopened(1e6 + 5000), "macro");
  assert.equal(mayReopen("macro", 1e6 + 5000), false);                     // it failed again at once: the reader is told
  assert.equal(reopened(1e6 + 90000), null);
  assert.equal(mayReopen("refi", 1e6 + 90000), true);
  sessionStorage.setItem = () => { throw new Error("blocked"); };
  assert.equal(mayReopen("macro", 9e6), false);                            // it couldn't tell a second time from a first
});
