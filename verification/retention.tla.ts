import { appendHistory } from "../src/history.ts";
import type { BenchmarkRecord } from "../src/storage.ts";

let rows: BenchmarkRecord[] = [];
let newest = 0;
export function append(rank: 1 | 2 | 3) {
  const row = { id: String(rank), createdAt: `2026-01-0${rank}T00:00:00Z` } as BenchmarkRecord;
  rows = appendHistory(rows, row, 1);
  newest = Math.max(newest, rank);
}
export const keepsNewest = () => newest === 0 || (rows.length === 1 && rows[0].id === String(newest));
