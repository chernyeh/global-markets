// ═══════════════════════════════════════════════════════════════════════════════
// CENTRAL BANKS — decisions and dates that no data feed carries, typed in
// ═══════════════════════════════════════════════════════════════════════════════
// Each list ends where its source did. Once a list runs out the page shows nothing for it, so
// it needs topping up, not correcting: CHECKED is the day all of them were last read.

export const CHECKED = "2026-12-29";

// Bank of Japan: the rate after each move, by decision day. Used when the BIS history does not
// load. boj.or.jp/en/mopo/mpmdeci (PRIMARY) for 2024 and 2025; the three moves of 2026 from press
// reports of the decisions (SECONDARY-reliable).
export const BOJ_RATES = [["2024-03-19", 0.1], ["2024-07-31", 0.25], ["2025-01-24", 0.5], ["2025-12-19", 0.75],
  ["2026-06-16", 1], ["2026-09-18", 1.25], ["2026-12-18", 1.5]];

// Monetary Authority of Singapore: it steers the Singapore dollar, not a rate, so a move is a
// steeper (+1) or flatter (−1) slope of the currency's band. mas.gov.sg, monetary policy
// statements (PRIMARY, seen through a web search on 29 Dec 2026).
export const MAS_DECISIONS = [
  { date: "2025-01-24", dir: -1, text: "flattened the slope slightly, its first easing since 2020" },
  { date: "2025-04-14", dir: -1, text: "flattened the slope again" },
  { date: "2025-07-30", dir: 0 }, { date: "2025-10-14", dir: 0 }, { date: "2026-01-29", dir: 0 },
  { date: "2026-04-14", dir: 1, text: "steepened the slope slightly, its first tightening since 2022" },
  { date: "2026-07-27", dir: 1, text: "steepened the slope very slightly" },
  { date: "2026-10-14", dir: 0 },
];

// Decision days ahead for the banks whose meetings are not in the pricing table (Central Bank
// Watch dates the BoE, RBA, RBNZ and SNB). The banks' own calendars, except Brazil's, from press
// reports of its calendar notice. The Bank of Korea's and the MAS's 2027 dates were not found.
export const DECISION_DAYS = {
  boc: ["2027-01-27", "2027-03-03", "2027-04-28", "2027-06-02", "2027-07-21", "2027-09-08", "2027-10-27", "2027-12-08"],
  norges: ["2027-01-21", "2027-03-18", "2027-05-05", "2027-06-17"],
  riks: ["2027-02-03"],
  bcb: ["2027-01-27", "2027-03-17", "2027-04-28", "2027-06-16", "2027-08-04", "2027-09-22", "2027-10-27"],
};
