// Batched RSS fetching through /api/rss?urls=… (see api/rss.js). Many feeds go
// out in a few function calls instead of one call each, and the batches are cut
// from a sorted list so the same feeds land in the same batch on every load —
// which lets Vercel's CDN answer a repeat load without running the function.

import { ask } from "./api.js";

const MAX_BATCH = 12; // kept in step with MAX_BATCH in api/rss.js

// urls → Map(url → feed text, or null when that feed failed).
export async function fetchFeedTexts(urls, { batch = MAX_BATCH } = {}) {
  const list = [...new Set(urls.filter(Boolean))].sort();
  const out = new Map();
  const chunks = [];
  for (let i = 0; i < list.length; i += batch) chunks.push(list.slice(i, i + batch));
  await Promise.all(chunks.map(async chunk => {
    try {
      const r = await ask(`/api/rss?urls=${encodeURIComponent(chunk.join("|"))}`);
      const body = r.ok ? await r.json() : null;
      chunk.forEach(u => out.set(u, body?.feeds?.[u]?.xml || null));
    } catch {
      chunk.forEach(u => out.set(u, null));
    }
  }));
  return out;
}

// One URL's text, with every call made within the same moment (e.g. the
// speaker tracker's 14 feeds, a dozen headline queries) coalesced into batched
// requests. Rejects when that URL failed, like a plain fetch would.
let queue = [], timer = null;
function flush() {
  const q = queue; queue = []; timer = null;
  const byUrl = new Map();
  q.forEach(j => (byUrl.get(j.url) || byUrl.set(j.url, []).get(j.url)).push(j));
  fetchFeedTexts([...byUrl.keys()]).then(texts => {
    byUrl.forEach((jobs, url) => {
      const t = texts.get(url);
      jobs.forEach(j => (t ? j.resolve(t) : j.reject(new Error("feed failed or empty"))));
    });
  });
}
export function batchedText(url) {
  return new Promise((resolve, reject) => {
    queue.push({ url, resolve, reject });
    if (!timer) timer = setTimeout(flush, 40);
  });
}
