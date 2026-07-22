import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const read = (name) => fs.readFileSync(path.join(ROOT, name), 'utf8');

test('page identifies IYPT 2027 P05 and never claims 2026', () => {
  const html = read('index.html');
  assert.match(html, /IYPT 2027/);
  assert.match(html, /Problem 5|第5題/);
  assert.doesNotMatch(html, /IYPT 2026/);
});

test('page loads pinned Three.js and a true OrbitControls scene', () => {
  const html = read('index.html');
  const scene = read('three-scene.js');
  assert.match(html, /three@0\.180\.0/);
  assert.match(html, /id="threeMount"/);
  assert.match(html, /type="module" src="app\.js"/);
  assert.match(scene, /WebGLRenderer/);
  assert.match(scene, /PerspectiveCamera/);
  assert.match(scene, /OrbitControls/);
  assert.match(scene, /resetView/);
});

test('geometry and manual frequency modes are visibly separate', () => {
  const html = read('index.html');
  const app = read('app.js');
  for (const id of ['frequencyMode', 'manualRatioPanel', 'manualP', 'manualQ', 'manualModeBadge', 'maxDenominator', 'ratioTolerance']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /教學探索模式（手動頻率比，不一定對應所選Y形幾何）/);
  assert.match(html, /目前頻率比由使用者指定，並非由Y形擺幾何自動推導/);
  assert.match(app, /frequencyMode/);
  assert.match(app, /manualP/);
});

test('required controls, geometry metrics, coordinates and display toggles exist', () => {
  const html = read('index.html');
  for (const id of [
    'playPause','stepOnce','resetSim','clearTrail','playbackSpeed','trailLength','resetView',
    'toggleTrail','toggleHelpers','toggleTheory','downloadCsv','exportPng','copySummary',
    'lowerLength','upperLength','supportSpacing','mass','gravity','ampX','ampY','phase','gammaX','gammaY',
    'seriesMode','modelMode','threeMount','traceCanvas','seriesCanvas','statusRegion',
    'aVal','spacingVal','upperLengthVal','lowerLengthVal','depthVal','effectiveXVal','effectiveYVal',
    'omegaXVal','omegaYVal','frequencyXVal','frequencyYVal','ratioVal','closureVal','currentXVal','currentYVal','currentZVal',
  ]) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(html, /value="0\.1"[^>]*>0\.1×|0\.1×/);
  assert.match(html, /速度|相位圖/);
});

test('small-angle bounds, warnings and nonlinear model disclaimer are explicit', () => {
  const html = read('index.html');
  assert.match(html, /id="ampX"[^>]*max="15"/);
  assert.match(html, /id="ampY"[^>]*max="15"/);
  assert.match(html, /超過10°|10°.*誤差/);
  assert.match(html, /解耦非線性近似/);
  assert.match(html, /不是完整含質量結點、繩張力耦合與三維約束的精確模型/);
});

test('model assumptions and limitations cover every required boundary', () => {
  const html = read('index.html');
  for (const phrase of [
    '上方兩繩等長','固定點等高','結點質量可忽略','繩不可伸長','始終張緊',
    '忽略完整三維耦合','線性阻尼','手動頻率比模式','不一定對應所選幾何',
    '解耦非線性','不是完整','結點摩擦','繩質量','空氣阻力','固定點不對稱','大振幅',
  ]) assert.ok(html.includes(phrase), phrase);
});

test('mobile, no-overflow, focus and reduced-motion contracts exist', () => {
  const css = read('style.css');
  assert.match(css, /overflow-x:\s*hidden/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /touch-action/);
});

test('nonlinear presets and shared URLs expand angle bounds before setting amplitudes', () => {
  const app = read('app.js');
  assert.match(app, /if \(preset\.modelMode\)[\s\S]{0,120}setAmplitudeBounds\(\);[\s\S]{0,180}Object\.entries\(preset\)/);
  assert.match(app, /if \(decoded\.modelMode\)[\s\S]{0,160}setAmplitudeBounds\(\);[\s\S]{0,180}Object\.entries\(decoded\)/);
});

test('manual frequency mode and nonlinear model are mutually exclusive', () => {
  const app = read('app.js');
  assert.match(app, /function normalizeModeCombination/);
  assert.match(app, /frequencyMode[\s\S]{0,500}nonlinear|nonlinear[\s\S]{0,500}frequencyMode/);
  assert.match(app, /manualOption\.disabled/);
  assert.match(app, /nonlinearOption\.disabled/);
});

test('mass is documented as a record parameter and does not fake a tension display', () => {
  const html = read('index.html');
  const physics = read('physics.md');
  const scene = read('three-scene.js');
  assert.match(html, /實驗紀錄參數/);
  assert.match(html, /不計算動態張力/);
  assert.doesNotMatch(html, /m只影響平衡張力顯示/);
  assert.doesNotMatch(physics, /只進入靜平衡張力顯示/);
  assert.doesNotMatch(scene, /options\.mass/);
});

test('Three.js scene construction failure degrades without aborting the 2D simulator', () => {
  const app = read('app.js');
  assert.match(app, /if \(createPendulumScene\)\s*\{\s*try\s*\{\s*three = createPendulumScene/);
  assert.match(app, /catch\s*\(error\)[\s\S]{0,300}其餘物理圖仍可使用/);
});

test('README, physics notes and browser test page are delivered', () => {
  for (const name of ['README.md', 'physics.md', 'tests.html']) assert.ok(fs.existsSync(path.join(ROOT, name)), name);
  const readme = read('README.md');
  assert.match(readme, /GitHub Pages/);
  assert.match(readme, /Three\.js.*0\.180\.0/s);
  assert.match(readme, /python -m http\.server|npx serve/);
});
