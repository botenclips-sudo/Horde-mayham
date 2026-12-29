/** Settings > Speed meter: pictures per second in a fight, now and in the worst half second of this run. */
class SpeedMeter {
  now = 0;
  low = 0;
  private time = 0;
  private n = 0;
  /** The half second in which a fight starts or goes on is not a fair one. */
  private fresh = true;

  /** Call for every picture. `s` = seconds since the last one; pauses and menus don't count. */
  tick(s: number, fighting: boolean) {
    if (!fighting) {
      this.time = this.n = 0;
      this.fresh = true;
      return;
    }
    this.time += s;
    this.n++;
    if (this.time < 0.5) return;
    this.now = Math.round(this.n / this.time);
    if (!this.fresh) this.low = this.low ? Math.min(this.low, this.now) : this.now;
    this.fresh = false;
    this.time = this.n = 0;
  }

  /** A new run starts. */
  reset() {
    this.now = this.low = this.time = this.n = 0;
    this.fresh = true;
  }
}

export const speed = new SpeedMeter();
