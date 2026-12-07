import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRAVITY, stateAt, summarize, type PlankBlockParameters } from '../src/models/plank-block.ts';

const close = (actual: number, expected: number, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
const base: PlankBlockParameters = { blockMass: 1, plankMass: 3, friction: 0.8,
  groundFriction: 0.1, force: 0, length: 10, blockSpeed: 0, plankSpeed: 0, target: 'plank' };

test('ground static friction balances only the force required at rest on both pull targets', () => {
  for (const target of ['plank', 'block'] as const) {
    const p = { ...base, force: 2, target };
    const s = stateAt(p, 10);
    close(s.groundFriction, -2);
    close(s.blockFriction, target === 'block' ? -2 : 0);
    close(s.aBlock, 0); close(s.aPlank, 0);
    close(s.xBlock, 5); close(s.xPlank, 0);
    assert.equal(s.groundFrictionKind, 'static');
    assert.equal(summarize(p).thresholdForce, null);
  }
});

test('a moving pair includes ground friction in both Newton equations', () => {
  const s = stateAt({ ...base, force: 6, blockSpeed: 1, plankSpeed: 1 }, 1);
  // N_ground=4g, f_ground=-3.92 N, a=(6-3.92)/4=0.52 m/s².
  close(s.groundFriction, -3.92);
  close(s.blockFriction, 0.52); close(s.plankFriction, -0.52);
  close(s.aBlock, 0.52); close(s.aPlank, 0.52);
  close(s.vBlock, 1.52); close(s.vPlank, 1.52);
});

test('ground friction stops either direction exactly and never produces spontaneous reversal', () => {
  for (const direction of [-1, 1]) {
    const p = { ...base, blockSpeed: 2 * direction, plankSpeed: 2 * direction };
    const stop = 2 / (0.1 * GRAVITY);
    const before = stateAt(p, stop / 2), at = stateAt(p, stop), after = stateAt(p, 20);
    close(before.vPlank, direction);
    close(at.vBlock, 0); close(at.vPlank, 0);
    close(after.vBlock, 0); close(after.vPlank, 0);
    close(after.xPlank, direction * 2 / (0.1 * GRAVITY));
    close(after.groundFriction, 0); close(after.aPlank, 0);
    close(at.xPlank, after.xPlank);
  }
});

test('the block may slide while static ground friction holds the plank stationary', () => {
  const p = { ...base, plankMass: 1, friction: 1 / GRAVITY,
    groundFriction: 1 / GRAVITY, blockSpeed: 2 };
  const s = stateAt(p, 1);
  close(s.aBlock, -1); close(s.aPlank, 0);
  close(s.blockFriction, -1); close(s.groundFriction, -1);
  close(s.vBlock, 1); close(s.vPlank, 0);
  assert.equal(s.groundFrictionKind, 'static');
  const stopped = stateAt(p, 3);
  close(stopped.vBlock, 0); close(stopped.vPlank, 0);
  close(stopped.xBlock, 7); close(stopped.xPlank, 0);
  close(stopped.blockFriction, 0); close(stopped.groundFriction, 0);
});

test('stopping at the observation endpoint shows static forces instead of the preceding sliding forces', () => {
  const p = { ...base, groundFriction: 0.01, blockSpeed: 1.96, plankSpeed: 1.96 };
  const before = stateAt(p, 19), at = stateAt(p, 20);
  close(before.aPlank, -0.098);
  close(at.vBlock, 0); close(at.vPlank, 0);
  close(at.aBlock, 0); close(at.aPlank, 0);
  close(at.blockFriction, 0); close(at.groundFriction, 0);
  assert.equal(at.groundFrictionKind, 'static');
});

test('a force-driven plank can stop and reverse with ground friction reversing at zero velocity', () => {
  const p = { ...base, plankMass: 1, friction: 0,
    groundFriction: 1 / (2 * GRAVITY), force: 2, plankSpeed: -1 };
  const before = stateAt(p, 0.2), at = stateAt(p, 1 / 3), later = stateAt(p, 1);
  close(before.groundFriction, 1); close(before.aPlank, 3);
  close(at.vPlank, 0); close(at.groundFriction, -1); close(at.aPlank, 1);
  close(later.vPlank, 2 / 3); close(later.xPlank, 1 / 18);
  close(later.vBlock, 0);
});

test('rough-ground range corners obey momentum and work-energy balance across all contact events', () => {
  for (const target of ['plank', 'block'] as const)
    for (const blockMass of [1, 10]) for (const plankMass of [1, 10])
      for (const friction of [0, 0.2, 1]) for (const groundFriction of [0.05, 0.5, 1])
        for (const force of [0, 6, 50]) for (const [blockSpeed, plankSpeed] of [[-10, 10], [10, -10], [10, 10], [0, 0]]) {
          const p = { ...base, target, blockMass, plankMass, friction, groundFriction, force, blockSpeed, plankSpeed };
          const summary = summarize(p);
          assert.ok(summary.endTime > 0 && summary.endTime <= 20);
          for (const fraction of [0, 0.4, 1]) {
            const s = stateAt(p, fraction * summary.endTime);
            for (const v of Object.values(s)) if (typeof v === 'number') assert.ok(Number.isFinite(v));
            close(s.blockNet, (target === 'block' ? force : 0) + s.blockFriction);
            close(s.plankNet, (target === 'plank' ? force : 0) + s.plankFriction + s.groundFriction);
            close(s.blockFriction + s.plankFriction, 0);
            assert.ok(s.relativePosition >= -1e-8 && s.relativePosition <= p.length + 1e-8);
            let groundImpulse = 0, slipDistance = 0, groundDistance = 0;
            for (const segment of summary.segments) {
              const dt = Math.max(0, Math.min(s.time, segment.endTime) - segment.startTime);
              groundImpulse += segment.groundFriction * dt;
              slipDistance += Math.abs((segment.vBlock - segment.vPlank) * dt
                + 0.5 * (segment.aBlock - segment.aPlank) * dt ** 2);
              groundDistance += Math.abs(segment.vPlank * dt + 0.5 * segment.aPlank * dt ** 2);
            }
            close(blockMass * s.vBlock + plankMass * s.vPlank,
              blockMass * blockSpeed + plankMass * plankSpeed + force * s.time + groundImpulse, 1e-7);
            const work = force * (target === 'block' ? s.xBlock - p.length / 2 : s.xPlank)
              - friction * blockMass * GRAVITY * slipDistance
              - groundFriction * (blockMass + plankMass) * GRAVITY * groundDistance;
            const energy = 0.5 * blockMass * (s.vBlock ** 2 - blockSpeed ** 2)
              + 0.5 * plankMass * (s.vPlank ** 2 - plankSpeed ** 2);
            close(energy, work, 1e-6);
          }
        }
});

test('invalid ground friction is rejected and zero recovers the smooth-floor model', () => {
  for (const groundFriction of [-0.1, Infinity, NaN]) assert.throws(() => summarize({ ...base, groundFriction }), RangeError);
  const omitted = { ...base }; delete omitted.groundFriction;
  assert.deepEqual(stateAt({ ...base, groundFriction: 0 }, 3), stateAt(omitted, 3));
});
