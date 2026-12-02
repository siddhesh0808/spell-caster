// Returns a stable hand position (0..1 range) used to detect if the hand drifts while charging.
// Uses the average of wrist (0) and index base (5), so finger wiggle doesn't count as movement.
export function getHandPose(lm) {
  const wrist = lm[0];
  const base = lm[5];
  return {
    x: (wrist.x + base.x) / 2,
    y: (wrist.y + base.y) / 2,
  };
}