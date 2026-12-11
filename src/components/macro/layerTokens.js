// Status and layer-colour tokens shared by the stress-layer card (Macro tab)
// and the Refi wall tab, which reads the same indicators.
import { C } from "./macroStyles.js";

export const TONE = {
  red:   { color: C.red,   word: "red" },
  amber: { color: C.gold, text: C.goldDark, word: "amber" },
  green: { color: C.green, word: "green" },
  na:    { color: C.ghost, word: "no live data" },
};
export const ST = {
  bearish:   { icon: "▼", word: "bearish",   color: C.red },
  all_clear: { icon: "▲", word: "all-clear", color: C.green },
  neutral:   { icon: "○", word: "neutral",   color: C.faint },
  stale:     { icon: "!", word: "stale",     color: C.amber },
  na:        { icon: "–", word: "no data",   color: C.ghost },
  unset:     { icon: "◇", word: "your call", color: C.goldDark },
};
