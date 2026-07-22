import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../physics-model.js';

const TAU = 2 * Math.PI;
const geometry = P.deriveGeometry({ lowerLength: 0.4, upperLength: Math.sqrt(0.5 ** 2 + 0.3 ** 2), supportSpacing: 0.6 });

function nearly(actual, expected, tolerance = 1e-10, message = '') {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${expected}, got ${actual}`);
}

function energy(theta, velocity, omega) {
  return 0.5 * velocity ** 2 + omega ** 2 * (1 - Math.cos(theta));
}

function nonlinearPeriod(amplitude, omega, dt = 1 / 960) {
  let state = { theta: amplitude, velocity: 0 };
  let t = 0;
  let previousVelocity = 0;
  let firstMinimum = null;
  for (let i = 0; i < 500000; i += 1) {
    state = P.rk4Step(state, dt, omega, 0);
    t += dt;
    if (previousVelocity < 0 && state.velocity >= 0) {
      if (firstMinimum === null) firstMinimum = t;
      else return t - firstMinimum;
    }
    previousVelocity = state.velocity;
  }
  throw new Error('period not found');
}

test('geometry derives h, Lx and Ly from a symmetric Y', () => {
  nearly(geometry.halfSpacing, 0.3);
  nearly(geometry.junctionDepth, 0.5);
  nearly(geometry.shortLength, 0.4);
  nearly(geometry.longLength, 0.9);
  assert.throws(() => P.deriveGeometry({ lowerLength: 0.4, upperLength: 0.3, supportSpacing: 0.6 }), /exceed|大於|spacing/i);
});

test('geometry frequency mode follows sqrt((h+Ll)/Ll)', () => {
  const f = P.modeFrequencies(geometry, 9.81, { frequencyMode: 'geometry' });
  nearly(f.ratio, Math.sqrt(0.9 / 0.4), 1e-12);
  nearly(f.omegaX, Math.sqrt(9.81 / 0.4), 1e-12);
  nearly(f.omegaY, Math.sqrt(9.81 / 0.9), 1e-12);
});

test('manual teaching mode uses an explicit p:q ratio and identifies it as manual', () => {
  const f = P.modeFrequencies(geometry, 9.81, { frequencyMode: 'manual', manualP: 3, manualQ: 2 });
  nearly(f.ratio, 1.5, 1e-12);
  assert.equal(f.frequencyMode, 'manual');
  assert.equal(f.manual, true);
});

test('manual teaching frequencies are rejected by the nonlinear physical model', () => {
  assert.throws(
    () => P.modeFrequencies(geometry, 9.81, { frequencyMode: 'manual', modelMode: 'nonlinear', manualP: 1, manualQ: 1 }),
    /manual frequency ratio is only available in the linear teaching model/i,
  );
});

test('linear state implements the specified displacement-domain analytic solution', () => {
  const alphaX = 12 * Math.PI / 180;
  const alphaY = 8 * Math.PI / 180;
  const params = {
    geometry, gravity: 9.81, frequencyMode: 'geometry',
    amplitudeX: alphaX, amplitudeY: alphaY, phase: 0.37,
    betaX: 0.03, betaY: 0.05,
  };
  const f = P.modeFrequencies(geometry, 9.81, params);
  const t = 0.413;
  const s = P.linearState(params, t);
  const Ax = geometry.lowerLength * Math.sin(alphaX);
  const Ay = geometry.longLength * Math.sin(alphaY);
  const expectedX = Ax * Math.exp(-params.betaX * t) * Math.cos(f.omegaX * t);
  const expectedY = Ay * Math.exp(-params.betaY * t) * Math.cos(f.omegaY * t + params.phase);
  nearly(s.x, expectedX, 1e-12, 'x(t)');
  nearly(s.y, expectedY, 1e-12, 'y(t)');
  nearly(s.vx, Ax * Math.exp(-params.betaX * t) * (-params.betaX * Math.cos(f.omegaX * t) - f.omegaX * Math.sin(f.omegaX * t)), 1e-12, 'vx(t)');
  nearly(s.vy, Ay * Math.exp(-params.betaY * t) * (-params.betaY * Math.cos(f.omegaY * t + params.phase) - f.omegaY * Math.sin(f.omegaY * t + params.phase)), 1e-12, 'vy(t)');
});

test('undamped linear amplitude is frame-rate independent and constant', () => {
  const alpha = 10 * Math.PI / 180;
  const params = { geometry, gravity: 9.81, frequencyMode: 'geometry', amplitudeX: alpha, amplitudeY: alpha, phase: 0, betaX: 0, betaY: 0 };
  const expected = geometry.lowerLength * Math.sin(alpha);
  let max = 0;
  for (let i = 0; i <= 5000; i += 1) max = Math.max(max, Math.abs(P.linearState(params, i * 0.00137).x));
  assert.ok(Math.abs(max - expected) / expected < 1e-5);
});

test('1:1 manual presets generate a circle at 90 degrees and a line at 0 degrees', () => {
  const alphaX = 10 * Math.PI / 180;
  const alphaY = Math.asin((geometry.lowerLength / geometry.longLength) * Math.sin(alphaX));
  const base = { geometry, gravity: 9.81, frequencyMode: 'manual', manualP: 1, manualQ: 1, amplitudeX: alphaX, amplitudeY: alphaY, betaX: 0, betaY: 0 };
  const radius = geometry.lowerLength * Math.sin(alphaX);
  for (let i = 0; i < 360; i += 1) {
    const t = i / 360 * TAU / P.modeFrequencies(geometry, 9.81, base).omegaX;
    const circle = P.linearState({ ...base, phase: Math.PI / 2 }, t);
    nearly(circle.x ** 2 + circle.y ** 2, radius ** 2, 1e-10, 'circle radius');
    const line = P.linearState({ ...base, phase: 0 }, t);
    nearly(line.x, line.y, 1e-10, '1:1 line');
  }
});

test('2:1 and 3:2 close at the predicted phase time', () => {
  for (const [p, q] of [[2, 1], [3, 2]]) {
    const params = { geometry, gravity: 9.81, frequencyMode: 'manual', manualP: p, manualQ: q, amplitudeX: 0.1, amplitudeY: 0.08, phase: 0.63, betaX: 0, betaY: 0 };
    const f = P.modeFrequencies(geometry, 9.81, params);
    const c = P.closureMetrics(f, 10, 1e-12);
    assert.equal(c.closes, true);
    const start = P.linearState(params, 0);
    const end = P.linearState(params, c.closureTime);
    nearly(end.x, start.x, 1e-10);
    nearly(end.y, start.y, 1e-10);
    nearly(c.closureTime, TAU * p / f.omegaX, 1e-12);
    nearly(c.closureTime, TAU * q / f.omegaY, 1e-12);
  }
});

test('exact rope reconstruction keeps all three strings within 1e-6 m for 1000 samples', () => {
  const params = { geometry, gravity: 9.81, frequencyMode: 'geometry', amplitudeX: 15 * Math.PI / 180, amplitudeY: 15 * Math.PI / 180, phase: 1.2, betaX: 0, betaY: 0 };
  for (let i = 0; i < 1000; i += 1) {
    const s = P.linearState(params, i * 0.017);
    const errors = P.constraintErrors(geometry, s);
    assert.ok(errors.max < 1e-6, `sample ${i}: ${JSON.stringify(errors)}`);
    assert.ok(Number.isFinite(s.z));
  }
});

test('impossible combined displacement is clamped explicitly without NaN', () => {
  const s = P.reconstructGeometry(geometry, 0.39, 0.88);
  assert.equal(s.geometryClamped, true);
  assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.z));
  assert.ok(P.constraintErrors(geometry, s).max < 1e-6);
});

test('RK4 converges when dt is halved and conserves undamped energy', () => {
  const omega = Math.sqrt(9.81 / 0.4);
  const integrate = (dt) => {
    let state = { theta: 0.45, velocity: 0 };
    const e0 = energy(state.theta, state.velocity, omega);
    let maxDrift = 0;
    for (let t = 0; t < 20 - dt / 2; t += dt) {
      state = P.rk4Step(state, dt, omega, 0);
      maxDrift = Math.max(maxDrift, Math.abs(energy(state.theta, state.velocity, omega) - e0) / e0);
    }
    return { state, maxDrift };
  };
  const coarse = integrate(1 / 120);
  const fine = integrate(1 / 240);
  const finer = integrate(1 / 480);
  const errCoarse = Math.hypot(coarse.state.theta - finer.state.theta, coarse.state.velocity - finer.state.velocity);
  const errFine = Math.hypot(fine.state.theta - finer.state.theta, fine.state.velocity - finer.state.velocity);
  assert.ok(errFine < errCoarse / 8, `${errFine} vs ${errCoarse}`);
  assert.ok(fine.maxDrift < 1e-7, `energy drift ${fine.maxDrift}`);
});

test('nonlinear pendulum period increases with amplitude', () => {
  const omega = Math.sqrt(9.81 / 0.4);
  const small = nonlinearPeriod(2 * Math.PI / 180, omega);
  const large = nonlinearPeriod(25 * Math.PI / 180, omega);
  assert.ok(large > small * 1.01, `${small} vs ${large}`);
});
