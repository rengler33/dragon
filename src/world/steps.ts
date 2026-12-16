/**
 * Work that can pause. A builder written as a generator yields between
 * pieces, so a large model can be put together over many frames instead of
 * freezing one. Nothing is shown until the last piece is done.
 */
export type Steps<T> = Generator<void, T, void>;

/** Runs paused work to the end in one go. */
export function finish<T>(steps: Steps<T>): T {
  let result = steps.next();
  while (!result.done) result = steps.next();
  return result.value;
}

/**
 * The time one frame may spend on building scenery, shared by everything
 * that builds. Only the building itself is counted, so a frame that is
 * already busy with other things still makes the same progress.
 */
export class Budget {
  private left = Infinity;
  private started = false;

  /** @param ms time allowed this frame. Infinity builds everything at once. */
  constructor(ms = Infinity) {
    this.reset(ms);
  }

  reset(ms: number): void {
    this.left = ms;
    this.started = false;
  }

  /** True while there is time left. The first piece of the frame always runs, so building can never stall. */
  allows(): boolean {
    if (!this.started) {
      this.started = true;
      return true;
    }
    return this.left > 0;
  }

  /** Runs one piece of work and counts the time it took. */
  spend<T>(work: () => T): T {
    if (this.left === Infinity) return work();
    const start = performance.now();
    const result = work();
    this.left -= performance.now() - start;
    return result;
  }
}

/** A build in progress. */
export class Job<T> {
  private result?: IteratorResult<void, T>;
  private readonly step = () => this.steps.next();
  constructor(private readonly steps: Steps<T>) {}

  /** Carries on until the work is finished or the time runs out. Returns the result once there is one. */
  advance(budget: Budget): T | undefined {
    while (!this.result?.done && budget.allows()) this.result = budget.spend(this.step);
    return this.result?.done ? this.result.value : undefined;
  }
}
