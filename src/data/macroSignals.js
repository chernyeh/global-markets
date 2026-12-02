// ═══════════════════════════════════════════════════════════════════════════════
// MACRO MONITOR — playbook signals and scenarios
// ═══════════════════════════════════════════════════════════════════════════════
// Source: "Bear-Market Playbook: 1973–2026" (rev 54, 20 Nov 2026) — sections
// "What bond yields are pricing", "Signals that would justify adding risk" and
// the PM bias check — and the 19 Nov 2026 oil, inflation and rates note.
// Signals 19–21 are the portfolio rules of the Market Stress Monitor spec
// (v1.0, 27 Nov 2026, from playbook rev 55), read from the stress layers
// (src/data/macroLayers.js, src/macroLayers.js); the same spec updated the
// CoreWeave and capex-consensus figures in signals 13 and 15.
// Thresholds marked * in the playbook are illustrative; they are editable here
// and are labelled as such on the board.
//
// Each signal:
//   n, group        the playbook's number (shown when a row is opened, and in
//                   alerts and the decision log); the playbook question it answers
//   short           a name of a word or two, used wherever the board refers to it
//   label           the playbook's wording, shortened
//   threshold       what "met" means, in words (shown on the board)
//   auto            true → evaluated from data each refresh (src/macroSignals.js);
//                   false → you set it; `phase` says when automation arrives
//   supports        scenarios it is evidence FOR when met; contradicts: AGAINST
//   action          what the playbook says to do when it is met
//   guard           "no action unless…" — the check that stops a single print or
//                   headline from triggering a trade (trading-too-often guard)
//   due             (signals you set) when the answer arrives: a date, or the next
//                   FOMC; the board shows it until you set the signal
//   dueRelease      (data signals) the calendar release that can move it next
//
// The board groups the signals by the position they change (DECISIONS and
// TRADES below); `group` is the playbook's question and feeds the Bottom line.

export const SCENARIOS = [
  { id: "disinf", label: "Disinflation on schedule", short: "Disinflation", weight: 40,
    plain: "Inflation cools by Feb; the 5.36% high holds; 10y ≈4.5–4.75% by mid-2027",
    path: "Core ≤0.2% m/m by Feb; last hike Jan–Mar; the 7 Oct high (5.36%) holds; ≈4.5–4.75% by mid-2027." },
  { id: "sticky", label: "Sticky core + more supply", short: "Sticky + supply", weight: 30,
    plain: "Core stays ≥0.3% a month and bond supply rises; new 10y high in H1 2027",
    path: "Core ≥0.3% m/m; coupon increases in Feb or May; new 10y high in Q1–Q2 2027." },
  { id: "credit", label: "Credit accident", short: "Credit accident", weight: 20,
    plain: "AI-debt stress spreads; yields drop abruptly but stocks keep falling",
    path: "AI-debt stress spreads to banks or hyperscalers; abrupt yield peak, 2y falls faster than 10y; stocks keep falling." },
  { id: "fiscal", label: "Fiscal dominance", short: "Fiscal dominance", weight: 10,
    plain: "Fed eases with inflation unbeaten; breakevens, term premium and gold rise",
    path: "Fed eases under pressure with core unbeaten; breakevens and term premium rise; gold, TIPS, real assets win." },
];

export const SIGNAL_GROUPS = [
  { id: "peak",    label: "PEAK CONFIRMED", color: "#1b7a3e", blurb: "the 10y peak is in; disinflation on schedule" },
  { id: "notin",   label: "PEAK NOT IN",    color: "#c0392b", blurb: "yields can make new highs" },
  { id: "risk",    label: "ADD RISK",       color: "#1b7a3e", blurb: "conditions the playbook names for adding risk" },
  { id: "defence", label: "MORE DEFENCE",   color: "#c0392b", blurb: "conditions for cutting risk further (incl. Rule 10)" },
  { id: "bottom",  label: "BOTTOM MARKERS", color: "#8a6a20", blurb: "what marked real lows: credit leading, breadth turning" },
];

export const SIGNALS = [
  // ── Peak confirmed ───────────────────────────────────────────────────────
  { id: "s1", n: 1, group: "peak", short: "Fed done", label: "Fed signals it is done", auto: false, phase: 3, due: { fomc: true, what: "FOMC" },
    threshold: "Statement or presser says hikes are over; dots median = current rate",
    supports: ["disinf"], src: "FOMC statement & SEP (PRIMARY) — next: 9 Dec",
    action: "Peak-confirmed signal: add nominal duration in thirds; rate-sensitives (homebuilders, REITs, airlines) become turn-signal trades.",
    guard: "Only with inflation expectations anchored (10y breakeven < 2.5%) — not merely a first cut, which was a false dawn in 2001 and 2007." },
  { id: "s2", n: 2, group: "peak", short: "core CPI", label: "Core CPI ≤0.2% m/m, twice", auto: true, dueRelease: "coreCpi",
    threshold: "Two consecutive core CPI prints at ≤0.2% m/m (published, 1dp)",
    supports: ["disinf"], contradicts: ["sticky"], src: "BLS via FRED (CPILFESL)",
    action: "The trigger the playbook names for the yield peak: add the first third of nominal duration.",
    guard: "Check core-services breadth (signal 4) — one soft print alone is not the trigger." },
  { id: "s3", n: 3, group: "peak", short: "core PCE", label: "Core PCE falling three months", auto: true, dueRelease: "corePce",
    threshold: "3-month annualised core PCE lower in each of the last three months (my reading of the playbook's wording)",
    supports: ["disinf"], src: "BEA via FRED (PCEPILFE)",
    action: "With signal 1, this is the single fact that moves the stance to the 2002–03 shopping list (financials, EM, HY, best-hit cyclicals).",
    guard: "Needs signal 1 as well — falling core PCE while the Fed keeps hiking is the Aug 2022 false dawn." },
  { id: "s4", n: 4, group: "peak", short: "services breadth", label: "Core-services breadth narrowing", auto: true,
    threshold: "Share of core services above 3% (by weight, 3m annualised, SA) below 50%* and lower than three months earlier; partly met if it fell ≥5pp in a month or is below 60%*",
    supports: ["disinf"], contradicts: ["sticky"], src: "BLS CPI item indices (PRIMARY), all of core services in 27 items; weights: BLS relative importance, Sep 2026; reads from the 19 Nov note",
    action: "Waller's case for more hikes weakens; supports a last hike in Q1 2027.",
    guard: "Separate fading items (education, lodging) and fuel-linked ones (airfares) from the sticky ones (OER, hospital, dental, repair)." },
  { id: "s5", n: 5, group: "peak", short: "term premium", label: "Term premium below ≈0.8%*", auto: true,
    threshold: "Fed Board (Kim-Wright) 10y term premium < 0.80%",
    supports: ["disinf"], contradicts: ["sticky", "fiscal"], src: "Federal Reserve Board via FRED (THREEFYTP10)",
    action: "Supply and fiscal premium easing: extend duration from the front end.",
    guard: "Model estimate published with a lag; confirm against the NY Fed (ACM) model before acting." },
  { id: "s6", n: 6, group: "peak", short: "refunding", label: "Refunding holds coupon sizes", auto: false, phase: 3, due: { date: "2027-02-03", approx: true, what: "refunding" },
    threshold: "Treasury keeps coupon auction sizes unchanged at the Feb 2027 refunding",
    supports: ["disinf"], contradicts: ["sticky"], src: "Treasury refunding statement (PRIMARY) — ≈3 Feb 2027",
    action: "Supply leg of the peak case confirmed. Larger coupons (dealers pencil in Feb or May) would instead lift the term premium.",
    guard: "A tilt to bills and bigger buybacks also caps the term premium — read the whole statement." },

  // ── Peak not in ──────────────────────────────────────────────────────────
  { id: "s10", n: 10, group: "notin", short: "breakevens", label: "10y breakeven above 2.5%", auto: true,
    threshold: "Nominal minus real 10y par yield > 2.50%",
    supports: ["fiscal"], contradicts: ["disinf"], src: "US Treasury par curves",
    action: "Credibility slipping: favour TIPS, gold and real assets; avoid long nominal bonds.",
    guard: "Oil spikes lift breakevens briefly — need it to hold, not a one-day print." },
  { id: "s11", n: 11, group: "notin", short: "real 10y", label: "Real 10y through the 3.15% record", auto: true,
    threshold: "10y TIPS par yield > 3.15% (Nov 2008 record)",
    supports: ["sticky"], src: "US Treasury real par curve",
    action: "Real yields at a post-2008 record: lock the TIPS real yield; long-duration equities de-rate further.",
    guard: "TIPS lock the real yield without calling the peak — no need to wait for this." },
  { id: "s12", n: 12, group: "notin", short: "10y high", label: "10y above the 5.36% high", auto: true,
    threshold: "10y close > 5.36% (7 Oct intraday high; compared on closes)",
    supports: ["sticky"], contradicts: ["disinf"], src: "US Treasury par curve",
    action: "Sticky-core scenario gaining: value, energy and T-bills hold up; hold off nominal duration.",
    guard: "Peaks after the last hike came 1–3 months later in 1981 and 2023 — check where the last hike sits." },

  // ── Add risk ─────────────────────────────────────────────────────────────
  { id: "s7", n: 7, group: "risk", short: "Brent", label: "Brent holds below ≈$90*, curve easing", auto: true,
    threshold: "5+ sessions below $90 and the M1–M6 backwardation narrower than a month ago",
    supports: ["disinf"], src: "Brent futures (Yahoo) / Brent spot (FRED)",
    action: "Helps oil users (airlines, chemicals, consumers) and headline CPI; use pre-set trim levels on energy.",
    guard: "The Hormuz binary is still open — energy can lose a year's gain in a week (June 2026)." },
  { id: "s8", n: 8, group: "risk", short: "OAT–Bund <100", label: "OAT–Bund below ≈100bp*", auto: true,
    threshold: "French–German 10y spread < 100bp (daily paste-in overrides the monthly series)",
    src: "ECB monthly 10y yields; your daily paste-in",
    action: "France stress fading: French duration and France-heavy financials come back into scope.",
    guard: "A credible 2027 budget or an ECB signal should accompany it — spread compression on thin news fades." },
  { id: "s9", n: 9, group: "risk", short: "US–China truce", label: "US–China truce made durable", auto: false, phase: 3, due: { date: "2027-01-10", what: "truce expiry" },
    threshold: "Truce extended beyond 10 Jan 2027; rare-earth controls not reactivated",
    src: "USTR / MOFCOM (PRIMARY, Chinese-language for MOFCOM)",
    preset: "China's suspension of rare-earth controls lapsed 10 Nov 2026 — outcome not re-checked in the playbook",
    action: "Lowers China-as-supplier risk across holdings. Reactivated controls instead argue for more defence in autos, electronics and defence supply chains.",
    guard: "Measure China exposure across every holding (customer, supplier, competitor, asset) before acting on a headline." },
  { id: "s18", n: 18, group: "risk", short: "USD spike", label: "Risk-off USD spike vs SGD", auto: true,
    threshold: "USD/SGD up ≥2.0% in 10 sessions* (≥1.0% = partial)",
    src: "USD/SGD (Yahoo / FRED H.10)",
    action: "Deploy USD dry powder into US assets then, rather than converting it back to SGD.",
    guard: "The SGD has been the strong currency in inflationary regimes — a spike is the entry, not a new trend." },

  // ── More defence ─────────────────────────────────────────────────────────
  { id: "s13", n: 13, group: "defence", short: "credit stress", label: "Credit stress spreading", auto: true,
    threshold: "IG OAS +20bp* and HY OAS +50bp* in a month (either = partial). Proxy for AI-debt stress reaching hyperscalers and banks",
    supports: ["credit"], src: "ICE BofA OAS via FRED",
    action: "2007 template — credit cracks first: cut leveraged and AI-debt exposure; build the distressed shopping list.",
    guard: "CoreWeave bond and CDS quotes have no free feed; confirm with news (2031 bonds yielding > 16% on 1 Nov; 5y CDS ≈1,155–1,289bp on 18 Nov — spec of 27 Nov, SECONDARY-unverified). Signal 19 counts the AI-credit layer." },
  { id: "s14", n: 14, group: "defence", short: "2y drop", label: "2y falls faster than 10y, abruptly", auto: true,
    threshold: "2y −20bp* in 5 sessions with the curve steepening ≥10bp (−10bp = partial)",
    supports: ["credit"], src: "US Treasury par curve",
    action: "Credit-accident signature: yields peak abruptly, but equities may keep falling (2000, 2007).",
    guard: "A soft CPI also drops the 2y — check credit spreads (signal 13) before reading it as an accident." },
  { id: "s15", n: 15, group: "defence", short: "hyperscaler capex", label: "Hyperscaler capex cut, revisions negative", auto: false, phase: 3, due: { date: "2027-01-26", approx: true, what: "Q4 calls", label: "late Jan" },
    threshold: "Q4 calls (late Jan–Feb 2027) cut 2027 capex vs ≈$900–935bn consensus (Koyfin, 31 Oct). Set \"not met\" once the calls hold or raise it — that is half of signal 21",
    supports: ["credit"], src: "Company calls and filings (PRIMARY)",
    action: "Negative for AI hardware and Korea/Taiwan-heavy EM first; potentially positive for the broad market via lower yields.",
    guard: "Rule 10 applies: a beat-and-raise that fails to lift the shares is the earlier warning." },
  { id: "s8b", n: "8b", group: "defence", short: "OAT–Bund >200", label: "OAT–Bund above ≈200bp*, no ECB response", auto: true,
    threshold: "Spread > 200bp (> 175bp = partial); the ECB response part is your call",
    supports: ["fiscal"], src: "ECB monthly 10y yields; your daily paste-in",
    action: "Stay light French duration and France-heavy financials until the ECB signals a backstop (TPI) or a budget passes.",
    guard: "After Jul 2012 the most-hated assets led for two years — keep the list for after the backstop." },

  // ── Bottom markers ───────────────────────────────────────────────────────
  // Rule 10 (#17) is met when good news FAILS to lift the market — a red flag,
  // so it sits with the defence signals, and a bottom needs it quiet.
  { id: "s16", n: 16, group: "bottom", short: "capitulation", label: "Capitulation: credit leads, breadth turns", auto: true,
    threshold: "HY OAS gapped ≥100bp off its 3m low, then ≥10% off its peak; equal-weight beating cap-weight over 1m",
    supports: [], src: "ICE BofA via FRED; RSP/SPY; VIX",
    action: "Deploy the next tranche of the shopping list (financials, EM, high yield, best-hit cyclicals) once credit leads.",
    guard: "Two-thirds of post-war bears made lower lows after a double-digit rebound — tranche in, don't go all at once." },
  { id: "s17", n: 17, group: "defence", short: "Rule 10", label: "Rule 10: good news fails to lift", auto: true, dueRelease: "any",
    threshold: "Latest benign surprise in 30 days (print below your pasted consensus) and, that day, the S&P not up and the 10y not down (Bunds for the euro print); one of the two = partial",
    src: "Calendar releases (BLS/BEA/Eurostat) vs your pasted consensus; same-day S&P, UST, Bund",
    action: "Red flag: sector over-owned or good news already priced.",
    guard: "Needs a clean surprise vs consensus — paste consensus from your own source." },

  // ── Stress-layer rules (Market Stress Monitor spec, §4.3) ────────────────
  // Read from the stress layers card; evaluated in src/macroLayers.js.
  { id: "s19", n: 19, group: "defence", short: "AI-credit cluster", label: "AI & private-credit stress cluster", auto: true, layerRule: "CUT_HEDGE",
    threshold: "3 or more Layer 1–2 stress indicators bearish within 30 days (2 = partial). The spec's other trigger — a contagion-grade news item — arrives with the stress-news stream (Phase D)",
    supports: ["credit"], src: "Stress layers 1–2: neocloud and alt-manager baskets, BIZD vs S&P (Yahoo); HY and IG OAS (ICE BofA via FRED); hand-entered readings from Phase B",
    action: "Cut or hedge: cut leveraged and AI-debt exposure; hedge what stays (spec rule CUT_HEDGE).",
    guard: "Count only live feeds. A reading from a SECONDARY-unverified source needs a second source before it counts (spec §5.5)." },
  { id: "s20", n: 20, group: "risk", short: "first tranche", label: "Money all-clear + AI all-clear", auto: true, layerRule: "ADD_T1",
    threshold: "Within 14 days, both: a Layer 3 all-clear from Fed done (signal 1), the broad dollar 3% off its peak, or core CPI/PCE ≤0.2% twice; and any all-clear in Layer 1 (AI credit) or Layer 4 (AI demand)",
    supports: ["disinf"], src: "Stress layers 1, 3 and 4",
    action: "Add the pre-set first tranche (spec rule ADD_T1). If it fires, the tranche is the action — \"waiting for more information\" is not, unless you can name the reading that would change it.",
    guard: "Layer 1–2 must not be in a stress cluster (signal 19 quiet) — an AI-credit accident overrides a money all-clear." },
  { id: "s21", n: 21, group: "risk", short: "rest of tranches", label: "Capex holds + lower low on less fear", auto: true, layerRule: "ADD_REST",
    threshold: "Both: 2027 capex held or raised on the Q4 calls (signal 15 set \"not met\"); and a lower low on less fear within 14 days (S&P near its 3-month low with VIX ≤75% of its spike)",
    src: "Signal 15 (your call); VIX and S&P (Yahoo / FRED)",
    action: "Deploy the remaining tranches (spec rule ADD_REST).",
    guard: "Two-thirds of post-war bears made lower lows after a double-digit rebound — keep the tranches, don't go all in." },
];

export const SIGNAL_MAP = Object.fromEntries(SIGNALS.map(s => [s.id, s]));

// ── The board: grouped by the position each signal changes ─────────────────
// Two core decisions, each with a ▲ side (add) and a ▼ side (cut / hold off),
// then one row per specific trade. Wording comes from the signals' playbook
// actions above; the verdict rules are in src/macroDecisions.js.
// A combo row ("s1+s3") is met when both of its signals are.
export const DECISIONS = [
  { id: "bonds", label: "LONG US BONDS · DURATION", short: "Long US bonds", tag: "bonds",
    tip: { t: "Long US bonds (duration)", d: "Six checks confirm the 10-year yield has peaked (▲); three warnings say it can still go higher (▼).",
      w: "▲ 4 of 6 met and no ▼: add nominal duration in thirds — two soft core CPI prints alone are the playbook's trigger for the first third. Any ▼ met: no long nominal bonds." },
    up: { ids: ["s1", "s2", "s3", "s4", "s5", "s6"], head: "BUY LONG BONDS", when: "when 4 of 6 are met and no ▼",
      then: "add nominal duration in thirds — the first third on two soft core CPI prints; rate-sensitives (homebuilders, REITs, airlines) become trades" },
    down: { ids: ["s10", "s11", "s12"], head: "HOLD OFF", when: "if any one is met",
      then: "no long nominal bonds — T-bills, TIPS, gold and real assets instead" } },
  { id: "equity", label: "EQUITY RISK · OVERALL", short: "Equity risk", tag: "equity",
    tip: { t: "Equity risk (overall)", d: "▲ what marked real market lows (credit leading the turn, breadth improving), the Fed-done-plus-PCE combination, and the stress layers' add rules (20, 21); ▼ the red flags — credit stress, an abrupt 2y fall, capex cuts, good news failing to lift (Rule 10), an AI and private-credit stress cluster (19).",
      w: "Any ▼ met: cut leveraged and AI-debt exposure further. ▲ signal 20 met: add the first tranche. Capitulation met with Rule 10 quiet, Fed done and core PCE falling, or signal 21: deploy the next tranche of the shopping list." },
    up: { ids: ["s16", "s1+s3", "s20", "s21"], head: "DEPLOY THE NEXT TRANCHE", when: "capitulation met and Rule 10 quiet, Fed done + core PCE, or a stress-layer add rule",
      then: "2002–03 shopping list: financials, EM, high yield, best-hit cyclicals — in tranches, not all at once" },
    down: { ids: ["s13", "s19", "s14", "s15", "s17"], head: "CUT FURTHER", when: "if any one is met",
      then: "cut leveraged and AI-debt exposure; build the distressed shopping list" } },
];

export const COMBOS = {
  "s1+s3": { id: "s1+s3", n: "1+3", parts: ["s1", "s3"], short: "Fed done + core PCE", label: "Fed done and core PCE falling",
    threshold: "Signals 1 and 3 both met",
    action: "The single fact the playbook names for moving the stance to the 2002–03 shopping list (financials, EM, HY, best-hit cyclicals).",
    guard: "Falling core PCE while the Fed keeps hiking was the Aug 2022 false dawn — it needs both." },
};

// One row per sleeve: what adds to it (▲) and what cuts it (▼). A signal with
// `onNot` acts on the ▼ side when you set it "not met" (the truce lapsing).
export const TRADES = [
  { id: "energy", label: "Energy → oil users", tag: "energy",
    up: { sig: "s7", when: "Brent below $90* for 5 sessions, curve easing", then: "trim energy at pre-set levels; add airlines, chemicals, consumers" } },
  { id: "france", label: "France", tag: "France", range: { lo: 100, hi: 200, min: 50, max: 250, unit: "bp", of: "OAT–Bund 10y" },
    up: { sig: "s8", when: "OAT–Bund below 100bp*", then: "French duration and France-heavy financials back in scope" },
    down: { sig: "s8b", when: "above 200bp* and no ECB response", then: "stay light French duration and France-heavy financials" } },
  { id: "china", label: "China supply chain", tag: "China",
    up: { sig: "s9", when: "truce extended past 10 Jan, controls stay off", then: "lower China-as-supplier risk across holdings" },
    down: { sig: "s9", onNot: true, when: "rare-earth controls reactivated", then: "more defence in autos, electronics and defence supply chains" } },
  { id: "ai", label: "AI hardware · Korea/Taiwan EM", tag: "AI hw",
    down: { sig: "s15", when: "hyperscalers cut 2027 capex on Q4 calls", then: "cut AI hardware and Korea/Taiwan-heavy EM first" } },
  { id: "usd", label: "USD cash", tag: "USD",
    up: { sig: "s18", when: "USD/SGD up 2%* in 10 sessions", then: "deploy USD dry powder into US assets, not back into SGD" } },
];
