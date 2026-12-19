import { isMetricKey, METRICS } from "../web/src/lib/metrics.ts";

let selected = "endToEndTps";
let usable = true;
export function open(value: "ttft" | "streamTps" | "endToEndTps" | "unknown" | "constructor" | "toString" | "__proto__") {
  const key = isMetricKey(value) ? value : "endToEndTps";
  selected = key;
  usable = typeof METRICS[key].stats === "function";
}
export const validMetric = () => usable;
