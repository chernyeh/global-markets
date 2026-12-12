/* global process */
// Runs the scheduled alert check (api/alerts.js) on the GitHub Actions runner
// instead of as a Vercel function, so the heaviest job in the app — fetching
// every macro source, evaluating the signals, the watchlist check — no longer
// counts against Vercel's usage limits. Same code, same Supabase state, same
// Telegram pushes; only where it runs changes.
//
// Needs the same environment variables as the Vercel function (set as GitHub
// repository secrets; see .github/workflows/macro-alerts.yml):
//   SUPABASE_URL, SUPABASE_SECRET_KEY (required)
//   TELEGRAM_BOT_TOKEN, FRED_API_KEY, BLS_API_KEY, GLOOMBERG_USER_ID, APP_URL, GIE_API_KEY (as in Vercel)
import handler from "../api/alerts.js";

if (!process.env.CRON_SECRET) process.env.CRON_SECRET = `local-${Date.now()}-${Math.random()}`;
const req = { method: "GET", query: {}, headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } };
let code = 200;
const res = {
  setHeader() {},
  status(c) { code = c; return this; },
  json(body) { console.log(`HTTP ${code}`); console.log(JSON.stringify(body).slice(0, 3000)); return this; },
  send(body) { console.log(`HTTP ${code}`); console.log(String(body).slice(0, 3000)); return this; },
  end() { return this; },
};
await handler(req, res);
process.exit(code === 200 ? 0 : 1);
