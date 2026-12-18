/** Compare time spent waiting for slow frames across recent bursts of input. */
export function frameMonitor() {
  let elapsed = 0, slowTime = 0, slowFrames = 0;
  const recent: number[] = [];
  return (delta: number, software = false) => {
    const duration = Math.min(delta, 150);
    elapsed += duration;
    if (delta > 25) {
      slowFrames++;
      slowTime += duration;
    }
    if (elapsed < 600) return "sampling";

    // One long task alone must never trigger a change of quality.
    recent.push(slowFrames >= 2 ? slowTime / elapsed : 0);
    if (recent.length > 3) recent.shift();
    elapsed = slowTime = slowFrames = 0;
    const threshold = software ? 0.1 : 0.2;
    if (recent.filter(share => share >= threshold).length >= 2) return "lite";
    return recent.at(-1)! >= 0.1 ? "check" : "sampling";
  };
}
