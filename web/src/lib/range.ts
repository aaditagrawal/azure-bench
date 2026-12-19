import type { BenchmarkRecord } from "@/types";

export type ChartRange = "24h" | "4h" | "custom";
export type CustomChartRange = {
  start: string;
  end: string;
};

const HOUR_MS = 60 * 60 * 1000;
const CHART_WINDOW_MS = { "24h": 24 * HOUR_MS, "4h": 4 * HOUR_MS };

const latestHistoryTime = (history: BenchmarkRecord[]): number | null => {
  const latestTime = history.reduce((latest, record) => {
    const time = new Date(record.createdAt).getTime();
    return Number.isFinite(time) ? Math.max(latest, time) : latest;
  }, Number.NEGATIVE_INFINITY);
  return Number.isFinite(latestTime) ? latestTime : null;
};

export const filterChartRange = (
  history: BenchmarkRecord[],
  range: ChartRange,
  customRange: CustomChartRange,
): BenchmarkRecord[] => {
  if (history.length === 0) return history;

  if (range === "custom") {
    const startTime = parseDateTimeInput(customRange.start);
    let endTime = parseDateTimeInput(customRange.end);
    // The picker shows minutes. Preserve exact times in links with seconds.
    if (endTime !== null && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(customRange.end)) {
      endTime += 60_000 - 1;
    }
    if (startTime === null && endTime === null) return history;

    return history.filter((record) => {
      const time = new Date(record.createdAt).getTime();
      if (!Number.isFinite(time)) return false;
      if (startTime !== null && time < startTime) return false;
      if (endTime !== null && time > endTime) return false;
      return true;
    });
  }

  const latestTime = latestHistoryTime(history);
  if (latestTime === null) return history;
  const cutoff = latestTime - CHART_WINDOW_MS[range];
  return history.filter((record) => new Date(record.createdAt).getTime() >= cutoff);
};

const padDatePart = (value: number): string => value.toString().padStart(2, "0");

const toDateTimeInputValue = (time: number): string => {
  const date = new Date(time);
  return [
    date.getFullYear(),
    padDatePart(date.getMonth() + 1),
    padDatePart(date.getDate()),
  ].join("-") + `T${padDatePart(date.getHours())}:${padDatePart(date.getMinutes())}`;
};

export const parseDateTimeInput = (value: string): number | null => {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
};

export const defaultCustomRangeForHistory = (
  history: BenchmarkRecord[],
): CustomChartRange => {
  const latestTime = latestHistoryTime(history) ?? Date.now();
  return {
    start: toDateTimeInputValue(latestTime - CHART_WINDOW_MS["4h"]),
    end: toDateTimeInputValue(latestTime),
  };
};
