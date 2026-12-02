export interface ForceInput {
  force: number;
  angle: number;
}

export interface ConstantForceParameters extends ForceInput {
  speed: number;
  mass: number;
}

export interface MotionState {
  time: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface ConstantForceState extends MotionState {
  ax: number;
  ay: number;
  fx: number;
  fy: number;
  speed: number;
  kineticEnergy: number;
  work: number;
}

export interface TrajectoryBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export type MotionKind = 'stationary' | 'uniform' | 'straight-accelerating' | 'straight-reversing' | 'parabolic';

export interface MotionClassification {
  kind: MotionKind;
  isCurved: boolean;
  turningTime: number | null;
}

export const DURATION = 20;
export const DEFAULT_CONSTANT_FORCE_PARAMETERS: ConstantForceParameters = { speed: 5, force: 2, angle: 90, mass: 1 };
export const CONSTANT_FORCE_PARAMETER_LIMITS = {
  speed: { min: 0, max: 20, step: 0.5 },
  force: { min: 0, max: 20, step: 0.5 },
  angle: { min: 0, max: 360, step: 1 },
  mass: { min: 0.1, max: 10, step: 0.1 },
};
export const defaults = DEFAULT_CONSTANT_FORCE_PARAMETERS;
export const limits = CONSTANT_FORCE_PARAMETER_LIMITS;

function nonnegative(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${name} must be nonnegative and finite.`);
}

function validateMass(mass: number): void {
  if (!Number.isFinite(mass) || mass <= 0) throw new RangeError('Mass must be positive and finite.');
}

function validateState(state: MotionState): void {
  nonnegative(state.time, 'State time');
  for (const value of [state.x, state.y, state.vx, state.vy]) {
    if (!Number.isFinite(value)) throw new RangeError('Position and velocity must be finite.');
  }
}

const positiveZero = (value: number) => value === 0 ? 0 : value;

/** Right and up are positive; angles run counterclockwise from the +x axis. */
export function forceComponents(force: number, angle: number): { fx: number; fy: number } {
  nonnegative(force, 'Force magnitude');
  if (!Number.isFinite(angle)) throw new RangeError('Force angle must be finite.');
  const normalized = ((angle % 360) + 360) % 360;
  if (force === 0) return { fx: 0, fy: 0 };
  // Cardinal values are exact, so horizontal force never creates tiny curvature.
  if (normalized === 0) return { fx: force, fy: 0 };
  if (normalized === 90) return { fx: 0, fy: force };
  if (normalized === 180) return { fx: -force, fy: 0 };
  if (normalized === 270) return { fx: 0, fy: -force };
  const radians = normalized * Math.PI / 180;
  return { fx: force * Math.cos(radians), fy: force * Math.sin(radians) };
}

export function initialState(speed = defaults.speed): MotionState {
  nonnegative(speed, 'Initial speed');
  return { time: 0, x: 0, y: 0, vx: positiveZero(speed), vy: 0 };
}

/**
 * Exact constant-force segment. A new force changes acceleration immediately;
 * position and velocity remain continuous. There are no other forces.
 */
export function advanceState(state: MotionState, input: ForceInput, dt: number, mass = 1): MotionState {
  validateState(state);
  nonnegative(dt, 'Time step');
  validateMass(mass);
  const { fx, fy } = forceComponents(input.force, input.angle);
  if (dt === 0) return { ...state };
  const ax = fx / mass;
  const ay = fy / mass;
  return {
    time: state.time + dt,
    x: positiveZero(state.x + state.vx * dt + 0.5 * ax * dt * dt),
    y: positiveZero(state.y + state.vy * dt + 0.5 * ay * dt * dt),
    vx: positiveZero(state.vx + ax * dt),
    vy: positiveZero(state.vy + ay * dt),
  };
}

/** Exact bounds of a segment, including any x or y turnaround between endpoints. */
export function segmentBounds(state: MotionState, input: ForceInput, dt: number, mass = 1): TrajectoryBounds {
  const end = advanceState(state, input, dt, mass);
  const { fx, fy } = forceComponents(input.force, input.angle);
  const ax = fx / mass;
  const ay = fy / mass;
  const bounds = {
    minX: Math.min(state.x, end.x), maxX: Math.max(state.x, end.x),
    minY: Math.min(state.y, end.y), maxY: Math.max(state.y, end.y),
  };
  const xTurn = ax === 0 ? -1 : -state.vx / ax;
  if (xTurn > 0 && xTurn < dt) {
    const x = state.x + state.vx * xTurn + 0.5 * ax * xTurn * xTurn;
    bounds.minX = Math.min(bounds.minX, x);
    bounds.maxX = Math.max(bounds.maxX, x);
  }
  const yTurn = ay === 0 ? -1 : -state.vy / ay;
  if (yTurn > 0 && yTurn < dt) {
    const y = state.y + state.vy * yTurn + 0.5 * ay * yTurn * yTurn;
    bounds.minY = Math.min(bounds.minY, y);
    bounds.maxY = Math.max(bounds.maxY, y);
  }
  return bounds;
}

/** Reference solution for one unchanged force from the origin; time is in seconds. */
export function stateAt(p: ConstantForceParameters, time: number): ConstantForceState {
  if (!Number.isFinite(time)) throw new RangeError('Time must be finite.');
  const state = advanceState(initialState(p.speed), p, Math.max(0, time), p.mass);
  const { fx, fy } = forceComponents(p.force, p.angle);
  return {
    ...state,
    ax: fx / p.mass,
    ay: fy / p.mass,
    fx,
    fy,
    speed: Math.hypot(state.vx, state.vy),
    kineticEnergy: 0.5 * p.mass * (state.vx * state.vx + state.vy * state.vy),
    work: positiveZero(fx * state.x + fy * state.y),
  };
}

export function trajectory(p: ConstantForceParameters, until = DURATION, samples = 160): ConstantForceState[] {
  nonnegative(until, 'Trajectory duration');
  if (!Number.isInteger(samples) || samples < 1) throw new RangeError('Sample count must be a positive integer.');
  return Array.from({ length: samples + 1 }, (_, i) => stateAt(p, until * i / samples));
}

export function trajectoryBounds(p: ConstantForceParameters, duration = DURATION): TrajectoryBounds {
  return segmentBounds(initialState(p.speed), p, duration, p.mass);
}

/** A complete stop occurs only for force opposing the nonzero initial velocity. */
export function turningTime(p: ConstantForceParameters): number | null {
  const start = stateAt(p, 0);
  return p.speed > 0 && start.ay === 0 && start.ax < 0 ? -p.speed / start.ax : null;
}

/** Classifies the full trajectory for one unchanged force, including degenerate cases. */
export function classifyMotion(p: ConstantForceParameters): MotionClassification {
  const start = stateAt(p, 0);
  let kind: MotionKind;
  const turn = turningTime(p);
  if (p.force === 0) kind = p.speed === 0 ? 'stationary' : 'uniform';
  else if (p.speed === 0) kind = 'straight-accelerating';
  else if (start.ay !== 0) kind = 'parabolic';
  else kind = turn === null ? 'straight-accelerating' : 'straight-reversing';
  return { kind, isCurved: kind === 'parabolic', turningTime: turn };
}
