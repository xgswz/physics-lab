import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMotion, defaults, criticalRadius, freeFallFriction, limits, type ArcMotion } from '../src/models/arc-cart.ts';
const close = (a: number, b: number, tolerance = 1e-8) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);
const atEvent = (motion: ArcMotion, id: string) => motion.stateAt(motion.events.find(e => e.id === id)!.time);

test('the screenshot fixture reaches R=1.2 m with shared 2 m/s velocity then returns at -2 and 4 m/s', () => {
  close(criticalRadius(defaults), 1.2);
  const motion = createMotion(defaults), peak = motion.stateAt(motion.events.find(e => e.id === 'turn')!.time);
  close(peak.y, 1.2); close(peak.ballVx, 2); close(peak.cartV, 2); close(peak.vy, 0);
  close(peak.workOnCart, 8); close(peak.normal, 0);
  const end = atEvent(motion, 'left-edge');
  assert.equal(motion.ending, 'ground'); close(end.ballVx, -2); close(end.cartV, 4);
  close(end.workOnCart, 32); close(end.heat, 0); assert.equal(end.freeFall, false);
});

test('top release conserves the stationary horizontal center of mass including the arc horizontal span', () => {
  const motion = createMotion({ ...defaults, start: 'top' }), end = atEvent(motion, 'left-edge');
  close(end.ballVx, -4); close(end.cartV, 2);
  close(end.ballDisplacement, -32 / 15); close(end.cartX, 16 / 15);
  close(2 * end.ballDisplacement + 4 * end.cartX, 0); close(end.workOnCart, 8);
  const start = motion.stateAt(0); close(start.normal, 0); close(start.ballAy, -10); close(start.vy, 0);
});

test('rough horizontal section can make left-edge departure genuine free fall without losing momentum', () => {
  close(freeFallFriction(defaults)!, 0.225);
  const motion = createMotion({ ...defaults, friction: 0.225 }), end = atEvent(motion, 'left-edge');
  close(end.ballVx, 0); close(end.cartV, 3); close(end.heat, 18); close(end.workOnCart, 18);
  close(end.totalEnergy, 36); close(end.ballMomentum + end.cartMomentum, 12);
  assert.equal(end.freeFall, true); close(end.ballAy, -10); close(end.normal, 0);
  const peak = motion.stateAt(motion.events.find(e => e.id === 'turn')!.time); close(peak.y, 0.75);
});

test('gravity selection changes the critical radius and required friction, not smooth return speeds', () => {
  const p = { ...defaults, gravity: 9.8, radius: 24 / 19.6 };
  close(criticalRadius(p), 24 / 19.6); close(freeFallFriction(p)!, 9 / 39.2);
  const end = atEvent(createMotion(p), 'left-edge'); close(end.ballVx, -2); close(end.cartV, 4);
});

test('insufficient height turns early while excessive speed leaves the top instead of a fake reflection', () => {
  const low = createMotion({ ...defaults, initialSpeed: 3 });
  close(low.stateAt(low.events.find(e => e.id === 'turn')!.time).y, 0.3);
  const high = createMotion({ ...defaults, initialSpeed: 10 }), end = atEvent(high, 'top-exit');
  assert.equal(high.ending, 'ground'); assert.equal(high.events.some(e => e.id === 'turn'), false);
  close(end.y, 1.2); close(end.cartV, 10 / 3); close(end.ballVx, 10 / 3); assert.ok(end.vy > 0);
});

test('friction can stop relative motion before entering the arc or before reaching the left edge', () => {
  const first = createMotion({ ...defaults, initialSpeed: 2, friction: 1 });
  assert.equal(first.ending, 'together'); close(first.stateAt(Infinity).q, 2 / 15);
  close(first.stateAt(Infinity).cartV, 2 / 3); close(first.stateAt(Infinity).ballVx, 2 / 3);
  const back = createMotion({ ...defaults, friction: 0.45 });
  assert.ok(back.events.some(e => e.id === 'turn')); assert.equal(back.ending, 'together');
  assert.ok(back.stateAt(Infinity).q > 0); close(back.stateAt(Infinity).rx, 0);
  const resting = createMotion({ ...defaults, initialSpeed: 0 }); close(resting.duration, 0); close(resting.stateAt(3).cartV, 0);
});

test('signed momenta, heat and total energy remain correct at parameter corners and all event boundaries', () => {
  for (const ballMass of [1, 10]) for (const cartMass of [1, 20]) for (const radius of [0.1, 15])
  for (const length of [0.2, 8]) for (const friction of [0, 1]) for (const start of ['left', 'top'] as const) {
    const p = { ...defaults, ballMass, cartMass, radius, length, friction, start, initialSpeed: limits.initialSpeed.max };
    const motion = createMotion(p);
    for (const time of [0, ...motion.events.map(e => e.time), ...Array.from({ length: 21 }, (_, i) => motion.duration * i / 20)]) {
      const s = motion.stateAt(time);
      for (const [key, value] of Object.entries(s)) if (typeof value === 'number') assert.ok(Number.isFinite(value), `${key}: ${JSON.stringify(p)}`);
      close(s.ballMomentum + s.cartMomentum, motion.momentum, 1e-7);
      close(s.totalEnergy, motion.initialEnergy, 1e-7);
      close(ballMass * s.ballAx + cartMass * s.cartA, 0, 1e-7);
      assert.ok(s.heat >= -1e-9 && s.normal >= -1e-9 && s.y >= -p.floorHeight - 1e-8);
      if (!s.detached) assert.ok(s.q >= -1e-9 && s.y >= -1e-9);
    }
  }
});

test('the simulation clock agrees with an independent RK4 integration of Newton equations on the moving arc', () => {
  const motion = createMotion(defaults), start = motion.events.find(e => e.id === 'bottom')!.time;
  const dt = 0.0001, steps = 6000;
  let theta = 0, omega = 5;
  function derivative(a: number, w: number) {
    const N = 2 * (10 * Math.cos(a) + 1.2 * w * w) / (1 + 0.5 * Math.sin(a) ** 2);
    return [w, (-10 * Math.sin(a) - N / 4 * Math.sin(a) * Math.cos(a)) / 1.2];
  }
  for (let i = 0; i < steps; i++) {
    const a = derivative(theta, omega), b = derivative(theta + a[0] * dt / 2, omega + a[1] * dt / 2);
    const c = derivative(theta + b[0] * dt / 2, omega + b[1] * dt / 2), d = derivative(theta + c[0] * dt, omega + c[1] * dt);
    theta += dt / 6 * (a[0] + 2 * b[0] + 2 * c[0] + d[0]); omega += dt / 6 * (a[1] + 2 * b[1] + 2 * c[1] + d[1]);
  }
  const s = motion.stateAt(start + dt * steps); close(s.theta, theta, 1e-6); close(s.omega, omega, 1e-6);
});

test('physical velocities integrate to ground displacements and forces give the actual accelerations', () => {
  const motion = createMotion({ ...defaults, friction: 0.225 });
  let ball = 0, cart = 0;
  for (let i = 1; i <= 20000; i++) {
    const dt = motion.duration / 20000, s = motion.stateAt((i - 0.5) * dt);
    ball += s.ballVx * dt; cart += s.cartV * dt;
  }
  const end = motion.stateAt(Infinity); close(ball, end.ballDisplacement, 2e-6); close(cart, end.cartX, 2e-6);
  for (const event of motion.events) {
    const t = event.time - 0.01; if (t < 0.01) continue;
    const a = motion.stateAt(t - 1e-4), b = motion.stateAt(t + 1e-4), s = motion.stateAt(t);
    close((b.ballVx - a.ballVx) / 0.0002, s.ballAx, 0.005);
    close((b.cartV - a.cartV) / 0.0002, s.cartA, 0.005);
  }
});

test('the free-fall condition rejects impossible mass ratios and all invalid inputs fail clearly', () => {
  assert.equal(freeFallFriction({ ...defaults, ballMass: 5, cartMass: 4 }), null);
  close(freeFallFriction({ ...defaults, ballMass: 4, cartMass: 4 })!, 0);
  for (const patch of [{ radius: 0 }, { cartMass: -1 }, { gravity: 0 }, { length: NaN }, { friction: -1 }, { initialSpeed: Infinity }, { floorHeight: 0 }]) assert.throws(() => createMotion({ ...defaults, ...patch }), RangeError);
  const motion = createMotion(defaults); assert.throws(() => motion.stateAt(NaN), RangeError);
  assert.deepEqual(motion.stateAt(-Infinity), motion.stateAt(0)); assert.deepEqual(motion.stateAt(Infinity), motion.stateAt(motion.duration));
});

test('left departure continues with analytic projectile motion and uniform cart motion until ground contact', () => {
  for (const friction of [0, 0.225]) {
    const motion = createMotion({ ...defaults, friction }), event = motion.events.find(e => e.id === 'left-edge')!;
    const start = motion.stateAt(event.time), dt = 0.2, s = motion.stateAt(event.time + dt);
    assert.equal(start.finished, false); assert.equal(s.detached, true); assert.equal(s.finished, false);
    close(s.ballX, start.ballX + start.ballVx * dt); close(s.y, -0.2); close(s.vy, -2);
    close(s.cartX, start.cartX + start.cartV * dt); close(s.cartV, start.cartV);
    close(s.normal, 0); close(s.friction, 0); close(s.cartA, 0); close(s.ballAx, 0); close(s.ballAy, -10);
    close(s.heat, start.heat); close(s.workOnCart, start.workOnCart); close(s.totalEnergy, 36);
    const end = motion.stateAt(Infinity); assert.equal(end.landed, true); close(end.y, -0.5);
    close(end.time - event.time, Math.sqrt(0.1)); close(end.vy, -Math.sqrt(10));
  }
});

test('top departure flies upward and returns smoothly to the arc before descending and leaving the left end', () => {
  const motion = createMotion({ ...defaults, initialSpeed: 10 }), exit = atEvent(motion, 'top-exit');
  const peak = atEvent(motion, 'flight-peak'), reentry = atEvent(motion, 'reentry');
  close(peak.time - exit.time, exit.vy / 10); close(peak.y, 1.2 + exit.vy ** 2 / 20); close(peak.vy, 0);
  close(reentry.time - exit.time, 2 * exit.vy / 10); close(reentry.y, 1.2); close(reentry.vy, -exit.vy);
  close(reentry.q, 3.2); close(reentry.cartV, exit.cartV); close(reentry.ballX - exit.ballX, exit.ballVx * (reentry.time - exit.time));
  const after = motion.stateAt(reentry.time + 1e-6); assert.equal(after.phase, 'down'); assert.equal(after.detached, false);
  close(after.ballVx, reentry.ballVx, 1e-3); close(after.vy, reentry.vy, 1e-3);
  const left = atEvent(motion, 'left-edge'); close(left.ballVx, -10 / 3); close(left.cartV, 20 / 3);
  assert.ok(motion.duration > left.time); assert.equal(motion.stateAt(Infinity).landed, true);
});

test('floor height changes flight duration and landing coordinates without changing any on-track result', () => {
  const low = createMotion(defaults), high = createMotion({ ...defaults, floorHeight: 2 });
  const a = atEvent(low, 'left-edge'), b = atEvent(high, 'left-edge');
  close(a.time, b.time); close(a.ballX, b.ballX); close(a.ballVx, b.ballVx);
  close(high.duration - b.time, 2 * (low.duration - a.time));
  close(high.stateAt(Infinity).y, -2);
});
