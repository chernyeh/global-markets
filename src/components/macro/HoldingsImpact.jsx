import { useMemo, useState } from "react";
import { holdingsImpact } from "../../holdingExposure.js";
import { DECISIONS } from "../../data/macroSignals.js";
import { DRIVER_STATUS } from "../../radarCalc.js";
import { coreName } from "../../data/watchMarkets.js";
import { fmtDate } from "../../macroFormat.js";
import { C, MONO, SERIF, card, chipBtn, kickerStyle, smallMono, useFs, useNarrow } from "./macroStyles.js";
import Tip from "./Tip.jsx";
import { InfoTip } from "./SeriesTable.jsx";

// What the board means for the names you own: the playbook's equity call first,
// then your exposures ranked by the money behind them, then (one click
// away) every holding. The mapping is in src/holdingExposure.js.

const TONE = { good: C.green, bad: C.red, warn: C.amber, wait: C.ink };
const NET = {
  hurt: { t: "▼ against", c: C.red }, helped: { t: "▲ for", c: C.green }, mixed: { t: "◆ mixed", c: C.amber },
  flat: { t: "○ steady", c: C.mute }, none: { t: "– no driver", c: C.faint }, nodata: { t: "– no data", c: C.faint },
};
const ICON = { met: "●", partial: "◐", not: "○", unset: "◇", na: "–" };
const ORDER = { hurt: 0, mixed: 1, helped: 2, flat: 3, nodata: 4.5, none: 4 };
const COLS = "minmax(150px,0.8fr) minmax(170px,0.9fr) minmax(0,1.5fr) minmax(0,1.5fr)";
const HCOLS = "minmax(150px,1fr) 52px 82px minmax(0,1.7fr) 96px minmax(130px,0.8fr)";

const signed = (v, unit) => (v === null || v === undefined ? "—" : `${Number(Math.abs(v).toFixed(unit === "bp" ? 0 : 1)) === 0 ? "±" : v > 0 ? "+" : "−"}${Math.abs(v).toFixed(unit === "bp" ? 0 : 1)}${unit}`);
const pct = w => (w === null || w === undefined ? "–" : w > 0 && w < 0.5 ? "<1%" : `${Math.round(w)}%`);
const pct1 = w => (w === null ? "–" : `${w.toFixed(1)}%`);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const short = r => coreName(String(r.name).replace(/\s*[（(].*$/, ""));   // without the local name in brackets
const daysSince = d => Math.max(0, Math.round((Date.now() - Date.parse(d)) / 86400000));

function Triggers({ g, fs }) {
  if (!g.triggers.length) return <span style={smallMono(fs, C.faint)}>no playbook trigger on this one</span>;
  const live = g.triggers.filter(t => t.status === "met" || t.status === "partial");
  const rest = g.triggers.filter(t => !live.includes(t));
  return (
    <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink, lineHeight: 1.45 }}>
      {live.map((t, i) => (
        <span key={t.id}>{i ? " · " : ""}<Tip underline={false} tip={{ t: t.sig.label, d: t.sig.threshold, w: t.sig.action, r: `When met it should ${t.helps ? "help" : "hurt"} these holdings.` }}>
          <span style={{ color: t.helps ? C.green : C.red }}>{ICON[t.status]} {t.helps ? "helps" : "hurts"}</span> {t.sig.short}{t.status === "partial" ? " (partly met)" : " (met)"}</Tip></span>
      ))}
      {rest.length > 0 && <Tip tip={{ t: "Not met yet", d: rest.map(t => `${ICON[t.status]} ${t.sig.label}: ${t.helps ? "helps" : "hurts"} when met`) }}>
        <span style={{ color: C.mute }}>{live.length ? " · " : ""}{live.length ? "+" : ""}{rest.length} not met</span></Tip>}
    </span>
  );
}

function Group({ g, fs, narrow }) {
  const st = DRIVER_STATUS[g.status];
  const name = <span style={{ fontFamily: SERIF, fontSize: fs(12.5), fontWeight: 600, color: C.ink }}>{g.label} <span style={{ ...smallMono(fs, C.sub), fontWeight: 400 }}>· {g.weight !== null && <><b style={{ color: C.ink }}>{pct(g.weight)}</b> in </>}{plural(g.members.length, "holding")}</span></span>;
  const now = (
    <Tip underline={false} tip={{ t: `${g.label}: ${st?.label || "no data"}`, d: st?.tip, r: `Judged over 1 and 3 months. 1M ${signed(g.d1, g.unit)}, 3M ${signed(g.d3, g.unit)}.` }}>
      <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink }}>1M {signed(g.d1, g.unit)} · 3M {signed(g.d3, g.unit)}{" "}
        <span style={{ fontWeight: 600, whiteSpace: "nowrap", color: g.hurt && g.helped ? C.amber : g.hurt ? C.red : g.helped ? C.green : C.mute }}>
          {g.hurt && g.helped ? (g.weight !== null ? `▼ ${pct(g.hurtW)} ▲ ${pct(g.helpedW)}` : `▼ ${g.hurt} ▲ ${g.helped}`) : g.hurt ? "▼ against" : g.helped ? "▲ for" : g.status === "na" ? "– no data" : "○ steady"}</span></span>
    </Tip>
  );
  const who = <span style={{ fontFamily: SERIF, fontSize: fs(11.5), color: C.sub, lineHeight: 1.4 }}>{g.members.map((m, i) => <span key={m.h.r.ticker}>{i ? ", " : ""}{short(m.h.r)}{m.h.weight !== null && <span style={{ ...smallMono(fs), whiteSpace: "nowrap" }}> {pct(m.h.weight)}</span>}</span>)}</span>;
  if (narrow) return <div style={{ display: "grid", gap: 1, padding: "5px 0", borderBottom: `1px solid ${C.line2}`, lineHeight: 1.4 }}>{name}{now}{g.triggers.length > 0 && <Triggers g={g} fs={fs} />}{who}</div>;
  return <div style={{ display: "grid", gridTemplateColumns: COLS, gap: 10, alignItems: "baseline", padding: "4px 0", borderBottom: `1px solid ${C.line2}`, lineHeight: 1.4 }}>{name}{now}<Triggers g={g} fs={fs} />{who}</div>;
}

function Holding({ h, open: state, fs, narrow }) {
  const { r } = h;
  const net = NET[h.net];
  const name = <span style={{ fontFamily: SERIF, fontSize: fs(12), fontWeight: 600, color: C.ink }}>{short(r)} <span style={{ ...smallMono(fs), fontWeight: 400 }}>{r.ticker}</span></span>;
  const read = <span style={{ fontFamily: MONO, fontSize: fs(10), color: net.c, fontWeight: 600, whiteSpace: "nowrap" }}>{net.t}</span>;
  const why = (
    <Tip underline={false} tip={{ t: "Why these drivers", d: h.basis, r: "A conventional sensitivity, not a measured one. ↑ = gains when it rises; ↓ = gains when it falls." }}>
      <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub }}>
        {h.drivers.length ? h.drivers.map((d, i) => <span key={d.id}>{i ? " · " : ""}{d.label} {d.s > 0 ? "↑" : "↓"} <span style={{ color: d.effect > 0 ? C.green : d.effect < 0 ? C.red : C.mute }}>{signed(d.d1, d.unit)}</span></span>) : h.basis}
      </span>
    </Tip>
  );
  const px = <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink, whiteSpace: "nowrap" }}>1M <span style={{ color: !r.q ? C.faint : r.q.chg1m > 0 ? C.green : r.q.chg1m < 0 ? C.red : C.mute }}>{signed(r.q?.chg1m, "%")}</span></span>;
  const open = state?.waiting && [h.review && `review was due ${fmtDate(h.review)}`, r.deferral?.oldest && `deferred ${daysSince(r.deferral.oldest)}d`].filter(Boolean).join(" · ");
  const size = <span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 600, color: h.over ? C.amber : C.ink, textAlign: narrow ? "left" : "right" }}>{pct1(h.weight)}</span>;
  const flag = h.over ? <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.amber }}>above the {h.cap}% most in its thesis{open ? ` · ${open}` : ""}</span> : open ? <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.red }}>{open}</span> : state?.until ? <span style={smallMono(fs)}>put off to {fmtDate(state.until)}</span> : r.nextResults?.date ? <span style={smallMono(fs)}>results {fmtDate(r.nextResults.date)}</span> : <span />;
  if (narrow) return (
    <div style={{ display: "grid", gap: 1, padding: "5px 0", borderBottom: `1px solid ${C.line2}`, lineHeight: 1.4 }}>
      <span style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>{name}{read}</span>
      <span>{h.weight !== null && <>{size}<span style={smallMono(fs)}> · </span></>}{px}<span style={smallMono(fs)}> · </span>{why}</span>{flag}
    </div>
  );
  return <div style={{ display: "grid", gridTemplateColumns: HCOLS, gap: 10, alignItems: "baseline", padding: "4px 0", borderBottom: `1px solid ${C.line2}`, lineHeight: 1.4 }}>{name}{size}{read}{why}{px}{flag}</div>;
}

const TIP = {
  t: "How this is worked out",
  d: ["Your holdings come from Gloomberg. Each is tied to one or two macro drivers by its sector, asset type, listing and, for funds, the region in its name.",
    "▼ against / ▲ for: whether that driver has moved the holding's way over the last 1 and 3 months.",
    "%: the share of your invested money in those holdings, from Gloomberg's latest daily snapshot in SGD, cash left out. A holding with two drivers counts under both.",
    "Triggers: the playbook signals that move the same driver, with ● met and ◐ partly met first."],
  w: "It turns “cut equity risk” or “yields have peaked” into the names it touches.",
  r: "These are conventional sensitivities, not measured betas. Only the shares are sent to this page, never amounts. A wrong or missing sector in Gloomberg gives a wrong driver: hover a holding to see what was used.",
};

export default function HoldingsImpact({ w, m, desk, today, onOpenTab }) {
  const fs = useFs();
  const narrow = useNarrow(860);
  const [view, setView] = useState("driver");
  const { series: S, results } = m;
  const x = useMemo(() => holdingsImpact(w?.rows, S, results, today), [w?.rows, S, results, today]);
  const head = (
    <span style={kickerStyle(fs)}>WHAT IT MEANS FOR MY HOLDINGS<InfoTip tip={TIP} /></span>
  );
  if (!w?.list) {
    const locked = ["no-key", "bad-key"].includes(w?.listErr);
    return (
      <div style={{ ...card, padding: "10px 14px", marginBottom: 14, display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
        {head}
        <span style={{ fontFamily: SERIF, fontSize: fs(12), color: C.sub }}>
          {locked ? "Your holdings are private: enter the app key to see which of them each trigger touches." : w?.listErr ? `Holdings not loaded: ${w.listErr}` : "loading your holdings…"}
        </span>
        {locked && <button onClick={() => onOpenTab("names")} style={chipBtn(false, C.ink)}>enter the key on Watchlist</button>}
      </div>
    );
  }
  if (!x.holdings.length) return null;

  const { verdict: v, counts: c, weights: wt, groups, holdings, fx, size } = x;
  const waiting = holdings.filter(h => desk.byTicker.get(h.r.ticker)?.waiting);   // not those put off
  const eq = DECISIONS.find(d => d.id === "equity");
  const act = v.tone === "bad" ? eq.down.then : v.tone === "good" ? eq.up.then : v.tone === "warn" ? `partly met: ${v.why.replace(/ partly$/, "")}` : "no change to what you own";
  const part = (k, label) => c[k] > 0 && `${label} ${wt[k] !== null ? `${pct(wt[k])} (${c[k]})` : c[k]}`;
  const parts = [part("hurt", "against"), part("helped", "for"), part("mixed", "mixed"), part("flat", "steady"), part("nodata", "no data")].filter(Boolean);
  const list = [...holdings].sort((a, b) => ORDER[a.net] - ORDER[b.net] || (b.weight || 0) - (a.weight || 0) || a.r.name.localeCompare(b.r.name));
  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, flexWrap: "wrap" }}>
        {head}
        <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
          {[["driver", "by exposure"], ["name", "by holding"]].map(([id, label]) => (
            <button key={id} onClick={() => setView(id)} aria-pressed={view === id} style={chipBtn(view === id, C.ink)}>{label}</button>
          ))}
        </span>
      </div>
      <div style={{ border: `1px solid ${C.line}`, background: "#fcfbf8", borderRadius: 6, padding: "5px 10px 6px", margin: "4px 0 8px" }}>
        <div style={{ fontFamily: SERIF, fontSize: fs(13.5), fontWeight: 600, color: TONE[v.tone] || C.ink }}>
          Equity risk: {v.text.toLowerCase()} — touches {x.equityN === holdings.length ? `all ${holdings.length}` : `${x.equityN} of your ${holdings.length}`} holdings{x.equityW !== null && x.equityN < holdings.length ? `, ${pct(x.equityW)} of the money` : ""} <span style={{ fontWeight: 400, color: C.sub, fontSize: fs(12) }}>({act})</span>
        </div>
        <div style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, lineHeight: 1.5 }}>
          {parts.length > 0 ? `Macro drivers over the last 1–3 months: ${parts.join(", ")}` : "Macro drivers not loaded yet"}
          {c.none > 0 && ` · no clear driver ${wt.none !== null ? `${pct(wt.none)} (${c.none})` : c.none}`}
          {fx.length > 0 && <> · 1M vs SGD: {fx.map((f, i) => <span key={f.ccy}>{i ? ", " : ""}{f.ccy} {signed(f.chg1m, "%")} ({f.weight !== null ? pct(f.weight) : f.n})</span>)}</>}
        </div>
        {size && (
          <div style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, lineHeight: 1.5 }}>
            <Tip underline={false} tip={{ t: "How concentrated you are", d: `Your five biggest of ${size.n} holdings against what five would be if every position were the same size.`, r: `Gloomberg's snapshot of ${fmtDate(w.list.weightsAt)}, in SGD, cash left out.` }}>
              Biggest: {short(size.biggest.r)} {pct(size.biggest.weight)}{size.n > 5 && ` · top five ${pct(size.top5)}, against ${pct(size.even5)} if all were equal`} · weights as of {fmtDate(w.list.weightsAt)}
            </Tip>
            {size.over.length > 0 && <span style={{ color: C.amber }}> · above the most in its thesis: {size.over.map(h => `${short(h.r)} ${pct1(h.weight)} (${h.cap}%)`).join(", ")}</span>}
          </div>
        )}
        {waiting.length > 0 && (
          <div style={{ fontFamily: SERIF, fontSize: fs(12), color: C.amber, lineHeight: 1.4 }}>
            {plural(waiting.length, "holding")} {waiting.length === 1 ? "has" : "have"} a review date that has passed or a decision still deferred. More macro detail won't settle {waiting.length === 1 ? "it" : "them"}:{" "}
            <button onClick={() => onOpenTab("decisions")} style={chipBtn(false, C.ink)}>decide or put off</button>
          </div>
        )}
      </div>
      {view === "driver" ? <>
        {narrow ? <div style={{ borderBottom: `2px solid ${C.ink}` }} /> : (
          <div style={{ display: "grid", gridTemplateColumns: COLS, gap: 10, borderBottom: `2px solid ${C.ink}`, padding: "2px 0" }}>
            {["EXPOSURE", "MOVE · EFFECT ON YOU", "TRIGGERS THAT MOVE IT", "HOLDINGS"].map(h => <span key={h} style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 600, letterSpacing: "0.06em", color: C.sub }}>{h}</span>)}
          </div>
        )}
        {groups.map(g => <Group key={g.id} g={g} fs={fs} narrow={narrow} />)}
      </> : <>
        {narrow ? <div style={{ borderBottom: `2px solid ${C.ink}` }} /> : (
          <div style={{ display: "grid", gridTemplateColumns: HCOLS, gap: 10, borderBottom: `2px solid ${C.ink}`, padding: "2px 0" }}>
            {["HOLDING", "WEIGHT", "MACRO", "DRIVERS · 1M MOVE", "PRICE", "OPEN ITEMS"].map(h => <span key={h} style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 600, letterSpacing: "0.06em", color: C.sub, textAlign: h === "WEIGHT" ? "right" : "left" }}>{h}</span>)}
          </div>
        )}
        {list.map(h => <Holding key={h.r.ticker} h={h} open={desk.byTicker.get(h.r.ticker)} fs={fs} narrow={narrow} />)}
      </>}
      <div style={{ ...smallMono(fs), marginTop: 6 }}>conventional sensitivities, not measured betas · {size ? "% = share of invested money, cash left out" : "ranked by number of holdings: Gloomberg has no snapshot of position sizes"} · hover for detail</div>
    </div>
  );
}
