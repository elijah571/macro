/**
 * Water accumulation logic, extracted from DiaryContext so it can be unit-tested
 * without React or RTK Query. The UI shows the running total immediately on
 * every tap (optimistic), while the actual network writes are serialized so the
 * server always receives a consistent sequence and the correct final total.
 *
 * Design goals (verified in scripts/waterTracker.check.ts):
 *  1. Several fast taps each update the display at once — no tap waits for a
 *     previous network round-trip before it is shown.
 *  2. The persisted total is correct (the last absolute value wins).
 *  3. A failed write rolls the display back to the last server-confirmed total.
 */
export interface WaterTrackerDeps {
  /** The server-confirmed total (ml) at creation time. */
  initialTotal: number;
  /** Update what the user sees now (e.g. patch the getWater cache). Synchronous. */
  showTotal: (amountMl: number) => void;
  /** Persist an absolute total; resolves with the saved total. */
  persist: (amountMl: number) => Promise<{ amountMl: number }>;
  /** Called when a write fails (after the display has been rolled back). */
  onError?: (error: unknown) => void;
  /** Called once no writes are in flight (e.g. to refresh the dashboard). */
  onDrain?: () => void;
}

export interface WaterTracker {
  /** Apply a change to the running total (e.g. current => current + 250). */
  change: (next: (current: number) => number) => void;
  /** Re-sync the running total from the server when idle (no writes pending). */
  syncFromServer: (amountMl: number) => void;
  /** Number of writes currently queued or in flight. */
  readonly pending: number;
  /** The current optimistic total shown to the user. */
  readonly displayed: number;
  /** The last total the server accepted (updated after each successful write). */
  readonly confirmed: number;
}

export function createWaterTracker(deps: WaterTrackerDeps): WaterTracker {
  let confirmed = deps.initialTotal; // last total the server accepted
  let displayed = deps.initialTotal; // running optimistic total shown to the user
  let pending = 0;
  let queue: Promise<void> = Promise.resolve();

  function change(next: (current: number) => number): void {
    // Compute and show the new total synchronously, so every tap is reflected
    // immediately regardless of how slow the previous write is.
    const target = Math.max(0, Math.round(next(displayed)));
    displayed = target;
    deps.showTotal(target);

    pending += 1;
    queue = queue
      .then(async () => {
        try {
          const saved = await deps.persist(target);
          confirmed = saved.amountMl;
        } catch (error) {
          // Roll the display back to the last total the server actually accepted.
          displayed = confirmed;
          deps.showTotal(confirmed);
          deps.onError?.(error);
        }
      })
      .finally(() => {
        pending -= 1;
        if (pending === 0) deps.onDrain?.();
      });
  }

  function syncFromServer(amountMl: number): void {
    // Never clobber an in-progress optimistic sequence.
    if (pending === 0) {
      displayed = amountMl;
      confirmed = amountMl;
    }
  }

  return {
    change,
    syncFromServer,
    get pending() {
      return pending;
    },
    get displayed() {
      return displayed;
    },
    get confirmed() {
      return confirmed;
    },
  };
}
