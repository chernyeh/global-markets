import { useState } from "react";

// Drop-in <button> with onMouseOver/Out hover highlight baked in.
// Pass `style` for base styles and `hoverStyle` to override on hover.
export default function HoverButton({ style, hoverStyle = { background: "#f5f5f5" }, children, ...props }) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      {...props}
      style={{ ...style, ...(hovered && !props.disabled ? hoverStyle : {}) }}
      onMouseOver={() => setHovered(true)}
      onMouseOut={() => setHovered(false)}
    >
      {children}
    </button>
  );
}
