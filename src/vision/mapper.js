// OUTPUT: toWorld(landmark) returns { x, y } from -1 to 1.
// x: -1 = your left, +1 = your right (mirrored like the screen).
// y: -1 = bottom, +1 = top.
export function toWorld(landmark) {
  return {
    x: (0.5 - landmark.x) * 2,
    y: (0.5 - landmark.y) * 2,
  };
}