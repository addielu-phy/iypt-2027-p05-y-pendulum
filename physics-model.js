/* IYPT 2027 P05 — Bowditch / Y-shaped pendulum physics core.
 * Pure functions only: no DOM, canvas, or Three.js dependencies.
 *
 * Model levels:
 * 1) linear displacement-domain solution specified by the project brief;
 * 2) two independent nonlinear pendula integrated with fixed-step RK4.
 * Neither model is a complete constrained 3-D mass-junction solution.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.BowditchPhysics = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const FIXED_DT = 1 / 240;
  const EPS = 1e-12;
  const GEOMETRY_MARGIN = 1e-10;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function finiteNumber(value, label) {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new TypeError(`${label} must be finite.`);
    return number;
  }

  function deriveGeometry({ lowerLength, upperLength, supportSpacing }) {
    const lower = finiteNumber(lowerLength, "lowerLength");
    const upper = finiteNumber(upperLength, "upperLength");
    const spacing = finiteNumber(supportSpacing, "supportSpacing");
    if (!(lower > 0) || !(upper > 0) || !(spacing >= 0)) {
      throw new RangeError("Lengths must be positive and support spacing non-negative.");
    }
    const halfSpacing = spacing / 2;
    if (halfSpacing >= upper) {
      throw new RangeError("Each upper branch must exceed half the support spacing (Lu > a).");
    }
    const junctionDepth = Math.sqrt(upper ** 2 - halfSpacing ** 2);
    const shortLength = lower;
    const longLength = lower + junctionDepth;
    return {
      lowerLength: lower,
      upperLength: upper,
      supportSpacing: spacing,
      halfSpacing,
      junctionDepth,
      shortLength,
      longLength,
      branchAngle: Math.atan2(halfSpacing, junctionDepth),
    };
  }

  function normalizeFrequencyOptions(options) {
    if (typeof options === "number") {
      return { frequencyMode: "geometry", detunePercent: options };
    }
    return {
      frequencyMode: options?.frequencyMode === "manual" ? "manual" : "geometry",
      manualP: Number(options?.manualP ?? 1),
      manualQ: Number(options?.manualQ ?? 1),
      detunePercent: Number(options?.detunePercent ?? 0),
    };
  }

  function modeFrequencies(geometry, gravity = 9.81, options = {}) {
    const g = finiteNumber(gravity, "gravity");
    if (!(g > 0)) throw new RangeError("Gravity must be positive.");
    const config = normalizeFrequencyOptions(options);
    if (config.frequencyMode === "manual" && options?.modelMode === "nonlinear") {
      throw new RangeError("Manual frequency ratio is only available in the linear teaching model.");
    }
    const omegaXIdeal = Math.sqrt(g / geometry.shortLength);
    const omegaYIdeal = Math.sqrt(g / geometry.longLength);
    let omegaX;
    let omegaY;
    let manual = false;
    if (config.frequencyMode === "manual") {
      if (!(config.manualP > 0) || !(config.manualQ > 0)) {
        throw new RangeError("Manual frequency ratio p:q must be positive.");
      }
      manual = true;
      omegaY = omegaYIdeal;
      omegaX = omegaY * config.manualP / config.manualQ;
    } else {
      const detune = 1 + config.detunePercent / 100;
      if (!(detune > 0)) throw new RangeError("Frequency detune must keep omega positive.");
      omegaX = omegaXIdeal * detune;
      omegaY = omegaYIdeal;
    }
    return {
      omegaX,
      omegaY,
      frequencyX: omegaX / (2 * Math.PI),
      frequencyY: omegaY / (2 * Math.PI),
      periodX: 2 * Math.PI / omegaX,
      periodY: 2 * Math.PI / omegaY,
      ratio: omegaX / omegaY,
      idealRatio: omegaXIdeal / omegaYIdeal,
      geometryRatio: omegaXIdeal / omegaYIdeal,
      frequencyMode: config.frequencyMode,
      manual,
      manualP: manual ? config.manualP : null,
      manualQ: manual ? config.manualQ : null,
    };
  }

  function nearestRational(value, maxDenominator = 10) {
    const x = Math.abs(finiteNumber(value, "ratio"));
    const limit = Math.max(1, Math.floor(finiteNumber(maxDenominator, "maxDenominator")));
    let best = { p: Math.max(1, Math.round(x)), q: 1, value: Math.max(1, Math.round(x)), error: Infinity };
    for (let q = 1; q <= limit; q += 1) {
      const p = Math.max(1, Math.round(x * q));
      const candidate = p / q;
      const error = Math.abs(candidate - x);
      if (error < best.error - EPS || (Math.abs(error - best.error) <= EPS && q < best.q)) {
        best = { p, q, value: candidate, error };
      }
    }
    best.relativeError = x > EPS ? best.error / x : 0;
    return best;
  }

  function reconstructGeometry(geometry, xInput, yInput) {
    let x = finiteNumber(xInput, "x");
    let y = finiteNumber(yInput, "y");
    const l = geometry.lowerLength;
    const h = geometry.junctionDepth;
    const long = geometry.longLength;
    let geometryClamped = false;
    let clampScale = 1;

    // The lower rope horizontal components are x and l/(h+l)*y.
    const lowerDyFactor = l / long;
    let lowerDy = lowerDyFactor * y;
    let horizontal = Math.hypot(x, lowerDy);
    const lowerLimit = l * (1 - GEOMETRY_MARGIN);
    if (horizontal > lowerLimit) {
      const scale = lowerLimit / horizontal;
      x *= scale;
      y *= scale;
      lowerDy *= scale;
      horizontal = lowerLimit;
      clampScale *= scale;
      geometryClamped = true;
    }

    let junctionY = h / long * y;
    const junctionLimit = h * (1 - GEOMETRY_MARGIN);
    if (Math.abs(junctionY) > junctionLimit) {
      const scale = junctionLimit / Math.abs(junctionY);
      x *= scale;
      y *= scale;
      lowerDy *= scale;
      junctionY *= scale;
      clampScale *= scale;
      geometryClamped = true;
    }

    const junctionZ = -Math.sqrt(Math.max(0, h ** 2 - junctionY ** 2));
    const lowerDz = -Math.sqrt(Math.max(0, l ** 2 - x ** 2 - lowerDy ** 2));
    return {
      x,
      y,
      z: junctionZ + lowerDz,
      junction: { x: 0, y: junctionY, z: junctionZ },
      lowerDy,
      geometryClamped,
      clampScale,
    };
  }

  function projectCoordinates(geometry, thetaX, thetaY) {
    const x = geometry.lowerLength * Math.sin(thetaX);
    const y = geometry.longLength * Math.sin(thetaY);
    return reconstructGeometry(geometry, x, y);
  }

  function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  }

  function constraintErrors(geometry, state) {
    const left = { x: -geometry.halfSpacing, y: 0, z: 0 };
    const right = { x: geometry.halfSpacing, y: 0, z: 0 };
    const junction = state.junction;
    const bob = { x: state.x, y: state.y, z: state.z };
    const upperLeft = Math.abs(distance(left, junction) - geometry.upperLength);
    const upperRight = Math.abs(distance(right, junction) - geometry.upperLength);
    const lower = Math.abs(distance(junction, bob) - geometry.lowerLength);
    return { upperLeft, upperRight, lower, max: Math.max(upperLeft, upperRight, lower) };
  }

  function linearState(params, time) {
    const {
      geometry,
      gravity = 9.81,
      amplitudeX = 0.12,
      amplitudeY = 0.12,
      phase = Math.PI / 2,
      betaX = 0,
      betaY = 0,
    } = params;
    const t = Math.max(0, finiteNumber(time, "time"));
    const frequencies = modeFrequencies(geometry, gravity, params);
    const ex = Math.exp(-betaX * t);
    const ey = Math.exp(-betaY * t);
    const px = frequencies.omegaX * t;
    const py = frequencies.omegaY * t + phase;
    const amplitudeXM = geometry.lowerLength * Math.sin(amplitudeX);
    const amplitudeYM = geometry.longLength * Math.sin(amplitudeY);
    const x = amplitudeXM * ex * Math.cos(px);
    const y = amplitudeYM * ey * Math.cos(py);
    const vx = amplitudeXM * ex * (-betaX * Math.cos(px) - frequencies.omegaX * Math.sin(px));
    const vy = amplitudeYM * ey * (-betaY * Math.cos(py) - frequencies.omegaY * Math.sin(py));
    const reconstructed = reconstructGeometry(geometry, x, y);
    const thetaX = Math.asin(clamp(reconstructed.x / geometry.lowerLength, -1, 1));
    const thetaY = Math.asin(clamp(reconstructed.y / geometry.longLength, -1, 1));
    const thetaDotX = vx / Math.max(EPS, geometry.lowerLength * Math.cos(thetaX));
    const thetaDotY = vy / Math.max(EPS, geometry.longLength * Math.cos(thetaY));
    return {
      t,
      thetaX,
      thetaY,
      thetaDotX,
      thetaDotY,
      vx,
      vy,
      envelopeX: amplitudeXM * ex,
      envelopeY: amplitudeYM * ey,
      frequencies,
      ...reconstructed,
    };
  }

  function createNonlinearState(params) {
    const frequencies = modeFrequencies(params.geometry, params.gravity, params);
    const phaseY = Number(params.phase || 0);
    return {
      t: 0,
      thetaX: params.amplitudeX,
      thetaDotX: 0,
      thetaY: params.amplitudeY * Math.cos(phaseY),
      thetaDotY: -params.amplitudeY * frequencies.omegaY * Math.sin(phaseY),
    };
  }

  function derivative(state, omega0, beta) {
    return {
      theta: state.velocity,
      velocity: -2 * beta * state.velocity - omega0 ** 2 * Math.sin(state.theta),
    };
  }

  function rk4Step(state, dt, omega0, beta = 0) {
    const step = finiteNumber(dt, "dt");
    if (!(step > 0)) throw new RangeError("dt must be positive.");
    const k1 = derivative(state, omega0, beta);
    const s2 = { theta: state.theta + step * k1.theta / 2, velocity: state.velocity + step * k1.velocity / 2 };
    const k2 = derivative(s2, omega0, beta);
    const s3 = { theta: state.theta + step * k2.theta / 2, velocity: state.velocity + step * k2.velocity / 2 };
    const k3 = derivative(s3, omega0, beta);
    const s4 = { theta: state.theta + step * k3.theta, velocity: state.velocity + step * k3.velocity };
    const k4 = derivative(s4, omega0, beta);
    return {
      theta: state.theta + step * (k1.theta + 2 * k2.theta + 2 * k3.theta + k4.theta) / 6,
      velocity: state.velocity + step * (k1.velocity + 2 * k2.velocity + 2 * k3.velocity + k4.velocity) / 6,
    };
  }

  function advanceNonlinear(state, params, dt = FIXED_DT) {
    const frequencies = modeFrequencies(params.geometry, params.gravity, params);
    const x = rk4Step({ theta: state.thetaX, velocity: state.thetaDotX }, dt, frequencies.omegaX, params.betaX || 0);
    const y = rk4Step({ theta: state.thetaY, velocity: state.thetaDotY }, dt, frequencies.omegaY, params.betaY || 0);
    return { t: state.t + dt, thetaX: x.theta, thetaDotX: x.velocity, thetaY: y.theta, thetaDotY: y.velocity };
  }

  function nonlinearView(state, params) {
    const geometry = params.geometry;
    const frequencies = modeFrequencies(geometry, params.gravity, params);
    const x = geometry.lowerLength * Math.sin(state.thetaX);
    const y = geometry.longLength * Math.sin(state.thetaY);
    const vx = geometry.lowerLength * Math.cos(state.thetaX) * state.thetaDotX;
    const vy = geometry.longLength * Math.cos(state.thetaY) * state.thetaDotY;
    return {
      ...state,
      vx,
      vy,
      envelopeX: null,
      envelopeY: null,
      frequencies,
      ...reconstructGeometry(geometry, x, y),
    };
  }

  function closureMetrics(frequencies, maxDenominator = 10, tolerance = 0.0015) {
    const rational = nearestRational(frequencies.ratio, maxDenominator);
    const closes = rational.relativeError <= tolerance;
    const closureTime = closes ? 2 * Math.PI * rational.p / frequencies.omegaX : null;
    return {
      ...rational,
      closes,
      closureTime,
      phaseSlipPerCandidateCycle: 2 * Math.PI * rational.q * (frequencies.ratio - rational.value),
    };
  }

  function oscillatorEnergy(theta, velocity, omega0) {
    return 0.5 * velocity ** 2 + omega0 ** 2 * (1 - Math.cos(theta));
  }

  return {
    FIXED_DT,
    EPS,
    clamp,
    deriveGeometry,
    modeFrequencies,
    nearestRational,
    reconstructGeometry,
    projectCoordinates,
    constraintErrors,
    linearState,
    createNonlinearState,
    rk4Step,
    advanceNonlinear,
    nonlinearView,
    closureMetrics,
    oscillatorEnergy,
  };
});
