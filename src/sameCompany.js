// Is the quote Yahoo returned for a ticker the company the brief names? A model often writes
// a ticker without its exchange ("Commonwealth Bank (CBA)"), and the same letters can be
// another company elsewhere: no move is better than another company's move.
const plain = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const COMMON = new Set(["the", "and", "of", "group", "holdings", "holding", "company", "corporation", "corp", "inc", "incorporated", "limited", "ltd", "plc", "bank", "international",
  "global", "national", "american", "energy", "financial", "technologies", "technology", "industries", "first", "united", "new", "china", "japan", "trust", "reit", "motor", "motors", "class", "adr", "shares"]);
const ALSO = { google: "alphabet", facebook: "meta", maersk: "moller" };
export function sameCompany(written, ticker, yahooName) {
  if (!yahooName) return false;
  const a = plain(written).split(" ").filter(Boolean), b = plain(yahooName).split(" ").filter(Boolean);
  if (!a.length || !b.length) return false;
  const joined = b.join("");
  const key = a.filter(w => w.length > 2 && !COMMON.has(w));
  if (key.some(w => b.includes(w) || b.includes(ALSO[w]) || (w.length > 4 && joined.includes(w)))) return true;
  // "TSMC" for Taiwan Semiconductor Manufacturing Company; "AMD (AMD)".
  const initials = b.filter(w => w !== "and" && w !== "of").map(w => w[0]).join("");
  const last = a[a.length - 1];
  return last.length > 2 && (initials.startsWith(last) || (last === plain(ticker).split(" ")[0] && initials.startsWith(last.slice(0, 2))));
}
