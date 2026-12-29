// ─── Model tiers ───────────────────────────────────────────────────────────────
// Two task shapes cover every prompt in this app: short classification/extraction
// (tagging, grouping, one-line summaries, a single index pick) and long-form
// synthesis that needs real editorial judgment (the actual briefs a user reads).
// Haiku holds quality on the former at a fraction of the cost; the synthesis
// calls stay on Sonnet, which is also the stronger model of the two tiers.
// Call sites pass one of these explicitly via callClaude's `model` option —
// see each call site for why it's tagged the way it is.
export const MODEL_CLASSIFY = "claude-haiku-5-5";

// Haiku 5.5 is the first Haiku that thinks, at effort "medium" by default.
// These short tagging/extraction jobs ran on Haiku 4.5 with no thinking at
// all, so "low" keeps them close to that. Thinking also counts against
// max_tokens, so the caps the call sites pass (600-3000, sized for Haiku 4.5)
// get headroom; only tokens actually written are billed.
const CLASSIFY_REQUEST = max => ({ max_tokens: max + 4000, output_config: { effort: "low" } });

// MODEL_SYNTHESIZE is a tier, not a model ID: callClaude resolves it to the
// model picked in the header, so one switch moves every brief at once.
export const MODEL_SYNTHESIZE = "synthesize";

// Per-model request settings. Neither model accepts thinking: {type:"disabled"}
// (400). Sonnet 5.5's lowest setting is "between_tools", which with no tools
// means no thinking at all. Opus 5.5 always thinks; effort "low" keeps that
// short, and since thinking shares max_tokens with the answer it gets headroom.
export const SYNTH_MODELS = {
  "claude-sonnet-5-5": { label: "Sonnet 5.5", request: max => ({ max_tokens: max, thinking: { type: "between_tools" } }) },
  "claude-opus-5-5":   { label: "Opus 5.5",   request: max => ({ max_tokens: max + 4000, output_config: { effort: "low" } }) },
};
export const DEFAULT_SYNTH_MODEL = "claude-sonnet-5-5";
let synthModel = DEFAULT_SYNTH_MODEL;
export function setSynthModel(id) {
  if (SYNTH_MODELS[id]) synthModel = id;
}
export const getSynthModel = () => synthModel;

// ─── Shared async utilities ───────────────────────────────────────────────────
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// Exponential backoff with jitter; honours a Retry-After header when present.
export function backoff(attempt, res) {
  const base = 600 * Math.pow(2, attempt);
  const jitter = Math.random() * 300;
  const ra = res && Number(res.headers?.get?.("retry-after"));
  return (ra ? ra * 1000 : 0) + base + jitter;
}

// Every call to the app's own server (/api/*). The host turns an address away when it asks for a
// lot at once: HTTP 403 with an x-vercel-mitigated header, and in retry-after for how long (30
// seconds when seen in December 2026). One refusal holds every later call until then; those
// refused ask again, spread over a few seconds. The time limit is for each try, not the wait.
const ASK_TRIES = 3, SPREAD_MS = 5000;
let heldUntil = 0;
export async function ask(url, { timeoutMs, ...opts } = {}) {
  for (let t = 1; ; t++) {
    const left = heldUntil - Date.now();
    if (left > 0) await sleep(left + Math.random() * SPREAD_MS);
    const ctl = new AbortController();
    if (timeoutMs) setTimeout(() => ctl.abort(), timeoutMs);        // no effect once the answer is in
    const r = await fetch(url, { ...opts, signal: ctl.signal });
    if (r.status !== 403 || !r.headers.get("x-vercel-mitigated") || t === ASK_TRIES) return r;
    heldUntil = Math.max(heldUntil, Date.now() + Math.min(Number(r.headers.get("retry-after")) || 30, 60) * 1000);
  }
}

// Bounded-concurrency map that preserves input order in the result array.
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// callClaude always returns a string on success. By default it swallows errors
// and returns "" (legacy callers JSON.parse the result and have their own
// fallbacks). Pass { throwOnError:true } to surface failures to the UI.
//
// Pass { system } (a string) to send stable, repeated instructions — briefing
// format/rules text that's identical across many calls in a session — as a
// cached system block instead of folding it into the per-call user prompt.
// Anthropic caches on an exact prefix match, so this only pays off when the
// same system text recurs (e.g. the same market-group brief instructions
// across many groups); a one-off system string just costs the normal price
// with no benefit, never a penalty.
export async function callClaude(prompt, maxTokens=2000, opts={}) {
  const { timeoutMs=45000, retries=2, throwOnError=false, model=MODEL_SYNTHESIZE, system } = opts;
  const synth = model === MODEL_SYNTHESIZE ? SYNTH_MODELS[synthModel] : null;
  const reqModel = synth ? synthModel : model;
  const params = synth ? synth.request(maxTokens)
    : model === MODEL_CLASSIFY ? CLASSIFY_REQUEST(maxTokens)
    : { max_tokens: maxTokens };
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await ask("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        timeoutMs,
        body: JSON.stringify({
          model: reqModel,
          ...params,
          ...(system ? { system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }] } : {}),
          messages: [{ role: "user", content: prompt }]
        })
      });

      // Retryable upstream errors: rate limit, overload, 5xx (incl. Vercel 504).
      if (res.status === 429 || res.status === 529 || res.status >= 500) {
        lastErr = new Error(`api_${res.status}`);
        if (attempt < retries) { await sleep(backoff(attempt, res)); continue; }
        if (throwOnError) throw lastErr;
        return "";
      }

      const data = await res.json();
      if (data?.type === "error" || data?.error) {
        // Permanent failure (bad model ID, malformed request, auth) — the
        // request won't change on replay, so don't burn the retry budget.
        lastErr = new Error(data?.error?.message || `api_${res.status||"error"}`);
        if (throwOnError) throw lastErr;
        return "";
      }

      if (data.stop_reason === "refusal") {
        lastErr = new Error(`${SYNTH_MODELS[reqModel]?.label || reqModel} declined this request — try the other model`);
        if (throwOnError) throw lastErr;
        return "";
      }

      // The answer isn't always content[0] — a thinking block can come first.
      const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("");
      if (!text) {
        if (throwOnError) throw new Error("empty_response");
        return "";
      }
      return text;
    } catch (e) {
      lastErr = e;
      // Timeouts (AbortError) have already consumed the budget — don't retry.
      if (attempt < retries && e.name !== "AbortError") { await sleep(backoff(attempt)); continue; }
      if (throwOnError) throw lastErr;
      return "";
    }
  }
  if (throwOnError) throw lastErr;
  return "";
}
