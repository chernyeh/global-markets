// Some publishers answer 403 to the generic aggregator User-Agent and only serve
// their RSS to what looks like a browser. Matched on hostname suffix so we keep
// identifying ourselves honestly everywhere else (and to SEC EDGAR, which
// requires the opposite).
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36";

// hostname suffix → any extra request headers that host needs alongside the
// browser User-Agent. CTEE (工商時報) serves /rss_web/... only with a same-site
// Referer and a Traditional Chinese Accept-Language.
const BROWSER_HEADER_HOSTS = {
  "ctee.com.tw": {
    "Referer": "https://www.ctee.com.tw/",
    "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
  },
  "ltn.com.tw": {
    "Referer": "https://news.ltn.com.tw/",
    "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
  },
  "udn.com": {
    "Referer": "https://money.udn.com/",
    "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
  },
};

function hostOf(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ""; }
}

function matchHost(url) {
  const host = hostOf(url);
  if (!host) return null;
  return Object.keys(BROWSER_HEADER_HOSTS).find(
    h => host === h || host.endsWith(`.${h}`)
  ) || null;
}

function needsBrowserHeaders(url) {
  return matchHost(url) !== null;
}

function extraHeadersFor(url) {
  const match = matchHost(url);
  return match ? BROWSER_HEADER_HOSTS[match] : {};
}

// ─── Cost controls (Vercel Hobby usage limits) ───────────────────────────────
// 1. CDN caching: a successful answer is cached at Vercel's edge for 15 minutes
//    (and served stale for 30 more while one background call refreshes it), so
//    repeat loads — another device, a reload, the Macro and news tabs asking for
//    the same feed — don't run the function at all. Failures are never cached.
// 2. Batching: GET /api/rss?urls=<u1>|<u2>|… (up to MAX_BATCH) fetches several
//    feeds in one invocation and answers JSON { feeds: { [url]: { xml } | { error } } }.
//    The news board's 320 feeds go out as ≈27 calls instead of 320.
// 3. Trimming: an RSS/Atom answer is cut to its first MAX_ITEMS items and loses
//    <content:encoded> (full article HTML no page here reads), which is most of
//    a big feed's size. Anything that isn't a feed (article pages fetched for
//    their text) passes through untouched.
export const config = { maxDuration: 40 };

const MAX_BATCH = 12;
const MAX_ITEMS = 60;
const CACHE_OK = "s-maxage=900, stale-while-revalidate=1800";

export function trimFeed(text) {
  const head = text.slice(0, 600);
  if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(head) && !/<\?xml/i.test(head)) return text;
  let out = text.replace(/<content:encoded>[\s\S]*?<\/content:encoded>/gi, "");
  for (const tag of ["item", "entry"]) {
    const re = new RegExp(`<${tag}[\\s>]`, "gi");
    let m, n = 0, cut = -1;
    while ((m = re.exec(out))) { if (++n > MAX_ITEMS) { cut = m.index; break; } }
    if (cut > 0) {
      const close = tag === "item" ? (/<\/channel>/i.test(out) ? "</channel></rss>" : "</rdf:RDF>") : "</feed>";
      out = out.slice(0, cut) + close;
    }
  }
  return out;
}

async function fetchOne(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // SEC EDGAR requires a declared User-Agent per their fair-access policy:
    // https://www.sec.gov/os/accessing-edgar-data
    // Format must identify the tool and provide contact info
    const isSEC = url.includes("sec.gov");
    const userAgent = isSEC
      ? "GlobalMarketsWire/1.0 (investment-research-aggregator; contact@globalmarketswire.com)"
      : needsBrowserHeaders(url)
        ? BROWSER_UA
        : "Mozilla/5.0 (compatible; NewsAggregator/1.0)";
    const response = await fetch(url, {
      headers: {
        "User-Agent": userAgent,
        "Accept": "application/atom+xml, application/xml, text/xml, */*",
        "Accept-Encoding": "gzip, deflate",
        ...extraHeadersFor(url),
      },
      signal: controller.signal,
    });
    const text = await response.text();
    return { ok: response.ok, status: response.status, text: trimFeed(text) };
  } finally {
    clearTimeout(timeout);
  }
}

const isHttp = u => /^https?:\/\//i.test(u || "");

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }

  // Batch mode.
  if (req.query.urls) {
    const urls = [...new Set(String(req.query.urls).split("|").map(u => u.trim()).filter(isHttp))].slice(0, MAX_BATCH);
    if (!urls.length) { res.status(400).json({ error: "No URLs" }); return; }
    const feeds = {};
    let next = 0, okCount = 0;
    const worker = async () => {
      while (next < urls.length) {
        const u = urls[next++];
        try {
          const r = await fetchOne(u, 10000); // 6 at a time, 2 rounds: ≤ ~20 s per batch
          if (r.ok && r.text.length >= 100) { feeds[u] = { xml: r.text }; okCount++; }
          else feeds[u] = { error: r.ok ? "empty response" : `HTTP ${r.status}` };
        } catch (e) { feeds[u] = { error: e.name === "AbortError" ? "timeout" : e.message }; }
      }
    };
    await Promise.all(Array.from({ length: Math.min(6, urls.length) }, worker));
    // Cache when most feeds answered; a mostly failed batch only briefly.
    res.setHeader("Cache-Control", okCount >= urls.length / 2 ? CACHE_OK : "s-maxage=60");
    res.status(200).json({ feeds });
    return;
  }

  const url = req.query.url;

  if (!url) {
    res.status(400).json({ error: "No URL", xml: null });
    return;
  }

  try {
    const r = await fetchOne(url);
    if (r.ok) res.setHeader("Cache-Control", CACHE_OK);
    res.status(200).send(r.text);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
