import { latestHistory } from "../src/history.ts";
import type { BenchmarkRecord } from "../src/storage.ts";

let generatedAt = "";
let latest = "";
export function load(first: 1 | 2, second: 1 | 2) {
  const rows = [first, second].map((day, i) => ({
    id: String(i), createdAt: `2026-01-0${day}T00:00:00Z`,
  })) as BenchmarkRecord[];
  generatedAt = latestHistory(rows, 500).at(-1)?.createdAt ?? "";
  latest = `2026-01-0${Math.max(first, second)}T00:00:00Z`;
}
export const freshTimestamp = () => generatedAt === latest;
