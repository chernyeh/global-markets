// Decisions put off and made on the Decisions due page, kept in gm_kv "decision_desk" so
// every browser sees them. Called by api/watch.js (?kind=desk) with the app key checked.
//
// The browser sends its whole copy; the later entry wins (src/decisionDesk.js). A decision on
// a name that has not been carried out yet is carried out here, once:
//   · its open deferrals in Gloomberg are closed, with the note added to their reason,
//     exactly as Gloomberg's own Resolve does
//   · a row goes into the decision log (gm_decisions)
// and an undo takes both back. Theses are never changed.

import { sb, kvGet, kvSet, insertDecision } from "./_supabase.js";
import { gbUserId } from "./_watchlist.js";
import { cleanDesk, mergeDesk, unsettled } from "../src/decisionDesk.js";

const enc = encodeURIComponent;
const suffix = (day, note) => (note ? `Resolved ${day}: ${note}` : null);

async function setDeferrals(ids, resolved, day, note) {
  if (!ids?.length) return;
  const mine = `user_id=eq.${enc(await gbUserId())}`;
  const rows = await sb(`deferred_decisions?${mine}&id=in.(${ids.map(enc).join(",")})&resolved=eq.${!resolved}&select=id,reason`);
  const add = suffix(day, note);
  for (const r of rows || []) {
    const reason = !add ? undefined : resolved ? [r.reason, add].filter(Boolean).join(" | ")
      : r.reason === add ? null : r.reason?.endsWith(` | ${add}`) ? r.reason.slice(0, -(add.length + 3)) : undefined;
    await sb(`deferred_decisions?${mine}&id=eq.${enc(r.id)}`, { method: "PATCH", prefer: "return=minimal",
      body: { resolved, resolved_at: resolved ? new Date().toISOString() : null, ...(reason === undefined ? {} : { reason }) } });
  }
}

async function carryOut(key, e) {
  const ref = at => `${key}@${at}`;
  const logged = async at => (await sb(`gm_decisions?alert_id=eq.${enc(ref(at))}&select=id`))?.[0]?.id || null;
  const today = new Date(e.at).toISOString().slice(0, 10);
  if (e.done) {
    await setDeferrals(e.defers, true, e.day || today, e.note);
    // Looked up first, so a request repeated after a lost answer doesn't log it twice.
    const id = await logged(e.at) || (await insertDecision({ signal_id: null, alert_id: ref(e.at), status_at: null, value_at: e.facts || null, decision: e.done, note: e.note || null, due_date: null }))?.id;
    if (!id) throw new Error("the decision log did not take the entry");
    return { ...e, log: String(id) };
  }
  const u = e.undo;
  await setDeferrals(u.defers, false, u.day, u.note);
  const id = u.at ? await logged(u.at) : null;
  if (id) await sb(`gm_decisions?id=eq.${enc(id)}`, { method: "DELETE", prefer: "return=minimal" });
  return { at: e.at, gone: true };
}

export async function syncDesk(incoming) {
  const stored = (await kvGet("decision_desk"))?.value || null;
  let desk = mergeDesk(cleanDesk(incoming), stored);
  const errors = [];
  for (const [k, e] of unsettled(desk)) {
    try { desk = { ...desk, items: { ...desk.items, [k]: await carryOut(k, e) } }; }
    catch (err) { errors.push(`${k.slice(2)}: ${err.message}`); }   // stays unsettled: tried again at the next sync
  }
  desk = cleanDesk(desk);
  await kvSet("decision_desk", desk);
  return { desk, errors };
}
