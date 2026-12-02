export interface SpringDropParameters {
  mass: number;
  height: number;
  stiffness: number;
}

export type SpringDropPhase = 'falling' | 'contact' | 'accelerating' | 'equilibrium' | 'decelerating' | 'maximum';

export interface SpringDropSummary {
  contactTime: number;
  equilibriumTime: number;
  endTime: number;
  equilibriumCompression: number;
  maxCompression: number;
  maxSpeed: number;
}

export interface SpringDropState {
  time: number;
  displacement: number;
  compression: number;
  velocity: number;
  acceleration: number;
  gravityForce: number;
  springForce: number;
  netForce: number;
  phase: SpringDropPhase;
}

export const GRAVITY = 9.8;
export const DEFAULT_SPRING_DROP_PARAMETERS: SpringDropParameters = { mass: 1, height: 0.5, stiffness: 100 };
export const SPRING_DROP_PARAMETER_LIMITS = {
  mass: { min: 0.1, max: 2, step: 0.1 },
  height: { min: 0, max: 1, step: 0.05 },
  stiffness: { min: 50, max: 500, step: 10 },
};
export const defaults = DEFAULT_SPRING_DROP_PARAMETERS;
export const limits = SPRING_DROP_PARAMETER_LIMITS;

function validate(p: SpringDropParameters): void {
  if (!Number.isFinite(p.mass) || p.mass <= 0 || !Number.isFinite(p.height) || p.height < 0 || !Number.isFinite(p.stiffness) || p.stiffness <= 0) {
    throw new RangeError('Mass and stiffness must be positive and finite; height must be nonnegative and finite.');
  }
}

/** Exact event times from release to the first maximum compression. */
export function summarize(p: SpringDropParameters): SpringDropSummary {
  validate(p);
  const omega = Math.sqrt(p.stiffness / p.mass);
  const equilibriumCompression = p.mass * GRAVITY / p.stiffness;
  const contactSpeed = Math.sqrt(2 * GRAVITY * p.height);
  const contactTime = contactSpeed / GRAVITY;
  const amplitude = Math.hypot(equilibriumCompression, contactSpeed / omega);
  const initialPhase = Math.atan2(contactSpeed / omega, equilibriumCompression);

  return {
    contactTime,
    equilibriumTime: contactTime + (Math.PI / 2 - initialPhase) / omega,
    endTime: contactTime + (Math.PI - initialPhase) / omega,
    equilibriumCompression,
    maxCompression: equilibriumCompression + amplitude,
    maxSpeed: omega * amplitude,
  };
}

/**
 * Downward is positive; displacement is measured from the uncompressed spring top.
 * The mass touches, but is not attached to, the massless spring. Only the first
 * compression is modeled, so springForce is zero in flight and upward in contact.
 */
export function stateAt(p: SpringDropParameters, time: number): SpringDropState {
  const summary = summarize(p);
  if (Number.isNaN(time)) throw new RangeError('Time must be a number.');
  let t = Math.max(0, Math.min(time, summary.endTime));
  const tolerance = 64 * Number.EPSILON * Math.max(1, summary.endTime);
  const gravityForce = p.mass * GRAVITY;

  if (t < summary.contactTime - tolerance) {
    return {
      time: t,
      displacement: -p.height + 0.5 * GRAVITY * t * t,
      compression: 0,
      velocity: GRAVITY * t,
      acceleration: GRAVITY,
      gravityForce,
      springForce: 0,
      netForce: gravityForce,
      phase: 'falling',
    };
  }

  let phase: SpringDropPhase;
  let displacement: number;
  let velocity: number;
  if (Math.abs(t - summary.contactTime) <= tolerance) {
    t = summary.contactTime;
    phase = 'contact';
    displacement = 0;
    velocity = Math.sqrt(2 * GRAVITY * p.height);
  } else if (Math.abs(t - summary.endTime) <= tolerance) {
    t = summary.endTime;
    phase = 'maximum';
    displacement = summary.maxCompression;
    velocity = 0;
  } else if (Math.abs(t - summary.equilibriumTime) <= tolerance) {
    t = summary.equilibriumTime;
    phase = 'equilibrium';
    displacement = summary.equilibriumCompression;
    velocity = summary.maxSpeed;
  } else {
    const omega = Math.sqrt(p.stiffness / p.mass);
    const theta = omega * (t - summary.contactTime);
    const contactSpeed = Math.sqrt(2 * GRAVITY * p.height);
    // Half-angle form avoids cancellation immediately after contact when h = 0.
    displacement = 2 * summary.equilibriumCompression * Math.sin(theta / 2) ** 2 + contactSpeed / omega * Math.sin(theta);
    velocity = summary.equilibriumCompression * omega * Math.sin(theta) + contactSpeed * Math.cos(theta);
    phase = t < summary.equilibriumTime ? 'accelerating' : 'decelerating';
  }

  const compression = Math.max(0, displacement);
  const springForce = compression === 0 ? 0 : -p.stiffness * compression;
  const netForce = phase === 'equilibrium' ? 0 : gravityForce + springForce;
  return {
    time: t,
    displacement,
    compression,
    velocity,
    acceleration: netForce / p.mass,
    gravityForce,
    springForce,
    netForce,
    phase,
  };
}
