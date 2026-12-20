/** Coalesces concurrent refresh work into one promise. */
export class RefreshCoordinator {
  private pending: Promise<boolean> | null = null;

  run(refresh: () => Promise<boolean>): Promise<boolean> {
    if (this.pending) return this.pending;
    const pending = Promise.resolve().then(refresh);
    this.pending = pending;
    void pending.finally(() => {
      if (this.pending === pending) this.pending = null;
    }).catch(() => undefined);
    return pending;
  }
}
