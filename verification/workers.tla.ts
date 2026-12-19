// src/bench.ts: two workers, three dense prompts, default three attempts.
// No await between reading nextIndex and claiming its slot. A retry
// keeps that worker busy; only a terminal outcome updates progress.
let next = 0;
let slot = [-1, -1];
let attempts = [0, 0, 0];
let results = [0, 0, 0];
let done = 0;

export function claim(worker: 0 | 1) {
  if (slot[worker] !== -1 || next >= 3) return;
  slot[worker] = next;
  next += 1;
}

export function settle(worker: 0 | 1, success: boolean) {
  const index = slot[worker];
  if (index === -1) return;
  attempts[index] += 1;
  if (!success && attempts[index] < 3) return;
  results[index] = success ? 1 : -1;
  done += 1;
  slot[worker] = -1;
}

export const exclusive = () => slot[0] === -1 || slot[0] !== slot[1];
export const accounted = () => done === results.filter(r => r !== 0).length &&
  next === done + slot.filter(i => i !== -1).length;
export const boundedRetries = () => attempts.every((n, i) =>
  n <= 3 && (results[i] !== -1 || n === 3) && (results[i] !== 0 || n < 3));
