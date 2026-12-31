// Khung cảnh nhà thi đấu: ánh sáng, bàn, thành gỗ, hậu kỳ.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { canvasTex, pine, parquet } from './textures.js';

const FLOOR = -7.6;

function hall() { // phòng thi đấu, chỉ dùng để chụp thành ánh sáng môi trường và phông nền mờ
  const s = new THREE.Scene(), box = (w, h, d, x, y, z, c, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); return m; };
  const room = box(150, 46, 150, 0, 14, 0, '#fff'); room.material = ['#b9b4ab', '#b9b4ab', '#55585c', '#8a6238', '#c4bfb6', '#c4bfb6'].map(c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(.72), side: THREE.BackSide }));
  for (let x = -52; x <= 52; x += 26) for (let z = -52; z <= 52; z += 26) box(15, .5, 5, x, 36, z, '#fff4e2', 9);
  for (const z of [-74.5, 74.5]) { for (let x = -60; x <= 60; x += 24) box(17, 13, .4, x, 24, z, '#dcebf7', 1.9); box(150, 9, 1, 0, -5, z, '#6d5138', .7); }
  // khán đài và biển vải nhiều màu
  const cols = ['#c5302b', '#e88a24', '#e9c22e', '#4a9d4c', '#2c75bd', '#f3f1ec', '#34383f'];
  for (const s1 of [-1, 1]) for (let r = 0; r < 4; r++) { box(5, 3.4, 130, s1 * (70 - r * 5), -7 + (3 - r) * 3.4, 0, '#4a4e55', .8); for (let i = 0; i < 44; i++) if ((i * 7 + r * 5) % 4) { box(1.6, 3, 1.5, s1 * (70 - r * 5), -3.6 + (3 - r) * 3.4, -62 + i * 2.9, cols[(i * 3 + r) % 7], .55); box(1, 1.1, 1, s1 * (70 - r * 5), -1.6 + (3 - r) * 3.4, -62 + i * 2.9, '#c99a78', .7); } }
  for (let i = 0; i < 5; i++) for (const z of [-73, 73]) box(9, 9, .5, -40 + i * 20, 8, z, cols[i], .9);
  return s;
}

// single: chỉ dựng bàn cho một sân (tâm z = 5,905) thay vì hai sân nối nhau
export function createWorld(canvas, { single = false } = {}) {
  const zc = single ? 5.905 : 0;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, .5, 260);

  const env = hall(), cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  new THREE.CubeCamera(.5, 300, cube).update(renderer, env);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromCubemap(cube.texture).texture; scene.environmentIntensity = .62;
  renderer.toneMapping = tm;
  scene.background = cube.texture; scene.backgroundBlurriness = .16; scene.backgroundIntensity = .8;

  const sun = new THREE.DirectionalLight(0xfff1de, 2.5); sun.position.set(-13, 27, 9 + zc); sun.target.position.z = zc; scene.add(sun.target); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 5, far: 60 });
  sun.shadow.bias = -.0003; sun.shadow.normalBias = .02; sun.shadow.radius = 5; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdbe8ff, .55); fill.position.set(16, 14, -14); scene.add(fill);

  // sàn gỗ, mờ dần vào phông nền; bóng tiếp xúc của bàn vẽ sẵn
  const fade = canvasTex(512, 512, (g, w) => { const r = g.createRadialGradient(256, 256, 90, 256, 256, 256); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, false);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshPhysicalMaterial({ map: parquet(), color: 0xb9aca0, alphaMap: fade, transparent: true, roughness: .38, clearcoat: .35, clearcoatRoughness: .3 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = FLOOR; scene.add(ground);
  const sh = canvasTex(256, 512, (g, w, h) => { g.filter = 'blur(22px)'; g.fillStyle = 'rgba(18,10,4,.85)'; g.fillRect(52, 58, w - 104, h - 116); });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(24, 40), new THREE.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.set(0, FLOOR + .02, zc); if (single) contact.scale.y = .6;  scene.add(contact);

  // bàn phủ vải đen xếp nếp
  const cloth = new THREE.MeshStandardMaterial({ color: 0x1a1c21, roughness: .95, side: THREE.DoubleSide });
  const hx = 6.75, hz = single ? 6.95 : 12.85, n = 1100, m = 10, pos = [], idx = [], per = 4 * (hx + hz);
  for (let i = 0; i <= n; i++) {
    let s = i / n * per, x, z, nx = 0, nz = 0;
    if (s < 2 * hz) { x = hx; z = -hz + s; nx = 1; } else if ((s -= 2 * hz) < 2 * hx) { z = hz; x = hx - s; nz = 1; } else if ((s -= 2 * hx) < 2 * hz) { x = -hx; z = hz - s; nx = -1; } else { s -= 2 * hz; z = -hz; x = -hx + s; nz = -1; }
    const f = i / n * per, fold = Math.sin(f * 6.1) * .5 + Math.sin(f * 9.7 + 1) * .3 + Math.sin(f * 3.3) * .25;
    for (let j = 0; j <= m; j++) { const v = j / m, a = (.05 + .17 * v) * fold * Math.min(1, v * 5) + .16 * v; pos.push(x + nx * a, -.19 + v * (FLOOR + .22), z + nz * a + zc); if (i < n && j < m) { const q = i * (m + 1) + j; idx.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1); } }
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.computeVertexNormals();
  const skirt = new THREE.Mesh(sg, cloth); skirt.receiveShadow = true; scene.add(skirt);
  const top = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, .06, hz * 2), cloth); top.position.set(0, -.21, zc); top.receiveShadow = true; scene.add(top);

  // thành gỗ: 2 vách dài 2402 × 20 × 65, 2 vách đầu, vách giữa 1143 × 19 × 70
  const plank = (len, h, t, x, z, rot, seed) => {
    const mat = new THREE.MeshPhysicalMaterial({ map: pine(seed), roughness: .55, clearcoat: .18, clearcoatRoughness: .5 });
    const w = new THREE.Mesh(new RoundedBoxGeometry(len, h + .18, t, 3, .018), mat);
    w.position.set(x, h / 2 - .09, z); w.rotation.y = rot; w.castShadow = w.receiveShadow = true; scene.add(w);
  };
  const len = single ? 12.21 : 24.02, zw = single ? 5.91 : 0;
  plank(len, .65, .2, -5.815, zw, Math.PI / 2, 11); plank(len, .65, .2, 5.815, zw, -Math.PI / 2, 23);
  plank(11.43, .65, .2, 0, 11.91, 0, 37); if (!single) plank(11.43, .65, .2, 0, -11.91, Math.PI, 41); plank(11.43, single ? .65 : .7, .19, 0, 0, 0, 59);
  const base = new THREE.Mesh(new THREE.BoxGeometry(11.43, .17, single ? 11.81 : 23.62), new THREE.MeshStandardMaterial({ color: 0xcfa36a })); base.position.set(0, -.09, zc); scene.add(base);

  const whiteboard = new THREE.MeshPhysicalMaterial({ color: 0xe9e9e6, roughness: .3, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: .8 });

  // phản chiếu của mặt bảng trắng bóng
  const mirror = new Reflector(new THREE.PlaneGeometry(11.43, single ? 11.81 : 23.62), {
    textureWidth: 1024, textureHeight: 1024, multisample: 0,
    shader: {
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vW;void main(){vUv=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform vec3 color;uniform sampler2D tDiffuse;varying vec4 vUv;varying vec3 vW;
        void main(){vec2 u=vUv.xy/vUv.w;vec3 c=vec3(0.);float t=0.;
          for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){float w=exp(-float(x*x+y*y)*.35);c+=min(texture2D(tDiffuse,u+vec2(x,y)*.0014).rgb,vec3(${single ? ".7" : "3."}))*w;t+=w;}
          float f=1.-max(0.,dot(normalize(cameraPosition-vW),vec3(0.,1.,0.)));
          gl_FragColor=vec4(c/t,.07+.55*pow(f,4.));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  mirror.material.transparent = true; mirror.material.depthWrite = false;
  mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, .0062, zc); scene.add(mirror);
  const reflect = mirror.onBeforeRender;
  mirror.onBeforeRender = function (r, s, c) { if (!s.overrideMaterial) reflect.call(this, r, s, c); };

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: .07, minDistance: 3, maxDistance: 60, maxPolarAngle: 1.5, zoomToCursor: true });

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 4, 4);
  ao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1, scale: 1.15, samples: 12 }); ao.blendIntensity = .95;
  composer.addPass(ao); composer.addPass(new OutputPass());

  let level = 2;
  const w = { size: () => [innerWidth, innerHeight], shift: 0, shiftY: 0, renderer, scene, camera, controls, whiteboard, THREE,
    get level() { return level; },
    setLevel(l) {
      level = l; ao.enabled = l > 1; mirror.visible = l > 0;
      const s = l > 1 ? 4096 : 2048; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      w.resize();
    },
    resize() {
      const [W, H] = w.size(), d = Math.min(devicePixelRatio, [1, 1.5, 2][level]);
      renderer.setPixelRatio(d); renderer.setSize(W, H, false); composer.setPixelRatio(d); composer.setSize(W, H);
      camera.aspect = W / H; w.shift || w.shiftY ? camera.setViewOffset(W, H, w.shift, w.shiftY * H, W, H) : camera.clearViewOffset(); camera.updateProjectionMatrix();
    },
    render() { composer.render(); },
  };
  return w;
}
