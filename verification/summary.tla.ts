import { normalizeRecord } from "../src/history.ts";
import type { BenchmarkRecord } from "../src/storage.ts";

let summary = 0;
let rate = 0;
export function normalize(reasoning: 1 | 2, text: 1 | 2, tokens: 2 | 4) {
  // Legacy rate and summary agree before normalization, using first text.
  const oldRate = tokens / (3 - text);
  const record = normalizeRecord({
    runs: [{
      outputTokens: tokens, totalSeconds: 3, streamSeconds: 3 - text,
      streamTps: oldRate, timeToFirstTokenSeconds: text,
      timeToFirstReasoningSummarySeconds: reasoning, endToEndTps: tokens / 3, costUsd: 0,
    }],
    summary: { averageStreamTps: oldRate },
  } as BenchmarkRecord);
  rate = record.runs[0].streamTps;
  summary = record.summary.averageStreamTps;
}
export const matchesRun = () => summary === rate;
