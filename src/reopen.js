import { lazy } from "react";

// A page's code is fetched the first time the page is opened. It can be missing by then: the app
// stays open on a phone for days, and a release replaces the files on the server. Loading the app
// afresh cures that, so it is done once by itself, coming back to the same page
// (src/components/PageGuard.jsx). Once a minute at most, so a page that keeps failing never loops.
const KEY = "gm_reopen_v1", MINUTE = 60 * 1000;
const last = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };

export const later = load => lazy(() => load().catch(e => { throw Object.assign(e, { missing: true }); }));

// Notes the page to come back to. False when it can't be noted.
export function noteReopen(view, now = Date.now()) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ view, at: now })); return true; } catch { return false; }
}
export const mayReopen = (view, now = Date.now()) => !(now - last()?.at < MINUTE) && noteReopen(view, now);
// The page to open on after such a load.
export const reopened = (now = Date.now()) => { const r = last(); return r && now - r.at < MINUTE ? r.view : null; };
