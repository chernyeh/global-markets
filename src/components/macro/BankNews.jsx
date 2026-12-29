import { useState, useEffect } from "react";
import { C, MONO, PLAIN, SERIF, smallMono, useFs } from "./macroStyles.js";
import { Dots } from "../helpers.jsx";
import { ask } from "../../api.js";
import { parseRss, trusted } from "../../macroSpeech.js";
import { fmtStamp } from "../../macroFormat.js";
import { dayMon } from "../../words.js";

// A bank's latest headlines, in its own press's language where it has one. They load when the
// row opens (cached 30 minutes); ⟳ reads them again.
const NEWS_TTL = 30 * 60 * 1000;
const cache = new Map(); // bank id → { at, items, error }

async function loadNews(bank, force = false) {
  const hit = cache.get(bank.id);
  if (!force && hit && Date.now() - hit.at < NEWS_TTL) return hit;
  const res = await Promise.allSettled(bank.news.map(async url => {
    const r = await ask(`/api/rss?url=${encodeURIComponent(url)}`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return parseRss(await r.text());
  }));
  const seen = new Set();
  const items = res.filter(r => r.status === "fulfilled").flatMap(r => r.value)
    .filter(it => !bank.match || bank.match.test(`${it.title} ${it.description}`))
    .sort((a, b) => b.ts - a.ts)
    .filter(it => { const k = it.title.toLowerCase().slice(0, 70); if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, 6);
  const out = { at: Date.now(), items, error: res.every(r => r.status === "rejected") ? "The news feed did not answer." : null };
  cache.set(bank.id, out);
  return out;
}

export default function BankNews({ bank }) {
  const fs = useFs();
  const [reload, setReload] = useState(0);
  const [st, setSt] = useState(null);
  useEffect(() => {
    let live = true;
    loadNews(bank, reload > 0).then(r => { if (live) setSt({ ...r, reload }); }, e => { if (live) setSt({ at: Date.now(), items: [], error: e.message, reload }); });
    return () => { live = false; };
  }, [bank, reload]);
  const busy = !st || st.reload !== reload, box = { borderTop: `1px solid ${C.line2}`, marginTop: 6, paddingTop: 5 };
  if (!st) return <div style={{ ...box, color: C.sub }}>Loading its headlines…</div>;
  return (
    <div style={box}>
      {st.items.map(it => (
        <div key={it.link || it.title} style={{ display: "grid", gridTemplateColumns: `${fs(40)}px minmax(0,1fr)`, gap: 8, alignItems: "baseline", padding: "3px 0" }}>
          <span style={{ color: C.sub }}>{dayMon(it.date)}</span>
          <span style={{ fontFamily: SERIF, fontSize: fs(12), lineHeight: 1.35, minWidth: 0 }}>
            <a href={it.link} target="_blank" rel="noreferrer" style={{ color: C.ink, textDecoration: "none" }}>{it.title}</a>
            {" "}<span style={smallMono(fs, trusted(it.outlet, bank.id) ? C.blue : C.amber)}>{it.outlet || "unknown outlet"}{trusted(it.outlet, bank.id) ? "" : ", unverified"}</span>
          </span>
        </div>
      ))}
      {!st.items.length && <div style={{ color: C.sub }}>{st.error || "No headlines in the window."}</div>}
      <div style={{ color: C.sub, marginTop: 3 }}>
        Google News, {fmtStamp(st.at)}
        <button type="button" className="gm-hit" onClick={() => setReload(n => n + 1)} disabled={busy} aria-label="Read the headlines again" title="Read again"
          style={{ ...PLAIN, padding: "6px 12px", margin: "-6px 0", fontFamily: MONO, fontSize: fs(12), lineHeight: 1, color: C.red }}>{busy ? <Dots /> : "⟳"}</button>
        <a className="gm-jump" href={bank.link} target="_blank" rel="noreferrer" style={{ color: C.blue }}>{bank.full} ↗</a>
      </div>
    </div>
  );
}
