/**
 * Standalone verification for the delta-based water tracker (the app has no test
 * runner). Run with:  npx tsx scripts/waterTracker.check.ts
 *
 * Covers the required cases: the first / a middle / the last / all taps failing,
 * a tap before the first load, a new day, a different user, and that many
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
 * A scripted server: `add` applies a delta to a running total unless its index
 * is in `failAt`; `reset` sets it to 0. Records every shown value.
 */
function harness(opts: { start?: number; failAt?: number[]; resetFails?: boolean } = {}) {
  let total = opts.start ?? 0;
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
  assert(`${which}: screen equals server (500)`, h.tracker.display === 500, h.tracker.display);
  assert(`${which}: exactly one alert`, h.errorAlerts === 1, h.errorAlerts);
  h.tracker.addWater(250);
  await drain();
  assert(`${which}: next tap saved correctly (750)`, h.serverTotal === 750 && h.tracker.display === 750, { s: h.serverTotal, d: h.tracker.display });
}

async function scenarioAllFail() {
  console.log('Scenario: all five taps fail -> screen back to server, one alert');
  const h = harness({ failAt: [0, 1, 2, 3, 4] });
  for (let i = 0; i < 5; i += 1) h.tracker.addWater(250);
  await drain();
  assert('server total unchanged (0)', h.serverTotal === 0, h.serverTotal);
  assert('screen equals server (0)', h.tracker.display === 0, h.tracker.display);
  assert('one alert for all five failures', h.errorAlerts === 1, h.errorAlerts);
}

async function scenarioTapBeforeLoad() {
  console.log('Scenario: a tap before water has loaded');
  const h = harness({ start: 0 });
  h.tracker.addWater(250);
  assert('tap shows immediately (250) before load', h.tracker.display === 250, h.tracker.display);
  h.tracker.syncFromServer(0);
  assert('load during pending does not clobber (still 250)', h.tracker.display === 250, h.tracker.display);
  await drain();
  assert('after drain server has the tap (250)', h.serverTotal === 250 && h.tracker.display === 250, { s: h.serverTotal, d: h.tracker.display });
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

async function scenarioResetCancelsPending() {
  console.log('Scenario: reset cancels pending taps and sets 0');
  const h = harness({ start: 400 });
  h.tracker.syncFromServer(400);
  h.tracker.addWater(250);
  h.tracker.reset();
  assert('reset shows 0 immediately', h.tracker.display === 0, h.tracker.display);
  await drain();
  assert('after drain server is 0', h.serverTotal === 0, h.serverTotal);
  assert('after drain screen is 0', h.tracker.display === 0, h.tracker.display);
}

async function main() {
  await scenarioHappyPath();
  await scenarioFailAt('first', 0);
  await scenarioFailAt('middle', 1);
  await scenarioFailAt('last', 2);
  await scenarioAllFail();
  await scenarioTapBeforeLoad();
  await scenarioNewDayAndUser();
  await scenarioResetCancelsPending();
  if (failures > 0) { console.error(`\n${failures} assertion(s) FAILED`); process.exit(1); }
  console.log('\nAll water tracker checks passed.');
}

void main();
