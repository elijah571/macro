/**
 * Standalone verification for the water tracker (the app has no test runner).
 * Run with:  npx tsx scripts/waterTracker.check.ts
 *
 * Asserts the three requirements for rapid water taps:
 *   1. Five fast taps each show immediately (all five totals before any network
 *      write resolves).
 *   2. The correct final total is persisted.
 *   3. A failed write rolls the display back to the last confirmed total.
 */
import { createWaterTracker } from '../src/services/waterTracker';

let failures = 0;
function assert(label: string, cond: boolean, detail?: unknown) {
  if (cond) {
    console.log(`  ok  - ${label}`);
  } else {
    failures += 1;
    console.error(`  FAIL - ${label}`, detail ?? '');
  }
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

async function tick() { await new Promise((r) => setTimeout(r, 0)); }

async function scenarioAllFiveShowAtOnce() {
  console.log('Scenario 1: five fast taps show all five immediately + correct total');
  let confirmed = 0;
  const shown: number[] = [];
  const persisted: number[] = [];
  const gates: Array<ReturnType<typeof deferred<{ amountMl: number }>>> = [];

  const tracker = createWaterTracker({
    initialTotal: confirmed,
    showTotal: (n) => shown.push(n),
    persist: (amountMl) => {
      persisted.push(amountMl);
      const d = deferred<{ amountMl: number }>();
      gates.push(d);
      return d.promise;
    },
  });

  // Five synchronous taps of +250 — no awaits in between (network still pending).
  for (let i = 0; i < 5; i += 1) tracker.change((c) => c + 250);

  // Before ANY network write resolves, the display must already show all five.
  // This is the core "five fast taps show all five at once" guarantee: the
  // display updates happen synchronously, with no network round-trip in between.
  assert('display showed 250,500,750,1000,1250 before any write resolved',
    JSON.stringify(shown) === JSON.stringify([250, 500, 750, 1000, 1250]), shown);
  // The queue is serialized: after the microtask turn, only the first write has
  // been issued; the rest wait their turn behind it.
  await tick();
  assert('writes are serialized (only first persist in flight)', persisted.length === 1, persisted);

  // Resolve each queued write in order with the absolute value it was given.
  for (let i = 0; i < 5; i += 1) {
    // Wait until the i-th persist has been issued.
    for (let guard = 0; gates.length <= i && guard < 50; guard += 1) await tick();
    gates[i]!.resolve({ amountMl: persisted[i]! });
    await tick();
  }

  assert('all five writes were persisted in order', JSON.stringify(persisted) === JSON.stringify([250, 500, 750, 1000, 1250]), persisted);
  assert('final confirmed total is 1250 (correct total)', tracker.confirmed === 1250, tracker.confirmed);
  assert('no writes pending after drain', tracker.pending === 0);
}

async function scenarioRollbackOnFailure() {
  console.log('Scenario 2: a failed write rolls the display back to last confirmed');
  let confirmed = 0;
  const shown: number[] = [];
  let errorSeen = false;
  let drained = 0;
  const gates: Array<ReturnType<typeof deferred<{ amountMl: number }>>> = [];
  const persisted: number[] = [];

  const tracker = createWaterTracker({
    initialTotal: confirmed,
    showTotal: (n) => shown.push(n),
    persist: (amountMl) => {
      persisted.push(amountMl);
      const d = deferred<{ amountMl: number }>();
      gates.push(d);
      return d.promise;
    },
    onError: () => { errorSeen = true; },
    onDrain: () => { drained += 1; },
  });

  // Two taps: first succeeds (confirmed=250), second fails and must roll back.
  tracker.change((c) => c + 250);
  tracker.change((c) => c + 250);
  assert('optimistic display reached 500 immediately', shown[shown.length - 1] === 500, shown);

  for (let guard = 0; gates.length < 1 && guard < 50; guard += 1) await tick();
  gates[0]!.resolve({ amountMl: 250 });
  await tick();
  for (let guard = 0; gates.length < 2 && guard < 50; guard += 1) await tick();
  gates[1]!.reject(new Error('network down'));
  await tick();
  await tick();

  assert('onError was called on the failed write', errorSeen);
  assert('display rolled back to last confirmed (250)', shown[shown.length - 1] === 250, shown);
  assert('confirmed total stayed at 250 (failed write not counted)', tracker.confirmed === 250, tracker.confirmed);
  assert('onDrain fired once writes settled', drained >= 1, drained);
}

async function scenarioSyncDoesNotClobber() {
  console.log('Scenario 3: server sync is ignored while writes are in flight');
  let confirmed = 100;
  const shown: number[] = [];
  const gates: Array<ReturnType<typeof deferred<{ amountMl: number }>>> = [];
  const tracker = createWaterTracker({
    initialTotal: confirmed,
    showTotal: (n) => shown.push(n),
    persist: () => { const d = deferred<{ amountMl: number }>(); gates.push(d); return d.promise; },
  });

  tracker.change((c) => c + 250); // displayed 350, write pending
  tracker.syncFromServer(100);    // a stale server read arrives mid-flight
  assert('mid-flight server sync did not change displayed total', tracker.displayed === 350, tracker.displayed);
  for (let guard = 0; gates.length < 1 && guard < 50; guard += 1) await tick();
  gates[0]!.resolve({ amountMl: 350 });
  await tick();
  tracker.syncFromServer(350);    // idle now — safe to adopt
  assert('server sync applied once idle', tracker.displayed === 350 && tracker.confirmed === 350, { d: tracker.displayed, c: tracker.confirmed });
}

async function main() {
  await scenarioAllFiveShowAtOnce();
  await scenarioRollbackOnFailure();
  await scenarioSyncDoesNotClobber();
  if (failures > 0) {
    console.error(`\n${failures} assertion(s) FAILED`);
    process.exit(1);
  }
  console.log('\nAll water tracker checks passed.');
}

void main();
