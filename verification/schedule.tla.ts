import { nextScheduledBenchAt, parseMinutes } from "../src/schedule.ts";

let minutes = 60;
let expected = 60;
let aligned = true;

export function configure(raw: "0" | "1" | "5" | "1440" | "1441" | "1.5" | "5min" | "") {
  minutes = parseMinutes(raw, 1, 1440) ?? 60;
  expected = raw === "1" || raw === "5" || raw === "1440" ? Number(raw) : 60;
}

export function tick(now: 0 | 59999 | 60000 | 60001 | 180000, offset: 0 | 1) {
  if (offset >= minutes) return;
  const intervalMs = minutes * 60000;
  const next = nextScheduledBenchAt(now, intervalMs, offset * 60000).getTime();
  aligned = next > now && next <= now + intervalMs && next % intervalMs === offset * 60000;
}

export const wholeMinutes = () => minutes === expected;
export const nextSlot = () => aligned;
