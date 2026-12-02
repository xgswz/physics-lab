import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SPRING_DROP_PARAMETERS, GRAVITY, SPRING_DROP_PARAMETER_LIMITS, stateAt, summarize } from '../src/models/spring-drop.ts';

const close = (actual: number, expected: number, tolerance = 1e-10) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
};

// For m = 2 kg, k = 98 N/m, h = 0.3 m: omega = 7 rad/s,
// x_eq = 0.2 m, amplitude = 0.4 m, and the contact phase is pi/3.
// These give exact reference values independently of the module's formulas.
const reference = { mass: 2, height: 0.3, stiffness: 98 };
const contactTime = Math.sqrt(3) / 7;

test('exact reference event times and compression agree with mechanics', () => {
  const result = summarize(reference);
  close(result.contactTime, contactTime);
  close(result.equilibriumTime, contactTime + Math.PI / 42);
  close(result.endTime, contactTime + 2 * Math.PI / 21);
  close(result.equilibriumCompression, 0.2);
  close(result.maxCompression, 0.6);
  close(result.maxSpeed, 2.8);
});

test('free fall starts at rest and has gravity alone until contact', () => {
  const start = stateAt(reference, 0);
  assert.equal(start.phase, 'falling');
  close(start.displacement, -0.3);
  close(start.velocity, 0);
  const halfway = stateAt(reference, contactTime / 2);
  close(halfway.displacement, -0.225);
  close(halfway.velocity, 0.7 * Math.sqrt(3));
  close(halfway.acceleration, 9.8);
  close(halfway.gravityForce, 19.6);
  assert.equal(halfway.springForce, 0);
  close(halfway.netForce, 19.6);
  assert.equal(halfway.compression, 0);
});

test('contact, equilibrium, and maximum have distinct forces and velocity', () => {
  const contact = stateAt(reference, contactTime);
  assert.equal(contact.phase, 'contact');
  assert.equal(contact.displacement, 0);
  assert.equal(contact.springForce, 0);
  close(contact.velocity, 1.4 * Math.sqrt(3));
  close(contact.acceleration, 9.8);

  const equilibrium = stateAt(reference, contactTime + Math.PI / 42);
  assert.equal(equilibrium.phase, 'equilibrium');
  close(equilibrium.compression, 0.2);
  close(equilibrium.velocity, 2.8);
  close(equilibrium.springForce, -19.6);
  assert.equal(equilibrium.netForce, 0);
  assert.equal(equilibrium.acceleration, 0);

  const maximum = stateAt(reference, contactTime + 2 * Math.PI / 21);
  assert.equal(maximum.phase, 'maximum');
  close(maximum.compression, 0.6);
  assert.equal(maximum.velocity, 0);
  close(maximum.gravityForce, 19.6);
  close(maximum.springForce, -58.8);
  close(maximum.netForce, -39.2);
  close(maximum.acceleration, -19.6);
});

test('mass continues downward while the net force and acceleration turn upward', () => {
  const accelerating = stateAt(reference, contactTime + Math.PI / 84);
  assert.equal(accelerating.phase, 'accelerating');
  assert.ok(accelerating.velocity > 0 && accelerating.acceleration > 0 && accelerating.netForce > 0);

  // At total phase 2pi/3, x = 0.4 m, v = 1.4sqrt(3) m/s, a = -9.8 m/s^2.
  const decelerating = stateAt(reference, contactTime + Math.PI / 21);
  assert.equal(decelerating.phase, 'decelerating');
  close(decelerating.displacement, 0.4);
  close(decelerating.velocity, 1.4 * Math.sqrt(3));
  close(decelerating.acceleration, -9.8);
  close(decelerating.netForce, -19.6);
});

test('zero release height starts in contact and compresses by twice mg/k', () => {
  const parameters = { mass: 2, height: 0, stiffness: 98 };
  const result = summarize(parameters);
  assert.equal(result.contactTime, 0);
  close(result.equilibriumTime, Math.PI / 14);
  close(result.endTime, Math.PI / 7);
  close(result.maxCompression, 0.4);
  close(result.maxSpeed, 1.4);
  const start = stateAt(parameters, 0);
  assert.equal(start.phase, 'contact');
  assert.equal(start.compression, 0);
  assert.equal(start.velocity, 0);
  close(start.acceleration, 9.8);
  const end = stateAt(parameters, result.endTime);
  assert.equal(end.velocity, 0);
  close(end.acceleration, -9.8);
});

test('mechanical energy is conserved and the signed forces obey F = ma', () => {
  for (const parameters of [reference, DEFAULT_SPRING_DROP_PARAMETERS, { mass: 10, height: 1, stiffness: 10 }]) {
    const result = summarize(parameters);
    const initialEnergy = parameters.mass * 9.8 * parameters.height;
    for (let sample = 0; sample <= 200; sample += 1) {
      const state = stateAt(parameters, result.endTime * sample / 200);
      const energy = 0.5 * parameters.mass * state.velocity ** 2 + 0.5 * parameters.stiffness * state.compression ** 2 - parameters.mass * 9.8 * state.displacement;
      close(energy, initialEnergy);
      close(state.netForce, parameters.mass * state.acceleration);
      close(state.gravityForce + state.springForce, state.netForce);
      assert.ok(state.velocity >= -1e-12);
      assert.equal(state.compression, Math.max(0, state.displacement));
    }
  }
});

test('mass, release height, and stiffness change the predicted motion physically', () => {
  const base = summarize(DEFAULT_SPRING_DROP_PARAMETERS);
  const heavier = summarize({ ...DEFAULT_SPRING_DROP_PARAMETERS, mass: 2 });
  const higher = summarize({ ...DEFAULT_SPRING_DROP_PARAMETERS, height: 1 });
  const stiffer = summarize({ ...DEFAULT_SPRING_DROP_PARAMETERS, stiffness: 200 });
  close(heavier.contactTime, base.contactTime);
  close(stiffer.contactTime, base.contactTime);
  assert.ok(heavier.maxCompression > base.maxCompression && heavier.maxSpeed > base.maxSpeed);
  close(higher.contactTime, Math.sqrt(2) * base.contactTime);
  close(higher.equilibriumCompression, base.equilibriumCompression);
  assert.ok(higher.maxCompression > base.maxCompression && higher.maxSpeed > base.maxSpeed);
  close(stiffer.equilibriumCompression, base.equilibriumCompression / 2);
  assert.ok(stiffer.maxCompression < base.maxCompression && stiffer.maxSpeed < base.maxSpeed);
});

test('contact is continuous and out-of-range times clamp to release or first maximum', () => {
  const before = stateAt(reference, contactTime - 1e-8);
  const after = stateAt(reference, contactTime + 1e-8);
  close(before.displacement, after.displacement, 1e-7);
  close(before.velocity, after.velocity, 2e-7);
  close(before.acceleration, after.acceleration, 2e-6);
  assert.deepEqual(stateAt(reference, -10), stateAt(reference, 0));
  assert.deepEqual(stateAt(reference, Infinity), stateAt(reference, summarize(reference).endTime));
  assert.deepEqual(stateAt(reference, 100), stateAt(reference, summarize(reference).endTime));
});

test('expanded control-range corners remain finite and conserve energy', () => {
  const limits = SPRING_DROP_PARAMETER_LIMITS;
  for (const mass of [limits.mass.min, limits.mass.max]) {
    for (const height of [limits.height.min, limits.height.max]) {
      for (const stiffness of [limits.stiffness.min, limits.stiffness.max]) {
        const parameters = { mass, height, stiffness };
        const result = summarize(parameters);
        assert.ok(Object.values(result).every(Number.isFinite));
        assert.ok(result.contactTime < result.equilibriumTime && result.equilibriumTime < result.endTime);
        for (let sample = 0; sample <= 100; sample += 1) {
          const state = stateAt(parameters, result.endTime * sample / 100);
          for (const value of Object.values(state)) if (typeof value === 'number') assert.ok(Number.isFinite(value));
          assert.ok(state.compression >= 0 && state.compression <= result.maxCompression + 1e-12);
          const energy = 0.5 * mass * state.velocity ** 2 + 0.5 * stiffness * state.compression ** 2 - mass * 9.8 * state.displacement;
          close(energy, mass * 9.8 * height, 1e-8);
        }
      }
    }
  }
  // Independent energy root: 5*x^2 = 98*(1+x), for m=10,h=1,k=10.
  const worst = summarize({ mass: 10, height: 1, stiffness: 10 });
  close(worst.maxCompression, 9.8 + Math.sqrt(115.64));
  const maximum = stateAt({ mass: 10, height: 1, stiffness: 10 }, worst.endTime);
  close(maximum.velocity, 0);
  close(maximum.acceleration, -Math.sqrt(115.64));
  assert.equal(GRAVITY, 9.8);
});
