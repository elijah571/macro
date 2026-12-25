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
 * After any failed add or reset the tracker fetches the real total from the
 * server (fetchServerTotal) and adopts it, so the screen always reconciles to
 * what the server actually holds — even if a tap failed before the first load.
 *
 * Verified in scripts/waterTracker.check.ts:
 *  - several fast taps each show immediately;
 *  - the first / a middle / the last / all taps failing each reconcile to the
 *    server and the next tap is correct;
 *  - a failed reset reconciles to the real total;
 *  - a failed tap while a 1500 total is still loading ends up showing 1500;
 *  - clearing pending taps (logout) voids queued work;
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
  /** GET today's real total from the server, used to reconcile after a failure. */
  fetchServerTotal: () => Promise<{ amountMl: number }>;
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
  /** Void queued/unsaved taps without touching the server (e.g. on logout). */
  clearPending: () => void;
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
  let generation = 0; // bumped by reset()/clearPending() to void earlier taps
  let queue: Promise<void> = Promise.resolve();

  const display = (): number => Math.max(0, serverTotal + unsaved);
  const render = (): void => deps.showTotal(display());

  // After a batch with failures drains, fetch the real total and adopt it (if we
  // are still idle and nothing has superseded this), then raise a single alert.
  async function reconcileAndAlert(): Promise<void> {
    const myGen = generation;
    try {
      const { amountMl } = await deps.fetchServerTotal();
      if (myGen === generation && inFlight === 0 && unsaved === 0) {
        serverTotal = Math.max(0, amountMl);
        render();
      }
    } catch {
      /* keep the current view if we cannot reach the server */
    }
    deps.onError?.();
  }

  function settle(): void {
    inFlight -= 1;
    if (inFlight === 0) {
      if (failures > 0) {
        failures = 0;
        void reconcileAndAlert();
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
        if (myGen !== generation) return; // a reset/clear cancelled this tap
        try {
          const saved = await deps.addDelta(amount);
          if (myGen !== generation) return;
          serverTotal = Math.max(0, saved.amountMl);
          unsaved -= amount;
          render();
        } catch {
          if (myGen !== generation) return;
          unsaved -= amount; // drop the failed tap; reconcile at drain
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
          if (myGen === generation) failures += 1; // reconcile at drain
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

  function clearPending(): void {
    // Void any queued/unsaved taps so they never hit the server (e.g. on logout).
    generation += 1;
    unsaved = 0;
    failures = 0;
    render();
  }

  return {
    addWater,
    reset,
    syncFromServer,
    clearPending,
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
