import type { Vector3 } from "three";

// Each offset keeps a complete muscle in one piece. The middle structure stays
// assembled so there is still a reference for where each muscle belongs.
const offsets: Record<string, [number, number, number]> = {
  chest: [17, 8, 15],
  shoulders: [27, 9, 1],
  biceps: [32, 2, 11],
  triceps: [32, 2, -13],
  forearms: [35, -6, 3],
  abdominals: [4, -3, 21],
  lats: [18, 3, -15],
  traps: [17, 9, -16],
  "middle back": [9, 4, -21],
  "lower back": [8, -4, -18],
  glutes: [15, -3, -16],
  quadriceps: [17, -7, 13],
  hamstrings: [17, -7, -13],
  calves: [14, -14, -8],
  neck: [8, 11, 6],
  adductors: [8, -8, 4],
  abductors: [18, -4, 1],
};

export function assemblyOffset(region: string | undefined, center: Vector3, target: Vector3) {
  const offset = region && offsets[region];
  if (!offset) return target.set(0, 0, 0);
  const side = Math.abs(center.x) < 0.9 ? 0 : Math.sign(center.x);
  return target.set(offset[0] * side, offset[1], offset[2]);
}
