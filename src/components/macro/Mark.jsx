import { STANCE } from "../../data/macroSpeakers.js";

// ▲ hawkish, or a hike · ◆ neutral · ▼ dovish, or a cut. Drawn, not typed, so it looks the same
// on every phone; hollow when only a lesser outlet reports it.
const SHAPE = { 1: "5,1 9.4,8.8 0.6,8.8", 0: "5,0.8 9.2,5 5,9.2 0.8,5", "-1": "5,9 9.4,1.2 0.6,1.2" };
export default function Mark({ stance, soft = false, size = 10, style }) {
  const { color, label } = STANCE[Math.max(-2, Math.min(2, stance))], edge = stance === 0 ? "#6b6b6b" : color;
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" role="img" aria-label={`${label}${soft ? ", a lesser outlet only" : ""}`} style={{ flexShrink: 0, ...style }}>
      <polygon points={SHAPE[Math.sign(stance)]} fill={soft ? "#fff" : edge} stroke={edge} strokeWidth={soft ? 1.3 : 0.6} strokeLinejoin="round" />
    </svg>
  );
}

// What the marks mean, in one line: [[stance, word], …].
export function MarkKey({ marks }) {
  return marks.map(([stance, word]) => <span key={word} style={{ marginRight: 9, whiteSpace: "nowrap" }}><Mark stance={stance} size={9} /> {word}</span>);
}
