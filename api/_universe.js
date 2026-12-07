// Change radar — the screen's universe: index constituents for Japan, the US
// and Australia, read from their publishers at run time (so index changes
// show up without a code change). Server-side; files starting with "_" are
// not deployed as endpoints.
//
//   JP  TOPIX 500 (Core30 + Large70 + Mid400) from JPX's monthly TOPIX weight
//       file (Shift_JIS CSV: 日付, 銘柄名, コード, 業種, ウエイト, ニューインデックス区分)
//       PRIMARY. Gives the Japanese company name — the local-language news
//       search uses it — and the TSE 33-sector code.
//   US  S&P 500 from Wikipedia's "List of S&P 500 companies" (wikitext of the
//       table id="constituents": symbol, security, GICS sector and
//       sub-industry, CIK) — SECONDARY-reliable. iShares' IVV holdings file
//       answered with a web page instead of a CSV when checked (7 Dec 2026).
//   AU  S&P/ASX 200 from iShares' IOZ holdings CSV (BlackRock Australia; the
//       fund tracks the index) — PRIMARY for the fund's holdings; fallback:
//       Wikipedia's S&P/ASX 200 table (dated by its editors; SECONDARY).
// Each parser returns [] rather than guessing when a layout changes, and the
// endpoint reports the error; the browser keeps its last good copy.

const UA = "GlobalMarketsWire/1.0 (+https://github.com/chernyeh/global-markets; change radar)";

export const UNIVERSE_SOURCES = {
  JP: { label: "TOPIX 500", url: "https://www.jpx.co.jp/automation/markets/indices/topix/files/topixweight_j.csv", src: "JPX TOPIX weight file", tier: "PRIMARY" },
  US: { label: "S&P 500", url: "https://en.wikipedia.org/w/index.php?title=List_of_S%26P_500_companies&action=raw", src: "Wikipedia, List of S&P 500 companies", tier: "SECONDARY-reliable" },
  AU: { label: "S&P/ASX 200", url: "https://www.blackrock.com/au/individual/products/251852/ishares-core-s-p-asx-200-etf/1478358644060.ajax?fileType=csv&fileName=IOZ_holdings&dataType=fund",
    src: "iShares Core S&P/ASX 200 ETF (IOZ) holdings", tier: "PRIMARY",
    fallback: { url: "https://en.wikipedia.org/w/index.php?title=S%26P/ASX_200&action=raw", src: "Wikipedia, S&P/ASX 200 (editors' as-of date)", tier: "SECONDARY-unverified" } },
};

// TSE 33 sectors: JPX's own English names.
export const TSE33 = {
  "水産・農林業": "Fishery, Agriculture & Forestry", "鉱業": "Mining", "建設業": "Construction", "食料品": "Foods", "繊維製品": "Textiles & Apparels",
  "パルプ・紙": "Pulp & Paper", "化学": "Chemicals", "医薬品": "Pharmaceutical", "石油・石炭製品": "Oil & Coal Products", "ゴム製品": "Rubber Products",
  "ガラス・土石製品": "Glass & Ceramics Products", "鉄鋼": "Iron & Steel", "非鉄金属": "Nonferrous Metals", "金属製品": "Metal Products", "機械": "Machinery",
  "電気機器": "Electric Appliances", "輸送用機器": "Transportation Equipment", "精密機器": "Precision Instruments", "その他製品": "Other Products",
  "電気・ガス業": "Electric Power & Gas", "陸運業": "Land Transportation", "海運業": "Marine Transportation", "空運業": "Air Transportation",
  "倉庫・運輸関連業": "Warehousing & Harbor Transportation", "情報・通信業": "Information & Communication", "卸売業": "Wholesale Trade", "小売業": "Retail Trade",
  "銀行業": "Banks", "証券、商品先物取引業": "Securities & Commodity Futures", "保険業": "Insurance", "その他金融業": "Other Financing Business",
  "不動産業": "Real Estate", "サービス業": "Services",
};
const JP_SIZES = { "TOPIX Core30": "Core30", "TOPIX Large70": "Large70", "TOPIX Mid400": "Mid400" };

// One CSV line → fields (quoted fields may hold commas; "" is an escaped quote).
export function csvLine(line) {
  const out = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur);
  return out.map(s => s.trim());
}

const iso8 = s => (/^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : null);

// JPX TOPIX weight file (already decoded to text).
export function parseTopix(text) {
  const lines = String(text).replace(/\r/g, "").split("\n");
  const head = csvLine(lines[0] || "");
  const col = k => head.findIndex(h => h.includes(k));
  const iD = col("日付"), iN = col("銘柄名"), iC = col("コード"), iS = col("業種"), iW = col("ウエイト"), iX = col("ニューインデックス区分");
  if ([iN, iC, iS, iX].some(i => i < 0)) return { names: [], asOf: null };
  const names = [];
  let asOf = null;
  for (const l of lines.slice(1)) {
    const f = csvLine(l);
    const size = JP_SIZES[f[iX]];
    const code = f[iC];
    if (!size || !/^[0-9][0-9A-Z]{3}$/.test(code || "")) continue;
    asOf = asOf || iso8(f[iD]);
    // NFKC: JPX writes Latin letters full-width (Ｕｍｉｏｓ → Umios), which headlines don't.
    names.push({ t: `${code}.T`, n: null, nl: String(f[iN] || "").normalize("NFKC"), sec: TSE33[f[iS]] || f[iS], secLocal: f[iS], size,
      w: parseFloat(String(f[iW] || "").replace("%", "")) || null });
  }
  return { names, asOf };
}

// Wikitext helpers: [[Target|Shown]] → Shown, [[Target]] → Target; refs and templates dropped.
const unwiki = s => String(s || "")
  .replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "")
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
  .replace(/\{\{[^}]*\}\}/g, "").replace(/'''?/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").trim();

// Rows of the first wikitable after `marker` (an id or heading), as arrays of cell wikitext.
export function wikiTableRows(text, marker) {
  const at = String(text).indexOf(marker);
  if (at < 0) return [];
  const start = text.lastIndexOf("{|", at) >= 0 && text.lastIndexOf("{|", at) > text.lastIndexOf("|}", at) ? text.lastIndexOf("{|", at) : text.indexOf("{|", at);
  if (start < 0) return [];
  const end = text.indexOf("\n|}", start);
  const body = text.slice(start, end < 0 ? undefined : end);
  return body.split(/\n\|-[^\n]*/).slice(1).map(chunk => {
    const cells = [];
    for (const line of chunk.split("\n")) {
      if (!line.startsWith("|") || line.startsWith("|}") || line.startsWith("|+")) continue;
      // A line may hold several cells separated by "||"; a cell may carry "style=… |" before its content.
      for (const part of line.replace(/^\|\|?/, "").split("||")) {
        const m = part.match(/^\s*[a-z-]+="[^"]*"\s*\|(?!\|)(.*)$/i);
        cells.push((m ? m[1] : part).trim());
      }
    }
    return cells;
  }).filter(c => c.length);
}

// Yahoo spells a share-class dot as a hyphen (BRK.B → BRK-B).
const yahooUs = s => s.replace(/\./g, "-");

export function parseSp500(text) {
  const rows = wikiTableRows(text, 'id="constituents"');
  const names = [];
  for (const c of rows) {
    const sym = (c[0].match(/\{\{\s*[A-Za-z]*\s*(?:Symbol|symbol)?\s*\|\s*([A-Z][A-Z.]{0,6})\s*[|}]/) || c[0].match(/^([A-Z][A-Z.]{0,6})$/) || [])[1];
    if (!sym || c.length < 4) continue;
    names.push({ t: yahooUs(sym), n: unwiki(c[1]), sec: unwiki(c[2]), ind: unwiki(c[3]), cik: (c[6] || "").replace(/\D/g, "") || null });
  }
  return { names: names.length >= 450 ? names : [], asOf: null };
}

// "COMMONWEALTH BANK OF AUSTRALIA" → "Commonwealth Bank of Australia" (display only; Yahoo's name replaces it once fetched).
const SMALL = new Set(["of", "and", "the", "for", "in", "on", "&"]);
const titleCase = s => String(s || "").toLowerCase().split(/\s+/).map((w, i) => (i && SMALL.has(w) ? w : w.replace(/^([a-z])/, m => m.toUpperCase())))
  .join(" ").replace(/\b(Ltd|Plc|Nl|Reit|Etf)\b/gi, m => (m.toLowerCase() === "ltd" ? "Ltd" : m.toUpperCase()));

export function parseIshares(text) {
  const lines = String(text).replace(/^\uFEFF/, "").replace(/\r/g, "").split("\n");
  const asOfRaw = (lines[0] || "").match(/"?(\d{2})-([A-Za-z]{3})-(\d{4})"?/);
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const asOf = asOfRaw ? `${asOfRaw[3]}-${String(MON[asOfRaw[2].toLowerCase()]).padStart(2, "0")}-${asOfRaw[1]}` : null;
  const hi = lines.findIndex(l => /^Ticker,Name,Sector,Asset Class/.test(l));
  if (hi < 0) return { names: [], asOf };
  const head = csvLine(lines[hi]);
  const ix = k => head.indexOf(k);
  const iT = ix("Ticker"), iN = ix("Name"), iS = ix("Sector"), iA = ix("Asset Class"), iW = ix("Weight (%)");
  const names = [];
  for (const l of lines.slice(hi + 1)) {
    if (!l.trim()) break;                       // the holdings block ends at a blank line (disclaimer follows)
    const f = csvLine(l);
    if (f[iA] !== "Equity" || !/^[A-Z0-9]{2,5}$/.test(f[iT] || "")) continue;
    names.push({ t: `${f[iT]}.AX`, n: titleCase(f[iN]), sec: f[iS] || null, w: parseFloat(f[iW]) || null });
  }
  return { names: names.length >= 150 ? names : [], asOf };
}

export function parseAsxWiki(text) {
  const rows = wikiTableRows(text, "==Constituent companies==");
  const names = [];
  for (const c of rows) {
    const code = unwiki(c[0]);
    if (!/^[A-Z0-9]{3,5}$/.test(code)) continue;
    names.push({ t: `${code}.AX`, n: unwiki(c[1]), sec: unwiki(c[2]).replace(/^Healthcare$/, "Health Care") });
  }
  const asOf = (String(text).match(/\{\{as of\|(\d{4})\|(\d{1,2})\|(\d{1,2})/i) || []).slice(1);
  return { names: names.length >= 150 ? names : [], asOf: asOf.length ? `${asOf[0]}-${asOf[1].padStart(2, "0")}-${asOf[2].padStart(2, "0")}` : null };
}

async function fetchText(url, { signal, sjis = false } = {}) {
  const r = await fetch(url, { signal, headers: { "User-Agent": UA, Accept: "text/csv,text/plain,*/*" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const buf = await r.arrayBuffer();
  return new TextDecoder(sjis ? "shift_jis" : "utf-8").decode(buf);
}

// → { m, label, names, src, tier, asOf, fallback, error }
export async function loadUniverse(m, signal) {
  const def = UNIVERSE_SOURCES[m];
  if (!def) throw new Error(`unknown market "${m}"`);
  const parse = { JP: parseTopix, US: parseSp500, AU: parseIshares }[m];
  let err = null;
  try {
    const text = await fetchText(def.url, { signal, sjis: m === "JP" });
    const { names, asOf } = parse(text);
    if (names.length) return { m, label: def.label, names, src: def.src, tier: def.tier, url: def.url, asOf, fallback: false, error: null };
    err = "the file's layout was not recognised";
  } catch (e) { err = e.name === "AbortError" ? "timeout" : e.message; }
  if (def.fallback) {
    try {
      const { names, asOf } = parseAsxWiki(await fetchText(def.fallback.url, { signal }));
      if (names.length) return { m, label: def.label, names, src: def.fallback.src, tier: def.fallback.tier, url: def.fallback.url, asOf, fallback: true, error: `${def.src}: ${err}` };
    } catch (e) { err = `${err}; fallback: ${e.message}`; }
  }
  return { m, label: def.label, names: [], src: def.src, tier: def.tier, url: def.url, asOf: null, fallback: false, error: `${def.src}: ${err}` };
}
