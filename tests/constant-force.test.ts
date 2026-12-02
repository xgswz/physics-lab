import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceState, classifyMotion, defaults, forceComponents, initialState, limits,
  segmentBounds, stateAt, trajectory, trajectoryBounds, turningTime,
} from '../src/models/constant-force.ts';

const close = (actual: number, expected: number, tolerance = 1e-10) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
};

test('cardinal directions and full rotations give exact signed force components', () => {
  for (const offset of [-720, 0, 360, 1080]) {
    assert.deepEqual(forceComponents(4, offset), { fx: 4, fy: 0 });
    assert.deepEqual(forceComponents(4, 90 + offset), { fx: 0, fy: 4 });
    assert.deepEqual(forceComponents(4, 180 + offset), { fx: -4, fy: 0 });
    assert.deepEqual(forceComponents(4, 270 + offset), { fx: 0, fy: -4 });
  }
  assert.deepEqual(forceComponents(0, 243), { fx: 0, fy: 0 });
  const diagonal = forceComponents(10, 30);
  close(diagonal.fx, 5 * Math.sqrt(3));
  close(diagonal.fy, 5);
});

test('a 0 to 90 to 180 degree sequence preserves acquired velocity and position', () => {
  // Each leg lasts 2 s. Newton's law gives accelerations (2,0), (0,3), (-4,0).
  const start = initialState(1);
  const first = advanceState(start, { force: 2, angle: 0 }, 2);
  assert.deepEqual(first, { time: 2, x: 6, y: 0, vx: 5, vy: 0 });
  const second = advanceState(first, { force: 3, angle: 90 }, 2);
  assert.deepEqual(second, { time: 4, x: 16, y: 6, vx: 5, vy: 6 });
  const third = advanceState(second, { force: 4, angle: 180 }, 2);
  assert.deepEqual(third, { time: 6, x: 18, y: 18, vx: -3, vy: 6 });
  assert.deepEqual(start, initialState(1));
  assert.deepEqual(first, { time: 2, x: 6, y: 0, vx: 5, vy: 0 });
});

test('changing force with zero elapsed time cannot jump position, velocity or time', () => {
  const before = { time: 7.25, x: -3, y: 11, vx: -2, vy: 6 };
  for (const input of [{ force: 0, angle: 0 }, { force: 20, angle: 37 }, { force: 20, angle: 270 }]) {
    const after = advanceState(before, input, 0);
    assert.deepEqual(after, before);
    assert.notEqual(after, before);
  }
});

test('zero force coasts at the full acquired velocity even if its direction is changed', () => {
  const accelerated = advanceState(initialState(4), { force: 2, angle: 90 }, 3);
  assert.deepEqual(accelerated, { time: 3, x: 12, y: 9, vx: 4, vy: 6 });
  const coast = advanceState(accelerated, { force: 0, angle: 180 }, 2);
  assert.deepEqual(coast, { time: 5, x: 20, y: 21, vx: 4, vy: 6 });
});

test('oblique force has an independent analytical fixture and respects mass', () => {
  // F=8N at 60 degrees on m=2kg gives a=(2,2sqrt(3)) m/s².
  const p = { speed: 3, force: 8, angle: 60, mass: 2 };
  const state = stateAt(p, 2);
  close(state.x, 10);
  close(state.y, 4 * Math.sqrt(3));
  close(state.vx, 7);
  close(state.vy, 4 * Math.sqrt(3));
  close(state.ax, 2);
  close(state.ay, 2 * Math.sqrt(3));
  close(state.kineticEnergy, 97);
  close(state.work, 88);
  const heavier = stateAt({ ...p, mass: 4 }, 2);
  close(heavier.x, 8);
  close(heavier.y, 2 * Math.sqrt(3));
});

test('each changed-force segment obeys the work-energy theorem', () => {
  for (const mass of [0.1, 1, 10]) {
    let state = initialState(7);
    for (const input of [
      { force: 12, angle: 30 }, { force: 6, angle: 180 },
      { force: 20, angle: 270 }, { force: 0, angle: 92 }, { force: 3, angle: 134 },
    ]) {
      const next = advanceState(state, input, 0.35, mass);
      const { fx, fy } = forceComponents(input.force, input.angle);
      const work = fx * (next.x - state.x) + fy * (next.y - state.y);
      const energyChange = 0.5 * mass * (next.vx ** 2 + next.vy ** 2 - state.vx ** 2 - state.vy ** 2);
      close(work, energyChange, 1e-9);
      state = next;
    }
  }
});

test('splitting a constant-force interval does not change its analytical result', () => {
  const input = { force: 11, angle: 213 };
  const start = { time: 3, x: -9, y: 4, vx: -2, vy: 5 };
  const whole = advanceState(start, input, 2.5, 3);
  let split = start;
  for (let i = 0; i < 100; i++) split = advanceState(split, input, 0.025, 3);
  for (const key of ['time', 'x', 'y', 'vx', 'vy'] as const) close(split[key], whole[key]);
});

test('segment bounds include independent interior extrema of both coordinates', () => {
  // a=(-2,-2), vx=4,vy=6: x peaks at t=2 with x=5,
  // y peaks at t=3 with y=11; at t=5 the ball is at (-4,7).
  const start = { time: 9, x: 1, y: 2, vx: 4, vy: 6 };
  const input = { force: 2 * Math.sqrt(2), angle: 225 };
  const bounds = segmentBounds(start, input, 5);
  close(bounds.minX, -4);
  close(bounds.maxX, 5);
  close(bounds.minY, 2);
  close(bounds.maxY, 11);
  for (let i = 0; i <= 100; i++) {
    const state = advanceState(start, input, i / 20);
    assert.ok(state.x >= bounds.minX - 1e-12 && state.x <= bounds.maxX + 1e-12);
    assert.ok(state.y >= bounds.minY - 1e-12 && state.y <= bounds.maxY + 1e-12);
  }
  assert.deepEqual(segmentBounds(start, input, 0), { minX: 1, maxX: 1, minY: 2, maxY: 2 });
});

test('straight, reversed, stationary and curved cases are classified physically', () => {
  const p = { ...defaults };
  assert.equal(classifyMotion(p).kind, 'parabolic');
  assert.equal(classifyMotion({ ...p, force: 0 }).kind, 'uniform');
  assert.equal(classifyMotion({ ...p, force: 0, speed: 0 }).kind, 'stationary');
  assert.equal(classifyMotion({ ...p, speed: 0, angle: 37 }).kind, 'straight-accelerating');
  assert.equal(classifyMotion({ ...p, angle: 0 }).kind, 'straight-accelerating');
  const reverse = { speed: 4, force: 2, angle: 180, mass: 1 };
  assert.deepEqual(classifyMotion(reverse), { kind: 'straight-reversing', isCurved: false, turningTime: 2 });
  assert.deepEqual(trajectoryBounds(reverse, 5), { minX: -5, maxX: 4, minY: 0, maxY: 0 });
  assert.equal(stateAt(reverse, 2).speed, 0);
  assert.equal(stateAt(reverse, 5).vx, -6);
  assert.equal(turningTime({ ...reverse, angle: 179 }), null);
  assert.equal(turningTime({ ...reverse, speed: 0 }), null);
  assert.equal(turningTime({ ...reverse, force: 0 }), null);
});

test('sampled reference paths include endpoints and keep zero force free of gravity', () => {
  const coast = { speed: 5, force: 0, angle: 90, mass: 1 };
  const points = trajectory(coast, 4, 8);
  assert.equal(points.length, 9);
  assert.equal(points[0].time, 0);
  assert.equal(points.at(-1)!.time, 4);
  for (const point of points) {
    assert.equal(point.x, 5 * point.time);
    assert.equal(point.y, 0);
    assert.equal(point.vx, 5);
    assert.equal(point.vy, 0);
    assert.equal(point.ay, 0);
  }
  assert.deepEqual(stateAt(coast, -1), stateAt(coast, 0));
});

test('control range corners stay finite, within exact bounds and satisfy F=ma', () => {
  for (const speed of [limits.speed.min, limits.speed.max]) {
    for (const force of [limits.force.min, limits.force.max]) {
      for (const angle of [0, 90, 180, 270, 37]) {
        const p = { speed, force, angle, mass: 1 };
        const bounds = trajectoryBounds(p);
        for (const point of trajectory(p, 20, 20)) {
          assert.ok(Object.values(point).every(Number.isFinite));
          close(point.fx, point.ax);
          close(point.fy, point.ay);
          close(point.work, point.kineticEnergy - 0.5 * speed ** 2, 1e-8);
          assert.ok(point.x >= bounds.minX - 1e-10 && point.x <= bounds.maxX + 1e-10);
          assert.ok(point.y >= bounds.minY - 1e-10 && point.y <= bounds.maxY + 1e-10);
        }
      }
    }
  }
});

test('invalid magnitudes, masses, durations and states are rejected', () => {
  for (const speed of [-1, NaN, Infinity]) assert.throws(() => initialState(speed), RangeError);
  for (const force of [-1, NaN, Infinity]) assert.throws(() => forceComponents(force, 0), RangeError);
  for (const angle of [NaN, Infinity]) assert.throws(() => forceComponents(1, angle), RangeError);
  for (const mass of [0, -1, NaN, Infinity]) assert.throws(() => advanceState(initialState(), defaults, 1, mass), RangeError);
  for (const dt of [-1, NaN, Infinity]) assert.throws(() => advanceState(initialState(), defaults, dt), RangeError);
  assert.throws(() => advanceState({ ...initialState(), x: NaN }, defaults, 1), RangeError);
  assert.throws(() => advanceState({ ...initialState(), time: -1 }, defaults, 1), RangeError);
  assert.throws(() => stateAt(defaults, NaN), RangeError);
  assert.throws(() => trajectory(defaults, -1), RangeError);
  assert.throws(() => trajectory(defaults, 1, 0), RangeError);
  assert.throws(() => trajectory(defaults, 1, 1.5), RangeError);
});
