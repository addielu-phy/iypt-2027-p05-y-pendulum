import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const sampleParams = {
  frequencyMode: 'geometry', modelMode: 'linear', gravity: 9.81, mass: 0.25,
  lowerLength: 0.4, upperLength: 0.583095, supportSpacing: 0.6,
  ampX: 10, ampY: 8, phase: 90, gammaX: 0.01, gammaY: 0.02,
  manualP: 3, manualQ: 2, maxDenominator: 10, ratioTolerance: 0.0015,
};

test('CSV export contains the required columns and quoted parameters JSON', () => {
  const E = require('../data-export.js');
  const samples = [
    { t: 0, x: 0.1, y: 0.2, z: -0.8, vx: 0.3, vy: -0.4 },
    { t: 0.1, x: 0.12, y: 0.18, z: -0.81, vx: 0.2, vy: -0.3 },
  ];
  const csv = E.samplesToCsv(samples, sampleParams);
  const lines = csv.replace(/^\ufeff/, '').trim().split(/\r?\n/);
  assert.equal(lines.length, 3);
  assert.equal(lines[0], 'time_s,x_m,y_m,z_m,vx_m_s,vy_m_s,mode,parameters');
  assert.match(lines[1], /^0\.000000,0\.10000000,0\.20000000,-0\.80000000,0\.30000000,-0\.40000000,linear,"\{.*"$/);
  assert.match(lines[1], /""frequencyMode"":""geometry""/);
});

test('parameter summary is stable, public-safe and contains geometry plus model settings', () => {
  const E = require('../data-export.js');
  const summary = E.parameterRecord(sampleParams);
  assert.deepEqual(Object.keys(summary), [
    'frequencyMode','modelMode','gravity','mass','lowerLength','upperLength','supportSpacing',
    'ampX','ampY','phase','gammaX','gammaY','manualP','manualQ','maxDenominator','ratioTolerance',
  ]);
  assert.equal(JSON.stringify(summary).includes('C:\\Users'), false);
  assert.equal(JSON.stringify(summary).includes('token'), false);
});

test('URL state codec round-trips allowlisted values and drops unknown data', () => {
  const C = require('../state-codec.js');
  const encoded = C.encodeState({ ...sampleParams, unknown: '<script>', playbackSpeed: 2, trailLength: 20, seriesMode: 'velocity' });
  const decoded = C.decodeState(`#${encoded}`);
  assert.equal(decoded.frequencyMode, 'geometry');
  assert.equal(decoded.lowerLength, 0.4);
  assert.equal(decoded.playbackSpeed, 2);
  assert.equal(decoded.seriesMode, 'velocity');
  assert.equal('unknown' in decoded, false);
  assert.doesNotMatch(encoded, /script/i);
});

test('URL codec rejects non-finite numeric values and invalid enums', () => {
  const C = require('../state-codec.js');
  const decoded = C.decodeState('#lowerLength=NaN&mass=Infinity&frequencyMode=evil&seriesMode=hack&manualP=3');
  assert.equal('lowerLength' in decoded, false);
  assert.equal('mass' in decoded, false);
  assert.equal('frequencyMode' in decoded, false);
  assert.equal('seriesMode' in decoded, false);
  assert.equal(decoded.manualP, 3);
});
