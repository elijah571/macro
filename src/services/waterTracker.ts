/**
 * Water accumulation logic, extracted from DiaryContext so it can be unit-tested
 * without React or RTK Query.
 *
 * Each tap is sent as an independent DELTA to POST /water/today/add, so a failed
 * tap only drops that tap — the screen and the server never disagree, and the
 * next tap still saves the right total. The display is always
 *   last server total + sum of not-yet-saved taps.
 * A full reset uses PUT /water/today with 0 (the only absolute write).
 *
 * Verified in scripts/waterTracker.check.ts:
 *  - several fast taps each show immediately;
 *  - the first / a middle / the last / all taps failing each leave the screen
 *    equal to the server and the next tap correct;
 *  - taps before the first load still work and reconcile;
 *  - a new day / a different user is adopted when idle;
 *  - many failures raise a single error, not one per tap.
 */
export interface WaterTrackerDeps {
  /** The server-confirmed total (ml) at creation time (0 if not loaded yet). */
  initialTotal: number;
  /** Render the number the user should see now (server total + unsaved taps). */
  showTotal: (amountMl: number) => void;
  /** POST a delta to /water/today/add; resolves with the new absolute total. */
  addDelta: (amountMl: number) => Promise<{ amountMl: number }>;
  /** PUT /water/today with 0; resolves with the new absolute total (0). */
  resetTotal: () => Promise<{ amountMl: number }>;
  /** Called once per drain when one or more writes failed (single alert). */
  onError?: () => void;
  /** Called whenever the queue drains (e.g. to refresh the dashboard). */
  onDrain?: () => void;
}

export interface WaterTracker {
  /** Record a tap of `delta` ml (ignored if not a positive number). */
  addWater: (delta: number) => void;
  /** Reset today's intake to 0 (absolute write), cancelling pending taps. */
  reset: () => void;
  /** Adopt the server's total when idle (initial load, new day, user change). */
  syncFromServer: (amountMl: number) => void;
  /** What the user currently sees: max(0, serverTotal + unsaved). */
  readonly display: number;
  /** The last total the server confirmed. */
  readonly serverTotal: number;
  /** Sum of taps not yet confirmed by the server. */
  readonly unsaved: number;
  /** Writes currently queued or in flight. */
  readonly inFlight: number;
}

export function createWaterTracker(deps: WaterTrackerDeps): WaterTracker {
  let serverTotal = Math.max(0, deps.initialTotal);
  let unsaved = 0; // optimistic sum of taps not yet confirmed
  let inFlight = 0;
  let failures = 0; // failures accumulated since the last drain
  let generation = 0; // bumped by reset() to void earlier taps
  let queue: Promise<void> = Promise.resolve();

  const display = (): number => Math.max(0, serverTotal + unsaved);
  const render = (): void => deps.showTotal(display());

  function settle(): void {
    inFlight -= 1;
    if (inFlight === 0) {
      if (failures > 0) {
        failures = 0;
        deps.onError?.(); // one alert for the whole batch, not one per tap
      }
      deps.onDrain?.();
    }
  }

  function addWater(delta: number): void {
    if (!Number.isFinite(delta) || delta <= 0) return;
    const amount = Math.round(delta);
    const myGen = generation;
    unsaved += amount;
    render();
    inFlight += 1;
    queue = queue
      .then(async () => {
        if (myGen !== generation) return; // a reset cancelled this tap
        try {
          const saved = await deps.addDelta(amount);
          if (myGen !== generation) return;
          serverTotal = Math.max(0, saved.amountMl);
          unsaved -= amount;
          render();
        } catch {
          if (myGen !== generation) return;
          unsaved -= amount; // drop the failed tap: screen == server
          failures += 1;
          render();
        }
      })
      .finally(settle);
  }

  function reset(): void {
    generation += 1; // void every pending tap
    unsaved = 0;
    serverTotal = 0; // optimistic
    render();
    const myGen = generation;
    inFlight += 1;
    queue = queue
      .then(async () => {
        try {
          const saved = await deps.resetTotal();
          if (myGen === generation) {
            serverTotal = Math.max(0, saved.amountMl);
            render();
          }
        } catch {
          if (myGen === generation) failures += 1;
        }
      })
      .finally(settle);
  }

  function syncFromServer(amountMl: number): void {
    if (inFlight === 0 && unsaved === 0) {
      // Idle: safe to adopt the server's total (initial load, new day, new user).
      serverTotal = Math.max(0, amountMl);
      render();
    } else {
      // Busy: a background refetch may have overwritten the display; restore it.
      render();
    }
  }

  return {
    addWater,
    reset,
    syncFromServer,
    get display() {
      return display();
    },
    get serverTotal() {
      return serverTotal;
    },
    get unsaved() {
      return unsaved;
    },
    get inFlight() {
      return inFlight;
    },
  };
}
