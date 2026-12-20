/**
 * Picks which of the browser's animation callbacks to draw on.
 *
 * A screen that refreshes 120 times a second asks for twice the frames of an
 * ordinary one, and so twice the battery, for a difference a child will not
 * see. Such screens are drawn on every second refresh. A frame is never held
 * back if that would leave the game below the wanted rate, so a 90 Hz screen is
 * still drawn at 90.
 */
export class Pace {
  /** Milliseconds between refreshes when nothing is late: timestamps come on the screen's own beat. */
  private refresh: number;
  private last = NaN;
  private waited = 0;

  constructor(private readonly wanted = 60) {
    this.refresh = 1000 / wanted;
  }

  /** Whether to draw on the callback that came at `now` milliseconds. */
  draw(now: number): boolean {
    const gap = now - this.last;
    this.last = now;
    if (gap > 2 && gap < 100) {
      // A late callback only ever makes the gap longer, so short gaps are believed at once and long ones slowly.
      this.refresh = gap < this.refresh ? gap : this.refresh + (gap - this.refresh) * 0.02;
    }
    const every = Math.max(1, Math.floor(1000 / this.wanted / this.refresh + 0.15));
    if (++this.waited < every) return false;
    this.waited = 0;
    return true;
  }
}
