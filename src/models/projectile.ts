export interface ProjectileParams { speed: number; height: number }
export const GRAVITY = 9.8;
export const defaults: ProjectileParams = { speed: 10, height: 20 };
export const limits = { speed: { min: 0, max: 30, step: 0.5 }, height: { min: 1, max: 50, step: 1 } };

export function flightTime(p: ProjectileParams): number {
  return Math.sqrt(2 * p.height / GRAVITY);
}

/** Analytical ideal motion: x rightward, y measured upward from the ground. */
export function position(p: ProjectileParams, time: number) {
  const t = Math.max(0, Math.min(time, flightTime(p)));
  return { x: p.speed * t, y: Math.max(0, p.height - 0.5 * GRAVITY * t * t), vx: p.speed, vy: -GRAVITY * t };
}

export function range(p: ProjectileParams): number { return p.speed * flightTime(p) }

export function trajectory(p: ProjectileParams, samples = 100) {
  return Array.from({ length: samples + 1 }, (_, i) => position(p, flightTime(p) * i / samples));
}
