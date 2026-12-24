import { useMemo, useState } from "react";
import { shortName as short } from "../../filings.js";
import { bySector, RED_FLAG, RESULTS_DAYS } from "../../resultsCheck.js";
import { fmtStamp } from "../../macroFormat.js";
import { Dots } from "../helpers.jsx";
import Tip from "../macro/Tip.jsx";
import { InfoTip } from "../macro/SeriesTable.jsx";
import { C, MONO, SERIF, card, chipBtn, kickerStyle, smallMono, useFs, useNarrow } from "../macro/macroStyles.js";
import { fmtDay, fmtPct, fmtPp } from "./watchFormat.js";
import { VERDICT, resultRows } from "./resultsFormat.js";

// Rule 10 for your names: whose latest results were good and yet failed to lift the shares.
// The full table sits on Watchlist Names; `compact` (Today) lists the red flags only.

const TIP = {
  t: "Results check (Rule 10)",
  d: ["Which way the results went is read from headlines that name the company, in English and the home language: guidance raised or cut counts most, then a beat or miss, then profit up or down on the year.",
    "Shares: the close before the results to the close of the session after them, against the name's index over the same days."],
  w: "Good results that don't lift the price mean the stock, or its sector, is over-owned or the news was already in the price.",
  r: `Headlines, not consensus data: there is no free feed of estimates for these markets, so “good” is often “up on the year” rather than “above expectations”. Hover the result to see which. Looks back ${RESULTS_DAYS} days.`,
  src: "Google News · SECONDARY-unverified; Yahoo closes · SECONDARY-reliable",
};
const COLS = "52px minmax(150px,0.8fr) 118px 62px 72px 72px minmax(0,2fr) 58px";
const HEADS = [["DATE"], ["NAME"], ["VERDICT"], ["SHARES", true, "The close before the results to the close of the session after them."], ["vs IDX", true, "The same move less the name's index, in percentage points."],
  ["SINCE", true, "Against the index from that close to now, in percentage points."], ["WHAT WAS REPORTED"], ["NEXT", true, "Next results date: your thesis if it has one, else Yahoo (~ = an estimate)."]];

function Line({ x, fs, narrow, today }) {
  const { r, res } = x, v = VERDICT[res.verdict], s = res.r;
  const num = (val, unit, tint) => <span style={{ fontFamily: MONO, fontSize: fs(10.5), textAlign: "right", color: val === null || val === undefined ? C.ghost : tint ? (val < 0 ? C.red : C.green) : C.ink, whiteSpace: "nowrap" }}>{unit === "pp" ? fmtPp(val) : fmtPct(val)}</span>;
  const day = <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink, whiteSpace: "nowrap" }}>{fmtDay(res.d)}</span>;
  const who = <span style={{ fontFamily: SERIF, fontSize: fs(12), fontWeight: 600, color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
    {r.hold && <span title="You hold this" style={{ color: C.gold, marginRight: 4 }}>●</span>}{short(r)} <span style={{ ...smallMono(fs), fontWeight: 400 }}>{r.ticker}</span></span>;
  const verdict = <Tip underline={false} tip={{ t: v.label, d: v.tip }}><span style={{ fontFamily: MONO, fontSize: fs(10), color: v.c, fontWeight: RED_FLAG(res.verdict) ? 700 : 500, whiteSpace: "nowrap" }}>{v.label}</span></Tip>;
  const told = <span style={{ minWidth: 0, fontFamily: SERIF, fontSize: fs(12), color: C.ink, lineHeight: 1.4 }}>
    {res.basis && <Tip underline={false} tip={{ t: "How it was read", d: `From ${res.n} headline${res.n > 1 ? "s" : ""}${s?.early ? ". The session after the results hasn't closed yet, so this is a first reading" : ""}.` }}>
      <span style={{ ...smallMono(fs, C.sub), marginRight: 6 }}>{res.basis}{s?.early ? " (early)" : ""}</span></Tip>}
    <a href={res.head.link} target="_blank" rel="noreferrer" style={{ color: C.ink, textDecoration: "none" }}>{res.head.title}</a></span>;
  const nx = r.nextResults?.date >= today ? <span style={{ ...smallMono(fs), textAlign: "right", whiteSpace: "nowrap" }}>{r.nextResults.est ? "~" : ""}{fmtDay(r.nextResults.date)}</span> : <span />;
  if (narrow) return (
    <div style={{ display: "grid", gap: 1, padding: "5px 0", borderBottom: `1px solid ${C.line2}` }}>
      <span style={{ display: "flex", gap: 8, alignItems: "baseline", minWidth: 0 }}>{day}{who}<span style={{ marginLeft: "auto" }}>{verdict}</span></span>
      <span style={{ ...smallMono(fs, C.ink) }}>shares {fmtPct(s?.abs)} · vs index {fmtPp(s?.rel)} · since {fmtPp(s?.since)}</span>
      {told}
    </div>
  );
  return (
    <div style={{ display: "grid", gridTemplateColumns: COLS, gap: 10, alignItems: "baseline", padding: "4px 0", borderBottom: `1px solid ${C.line2}` }}>
      {day}{who}{verdict}{num(s?.abs, "%")}{num(s?.rel, "pp", true)}{num(s?.since, "pp")}{told}{nx}
    </div>
  );
}

export default function ResultsCheck({ w, feed, today, compact = false, onOpenTab }) {
  const fs = useFs();
  const narrow = useNarrow(compact ? 1e4 : 900);   // on Today the card is half a page wide: always stacked
  const [show, setShow] = useState("telling");
  const list = useMemo(() => resultRows(w.rows, feed), [w.rows, feed]);
  const good = list.filter(x => ["failed", "flat", "lifted"].includes(x.res.verdict));
  const flags = list.filter(x => RED_FLAG(x.res.verdict));
  const held = flags.filter(x => x.r.hold).length;
  const sectors = bySector(list).filter(s => s.bad);
  const eligible = (w.rows || []).filter(r => !r.skipNews).length;
  const read = (w.rows || []).filter(r => feed.byT[r.ticker]?.at).length;
  const at = Math.max(0, ...(w.rows || []).map(r => feed.byT[r.ticker]?.at || 0));
  const failed = (w.rows || []).filter(r => feed.byT[r.ticker]?.error);
  const none = (w.rows || []).filter(r => feed.byT[r.ticker]?.none);
  const views = [["telling", "red flags + bad news shrugged off", x => RED_FLAG(x.res.verdict) || x.res.verdict === "shrugged"], ["held", "● held", x => !!x.r.hold], ["all", `all ${list.length}`, () => true]];
  const shown = compact ? flags.slice(0, 6) : list.filter(views.find(v => v[0] === show)[2]);
  const loading = feed.busy && read < eligible;
  if (!w.list) return null;

  return (
    <div style={{ ...card, padding: "12px 14px", ...(compact ? { minWidth: 0 } : { marginBottom: 14 }) }}>
      <div style={{ display: "flex", alignItems: compact ? "center" : "baseline", gap: 8, minHeight: 24, flexWrap: compact ? "nowrap" : "wrap" }}>
        <span style={kickerStyle(fs)}>RESULTS CHECK · RULE 10<InfoTip tip={TIP} /></span>
        <span style={smallMono(fs)}>{feed.busy ? <><Dots /> reading {read}/{eligible}</> : at ? compact ? `${list.length} of ${eligible} names` : `${list.length} of ${eligible} names have recent results · ${fmtStamp(at)}` : ""}</span>
        {compact ? <button onClick={() => onOpenTab("names")} style={{ ...chipBtn(false, C.ink), marginLeft: "auto" }}>all results</button>
          : <button onClick={() => feed.load(true)} disabled={feed.busy} style={{ ...chipBtn(false, C.ink), marginLeft: "auto", opacity: feed.busy ? 0.6 : 1 }}>⟳ refresh</button>}
      </div>
      <div style={{ border: `1px solid ${C.line}`, background: "#fcfbf8", borderRadius: 6, padding: "5px 10px 6px", margin: "4px 0 8px" }}>
        <div style={{ fontFamily: SERIF, fontSize: fs(13.5), fontWeight: 600, color: flags.length ? C.red : C.ink }}>
          {good.length ? flags.length ? `${flags.length} of ${good.length} good results failed to lift the shares${held ? ` (${held} you hold)` : ""}` : `All ${good.length} good results lifted the shares`
            : loading || !at ? "Reading the latest results…" : "No good results to test yet"}
        </div>
        {sectors.length > 0 && <div style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, lineHeight: 1.5 }}>
          <Tip underline={false} tip={{ t: "Read across to peers", d: "Rule 10 counts a peer's failure too: how many of your names in the sector reported good results without the shares rising. Sectors with two or more good reports.", r: "Half or more failing points at the sector rather than the stock." }}>
            <span>peers: {sectors.slice(0, compact ? 3 : 6).map((s, i) => <span key={s.sector} style={{ color: s.bad / s.good >= 0.5 ? C.red : C.sub }}>{i ? " · " : ""}{s.sector} {s.bad} of {s.good}</span>)}</span>
          </Tip>
        </div>}
      </div>
      {!compact && <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 6 }}>
        {views.map(([id, label]) => <button key={id} onClick={() => setShow(id)} aria-pressed={show === id} style={chipBtn(show === id, C.ink)}>{label}</button>)}
      </div>}
      {narrow ? <div style={{ borderBottom: `2px solid ${C.ink}` }} /> : (
        <div style={{ display: "grid", gridTemplateColumns: COLS, gap: 10, borderBottom: `2px solid ${C.ink}`, padding: "2px 0" }}>
          {HEADS.map(([h, right, tip]) => <span key={h} style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 600, letterSpacing: "0.06em", color: C.sub, textAlign: right ? "right" : "left" }}>{tip ? <Tip tip={tip}>{h}</Tip> : h}</span>)}
        </div>
      )}
      {shown.map(x => <Line key={x.r.ticker} x={x} fs={fs} narrow={narrow} today={today} />)}
      {!shown.length && <div style={{ ...smallMono(fs), padding: "8px 0" }}>{loading ? "Loading…" : "None in this view."}</div>}
      {compact && flags.length > 6 && <div style={{ ...smallMono(fs), marginTop: 6 }}>+ {flags.length - 6} more on the Watchlist</div>}
      {!compact && <div style={{ ...smallMono(fs), marginTop: 6, lineHeight: 1.5 }}>
        ● you hold it · direction read from headlines, not consensus data: open the story before acting on a flag
        {none.length > 0 && <> · <Tip tip={{ t: "No results headlines found", d: none.map(short).join(", ") }}><span>{none.length} with none found</span></Tip></>}
        {failed.length > 0 && <> · <Tip tip={{ t: "Not read this time", d: failed.map(r => `${r.ticker}: ${feed.byT[r.ticker].error}`) }}><span style={{ color: C.amber }}>{failed.length} not read, will retry</span></Tip></>}
      </div>}
    </div>
  );
}
