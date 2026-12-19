export const parseMinutes = (raw: string, min: number, max: number): number | null => {
  if (!/^\d+$/.test(raw.trim())) return null;
  const value = Number(raw);
  return value >= min && value <= max ? value : null;
};

export const nextScheduledBenchAt = (now: number, intervalMs: number, offsetMs: number): Date => {
  const elapsedSinceOffset = now - offsetMs;
  const nextRun =
    Math.floor(elapsedSinceOffset / intervalMs + 1) * intervalMs + offsetMs;
  return new Date(nextRun);
};
