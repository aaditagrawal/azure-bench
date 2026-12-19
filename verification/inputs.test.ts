import { expect, test } from "bun:test";
import { nextScheduledBenchAt, parseMinutes } from "../src/schedule";
import { isMetricKey } from "../web/src/lib/metrics";
import { defaultCustomRangeForHistory, filterChartRange } from "../web/src/lib/range";
import type { BenchmarkRecord } from "../web/src/types";

test("only complete decimal minute settings are accepted", () => {
  for (const invalid of ["1.5", "5min", "1e2", "", "0", "1441"]) {
    expect(parseMinutes(invalid, 1, 1440)).toBeNull();
  }
  expect(parseMinutes("1440", 1, 1440)).toBe(1440);
  expect(parseMinutes("0", 0, 59)).toBe(0);
  expect(parseMinutes("60", 0, 59)).toBeNull();
  expect(nextScheduledBenchAt(60000, 180000, 60000).getTime()).toBe(240000);
});

test("inherited names are not dashboard metrics", () => {
  for (const key of [null, "toString", "constructor", "__proto__", "unknown"]) {
    expect(isMetricKey(key)).toBe(false);
  }
  for (const key of ["streamTps", "endToEndTps", "ttft"]) expect(isMetricKey(key)).toBe(true);
});

test("Custom includes the selected final minute but no part of the next", () => {
  const history = ["11:59:59.999", "12:00:00.001", "12:00:59.999", "12:01:00.000"].map(time =>
    ({ createdAt: `2026-01-01T${time}` }) as BenchmarkRecord);
  const range = defaultCustomRangeForHistory(history.slice(0, 2));
  expect(filterChartRange(history, "custom", range)).toEqual(history.slice(0, 3));
  expect(filterChartRange(history, "custom", { start: range.end, end: "" })).toEqual(history.slice(1));
  expect(filterChartRange(history, "custom", { ...range, end: `${range.end}:00.001` })).toEqual(history.slice(0, 2));
});
