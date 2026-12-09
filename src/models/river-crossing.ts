export interface RiverParameters {
  width: number;
  waterSpeed: number;
  boatSpeed: number;
  /** From the direction straight across; positive angles point upstream. */
  angle: number;
}

export const MAX_OBSERVATION = 600;
export const defaults: RiverParameters = { width: 60, waterSpeed: 2, boatSpeed: 4, angle: 0 };
export const limits = {
  width: { min: 10, max: 200, step: 5 },
  waterSpeed: { min: 0, max: 10, step: 0.1 },
  boatSpeed: { min: 0, max: 10, step: 0.1 },
  angle: { min: -90, max: 90, step: 0.1 },
};

function validate(p: RiverParameters) {
  if (!Object.values(p).every(Number.isFinite) || p.width <= 0 || p.waterSpeed < 0
      || p.boatSpeed < 0 || p.angle < -90 || p.angle > 90) {
    throw new RangeError('Width must be positive, speeds nonnegative, and heading within −90 to 90 degrees.');
  }
}

/** x is downstream, y is across the river. All velocities are constant. */
export function motion(p: RiverParameters) {
  validate(p);
  const radians = p.angle * Math.PI / 180;
  const sin = p.angle === 0 ? 0 : p.angle === 90 ? 1 : p.angle === -90 ? -1 : Math.sin(radians);
  const cos = Math.abs(p.angle) === 90 ? 0 : p.angle === 0 ? 1 : Math.cos(radians);
  const boatX = -p.boatSpeed * sin, boatY = p.boatSpeed * cos;
  const rawX = p.waterSpeed + boatX;
  const vx = Math.abs(rawX) <= 16 * Number.EPSILON * Math.max(p.waterSpeed, p.boatSpeed) ? 0 : rawX;
  const vy = boatY;
  const speed = Math.hypot(vx, vy);
  const crossingTime = vy > 0 ? p.width / vy : null;
  return {
    boatX, boatY, vx, vy, speed, crossingTime,
    drift: crossingTime === null ? null : vx * crossingTime,
    distance: crossingTime === null ? null : speed * crossingTime,
    endTime: Math.min(crossingTime ?? MAX_OBSERVATION, MAX_OBSERVATION),
  };
}

export function stateAt(p: RiverParameters, requestedTime: number) {
  const result = motion(p);
  if (Number.isNaN(requestedTime)) throw new RangeError('Time must be a number.');
  const time = Math.max(0, Math.min(requestedTime, result.endTime));
  const arrived = result.crossingTime !== null && time === result.crossingTime;
  return { ...result, time, x: result.vx * time, y: arrived ? p.width : result.vy * time, arrived };
}

/** Shortest ground-track length among constant headings, not distance through water. */
export function shortestPath(p: RiverParameters) {
  validate(p);
  const { width: d, boatSpeed: v, waterSpeed: u } = p;
  if (v === 0) return { kind: 'unavailable' as const, angle: null, time: null, drift: null, distance: null };
  if (v === u) return { kind: 'limit' as const, angle: null, time: null, drift: null, distance: d };
  if (v > u) {
    return { kind: 'direct' as const, angle: Math.asin(u / v) * 180 / Math.PI,
      time: d / Math.sqrt((v - u) * (v + u)), drift: 0, distance: d };
  }
  const root = Math.sqrt((u - v) * (u + v));
  return { kind: 'drift' as const, angle: Math.asin(v / u) * 180 / Math.PI,
    time: d * u / (v * root), drift: d * root / v, distance: d * u / v };
}
