/** Coalesces concurrent refresh work into one promise. */
export class RefreshCoordinator {
  private pending: Promise<unknown> | null = null;

  run<T>(refresh: () => Promise<T>): Promise<T> {
    if (this.pending) return this.pending as Promise<T>;
    const pending = Promise.resolve().then(refresh);
    this.pending = pending;
    void pending.finally(() => {
      if (this.pending === pending) this.pending = null;
    }).catch(() => undefined);
    return pending as Promise<T>;
  }
}
