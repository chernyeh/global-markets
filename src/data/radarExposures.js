// ═══════════════════════════════════════════════════════════════════════════════
// WATCHLIST SCREEN — default macro exposures by market and sector (Gate 3)
// ═══════════════════════════════════════════════════════════════════════════════
// Each entry: the macro driver(s) a sector's earnings most often move with, as
// ids of the Macro tab's series (src/data/macroSeries.js), ranked, with a sign:
// s: +1 = the stock gains when the driver rises, −1 = when it falls.
//
// These are DEFAULTS, written for this tab (Dec 2026) as a starting point and
// shown as "default" in the row — they are conventional sector sensitivities,
// not a measured beta for any company. Set a name's own drivers in its row
// (stored with the radar's state); a name's own setting always wins.
// Sectors with no dependable single driver in the Macro tab's feeds are left
// empty ("no driver set"), rather than forced onto one.

// Drivers the row editor offers (any Macro series id works; these are the common ones).
export const DRIVER_CHOICES = [
  "usdjpy", "audusd", "dxy", "usdcnh", "ust10y", "ust2y", "c2s10s", "real10y", "jgb10", "hyOas",
  "brent", "hh", "ttf", "copper", "gold", "cnOre", "cnHrc", "sox", "wheat",
];

const US = {
  "Energy": [{ id: "brent", s: 1 }],
  "Materials": [{ id: "copper", s: 1 }],
  "Financials": [{ id: "c2s10s", s: 1 }, { id: "hyOas", s: -1 }],
  "Real Estate": [{ id: "ust10y", s: -1 }],
  "Utilities": [{ id: "ust10y", s: -1 }],
  "Information Technology": [{ id: "sox", s: 1 }],
};
// GICS sub-industry beats the sector where the two pull apart.
const US_IND = {
  "Semiconductors": [{ id: "sox", s: 1 }],
  "Semiconductor Materials & Equipment": [{ id: "sox", s: 1 }],
  "Application Software": [{ id: "real10y", s: -1 }],
  "Systems Software": [{ id: "real10y", s: -1 }],
  "Gold": [{ id: "gold", s: 1 }],
  "Steel": [{ id: "cnHrc", s: 1 }],
  "Copper": [{ id: "copper", s: 1 }],
  "Passenger Airlines": [{ id: "brent", s: -1 }],
  "Oil & Gas Refining & Marketing": [{ id: "brent", s: 1 }],
  "Insurance Brokers": [], "Property & Casualty Insurance": [{ id: "ust10y", s: 1 }],
  "Life & Health Insurance": [{ id: "ust10y", s: 1 }],
  "Homebuilding": [{ id: "ust10y", s: -1 }],
};

// TSE 33 sectors (JPX's English names, as api/_universe.js writes them).
const JP = {
  "Transportation Equipment": [{ id: "usdjpy", s: 1 }],
  "Electric Appliances": [{ id: "usdjpy", s: 1 }, { id: "sox", s: 1 }],
  "Machinery": [{ id: "usdjpy", s: 1 }],
  "Precision Instruments": [{ id: "usdjpy", s: 1 }],
  "Banks": [{ id: "jgb10", s: 1 }],
  "Insurance": [{ id: "jgb10", s: 1 }],
  "Real Estate": [{ id: "jgb10", s: -1 }],
  "Mining": [{ id: "brent", s: 1 }],
  "Oil & Coal Products": [{ id: "brent", s: 1 }],
  "Wholesale Trade": [{ id: "copper", s: 1 }, { id: "usdjpy", s: 1 }],
  "Iron & Steel": [{ id: "cnHrc", s: 1 }],
  "Nonferrous Metals": [{ id: "copper", s: 1 }],
  "Air Transportation": [{ id: "brent", s: -1 }],
  "Electric Power & Gas": [{ id: "brent", s: -1 }],
  "Foods": [{ id: "usdjpy", s: -1 }],
  "Retail Trade": [{ id: "usdjpy", s: -1 }],
  "Pulp & Paper": [{ id: "usdjpy", s: -1 }],
};

// GICS sectors as iShares writes them for the ASX 200 ("Communication" for Communication Services).
const AU = {
  "Materials": [{ id: "cnOre", s: 1 }],
  "Energy": [{ id: "brent", s: 1 }],
};

// → [{ id, s }] for a universe row ({ t, sec, ind }) and its market.
export function defaultDrivers(m, row) {
  if (m === "US" && row.ind && US_IND[row.ind]) return US_IND[row.ind];
  const map = m === "JP" ? JP : m === "AU" ? AU : US;
  return map[row.sec] || [];
}

// Sectors where net debt / EBITDA and cash conversion don't measure risk
// (deposits and float are the business): the trap check reads "n/a".
export const FINANCIAL_SECTORS = new Set(["Financials", "Banks", "Insurance", "Securities & Commodity Futures", "Other Financing Business"]);
