/* global process */
export const config = {
  maxDuration: 60, // extend Vercel timeout to 60 seconds
};

// This relay spends the server's Anthropic key, so it only does what the app
// itself needs (src/api.js callClaude):
//   - same-origin only: a browser on another site can't use it, and there is
//     no Access-Control-Allow-Origin header to invite one. (A script outside
//     a browser can still forge the Origin header; this stops drive-by use,
//     not a determined caller.)
//   - only the three models the app sends, and a ceiling on max_tokens
//     (the largest call is 6,000 + 4,000 thinking headroom).
//   - only the request fields the app uses, so no tools (web search bills
//     per search) or other paid features can be switched on through it.
const ALLOWED_MODELS = new Set(["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"]);
const MAX_TOKENS_CEILING = 16000;
const ALLOWED_FIELDS = ["model", "max_tokens", "system", "messages", "thinking", "output_config"];

function sameOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}

export default async function handler(req, res) {
  if (req.method !== "POST") { res.status(405).json({ error: { message: "POST only" } }); return; }
  if (!sameOrigin(req)) { res.status(403).json({ error: { message: "Forbidden" } }); return; }

  const body = req.body || {};
  if (!ALLOWED_MODELS.has(body.model)) {
    res.status(400).json({ error: { message: `Model not allowed: ${body.model}` } });
    return;
  }
  if (!Number.isInteger(body.max_tokens) || body.max_tokens < 1 || body.max_tokens > MAX_TOKENS_CEILING) {
    res.status(400).json({ error: { message: `max_tokens must be 1-${MAX_TOKENS_CEILING}` } });
    return;
  }
  const upstream = {};
  for (const k of ALLOWED_FIELDS) if (body[k] !== undefined) upstream[k] = body[k];

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(upstream),
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
}
