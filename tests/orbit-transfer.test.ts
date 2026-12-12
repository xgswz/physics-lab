import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOrbit, defaults, EARTH_RADIUS, EARTH_GM, eccentricAnomaly, type OrbitParameters } from '../src/models/orbit-transfer.ts';
const close = (a: number, b: number, tolerance = 1e-8) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);
// A 7000→14000 km fixture gives a=10500, e=1/3 independently of Earth radius convention.
const fixture: OrbitParameters = { lowAltitude: 7000 - EARTH_RADIUS, highAltitude: 14000 - EARTH_RADIUS, massFactor: 1, secondBurn: true };

test('the independent 7000→14000 km fixture has correct speeds, tangency, impulses and transfer time', () => {
  const orbit = createOrbit(fixture);
  close(orbit.a, 10500); close(orbit.e, 1 / 3); close(orbit.b, Math.sqrt(98000000));
  close(orbit.v1, Math.sqrt(398600 / 7000)); close(orbit.v3, Math.sqrt(398600 / 14000));
  close(orbit.vp / orbit.v1, Math.sqrt(4 / 3)); close(orbit.vq / orbit.v3, Math.sqrt(2 / 3));
  close(orbit.transferTime, Math.PI * Math.sqrt(10500 ** 3 / 398600));
  assert.ok(orbit.vp > orbit.v1 && orbit.v1 > orbit.v3 && orbit.v3 > orbit.vq);
  close(orbit.dv1, orbit.vp - orbit.v1); close(orbit.dv2, orbit.v3 - orbit.vq);
});

test('burns leave position and gravitational acceleration continuous but add the correct tangential speed', () => {
  const orbit = createOrbit(defaults);
  for (const [time, radius, delta] of [[orbit.firstBurnTime, orbit.r1, orbit.dv1], [orbit.secondBurnTime, orbit.r2, orbit.dv2]]) {
    const before = orbit.stateAt(time, 'before'), after = orbit.stateAt(time, 'after');
    close(before.x, after.x); close(before.y, after.y); close(after.radius, radius);
    close(before.ax, after.ax); close(before.ay, after.ay); close(after.speed - before.speed, delta);
    close(before.vx, 0); close(after.vx, 0); close(before.radialSpeed, 0); close(after.radialSpeed, 0);
    close(after.energy - before.energy, (after.speed ** 2 - before.speed ** 2) / 2);
    assert.ok(after.energy > before.energy && after.angularMomentum > before.angularMomentum);
  }
});

test('ellipse focus, vis-viva energy and angular momentum agree along the physical-time transfer', () => {
  const orbit = createOrbit(defaults), momentum = orbit.r1 * orbit.vp;
  let previousRadius = orbit.r1, previousSpeed = orbit.vp;
  for (let i = 0; i <= 100; i++) {
    const s = orbit.stateAt(orbit.firstBurnTime + orbit.transferTime * i / 100, i === 100 ? 'before' : 'after');
    close(((s.x - orbit.c) / orbit.a) ** 2 + (s.y / orbit.b) ** 2, 1);
    close(s.radius + Math.hypot(s.x - 2 * orbit.c, s.y), 2 * orbit.a);
    close(s.energy, orbit.energyTransfer); close(s.angularMomentum, momentum, 1e-7);
    close(s.speed ** 2, orbit.mu * (2 / s.radius - 1 / orbit.a));
    assert.ok(s.radius >= previousRadius - 1e-8 && s.speed <= previousSpeed + 1e-8);
    previousRadius = s.radius; previousSpeed = s.speed;
  }
});

test('Kepler equation uses equal time areas rather than constant geometric angular speed', () => {
  for (const e of [0, 1 / 3, 0.9, 0.9999]) for (const mean of [0, 1e-8, 0.1, 1, Math.PI, 5.9, 2 * Math.PI]) {
    const E = eccentricAnomaly(mean, e); close(E - e * Math.sin(E), mean, 1e-13);
  }
  const orbit = createOrbit(fixture), mid = orbit.stateAt(orbit.firstBurnTime + orbit.transferTime / 2);
  assert.ok(mid.angle > Math.PI / 2); assert.ok(mid.x > orbit.c);
  // Independent Cartesian velocity-Verlet integration from P to 40% of the half-transfer.
  const target = orbit.transferTime * 0.4, count = 40000, dt = target / count;
  let x = -7000, y = 0, vx = 0, vy = -Math.sqrt(EARTH_GM * (2 / 7000 - 1 / 10500));
  for (let i = 0; i < count; i++) {
    const r = Math.hypot(x, y), ax = -EARTH_GM * x / r ** 3, ay = -EARTH_GM * y / r ** 3;
    x += vx * dt + ax * dt ** 2 / 2; y += vy * dt + ay * dt ** 2 / 2;
    const nextR = Math.hypot(x, y); vx += (ax - EARTH_GM * x / nextR ** 3) * dt / 2; vy += (ay - EARTH_GM * y / nextR ** 3) * dt / 2;
  }
  const s = orbit.stateAt(orbit.firstBurnTime + target); close(s.x, x, 1e-4); close(s.y, y, 1e-4); close(s.vx, vx, 1e-7); close(s.vy, vy, 1e-7);
});

test('omitting the second burn keeps the same ellipse and returns to P instead of inventing a high circular orbit', () => {
  const orbit = createOrbit({ ...defaults, secondBurn: false });
  const q = orbit.stateAt(orbit.secondBurnTime); close(q.speed, orbit.vq); assert.equal(q.phase, 'transfer'); assert.equal(q.secondApplied, false);
  const after = orbit.stateAt(orbit.secondBurnTime + orbit.transferTime / 2); assert.ok(after.radialSpeed < 0);
  const end = orbit.stateAt(Infinity); close(end.x, -orbit.r1); close(end.y, 0); close(end.speed, orbit.vp); close(end.deltaV, orbit.dv1);
  assert.equal(end.phase, 'transfer'); assert.equal(end.finished, true);
});

test('after the second burn the satellite continues a full high circular orbit at a lower speed than the original low orbit', () => {
  const orbit = createOrbit(defaults), q = orbit.stateAt(orbit.secondBurnTime);
  const quarter = orbit.stateAt(orbit.secondBurnTime + orbit.highPeriod / 4);
  close(quarter.x, 0, 1e-7); close(quarter.y, orbit.r2); close(quarter.vx, -orbit.v3); close(quarter.vy, 0);
  close(quarter.energy, orbit.energyHigh); close(quarter.radius, orbit.r2); close(quarter.deltaV, orbit.dv1 + orbit.dv2);
  assert.equal(quarter.finished, false); assert.ok(q.speed < orbit.v1);
  const end = orbit.stateAt(Infinity); close(end.x, orbit.r2); close(end.y, 0); close(end.speed, orbit.v3);
});

test('mass scaling and all UI corners obey inverse-square gravity, positive impulses and finite states', () => {
  const base = createOrbit(defaults), scaled = createOrbit({ ...defaults, massFactor: 4 });
  close(scaled.vp, 2 * base.vp); close(scaled.transferTime, base.transferTime / 2);
  for (const lowAltitude of [200, 10000]) for (const highAltitude of [10100, 60000]) for (const massFactor of [0.1, 5]) for (const secondBurn of [false, true]) {
    const orbit = createOrbit({ lowAltitude, highAltitude, massFactor, secondBurn });
    assert.ok(orbit.dv1 > 0 && orbit.dv2 > 0);
    for (let i = 0; i <= 30; i++) {
      const s = orbit.stateAt(orbit.duration * i / 30);
      for (const [key, value] of Object.entries(s)) if (typeof value === 'number') assert.ok(Number.isFinite(value), key);
      close(s.gravity, orbit.mu / s.radius ** 2); close(s.ax * s.y - s.ay * s.x, 0, 1e-10);
      assert.ok(s.radius >= orbit.r1 - 1e-7 && s.radius <= orbit.r2 + 1e-7);
    }
  }
});

test('invalid parameters and NaN time are rejected and timeline boundaries clamp', () => {
  for (const patch of [{ massFactor: 0 }, { lowAltitude: -1 }, { highAltitude: 500 }, { highAltitude: Infinity }, { lowAltitude: NaN }]) assert.throws(() => createOrbit({ ...defaults, ...patch }), RangeError);
  const orbit = createOrbit(defaults); assert.throws(() => orbit.stateAt(NaN), RangeError);
  assert.deepEqual(orbit.stateAt(-Infinity), orbit.stateAt(0)); assert.deepEqual(orbit.stateAt(Infinity), orbit.stateAt(orbit.duration));
});
