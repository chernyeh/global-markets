import { WINDOW_OPTIONS } from "../format.js";

export function Dots({color="#c0392b"}) {
  return (
    <span style={{display:"inline-flex",gap:3,alignItems:"center"}}>
      {[0,1,2].map(i=>(
        <span key={i} style={{width:4,height:4,borderRadius:"50%",background:color,
          animation:"pulse 1.2s ease-in-out infinite",animationDelay:`${i*0.2}s`}}/>
      ))}
    </span>
  );
}

// Row of window chips (3h · 6h · … · All) for picking how far back a
// briefing/summary should reach. Mirrors the selector on the Breaking tab.
export function WindowSelector({ value, onChange, color = "#c0392b" }) {
  return (
    <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
      {WINDOW_OPTIONS.map(o=>(
        <button key={o.h} onClick={()=>onChange(o.h)}
          style={{fontFamily:"'DM Mono',monospace",fontSize:10,padding:"2px 7px",borderRadius:3,cursor:"pointer",
            border:value===o.h?`1px solid ${color}`:"1px solid #ddd",
            background:value===o.h?color:"#fff",color:value===o.h?"#fff":"#888"}}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tag({children,color="#c0392b",onClick}) {
  return (
    <span onClick={onClick} style={{fontSize:10,padding:"1px 6px",borderRadius:3,
      fontFamily:"'DM Mono',monospace",background:`${color}18`,color,
      border:`1px solid ${color}44`,whiteSpace:"nowrap",cursor:onClick?"pointer":"default"}}>
      {children}
    </span>
  );
}
