/**
 * Stroke latency: time from a pointer event (its timeStamp) to the animation
 * frame that painted it. Samples are kept in a ring buffer.
 */
export interface LatencyStats {
  count: number;
  median: number;
  p95: number;
  max: number;
}

/** Above this median the stroke feels laggy (≈ 3 frames at 60 Hz). */
export const HIGH_LATENCY_MS = 50;

export class LatencyMeter {
  private samples: number[] = [];

  constructor(private readonly capacity = 600) {}

  add(ms: number) {
    if (!Number.isFinite(ms) || ms < 0) return;
    this.samples.push(ms);
    if (this.samples.length > this.capacity) this.samples.shift();
  }

  stats(): LatencyStats {
    return latencyStats(this.samples);
  }

  reset() {
    this.samples = [];
  }
}

/** Nearest-rank percentile of sorted values (q in 0–1). */
export function percentile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.ceil(q * sorted.length) - 1;
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank))]!;
}

export function latencyStats(samples: readonly number[]): LatencyStats {
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    count: sorted.length,
    median: percentile(sorted, 0.5),
    p95: percentile(sorted, 0.95),
    max: sorted[sorted.length - 1] ?? 0,
  };
}
