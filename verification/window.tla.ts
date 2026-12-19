// SQL projection, cross-checked against PostgreSQL in storage.test.ts.
import { queryRanks } from "./query.ts";

let rows: number[] = [];
let newest = 0;
let size = 0;

export function query(count: 1 | 2 | 3, limit: 1 | 2 | 3) {
  newest = count;
  size = Math.min(count, limit);
  rows = queryRanks(count, limit);
}

export const latestWindow = () => rows.length === size &&
  rows.every((rank, index) => rank === newest - size + index + 1);
