import { useMemo, useState } from "react";
import { useTranslated } from "../useNameFeed.js";
import { suffixOf } from "../data/watchMarkets.js";
import { DIRECT, FILING_DAYS, TYPES, files, officialPage, shortName as short, typeInfo } from "../filings.js";
import { fmtStamp } from "../macroFormat.js";
import { Dots } from "./helpers.jsx";
import { KeyPrompt } from "./watch/NamesView.jsx";
import { fmtDay } from "./watch/watchFormat.js";
import Tip from "./macro/Tip.jsx";
import { InfoTip } from "./macro/SeriesTable.jsx";
import { C, MONO, SERIF, card, chipBtn, kickerStyle, smallMono, useFs, useNarrow } from "./macro/macroStyles.js";

// 📋 Filings → Your names: what the companies you hold or watch have announced in the
// last 60 days, across every market. Where each market's announcements come from is in
// src/filings.js; the fetch is api/_filings.js.

const DAY = 86400000;
const TIER = {
  PRIMARY: { t: "filing", c: C.green, tip: "Filed with the exchange or regulator (PRIMARY)." },
  RELEASE: { t: "release", c: C.blue, tip: "The company's own release, carried by an exchange site or a newswire (SECONDARY-reliable)." },
  PRESS: { t: "press", c: C.amber, tip: "A press report of an announcement, found by search (SECONDARY-unverified). Read the filing itself before acting on it." },
};
const TIP = {
  t: "Where these come from",
  d: ["US names, ADRs included: SEC EDGAR. 8-K item numbers are put into words.", "Tokyo: TDnet, the exchange's own disclosures, with titles translated by machine.", "Hong Kong: HKEXnews.",
    "Singapore, London, Australia, Europe and the rest: no free per-company feed, so the app searches Google News for announcements and marks each as a company release or a press report."],
  w: "Results, guidance changes, deals and capital raisings are what move a thesis; the filing is the primary source for all of them.",
  r: "For the searched markets a quiet row means nothing was found, not that nothing was filed. The link beside each name opens the official page.",
};

export default function FilingsNames({ w, feed, setAppKey }) {
  const fs = useFs();
  const narrow = useNarrow(760);
  const { byT, tr, busy, now, load } = feed;   // src/useNameFeed.js, loaded by App
  const [days, setDays] = useState(14);
  const [type, setType] = useState("key");
  const [heldOnly, setHeldOnly] = useState(false);
  const [limit, setLimit] = useState(40);
  const [cover, setCover] = useState(false);

  const rows = useMemo(() => (w.rows || []).filter(files), [w.rows]);
  const skipped = (w.rows || []).length - rows.length;

  const all = useMemo(() => rows.flatMap(r => (byT[r.ticker]?.items || []).map(x => ({ ...x, r }))).sort((a, b) => b.ts - a.ts), [rows, byT]);
  const inWindow = all.filter(x => now - x.ts <= days * DAY && (!heldOnly || x.r.hold));
  const list = inWindow.filter(x => type === "all" || (type === "key" ? typeInfo(x.type).key : x.type === type));
  const shown = list.slice(0, limit);

  useTranslated(shown, feed);

  if (!w.ready) return <div style={{ textAlign: "center", padding: 60, fontFamily: MONO, fontSize: 11, color: C.mute }}><Dots /> loading your names…</div>;
  if (!w.list && ["no-key", "bad-key"].includes(w.listErr)) return <KeyPrompt state={w.listErr} setAppKey={setAppKey} title="FILINGS · CONNECT TO GLOOMBERG" />;
  if (!w.list) return <div style={{ textAlign: "center", padding: 60, fontFamily: MONO, fontSize: 11, color: w.listErr ? C.red : C.mute }}>{w.listErr ? `⚠ ${w.listErr}` : <><Dots /> loading your Gloomberg names…</>}</div>;

  const key = inWindow.filter(x => typeInfo(x.type).key);
  const names = new Set(key.map(x => x.r.ticker)).size, held = new Set(key.filter(x => x.r.hold).map(x => x.r.ticker)).size;
  const byType = TYPES.map(t => ({ ...t, n: inWindow.filter(x => x.type === t.id).length })).filter(t => t.n);
  const loaded = rows.filter(r => byT[r.ticker]?.at).length;
  const failed = rows.filter(r => byT[r.ticker]?.error || (byT[r.ticker]?.note && byT[r.ticker].note !== "not an SEC filer"));
  const at = Math.max(0, ...rows.map(r => byT[r.ticker]?.at || 0));
  const direct = rows.filter(r => DIRECT[suffixOf(r.ticker)] && byT[r.ticker]?.via !== "search").length;

  const line = x => {
    const ti = typeInfo(x.type), tier = TIER[x.tier] || TIER.PRESS, own = x.lang && tr[x.title];
    const chip = <span style={{ fontFamily: MONO, fontSize: fs(10), color: ti.key ? C.red : C.sub, fontWeight: ti.key ? 600 : 400, whiteSpace: "nowrap" }}>{ti.label}</span>;
    const who = <span style={{ fontFamily: SERIF, fontSize: fs(12), fontWeight: 600, color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
      {x.r.hold && <span title="You hold this" style={{ color: C.gold, marginRight: 4 }}>●</span>}{short(x.r)} <span style={{ ...smallMono(fs), fontWeight: 400 }}>{x.r.ticker}</span></span>;
    const src = <Tip underline={false} tip={{ t: x.src, d: tier.tip }}><span style={{ fontFamily: MONO, fontSize: fs(10), color: tier.c, whiteSpace: "nowrap" }}>{tier.t}</span></Tip>;
    const title = <a href={x.link} target="_blank" rel="noreferrer" title={own ? x.title : undefined} style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink, textDecoration: "none", lineHeight: 1.4 }}>{own || x.title}{x.more > 0 && <span style={smallMono(fs)}> +{x.more} like it that week</span>}</a>;
    const day = <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink, whiteSpace: "nowrap" }}>{fmtDay(x.d)}</span>;
    return narrow ? (
      <div key={`${x.r.ticker}|${x.link}|${x.ts}`} style={{ display: "grid", gap: 1, padding: "5px 0", borderBottom: `1px solid ${C.line2}`, lineHeight: 1.4 }}>
        <span style={{ display: "flex", gap: 8, alignItems: "baseline", minWidth: 0 }}>{day}{who}<span style={{ marginLeft: "auto" }}>{src}</span></span>
        <span>{chip} <span style={smallMono(fs)}>·</span> {title}</span>
      </div>
    ) : (
      <div key={`${x.r.ticker}|${x.link}|${x.ts}`} style={{ display: "grid", gridTemplateColumns: "52px minmax(150px,0.55fr) 104px minmax(0,2fr) 56px", gap: 10, alignItems: "baseline", padding: "4px 0", borderBottom: `1px solid ${C.line2}` }}>
        {day}{who}{chip}<span style={{ minWidth: 0 }}>{title}</span>{src}
      </div>
    );
  };

  return (
    <div className="gm-macro">
      <style>{".gm-macro *{font-family:inherit}"}</style>
      <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={kickerStyle(fs)}>FILINGS · YOUR NAMES<InfoTip tip={TIP} /></span>
          <span style={smallMono(fs)}>{busy ? <><Dots /> reading {loaded}/{rows.length}</> : `${loaded}/${rows.length} names read${at ? ` · ${fmtStamp(at)}` : ""}`}</span>
          <button onClick={() => load(true)} disabled={busy} style={{ ...chipBtn(false, C.ink), marginLeft: "auto", opacity: busy ? 0.6 : 1 }}>⟳ refresh</button>
        </div>
        <div style={{ border: `1px solid ${C.line}`, background: "#fcfbf8", borderRadius: 6, padding: "5px 10px 6px", margin: "4px 0 8px" }}>
          <div style={{ fontFamily: SERIF, fontSize: fs(13.5), fontWeight: 600, color: C.ink }}>
            {key.length ? `${key.length} filing${key.length > 1 ? "s" : ""} that could matter in ${days} days, from ${names} name${names > 1 ? "s" : ""}${held ? ` (${held} you hold)` : ""}` : loaded ? `Nothing that could matter found in the last ${days} days` : "Reading your names' filings…"}
          </div>
          <div style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, lineHeight: 1.5 }}>
            {byType.map(t => `${t.label.toLowerCase()} ${t.n}`).join(" · ")}{byType.length ? " · " : ""}{direct} names from an official feed, {rows.length - direct} by search
          </div>
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center", marginBottom: 6 }}>
          {[7, 14, 30, FILING_DAYS].map(d => <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} style={chipBtn(days === d, C.ink)}>{d}d</button>)}
          <span style={{ width: 8 }} />
          <button onClick={() => setHeldOnly(h => !h)} aria-pressed={heldOnly} style={chipBtn(heldOnly, C.ink)}>● held only</button>
          <span style={{ width: 8 }} />
          {[["key", "could matter"], ["all", "all types"], ...byType.map(t => [t.id, t.label.toLowerCase()])].map(([id, label]) => (
            <button key={id} onClick={() => { setType(id); setLimit(40); }} aria-pressed={type === id} style={chipBtn(type === id, C.red)}>{label}</button>
          ))}
        </div>
        <div style={{ borderTop: `2px solid ${C.ink}` }}>
          {shown.map(line)}
          {!list.length && <div style={{ ...smallMono(fs), padding: "8px 0" }}>{busy ? "Loading…" : "Nothing in this window. Try a longer one, or “all types”."}</div>}
        </div>
        {list.length > limit && <button onClick={() => setLimit(l => l + 40)} style={{ ...chipBtn(false, C.ink), marginTop: 6 }}>+ {Math.min(40, list.length - limit)} more</button>}
        <div style={{ ...smallMono(fs), marginTop: 6, lineHeight: 1.5 }}>
          ● you hold it · <span style={{ color: C.green }}>filing</span> = exchange or regulator · <span style={{ color: C.blue }}>release</span> = company release · <span style={{ color: C.amber }}>press</span> = press report, check the filing
          {" · "}<button onClick={() => setCover(c => !c)} aria-expanded={cover} style={{ border: "none", background: "none", padding: 0, cursor: "pointer", fontFamily: MONO, fontSize: fs(10), color: C.red, textDecoration: "underline", textUnderlineOffset: 2 }}>{cover ? "hide" : "show"} official pages for all {rows.length} names</button>
          {skipped > 0 && ` · ${skipped} fund${skipped > 1 ? "s" : ""} without filings left out`}
          {failed.length > 0 && <> · <Tip tip={{ t: "Not read from their feed this time", d: failed.map(r => `${r.ticker}: ${byT[r.ticker].error || byT[r.ticker].note}`) }}><span style={{ color: C.amber }}>{failed.length} not read or on fallback</span></Tip></>}
        </div>
        {cover && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(min(250px,100%),1fr))", gap: "0 18px", marginTop: 4, borderTop: `1px solid ${C.line}` }}>
            {[...rows].sort((a, b) => short(a).localeCompare(short(b))).map(r => {
              const o = officialPage(r.ticker);
              const n = (byT[r.ticker]?.items || []).length;
              return (
                <div key={r.ticker} style={{ display: "flex", gap: 8, alignItems: "baseline", padding: "2px 0", borderBottom: `1px solid ${C.line2}` }}>
                  <span style={{ fontFamily: SERIF, fontSize: fs(11.5), color: C.ink, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{short(r)}</span>
                  <span style={smallMono(fs)}>{n}</span>
                  {o && <a href={o.url} target="_blank" rel="noreferrer" style={{ ...smallMono(fs, C.blue), whiteSpace: "nowrap" }}>{o.label} ↗</a>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
