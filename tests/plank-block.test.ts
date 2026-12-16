import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLANK_BLOCK_PARAMETERS, GRAVITY, MAX_DURATION, PLANK_BLOCK_PARAMETER_LIMITS, stateAt, summarize } from '../src/models/plank-block.ts';
import type { PlankBlockParameters } from '../src/models/plank-block.ts';

const close = (actual: number, expected: number, tolerance = 1e-10) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
};
const base: PlankBlockParameters = {
  blockMass: 1, plankMass: 1, friction: 1 / 9.8, force: 0,
  length: 10, blockSpeed: 0, plankSpeed: 0, target: 'plank',
};

test('matched velocities use only the required static friction on either force target', () => {
  for (const target of ['plank', 'block'] as const) {
    const parameters = { ...base, force: 1, target, blockSpeed: -3, plankSpeed: -3 };
    const summary = summarize(parameters);
    const state = stateAt(parameters, 2);
    assert.equal(summary.initialRegime, 'common');
    assert.equal(summary.equalSpeedTime, 0);
    assert.equal(summary.exitTime, null);
    assert.equal(summary.endTime, 20);
    assert.equal(state.frictionKind, 'static');
    close(state.blockFriction, target === 'plank' ? 0.5 : -0.5);
    close(state.plankFriction, -state.blockFriction);
    close(state.aBlock, 0.5);
    close(state.aPlank, 0.5);
    close(state.vBlock, -2);
    close(state.xBlock, 0);
    close(state.xPlank, -5);
    close(state.relativePosition, 5);
  }
});

test('the exact static threshold sticks; forces just above it slip for both targets', () => {
  for (const target of ['plank', 'block'] as const) {
    const parameters = { ...base, blockMass: 2, plankMass: 3, friction: 0.2, target };
    const critical = target === 'plank' ? 9.8 : 19.6 / 3;
    close(summarize(parameters).thresholdForce, critical);
    for (const force of [critical - 1e-7, critical]) {
      assert.equal(stateAt({ ...parameters, force }, 0).phase, 'common');
    }
    const sliding = stateAt({ ...parameters, force: critical + 1e-7 }, 0);
    assert.equal(sliding.phase, 'sliding');
    close(Math.abs(sliding.blockFriction), 3.92);
    assert.ok(target === 'plank' ? sliding.aPlank > sliding.aBlock : sliding.aBlock > sliding.aPlank);
  }
});

test('an initially equal-speed pair above threshold separates with the correct Newton accelerations', () => {
  const plank = { ...base, force: 6, length: 4 };
  const block = { ...plank, target: 'block' as const };
  const plankState = stateAt(plank, 0.5);
  close(plankState.blockFriction, 1);
  close(plankState.aBlock, 1);
  close(plankState.aPlank, 5);
  close(plankState.relativePosition, 1.5);
  close(summarize(plank).exitTime!, 1);
  assert.equal(summarize(plank).exitSide, 'left');
  const blockState = stateAt(block, 0.5);
  close(blockState.blockFriction, -1);
  close(blockState.aBlock, 5);
  close(blockState.aPlank, 1);
  close(blockState.relativePosition, 2.5);
  close(summarize(block).exitTime!, 1);
  assert.equal(summarize(block).exitSide, 'right');
});

test('sliding friction opposes relative velocity even when both ground velocities point left', () => {
  const fasterBlock = stateAt({ ...base, blockSpeed: -1, plankSpeed: -3 }, 0);
  close(fasterBlock.blockFriction, -1);
  close(fasterBlock.plankFriction, 1);
  const slowerBlock = stateAt({ ...base, blockSpeed: -3, plankSpeed: -1 }, 0);
  close(slowerBlock.blockFriction, 1);
  close(slowerBlock.plankFriction, -1);
});

test('an independently derived catch-up fixture sticks without an artificial friction reversal', () => {
  // Each body has mass 1 kg, kinetic friction 1 N, no applied force.
  // The block starts at 2 m/s and the plank at rest: they reach 1 m/s at t=1 s,
  // after moving 1.5 m and 0.5 m. Thereafter friction vanishes and both coast.
  const parameters = { ...base, blockSpeed: 2 };
  const summary = summarize(parameters);
  assert.equal(summary.equalSpeedTime, 1);
  assert.equal(summary.exitTime, null);
  assert.equal(summary.segments.length, 2);
  const contact = stateAt(parameters, 1);
  assert.equal(contact.phase, 'common');
  assert.equal(contact.frictionKind, 'static');
  close(contact.blockFriction, 0);
  close(contact.xBlock, 6.5);
  close(contact.xPlank, 0.5);
  close(contact.vBlock, 1);
  close(contact.vPlank, 1);
  const later = stateAt(parameters, 5);
  close(later.xBlock, 10.5);
  close(later.xPlank, 4.5);
  close(later.relativePosition, 6);
});

test('large applied force reverses relative motion and flips kinetic friction at equal speed', () => {
  // During the first 0.25 s, a_block=-1 and a_plank=7, giving v=1.75 m/s
  // and relative position 5.25 m. Then a_block=1 and a_plank=5, so the
  // block reaches the left edge after another sqrt(5.25/2) seconds.
  const parameters = { ...base, force: 6, blockSpeed: 2 };
  const summary = summarize(parameters);
  close(summary.equalSpeedTime!, 0.25);
  close(summary.exitTime!, 0.25 + Math.sqrt(5.25 / 2));
  assert.equal(summary.exitSide, 'left');
  const before = stateAt(parameters, 0.25 - 1e-8);
  const at = stateAt(parameters, 0.25);
  const after = stateAt(parameters, 0.25 + 1e-8);
  assert.equal(at.phase, 'sliding');
  assert.equal(at.frictionKind, 'kinetic');
  close(before.blockFriction, -1);
  close(at.blockFriction, 1);
  close(after.blockFriction, 1);
  close(at.vBlock, 1.75);
  close(at.vPlank, 1.75);
  close(at.relativeVelocity, 0);
  close(at.relativePosition, 5.25);
  close(before.xBlock, after.xBlock, 1e-7);
  close(before.xPlank, after.xPlank, 1e-7);

  // Mirroring force target and swapping initial speeds mirrors relative motion.
  const mirrored = { ...parameters, target: 'block' as const, blockSpeed: 0, plankSpeed: 2 };
  close(summarize(mirrored).equalSpeedTime!, 0.25);
  close(summarize(mirrored).exitTime!, summary.exitTime!);
  assert.equal(summarize(mirrored).exitSide, 'right');
  close(stateAt(mirrored, 0.25).blockFriction, -1);
});

test('first edge stops the run before a later catch-up event', () => {
  const parameters = { ...base, length: 1, blockSpeed: 2 };
  const summary = summarize(parameters);
  // Relative displacement 2t-t^2=0.5 first reaches the right edge.
  close(summary.exitTime!, 1 - Math.SQRT1_2);
  assert.equal(summary.equalSpeedTime, null);
  assert.equal(summary.exitSide, 'right');
  const before = stateAt(parameters, summary.endTime - 1e-8);
  assert.equal(before.endedAtEdge, false);
  assert.ok(before.relativePosition < 1);
  const end = stateAt(parameters, 100);
  assert.equal(end.phase, 'edge');
  assert.equal(end.endedAtEdge, true);
  assert.equal(end.departed, true);
  assert.equal(end.relativePosition, 1);
  close(end.xBlock, end.xPlank + 1);
});

test('an edge touched exactly at equal speed still ends the finite-plank model', () => {
  const parameters = { ...base, length: 2, blockSpeed: 2 };
  const summary = summarize(parameters);
  close(summary.exitTime!, 1);
  close(summary.equalSpeedTime!, 1);
  const end = stateAt(parameters, 1);
  assert.equal(end.phase, 'edge');
  close(end.relativePosition, 2);
  close(end.relativeVelocity, 0);
  // Contact values are one-sided at the edge, and no post-edge flight is modeled.
  close(end.blockFriction, -1);
});

test('allowed-range grazing fixtures meet the left edge and equal speed exactly at 20 seconds', () => {
  for (const [plankMass, friction, force] of [[2, 0.75, 22], [6, 0.25, 17]]) {
    // For either fixture, Newton's laws give relative acceleration +0.025 m/s².
    // Relative position is 5-0.5t+0.0125t² = 0.0125(t-20)², so the
    // first left-edge contact and first equal-speed event coincide at t=20 s.
    const parameters = { ...base, plankMass, friction, force, plankSpeed: 0.5 };
    const summary = summarize(parameters);
    assert.equal(summary.endTime, 20);
    assert.equal(summary.exitTime, 20);
    assert.equal(summary.equalSpeedTime, 20);
    assert.equal(summary.exitSide, 'left');
    const end = stateAt(parameters, Infinity);
    assert.equal(end.phase, 'edge');
    assert.equal(end.relativePosition, 0);
    close(end.relativeVelocity, 0);
    const before = stateAt(parameters, 19.99);
    assert.equal(before.phase, 'sliding');
    close(before.relativePosition, 0.00000125, 1e-11);
    assert.ok(before.relativePosition > 0);
  }
});

test('grazing roundoff handling distinguishes nearby true misses and earlier edge crossings', () => {
  for (const [plankMass, friction, force] of [[2, 0.75, 22], [6, 0.25, 17]]) {
    const parameters = { ...base, plankMass, friction, force, plankSpeed: 0.5 };
    // A slightly smaller force lets friction stop relative sliding just inside
    // the plank. A slightly larger force crosses the edge before equal speed.
    const interior = { ...parameters, force: force - 1e-10 };
    const interiorSummary = summarize(interior);
    assert.equal(interiorSummary.exitTime, null);
    assert.ok(interiorSummary.equalSpeedTime! < 20);
    assert.ok(stateAt(interior, 20).relativePosition > 1e-10);
    const crossing = summarize({ ...parameters, force: force + 1e-10 });
    assert.ok(crossing.exitTime! < 20 - 1e-5);
    assert.equal(crossing.equalSpeedTime, null);
    assert.equal(crossing.exitSide, 'left');
  }
});

test('critical-force sliding with unequal velocities never becomes a false catch-up event', () => {
  // For m+M=10 kg, mu=0.5 and a 49 N force on the plank, kinetic friction
  // accelerates both bodies at 4.9 m/s². The initial relative velocity -0.5 m/s
  // stays constant, so a midpoint block on a 10 m plank reaches the left edge
  // at 10 s and never catches up. Varying the mass split stresses cancellation.
  for (let tenth = 10; tenth <= 89; tenth += 1) {
    const blockMass = tenth / 10;
    const parameters = { ...base, blockMass, plankMass: 10 - blockMass, friction: 0.5, force: 49, plankSpeed: 0.5 };
    const summary = summarize(parameters);
    close(summary.endTime, 10);
    close(summary.exitTime!, 10);
    assert.equal(summary.equalSpeedTime, null);
    assert.equal(summary.exitSide, 'left');
    assert.equal(summary.initialRegime, 'sliding');
    const halfway = stateAt(parameters, 5);
    assert.equal(halfway.phase, 'sliding');
    close(halfway.relativePosition, 2.5);
    close(halfway.relativeVelocity, -0.5);
    close(halfway.aBlock, 4.9);
    close(halfway.aPlank, 4.9);
  }
});

test('zero friction permits coasting and detects both constant-velocity edges', () => {
  for (const blockSpeed of [-2, 2]) {
    const parameters = { ...base, friction: 0, length: 4, blockSpeed };
    const summary = summarize(parameters);
    close(summary.exitTime!, 1);
    assert.equal(summary.equalSpeedTime, null);
    assert.equal(summary.exitSide, blockSpeed < 0 ? 'left' : 'right');
    const state = stateAt(parameters, 0.5);
    assert.equal(state.blockFriction, 0);
    assert.equal(state.aBlock, 0);
    assert.equal(state.aPlank, 0);
    close(state.vBlock, blockSpeed);
  }
  const stationary = stateAt({ ...base, friction: 0 }, 10);
  assert.equal(stationary.phase, 'common');
  close(stationary.vBlock, 0);
  close(stationary.blockFriction, 0);
});

test('zero friction can pass through equal speed without sticking under force', () => {
  const parameters = { ...base, friction: 0, force: 2, blockSpeed: 1 };
  const summary = summarize(parameters);
  close(summary.equalSpeedTime!, 0.5);
  const event = stateAt(parameters, 0.5);
  assert.equal(event.phase, 'sliding');
  close(event.relativeVelocity, 0);
  close(event.aBlock, 0);
  close(event.aPlank, 2);
  assert.ok(stateAt(parameters, 0.6).relativeVelocity < 0);
});

test('unobserved events beyond 20 s stay unavailable and time clamps safely', () => {
  const parameters = { ...base, friction: 0, blockSpeed: 0.1 };
  const summary = summarize(parameters);
  assert.equal(summary.endTime, MAX_DURATION);
  assert.equal(summary.exitTime, null);
  assert.equal(summary.equalSpeedTime, null);
  assert.deepEqual(stateAt(parameters, -Infinity), stateAt(parameters, 0));
  assert.deepEqual(stateAt(parameters, Infinity), stateAt(parameters, 20));
  assert.throws(() => stateAt(parameters, NaN), RangeError);
});

test('control-range corners obey momentum, Newton laws, and frictional work-energy balance', () => {
  const ranges = PLANK_BLOCK_PARAMETER_LIMITS;
  for (const target of ['plank', 'block'] as const) {
    for (const blockMass of [ranges.blockMass.min, ranges.blockMass.max]) {
      for (const plankMass of [ranges.plankMass.min, ranges.plankMass.max]) {
        for (const friction of [0, ranges.friction.max]) {
          for (const force of [0, ranges.force.max]) {
            for (const [blockSpeed, plankSpeed] of [[-10, 10], [10, -10], [10, 10], [0, 0]]) {
              const parameters = { ...base, target, blockMass, plankMass, friction, force, blockSpeed, plankSpeed };
              const summary = summarize(parameters);
              assert.ok(summary.endTime > 0 && summary.endTime <= MAX_DURATION);
              const initialMomentum = blockMass * blockSpeed + plankMass * plankSpeed;
              const initialEnergy = 0.5 * blockMass * blockSpeed ** 2 + 0.5 * plankMass * plankSpeed ** 2;
              for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
                const time = summary.endTime * fraction;
                const state = stateAt(parameters, time);
                for (const value of Object.values(state)) if (typeof value === 'number') assert.ok(Number.isFinite(value));
                close(blockMass * state.vBlock + plankMass * state.vPlank, initialMomentum + force * time, 1e-7);
                close(state.blockNet + state.plankNet, force, 1e-10);
                close(state.blockFriction + state.plankFriction, 0);
                close(blockMass * state.aBlock, state.blockNet);
                close(plankMass * state.aPlank, state.plankNet);
                assert.ok(state.relativePosition >= -1e-9 && state.relativePosition <= parameters.length + 1e-9);
                let slipDistance = 0;
                for (const segment of summary.segments) {
                  const duration = Math.max(0, Math.min(time, segment.endTime) - segment.startTime);
                  if (segment.phase === 'sliding') {
                    slipDistance += Math.abs((segment.vBlock - segment.vPlank) * duration
                      + 0.5 * (segment.aBlock - segment.aPlank) * duration ** 2);
                  }
                }
                const appliedDisplacement = target === 'block' ? state.xBlock - parameters.length / 2 : state.xPlank;
                const finalEnergy = 0.5 * blockMass * state.vBlock ** 2 + 0.5 * plankMass * state.vPlank ** 2;
                close(finalEnergy - initialEnergy, force * appliedDisplacement - friction * blockMass * GRAVITY * slipDistance, 1e-6);
              }
            }
          }
        }
      }
    }
  }
});

test('default experiment catches up before an edge and preserves its relative offset after sticking', () => {
  const summary = summarize(DEFAULT_PLANK_BLOCK_PARAMETERS);
  close(summary.equalSpeedTime!, 225 / 346);
  assert.equal(summary.exitTime, null);
  assert.equal(summary.initialRegime, 'sliding');
  const before = stateAt(DEFAULT_PLANK_BLOCK_PARAMETERS, summary.equalSpeedTime! / 2);
  assert.equal(before.phase, 'sliding');
  const event = stateAt(DEFAULT_PLANK_BLOCK_PARAMETERS, summary.equalSpeedTime!);
  assert.equal(event.phase, 'common');
  close(event.blockFriction, 1.5);
  close(event.aBlock, 1.5);
  close(event.aPlank, 1.5);
  close(stateAt(DEFAULT_PLANK_BLOCK_PARAMETERS, 20).relativePosition, event.relativePosition);
});

test('invalid physical inputs fail explicitly', () => {
  for (const invalid of [{ blockMass: 0 }, { plankMass: -1 }, { friction: -0.1 }, { force: -1 }, { length: 0 }, { blockSpeed: Infinity }, { plankSpeed: NaN }]) {
    assert.throws(() => summarize({ ...base, ...invalid }), RangeError);
  }
});
test('offset starts use distance to the correct end in the moving frame', () => {
  const p = { ...base, initialPosition: 1.25, friction: 0, plankSpeed: 1 };
  close(stateAt(p, 0).relativePosition, 1.25);
  close(summarize(p).endTime, 1.25);
  close(summarize({ ...p, blockSpeed: 3 }).endTime, 4.375);
  close(summarize({ ...p, plankSpeed: 0, blockSpeed: -1, groundFriction: 0.2 }).endTime, 1.25);
  for (const initialPosition of [-1, 11, NaN]) assert.throws(() => summarize({ ...p, initialPosition }), RangeError);
});

test('edge starts permit sticking and inward travel, stopping only on outward motion or return', () => {
  for (const initialPosition of [0, 10]) {
    const p = { ...base, initialPosition, friction: 0 };
    const inward = initialPosition === 0 ? 1 : -1;
    assert.equal(summarize(p).exitTime, null);
    assert.equal(summarize({ ...p, blockSpeed: -inward }).exitTime, 0);
    close(summarize({ ...p, blockSpeed: inward }).endTime, 10);
    const pull = { ...p, force: 2, target: initialPosition === 0 ? 'plank' as const : 'block' as const };
    close(summarize({ ...pull, blockSpeed: inward }).endTime, 1);
    close(summarize({ ...pull, timedForce: true, forceStart: 2, forceEnd: 4 }).endTime, 2);
  }
});
