// Public companies whose results test each group of shares first, with the short names used for
// them. Only their results dates are read (Yahoo's earnings calendar, SECONDARY-reliable, an
// estimate until the company confirms), so the pages can say what settles a group and when.
export const BELLWETHERS = {
  chips:     { TSM: "TSMC", ASML: "ASML", NVDA: "Nvidia" },
  shoppers:  { WMT: "Walmart", TGT: "Target", ROST: "Ross", M: "Macy’s" },
  housing:   { DHI: "D.R. Horton", LEN: "Lennar", KBH: "KB Home", PHM: "PulteGroup" },
  banks:     { MTB: "M&T", CFG: "Citizens", RF: "Regions", HBAN: "Huntington", KEY: "KeyCorp", TFC: "Truist" },
  factories: { GE: "GE Aerospace", CAT: "Caterpillar", HON: "Honeywell" },
};
export const BELLWETHER_TICKERS = Object.values(BELLWETHERS).flatMap(g => Object.keys(g));

// A group's coming results: the dates still ahead that fall within three weeks of the first.
// → [{ t, name, date, est }], soonest first.
export function seasonOf(group, dates, today, { days = 100, spread = 21 } = {}) {
  const day = d => Date.parse(`${d}T00:00:00Z`) / 86400000;
  const all = Object.entries(BELLWETHERS[group] || {}).map(([t, name]) => ({ t, name, date: dates?.[t]?.earn, est: !!dates?.[t]?.earnEst }))
    .filter(x => x.date && x.date >= today && day(x.date) - day(today) <= days).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return all.filter(x => day(x.date) - day(all[0].date) <= spread);
}
