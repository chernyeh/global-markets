# Global Markets

## Finding your way round

Five tabs, each with its own pages underneath. The app always opens on **Today**; the other tabs reopen at the page you
last used there.

| Tab | Pages | What it answers |
|---|---|---|
| ☼ Today | Overview · Decisions due | **The effect.** Macro in full lines (the Fed, the ECB, the BoJ, the other central banks, their officials, markets), then one line each for the economy and your names; what US shares say about the economy; then decisions due, alerts, results that failed to lift the shares, filings that could matter, top macro headlines. Every decision still waiting, with a way to put it off |
| ◈ Macro | Monitor · Refi wall | **The cause.** First the central banks: what markets expect of the big three, what ten others are doing, what officials say. Then what moved, what those prices assume, what settles it; then every card behind that (every meeting, inflation, all prices, early warnings, commodities, playbook, calendar), folded under one answer each. Who has to refinance and whether it is getting done |
| 🌐 Countries | — | Country, Asia-listed and London-listed funds |
| ◎ Watchlist | Watchlist Names · Watchlist Screen · Filings | **Your exposure.** What your names follow and which moves that doesn't explain; your names; the 1,200-stock screen; company announcements |
| 📰 News | Breaking · Intel · Opinions · Markets | Headlines and briefs |

The tabs are listed in `src/pages.js`. A number on a tab counts alerts you haven't dealt with; the number on Decisions due
counts decisions waiting, less those you put off; a **!** means the Watchlist Screen has a decision overdue. Each page's code downloads when it is first opened.

**Working on the code** — `npm run dev` starts it on your machine, `npm run lint` and `npm test` check it (tests are in
`test/`, one file per area, with invented company names), `npm run build` makes the site. The same three checks run on
every pull request (`.github/workflows/checks.yml`); merging to `main` deploys.

| Part | File |
|---|---|
| Shell: header, tabs, which page is open | `src/App.jsx`, `src/pages.js` |
| Calls to the app's own server, and pages that fail to load | `ask()` in `src/api.js`; `src/reopen.js`, `src/components/PageGuard.jsx` |
| News: loading, scoring, duplicates, translation, briefs | `src/useNews.js`, `src/newsFeed.js`, `src/newsEnrich.js`, `src/briefs.js` |
| What the browser keeps between visits | `src/storage.js` |
| Prices, alerts and schedules on the server | `api/` |

**When the server turns the app away, or a release replaces its files** — Vercel answers an address that asks for a lot at
once with HTTP 403 and `x-vercel-mitigated: challenge`. Seen on 29 December 2026 with two fresh browsers opened together, and
with a second one opened about a minute after the first; a single visit (about 55 calls, 80 with the app key) went through.
Every call to `/api/*` goes through `ask()`, which waits as long as the answer's `retry-after` says (30 seconds then) and
asks again, three tries at most, so the page fills in by itself. The files that start the app load before `ask()` exists, so
`index.html` carries the base styles itself and, if the start-up script is refused, says so and reloads after half a minute. A page whose code has gone, because the app was open
across a release, loads the app afresh once and comes back to the same page; if it still fails, the page says so and the
rest of the app keeps working.

**Browser storage** — settings and anything you type stay in the browser's small store (about 5 million characters);
downloads that can be fetched again (headlines, prices, valuations, briefs) are in its database (IndexedDB), which has
room for hundreds of megabytes. A save that fails shows a red strip under the header. *Clear cache* empties the
downloads and keeps your settings.

## How Macro, Today and the Watchlist fit together

Macro is the cause, Today the effect on the economy, the Watchlist your exposure. Each page opens with its conclusion and
the same three steps, and each row links to the rows that explain it on the other two.

| Page | The conclusion | 1 What moved | 2 | 3 What settles it |
|---|---|---|---|---|
| **Macro** (`src/macroView.js`) | The price furthest from the facts, and what to wait for | 2- and 10-year yields, the dollar, the 10-year breakeven, oil, the high-yield spread, gold, copper | **What that prices in**: the Fed, inflation, credit, the 10-year | US jobs, CPI and the central banks; what each CPI outcome means for long bonds |
| **Today**, Economy card (`src/economyView.js`) | What has turned down already, and where markets expect it next | US share groups against the average stock (RSP, the equal-weighted S&P 500) | **What that prices in**: housing, banks, shoppers, AI chips, factories, recession or not | The results season of the group in question, US jobs, CPI, the Fed |
| **Watchlist** (`src/linksView.js`) | What your list rides on | Your names, grouped by what they follow, against their home index; the tick is the move the link implies | **What the links don't explain**: names whose move is about the company | The first results in each group |

- **Nothing is typed in and no model is asked.** A rule picks every sentence from the page's own numbers, so it turns when
  they do. `src/useBottomLines.js` works out all three once, so the pages can't disagree.
- **Do the facts agree?** *Yes*, *early signs*, *not yet*, *mixed* or *no*, each with the figure it rests on. Tap a row for
  the price, what it implies, the facts, what your names did and the links to the other pages.
- **What has not loaded is never called healthy.** A fall in shares is still reported when the data to check it are missing, and
  a card says "no weak spot" or "nothing unusual" only about what it has seen.
- **Unusual** (a solid bar) is the top or bottom 5% of that series' own history over the same one, three or six months.
  `scripts/usual-moves.mjs` measures the history and writes `src/data/usualMoves.js`; run it again once a year or so.
- **Fulcrum** is the one with the most to move if expectations change. On Macro: the price furthest from the facts for its
  usual three-month move. On the Economy card: the group that moved most in the past month, for its usual size, where the
  data don't confirm it yet. On the Watchlist: the name with the most gearing in a group of three or more, if above 1.1×.
- **Names under a row** are yours, held or watched, that have followed it for two years (below). *Yours* says what they did.

**Central banks come first on Macro** (`src/banksView.js`, card `components/macro/CentralBanksCard.jsx`), because every other
price on the page follows them. One conclusion, then three steps:

1. **What markets expect** — the Fed, the ECB and the BoJ side by side: the rate, the odds of the next two decisions, what
   is priced by the last meeting of the year and how that changed in a month. The chart holds a year of past rates and the
   priced path. How it changed comes from the options window nearest that meeting for the Fed, the one-year forward a year
   out for the ECB, and the 2-year government yield for the BoJ, which has no better free source.
2. **What the other banks are doing** — BoE, BoC, RBA, RBNZ, Riksbank, Norges, SNB, BoK, MAS and BCB, a row each with a year of
   moves (up or down) and what is priced or when the bank next decides. *Signals* name the banks that *turned* (a move the
   other way in the past 120 days), are *stopping* (two or more moves in a year, the last within 120 days, and 5bp or less
   priced to follow), have *paused* (two or more moves in a year, none for 90 days), are *starting* (no move for a year,
   25bp or more priced) and decide *next*. A bank whose rate has not loaded is left out of every count. Tap a bank for why
   it has led past cycles and its latest headlines.
3. **What officials say** — a mark per official for their latest statement on policy in 45 days, from soft to hawkish, and the
   statements themselves: who, whether they vote, what they said. *Changed* lists those whose stance moved against their
   own previous statement. Tap one for the quote, the source, what they left unanswered and what to check. A **hollow**
   mark is a remark found only in an outlet that is not on the trusted list: shown, but out of the average, the changes and
   the alerts. *Quiet* says when a bank's rules stop its officials from speaking before a decision.

Today carries the same in five lines, one each for the Fed, the ECB, the BoJ, the others and the officials. It has no hollow
marks, so it says *(3 unverified)* when half or more of a count rests on such outlets.

**What a name follows** is measured, not assumed (`src/watchLinks.js`, `api/_links.js`). A name joins a group when its
weekly moves against its home index have followed the group's for two years: a correlation of 0.35 or more over 104 weeks,
and 0.2 or more the same way in each year. That has to hold in five of the last nine weekly readings, so a name near the
line doesn't come and go. The strongest group wins. Most names follow none, and the page says how many. The groups: US chip shares,
retailers, homebuilders, regional banks and industrials, each against the average US stock; Japanese banks against TOPIX;
Brent; gold miners. The same test against the 2- and 10-year yields, the breakeven and the high-yield spread gives the
counts on Macro. Luxury houses move together but too loosely one by one, so three or more are tested as a basket. Tested
in December 2026 on past data: of 101 links found this way, 97 kept their direction over the next six months. It is worked
out once a week from three years of daily closes, on the server, and kept in the browser.

**Declared assumptions**, each shown where it is used:

- *Loan losses priced* reads the whole fall in regional bank shares as lost profit at an unchanged multiple, with pre-tax
  profit of 2.2% of loans (the median of 147 US regional banks; `src/data/economyRecord.js`). It is an upper bound on what
  the fall says about credit: some of it may be thinner margins or a lower multiple.
- *Sector warning*: banks, builders and retailers 10% or more behind staples, utilities and health care over 126 sessions.
  Since 1986 a recession began within a year in 33% of such months, against 11% of all months, but on four recessions
  only, and seven of eleven separate warnings were false.
- *What each move prices in* for the other groups is a direction (weaker spending, slower AI spending), not a forecast.

| Item | Source | Tier |
|---|---|---|
| Share groups: KRE, ITB, XRT, XLI, SMH, XLP, XLU, XLV, truckers ODFL JBHT LSTR WERN, against RSP | Yahoo daily closes | SECONDARY-reliable |
| New-home sales `HSN1F`, 30-year mortgage `MORTGAGE30US`, real spending `PCEC96`, core equipment orders `NEWORDER`, investment in computers `B935RC1Q027SBEA`, jobless claims `ICSA`, payrolls `PAYEMS`, unemployment `UNRATE` | FRED (Census, Freddie Mac, BEA, BLS, US Labor Department) | PRIMARY |
| Late payments `DRALOBS` and loan losses `CORALOBS`, banks outside the 100 largest (quarterly) | FRED (Federal Reserve) | PRIMARY |
| The Fed's median rate path `FEDTARMD`, `FEDTARMDLR`; Baa spread `BAA10Y` | FRED (Federal Reserve, Moody's) | PRIMARY |
| Results dates of the companies that report first in each group (`src/data/bellwethers.js`) | Yahoo's earnings calendar; an estimate until the company confirms | SECONDARY-reliable |

Files: `src/moves.js` (one way of measuring a move), `src/words.js` (numbers into words), `src/pageLinks.js` (counts and
links between the pages), `src/useGoal.js` (opens the row a link points to), `components/macro/MacroBottomLine.jsx` and
`ThreeSteps.jsx`, `components/today/EconomyCard.jsx`, `components/watch/LinksCard.jsx`. Tests: `test/macroview.test.js`,
`test/economyview.test.js`, `test/watchlinks.test.js`.

## Decisions due (Today → Decisions due)

Everything waiting for an answer, one line per name, with two buttons: **decide** and **not now**. Putting something off is
a normal answer: nothing in the app asks about it until its date.

**What is on the list** (`src/decisionsDue.js`)

| Source | On the list when |
|---|---|
| Theses (Gloomberg) | the review date has come |
| Deferrals (Gloomberg) | still open; Gloomberg logs one for every WATCH note, so they share a line with the review |
| Macro deferrals | the date you set has come |
| ACT alerts | not answered and not dismissed |
| Watchlist Screen | a candidate past its decide-by date (answered on the Screen itself) |

**Order** — *Worth a look now*: the price is at a level you set (a stop or invalidation, an exit or target on something you
hold; an entry, Munger or alert price on any name), a date you set for a macro call has come, or an ACT alert is open. A
level you already declined in Gloomberg, with a reason, doesn't count again. *Can wait*: everything else, what you hold
first, then names that pass your reward-to-risk bar, then the longest waiting. Six of each are shown until you ask for all.

**Putting off** — one line, to a week, a month, the day after its next results or any date, with a reason if you want one;
or the whole list ("not this week" on Today does the same). Until then it leaves the list, the count, the Today line, the
note on *What it means for my holdings* and the daily Telegram reminder. One exception: a name you hold comes back early
if its price crosses a stop or invalidation level it had not crossed when you put it off. New alerts still arrive. The line
shows how often it has been put off.

**Deciding** — *acted* or *no action*, a note, and a date to look again (next results if near, else three months; you can
pick none). It goes into the decision log. For a name, its open deferrals are also closed in Gloomberg with your note, as
Gloomberg's own Resolve does; undo reopens them and takes the log entry out. Theses are never changed: a line also comes
back when Gloomberg has a new review date or a new deferral.

**What waiting has cost** — the median price move since the oldest open "didn't buy" or "didn't add" on each name, against
its index over the same days. Equal weights, price only; the index on past days is read off weekly closes. Reward to risk
is Gloomberg's formula at the live price, against 2:1 for tier A, 4:1 for tier C and 3:1 otherwise.

**Where it is kept** — in this browser at once, then behind the app key in `gm_kv` (`decision_desk`, `api/_desk.js`), so
your phone and computer agree; where both changed the same line, the later change wins. Without a connection it waits
and is sent when the list next loads.

## Refi wall (Macro → Refi wall)

Who has to refinance, where, and whether it is getting done: commercial real estate, corporate and leveraged credit,
private credit, and AI and data-centre debt, each split US / Europe / Asia-Pacific. It reads the Macro monitor's data
and stress-layer engine; it has no feed or API route of its own.

- **Bottom line** (`src/refiWall.js`, no model): where stress is showing (the red cells and why), whether spreads are
  widening by region (US HY, Euro HY, Asia EM corporates, EM HY; "widening" = +25bp in a month), whether it changes the
  playbook (signal 19, and whether the two counted refi rows are bearish), and the reports due in the next 75 days plus any map cell past its re-read date.
- **The impact · 2027–28 maturities, added up** (`refiImpact` in `src/refiWall.js`, sourced constants in `IMPACT` and
  `ORIG` in `src/data/refiWall.js`): the wall put together rather than listed. Five verdict lines, then a coupon
  dumbbell and one table:
  - *How much*: US CRE mortgages due 2027 (MBA $652bn; Trepp ≈$733bn), PE-backed leveraged loans due 2027–28 ($157bn;
    WSJ/PitchBook, 27 Oct 2026) and private loans due within 2.5 years (PitchBook ≈$117bn) — ≈$926bn, a floor (no 2028
    CRE total is published; pools may overlap).
  - *Fixed-rate CRE — the shock is ahead*: extra interest = due × (refinance rate − coupon), 4.9% → ≈6.7% on CMBS loans
    due 2027 (range from CRED iQ's 5.44% → 6.58% and the live 10y vs its 2017 average); debt cover on an interest-only
    loan written at 1.5x falls to ≈1.10x, so ≈12% must be paid down to get back to 1.25x (≈$80bn of equity if the pool
    looked like that — typical levels, not measured); each +25bp on the 10y ≈ +$1.6bn a year.
  - *Floating-rate PE loans and private credit — the cost is paid, access is the test*: live SOFR vs its 2021 average
    gives the extra interest already in the bill; the 2028 test is ≈$75bn of loans rated CCC+ or below (≈25% of
    2028–29), with BofA forecasting leveraged-loan defaults doubling to 4%.
  - *Rates*: the Fed's moves in the last year (from FRED's target range), the live 2y vs the funds midpoint (positive =
    hikes priced), and Europe's German CRE coupon (1.08%) vs the live Bund.
  - *Is it a lot?* Each pool is sized against its market (CRE $652bn = 13% of the $5tn stock and 0.9x all of 2025's
    $706bn of CRE lending; PE loans 11% of $1.49tn leveraged loans; private credit ≈7% of ≈$1.7tn), and the table says
    who holds each pool and who pays if it breaks (owner → lender; sponsor → private credit → CLO equity; borrower PIK →
    fund LPs). A capacity chart puts each gap against the capital that would have to fill it, on one % axis: the
    ≈$80bn CRE equity gap is ≈3% of US bank equity (live, FDIC via FRED `QBPBSTLKTEQK`) and banks' ≈45% share ≈1.4%;
    the ≈$75bn of CCC+ PE loans due 2028–29 is ≈100% of US CLOs' whole 7.5% CCC allowance (≈$1tn × 7.5%) — so CLOs,
    which hold ≈65% of leveraged loans, cannot be the buyer — against 15% of direct-lending and ≈7% of PE dry powder.
    Holder shares use MBA's 2026 split (2027's is not published); CLO holdings assumed pro rata; dry powder figures
    are of differing dates and scopes, as labelled.
  - Dumbbell: each pair is then (hollow) vs now (filled) on one % axis; live rows recompute. Signals line: 10y, 2y vs
    Fed mid, Euro HY, US HY, CMBS delinquency (lagging) and the neocloud basket. Assumptions sit in the card's ⓘ.
  CoreWeave's bond and Oracle's CDS are left off the tab: no free feed.
- **The wall in numbers** (`WALL_CHARTS` in `src/data/refiWall.js`, drawn by `src/components/refi/RefiCharts.jsx`):
  what falls due each year — US commercial and multifamily mortgages 2024–27 (MBA; 2024 with the $659bn scheduled two
  years earlier as a dashed outline, to show how extensions grow a year's bar), European CRE loans (Colliers,
  Authority), hyperscaler bond issuance 2020–24 → 2027F (BofA, Goldman — a borrowing wall, not a maturity wall) and
  PE-backed leveraged loans due 2027–29 against the ≈$60bn typically due two years out in 2023–25 (WSJ/PitchBook).
  Annual only: free maturity schedules are published by year;
  quarterly or monthly schedules exist only in paid sets (Trepp, PitchBook LCD, S&P Capital IQ). Hatched bars are
  averages we derived or forecasts.
- **Debt outstanding, quarter by quarter** (live): the whole stock at each quarter's end from 2023 (bars from zero —
  the pool that has to be rolled over, not the change; q/q in the tooltip and table), year-end levels, and a "due
  soon" line where a study says how much of it matures (MBA for bank CRE, S&P for US corporates) — US bank CRE loans and US bank loans to non-bank
  lenders (Fed H.8, monthly, read at each quarter's last month; the current quarter hatched until complete), US
  non-financial corporate debt (Fed Z.1, quarterly) and euro-area bank loans to companies (ECB, monthly). The H.8
  non-bank series jumps ≈$210bn in Jan 2025, marked † as a likely reporting reclassification (our reading, not
  confirmed). Both chart cards have a table view.
- **The wall** (`src/data/refiWall.js`, static, reviewed 10 Dec 2026): one cell per asset class × region, kept to two
  lines — the size of the wall and the reading the market watches, with its perspective — and the gauges as icon
  counts. Hover the size for context; click a cell to open its facts, numbered source links coloured by tier (`[1·P]`
  PRIMARY, `R` SECONDARY-reliable, `U` SECONDARY-unverified), re-read date and gauges below. A cell's left bar takes the layer
  colour rule over its live gauges (red when a third or more are bearish, green when a third or more are all-clear and
  none bearish, amber otherwise; hand-entered rows shown, not counted). Where sources conflict (US spec-grade needs,
  DayOne's Johor loan, Oracle's Michigan financing) the cell says so rather than picking one.
- **Live gauges**: stress-layer indicators, filterable by region. Rows already on the Macro card (US HY and IG spreads,
  BIZD, alt managers, neoclouds, BDC and CoreWeave/Oracle hand-entry rows) keep counting towards their layers and
  signal 19. Of the rows added for this tab, two are **counted Layer 2 rows** (promoted 11 Dec 2026): **Euro
  high-yield OAS** (bearish at +100bp in 20 sessions, +75bp in 63 sessions or above 500bp; all-clear lower 4 weeks
  running) and **US bank CRE delinquency** (bearish at +20bp on the quarter or above 2.0%; all-clear lower two
  quarters running). Both rules were tightened on 11 Dec 2026: the 3-month leg catches a slow grind wider, and a
  single quarter's dip no longer counts as an all-clear. They
  change Layer 2's colour, count towards signal 19 and raise flip alerts. The rest are **Layer 1–2 detail** — shown
  on both tabs under their own fold, never counted, no flip alerts. All refi-row thresholds are this build's
  judgement, not the playbook spec's. To promote another, remove its `detail` flag in `src/data/macroLayers.js`.
- **Price tables** (US / Europe / Asia-Pacific) and a **report calendar** of the releases that revise the map (MBA,
  S&P, Fed SLOOS, Trepp, BDC 10-Ks, OECD, ADB, IMF, Fed and ECB stability reports, Bayes).

| New series (registry group `refi`) | Source | Tier |
|---|---|---|
| Euro HY OAS `BAMLHE00EHYIOAS`; Asia EM corporate OAS `BAMLEMRACRPIASIAOAS`; EM HY corporate OAS `BAMLEMHBHYCRPIOAS` | ICE BofA via FRED | PRIMARY (index data) |
| US bank CRE delinquency `DRCRELEXFACBS`; net % of banks tightening CRE standards `SUBLPDRCSN` (quarterly, `period: "Q"`) | Federal Reserve via FRED | PRIMARY |
| Debt outstanding: US bank CRE loans `CREACBM027SBOG`, US bank loans to non-depository financial institutions `LNFACBM027SBOG` (H.8, monthly); US non-financial corporate debt securities and loans `BCNSDODNS` (Z.1, quarterly) | Federal Reserve via FRED | PRIMARY |
| Euro-area MFI loans to non-financial corporations `BSI/M.U2.Y.U.A20.A.1.U2.2240.Z01.E` | ECB Data Portal | PRIMARY |
| Impact card: SOFR `SOFR`, 5y Treasury `DGS5`, US bank equity capital `QBPBSTLKTEQK` (FDIC, quarterly) (plus the Macro tab's 10y, 2y, Fed target range and Bund) | FRED (NY Fed, US Treasury) | PRIMARY |
| Baskets, equal weight in local currency: US office REITs (BXP VNO SLG), US CRE lenders (BXMT ARI STWD), KRE, European property (VNA.DE AT1.DE LEG.DE SBB-B.ST URW.PA LAND.L), European private-markets managers (ICG.L CVC.AS EQT.ST TKO.PA), Hong Kong property (0017 0012 0016 0101.HK), J-REITs (1343.T), Australian listed private credit (MXT.AX QRI.AX), data-centre landlords US (EQIX DLR) and Asia-Pacific (AJBU.SI DCRU.SI NXT.AX) | Yahoo Finance (Sina fallback for US names) | SECONDARY-reliable |

No new keys: FRED uses the existing `FRED_API_KEY`. The Yahoo tickers could not be checked from the build sandbox
(Yahoo refuses it); one that returns nothing drops out of its basket, which is then named in the row's source line.
Paid trackers (Trepp, PitchBook LCD, 9fin, Octus, MSCI Real Assets) have no free feed — their public summaries are
entered by hand in the map and the Layer 1–2 manual rows (Trepp CMBS delinquency is new: 7.73% Nov 2026).

Two fixes that came with it: `buildRequests` (`src/macroData.js`) now splits a source's ids into requests no larger
than the API's per-request cap — before, ids past the cap were dropped silently (Yahoo would have passed 100 with the
new tickers; the Sina US fallback, capped at 12, already had 22 candidates) — and quarterly FRED series read "Q3 26",
show the quarter-on-quarter change and go stale after 250 days rather than being flagged stale between releases.
A registry entry can now ask for a longer history than its frequency's default with `startDays` (the four
debt-outstanding series use 1,600 days so q/q runs from Q1 2023); it gets its own request.

## Countries (the 🌐 Countries tab)

Carson Investment Research's country ETF table, live: one US-listed ETF per country, **price return in USD** for
1D / week-to-date / month-to-date / quarter-to-date / year-to-date / 1 year / 3 years, each cell tinted green or red by its size within the
column (the 90th-percentile move gets the full shade), SPY ruled off as the benchmark row, and a *Number higher (of N)*
footer. Default view = Carson's 46, sorted by 1D. Two sub-tabs share the same table: **US-listed** (this, ETFs and
closed-end funds) and **For SG investors** (below: SGX, HKEX, TSE and LSE, with each fund's domicile).

- **Sort** by any column header (click again to reverse). **Filter** by region — Carson's labels plus *Asia-Pac ex
  Japan* (developed and emerging Asia-Pacific less Japan, with Vietnam); click several to combine them — by fund type,
  or with the find box (country, ticker, fund or issuer). **Group** by region (the line is the equal-weighted average of the
  region's core funds) or by country (core fund first, its variants under it). **vs SPY** turns every figure into
  percentage points against SPY over the same period; the footer then counts how many beat it.
- **Variants** (`funds` chips): small cap, large cap, low-cost (Franklin FTSE, JPMorgan BetaBuilders, Vanguard),
  FX-hedged, factor (value, dividend, earnings-weighted, JPX-Nikkei 400), equal-weight, onshore China A-shares, sector
  (China internet) and other-index funds. Picking a type brings each country's core fund along, marked *base*, to compare.
  Each variant's row says what sets it apart (*value*, *quality: ROE screen*, *¥ hedged to USD*, *FTSE index*…); hovering
  its name lists the index rules, its fee against the core fund's, assets and daily trading, one point per line.
- **Regional funds** (`regional` chip, and in *all*): world (ACWI, VT, ACWX, VXUS), developed ex-US (EFA, IEFA, VEA),
  global EM (EEM, IEMG, VWO, EMXC, EEMS, FRDM), Europe and the eurozone (VGK, IEUR, EZU, FEZ, HEDJ), Pacific (VPL,
  IPAC, EPP), Asia ex Japan (AAXJ, AIA), emerging Asia (EEMA, GMF), Latin America (ILF), Africa (AFK) and the Middle
  East (GULF, only while Yahoo prices it). Each sits in its region — three new ones, *Global*, *Dev. ex-US* and
  *Global EM*, plus the Carson regions — and EPP, EEMA and GMF also count as *Asia-Pac ex Japan*. No US-listed MENA or
  EM-EMEA fund is active (iShares' EEME closed; its frontier fund FM went into liquidation in 2025).
- **Bond funds** (`asset` chips: stocks / bonds / both; then `bond funds` chips by segment): 49 US-listed bond ETFs —
  Treasuries by maturity (SGOV, BIL, SHY, IEI, IEF, TLH, TLT, EDV, GOVT), TIPS, aggregate (AGG, BND, BNDW), IG and high-
  yield corporates, floating rate (USFR, FLOT, BKLN, SRLN, JAAA), agency MBS, munis, preferreds and convertibles,
  international developed (BNDX and IAGG hedged; BWX and IGOV unhedged) and EM debt (EMB, VWOB, PCY, CEMB, EMHY in USD;
  EMLC, LEMB, EBND in local currency; CBON onshore China). Each carries the region of its borrowers, so the region chips
  work on bonds too; with *both* on, **group by asset** keeps stocks and bonds apart.
- **Yield** (next to the fee): Yahoo's trailing-12-month distribution yield, for every row. The return columns are price
  only, so for bond funds the yield is the income they leave out.
- **Fee** (last column, faint): Yahoo's live net expense ratio where it returns one, otherwise the figure checked for
  this tab (Nov 2026, issuer page = PRIMARY, data site = SECONDARY). Hover for the fund, issuer, source and assets.
- **thin** = under $50m of assets or under $1m traded a day: wide spreads and a slow exit.
- **Closed-end funds** (`structure` chips: ETFs / CEFs / both — ETFs by default): 59 US CEFs — diversified equity (ADX,
  GAM, CET, USA, TY, GDV, RVT, ASG), option income (ETY, ETV, EOS, EXG, QQQX, SPXX, BDJ, CII), sector (BST, STK, HQH,
  THQ, PEO, KYN), multi-asset (BRW, Saba Capital — Boaz Weinstein's CEF-arbitrage fund), infrastructure and REITs (UTF, UTG, BUI, RQI, RNP), country and EM (MXF, IFN, TWN, JOF, GF, EMF) and
  credit: multi-sector (PDI, PDO, PTY, DSL, BIT, GOF), high yield, senior loans, CLO equity (OXLC, ECC), preferreds and
  convertibles, munis and EM debt. A **P/NAV** column appears with CEFs on: price ÷ NAV − 1 from Yahoo's daily NAV series
  (the `X…X` symbol, e.g. XPDIX), red for a premium. Where Yahoo has no daily NAV (CET, TY, SPXX…, and every SGX, HKEX
  and LSE closed-end fund in the SG view) it uses the last NAV in the accounts — equity ÷ shares at the newest balance
  sheet, via `/api/watch?kind=nav` — in italics, converted at live FX where the accounts are in another currency (PSH,
  HVPE, NBPE, FEML, VOF, BHMG report in dollars), grey when over 200 days old; hover for its date. A line under the title says all
  funds here are US-domiciled — for a Singapore investor, 30% withholding on dividends and US estate tax above US$60k of
  US assets combined — and links to the SG view. Each CEF's tooltip gives the US withholding to expect by segment
  (interest-related dividends under IRC §871(k) can be exempt; preferred, EM-debt and CLO-equity income generally not).
- **Valuation against its own history** (`P/E`, `P/NAV` and `RANGE` columns, `src/valuation.js`):
  - **P/E** (equity ETFs): Yahoo's fund P/E — the holdings' trailing 12-month earnings, weighted. It breaks often:
    18 Dec 2026, EWZ 0.2×, EPHE 0.4×, EEM 4.2× against IEMG 13.4×, VT 20.0× in the morning and 14.7× by the afternoon,
    and a third of country funds down 10%+ in two weeks with prices down a few percent. So each P/E is **checked
    against the last month-end**: P/E ÷ price backs out trailing earnings, and where the implied change since the
    month-end exceeds ±10% (an index's trailing earnings move a few percent a quarter), the month-end P/E moved with
    the price since is shown instead, marked **≈** in amber (EWU: 16.4× at end-Nov, price −3.4% → ≈15.9×, where Yahoo
    showed 12.6×, i.e. earnings +26%). Outside 5–100× with no month-end to fall back on: *n/a*. Hover for P/B where
    Yahoo has it, the check, and the P/E at the 52-week price high and low on today's earnings (approximate).
  - **RANGE**: lowest to highest over 3 years (else 1 year) — darker stretch = the last year, tick = average,
    dot = now; green = at least one standard deviation below the 1-year average, red = one above. Sorting it puts the
    cheapest against their own history first (z-score). Tooltips add 5- and 10-year averages and ranges.
    - CEFs: P/NAV from Yahoo's daily NAV series (1 year daily, 3 years weekly), with the discount on the days of the
      52-week price high and low (`/api/watch?kind=disc`).
    - ETFs: Yahoo keeps **no P/E history for funds** (its fundamentals timeseries has quarterly P/E for single stocks
      only, checked 18 Dec 2026). History comes from **World PE Ratio** (worldperatio.com): month-end P/E for 49 of
      the tab's ETFs (country core funds, FXI, NORW, EFA, EEM, VT, VGK, VPL, AAXJ, AFK, SPY, IWM), back to 1995 (SPY:
      1871). Its current figures equal Yahoo's (SPY 21.95 both), so it is an **archive of the same source**, not an
      independent check, and inherits its breaks; single-month glitches (25%+ off both neighbours, e.g. INDA Mar 2026
      12.3× between 23.4× and 21.4×) are dropped. The scheduled job reads up to 8 pages a run, each about weekly
      (`api/_wpr.js` → gm_kv `val_wpr`; robots.txt allows it), so a first full read takes about a day of runs; each
      page must still name the expected ETF or it is skipped. The job also records every equity ETF's P/E once a day,
      per US trading day (gm_kv `val_hist`), which extends the month-ends and covers funds World PE Ratio
      doesn't. A fund with neither gets a dashed bar: its 52-week price range at today's earnings.
- A fund Yahoo hasn't priced for 5+ days (closed, renamed, delisted) drops out of the table and is listed under
  *N not shown* — so closures show up without a code change. Egypt, Pakistan, Nigeria and Portugal funds are in the
  list on that basis; they appear only while they trade.

### For SG investors sub-tab (formerly Asia-listed)

Listed funds for a Singapore-based investor who is not a US person, **by exchange and by structure**: group by exchange
(the default) splits each into ETFs and CEFs — *SGX · ETFs*, *SGX · CEFs*, … *LSE · CEFs*. Every row carries its
**domicile** (ISIN prefix) after the exchange, coloured green (clean: IE, SG, HK, GG, JE), amber (size it: GB, LU) or
red (avoid: US, JP), with the tax in its tooltip; a **domicile** filter picks a tier. A note at the foot of the table gives the
rule (domicile, not listing, decides the tax) and the estate-tax answer — the US$60k (US) and £325k (UK) lines are **per
estate and cumulative, not per fund** — with a *tax by domicile* table behind a toggle (`src/data/domicile.js`).

- **LSE ETFs** (`src/data/londonFunds.js`): Irish UCITS funds on their USD lines, mostly accumulating — VWRA/VWRD,
  ISAC, IWDA, XDWD, WSML, CSPX, VUAA, VUSD, SPXS (swap-based S&P 500), CNDX, USSC, EIMI, VFEA, CPXJ, IJPA, VJPA, NDIA;
  bonds IB01, IBTA, CBU0, DTLA/IDTL, LQDA, IHYA, AGGU, VAGU, IEMB.
- **LSE closed-end funds** (79): UK-incorporated investment trusts (GB: SMT, FCIT, ALW, MNKS, JGGI, MYI, CTY, RCP, PNL, PCT,
  WWH, BRWM, TEM, FCSS, BGFD, HICL, UKW, PIN, HGT; Asia AAS, IAD, SDP, ATR, SOI, FAS, JAGI, PHI, SST; India ANII, AIE;
  China BGCG, JCGI; Japan JFJ, AJOT, BGS, NAVF; UK/global BNKR, AGT, CGT, LWDB, TMPL, MRCH; frontier BRFI, BRLA, BEMO;
  specialist IBT, BPCR, GRID, GSF, THRL) and offshore funds (GG/JE: PSH, HVPE, NBPE, INPP, TRIG, 3IN, FSFL, HFEL, FEML,
  VOF, RICA, BHMG, TFIF, SEQI, GCP, AAIF, IGC, YCA, GCL, SYNC, RTW, MNTN, CHRY, BSRT, CORD, SHIP, FAIR, VTA; Cayman: VEIL,
  tagged amber because its London depositary interests' UK-IHT situs is unsettled). A *specialist assets* CEF type
  covers physical uranium, ships, pharma royalties, battery storage and digital infrastructure. Yahoo has no daily NAV
  for them, so P/NAV uses the last reported
  one (above); the AIC (theaic.co.uk) has daily discounts.
- **SGX and HKEX closed-end vehicles**: S-REITs and business trusts (CICT, CLAR, MIT, Keppel DC, MLT, FLCT, MPACT, FCT,
  PLife, KIT, NetLink) and Link REIT.
- Yields (Countries tab `yld`, Watchlist `dy`, both from `/api/watch?kind=fund`): Yahoo's trailing yield is 100× too
  small for minor-unit quotes (GBp, ZAc, ILA) and is scaled up; where the dividend is in another currency than the quote
  (HSBC, Shell, BHP, Tencent, TSM and BABA ADRs, PSH) Yahoo's own `dividendYield` is used instead. That annualises the
  latest regular payment, so a payer with a large final dividend (HSBC, ~2.4% shown) reads low.

The Asia ETFs: 72 liquid, unleveraged equity and bond ETFs on **SGX, HKEX and TSE**, priced during Asian hours (Yahoo's delayed
intraday price during a session). Returns are in each fund's **trading currency** — the main counter (SGD, HKD, JPY,
or USD where that is the main line, e.g. N6M, O9P, S27, 2821); other counters are named in the row's tooltip. The same
controls as the US view, plus an **exchange** filter and **group by exchange** (the default). Equity: home-market
trackers (STI, Hang Seng, H-shares, TOPIX, Nikkei 225, JPX-Nikkei 400), S-REITs and J-REITs, Hang Seng TECH, China
A-shares (A50, CSI 300, SSE 50), US, world and Asia ex Japan trackers. Bonds: SGD government and corporate, Asian USD
credit (IG and high yield), pan-Asian local-currency government bonds, Chinese and HK government bonds, JGBs, world
government bonds (hedged and unhedged), ¥-hedged US Treasuries and corporates, HKD/USD money market. Codes were checked
by web search in Dec 2026; each row's tooltip shows Yahoo's own name for the fund so a changed code is caught, and an
unpriced code drops into *not shown*. Yahoo rarely returns fees for Asian listings, so fees appear where one was found
(Japanese fees before consumption tax; the "thin" test converts to USD at rough fixed rates).

| Item | Source | Tier |
|---|---|---|
| 3Y change | Yahoo 5-year weekly closes via `/api/watch?kind=long` (`longStats`; cumulative, not annualised; blank for funds under 3 years old; where Yahoo skipped the week three years back, the first bar within 7 days after; a fund new to a list is fetched at once; CDN 4 h, refreshed twice a day) | SECONDARY-reliable |
| Prices, 1D–1Y | Yahoo spark via `/api/watch?kind=quotes` (CDN 5 min; refreshed every 10 min while the tab is open) | SECONDARY-reliable |
| Fee (live), assets, volume, yield | Yahoo v7 quote via Gloomberg's proxy, `/api/watch?kind=fund` (`netExpenseRatio`, `netAssets`, `trailingAnnualDividendYield`) | SECONDARY-reliable |
| Fee (checked), fund list, index | `src/data/countryEtfs.js` | PRIMARY / SECONDARY per fund |
| CEF NAV (P/NAV) | Yahoo daily NAV series (`X…X` symbols) via `/api/watch?kind=quotes`; else the last reported NAV, stockholders' equity ÷ ordinary shares from Yahoo's fundamentals timeseries via `/api/watch?kind=nav` (CDN 4 h, refreshed twice a day), with live FX (`GBPUSD=X` etc.) | SECONDARY-reliable; the reported NAV lags (up to a year for annual reporters) |
| ETF P/E (and P/B) | Yahoo v7 quote via `/api/watch?kind=fund`; held back outside 5–100× | SECONDARY-unverified |
| ETF P/E history | World PE Ratio month-ends (`api/_wpr.js` → gm_kv `val_wpr`, each page about weekly; checked 18 Dec 2026), extended by this app's daily record (`api/alerts.js` → gm_kv `val_hist`); read by `/api/watch?kind=val` (CDN 4 h) | SECONDARY-unverified (same Yahoo figure) |
| CEF P/NAV history | Yahoo price and daily NAV series (1 year daily, 5 years weekly) via `/api/watch?kind=disc` (CDN 4 h) | SECONDARY-reliable |
| Domicile and its tax | `src/data/domicile.js`: IRS (nonresident estate tax, Form 706-NA), 26 USC §2105(d), HMRC IHT thresholds and IHTM47000; fund documents for 2821, N6M/O9P, HFEL, FSFL | PRIMARY (read via search) / SECONDARY |

Files: `src/components/countries/CountriesTab.jsx`, `src/data/countryEtfs.js` (US funds and bonds),
`src/data/usCefs.js` (US closed-end funds), `src/data/asiaEtfs.js` (Asia-listed), `src/data/londonFunds.js` (LSE),
`src/data/domicile.js` (domicile tax and the estate-tax note), `src/valuation.js` (P/E and P/NAV history, the month-end check), `api/_wpr.js` (World PE Ratio); the lists go to `/api/watch` in chunks of 100 symbols; week/month/quarter-to-date are computed
in `seriesStats` (`src/watchCalc.js`).

## Watchlist (the ◎ Watchlist tab)

Three pages: **Watchlist Names** (your names, below), **Watchlist Screen** (TOPIX 500, S&P 500 and ASX 200 screened
for resets with a change underway) and **Filings** — each has its own section.

**Watchlist Names** opens with a *Bottom line*: what your names follow and which moves that doesn't explain (see *How
Macro, Today and the Watchlist fit together*). *Daily checks* come next, seven questions answered from the board's own numbers
(unusual moves, which gauges moved — with a by-country line under your groups —, anything at my buy levels, anything
at sell or risk levels, unusual news flow, what reports in the next 3 weeks, one date per line, and anything to decide on the
Watchlist Screen), with the alerts under them (closed with ×). Then *What it means for my holdings*, folded, and
one row per name. The *Coming up* card runs 45 days, as the Macro calendar does. Names can be tracked as **invest**,
**gauge**, **factor** or **index** — a thesis or levels are optional — and put into **groups** that read as
equal-weighted baskets (each group's header row shows the basket's 1D / 1W / 1M / 3M / 6M / YTD and its move against the index).
The board groups names **by country** by default (Gloomberg's country for the company, else the listing's market;
names with neither go under *No country*); *group*, *follows* (what each name's shares have followed, as in the Bottom
line), *why tracked*, *sector* and *none* are one click away, and the find box matches a country too.

**Synced with Gloomberg** — the list *is* Gloomberg's: `watchlist` (read and written) plus `holdings` and the latest
`theses` row per ticker (read only), in the same Supabase project. Adding, editing or removing a watchlist name here
changes it in Gloomberg (same fields and rules as Gloomberg's own form: upper-case ticker, one row per ticker, a changed
reason or note is timestamped and logged to `watchlist_notes_log`). **Removing** is one click — the × at the end of a
row (it shows on hover; always on touch screens) or *× remove* at the top of an opened row — with no confirm box: an
undo button stays for 15 seconds, and *↺ removed* above the board keeps the last 30 days' removals in this browser to
put back later. Gloomberg deletes a name's notes history with the name, so that history is saved first and restored
with it. Holdings can't be removed here (that's Gloomberg's Portfolio). Changes
made in Gloomberg appear here on opening the tab, on returning to the window, or within 5 minutes. Holdings, theses,
quantities and costs are never written. This app's own per-name settings — why tracked, group, benchmark override,
local-language name, short names, custom news query, mute — live in `gm_kv` (`watch_meta`) and don't touch Gloomberg.

| Column / item | Source | Tier |
|---|---|---|
| Price, 1D / 1W / 1M / 3M / 6M / YTD (5 / 21 / 63 / 126 sessions), 1Y line, 52-week position, σ of today's move | Yahoo spark (`/api/watch?kind=quotes`, CDN 5 min); London pence converted to pounds; a bad print — a close more than 2× away from the closes on both sides (Yahoo had the TOPIX ETF at ¥37 for two days in March 2026) — is dropped, never the latest close (`src/priceClean.js`) | SECONDARY-reliable |
| vs IDX | the name's 1M change minus its home index's (TOPIX via the 1306.T ETF, STI, S&P 500, FTSE 100, CAC 40, DAX, Hang Seng, ASX 200, TSX…; `src/data/watchMarkets.js`), or a benchmark you set per name (e.g. `^SOX`) | SECONDARY-reliable |
| P/E (trailing, forward), P/B, yield, market cap, ADV, earnings date | Yahoo v7 quote **through Gloomberg's `yahoo-proxy` edge function**, which already handles Yahoo's cookie/crumb (CDN 4 h); yield trailing 12 months, corrected for minor-unit quotes, or Yahoo's annualised latest payment where the dividend is in another currency (see Countries) | SECONDARY-reliable |
| P/E 3Y (valuation history) and the opened row's VALUATION HISTORY table | Trailing P/E and P/B **rebuilt** over ~3½ years, since Yahoo keeps only five quarter-ends of a stock's P/E and no forward P/E history (checked 18 Dec 2026): weekly close ÷ the per-share figure in force that week — net income to common shareholders ÷ ordinary shares (each fiscal year, Yahoo's trailing 12 months, and any four consecutive quarters or two halves), or equity ÷ shares — in force from period end + 60 days (year) or + 45 days (quarter), converted from the accounts' currency at that week's rate. An ADR or unit difference (TSM × 5, Toyota ADR × 10) is found by comparing the latest rebuilt EPS with Yahoo's trailing EPS and applied when more than 35% off. The bar: 3-year low to high, last year shaded, average tick, dot = now, green/red at ≤ −1 / ≥ +1σ against the 1-year spread; sort = that z-score, cheapest first. The table: now, 1Y and 3Y average and range, and the ratio on the weeks of the 52-week price high and low. Reported earnings, so one-offs move it; a loss leaves no P/E; above 200× is left out. On the test set (MSFT, AAPL, NVDA, TSM, 7203.T, D05.SI, 9988.HK, SHEL.L) it sits within 2–12% (median) of Yahoo's own quarter-end P/E, 23% for DBS. Where Yahoo's P/B is more than 1.5× off the rebuilt one (ADRs: TSM 68.5× for 8.4×) the opened row shows the rebuilt one. `/api/watch?kind=phist` (12 stocks a call from the browser, CDN 12 h; `api/_phist.js`, `src/stockValuation.js`) | SECONDARY-reliable (Yahoo inputs, this app's arithmetic) |
| VALUATION HISTORY, further rows (opened row) | Chosen by kind of company, each with now, 1Y / 3Y average and range, and the figure at the 52-week price high and low. **Companies**: EV/EBITDA, EV/operating profit, FCF yield, dividends + buybacks as % of market cap; EV/sales where there is no operating profit. **Banks, insurers and other financials** (Yahoo has no EBITDA for them, and an exchange's EV is distorted by members' margin): P/tangible book, ROE, dividends + buybacks; a financial with EBITDA and net debt or cash within 25% of EV (Visa, SGX) reads as a company. **Real estate**: EV/EBITDA (EV/operating profit where Yahoo has none), dividends + buybacks; no FCF, as property purchases distort it. EV = price × shares + total debt (incl. leases) + minorities + preferred − cash and short-term investments, not net of listed stakes; market cap is scaled to Yahoo's where more than 10% off (ADRs, share classes: TSM 5.0, Berkshire B). Normalised EBITDA and operating income, as Yahoo's plain EBIT(DA) counts investment gains. Same dating and FX as the P/E; a figure older than 500 days is dropped. Green / red = 1σ cheaper / dearer than the 1-year average (reversed for FCF yield; ROE and payout are uncoloured). Amber *net debt N% of EV* from 35%: a finance arm (Toyota, Ford) inflates it. *dividends only* = Yahoo has no buyback line (Toyota, BHP). Against Yahoo's own quarter-end EV/EBITDA the median gap was 3–26% on 19 of 20 stocks that have one, 68% for Intel (22 Dec 2026); the hover gives it per name. Not available: forward EV/EBITDA and estimate revisions (Yahoo's estimates endpoint refuses the proxy) | SECONDARY-reliable (Yahoo inputs, this app's arithmetic) |
| Forward P/E history | Recorded once a UTC day by `api/alerts.js` from 18 Dec 2026 (gm_kv `watch_fpe`, private because it names the watchlist; read by `/api/watch?kind=fhist` with the app key) — the 1-year comparison fills in by Dec 2027 | SECONDARY-reliable |
| NET CASH (% of market cap) | Cash and short-term investments (cash alone where Yahoo has no short-term line) less total debt (incl. leases where reported), from the latest balance sheet Yahoo has — interim (quarter in Japan, the US, the UK; half-year in Australia and Hong Kong) when newer than the year-end — divided by Yahoo's market cap. Accounts in another currency (USD for BP and BHP, CNY for Tencent) are converted at the Macro tab's latest FX; Yahoo gives a pence-quoted stock's market cap in pounds. *debt* = net debt (hover for its size); — = a bank, insurer or other financial, a fund, or no data. Where Yahoo has no debt line for any period but the balance sheet exists (Nintendo), debt is taken as nil and the hover says so. Consolidated: a finance arm's borrowing counts as debt (carmakers). Balance sheets via `/api/radar?kind=bs`, refreshed daily (`src/netCash.js`) | SECONDARY-reliable |
| TO TARGET (your levels) | Gloomberg watchlist `alert_price` (buy at/below); thesis entry, Munger (buy), exit (sell), invalidation (risk); holding target (sell), stop (risk). Shown as the move the price needs to reach the nearest one — *−3.0% to buy* = must fall 3%, *+12% to exit* = 12% upside; *✓ buy* / *✓ exit* / *✗ stop* once there | your records |
| Results / ex-dividend dates | thesis `next_results_date` first, else Yahoo's earnings date (marked *est.*); Gloomberg `dividend_data` | your records / SECONDARY |
| TSE liquidity tier | Gloomberg `digest_companies` (.T names) | your records |
| News | Google News, English **and** the home-market language (`"full name" OR "short name"`, 7 days), plus this app's own feeds once a news tab has loaded them; only headlines that name the company | SECONDARY |

**Local-language news** — for Tokyo, Hong Kong, Taiwan, mainland China, Korea and Thailand listings the press writes
in another script, so the home-language search needs the local name (e.g. トヨタ自動車 / トヨタ). The first time the tab
opens, Haiku suggests local names and the short English names headlines use (OCBC, LVMH) in one call; they are marked
*AI-suggested — check* until you edit them, and a name you clear is never re-suggested.

**Alerts — no decision needed.** A level fires once when the price crosses it and re-arms only after the price moves 1%
back; a move of 3σ (your choice: 2.5–4σ) and at least 2% fires once a day; names you mute raise none. Dismiss with ×.
Levels in another currency from the quote, or more than 20× away from the price (pence vs pounds, a split), are shown,
flagged and never alerted. The scheduled server check (`api/alerts.js`, same schedule as the macro alerts) runs the same
rules (`src/watchCalc.js`, `src/watchRows.js`) and pushes to Telegram what you tick on the tab (default: level
crossings on, big moves off). Server state: `gm_kv` `watch_alert_state`; history: `gm_alerts` with `kind = 'watch'`.

**Unusual news flow** = at least 3 headlines in 24 hours and 2.5× the usual daily rate of the six days before. Google
returns at most 100 items, and at that cap it returns a sample spread over the week rather than the newest 100
(checked 25 Nov 2026), so names that hit it can't be measured: they're listed apart as "100+ a week, not measured" and
never called unusual. On every Daily checks row, *+N more* opens the full list.

**Setup** — nothing new: it uses `SUPABASE_SECRET_KEY` and `GM_APP_KEY` (enter the key once, in Macro → Setup or on
the tab). Optional: `GLOOMBERG_USER_ID` in Vercel; without it the server takes the single user id found on Gloomberg's
rows and refuses to write if it finds more than one.

**Filings** — what these companies have announced is on the Filings tab (next section but one).

### Watchlist Screen (Watchlist → Watchlist Screen)

Screens **TOPIX 500, S&P 500 and S&P/ASX 200** (≈1,200 names) for stocks where bad news is already in the price *and*
something at the company has changed. A name is a **candidate** only when four gates line up; the board groups names
into candidates, watching (one gate open — the row says which), traps and trim prompts. Thresholds live in one place,
`RADAR_RULES` in `src/radarCalc.js`.

| Gate | Test | Data |
|---|---|---|
| 1 Pool | Within 5% of the 52-week low, **or** ≥30% below the high and in the bottom quarter of the 52-week range — **and** ≥5pp behind the home index over 3 months (or ≥10pp over 6). The last part keeps market-wide falls out. | Yahoo daily closes |
| 2 Change | 12 months of headlines per pool name (English; plus Japanese for Tokyo names, searched under JPX's own Japanese name) tagged by Haiku into dated events: CEO, CFO, board, activist/shareholder, takeover, strategy, capital, policy, insider, guidance, results, legal, accounting — each ▲/▼ and materiality 1–3. Net positive (materiality × recency: 1 to 90 days, ¾ to 180, ½ to 365) and **confirmed** = a company release/newswire or 2+ outlets. | Google News (SECONDARY) |
| 3 Macro | The sector's driver in the Macro tab's own series (e.g. USD/JPY ↑ for Japanese exporters, JGB 10y ↑ for Japanese banks, Brent for energy, DCE iron ore for ASX materials) must not be *worsening* (still against the stock over both 1 and 3 months). Defaults by sector are in `src/data/radarExposures.js` — conventional sensitivities, not measured betas; set a name's own drivers in its row. | Macro tab series |
| 4 Balance sheet | Net-cash names show **cash N%** — net cash as a share of market cap, worked out as on Watchlist Names. Otherwise net debt (latest balance sheet, interim when newer) ≤ 4× the last full year's EBITDA (amber above 3×), EBITDA positive, operating cash flow ≥ 50% of operating profit over 3 years; amber when the share count rose 10%+ in 3 years. n/a for banks, insurers and brokers. Consolidated figures: groups with a finance arm (carmakers, equipment lenders) carry its debt — check those by hand. | Yahoo fundamentals timeseries |

- **Rule 10 at stock level** — results or guidance tagged ▲ whose 2-session move (event day and the next) trails the index
  by 2pp or more become a ▼ event ("good news failed to lift"); a ▼ that beats the index by 2pp is a ▲ bottoming marker.
- **Stress regime** — when two or more of the Macro tab's Stress layers 1–3 are red, a candidate needs two confirmed
  positive changes instead of one.
- **Decisions** — at most 5 candidates are put forward at once; each gets a decision within 14 days of first being
  flagged: **+ watchlist** (adds it to Gloomberg with the change events as the reason and, for Tokyo names, JPX's Japanese
  name for the local-language news search), **watch** (what you are waiting for and a review date — required) or
  **pass** (reason required). An overdue decision or a passed review date shows red, and in Watchlist Names' Daily checks
  (the seventh question, read from the radar's last run). **⧉ copy note header** copies the opening fields of the
  deep-dive template filled from the radar, with a dated timeline of the change events and their sources.
- **Trim prompts** — your held or watchlist names in the top 10% of their 52-week range with a net negative change or a
  failed Rule-10 reaction.
- **Your lists** (a row's *Lists* line) — **→ watching** keeps a name on watching even after it leaves the pool (it still
  moves up to candidate by itself if all four gates pass); **→ traps** keeps it on traps whatever the gates say; **gates
  decide** hands it back; **× remove** takes it off every list, with an optional reason. A removed name is still scanned
  and comes back by itself, marked *back*, when a new change of materiality 2+ is dated after the day you removed it;
  the *removed* view lists the rest, each with *restore*. Chips read *WATCHING · YOU* / *TRAP · YOU* for your choices,
  and the tip says what the gates alone would say. The find box also searches every index name not on the radar
  (English names for Tokyo listings are fetched from Yahoo the first time you search) and puts one on a list directly.
- **Change weights** (header chips) — each event scores materiality (1–3) × recency × a weight for its kind and
  direction. *as built*: every kind counts the same, repeats in full. *evidence*: activist stakes, insider buying,
  buybacks, outsider CEOs and restructuring count more, takeover news less (priced on the day); accounting problems,
  equity raises and abrupt CFO exits weigh most on the downside. *reform JP*: Tokyo names tilted to the TSE reform
  agenda (activists, buybacks and cross-shareholding sales, boards, cost-of-capital plans, parent–subsidiary buyouts),
  evidence-weighted elsewhere. *turnaround*: new CEO/CFO, restructuring and the first results that show it working.
  All but *as built* count repeats of one kind of event at ½, ¼ …. The weights are `WEIGHT_PRESETS` in
  `src/radarCalc.js`; a row's timeline shows each event's score, and the hover shows the sum.
- **Liquidity** — average daily value traded in USD; under USD 5m a day is flagged *thin* (higher hurdle, smaller size).
- **Runs only while the view is open**: prices for every name (CDN 1 h; ≈20 s cold), valuations for pool names, then the
  change scan — 40 names a run, deepest resets first, each re-scanned after 7 days (*scan next 40* runs more) — then
  balance sheets for names with a change and daily closes for Rule 10.

| Item | Source | Tier |
|---|---|---|
| Japan universe — TOPIX Core30 + Large70 + Mid400, Japanese name, TSE 33 sector | JPX TOPIX weight file (`topixweight_j.csv`, monthly) | PRIMARY |
| US universe — S&P 500, GICS sector and sub-industry, CIK | Wikipedia, *List of S&P 500 companies* (iShares' IVV file returned a web page when checked, 7 Dec 2026) | SECONDARY-reliable |
| Australia universe — S&P/ASX 200, GICS sector | iShares Core S&P/ASX 200 ETF (IOZ) holdings CSV; fallback Wikipedia's S&P/ASX 200 table | PRIMARY (fund holdings) / SECONDARY |
| Prices, 52-week range, 1/3/6/12-month changes | Yahoo spark via `/api/radar?kind=screen` (a close more than 2× away from the closes either side is dropped as a bad print — Yahoo had 1306.T at ¥37 for two days in March 2026) | SECONDARY-reliable |
| English name, ADV, P/E, P/B | Yahoo v7 via Gloomberg's proxy (`/api/watch?kind=fund`) | SECONDARY-reliable |
| Debt, cash, EBITDA, OP, OCF, shares (annual); debt and cash (latest interim) | Yahoo fundamentals timeseries (`/api/radar?kind=bs`, 24 h), loaded for every name on the screen; a failing balance sheet makes a trap only for a name with a change | SECONDARY-reliable |
| Change events | Google News (`/api/radar?kind=changes`, 6 h), tagged by Haiku | SECONDARY — confirm in the company's own filing |

State — change events, decisions, the drivers you set, the date each name was first flagged, your list moves and
removals, and the weighting preset — is saved in Supabase
(`gm_kv` key `radar_state`, through the app key) and in the browser; without the key it stays in the browser. No new
keys or tables. **Not yet covered** (next phase): primary filings (SEC 8-K 5.02, 13D and Form 4; EDINET large-
shareholding reports; TDnet), consensus revisions (Koyfin paste-ins), Telegram alerts and a hit-rate log.

Files: `api/radar.js` (endpoint), `api/_universe.js` (constituent parsers), `src/radarCalc.js` (gates, tiers — pure),
`src/radarMonitor.js` (hook), `src/radarSummary.js` (bottom lines), `src/data/radarExposures.js` (sector drivers), UI in
`src/components/watch/RadarView.jsx`, `RadarBoard.jsx`, `RadarDetail.jsx`.

Files: `api/watch.js` (endpoint), `api/_watchlist.js` (Gloomberg reads/writes, valuations), `api/_links.js` and
`src/watchLinks.js` (what each name follows), `src/watchMonitor.js` (hook), `src/watchRows.js`, `src/watchCalc.js`,
`src/linksView.js` (bottom line), `src/watchSummary.js` (daily checks), `src/data/watchMarkets.js`, UI in `src/components/watch/`.

**Valuations and quotes** come from Yahoo through Gloomberg's `yahoo-proxy` (`api/_relay.js`). The relay keeps one Yahoo
session per region and can be refused in one while the others work, so a refusal is asked again through two more regions;
quotes in briefs fall back to the Macro page's price source.

### Results check — Rule 10 for every name

Good results that don't lift the shares are a red flag: the stock may be over-owned, or the good news already priced.
The card under the names board applies that to every company you hold or watch, Singapore included, over the last 125
days; a coloured **R10** marks the name in the board and Today lists the flags.

| Step | How | Limits |
|---|---|---|
| Date and direction | Press headlines from Google News, in English and the home language, that have the company as their subject. Guidance raised or cut counts 2, a beat or miss 1.5, profit up or down on the year 1 | There is no free consensus feed for these markets, so "good" can mean *up on the year*, not *above expectations*; each row says which. SECONDARY sources: open the story before acting |
| What the shares did | The close before the results to the close of the session after, against the home index over the same sessions (Yahoo) | An evening release is dated by its first day of coverage |
| Verdict | *failed to lift*: 2pp or more behind the index · *didn't rise*: the shares were flat or down · *lifted* · *bad, shrugged off*: bad results, 2pp or more ahead, a bottoming marker | 2pp is the Watchlist Screen's own threshold |
| Peers | Sectors with two or more good reports, and how many failed | Only your own names are counted |

Logic: `src/resultsCheck.js`. Fetch: `GET /api/watch?kind=results&names=…` (`api/_results.js`, cached 6 hours). View:
`src/components/watch/ResultsCheck.jsx`.

## Filings (Watchlist → Filings)

Two views. **Your names · all markets** (the default) lists what the companies you hold or watch have announced in the
last 60 days; it needs the app key, since the names come from Gloomberg. **All US companies · SEC** is the market-wide
EDGAR list with its AI briefing, as before.

| Market | Where the list comes from | Shown as |
|---|---|---|
| US names and ADRs | SEC EDGAR's company feed; 8-K item numbers put into words; prospectus supplements, Form 4s and correspondence left out; big banks, whose prospectuses fill the feed, are asked for their 8-Ks, 10-Qs and 10-Ks by name. A foreign issuer's 6-K doesn't say what is in it, so the search below fills in the headlines. A ticker EDGAR doesn't know (most over-the-counter ADRs) falls back to the search below | filing · PRIMARY |
| Tokyo | TDnet documents, listed through a public mirror of its index (`webapi.yanoshin.jp`); titles translated by machine, original on hover | filing · PRIMARY |
| Hong Kong | HKEXnews title search; daily buyback notices are folded into one a week | filing · PRIMARY |
| Singapore, London, Australia, Canada, Europe, the rest of Asia | No free per-company feed, so Google News searches (English and the home language) for results, guidance, deals, capital raisings, dividends, buybacks and management changes. Kept only where the company is the subject of the headline (so some real announcements are missed); commentary, price-target and stock-tip pieces are dropped | release (exchange site or newswire) · SECONDARY-reliable, or press · SECONDARY-unverified |

Each item gets a type; *could matter* (the default) shows guidance, results, deals, capital raisings, management changes
and dividends, and *all types* adds buybacks, stake notices and meetings. For the searched markets an empty row means
nothing was found, not that nothing was filed: *official pages* lists every name with a link to its exchange or regulator.

Fetch: `GET /api/watch?kind=filings&names=[[ticker, name, local, short, [aliases]], …]` (up to 8 names a call, public
market data, cached 30 min; `api/_filings.js`). Parsing and wording: `src/filings.js`. View:
`src/components/FilingsNames.jsx`; results are kept in the browser and re-read when over an hour old.

## What counts as a headline

`src/headlineJunk.js` keeps out what the feeds list as stories but aren't: section and front pages ("Bloomberg Europe",
"Reuters | Breaking International News & Views"), quote, index and author pages, log-in walls, and spam such as daily gold-price
posts. A title is a page when nothing is left of it after the outlet's own name and words like "news", "markets" and "latest"
are taken away, so a short real headline ("Economics of AI") stays. The check runs before a feed's item limit, so the next real
story takes the slot. News on your names uses the page half of it, so pages no longer count towards "unusual news flow".

## Keeping within Vercel's Hobby usage limits

The app was paused once (December 2026) for exceeding a Hobby-plan usage limit. What keeps function use down:

| Where | What | Effect |
|---|---|---|
| `api/rss.js` | Successful answers cached at Vercel's CDN (`s-maxage=900, stale-while-revalidate=1800`); failures never cached | repeat loads of a feed within 15 min run no function |
| `api/rss.js` + `src/rssBatch.js` | Batch mode `?urls=a\|b\|…` (≤12 feeds per call); the news board's feeds go out in sorted, stable batches | a full news load: ≈23 calls for 266 feeds |
| `feedsFor` in `src/useNews.js` | Feeds load when a page needs them: Breaking, Intel, Opinions and Markets read all of them, Today and Macro only the outlets its headlines come from (`MACRO_SOURCES`), the other pages none | opening Today: 6–7 feed calls instead of ≈27 |
| `src/rssBatch.js` `batchedText` | Calls made in the same moment (speaker tracker, evidence queries) coalesced into batches | 28 speaker feeds every 30 min → 3 calls |
| `api/rss.js` `trimFeed` | Feeds cut to their first 60 items and stripped of `<content:encoded>` | less data transferred; article pages pass through |
| `src/watchMonitor.js`, `CountriesTab.jsx` | Timers skip while the page is hidden and catch up on return; Watchlist list re-read every 15 min (was 5) | an idle tab or phone makes no calls |
| `src/watchMonitor.js`, `api/_links.js` | What each name follows is asked for once a week and kept in the browser; the answer is dated to the last complete week and cached at the CDN | one call a week per device |
| `src/macroMonitor.js` | Settings/alerts sync every 30 min (was 10) and on return to the tab; market data still every 10 min while visible | |
| `supabase/alerts-schedule.sql` | The scheduled alert check runs on Vercel, called 8 times a weekday and 4 times a weekend day; measured at about 2.4 s of processor time a run on 24 Dec 2026, the rest is waiting for sources | about 8 minutes of processor time a month |

## Macro monitor (Macro → Monitor; its alerts are on Today)

Tracks the signals from the Bear-Market Playbook (rev 54, 20 Nov 2026): a signals board with the
playbook's thresholds, actions and "no action unless" guards; the four yield scenarios with your
weights; Fed and ECB rates, meetings, blackout/quiet periods and market-implied paths (with paste-in
boxes for your own source); rates, credit, FX and commodity tiles (incl. China steel and iron-ore
futures); a dated catalyst calendar with Rule-10 checks on data releases; in-app alerts; Telegram push
alerts from a scheduled server check; and a decision log.

The page opens with its conclusion (see *How Macro, Today and the Watchlist fit together*). *The detail* card under it has one row
per block of cards, each with its answer: *Fed, ECB, BoJ* · *Inflation* · *All prices* · *Early warnings* (the
stress layers) · *Commodities* · *Playbook* (the triggers, scorecard, scenario odds and AI read) · *Calendar* (with the
related headlines) · *Setup* (Telegram, the app key, keys in Vercel, Source health). A tap opens the cards described below.

**Prices & inflation** (`src/pricesView.js`, card `components/macro/PricesCard.jsx`) is the second card on Macro and is always
open: 19 commodities (energy, metals, food) with a trend line and their one-month, three-month and one-year moves, then US CPI
by component — the yearly rate now and about three and six months earlier, with a two-year line. BLS did not collect October
2025, so October 2026 has no yearly rate and a column that would land on it uses September. Its links open the full
*Commodities* and *Inflation* cards in *The detail*.

**Data** — one serverless function, `api/macro.js`, fetches every source:

| Source | What | Tier | Key |
|---|---|---|---|
| US Treasury | nominal and real par yield curves | PRIMARY | none |
| FRED (St. Louis Fed) | term premium, credit spreads, CPI/PCE, policy rates, fallbacks; jobs, spending, housing, orders and bank loans for the conclusions | PRIMARY | `FRED_API_KEY` |
| ECB Data Portal | deposit rate, €STR, monthly 10y yields (OAT–Bund, BTP–Bund) | PRIMARY | none |
| Bundesbank | daily Bund 10y | PRIMARY | none |
| Japan MoF | JGB yields | PRIMARY | none |
| Yahoo Finance | futures, FX, indices, ETFs (batched 20 symbols a request; see below) | SECONDARY-reliable | none |
| Sina Finance (global futures, US stocks) | fallbacks for Yahoo: COMEX/NYMEX/ICE/CBOT/LME futures; S&P 500, Nasdaq, HYG, ORCL, CRWV, RSP/SPY, MP, REMX | SECONDARY-unverified | none |
| ECB reference rates | fallback for every FX row, the SGD crosses, and DXY rebuilt with ICE's formula | PRIMARY | none |
| Central banks' own feeds | same-day policy rates: Bank of Canada Valet (V39079), BCB SGS 432, BoE database (IUDBEDR), RBA table F1.1 (FIRMMCRTD), Norges Bank (KPRA), Riksbank SWEA (SECBREPOEFF) | PRIMARY | none |
| BIS (WS_CBPOL) | policy rates of the ten other central banks and the BoJ, from its bulk file (`data.bis.org`, rebuilt every few days; its query service was answering 503 to every request in December 2026 and is now the backup): RBNZ, SNB, BoK, and back-up for the six above | PRIMARY | none |
| Central Bank Watch | market-implied Fed/ECB/BoJ meeting paths; BoE, RBA, RBNZ, SNB pricing for the other banks | SECONDARY-unverified | none |
| BLS | CPI items (core-services breadth), aggregates, PPI, average gasoline price | PRIMARY | `BLS_API_KEY` |
| Eurostat | euro-area and country HICP (ECOICOP ver.2, `prc_hicp_minr`) | PRIMARY | none |
| GIE AGSI+ | EU gas storage and its 5-year same-day average | PRIMARY | `GIE_API_KEY` (optional, higher limits) |
| FAO | Food Price Index and sub-indices | PRIMARY | none |
| Sina Finance | SHFE rebar and HRC, DCE iron ore and coking coal (main contracts, daily) | SECONDARY-unverified | none |
| Atlanta Fed Market Probability Tracker | SOFR-options distribution of the policy rate by 3-month window | PRIMARY (model) | none |
| The central banks' own feeds (Fed, ECB, BoJ, BoE, BoC, RBNZ, Riksbank, Norges Bank); the BIS's list of speeches; Google News | speeches, testimony, statements, minutes, interviews (incl. German, French, Italian, Spanish and Japanese press) | PRIMARY / SECONDARY | none |

**Setup** — free keys, added in Vercel → this project → Settings → Environment Variables
(tick Production, Preview and Development), then Deployments → latest → ⋯ → Redeploy:

| Variable | Register at | Needed for |
|---|---|---|
| `FRED_API_KEY` | https://fredaccount.stlouisfed.org → My Account → API Keys | term premium, credit spreads, PCE, alternative cores, IMF commodities, fallbacks |
| `BLS_API_KEY` | https://data.bls.gov/registrationEngine/ (key arrives by email; click to activate) | CPI items and breadth, PPI, gasoline base effects — BLS refuses keyless calls from shared server IPs |
| `GIE_API_KEY` | https://agsi.gie.eu → register → key in your account profile | optional: higher rate limits for gas storage |

No BEA key is needed: PCE series come through FRED.

**Central-bank tracker and Macro read** use the app's existing `ANTHROPIC_KEY`. Every 30 minutes while the
page is open, new items (at most 40 per run, a handful once the first runs have caught up) are read by Haiku in batches of
10: is it about policy, who speaks, stance −2..+2, what they said in one line, a quote, and questions left unanswered in
interviews. The quote must appear word for word in the source and every figure in the line must be there too, or it is
dropped. Banks' own texts and trusted reports naming an official are read first, then up to 8 a run from other outlets for
remarks no better source has; the ten other banks keep 12 of the 40 places. What was read is kept on the device for 120 days. Evidence reads for signals 1, 6, 9 and 15 refresh every
6 hours and are never applied without your click. The Macro read is written on demand by the brief model
chosen in the header, from a digest of the page's own numbers.

**Reading the page** — the AI read is optional and folded. Every row name, card title and
small-caps label has a hover (tap on a phone) explanation from `src/data/macroGlossary.js`, so the page
itself carries little explanatory text. The signals board is titled *Playbook triggers* and is grouped by the
position each signal changes (`DECISIONS` / `TRADES` in `src/data/macroSignals.js`, verdicts in
`src/macroDecisions.js`): a verdict line (what is met and where, what is partly met, your calls by the date they get
decided), then **Long US bonds** and **Equity risk** — each with a ▲ side (add) and a ▼ side (cut or hold off), the
trade written out and a verdict chip (*wait*, *add the first third*, *buy in thirds*, *hold off*; *hold*, *cut
further*, *deploy next tranche*, *mixed*) — then **Specific trades** (energy → oil users, France as one OAT–Bund range
with the 100bp and 200bp lines, China supply chain, AI hardware / Korea–Taiwan EM, USD cash). Every row shows now and
the distance still to go; a click opens the test, the "no action unless" guard, the source and your controls.
Rule 10 (#17) is met when good news *fails* to lift the market, so it sits on the equity ▼ side, and a bottom needs it
quiet. The board names signals in words (each has a `short` name: "term premium", "credit stress"); the playbook number
shows when a row is opened. Signal numbers and ids are unchanged, so alerts, Telegram and the decision log keep their
history. In the central-bank odds tables a row's detail sits on its date (dotted underline: hover, or tap on a phone).

**Stress layers** (Market Stress Monitor spec v1.0, 27 Nov 2026, from playbook rev 55) — a card under the triggers board:
six layers ranked by lead time (L1 AI credit · L2 private credit and lenders · L3 price of money 6–9 months out · L4 AI
demand · L5 market internals · L6 event risk). Each indicator reads *bearish*, *neutral* or *all-clear* by the spec's
rules (thresholds illustrative); a layer is red when a third or more of its live indicators are bearish, green when a
third or more are all-clear and none bearish, amber otherwise — stale, no-data and hand-entered rows are left out of the
count and shown beside it. A layer opens to its indicators (reading, 6-month line, status, both rules in words); CPI
components sit under L3 as detail and don't change its colour; the readings with no free feed (CoreWeave bond and CDS,
GPU rents, advance rates, BDC tenders, DRAM, Korea/Taiwan data and others) are listed with the spec's 27 Nov baseline
and source tier, to be entered by hand in Phase B. L6 reads the board's own signals (truce, refunding, France, oil)
until the news classifier arrives (Phase D). The spec's three portfolio rules are board signals with alerts, Telegram
and the decision log like any other: **19** AI & private-credit stress cluster (≥3 Layer 1–2 indicators bearish within
30 days → equity ▼, *cut further*), **20** money all-clear + AI all-clear within 14 days (→ equity ▲, *add first
tranche*) and **21** capex held on the Q4 calls + a lower low on less fear (→ equity ▲, *deploy next tranche*).
"Within N days" is read from the data (each rule re-run on the series as they stood on each session of the window), so
the browser and the server check agree without stored history. Deliberate readings of the spec, all in
`src/data/macroLayers.js`: signal 20's Layer 3 leg counts only the spec's named examples (Fed done, broad dollar off
its peak, core CPI/PCE ≤0.2% twice) — any L3 all-clear would let the 2.0–2.4% breakeven band satisfy it on its own;
"lower low on less fear" reuses signal 16's calmer-lows test; stale = no reading in 10 days (daily), 21 (weekly), 100
(monthly). Alerts: a layer turning red or green (WATCH), a daily-data indicator flipping (INFO), and a **fortification
check** (WATCH) when signal 20 or 21 has been met for 7 days with no decision logged against it. Logic:
`src/macroLayers.js`; card: `components/macro/StressLayers.jsx`. The new *AI & private credit* panel shows the
neocloud basket (CRWV NBIS IREN APLD CIFR WULF HUT CORZ) and alt-manager basket (OWL APO ARES BX KKR) — equal weight,
rebalanced daily, 100 at the start of the window — with BIZD, BIZD ÷ S&P and the SOX; members sit behind buttons.
Claims (`IC4WSA`), average hourly earnings (`CES0500000003`) and the Fed's broad dollar (`DTWEXBGS`) come from FRED;
airline fares, electricity and gasoline CPI from BLS. No new keys.

**What it means for my holdings** — a card on Watchlist Names, folded to its verdict (app key needed), that maps each holding to the
market driver it depends on: the 10-year yield and credit spreads for REITs, USD/JPY for Japanese exporters, Brent for
energy, the SOX for chips, and so on,
by its sector, country and asset type in Gloomberg (`src/holdingExposure.js`). For each driver it shows the 1- and
3-month move, whether that helps or hurts the holdings under it, and the playbook triggers that move the same driver.
*By holding* turns the same facts round. Exposures are ranked by the share of invested money behind them. The weights come
from Gloomberg's latest daily snapshot (`holding_snapshots`, in SGD, cash left out) and are worked out on the server, so only
percentages reach the browser, never quantities or amounts. The card also shows how concentrated the holdings are, and flags
a position above the `suggested_max_weight_pct` in its thesis. Without a snapshot it goes back to counting holdings.
A holding with no sector or type in Gloomberg shows as having no clear driver. The mapping is this app's own assumption,
not a measured beta: for measured links, see the page's Bottom line. Card: `components/watch/HoldingsImpact.jsx`.

**Signal scorecard** — a card under the stress layers that asks whether past signals turned out right. Each automatic
signal has a target series and a direction it should lead to (`EXPECT` in `src/signalScore.js`), judged 1 week, 1 month
and 3 months later (5 / 21 / 63 sessions; the verdict uses 1 month) against that series' usual move over the same time.
Two sources, kept apart: **since launch** — the alerts this app actually raised (from 27 Nov 2026, `GET
/api/store?kind=signals`) — and **past year** — today's rules re-run on each session of the 13 months of data already
loaded. Under 5 cases it says *too few to judge*; 5–9 is only a lean. Read the past-year column with care: the
thresholds were written in November 2026 with that year in view, and the Brent curve is rebuilt from today's far
contract. Card: `components/macro/SignalScorecard.jsx`.

**Same conventions as the Watchlist** — the conclusion first, then the detail behind it. Alerts use the
same row on Today and the Watchlist (`components/macro/AlertRow.jsx`): ACT alerts ask what you did for the decision log; WATCH and
INFO close with ×. **Colours for moves** are one rule on both pages (`macroStyles.js`, key in each header): prices —
equities, commodities, FX — green up / red down; yields, spreads, volatility and ratios grey; an unusual move bold on
an amber tint. Explanations sit behind the ⓘ or a tap-able tip rather than in subtitles; a selected chip is black, red
is kept for alerts and actions; a zero move reads ±.

**Data-feed failures** raise no alert. *The detail* card on Macro and the alerts card on Today show them beside the refresh time ("2 of 18 feeds down: …"), and
Source health, under *Setup*, has the detail. Outage alerts stored before 24 Dec 2026 are hidden, not deleted.

**Text size** — nothing on any tab is under 10px: `MIN_FS` in `macroStyles.js` holds that under the header's compact
setting too. Tables choose their columns from the card's own width (`layoutFor` in `SeriesTable.jsx`).

**Why Yahoo tiles went blank (fixed 23 Nov 2026)** — Yahoo throttles per IP *and* User-Agent. The adapter sent a stock
Chrome User-Agent from Vercel's shared AWS IPs, one request per symbol: tested from the build sandbox, the Chrome string
got HTTP 429 while the app's own User-Agent got 200 in the same second. It now identifies itself as the app, asks for 20
symbols per request (≈4 requests a refresh), retries once, and stops for the run if Yahoo still refuses. Every Yahoo tile
except TTF, API2 coal, US HRC, rice, sugar, cattle, Lynas, China Northern RE, MOVE, Russell 2000 and SGD/TWD also has a
non-Yahoo fallback (*). A source wins only with a usable history (≥20 daily points), and a daily series with no new
observation in 21 days is marked *stale* (Yahoo's API2 coal ticker last traded 26 Dec 2025).

**FRED's limit** — 120 requests a minute ([its API errors page](https://fred.stlouisfed.org/docs/api/fred/errors.html), read
29 Dec 2026). A refresh asks for about 45 series, or 110 when BLS is down and its items fall back to FRED, and Vercel's CDN
keeps the answers for an hour. A new release starts with an empty CDN, so two devices opening it together can reach the limit
(on 29 Dec 2026 FRED refused every request for about a minute after a release; the cause was not confirmed). The app then
stops asking at once, and the CDN keeps that short answer for a minute instead of an hour; the next refresh fills the gaps.

**FX** — the SGD crosses (SGD/USD, EUR, GBP, JPY, CNY, HKD, AUD, MYR, THB, IDR, PHP, INR, KRW, TWD; units per 1 SGD) and the
Asia oil importers sit behind their own buttons on the FX card.

**The ten other central banks** — BCB, RBNZ, BoC, BoE, MAS and RBA, plus Norges Bank, Riksbank, SNB and Bank of Korea, on
the Central banks card (above). An opened row adds the currency's month against USD, why the bank has led past cycles
(dated precedents) and its latest headlines (Google News, local language where its press is, filtered for relevance).
**To top up by hand** in `src/data/bankDates.js`: the MAS's decisions (it steers a currency band, so no feed carries them;
from 1 February 2027 without January's entry the row says how old it is and leaves the counts) and the decision days of the
BoC, Norges Bank, Riksbank and BCB. For alerts and the Macro read, flags: a *turn* (first hike after cuts or the reverse, ≤120 days old), a move after ≥9 months on hold, a
hiking/cutting *cluster* (≥3 banks in 90 days), lead banks *diverging* from Fed pricing, and a ≥5% monthly currency move.
New moves and clusters raise alerts (pushed to Telegram from the server check); the Macro read carries a one-line summary.
Logic: `src/macroLeadBanks.js`; registry: `src/data/macroLeadBanks.js`. If the BIS file changes shape, Source health shows
the error and the card falls back to Central Bank Watch rates; the BoJ's falls back to its typed-in decisions.
The BIS rebuilds its file every few days, so a decision could take a week or more to show; six banks (BoC, BCB, BoE, RBA,
Norges Bank, Riksbank) are therefore also read from their own data APIs (source `cbr` in `api/macro.js`, cached 30 min).
Those entries carry `freshest: 2` in `src/data/macroSeries.js`: both feeds are fetched and the one with the later reading
wins, so a decision shows the same day and the BIS takes over (row marked *) if a bank's feed breaks or goes stale. The
RBNZ, SNB and Bank of Korea have no keyless same-day API and stay on the BIS. The six feeds' formats are from their public
documentation; they can't be opened from the build sandbox, only checked on the live site.

**Every meeting** — the detail behind the first step, one card each for the Fed, the ECB and the Bank of Japan: policy rate, next decision (BoJ dates from boj.or.jp,
PRIMARY), the market-implied path (Central Bank Watch; BoJ rows matched to the BoJ's published dates), and
how pricing has moved over 1 week, 3 and 6 months — SOFR options (Atlanta Fed) for the Fed, the ECB's AAA
yield-curve forwards for the ECB, JGB 2y/10y (MoF) for the BoJ. The speaker tracker covers the BoJ Policy
Board from the BoJ's feed plus Japanese and English press. Who sits on each committee and who votes when is in
`src/data/macroSpeakers.js`, with first and last days in office, so a change of guard already announced needs no edit.

**Push alerts and sync (Phase 4)** — a scheduled server check (`api/alerts.js`) runs the same signal and
alert engine as the browser, adds new FOMC statements and minutes and ECB decisions from the banks' own
feeds, and reminds you once a day of deferred decisions that fall due. It stores state in Supabase
(Gloomberg project, tables `gm_kv`, `gm_alerts`, `gm_decisions`, row-level security on with no policies,
so only the server's secret key can read them) and pushes to Telegram. Schedule: a Supabase job calls it every 3 hours on
weekdays and every 6 hours at weekends (`supabase/alerts-schedule.sql`: times, how the job signs in, how to check or stop
it), plus Vercel Cron once a day at 22:17 UTC as a backup (`vercel.json`; the Hobby plan allows one a day). GitHub Actions
did this until 24 Dec 2026 but skipped most runs; `.github/workflows/macro-alerts.yml` stays for a run by hand. With the app key entered in the Macro tab's
Setup panel, your paste-ins, hand-set signals, scenario weights, events and release consensus sync to
Supabase so the server check uses them (`api/store.js`, `src/macroSync.js`).

| Variable (Vercel) | Value | Needed for |
|---|---|---|
| `SUPABASE_SECRET_KEY` | Supabase → Gloomberg → Project Settings → API Keys → secret key (`sb_secret_…`) | server state, sync, decision log |
| `TELEGRAM_BOT_TOKEN` | Telegram → @BotFather → `/newbot` → token | push alerts |
| `CRON_SECRET` | any long random string | lets Vercel Cron call `/api/alerts`; the Supabase job has its own token |
| `GM_APP_KEY` | a passphrase you choose; type it once into Setup on each device | reading and writing your data |
| `APP_URL` | optional: the production address, for the link in Telegram messages | — |

For a run by hand from GitHub (Actions → Macro alerts → Run workflow): repository secrets `CRON_SECRET` (same value) and
`MONITOR_URL` (the production address). Without them it skips quietly.

**Rule 10 on releases** — paste the consensus on the calendar's CPI / PCE / PPI / euro flash rows ("0.3" or
"0.3 Koyfin"). After the print, the monitor compares actual vs consensus and the same-day reaction (S&P 500
and 2y/10y for US prints, Bund 10y for euro prints): good news that fails to lift prices is a red flag
(signal 17); bad news that does not hurt is noted as a bottom-type marker.

**Decision log** — on any ACT or WATCH alert, log acted / deferred (review date and what you are waiting
for, required) / no action. The log is on Today → Decisions due, where a deferral appears on its
review date (with a Telegram reminder, unless you put it off); a signal deferred twice is flagged.

Registry: `src/data/macroSeries.js` (indicators), `src/data/macroSignals.js` (signals, scenarios),
`src/data/macroCalendar.js` (meetings and catalysts), `src/data/macroInflation.js` (breadth items, print rows),
`src/data/macroSpeakers.js` (rosters, feeds, trusted outlets), `src/data/macroLeadBanks.js` (lead central banks). `src/data/bankDates.js` (decisions and dates typed in). Tracker: `src/macroSpeech.js`; Macro read: `src/macroRead.js`. Central banks card: `src/banksView.js`, `src/bankRates.js`. Conclusion: `src/macroView.js` (`src/macroSummary.js`, the six
questions Today opened with until December 2026, is no longer shown). Logic: `src/macroData.js`, `src/macroSignals.js`,
`src/macroAlerts.js`, `src/macroRule10.js`, `src/macroSync.js`, `src/macroMonitor.js`. Server: `api/macro.js`,
`api/alerts.js`, `api/store.js`, `api/_supabase.js`, `api/_telegram.js`. UI: `src/components/macro/`.

## News feeds (the 📰 News tab)

266 feeds in `src/data/sources.js`, down from 320 on 24 Dec 2026: 22 that had carried nothing for two weeks or more, 26 of 35 Middle East and
Iran feeds, 5 of 9 Israeli ones and one duplicate went. The Markets page lists headlines by market; its Sectors and
Sources views were removed the same day, as was the Watchlist's *Themes & keywords* (custom topics on Breaking do the
same job). To add a feed back, add its line to `SOURCES`; a brief group reads it once its id is in the group's `sources`.
