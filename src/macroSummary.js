// ═══════════════════════════════════════════════════════════════════════════════
// MACRO MONITOR — the bottom line (plain answers, computed from the page's data)
// ═══════════════════════════════════════════════════════════════════════════════
// Six questions answered from the same numbers the cards below use — no model
// involved, so it is always current and never invents anything. The optional
// AI "Macro read" sits beside it for narrative.

import { SIGNALS, SIGNAL_GROUPS, DECISIONS, TRADES } from "./data/macroSignals.js";
import { decisionVerdict, boardSummary, sideStatus } from "./macroDecisions.js";
import { buildCalendar, daysUntil, fmtDay } from "./data/macroCalendar.js";
import { monthlyChanges, round1 } from "./macroData.js";
import { bankOutlook, outlookItems, rankOutcomes } from "./macroPolicy.js";

export const UST10_HIGH = 5.36; // 7 Oct 2026 closing high (playbook rev 54); signal 12 uses the same level
const has = v => v !== null && v !== undefined && Number.isFinite(v);
const sgn = (v, dp = 0) => `${Number(Math.abs(v).toFixed(dp)) === 0 ? "±" : v > 0 ? "+" : "−"}${Math.abs(v).toFixed(dp)}`;
const firstSentence = s => String(s || "").split(/(?<=[.;:])\s/)[0].replace(/[.;:]$/, "");

export function groupCounts(results) {
  return Object.fromEntries(SIGNAL_GROUPS.map(g => {
    const sigs = SIGNALS.filter(s => s.group === g.id);
    const st = sigs.map(s => results[s.id]?.status);
    return [g.id, { total: sigs.length, met: st.filter(x => x === "met").length, partial: st.filter(x => x === "partial").length,
      unset: st.filter(x => x === "unset").length }];
  }));
}

export function bottomLine({ S, results, layers = null, paths, mpt = null, today, userEvents = [], due = [] }) {
  const g = groupCounts(results);
  const rows = [];

  // 1. Have bond yields peaked?
  const y = S.ust10y;
  const warn = SIGNALS.filter(s => s.group === "notin" && results[s.id]?.status === "met");
  let a, tone;
  if (warn.length) { a = "No — warning signs are on"; tone = "bad"; }
  else if (g.peak.met >= 4) { a = "Likely — most peak checks are met"; tone = "good"; }
  else if (g.peak.met + g.peak.partial >= 2) { a = "Early signs only"; tone = "warn"; }
  else { a = "Not confirmed yet"; tone = "neutral"; }
  const gap = has(y?.last) ? Math.round((UST10_HIGH - y.last) * 100) : null;
  rows.push({ id: "peak", q: "Have bond yields peaked?", a, tone,
    detail: [has(y?.last) && `10y ${y.last.toFixed(2)}%, ${gap >= 0 ? `${gap}bp below` : `${-gap}bp above`} the 5.36% high`,
      `peak checks met ${g.peak.met} of ${g.peak.total}`, `warnings ${g.notin.met} of ${g.notin.total}${warn.length ? ` (${warn.map(s => s.short).join(", ")})` : ""}`].filter(Boolean).join(" · "),
    tip: { t: "Why this is the first question", d: "The playbook's regime is an inflation shock: the equity low comes when bond yields peak, not when the Fed cuts. The answer counts the board's peak checks and warnings below.",
      r: "\"Likely\" needs 4 of the 6 peak checks met and no warning; any warning met = \"No\"." } });

  // 2. What should I do? — the triggers board's own verdicts (src/macroDecisions.js),
  // so this line and the board always say the same thing in the same words.
  const met = SIGNALS.filter(s => results[s.id]?.status === "met");
  const verdicts = DECISIONS.map(d => ({ d, v: decisionVerdict(d, results) }));
  const tradeHits = TRADES.flatMap(t => ["up", "down"].filter(k => t[k] && sideStatus(t[k], results) === "met").map(k => `${t.label} ${k === "up" ? "▲" : "▼"}`));
  const board = boardSummary(results, today);
  const nextCall = board.due.find(x => x.due && !x.due.past) || board.due[0];
  rows.push({ id: "act", q: "What does the playbook say to do?",
    a: `${verdicts.map(({ d, v }) => `${d.short}: ${v.text.toLowerCase()}`).join(" · ")}${tradeHits.length ? ` · trades: ${tradeHits.join(", ")}` : ""}`,
    tone: met.length || verdicts.some(x => x.v.tone === "good" || x.v.tone === "bad") ? "act" : verdicts.some(x => x.v.tone === "warn") ? "warn" : "neutral",
    detail: board.fired.length ? board.fired.map(f => `${f.sig.label} → ${f.where}`).join(" · ")
      : [board.closest.length && `partly met: ${board.closest.map(c => c.sig.short).join(", ")}`,
        board.due.length && `${board.due.length} your call${board.due.length > 1 ? "s" : ""}${nextCall?.due ? ` (next: ${nextCall.due.label}, ${nextCall.sig.short})` : ""}`,
        !board.closest.length && !board.due.length && "no trigger met"].filter(Boolean).join(" · "),
    extra: due.length ? `⏰ ${due.length} deferred decision${due.length > 1 ? "s" : ""} due — review in Alerts` : null,
    tip: met.length
      ? { t: "What the met triggers say to do", d: met.map(s => `${s.label}: ${firstSentence(s.action)}.`).join(" "), r: "Each has a \"no action unless\" guard on the board — check it before acting, then log the decision on the alert." }
      : { t: "Triggers, not forecasts", d: "Each board row is a condition the playbook names in advance, with the action to take and a \"no action unless\" guard against acting on one print.",
        r: "Click a row on the board for its action and guard; log what you did on the alert." } });

  // 3. Central banks — what the market implies from here: this meeting, the
  // next one and the path, in words (src/macroPolicy.js). No reporting lines.
  const names = { fed: "Fed", ecb: "ECB", boj: "BoJ" };
  const outlooks = ["fed", "ecb", "boj"].map(b => ({ b, o: bankOutlook(paths?.[b], b) }));
  const nextOdds = outlooks.map(({ o }) => rankOutcomes(o?.next?.odds, 0)[0]).filter(Boolean);
  const allHike = nextOdds.length === 3 && nextOdds.every(x => x.k > 0);
  rows.push({ id: "cb", q: "What will central banks do?",
    a: allHike ? "All three priced to hike this month" : nextOdds.some(x => x.k < 0) ? "Mixed — a cut priced somewhere" : "Next moves",
    tone: allHike ? "warn" : "neutral",
    lines: outlooks.filter(x => x.o).map(({ b, o }) => ({ who: names[b], items: outlookItems(o, { mpt: b === "fed" ? mpt : null }) })),
    detail: outlooks.every(x => !x.o) ? "market pricing not loaded this refresh" : null,
    tip: { t: "How to read these lines", d: "Before the arrow: the move AT that meeting — \"27 Jan +25bp 70%\" = 70% odds of a hike at the January meeting. After \"total\": the change from today's rate by then, all meetings included — \"total +50bp 69%\" = two hikes in all, not a 50bp move; \"0bp 8%\" = no change from today by then.",
      r: "Odds from overnight-index swaps (Central Bank Watch); the Fed line adds what SOFR options price beyond the swaps (Atlanta Fed). Every meeting is in the Fed, ECB and BoJ cards below." } });

  // 4. Inflation
  const cc = S.coreCpi?.points?.length ? monthlyChanges(S.coreCpi.points).filter(c => c.mom !== null).slice(-3) : [];
  const last3 = cc.map(c => round1(c.mom));
  const hot = last3.length && last3.every(v => v >= 0.3);
  rows.push({ id: "infl", q: "Is inflation cooling?",
    a: !last3.length ? "US core CPI not loaded (needs BLS or FRED key)" : last3[last3.length - 1] <= 0.2 ? "Some cooling in the latest US core print" : hot ? "Not yet — US core still running hot" : "Mixed",
    tone: !last3.length ? "neutral" : hot ? "bad" : last3[last3.length - 1] <= 0.2 ? "good" : "warn",
    detail: [last3.length && `US core CPI m/m ${last3.map(v => v.toFixed(1)).join(" → ")} (target pace ≈0.2)`,
      has(S.ezCore?.last) && `euro core ${S.ezCore.last.toFixed(1)}% y/y`, has(S.ezHicp?.last) && `euro headline ${S.ezHicp.last.toFixed(1)}%`].filter(Boolean).join(" · "),
    tip: { t: "The disinflation trigger", d: "The playbook names two core CPI prints at ≤0.2% m/m (signal 2) as the trigger for the yield peak. 0.3% a month ≈ 3.7% a year." } });

  // 5. Credit and risk
  const hy = S.hyOas, vix = S.vix;
  const hyUp = has(hy?.chg1m) && hy.chg1m >= 25;
  const cluster = results.s19?.status;
  const [l1, l2] = [1, 2].map(n => layers?.layers?.find(L => L.n === n)).map(L => (L && L.tone !== "na" ? L : null));
  const aiRed = l1?.tone === "red" || l2?.tone === "red";
  rows.push({ id: "credit", q: "Is credit cracking?",
    a: !has(hy?.last) && !l1 ? "HY spread not loaded (needs FRED key)"
      : results.s13?.status === "met" ? "Yes — credit stress is spreading"
      : cluster === "met" ? "In AI and private credit — stress is clustering"
      : hyUp || aiRed || cluster === "partial" ? "Widening — watch" : "No sign of a crack yet",
    tone: results.s13?.status === "met" || cluster === "met" ? "bad" : hyUp || aiRed || cluster === "partial" ? "warn" : "neutral",
    detail: [has(hy?.last) && `HY spread ${Math.round(hy.last)}bp${has(hy.chg1m) ? ` (${sgn(hy.chg1m)}bp in 1m)` : ""}`, has(S.igOas?.last) && `IG ${Math.round(S.igOas.last)}bp`,
      has(vix?.last) && `VIX ${vix.last.toFixed(1)}`,
      l1 && `AI-credit layer ${l1.tone}`, l2 && `private-credit layer ${l2.tone}`,
      results.s19?.short && `cluster ${results.s19.short.split(" · ")[0]}`].filter(Boolean).join(" · "),
    tip: { t: "The 2007 template", d: "In a credit-led bear market spreads widen before equities fully crack. Signal 13 tracks broad spreads; the stress layers track where this cycle's crack would start — AI credit (layer 1) and private credit (layer 2) — and signal 19 counts their bearish readings.",
      r: "\"Clustering\" = 3 or more Layer 1–2 indicators bearish within 30 days (signal 19)." } });

  // 6. Next events
  const next = buildCalendar(userEvents).filter(e => !e.minor && e.date >= today && daysUntil(e.date, today) <= 21);
  const dated = next.map(e => ({ label: `${e.approx ? "≈" : ""}${fmtDay(e.date)}`, text: e.label.replace(/ · meeting .*$/, "").replace(/ — .*$/, "") }));
  rows.push({ id: "next", q: "What's next?", a: next.length ? `${next.length} key date${next.length > 1 ? "s" : ""} in the next 3 weeks` : "Nothing major in the next 3 weeks", tone: "neutral",
    // Stacked one per line (BottomLine); `detail` keeps the one-line form for the digest.
    list: dated.length ? dated : null, listShown: 8,
    detail: dated.map(d => `${d.label} ${d.text}`).join(" · "),
    tip: "Full list, with consensus boxes for the Rule-10 check, in the calendar further down." });
  return rows;
}
