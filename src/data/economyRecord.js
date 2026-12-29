// Fixed comparisons used by the Economy card on Today (src/economyView.js): measured once, in
// December 2026, and worth measuring again only every few years.

// Banks, builders and retailers against staples, utilities and health care over 126 sessions.
// Tested at month-ends on Fidelity's sector funds from September 1986 to December 2026 (Yahoo,
// SECONDARY-reliable) against NBER recession dates (FRED USREC, PRIMARY). When the first group
// was 10% or more behind, a recession began within a year in 33% of months, against 11% of all
// months. Only four recessions, and seven of eleven separate warnings were false.
export const SECTOR_WARNING = { gap: -10, sessions: 126, hit: "1 time in 3", usual: "1 in 9", since: 1986 };

// A regional bank's pre-tax profit as a share of its loans, % a year: the median of 147 US
// regional banks' latest accounts (0.55–0.58% a quarter; Yahoo, SECONDARY-reliable). Turns a
// fall in bank shares into the rise in yearly loan losses that would explain it.
export const BANK_PROFIT_ON_LOANS = 2.2;

// Yearly loan losses at smaller US banks when they peaked (FRED CORALOBS, PRIMARY).
export const BANK_LOSS_PEAKS = [{ year: 2001, pct: 0.8 }, { year: 2009, pct: 1.9 }];
