import { latestHistory } from "../src/history.ts";
import type { BenchmarkRecord } from "../src/storage.ts";

let requested = 0;
let returned = 0;
export function read(count: 0 | 1 | 2 | 3, limit: 0 | 1 | 2) {
  const rows = ["01", "02", "03"].map(day => ({
    id: day, createdAt: `2026-01-${day}T00:00:00Z`,
  })) as BenchmarkRecord[];
  requested = limit;
  returned = latestHistory(rows.slice(0, count), limit).length;
}
export const withinLimit = () => returned <= requested;
