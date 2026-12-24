/* global process */
// Yahoo's v7 quote endpoint (valuations, names, earnings dates) needs a session cookie and
// key. Gloomberg's yahoo-proxy edge function (same Supabase project, verify_jwt off) holds
// them, so this app reuses it rather than keep a second copy of that logic.
//
// The relay keeps one session per Supabase region. When Yahoo refuses a region a key, every
// quote through that region answers 401 for up to 25 minutes while the others work
// (seen 24 Dec 2026: us-east-1, where Vercel's calls land, 401; five others fine).
// So a refusal is asked again through two other regions (Supabase's x-region header).

import { get } from "./macro.js";

const DEFAULT_URL = "https://nncwxgkdwekywydvgitx.supabase.co"; // Gloomberg project (not a secret)
const REGIONS = [null, "ap-southeast-1", "us-west-1"];           // null = the nearest one
const REFUSED = /^HTTP (401|403|429|5\d\d)$/;

export async function relayJson(url, { signal, timeoutMs = 12000 } = {}) {
  const to = `${process.env.SUPABASE_URL || DEFAULT_URL}/functions/v1/yahoo-proxy?url=${encodeURIComponent(url)}`;
  let err;
  for (const region of REGIONS) {
    try { return await (await get(to, { signal, timeoutMs, headers: { Accept: "application/json", ...(region ? { "x-region": region } : {}) } })).json(); }
    catch (e) { err = e; if (!REFUSED.test(e.message)) break; }
  }
  throw err;
}
