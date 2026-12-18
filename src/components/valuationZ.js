// z-score wording and colour for valuation ranges (Countries tab, Watchlist).
import { C } from "./macro/macroStyles.js";
import { ok } from "./watch/watchFormat.js";

export const zWord = z => (z <= -1 ? "cheaper than usual" : z >= 1 ? "dearer than usual" : "within its usual band");
export const zCol = z => (!ok(z) ? C.ink : z <= -1 ? C.green : z >= 1 ? C.red : C.ink);
