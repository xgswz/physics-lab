export interface OrbitParameters {
  lowAltitude: number; highAltitude: number; massFactor: number; secondBurn: boolean;
}
/** Rounded teaching constants; km, s and Earth masses. */
export const EARTH_RADIUS = 6371;
export const EARTH_GM = 398600;
export const defaults: OrbitParameters = { lowAltitude: 500, highAltitude: 20000, massFactor: 1, secondBurn: true };
export const limits = {
  lowAltitude: { min: 200, max: 10000, step: 100 },
  highAltitude: { min: 300, max: 60000, step: 100 },
  massFactor: { min: 0.1, max: 5, step: 0.1 },
};
export type OrbitPhase = 'low' | 'transfer' | 'high';
export type BurnSide = 'before' | 'after';

export function elements(p: OrbitParameters) {
  if (![p.lowAltitude, p.highAltitude, p.massFactor].every(Number.isFinite)
      || p.lowAltitude <= 0 || p.highAltitude <= p.lowAltitude || p.massFactor <= 0
      || typeof p.secondBurn !== 'boolean') throw new RangeError('Require positive mass, positive low altitude and a higher target altitude.');
  const mu = EARTH_GM * p.massFactor, r1 = EARTH_RADIUS + p.lowAltitude, r2 = EARTH_RADIUS + p.highAltitude;
  const a = (r1 + r2) / 2, c = (r2 - r1) / 2, e = c / a, b = Math.sqrt(r1 * r2);
  const v1 = Math.sqrt(mu / r1), v3 = Math.sqrt(mu / r2);
  const vp = Math.sqrt(mu * (2 / r1 - 1 / a)), vq = Math.sqrt(mu * (2 / r2 - 1 / a));
  const lowPeriod = 2 * Math.PI * Math.sqrt(r1 ** 3 / mu), highPeriod = 2 * Math.PI * Math.sqrt(r2 ** 3 / mu);
  const transferPeriod = 2 * Math.PI * Math.sqrt(a ** 3 / mu), firstBurnTime = lowPeriod / 4;
  const transferTime = transferPeriod / 2, secondBurnTime = firstBurnTime + transferTime;
  return { mu, r1, r2, a, b, c, e, v1, vp, vq, v3,
    dv1: vp - v1, dv2: v3 - vq, lowPeriod, highPeriod, transferPeriod, transferTime, firstBurnTime, secondBurnTime,
    duration: firstBurnTime + (p.secondBurn ? transferTime + highPeriod : transferPeriod),
    energyLow: -mu / (2 * r1), energyTransfer: -mu / (2 * a), energyHigh: -mu / (2 * r2) };
}

/** Monotone bisection stays reliable even for eccentricity near one. */
export function eccentricAnomaly(mean: number, e: number) {
  if (!Number.isFinite(mean) || !Number.isFinite(e) || e < 0 || e >= 1) throw new RangeError('Invalid elliptic anomaly.');
  if (mean <= 0) return 0;
  if (mean >= 2 * Math.PI) return 2 * Math.PI;
  if (mean === Math.PI) return Math.PI;
  let low = 0, high = 2 * Math.PI;
  for (let i = 0; i < 56; i++) { const mid = (low + high) / 2; if (mid - e * Math.sin(mid) < mean) low = mid; else high = mid }
  return (low + high) / 2;
}

/** P is left of the attracting focus, Q is right; motion is counterclockwise. */
export function createOrbit(input: OrbitParameters) {
  const parameters = { ...input }, result = elements(parameters);
  function stateAt(requested: number, side: BurnSide = 'after') {
    if (Number.isNaN(requested)) throw new RangeError('Time must be a number.');
    const time = Math.max(0, Math.min(result.duration, requested));
    const atFirst = time === result.firstBurnTime, atSecond = time === result.secondBurnTime;
    const phase: OrbitPhase = time < result.firstBurnTime || atFirst && side === 'before' ? 'low'
      : parameters.secondBurn && (time > result.secondBurnTime || atSecond && side === 'after') ? 'high' : 'transfer';
    let x: number, y: number, vx: number, vy: number, angle: number;
    if (phase === 'low') {
      angle = Math.PI / 2 + time / result.lowPeriod * 2 * Math.PI;
      x = atFirst ? -result.r1 : result.r1 * Math.cos(angle); y = atFirst ? 0 : result.r1 * Math.sin(angle);
      vx = atFirst ? 0 : -result.v1 * Math.sin(angle); vy = atFirst ? -result.v1 : result.v1 * Math.cos(angle);
    } else if (phase === 'high') {
      angle = (time - result.secondBurnTime) / result.highPeriod * 2 * Math.PI;
      const end = time === result.duration;
      x = atSecond || end ? result.r2 : result.r2 * Math.cos(angle); y = atSecond || end ? 0 : result.r2 * Math.sin(angle);
      vx = atSecond || end ? 0 : -result.v3 * Math.sin(angle); vy = atSecond || end ? result.v3 : result.v3 * Math.cos(angle);
    } else {
      const mean = atFirst ? 0 : atSecond ? Math.PI : time === result.duration && !parameters.secondBurn ? 2 * Math.PI
        : (time - result.firstBurnTime) / result.transferPeriod * 2 * Math.PI;
      const E = eccentricAnomaly(mean, result.e), cos = Math.cos(E), sin = E === 0 || E === Math.PI || E === 2 * Math.PI ? 0 : Math.sin(E);
      angle = E;
      const derivative = 2 * Math.PI / result.transferPeriod / (1 - result.e * cos);
      x = result.c - result.a * cos; y = -result.b * sin;
      vx = result.a * sin * derivative; vy = -result.b * cos * derivative;
    }
    const radius = Math.hypot(x, y), speed = Math.hypot(vx, vy), gravity = result.mu / radius ** 2;
    const ax = -result.mu * x / radius ** 3, ay = -result.mu * y / radius ** 3;
    const kinetic = speed ** 2 / 2, potential = -result.mu / radius, energy = kinetic + potential;
    const firstApplied = phase !== 'low', secondApplied = phase === 'high';
    return { time, phase, angle, x, y, vx, vy, speed, radius, altitude: radius - EARTH_RADIUS, gravity, ax, ay,
      radialSpeed: (x * vx + y * vy) / radius, angularMomentum: x * vy - y * vx,
      kinetic, potential, energy, firstApplied, secondApplied,
      deltaV: (firstApplied ? result.dv1 : 0) + (secondApplied ? result.dv2 : 0),
      burn: atFirst ? 1 : atSecond && parameters.secondBurn ? 2 : 0, side, finished: time === result.duration };
  }
  return { parameters, ...result, stateAt };
}
export type OrbitMotion = ReturnType<typeof createOrbit>;
