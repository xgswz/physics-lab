import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, limits, motion, shortestPath, stateAt, MAX_OBSERVATION } from '../src/models/river-crossing.ts';
const close = (actual: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);

test('a boat aimed straight across has the independent 60 m / 4 m/s reference crossing', () => {
  const m = motion(defaults);
  close(m.boatX, 0); close(m.boatY, 4); close(m.vx, 2); close(m.vy, 4);
  close(m.crossingTime!, 15); close(m.drift!, 30); close(m.distance!, 15 * Math.sqrt(20));
  const s = stateAt(defaults, 5); close(s.x, 10); close(s.y, 20);
});

test('the upstream 30 degree heading cancels a 2 m/s stream for a 4 m/s boat', () => {
  const p = { ...defaults, angle: 30 }, m = motion(p), best = shortestPath(p);
  close(m.boatX, -2); close(m.boatY, 2 * Math.sqrt(3));
  assert.equal(m.vx, 0); close(m.crossingTime!, 10 * Math.sqrt(3)); close(m.distance!, 60);
  assert.equal(best.kind, 'direct'); close(best.angle!, 30); close(best.time!, 10 * Math.sqrt(3));
});

test('when the stream is faster, shortest ground distance is downstream rather than directly opposite', () => {
  const p = { ...defaults, width: 40, waterSpeed: 5, boatSpeed: 3 };
  const best = shortestPath(p);
  assert.equal(best.kind, 'drift'); close(best.angle!, Math.atan(3 / 4) * 180 / Math.PI);
  close(best.time!, 50 / 3); close(best.drift!, 160 / 3); close(best.distance!, 200 / 3);
  const m = motion({ ...p, angle: best.angle! }); close(m.vx, 3.2); close(m.vy, 2.4);
  close(m.distance!, best.distance!); close(m.drift!, best.drift!);
});

test('equal nonzero speeds have an unattained distance infimum, not a finite shortest crossing', () => {
  const p = { ...defaults, waterSpeed: 3, boatSpeed: 3 };
  const best = shortestPath(p); assert.equal(best.kind, 'limit'); assert.equal(best.angle, null);
  assert.equal(best.time, null); close(best.distance!, 60);
  let previousDistance = Infinity, previousTime = 0;
  for (const angle of [60, 80, 89]) {
    const m = motion({ ...p, angle });
    assert.ok(m.distance! > 60 && m.distance! < previousDistance);
    assert.ok(m.crossingTime! > previousTime); previousDistance = m.distance!; previousTime = m.crossingTime!;
  }
  const stopped = motion({ ...p, angle: 90 }); assert.equal(stopped.speed, 0); assert.equal(stopped.crossingTime, null);
});

test('zero boat speed cannot cross, while still water permits a straight shortest crossing', () => {
  const p = { ...defaults, boatSpeed: 0 };
  assert.equal(shortestPath(p).kind, 'unavailable'); assert.equal(motion(p).crossingTime, null);
  const s = stateAt(p, Infinity); close(s.time, MAX_OBSERVATION); close(s.x, 1200); close(s.y, 0); assert.equal(s.arrived, false);
  const best = shortestPath({ ...defaults, waterSpeed: 0 }); assert.equal(best.angle, 0); close(best.time!, 15);
});

test('signed headings and exactly parallel bank headings have the correct velocity directions', () => {
  const upstream = motion({ ...defaults, angle: 90 }), downstream = motion({ ...defaults, angle: -90 });
  close(upstream.vx, -2); close(downstream.vx, 6); assert.equal(upstream.vy, 0); assert.equal(downstream.vy, 0);
  assert.equal(upstream.crossingTime, null); assert.equal(downstream.crossingTime, null);
  close(motion({ ...defaults, angle: -30 }).vx, 4);
});

test('time clamps exactly at the opposite bank and stops a long observation without claiming arrival', () => {
  assert.deepEqual(stateAt(defaults, -Infinity), stateAt(defaults, 0));
  const end = stateAt(defaults, Infinity); assert.equal(end.time, 15); assert.equal(end.y, 60); assert.equal(end.arrived, true);
  assert.equal(stateAt(defaults, 15 - 1e-9).arrived, false);
  const slow = stateAt({ ...defaults, width: 200, boatSpeed: 0.1 }, Infinity);
  close(slow.crossingTime!, 2000); close(slow.time, 600); close(slow.y, 60); assert.equal(slow.arrived, false);
});

test('optimal headings minimize the independently sampled ground-track length in both speed regimes', () => {
  for (const [waterSpeed, boatSpeed] of [[0, 4], [2, 4], [5, 3], [10, 0.1], [0.1, 10]]) {
    const p = { ...defaults, waterSpeed, boatSpeed }, best = shortestPath(p);
    for (let angle = -89; angle <= 89; angle += 1) assert.ok(motion({ ...p, angle }).distance! >= best.distance! - 1e-8);
    close(motion({ ...p, angle: best.angle! }).distance!, best.distance!, 1e-7);
  }
});

test('minimum crossing time depends on width and boat speed, not water speed', () => {
  for (const waterSpeed of [0, 2, 10]) for (const angle of [-80, -30, 0, 30, 80]) {
    const p = { ...defaults, waterSpeed, angle }; assert.ok(motion(p).crossingTime! >= 15);
    close(motion({ ...p, angle: 0 }).crossingTime!, 15);
  }
});

test('parameter corners stay finite and respect Galilean velocity composition and river bounds', () => {
  for (const width of [limits.width.min, limits.width.max]) for (const waterSpeed of [0, 10])
    for (const boatSpeed of [0, 10]) for (const angle of [-90, -30, 0, 30, 90]) {
      const p = { width, waterSpeed, boatSpeed, angle }, s = stateAt(p, Infinity);
      for (const value of Object.values(s)) if (typeof value === 'number') assert.ok(Number.isFinite(value));
      close(s.vx, waterSpeed + s.boatX); close(s.vy, s.boatY);
      close(s.boatX ** 2 + s.boatY ** 2, boatSpeed ** 2);
      assert.ok(s.y >= 0 && s.y <= width); close(s.x, s.vx * s.time);
    }
});

test('nonphysical parameters and NaN times are rejected', () => {
  for (const p of [{ ...defaults, width: 0 }, { ...defaults, waterSpeed: -1 }, { ...defaults, boatSpeed: NaN }, { ...defaults, angle: 91 }]) {
    assert.throws(() => motion(p), RangeError); assert.throws(() => shortestPath(p), RangeError);
  }
  assert.throws(() => stateAt(defaults, NaN), RangeError);
});
