import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flightTime, position, range, trajectory } from '../src/models/projectile.ts';

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
test('height 19.6 m lands after 2 seconds and travels 20 m at 10 m/s', () => {
  const p = { speed: 10, height: 19.6 };
  close(flightTime(p), 2); close(range(p), 20);
  const halfway = position(p, 1);
  close(halfway.x, 10); close(halfway.y, 14.7); close(halfway.vx, 10); close(halfway.vy, -9.8);
});
test('doubling initial speed doubles range, without changing fall time', () => {
  const a = { speed: 5, height: 20 }, b = { speed: 10, height: 20 };
  close(range(b), 2 * range(a)); close(flightTime(a), flightTime(b));
});
test('quadrupling height doubles fall time and range', () => {
  const a = { speed: 10, height: 10 }, b = { speed: 10, height: 40 };
  close(flightTime(b), 2 * flightTime(a)); close(range(b), 2 * range(a));
});
test('zero speed falls vertically, negative and excess time stay within flight', () => {
  const p = { speed: 0, height: 20 };
  close(range(p), 0); close(position(p, 1).x, 0); close(position(p, -5).y, 20); close(position(p, 100).y, 0);
});
test('all allowed parameter corners produce finite paths and end on ground', () => {
  for (const speed of [0, 0.5, 30]) for (const height of [1, 50]) {
    const p = { speed, height }, points = trajectory(p);
    assert.equal(points.length, 101); close(points[0].y, height); close(points.at(-1)!.y, 0);
    for (const point of points) assert.ok(Number.isFinite(point.x) && Number.isFinite(point.y) && point.y >= 0);
  }
});
