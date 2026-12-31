// Bàn thử nghiệm: bàn gỗ, ánh sáng cửa sổ, hậu kỳ. Đơn vị mm.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { canvasTex } from '../textures.js';

function room() { // phòng thực hành, chỉ dùng làm ánh sáng môi trường và phông nền mờ
  const s = new THREE.Scene(), box = (w, h, d, x, y, z, c, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); return m; };
  const r = box(60, 30, 60, 0, 6, 0, '#fff'); r.material = ['#c9bfae', '#d8d0c2', '#ece7dd', '#77593b', '#d5cbbb', '#b9ae9d'].map(c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(.55), side: THREE.BackSide }));
  for (const z of [-17, 0, 17]) { box(.4, 14, 12, -29.6, 9, z, '#eaf4ff', 6.5); box(.6, 14, .5, -29.2, 9, z, '#efe9dc', .7); box(.6, .5, 12, -29.2, 9, z, '#efe9dc', .7); }
  for (const x of [-12, 8]) box(13, .3, 3, x, 20.6, 2, '#fff1da', 8);
  const c = ['#e5b22b', '#d1492e', '#2f7fbd', '#3f8f52', '#ede7da', '#30353b']; // kệ sách và hộp linh kiện ở vách sau
  for (let j = 0; j < 4; j++) { box(46, .5, 4, 2, -3 + j * 4.4, -27.5, '#8a6238', .7); for (let i = 0; i < 24; i++) if ((i * 5 + j * 7) % 6) { const h = 1.6 + (i * 13 + j * 5) % 5 * .5; box(1.3 + i % 3 * .25, h, 2.4, -19 + i * 1.85, -2.7 + j * 4.4 + h / 2, -27, c[(i * 3 + j * 2) % 6], .62); } }
  box(3, 5, 26, 28, -4, 4, '#6d4d31', .7); return s;
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 8, 9000);
  const cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  renderer.toneMapping = THREE.NoToneMapping; new THREE.CubeCamera(.5, 200, cube).update(renderer, room());
  scene.environment = new THREE.PMREMGenerator(renderer).fromCubemap(cube.texture).texture; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene.background = cube.texture; scene.backgroundBlurriness = .1;

  const sun = new THREE.DirectionalLight(0xfff0dc, 1); sun.position.set(-420, 620, 300); sun.castShadow = true; sun.shadow.radius = 6; sun.shadow.bias = -.0004; sun.shadow.normalBias = .35; scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xdbe8ff, 1); fill.position.set(500, 400, -300); scene.add(fill);

  // mặt bàn ghép thanh gỗ
  const desk = new THREE.Group(); scene.add(desk);
  const oak = seed => canvasTex(2048, 128, (g, w, h) => { // gỗ sồi sáng: thớ mảnh, không mắt
    let q = seed; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; g.fillStyle = '#c9ae8a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { const y = r() * h, d = r(); g.strokeStyle = d > .6 ? `rgba(120,86,52,${.05 + r() * .13})` : `rgba(240,222,192,${.05 + r() * .14})`; g.lineWidth = .5 + r() * 1.6; g.beginPath(); const p = r() * 9, a = r() * 3; for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x / 420 + p) * a + Math.sin(x / 1300 + p) * a * 2); g.stroke(); }
    g.fillStyle = 'rgba(92,62,34,.22)'; for (let i = 0; i < 900; i++) g.fillRect(r() * w, r() * h, 6 + r() * 26, .8); });
  for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new RoundedBoxGeometry(3000, 30, 109.6, 2, .8), new THREE.MeshPhysicalMaterial({ map: oak(311 + i * 97), color: [0xffffff, 0xeee6dc, 0xf7f0e4, 0xe6dccd][i * 3 % 4], roughness: .55, clearcoat: .18, clearcoatRoughness: .4 })); m.position.set(850, -15, -560 + i * 110); m.receiveShadow = true; desk.add(m); }

  // thảm cắt làm nền cho khu thử
  const mat = canvasTex(1024, 640, (g, w, h) => { g.fillStyle = '#23404a'; g.fillRect(0, 0, w, h); for (let i = 0; i <= 36; i++) { g.strokeStyle = i % 5 ? 'rgba(200,225,228,.10)' : 'rgba(200,225,228,.26)'; g.lineWidth = i % 5 ? 1 : 1.6; const x = 32 + i * 26.67; g.beginPath(); g.moveTo(x, 32); g.lineTo(x, h - 32); g.stroke(); if (i <= 21) { g.beginPath(); g.moveTo(32, 40 + i * 26.67); g.lineTo(w - 32, 40 + i * 26.67); g.stroke(); } } g.strokeStyle = 'rgba(210,230,232,.4)'; g.lineWidth = 2; g.strokeRect(32, 32, w - 64, h - 64); });
  const pad = new THREE.Mesh(new RoundedBoxGeometry(480, 3, 300, 2, 1.4), new THREE.MeshStandardMaterial({ map: mat, roughness: .82 })); pad.position.set(20, 1.5, 0); pad.receiveShadow = true; scene.add(pad);

  const controls = new OrbitControls(camera, canvas); Object.assign(controls, { enableDamping: true, dampingFactor: .08, minDistance: 90, maxDistance: 2600, maxPolarAngle: 1.5, zoomToCursor: false });
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 4, 4); ao.updateGtaoMaterial({ radius: 11, distanceExponent: 1.5, thickness: 8, scale: 1.1, samples: 12 }); composer.addPass(ao); composer.addPass(new OutputPass());

  let level = 2; const inset = { x: 0, y: 0, w: 1, h: 1 }; // vùng trống không bị bảng điều khiển che (tỉ lệ)
  const S = { h: innerHeight, renderer, scene, camera, controls, inset, desk, pad, get level() { return level; },
    ambient(k) { sun.intensity = 2.3 * k; fill.intensity = .5 * k; scene.environmentIntensity = .08 + .62 * k; scene.backgroundIntensity = .06 + .72 * k; },
    span(cx, half) { sun.target.position.set(cx, 0, 0); sun.position.set(cx - 420, 620, 300); Object.assign(sun.shadow.camera, { left: -half, right: half, top: half * .75, bottom: -half * .75, near: 50, far: 2600 }); sun.shadow.camera.updateProjectionMatrix(); },
    setLevel(l) { level = l; ao.enabled = l > 1; const s = l > 1 ? 4096 : 2048; sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; S.resize(); },
    resize() {
      const W = innerWidth, H = S.h, d = Math.min(devicePixelRatio, [1, 1.5, 2][level]); renderer.setPixelRatio(d); renderer.setSize(W, H, false); renderer.domElement.style.height = H + 'px'; composer.setPixelRatio(d); composer.setSize(W, H);
      const w = inset.w * W, h = inset.h * H; camera.aspect = w / h; camera.setViewOffset(w, h, -inset.x * W, -inset.y * H, W, H); camera.updateProjectionMatrix(); },
    render() { composer.render(); } };
  S.ambient(1); S.span(40, 420); return S;
}
