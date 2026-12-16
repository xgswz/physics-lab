export interface PlankBlockParameters {
  blockMass: number;
  plankMass: number;
  friction: number;
  groundFriction?: number;
  force: number;
  timedForce?: boolean;
  forceStart?: number;
  forceEnd?: number;
  length: number;
  /** Distance from the plank's left end in metres. Omit to keep the midpoint. */
  initialPosition?: number;
  blockSpeed: number;
  plankSpeed: number;
  target: 'plank' | 'block';
}

export type PlankBlockRegime = 'common' | 'sliding';
export type PlankBlockFrictionKind = 'static' | 'kinetic';

export interface PlankBlockSegment {
  appliedForce: number;
  startTime: number;
  endTime: number;
  xBlock: number;
  xPlank: number;
  vBlock: number;
  vPlank: number;
  aBlock: number;
  aPlank: number;
  blockFriction: number;
  groundFriction: number;
  groundFrictionKind: PlankBlockFrictionKind;
  frictionKind: PlankBlockFrictionKind;
  phase: PlankBlockRegime;
}

export interface PlankBlockSummary {
  endTime: number;
  exitTime: number | null;
  exitSide: 'left' | 'right' | null;
  equalSpeedTime: number | null;
  thresholdForce: number | null;
  initialRegime: PlankBlockRegime;
  segments: PlankBlockSegment[];
}

export interface PlankBlockState {
  appliedForce: number;
  time: number;
  xBlock: number;
  xPlank: number;
  vBlock: number;
  vPlank: number;
  aBlock: number;
  aPlank: number;
  relativePosition: number;
  relativeVelocity: number;
  blockFriction: number;
  plankFriction: number;
  groundFriction: number;
  groundFrictionKind: PlankBlockFrictionKind;
  blockNet: number;
  plankNet: number;
  phase: PlankBlockRegime | 'edge';
  frictionKind: PlankBlockFrictionKind;
  departed: boolean;
  endedAtEdge: boolean;
}

export const GRAVITY = 9.8;
export const MAX_DURATION = 20;
export const DEFAULT_PLANK_BLOCK_PARAMETERS: PlankBlockParameters & { groundFriction: number } = {
  blockMass: 1,
  plankMass: 3,
  friction: 0.2,
  groundFriction: 0,
  force: 6,
  length: 4,
  blockSpeed: 3,
  plankSpeed: 0,
  target: 'plank',
};
export const PLANK_BLOCK_PARAMETER_LIMITS = {
  blockMass: { min: 1, max: 10, step: 0.1 },
  plankMass: { min: 1, max: 10, step: 0.1 },
  friction: { min: 0, max: 1, step: 0.01 },
  groundFriction: { min: 0, max: 1, step: 0.01 },
  force: { min: 0, max: 50, step: 1 },
  length: { min: 1, max: 10, step: 0.5 },
  blockSpeed: { min: -10, max: 10, step: 0.5 },
  plankSpeed: { min: -10, max: 10, step: 0.5 },
};
export const defaults = DEFAULT_PLANK_BLOCK_PARAMETERS;
export const limits = PLANK_BLOCK_PARAMETER_LIMITS;

function validate(p: PlankBlockParameters): void {
  if (![p.blockMass, p.plankMass, p.friction, p.groundFriction ?? 0, p.force, p.length, p.blockSpeed, p.plankSpeed].every(Number.isFinite)
      || p.blockMass <= 0 || p.plankMass <= 0 || p.length <= 0 || p.friction < 0 || (p.groundFriction ?? 0) < 0 || p.force < 0
      || (p.target !== 'plank' && p.target !== 'block')) {
    throw new RangeError('Masses and length must be positive, friction and force nonnegative, and all parameters finite.');
  }
  if (p.initialPosition !== undefined && (!Number.isFinite(p.initialPosition) || p.initialPosition < 0 || p.initialPosition > p.length)) {
    throw new RangeError('Initial position must lie on the plank.');
  }
  const start = p.forceStart ?? 0, end = p.forceEnd ?? MAX_DURATION;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end > MAX_DURATION || start > end) {
    throw new RangeError('Force times must satisfy 0 <= start <= end <= 20 seconds.');
  }
}

/** Positive roots, using their product to avoid cancellation. */
function positiveRoots(a: number, b: number, c: number, aRoundoff: number): number[] {
  if (a === 0) return b === 0 ? [] : [-c / b].filter(t => t > 0);
  let discriminant = b * b - 4 * a * c;
  const roundoff = 16 * Number.EPSILON * Math.max(b * b, Math.abs(4 * a * c)) + 4 * Math.abs(c) * aRoundoff;
  if (discriminant < -roundoff) return [];
  // A grazing edge is a double root. Roundoff can split it into two false
  // crossings or remove it entirely, so treat both signs symmetrically.
  if (Math.abs(discriminant) <= roundoff) return [-b / (2 * a)].filter(t => t > 0);
  const q = -0.5 * (b + (b < 0 ? -1 : 1) * Math.sqrt(discriminant));
  if (q === 0) return [-b / (2 * a)].filter(t => t > 0);
  return [q / a, c / q].filter(t => t > 0);
}

function firstEdge(position: number, velocity: number, acceleration: number, length: number, duration: number, accelerationRoundoff: number): { time: number; side: 'left' | 'right' } | null {
  // At an end, inward motion is allowed and sticking is not an arrival.
  const direction = velocity || acceleration;
  if (direction === 0) return null;
  if (position <= 0 && direction < 0) return { time: 0, side: 'left' };
  if (position >= length && direction > 0) return { time: 0, side: 'right' };
  let result: { time: number; side: 'left' | 'right' } | null = null;
  for (const side of ['left', 'right'] as const) {
    const boundary = side === 'left' ? 0 : length;
    for (const time of positiveRoots(0.5 * acceleration, velocity, position - boundary, 0.5 * accelerationRoundoff)) {
      const tolerance = 32 * Number.EPSILON * Math.max(1, time, duration);
      if (time <= duration + tolerance && (!result || time < result.time)) result = { time: Math.min(time, duration), side };
    }
    const endpointPosition = position + velocity * duration + 0.5 * acceleration * duration ** 2;
    const positionRoundoff = 16 * Number.EPSILON
      * (Math.abs(position) + Math.abs(velocity * duration) + Math.abs(0.5 * acceleration * duration ** 2) + length)
      + 0.5 * accelerationRoundoff * duration ** 2;
    const velocityRoundoff = 16 * Number.EPSILON * (Math.abs(velocity) + Math.abs(acceleration * duration))
      + accelerationRoundoff * duration;
    // A catch-up at the observation endpoint can have its quadratic root a few
    // ulps outside the interval. Confirm both position and velocity before
    // treating that endpoint as the grazing edge; an interior near-miss stays in.
    if (Math.abs(endpointPosition - boundary) <= positionRoundoff
        && Math.abs(velocity + acceleration * duration) <= velocityRoundoff
        && (!result || duration < result.time)) result = { time: duration, side };
  }
  return result;
}

function advance(segment: PlankBlockSegment, duration: number) {
  return {
    xBlock: segment.xBlock + segment.vBlock * duration + 0.5 * segment.aBlock * duration ** 2,
    xPlank: segment.xPlank + segment.vPlank * duration + 0.5 * segment.aPlank * duration ** 2,
    vBlock: segment.vBlock + segment.aBlock * duration,
    vPlank: segment.vPlank + segment.aPlank * duration,
  };
}

/**
 * Exact piecewise motion until the point block first reaches either plank edge,
 * or 20 s. +x is right. xPlank is the left edge; the
 * block defaults to the midpoint. Maximum static and kinetic friction both equal
 * mu*m*g. Sliding friction opposes relative velocity, not ground velocity.
 * Zero ground friction uses the smooth-floor solution; otherwise resolve both contacts.
 */
export function summarize(p: PlankBlockParameters): PlankBlockSummary {
  validate(p);
  if ((p.groundFriction ?? 0) > 0 || p.timedForce) return summarizeContacts(p);
  const totalMass = p.blockMass + p.plankMass;
  const blockApplied = p.target === 'block' ? p.force : 0;
  const plankApplied = p.target === 'plank' ? p.force : 0;
  const commonAcceleration = p.force / totalMass;
  const requiredFriction = p.blockMass * commonAcceleration - blockApplied;
  const maxFriction = p.friction * p.blockMass * GRAVITY;
  // Equality belongs to the common-motion case; this only absorbs roundoff in F_critical.
  const frictionRoundoff = 32 * Number.EPSILON * Math.max(1, maxFriction, Math.abs(requiredFriction));
  const canStick = Math.abs(requiredFriction) <= maxFriction + frictionRoundoff;
  const thresholdForce = p.target === 'plank'
    ? p.friction * totalMass * GRAVITY
    : p.friction * p.blockMass * GRAVITY * totalMass / p.plankMass;
  const segments: PlankBlockSegment[] = [];
  let current = { xBlock: p.initialPosition ?? p.length / 2, xPlank: 0, vBlock: p.blockSpeed, vPlank: p.plankSpeed };
  let time = 0;
  let equalSpeedTime: number | null = p.blockSpeed === p.plankSpeed ? 0 : null;

  // Constant applied force permits at most one equal-speed event: thereafter the
  // bodies either stick or slide in the direction selected by the applied force.
  for (let pass = 0; pass < 3; pass += 1) {
    const relativeVelocity = current.vBlock - current.vPlank;
    const common = relativeVelocity === 0 && canStick;
    const blockFriction = common ? requiredFriction
      : relativeVelocity !== 0 ? -Math.sign(relativeVelocity) * maxFriction
      : Math.sign(requiredFriction) * maxFriction;
    const aBlock = common ? commonAcceleration : (blockApplied + blockFriction) / p.blockMass;
    const aPlank = common ? commonAcceleration : (plankApplied - blockFriction) / p.plankMass;
    // Derive relative acceleration from the force balance directly. Subtracting
    // nearly equal ground accelerations loses digits exactly in grazing cases.
    const appliedRelativeAcceleration = blockApplied / p.blockMass - plankApplied / p.plankMass;
    const frictionRelativeAcceleration = Math.sign(blockFriction) * p.friction * GRAVITY * (1 + p.blockMass / p.plankMass);
    const accelerationRoundoff = common ? 0 : 8 * Number.EPSILON
      * (Math.abs(appliedRelativeAcceleration) + Math.abs(frictionRelativeAcceleration));
    const rawRelativeAcceleration = common ? 0 : appliedRelativeAcceleration + frictionRelativeAcceleration;
    const relativeAcceleration = Math.abs(rawRelativeAcceleration) <= accelerationRoundoff ? 0 : rawRelativeAcceleration;
    let catchTime = !common && relativeVelocity * relativeAcceleration < 0
      ? -relativeVelocity / relativeAcceleration : Infinity;
    const remaining = MAX_DURATION - time;
    // A distant catch-up cannot be promoted into the observation interval by
    // an ill-conditioned uncertainty estimate near zero relative acceleration.
    const catchRoundoff = Number.isFinite(catchTime) && catchTime <= 2 * remaining
      ? accelerationRoundoff * Math.abs(catchTime / relativeAcceleration)
        + 64 * Number.EPSILON * Math.max(1, catchTime)
      : 0;
    if (Number.isFinite(catchTime) && Math.abs(catchTime - remaining) <= catchRoundoff) catchTime = remaining;
    const duration = Math.min(remaining, catchTime);
    const edge = firstEdge(current.xBlock - current.xPlank, relativeVelocity, relativeAcceleration, p.length, duration, accelerationRoundoff);
    const catchAtEdge = edge !== null && Number.isFinite(catchTime) && Math.abs(edge.time - catchTime) <= catchRoundoff;
    if (edge && catchAtEdge) edge.time = catchTime;
    const segment: PlankBlockSegment = {
      ...current,
      appliedForce: p.force,
      startTime: time,
      endTime: time + (edge ? edge.time : duration),
      aBlock,
      aPlank,
      blockFriction: blockFriction === 0 ? 0 : blockFriction,
      groundFriction: 0,
      groundFrictionKind: 'static',
      frictionKind: common ? 'static' : 'kinetic',
      phase: common ? 'common' : 'sliding',
    };
    segments.push(segment);
    if (edge) {
      if (catchAtEdge) equalSpeedTime ??= segment.endTime;
      return { endTime: segment.endTime, exitTime: segment.endTime, exitSide: edge.side, equalSpeedTime, thresholdForce, initialRegime: segments[0].phase, segments };
    }
    if (catchTime > remaining || !Number.isFinite(catchTime)) {
      return { endTime: MAX_DURATION, exitTime: null, exitSide: null, equalSpeedTime, thresholdForce, initialRegime: segments[0].phase, segments };
    }
    time = segment.endTime;
    current = advance(segment, duration);
    // A contact event is exactly equal-speed; do not let floating point residue
    // choose an artificial additional kinetic-friction phase.
    const sharedSpeed = (p.blockMass * current.vBlock + p.plankMass * current.vPlank) / totalMass;
    current.vBlock = sharedSpeed;
    current.vPlank = sharedSpeed;
    equalSpeedTime ??= time;
  }
  throw new Error('Unexpected number of constant-force motion phases.');
}

/** Two Coulomb contacts, with equal maximum static and kinetic coefficients.
 * Each segment is analytic; contact-speed equality and plank stopping are
 * resolved as events so neither contact is numerically driven through rest.
 */
function summarizeContacts(p: PlankBlockParameters): PlankBlockSummary {
  const m = p.blockMass, M = p.plankMass, total = m + M;
  const contactLimit = p.friction * m * GRAVITY;
  const groundLimit = (p.groundFriction ?? 0) * total * GRAVITY;
  const forceStart = p.forceStart ?? 0, forceEnd = p.forceEnd ?? MAX_DURATION;
  const thresholdForce = groundLimit === 0 ? (p.target === 'plank'
    ? p.friction * total * GRAVITY : p.friction * m * GRAVITY * total / M) : null;
  const forceTolerance = 32 * Number.EPSILON * Math.max(1, p.force, contactLimit, groundLimit);
  const segments: PlankBlockSegment[] = [];
  let current = { xBlock: p.initialPosition ?? p.length / 2, xPlank: 0, vBlock: p.blockSpeed, vPlank: p.plankSpeed };
  let time = 0;
  let equalSpeedTime: number | null = p.blockSpeed === p.plankSpeed ? 0 : null;

  function forces(force: number) {
    const blockApplied = p.target === 'block' ? force : 0;
    const plankApplied = p.target === 'plank' ? force : 0;
    const relativeVelocity = current.vBlock - current.vPlank;
    const sameSpeed = relativeVelocity === 0;
    const groundMoving = current.vPlank !== 0;
    // Both contacts may support a static load without either body moving.
    if (sameSpeed && !groundMoving && force <= groundLimit + forceTolerance
        && blockApplied <= contactLimit + forceTolerance) {
      return { aBlock: 0, aPlank: 0, blockFriction: -blockApplied,
        groundFriction: -force, frictionKind: 'static' as const,
        groundFrictionKind: 'static' as const, phase: 'common' as const };
    }
    const commonGround = -(groundMoving ? Math.sign(current.vPlank) : 1) * groundLimit;
    const commonAcceleration = (force + commonGround) / total;
    const requiredContact = m * commonAcceleration - blockApplied;
    if (sameSpeed && Math.abs(requiredContact) <= contactLimit + forceTolerance
        && (groundMoving || commonAcceleration > 0)) {
      return { aBlock: commonAcceleration, aPlank: commonAcceleration,
        blockFriction: requiredContact, groundFriction: commonGround,
        frictionKind: 'static' as const, groundFrictionKind: 'kinetic' as const,
        phase: 'common' as const };
    }
    for (const slipDirection of relativeVelocity !== 0 ? [Math.sign(relativeVelocity)] : [-1, 1]) {
      const blockFriction = -slipDirection * contactLimit;
      const plankDrive = plankApplied - blockFriction;
      const groundSticks = !groundMoving && Math.abs(plankDrive) <= groundLimit + forceTolerance;
      const groundFriction = groundSticks ? -plankDrive
        : -(groundMoving ? Math.sign(current.vPlank) : Math.sign(plankDrive)) * groundLimit;
      const aBlock = (blockApplied + blockFriction) / m;
      const aPlank = groundSticks ? 0 : (plankDrive + groundFriction) / M;
      if (relativeVelocity !== 0 || slipDirection * (aBlock - aPlank) > 0) {
        return { aBlock, aPlank, blockFriction, groundFriction,
          frictionKind: 'kinetic' as const,
          groundFrictionKind: groundSticks ? 'static' as const : 'kinetic' as const,
          phase: 'sliding' as const };
      }
    }
    throw new Error('Could not resolve the two friction contacts.');
  }

  for (let pass = 0; pass < 64; pass += 1) {
    const appliedForce = !p.timedForce || (time >= forceStart && time < forceEnd) ? p.force : 0;
    const contact = forces(appliedForce);
    const relativeVelocity = current.vBlock - current.vPlank;
    const relativeAcceleration = contact.phase === 'common' ? 0 : contact.aBlock - contact.aPlank;
    const catchTime = relativeVelocity * relativeAcceleration < 0 ? -relativeVelocity / relativeAcceleration : Infinity;
    const stopTime = current.vPlank * contact.aPlank < 0 ? -current.vPlank / contact.aPlank : Infinity;
    const remaining = MAX_DURATION - time;
    const switchTime = p.timedForce ? Math.min(...[forceStart, forceEnd].filter(value => value > time)) : Infinity;
    const duration = Math.min(remaining, catchTime, stopTime, switchTime - time);
    const accelerationRoundoff = 8 * Number.EPSILON * (Math.abs(contact.aBlock) + Math.abs(contact.aPlank));
    const edge = firstEdge(current.xBlock - current.xPlank, relativeVelocity, relativeAcceleration,
      p.length, duration, accelerationRoundoff);
    const eventTolerance = 64 * Number.EPSILON * Math.max(1, duration);
    const caught = Number.isFinite(catchTime) && Math.abs(catchTime - duration) <= eventTolerance;
    const stopped = Number.isFinite(stopTime) && Math.abs(stopTime - duration) <= eventTolerance;
    const switched = Number.isFinite(switchTime) && Math.abs(switchTime - time - duration) <= eventTolerance;
    const segment: PlankBlockSegment = { ...current, ...contact, appliedForce, startTime: time,
      endTime: edge ? time + edge.time : switched ? switchTime : time + duration };
    segments.push(segment);
    if (edge) {
      if (caught && Math.abs(edge.time - catchTime) <= eventTolerance) equalSpeedTime ??= segment.endTime;
      return { endTime: segment.endTime, exitTime: segment.endTime, exitSide: edge.side,
        equalSpeedTime, thresholdForce, initialRegime: segments[0].phase, segments };
    }
    // A contact event at 20 s still needs its right-hand (possibly static) forces.
    if (duration === remaining && !caught && !stopped && !switched) return { endTime: MAX_DURATION, exitTime: null, exitSide: null,
      equalSpeedTime: caught ? equalSpeedTime ?? MAX_DURATION : equalSpeedTime,
      thresholdForce, initialRegime: segments[0].phase, segments };
    current = advance(segment, duration);
    time = segment.endTime;
    if (caught) {
      const sharedSpeed = (m * current.vBlock + M * current.vPlank) / total;
      current.vBlock = sharedSpeed; current.vPlank = sharedSpeed;
      equalSpeedTime ??= time;
    }
    if (stopped) {
      current.vPlank = 0;
      if (caught || contact.phase === 'common') current.vBlock = 0;
    }
  }
  throw new Error('Too many friction-contact events within the observation interval.');
}

/** At a catch-up event forces are the right-hand values; at an edge they are the last contact values. */
export function stateAt(p: PlankBlockParameters, requestedTime: number): PlankBlockState {
  const summary = summarize(p);
  if (Number.isNaN(requestedTime)) throw new RangeError('Time must be a number.');
  const time = Math.max(0, Math.min(requestedTime, summary.endTime));
  let segment = summary.segments[0];
  for (const candidate of summary.segments) if (candidate.startTime <= time) segment = candidate;
  const motion = advance(segment, time - segment.startTime);
  const endedAtEdge = summary.exitTime !== null && time === summary.exitTime;
  const relativePosition = endedAtEdge ? (summary.exitSide === 'left' ? 0 : p.length) : motion.xBlock - motion.xPlank;
  const relativeVelocity = segment.phase === 'common' ? 0 : motion.vBlock - motion.vPlank;
  return {
    appliedForce: segment.appliedForce,
    time,
    ...motion,
    xBlock: endedAtEdge ? motion.xPlank + relativePosition : motion.xBlock,
    aBlock: segment.aBlock,
    aPlank: segment.aPlank,
    relativePosition,
    relativeVelocity,
    blockFriction: segment.blockFriction,
    plankFriction: segment.blockFriction === 0 ? 0 : -segment.blockFriction,
    groundFriction: segment.groundFriction,
    groundFrictionKind: segment.groundFrictionKind,
    blockNet: p.blockMass * segment.aBlock,
    plankNet: p.plankMass * segment.aPlank,
    phase: endedAtEdge ? 'edge' : segment.phase,
    frictionKind: segment.frictionKind,
    departed: endedAtEdge,
    endedAtEdge,
  };
}
