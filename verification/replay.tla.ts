import { appendHistory } from "../src/history.ts";
import type { BenchmarkRecord } from "../src/storage.ts";

let rows: BenchmarkRecord[] = [];
export function record() {
  rows = appendHistory(rows, { id: "a", createdAt: "2026-01-01T00:00:00Z" } as BenchmarkRecord, 2);
}
export const unique = () => rows.length <= 1;
