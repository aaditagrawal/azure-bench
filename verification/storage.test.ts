import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import postgres from "postgres";
import {
  historyPath, readBenchmarkHistory, readDashboardResults, recordBenchmark,
  type BenchmarkRecord,
} from "../src/storage";
import { queryRanks } from "./query";

const cwd = process.cwd();
const databaseUrl = Bun.env.DATABASE_URL;
let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "azure-bench-"));
  process.chdir(dir);
  delete Bun.env.DATABASE_URL;
});

afterEach(async () => {
  process.chdir(cwd);
  if (databaseUrl === undefined) delete Bun.env.DATABASE_URL;
  else Bun.env.DATABASE_URL = databaseUrl;
  await rm(dir, { recursive: true, force: true });
});

const record = (day: number): BenchmarkRecord => ({
  id: String(day), createdAt: new Date(Date.UTC(2026, 0, day)).toISOString(),
  provider: "Azure", deployment: "test", reasoningEffort: "high", reasoningSummary: undefined,
  pricing: { inputPerMillion: 5, outputPerMillion: 30 }, prompts: 1,
  summary: {
    averageStreamTps: 2, averageEndToEndTps: 2 / 3,
    totalCostUsd: 0, totalOutputTokens: 2, totalReasoningTokens: 0,
  },
  runs: [{
    index: 1, prompt: "test", outputTokens: 2, inputTokens: undefined, totalTokens: undefined,
    reasoningTokens: undefined, reasoningSummary: undefined, attempts: 1, costUsd: 0,
    totalSeconds: 3, timeToFirstTokenSeconds: 2, timeToFirstReasoningSummarySeconds: 1,
    streamSeconds: 1, streamTps: 2, endToEndTps: 2 / 3,
  }],
  failures: [],
});

const ids = async (limit?: number) => (await readBenchmarkHistory({ limit })).map(r => r.id);

test("a legacy text-only rate is corrected in both the run and its summary", async () => {
  await Bun.write(historyPath, JSON.stringify([record(1)]));
  const [row] = await readBenchmarkHistory();
  expect(row.runs[0].streamTps).toBe(1);
  expect(row.summary.averageStreamTps).toBe(1);
  expect(row.summary.totalOutputTokens).toBe(2);
});

test("zero returns no rows; omitted limit still returns the full history", async () => {
  await recordBenchmark(record(1), 2);
  expect(await ids()).toEqual(["1"]);
  expect(await ids(0)).toEqual([]);
});

test("dashboard uses event time even for an out-of-order existing file", async () => {
  await Bun.write(historyPath, JSON.stringify([record(2), record(1)]));
  expect((await readDashboardResults()).generatedAt).toBe(record(2).createdAt);
  expect(await ids(1)).toEqual(["2"]);
});

test("a late completion cannot displace a newer run", async () => {
  await recordBenchmark(record(2), 1);
  await recordBenchmark(record(1), 1);
  expect(await ids()).toEqual(["2"]);
});

test("replaying an ID preserves the first write and the other provider", async () => {
  await recordBenchmark(record(1), 2);
  await recordBenchmark({ ...record(1), deployment: "replay" }, 2);
  expect(await ids()).toEqual(["1"]);
  expect((await readBenchmarkHistory())[0].deployment).toBe("test");
  await recordBenchmark({ ...record(1), id: "b", provider: "OpenAI" }, 2);
  expect(await ids()).toEqual(["1", "b"]);
});

test("both overlapping writers survive; a failed read releases the writer", async () => {
  await Bun.write(historyPath, "bad JSON");
  await expect(recordBenchmark(record(1), 2)).rejects.toThrow();
  await Bun.write(historyPath, "[]");
  await Promise.all([recordBenchmark(record(1), 2), recordBenchmark(record(2), 2)]);
  expect(await ids()).toEqual(["1", "2"]);
});

test.skipIf(!Bun.env.TEST_DATABASE_URL)("PostgreSQL agrees with model and returns the newest window", async () => {
  const url = new URL(Bun.env.TEST_DATABASE_URL!);
  const schema = `bench_${crypto.randomUUID().replaceAll("-", "")}`;
  const admin = postgres(url.href, { onnotice: () => undefined });
  try {
    await admin`create schema ${admin(schema)}`;
    url.searchParams.set("search_path", schema);
    Bun.env.DATABASE_URL = url.href;
    for (let count = 1; count <= 3; count++) {
      await recordBenchmark(record(count), 4);
      for (let limit = 1; limit <= 3; limit++) {
        expect(await ids(limit)).toEqual(queryRanks(count, limit).map(String));
      }
    }
    expect(await ids()).toEqual(["1", "2", "3"]);
    expect(await ids(0)).toEqual([]);
    expect(await ids(2)).toEqual(["2", "3"]);
    await recordBenchmark({ ...record(3), id: "b", provider: "OpenAI" }, 2);
    expect(await ids()).toEqual(["3", "b"]);
    expect(await ids(1)).toEqual(["b"]);

    // Exercise the dashboard's actual boundary, with unique creation times.
    const table = admin(`${schema}.benchmark_runs`);
    await admin`truncate ${table}`;
    await admin`
      insert into ${table} (id, created_at, deployment, reasoning_effort, pricing, prompts, summary, runs)
      select i::text, timestamptz '2026-01-01 00:00 UTC' + i * interval '1 minute',
             'test', 'high', '{}', 0, '{}', '[]'
      from generate_series(1, 501) i`;
    const dashboard = await readDashboardResults();
    expect(dashboard.history.length).toBe(500);
    expect(dashboard.history[0].id).toBe("2");
    expect(dashboard.generatedAt).toBe("2026-01-01T08:21:00.000Z");
  } finally {
    await admin`drop schema if exists ${admin(schema)} cascade`;
    await admin.end();
  }
});
