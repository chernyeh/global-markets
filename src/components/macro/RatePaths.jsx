import { useEffect, useMemo, useRef, useState } from "react";
import { BANK_HUE, C, MONO, useFs } from "./macroStyles.js";
import { dayMon, monYear } from "../../words.js";

// Three policy rates on one scale: the past year as it was set (solid steps), then what markets
// price meeting by meeting (dashed). Touch or arrow keys read any date.
const DAY = 86400000, H = 150, TOP = 16, FOOT = 19;
const pct = v => `${v.toFixed(2)}%`;

// The rate in force on a date, or the one expected after the latest meeting by then.
const at = (b, d, today) => (d <= today ? b.past : b.path).filter(p => p[0] <= d).at(-1)?.[1] ?? null;

export default function RatePaths({ chart }) {
  const fs = useFs(), box = useRef(null);
  const [w, setW] = useState(0), [on, setOn] = useState(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!on) return;
    const away = e => { if (!box.current?.contains(e.target)) setOn(null); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [on]);
  const { from, to, today, banks } = chart;
  const stops = useMemo(() => [...new Set(banks.flatMap(b => [...b.past, ...b.path].map(p => p[0])))].sort(), [banks]);

  const px = fs(10), left = px * 0.62 * 2 + 5, right = px * 0.62 * 9 + 8, t0 = Date.parse(from), span = Date.parse(to) - t0 || DAY;
  const all = banks.flatMap(b => [...b.past, ...b.path].map(p => p[1])), lo = Math.floor(Math.min(...all)), hi = Math.max(lo + 1, Math.ceil(Math.max(...all)));
  const x = d => left + (Date.parse(d) - t0) / span * (w - left - right), y = v => TOP + (hi - v) / (hi - lo) * (H - TOP - FOOT);
  const step = hi - lo > 6 ? 2 : 1, grid = Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const line = b => b.past.map((p, i) => (i ? `H${x(p[0]).toFixed(1)}V${y(p[1]).toFixed(1)}` : `M${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`)).join("");
  const ends = banks.map(b => ({ id: b.id, name: b.name, v: (b.path.at(-1) || b.past.at(-1))[1] })).sort((a, b) => b.v - a.v).map(e => ({ ...e, y: y(e.v) }));
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + px + 2);          // names never overlap

  // The past is read by the day, the future by the meeting.
  const read = e => {
    const r = box.current.getBoundingClientRect(), d = new Date(t0 + Math.max(0, Math.min(1, (e.clientX - r.left - left) / (w - left - right))) * span).toISOString().slice(0, 10);
    const ahead = stops.filter(s => s > today);
    setOn(d <= today || !ahead.length ? (d < today ? d : today) : ahead.reduce((a, s) => (Math.abs(x(s) - x(d)) < Math.abs(x(a) - x(d)) ? s : a)));
  };
  const key = e => {
    const i = on ? stops.findLastIndex(s => s <= on) : stops.indexOf(today), go = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === "Escape") setOn(null);
    if (!go) return;
    e.preventDefault();
    setOn(stops[Math.max(0, Math.min(stops.length - 1, i + (on ? go : 0)))]);
  };
  const text = { fontFamily: MONO, fontSize: px }, mark = (d, label, anchor) => <text x={x(d)} y={H - 4} textAnchor={anchor} style={text} fill={C.sub}>{label}</text>;
  return (
    <div ref={box} tabIndex={0} role="img" onPointerDown={read} onPointerMove={e => { if (e.pointerType === "mouse" || e.buttons) read(e); }} onPointerLeave={e => { if (e.pointerType === "mouse") setOn(null); }} onKeyDown={key} onBlur={() => setOn(null)}
      aria-label={`Policy rates over the past year and as priced. ${banks.map(b => `${b.name} ${b.past.length ? pct(b.past.at(-1)[1]) : "not loaded"} now${b.path.length ? `, ${pct(b.path.at(-1)[1])} by ${monYear(b.path.at(-1)[0])}` : ""}`).join("; ")}. Arrow keys read each date.`}
      style={{ position: "relative", height: H, touchAction: "pan-y", cursor: "crosshair", margin: "2px 0 8px" }}>
      {w > 0 && (
        <svg width={w} height={H} aria-hidden="true" style={{ display: "block", overflow: "visible" }}>
          {grid.map(g => <g key={g}><line x1={left} x2={w - right} y1={y(g)} y2={y(g)} stroke={C.line2} /><text x={0} y={y(g) + 4} style={text} fill={C.sub}>{g}%</text></g>)}
          <line x1={x(today)} x2={x(today)} y1={TOP - 3} y2={H - FOOT} stroke={C.sub} strokeDasharray="1 3" />
          <text x={x(today)} y={px - 2} textAnchor="middle" style={text} fill={C.sub}>today</text>
          {mark(from, monYear(from), "start")}{mark(to, monYear(to), "end")}
          {banks.map(b => (
            <g key={b.id} fill="none" stroke={BANK_HUE[b.id]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
              {b.past.length > 0 && <path d={line(b)} />}
              {b.path.length > 0 && <path d={`M${b.path.map(p => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join("L")}`} strokeDasharray="4 5" />}
            </g>
          ))}
          {ends.map(e => <text key={e.id} x={w - right + 6} y={e.y + 4} style={text} fill={C.ink}>{e.name} {pct(e.v)}</text>)}
          {on && <line x1={x(on)} x2={x(on)} y1={TOP} y2={H - FOOT} stroke={C.ink} strokeOpacity={0.4} />}
          {on && banks.map(b => { const v = at(b, on, today); return v === null ? null : <circle key={b.id} cx={x(on)} cy={y(v)} r={4} fill={BANK_HUE[b.id]} stroke="#fff" strokeWidth={1.5} />; })}
        </svg>
      )}
      {on && (
        <div aria-hidden="true" style={{ position: "absolute", top: TOP, ...(x(on) > w / 2 ? { right: w - x(on) + 9 } : { left: x(on) + 9 }), background: "#fff", border: `1px solid ${C.line}`, borderRadius: 6, boxShadow: "0 4px 18px rgba(0,0,0,0.12)",
          padding: "5px 9px", fontFamily: MONO, fontSize: px, lineHeight: 1.45, color: C.ink, whiteSpace: "nowrap", pointerEvents: "none" }}>
          <div style={{ color: C.sub }}>{dayMon(on)} {on.slice(0, 4)}{on > today ? ", expected" : ""}</div>
          {banks.map(b => { const v = at(b, on, today); return v === null ? null : <div key={b.id} style={{ display: "flex", gap: 7, alignItems: "center" }}><i style={{ width: 9, height: 2, background: BANK_HUE[b.id] }} />{b.name} {pct(v)}</div>; })}
        </div>
      )}
    </div>
  );
}
