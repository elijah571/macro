/**
 * Standalone verification for the delta-based water tracker (the app has no test
 * runner). Run with:  npx tsx scripts/waterTracker.check.ts
 *
 * Covers: the first / a middle / the last / all taps failing, a tap before the
 * first load, a new day, a different user, a FAILED RESET, a failed tap while a
 * 1500 total is still loading, clearing pending taps (logout), and that many
 * failures raise a single alert (not one per tap).
 */
import { createWaterTracker, type WaterTrackerDeps } from '../src/services/waterTracker';

let failures = 0;
function assert(label: string, cond: boolean, detail?: unknown) {
  if (cond) console.log(`  ok  - ${label}`);
  else { failures += 1; console.error(`  FAIL - ${label}`, detail ?? ''); }
}

const tick = () => new Promise((r) => setTimeout(r, 0));
async function drain() { for (let i = 0; i < 100; i += 1) await tick(); }

/**
 * A scripted server. `total` is the REAL server total; `start` is what the
 * tracker is seeded with (may lag behind `serverStart`, e.g. still loading).
 * `add` applies a delta unless its index is in `failAt`; `reset` sets 0 unless
 * `resetFails`; `fetchServerTotal` returns the real total.
 */
function harness(opts: { start?: number; serverStart?: number; failAt?: number[]; resetFails?: boolean } = {}) {
  let total = opts.serverStart ?? opts.start ?? 0;
  const failAt = new Set(opts.failAt ?? []);
  let addCount = 0;
  const shown: number[] = [];
  let errorAlerts = 0;
  let drains = 0;
  const deps: WaterTrackerDeps = {
    initialTotal: opts.start ?? 0,
    showTotal: (n) => shown.push(n),
    addDelta: async (delta) => {
      const i = addCount;
      addCount += 1;
      await tick();
      if (failAt.has(i)) throw new Error('network');
      total += delta;
      return { amountMl: total };
    },
    resetTotal: async () => {
      await tick();
      if (opts.resetFails) throw new Error('network');
      total = 0;
      return { amountMl: 0 };
    },
    fetchServerTotal: async () => {
      await tick();
      return { amountMl: total };
    },
    onError: () => { errorAlerts += 1; },
    onDrain: () => { drains += 1; },
  };
  const tracker = createWaterTracker(deps);
  return {
    tracker,
    get serverTotal() { return total; },
    get shown() { return shown; },
    get errorAlerts() { return errorAlerts; },
    get drains() { return drains; },
  };
}

async function scenarioHappyPath() {
  console.log('Scenario: five fast taps show immediately and save the right total');
  const h = harness();
  for (let i = 0; i < 5; i += 1) h.tracker.addWater(250);
  assert('display showed 250..1250 before any write resolved',
    JSON.stringify(h.shown) === JSON.stringify([250, 500, 750, 1000, 1250]), h.shown);
  await drain();
  assert('final display 1250', h.tracker.display === 1250, h.tracker.display);
  assert('server total 1250', h.serverTotal === 1250, h.serverTotal);
  assert('no error alert', h.errorAlerts === 0);
}

async function scenarioFailAt(which: 'first' | 'middle' | 'last', index: number) {
  console.log(`Scenario: the ${which} of three taps fails`);
  const h = harness({ failAt: [index] });
  h.tracker.addWater(250);
  h.tracker.addWater(250);
  h.tracker.addWater(250);
  await drain();
  assert(`${which}: server total is 500`, h.serverTotal === 500, h.serverTotal);
  assert(`${which}: screen reconciled to server (500)`, h.tracker.display === 500, h.tracker.display);
  assert(`${which}: exactly one alert`, h.errorAlerts === 1, h.errorAlerts);
  h.tracker.addWater(250);
  await drain();
  assert(`${which}: next tap saved correctly (750)`, h.serverTotal === 750 && h.tracker.display === 750, { s: h.serverTotal, d: h.tracker.display });
}

async function scenarioAllFail() {
  console.log('Scenario: all five taps fail -> screen reconciles to server, one alert');
  const h = harness({ failAt: [0, 1, 2, 3, 4] });
  for (let i = 0; i < 5; i += 1) h.tracker.addWater(250);
  await drain();
  assert('server total unchanged (0)', h.serverTotal === 0, h.serverTotal);
  assert('screen reconciled to server (0)', h.tracker.display === 0, h.tracker.display);
  assert('one alert for all five failures', h.errorAlerts === 1, h.errorAlerts);
}

async function scenarioFailedReset() {
  console.log('Scenario: a failed reset reconciles to the real total (1500)');
  const h = harness({ start: 1500, resetFails: true });
  h.tracker.syncFromServer(1500);
  assert('starts at 1500', h.tracker.display === 1500, h.tracker.display);
  h.tracker.reset();
  assert('reset shows 0 optimistically', h.tracker.display === 0, h.tracker.display);
  await drain();
  assert('after failed reset, screen back to real total 1500', h.tracker.display === 1500, h.tracker.display);
  assert('server still holds 1500', h.serverTotal === 1500, h.serverTotal);
  assert('one alert', h.errorAlerts === 1, h.errorAlerts);
}

async function scenarioFailedTapWhileLoading() {
  console.log('Scenario: a failed tap while a 1500 total is still loading ends at 1500');
  // Tracker seeded with 0 (not loaded); the real server already holds 1500.
  const h = harness({ start: 0, serverStart: 1500, failAt: [0] });
  h.tracker.addWater(250);
  assert('tap shows optimistically on the not-yet-loaded base (250)', h.tracker.display === 250, h.tracker.display);
  await drain();
  assert('after the failed tap, screen reconciles to the real total 1500', h.tracker.display === 1500, h.tracker.display);
  assert('server still holds 1500', h.serverTotal === 1500, h.serverTotal);
  assert('one alert', h.errorAlerts === 1, h.errorAlerts);
}

async function scenarioClearPending() {
  console.log('Scenario: clearing pending taps (logout) voids queued work');
  const h = harness({ start: 0 });
  h.tracker.addWater(250);
  h.tracker.addWater(250); // both queued, none sent yet
  h.tracker.clearPending();
  assert('clear drops unsaved taps immediately', h.tracker.unsaved === 0 && h.tracker.display === 0, { u: h.tracker.unsaved, d: h.tracker.display });
  await drain();
  assert('no queued tap reached the server', h.serverTotal === 0, h.serverTotal);
  assert('no alert for cleared taps', h.errorAlerts === 0, h.errorAlerts);
}

async function scenarioNewDayAndUser() {
  console.log('Scenario: a new day / a different user resets the shown total when idle');
  const h = harness({ start: 1800 });
  h.tracker.syncFromServer(1800);
  assert('adopts current day total (1800)', h.tracker.display === 1800, h.tracker.display);
  h.tracker.syncFromServer(0);
  assert('new day shows 0', h.tracker.display === 0, h.tracker.display);
  h.tracker.syncFromServer(500);
  assert('different user shows their total (500)', h.tracker.display === 500, h.tracker.display);
}

async function main() {
  await scenarioHappyPath();
  await scenarioFailAt('first', 0);
  await scenarioFailAt('middle', 1);
  await scenarioFailAt('last', 2);
  await scenarioAllFail();
  await scenarioFailedReset();
  await scenarioFailedTapWhileLoading();
  await scenarioClearPending();
  await scenarioNewDayAndUser();
  if (failures > 0) { console.error(`\n${failures} assertion(s) FAILED`); process.exit(1); }
  console.log('\nAll water tracker checks passed.');
}

void main();
