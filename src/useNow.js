import { useState, useEffect } from "react";
// The time, refreshed every `ms`, for anything on screen that ages.
export function useNow(ms = 60 * 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}
// A time as the reader's own calendar date, "YYYY-MM-DD".
export const localDay = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// Today's date, "YYYY-MM-DD": it changes once a day, so nothing worked out from it is redone every minute.
export function useToday() {
  const [day, setDay] = useState(() => localDay(Date.now()));
  useEffect(() => { const id = setInterval(() => setDay(localDay(Date.now())), 60 * 1000); return () => clearInterval(id); }, []);
  return day;
}
