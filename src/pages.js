// The five tabs and the views under them. A view's id is what the rest of the app opens
// (onOpenTab("breaking")); the tab is worked out from it.

export const TABS = [
  { id: "today",     label: "☼ Today",     views: [{ id: "today", label: "Overview" }, { id: "decisions", label: "Decisions due" }] },
  { id: "macro",     label: "◈ Macro",     views: [{ id: "macro", label: "Monitor" }, { id: "refi", label: "Refi wall" }] },
  { id: "countries", label: "🌐 Countries", views: [{ id: "countries" }] },
  { id: "watch",     label: "◎ Watchlist", views: [{ id: "names", label: "Watchlist Names" }, { id: "screen", label: "Watchlist Screen" }, { id: "filings", label: "Filings" }] },
  { id: "news",      label: "📰 News",      views: [{ id: "breaking", label: "Breaking" }, { id: "newsbriefs", label: "Intel" }, { id: "opinions", label: "Opinions" }, { id: "markets", label: "Markets" }] },
];
export const COVER = "today";

const TAB_OF = Object.fromEntries(TABS.flatMap(t => t.views.map(v => [v.id, t])));
export const isView = id => id in TAB_OF;
export const tabOf = id => TAB_OF[id] || TABS[0];
// The view a tab opens on: the one last open there, else its first.
export const viewFor = (tab, last) => (tab.views.some(v => v.id === last?.[tab.id]) ? last[tab.id] : tab.views[0].id);
