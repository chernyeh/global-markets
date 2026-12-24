import { FAIL_PP } from "../../resultsCheck.js";
import { C } from "../macro/macroStyles.js";

// The results check's verdicts in words, and its row order (src/resultsCheck.js has the rules).
export const VERDICT = {
  failed:   { label: "failed to lift",  c: C.red,   tip: `Good results, and the shares fell ${FAIL_PP}pp or more behind their index. Your Rule 10 red flag: over-owned, or the good news was already in the price.` },
  flat:     { label: "didn't rise",     c: C.amber, tip: `Good results and the shares didn't rise, though they were less than ${FAIL_PP}pp behind their index. A weaker form of the same flag.` },
  lifted:   { label: "lifted",          c: C.green, tip: "Good results and the shares rose, less than 2pp behind the index at worst." },
  shrugged: { label: "bad, shrugged off", c: C.green, tip: `Bad results, and the shares beat their index by ${FAIL_PP}pp or more: the reverse of Rule 10, a sign that bad news is in the price.` },
  held:     { label: "bad, held up",    c: C.sub,   tip: "Bad results, and the shares kept pace with their index." },
  hurt:     { label: "bad, fell",       c: C.sub,   tip: "Bad results and the shares lagged their index: a normal reaction." },
  mixed:    { label: "mixed",           c: C.mute,  tip: "The headlines point both ways (say, profit down but guidance raised), so no verdict." },
  unread:   { label: "not clear",       c: C.mute,  tip: "Headlines report the results but none says which way they went. Read the filing." },
  unpriced: { label: "no price yet",    c: C.mute,  tip: "The results are in, but Yahoo has no closing price for the day after." },
};

const ORDER = ["failed", "flat", "shrugged", "lifted", "held", "hurt", "mixed", "unpriced", "unread"];
// Results by name, most telling first. Also used for the R10 mark on the names board.
export function resultRows(rows, feed) {
  return (rows || []).map(r => ({ r, res: feed.byT[r.ticker], sector: r.sector })).filter(x => x.res?.verdict)
    .sort((a, b) => ORDER.indexOf(a.res.verdict) - ORDER.indexOf(b.res.verdict) || (a.res.r?.rel ?? a.res.r?.abs ?? 0) - (b.res.r?.rel ?? b.res.r?.abs ?? 0));
}
