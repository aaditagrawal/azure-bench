# Bounded safety checks

TLA-ts found ten failed invariants. All twelve searches complete on the fix. This checks specific safety properties, not all TypeScript or all possible inputs.

## Reproduce the failures and fixes

Start at the PR head. The first commit (`7a20782`) isolates the original pure functions from Bun, the database and React so TLA-ts can import them. It also adds the models and tests. The next (`7d508b8`) fixes the failures. The original fork base (`d806a08`) has no checker harness.

Use Node with npx (tested on 26.15.1), Bun (1.4.4) and a local test PostgreSQL database (19.0). Set `TEST_DATABASE_URL` to the test database URL. The test creates and drops a random schema. Without that variable, Bun skips the PostgreSQL test. No provider credentials are needed.

```sh
git worktree add --detach ../azure-bench-before 7a207828e7aecc435863159d48762561f951de49
for dir in ../azure-bench-before .; do
  (
    cd "$dir" || exit 1
    bun install --frozen-lockfile || exit 1
    sh verification/check.sh; echo "checker suite: $?"
    bun test verification; echo "tests: $?"
  )
done
bun run typecheck && bunx tsc -p verification && bun run build
```

The script runs `TZ=UTC npx --yes tla@0.0.22 verification/<name>.tla.ts -noTE -deadlock` separately for every model. It reports each checker exit and exits 1 if any fail. `-deadlock` disables deadlock detection: writers and workers can finish normally. There are no fairness assumptions or search cutoffs. The tests use temporary JSON files and exercise the real storage APIs. The overlap test depends on scheduling; the checker explores both orders deterministically.

## Counterexamples and source map

The line numbers below refer to the **original base**. `ProgramCode` coordinates in CLI traces refer to generated code. Each arrow is a step or its consequence, starting from the model's initial state. Counts are **generated / distinct / depth**. Before, the checker stopped on the first violation per model (exit 12). After, all exited 0 with empty queues.

| Model and invariant | Original source and failing sequence | Before | After |
| --- | --- | ---: | ---: |
| `writers` • durable | `src/storage.ts:271–274,188–190` • read(0) → read(1), both see empty → write(0) stores [0] → write(1) replaces it with [1]. Both writes succeeded. | 12/11/5 | 9/9/5 |
| `replay` • unique | `src/storage.ts:271–274` • record a → record a again → [a,a] despite SQL's first-write-wins rule at line 307. | 3/3/3 | 3/2/2 |
| `retention` • keepsNewest | `src/storage.ts:272` • append day 2 → append day 1 with capacity one → day 2 disappears. Time is assigned before requests (`src/bench.ts:580,607–610`). | 8/5/3 | 13/4/2 |
| `order` • freshTimestamp | `src/storage.ts:221–225,236–238` • load existing [day 2, day 1] → the last entry gives day 1 as `generatedAt`. | 3/3/2 | 13/3/2 |
| `zero` • withinLimit | `src/storage.ts:238` • read one row with limit zero → `slice(-0)` returns one. This is a storage API edge, not the dashboard's limit. | 3/2/2 | 73/6/2 |
| `window` • latestWindow | `src/storage.ts:250–257` • query two rows with limit one → ascending LIMIT selects rank 1 instead of 2. The dashboard hits this above 500 retained records. | 3/3/2 | 64/7/2 |
| `summary` • matchesRun | `src/storage.ts:139–167` • normalize(reasoning=1s, text=2s, tokens=2), finish at 3s → 1 token/s after normalization, but summary still says 2. | 4/3/2 | 33/4/2 |
| `schedule` • wholeMinutes | `src/server.ts:90–118` • configure `1.5` minutes → parseInt schedules every minute instead of falling back to 60. | 8/5/2 | 158/9/3 |
| `metric` • validMetric | `web/src/App.tsx:87–88,691,705,381` • open `?metric=constructor` → inherited key passes → selected value has no `stats` function. | 2/2/2 | 22/3/2 |
| `range` • includesLatest | `web/src/App.tsx:913,204–211,145–155` • select Custom with latest at 12:00:00.001 → end becomes 12:00 → record excluded. | 3/3/2 | 9/2/2 |
| `stats` • correctStats | `web/src/lib/metrics.ts:51–81` • mean and worst-tail direction pass both times. | 271/10/2 | 271/10/2 |
| `workers` • exclusive, accounted, boundedRetries | `src/bench.ts:170–197,353–385,404–436` • exclusive claims, terminal counts and retry bounds pass both times. | 1429/589/13 | 1429/589/13 |

## What the checker executes

History models call [history.ts](../src/history.ts): three creation dates, capacity one for late arrivals, capacity two for replay, two dates with a 500-row read, 0–3 rows and limits 0–2, or a single legacy run with 2 or 4 tokens and first events at 1 or 2 seconds. Reads assume valid timestamps and application-generated ASCII IDs. SQL and JSON break timestamp ties by ID. A row limit may split a provider batch.

[schedule.ts](../src/schedule.ts) gets eight interval strings, offsets 0/1 below the interval, and times 0, 59999, 60000, 60001 and 180000 ms. [metrics.ts](../web/src/lib/metrics.ts) gets three metric names, four invalid keys, and pairs of values from 1–3. [range.ts](../web/src/lib/range.ts) gets one UTC row at 0, 1, 31000 or 59999 ms into a minute. The UI treats the last minute as inclusive; explicit seconds retain exact precision. DST transitions are outside the model.

**Two I/O abstractions changed with the implementation.** [writers](writers.tla.ts) calls the actual append function but models two successful snapshot reads and file replacements with capacity two. The added guard represents `proper-lockfile` held from before the read through rename. Separate callers or processes must overlap; one `runBench` records providers sequentially. This assumes cooperating writers, working locks and atomic rename, not crash durability or guaranteed acquisition.

[queryRanks](query.ts) projects SQL ordering, limit and reversal for ranks 1–3 and limits 1–3. [The test](storage.test.ts) compares all nine combinations with real PostgreSQL and also checks ties and the 501-row boundary. It does not prove SQL isolation or migration behavior.

In [the worker model](workers.tla.ts), two workers claim three dense prompt slots with up to three attempts, success or error each time. Claim is atomic before the first await. A retry holds its slot; progress and result publication are collapsed into one terminal step. This checks accounting, not exact microtask order, eventual completion, or SDK-internal retries.

Neither the invariants nor input domains changed between runs. No live Azure/OpenAI calls, unbounded liveness, React rendering, HTTP routing, or third-party internals are verified by these searches.
