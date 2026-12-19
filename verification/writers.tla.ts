import { appendHistory } from "../src/history.ts";
import type { BenchmarkRecord } from "../src/storage.ts";

// Model successful file operations as snapshot reads and replacement writes.
let phase = [0, 0];
let snapshots: BenchmarkRecord[][] = [[], []];
let stored: BenchmarkRecord[] = [];

export function read(i: 0 | 1) {
  // Phase 1 holds the file lock from before read until after rename.
  if (phase[i] !== 0 || phase[1 - i] === 1) return;
  snapshots[i] = stored.slice();
  phase[i] = 1;
}

export function write(i: 0 | 1) {
  if (phase[i] !== 1) return;
  const row = { id: String(i), createdAt: `2026-01-01T00:0${i}:00Z` } as BenchmarkRecord;
  stored = appendHistory(snapshots[i], row, 2);
  phase[i] = 2;
}

export const durable = () => phase.every((p, i) => p !== 2 || stored.some(row => row.id === String(i)));
