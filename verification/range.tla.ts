import { defaultCustomRangeForHistory, filterChartRange } from "../web/src/lib/range.ts";
import type { BenchmarkRecord } from "../web/src/types.ts";

let included = true;
let end = "";
export function selectCustom(seconds: "00.000" | "00.001" | "31.000" | "59.999") {
  const history = [{ createdAt: `2026-01-01T12:00:${seconds}Z` }] as BenchmarkRecord[];
  const range = defaultCustomRangeForHistory(history);
  end = range.end;
  included = filterChartRange(history, "custom", range).length === 1;
}
export const includesLatest = () => included;
