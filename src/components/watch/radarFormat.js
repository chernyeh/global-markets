// Small display helpers for the Watchlist Screen (RadarBoard, RadarDetail).
import { C } from "../macro/macroStyles.js";
import { DRIVER_STATUS } from "../../radarCalc.js";

export const arrow = dir => (dir > 0 ? "▲" : dir < 0 ? "▼" : "·");
export const dirColor = dir => (dir > 0 ? C.green : dir < 0 ? C.red : C.mute);
export const fmtDrv = d => `${d.label} ${d.s > 0 ? "↑" : "↓"}`;
export const statusColor = st => ({ good: C.green, bad: C.red, warn: C.amber, neutral: C.sub }[DRIVER_STATUS[st]?.tone] || C.sub);
