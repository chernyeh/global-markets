// ═══════════════════════════════════════════════════════════════════════════════
// THE THREE PAGES TOGETHER — Macro is the cause, Today the effect, the Watchlist your exposure (pure)
// ═══════════════════════════════════════════════════════════════════════════════
// Each row on Macro and on Today's Economy card gets how many of your names it touches, what
// they did, and links to the rows on the other pages that explain it. The Watchlist's rows
// carry theirs already (GROUP_WORDS in src/linksView.js).

import { groupLine, rateLine } from "./linksView.js";

// [text, page, row]. A link to a group of names shows only when the list has one.
const FROM_MACRO = {
  fed:    [["Economy", "today", "economy"], ["Housing names", "names", "housing"]],
  infl:   [["Housing names", "names", "housing"]],
  credit: [["Banks", "today", "banks"], ["AI names", "names", "chips"]],
  ten:    [["Housing", "today", "housing"], ["Housing names", "names", "housing"]],
};
const FROM_ECONOMY = { housing: [["10-year", "macro", "ten"]], banks: [["Credit", "macro", "credit"]], economy: [["The Fed", "macro", "fed"]] };

// "Yours" reads after the facts; the note on the fulcrum stays last.
function withYours(row, yours, links) {
  const lines = [...row.lines];
  if (yours) lines.splice(lines.at(-1)?.[0] === "Fulcrum" ? -1 : lines.length, 0, ["Yours", yours.text]);
  return { ...row, lines, names: yours?.n || 0, links: links.map(([text, view, id]) => ({ text, view, row: id })) };
}

//   macro: macroView · economy: economyView · names: linksView · rows, links: the watchlist's
export function joinPages({ macro, economy, names, rows, links }) {
  const groups = names?.groups || [], has = id => groups.some(g => g.id === id);
  return {
    macro: { ...macro, rows: macro.rows.map(r => withYours(r, rateLine({ rows, links }, r.series), (FROM_MACRO[r.id] || []).filter(([, view, id]) => view !== "names" || has(id)))) },
    economy: { ...economy, rows: economy.rows.map(r => {
      const yours = groupLine(groups, r.id);
      return withYours(r, yours, [...(yours ? [[yours.n === 1 ? "Your name" : "Your names", "names", r.id]] : []), ...(FROM_ECONOMY[r.id] || [])]);
    }) },
    names,
  };
}
