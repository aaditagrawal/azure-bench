import { METRICS } from "../web/src/lib/metrics.ts";
import type { BenchmarkRecord, BenchmarkRun } from "../web/src/types.ts";

let mean = 0;
let p90 = 0;
let expectedMean = 0;
let expectedTail = 0;
export function measure(metric: "streamTps" | "endToEndTps" | "ttft", a: 1 | 2 | 3, b: 1 | 2 | 3) {
  const field = metric === "ttft" ? "timeToFirstTokenSeconds" : metric;
  const runs: Partial<BenchmarkRun>[] = [{ [field]: a }, { [field]: b }];
  const stats = METRICS[metric].stats({ runs } as BenchmarkRecord);
  mean = stats?.mean ?? -1;
  p90 = stats?.p90 ?? -1;
  expectedMean = (a + b) / 2;
  expectedTail = metric === "ttft" ? Math.max(a, b) : Math.min(a, b);
}
export const correctStats = () => mean === expectedMean && p90 === expectedTail;
