import type { BenchResult, BenchmarkRecord, BenchmarkSummary } from "./storage";

export const summarizeResults = (results: BenchResult[]): BenchmarkSummary => {
  if (results.length === 0) {
    return {
      averageStreamTps: 0,
      averageEndToEndTps: 0,
      totalCostUsd: 0,
      totalOutputTokens: 0,
      totalReasoningTokens: 0,
    };
  }

  const averageStreamTps =
    results.reduce((sum, result) => sum + result.streamTps, 0) / results.length;
  const averageEndToEndTps =
    results.reduce((sum, result) => sum + result.endToEndTps, 0) / results.length;
  const totalCostUsd = results.reduce((sum, result) => sum + result.costUsd, 0);
  const totalOutputTokens = results.reduce(
    (sum, result) => sum + result.outputTokens,
    0,
  );
  const totalReasoningTokens = results.reduce(
    (sum, result) => sum + (result.reasoningTokens ?? 0),
    0,
  );

  return {
    averageStreamTps,
    averageEndToEndTps,
    totalCostUsd,
    totalOutputTokens,
    totalReasoningTokens,
  };
};

const normalizeRun = (run: BenchResult): BenchResult => {
  const firstOutputSeconds = [
    run.timeToFirstReasoningSummarySeconds,
    run.timeToFirstTokenSeconds,
  ]
    .filter((v): v is number => v !== undefined)
    .sort((a, b) => a - b)[0];
  const streamSeconds =
    firstOutputSeconds === undefined
      ? run.streamSeconds
      : Math.max(run.totalSeconds - firstOutputSeconds, 0.001);

  return {
    ...run,
    attempts: run.attempts ?? 1,
    reasoningSummary: run.reasoningSummary ?? undefined,
    timeToFirstReasoningSummarySeconds:
      run.timeToFirstReasoningSummarySeconds ?? undefined,
    streamSeconds,
    streamTps: run.outputTokens / streamSeconds,
  };
};

export const normalizeRecord = (record: BenchmarkRecord): BenchmarkRecord => {
  const runs = record.runs.map(normalizeRun);
  return {
    ...record,
    reasoningSummary: record.reasoningSummary ?? undefined,
    runs,
    summary: summarizeResults(runs),
    failures: record.failures ?? [],
  };
};

export const latestHistory = (history: BenchmarkRecord[], limit?: number) => {
  if (limit === 0) return [];

  // Match PostgreSQL's first-write-wins and its tie break for a provider batch.
  const records = new Map<string, BenchmarkRecord>();
  for (const row of history) {
    if (!records.has(row.id)) records.set(row.id, row);
  }
  const ordered = [...records.values()].sort((a, b) =>
    Date.parse(a.createdAt) - Date.parse(b.createdAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  return limit === undefined ? ordered : ordered.slice(-limit);
};

export const appendHistory = (
  history: BenchmarkRecord[],
  record: BenchmarkRecord,
  limit: number,
) => latestHistory([...history, record], limit);
