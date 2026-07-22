import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const X_COLOR = 0x25d9f8;
const Y_COLOR = 0xf15bb5;
const Z_COLOR = 0x74d99f;

function line(color, opacity = 1) {
  const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const material = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
  return new THREE.Line(geometry, material);
}

function setLine(target, a, b) {
  target.geometry.setFromPoints([
    new THREE.Vector3(a.x, a.y, a.z),
    new THREE.Vector3(b.x, b.y, b.z),
  ]);
}

function sphere(radius, color, options = {}) {
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness: options.metalness ?? 0.15,
    roughness: options.roughness ?? 0.35,
    transparent: options.opacity !== undefined && options.opacity < 1,
    opacity: options.opacity ?? 1,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 20), material);
}

export function createPendulumScene(mount) {
  if (!mount) throw new Error("Three.js mount element is required.");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070c14);
  scene.fog = new THREE.FogExp2(0x070c14, 0.19);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 30);
  camera.up.set(0, 0, 1);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute("aria-label", "Three.js Y形擺三維場景");
  renderer.domElement.setAttribute("role", "img");
  mount.replaceChildren(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.minDistance = 0.55;
  controls.maxDistance = 6;
  controls.target.set(0, 0, -0.45);

  scene.add(new THREE.HemisphereLight(0xb9eaff, 0x16202f, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2.5, -2.2, 3.5);
  key.castShadow = true;
  scene.add(key);
  const magentaFill = new THREE.PointLight(Y_COLOR, 10, 5);
  magentaFill.position.set(-1.4, 1.4, 0.4);
  scene.add(magentaFill);
  const cyanFill = new THREE.PointLight(X_COLOR, 8, 5);
  cyanFill.position.set(1.5, -1.2, -0.2);
  scene.add(cyanFill);

  const apparatus = new THREE.Group();
  scene.add(apparatus);

  const barMaterial = new THREE.MeshStandardMaterial({ color: 0x8b96a5, metalness: 0.75, roughness: 0.25 });
  const supportBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 24), barMaterial);
  supportBar.rotation.z = Math.PI / 2;
  supportBar.castShadow = true;
  apparatus.add(supportBar);

  const anchorLeft = sphere(0.032, 0xffbf69, { metalness: 0.65, roughness: 0.25, emissive: 0x5a3300, emissiveIntensity: 0.35 });
  const anchorRight = anchorLeft.clone();
  anchorRight.material = anchorLeft.material.clone();
  const junction = sphere(0.026, 0xf2f6f8, { metalness: 0.55, roughness: 0.2 });
  const bob = sphere(0.075, X_COLOR, { metalness: 0.45, roughness: 0.18, emissive: 0x064a59, emissiveIntensity: 0.45 });
  bob.castShadow = true;
  apparatus.add(anchorLeft, anchorRight, junction, bob);

  const upperLeft = line(0xdde8ec);
  const upperRight = line(0xdde8ec);
  const lower = line(0xffffff);
  apparatus.add(upperLeft, upperRight, lower);

  const equilibrium = new THREE.Group();
  const eqLeft = line(0x88a0aa, 0.24);
  const eqRight = line(0x88a0aa, 0.24);
  const eqLower = line(0x88a0aa, 0.24);
  const eqJunction = sphere(0.021, 0x8ca0aa, { opacity: 0.22, metalness: 0, roughness: 1 });
  const eqBob = sphere(0.065, 0x8ca0aa, { opacity: 0.16, metalness: 0, roughness: 1 });
  equilibrium.add(eqLeft, eqRight, eqLower, eqJunction, eqBob);
  apparatus.add(equilibrium);

  const helpers = new THREE.Group();
  const grid = new THREE.GridHelper(4, 32, 0x304358, 0x182333);
  grid.rotation.x = Math.PI / 2;
  grid.material.transparent = true;
  grid.material.opacity = 0.45;
  helpers.add(grid);
  const xAxis = new THREE.ArrowHelper(new THREE.Vector3(1,0,0), new THREE.Vector3(-.65,-.65,0), .45, X_COLOR, .08, .045);
  const yAxis = new THREE.ArrowHelper(new THREE.Vector3(0,1,0), new THREE.Vector3(-.65,-.65,0), .45, Y_COLOR, .08, .045);
  const zAxis = new THREE.ArrowHelper(new THREE.Vector3(0,0,1), new THREE.Vector3(-.65,-.65,0), .45, Z_COLOR, .08, .045);
  helpers.add(xAxis, yAxis, zAxis);
  scene.add(helpers);

  const trailMaterial = new THREE.LineBasicMaterial({ color: X_COLOR, transparent: true, opacity: 0.7, vertexColors: true });
  const trailLine = new THREE.Line(new THREE.BufferGeometry(), trailMaterial);
  scene.add(trailLine);

  const ghosts = Array.from({ length: 10 }, (_, index) => {
    const ghost = sphere(0.045, index % 2 ? X_COLOR : Y_COLOR, { opacity: 0.035 + index * 0.014, metalness: 0, roughness: 1 });
    scene.add(ghost);
    return ghost;
  });

  let lastGeometry = null;
  let trailVisible = true;
  let ghostsVisible = true;

  function resetView() {
    const total = lastGeometry ? lastGeometry.longLength : 1;
    camera.position.set(total * 2.2, -total * 2.6, total * 1.45);
    controls.target.set(0, 0, -(lastGeometry ? lastGeometry.longLength * 0.52 : 0.5));
    controls.update();
  }

  function resize() {
    const rect = mount.getBoundingClientRect();
    const width = Math.max(280, Math.floor(rect.width));
    const height = Math.max(260, Math.floor(rect.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function update(state, geometry, samples = [], options = {}) {
    if (!state || !geometry) return;
    const firstGeometry = !lastGeometry;
    const geometryChanged = !lastGeometry
      || Math.abs(lastGeometry.supportSpacing - geometry.supportSpacing) > 1e-10
      || Math.abs(lastGeometry.longLength - geometry.longLength) > 1e-10;
    lastGeometry = geometry;

    const left = { x: -geometry.halfSpacing, y: 0, z: 0 };
    const right = { x: geometry.halfSpacing, y: 0, z: 0 };
    anchorLeft.position.set(left.x, left.y, left.z);
    anchorRight.position.set(right.x, right.y, right.z);
    junction.position.set(state.junction.x, state.junction.y, state.junction.z);
    bob.position.set(state.x, state.y, state.z);
    setLine(upperLeft, left, state.junction);
    setLine(upperRight, right, state.junction);
    setLine(lower, state.junction, state);

    supportBar.scale.y = geometry.supportSpacing + 0.18;
    supportBar.position.set(0, 0, 0.035);

    const eqJ = { x: 0, y: 0, z: -geometry.junctionDepth };
    const eqC = { x: 0, y: 0, z: -geometry.longLength };
    setLine(eqLeft, left, eqJ);
    setLine(eqRight, right, eqJ);
    setLine(eqLower, eqJ, eqC);
    eqJunction.position.set(eqJ.x, eqJ.y, eqJ.z);
    eqBob.position.set(eqC.x, eqC.y, eqC.z);

    grid.position.z = -geometry.longLength;
    helpers.visible = options.helpers !== false;
    equilibrium.visible = options.helpers !== false;
    trailVisible = options.trail !== false;
    ghostsVisible = options.ghosts !== false;
    trailLine.visible = trailVisible;

    const kept = trailVisible ? samples.slice(-1400) : [];
    const positions = [];
    const colors = [];
    kept.forEach((sample, index) => {
      positions.push(sample.x, sample.y, sample.z);
      const fraction = kept.length > 1 ? index / (kept.length - 1) : 1;
      const c = new THREE.Color().lerpColors(new THREE.Color(Y_COLOR), new THREE.Color(X_COLOR), fraction);
      colors.push(c.r, c.g, c.b);
    });
    trailLine.geometry.dispose();
    trailLine.geometry = new THREE.BufferGeometry();
    if (positions.length >= 6) {
      trailLine.geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      trailLine.geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    }

    ghosts.forEach((ghost, index) => {
      const sourceIndex = Math.floor((kept.length - 1) * index / Math.max(1, ghosts.length));
      const sample = kept[sourceIndex];
      ghost.visible = ghostsVisible && Boolean(sample);
      if (sample) ghost.position.set(sample.x, sample.y, sample.z);
    });

    if (firstGeometry || geometryChanged && options.resetCamera) resetView();
    controls.update();
    renderer.render(scene, camera);
  }

  controls.addEventListener("change", () => renderer.render(scene, camera));
  renderer.domElement.addEventListener("dblclick", resetView);
  const observer = new ResizeObserver(() => { resize(); renderer.render(scene, camera); });
  observer.observe(mount);
  resize();
  resetView();

  function dispose() {
    observer.disconnect();
    controls.dispose();
    renderer.dispose();
    mount.replaceChildren();
  }

  return {
    update,
    resetView,
    resize,
    render: () => renderer.render(scene, camera),
    setHelpers: (visible) => { helpers.visible = visible; equilibrium.visible = visible; },
    getCanvas: () => renderer.domElement,
    dispose,
  };
}
