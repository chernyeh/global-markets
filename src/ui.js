// Shared styles for the news pages. The Macro, Watchlist, Countries and Refi pages use
// components/macro/macroStyles.js.

export const mono = { fontFamily: "'DM Mono',monospace" };

// Standard pill button (background:none, bordered)
export const pillBtn = {
  display: "flex", alignItems: "center", gap: 4,
  background: "none", border: "1px solid #bbb", borderRadius: 5,
  cursor: "pointer", ...mono, fontSize: 11, color: "#333",
  padding: "5px 11px", flexShrink: 0,
};
