import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateAt, summarize, type PlankBlockParameters } from '../src/models/plank-block.ts';
const close = (a: number, b: number, tolerance = 1e-8) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);
const base: PlankBlockParameters = { blockMass: 1, plankMass: 3, friction: 0.8, groundFriction: 0,
  force: 4, length: 10, blockSpeed: 0, plankSpeed: 0, target: 'plank', timedForce: true, forceStart: 2, forceEnd: 5 };

test('a delayed pulse accelerates either pull target only during the interval and preserves velocity at removal', () => {
  for (const target of ['plank', 'block'] as const) {
    const p = { ...base, target };
    const before = stateAt(p, 1), start = stateAt(p, 2), middle = stateAt(p, 3), end = stateAt(p, 5), later = stateAt(p, 6);
    close(before.vPlank, 0); close(before.appliedForce, 0);
    close(start.aPlank, 1); close(start.vPlank, 0); close(start.appliedForce, 4);
    close(middle.vBlock, 1); close(middle.xPlank, 0.5);
    close(end.vBlock, 3); close(end.vPlank, 3); close(end.xPlank, 4.5);
    close(end.appliedForce, 0); close(end.aBlock, 0); close(end.aPlank, 0);
    close(later.vBlock, 3); close(later.xPlank, 7.5);
    close(stateAt(p, 20).xPlank, 49.5);
  }
});

test('force removal retains relative sliding and detects a later edge with continuous position and velocity', () => {
  const p = { ...base, blockMass: 1, plankMass: 1, friction: 0, force: 2, forceStart: 1, forceEnd: 2 };
  const before = stateAt(p, 2 - 1e-7), end = stateAt(p, 2);
  close(end.vPlank, 2); close(end.xPlank, 1); close(end.aPlank, 0);
  close(before.vPlank, end.vPlank, 1e-6); close(before.xPlank, end.xPlank, 1e-6);
  close(summarize(p).exitTime!, 4);
  close(stateAt(p, 20).xPlank, 5); close(stateAt(p, 20).vPlank, 2);
});

test('ground friction continues slowing the pair after force removal and holds it at rest', () => {
  const p = { ...base, force: 8, groundFriction: 0.1, forceStart: 1, forceEnd: 2 };
  const end = stateAt(p, 2), stop = stateAt(p, 2 + 1.02 / 0.98), later = stateAt(p, 20);
  close(end.vBlock, 1.02); close(end.vPlank, 1.02); close(end.groundFriction, -3.92);
  close(end.aBlock, -0.98); close(end.aPlank, -0.98);
  close(stop.vBlock, 0); close(stop.vPlank, 0);
  close(later.vPlank, 0); close(later.groundFriction, 0);
  close(later.xPlank, 0.51 + 1.02 ** 2 / (2 * 0.98));
});

test('zero-length pulses impart no impulse, endpoint removal is right-continuous and early edges take priority', () => {
  for (const time of [0, 2, 20]) {
    const p = { ...base, forceStart: time, forceEnd: time };
    for (const t of [0, time, 20]) { close(stateAt(p, t).vBlock, 0); close(stateAt(p, t).appliedForce, 0) }
  }
  const end = stateAt({ ...base, forceStart: 0, forceEnd: 20 }, 20);
  close(end.vBlock, 20); close(end.appliedForce, 0); close(end.aBlock, 0);
  const early = summarize({ ...base, friction: 0, forceStart: 2, forceEnd: 5, length: 1, blockSpeed: 1 });
  close(early.exitTime!, 0.5); assert.ok(early.segments.every(s => s.appliedForce === 0));
});

test('timed contact segments obey Newton, impulse and work-energy balances over both force switches', () => {
  for (const target of ['plank', 'block'] as const) for (const groundFriction of [0, 0.05, 0.5])
    for (const friction of [0, 0.2, 1]) for (const [blockSpeed, plankSpeed] of [[0, 0], [-2, 2], [2, 2]]) {
      const p = { ...base, target, groundFriction, friction, blockSpeed, plankSpeed, force: 8, forceStart: 0.25, forceEnd: 0.75 };
      const summary = summarize(p), final = stateAt(p, summary.endTime);
      let impulse = 0, work = 0;
      for (const s of summary.segments) {
        const dt = s.endTime - s.startTime;
        const dxB = s.vBlock * dt + s.aBlock * dt ** 2 / 2, dxP = s.vPlank * dt + s.aPlank * dt ** 2 / 2;
        close(p.blockMass * s.aBlock, (target === 'block' ? s.appliedForce : 0) + s.blockFriction);
        close(p.plankMass * s.aPlank, (target === 'plank' ? s.appliedForce : 0) - s.blockFriction + s.groundFriction);
        impulse += (s.appliedForce + s.groundFriction) * dt;
        work += s.appliedForce * (target === 'block' ? dxB : dxP)
          - friction * p.blockMass * 9.8 * Math.abs(dxB - dxP)
          - groundFriction * (p.blockMass + p.plankMass) * 9.8 * Math.abs(dxP);
      }
      close(p.blockMass * (final.vBlock - blockSpeed) + p.plankMass * (final.vPlank - plankSpeed), impulse, 1e-7);
      close((p.blockMass * (final.vBlock ** 2 - blockSpeed ** 2) + p.plankMass * (final.vPlank ** 2 - plankSpeed ** 2)) / 2, work, 1e-6);
    }
});

test('invalid timing is rejected and full-time mode retains the original constant force', () => {
  for (const [forceStart, forceEnd] of [[-1, 2], [3, 2], [0, 21], [NaN, 2], [1, Infinity]])
    assert.throws(() => summarize({ ...base, forceStart, forceEnd }), RangeError);
  close(stateAt({ ...base, timedForce: false }, 20).appliedForce, 4);
});
