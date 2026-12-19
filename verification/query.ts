// Ranks are unique creation times, 1 being the oldest. Project ORDER BY
// and LIMIT, not PostgreSQL's implementation or its transaction semantics.
export const queryRanks = (count: number, limit: number) =>
  [1, 2, 3].slice(0, count).sort((a, b) => b - a).slice(0, limit).reverse();
