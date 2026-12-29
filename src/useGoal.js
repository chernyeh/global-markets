import { useCallback, useEffect, useState } from "react";

// Rows that open in place, and the row a link from another page points to. A linked row
// starts open and is brought to just under the page header, which stays on screen.
//   const [open, toggle] = useOpenRows(goal, ready);
export function useOpenRows(goal, ready = true) {
  const [open, setOpen] = useState(() => (goal ? { [goal]: true } : {}));
  const toggle = useCallback(id => setOpen(o => ({ ...o, [id]: !o[id] })), []);
  useEffect(() => { if (goal && ready) showRow(goal); }, [goal, ready]);
  return [open, toggle];
}

export function showRow(id) {
  const row = document.querySelector(`[data-row="${id}"]`), bar = document.querySelector("header");
  if (!row) return;
  window.scrollBy(0, row.getBoundingClientRect().top - (bar ? bar.getBoundingClientRect().bottom : 0) - 10);
  row.querySelector("button")?.focus({ preventScroll: true });
}
