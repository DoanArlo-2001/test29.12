// Linh kiện VEX IQ dựng theo bước lỗ 12,7 mm. Motor 56,9 × 50,8 × 25,4 mm, bánh 200 mm/vòng (Ø63,7).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex } from './textures.js';
export const P = 12.7;
const PI = Math.PI, std = (c, r = .5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const cache = {};
export const mat = {
  grey: std(0xa9adb1, .5), dark: std(0x3a3d42, .55), black: std(0x17181a, .7), white: std(0xeceef0, .4), green: std(0x3f9c3a, .5),
  steel: std(0xc9ccd0, .3, .9), rubber: std(0x121213, .9), clear: new THREE.MeshPhysicalMaterial({ color: 0xdfeaf0, roughness: .12, transparent: true, opacity: .38 }),
  tube: std(0x2a78c8, .4), led: new THREE.MeshStandardMaterial({ color: 0x223322, emissive: 0x3dff6a, emissiveIntensity: 1.8 }), flap: std(0x2f7f3a, .8), ring: new THREE.MeshStandardMaterial({ color: 0xd8dbde, roughness: .45, side: 2 }), orange: std(0xe0701c, .55),
};
export function add(p, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; p.add(o); return o;
}
export const rbox = (w, h, d, r = 1.4) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
export const cyl = (r, h, n = 28) => new THREE.CylinderGeometry(r, r, h, n);
function holes(n, w, color) { // vật liệu mặt có lỗ
  const k = `${n}-${w}-${color}`; if (cache[k]) return cache[k];
  const t = canvasTex(n * 32, w * 32, (g, W, H) => {
    g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.fillRect(0, 0, W, H);
    for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) { const x = i * 32 + 16, y = j * 32 + 16; g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(x, y, 7.6, 0, 7); g.fill(); g.fillStyle = 'rgba(8,9,11,.9)'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  });
  return cache[k] = new THREE.MeshStandardMaterial({ map: t, roughness: .5 });
}
// thanh/tấm n × w lỗ, nằm phẳng (dài theo X, rộng theo Z, dày 6)
export function beam(p, n, w, color, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.set(rx, ry, rz); p.add(g);
  add(g, rbox(n * P - .6, 6, w * P - .6, 2.4), std(color));
  const f = new THREE.PlaneGeometry(n * P - 4, w * P - 4), m = holes(n, w, color);
  for (const s of [1, -1]) add(g, f, m, 0, 3.08 * s, 0, -s * PI / 2).castShadow = false;
  return g;
}
export function motor(p, x, y, z, rx = 0, ry = 0, rz = 0) { // trục ra theo +Y
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); p.add(g);
  add(g, rbox(50.8, 25.4, 56.9, 4), mat.dark); add(g, rbox(38, 26.4, 18, 3), mat.grey, 0, 0, 16);
  add(g, cyl(8, 3), mat.black, 0, 13.5, -14); add(g, new THREE.BoxGeometry(3.2, 26, 3.2), mat.steel, 0, 20, -14);
  add(g, rbox(14, 9, 4, 1), mat.black, 0, 0, 29); return g;
}
export function wheel(p, x, y, z, omni) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  if (omni) {
    add(g, cyl(25, 17, 36), mat.grey, 0, 0, 0, 0, 0, PI / 2);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = (i + (s > 0 ? .5 : 0)) * 2 * PI / 9; add(g, cyl(4.6, 15, 12), mat.black, s * 5, Math.cos(a) * 27.3, Math.sin(a) * 27.3, a + PI / 2, 0, 0).rotation.set(a, 0, 0), g.children.at(-1).rotateX(PI / 2); }
  } else {
    const t = add(g, new THREE.TorusGeometry(24.5, 7.4, 12, 40), mat.rubber, 0, 0, 0, 0, PI / 2); t.scale.z = 1.45;
    add(g, cyl(22, 17, 36), mat.grey, 0, 0, 0, 0, 0, PI / 2);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; add(g, cyl(2.4, 18, 10), mat.black, 0, Math.cos(a) * 14, Math.sin(a) * 14, 0, 0, PI / 2); }
  }
  add(g, new THREE.BoxGeometry(26, 3.6, 3.6), mat.steel); return g;
}
export function gear(p, x, y, z, r, m) { // bánh răng, trục nằm ngang theo X
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  add(g, cyl(r - 1.6, 5, 40), m, 0, 0, 0, 0, 0, PI / 2);
  for (let i = 0; i < 24; i++) { const a = i * PI / 12; add(g, new THREE.BoxGeometry(4.6, 3.4, 2.6), m, 0, Math.cos(a) * r, Math.sin(a) * r, a); }
  return g;
}
export function brain(p, x, y, z, ry, name) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  add(g, rbox(88, 26, 62, 5), mat.white); add(g, rbox(90, 12, 64, 4), mat.dark, 0, -4, 0);
  const scr = canvasTex(320, 200, (c, w, h) => { c.fillStyle = '#0c1420'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8f1ff'; c.font = '700 44px "Be Vietnam Pro",Arial'; c.textAlign = 'center'; c.fillText(name, w / 2, 84); c.fillStyle = '#53d07a'; c.font = '600 30px "Be Vietnam Pro",Arial'; c.fillText('AUTO  RUN', w / 2, 140); });
  add(g, new THREE.PlaneGeometry(40, 25), new THREE.MeshStandardMaterial({ map: scr, emissiveMap: scr, emissive: 0xffffff, emissiveIntensity: .8, roughness: .2 }), -8, 13.2, 0, -PI / 2);
  add(g, cyl(5, 3), mat.green, 27, 13.5, -10); add(g, cyl(4, 3), mat.dark, 27, 13.5, 6); add(g, cyl(4, 3), mat.dark, 27, 13.5, 18);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) add(g, rbox(10, 8, 3, .8), mat.black, -32 + i * 12.8, -3, s * 31.5);
  return g;
}
export function sensor(p, x, y, z, rx = 0, ry = 0, glass = 0x223a55) { // mặt nhìn theo −Z
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, 0); p.add(g);
  add(g, rbox(25, 25, 15, 3), mat.white); add(g, rbox(26, 10, 16, 2), mat.dark, 0, -6, 0);
  add(g, cyl(5, 2), std(glass, .1), 0, 5, -7.8, PI / 2); return g;
}
export function cable(p, pts, m = mat.black, r = 1.7) {
  return add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a => new THREE.Vector3(...a))), 26, r, 7), m);
}
export function piston(p, x, y, z, ry, stroke) { // cần đẩy theo −Z; trả về hàm đặt độ duỗi 0..1
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  add(g, cyl(6.3, stroke + 18, 24), mat.clear, 0, 0, 0, PI / 2); for (const s of [-1, 1]) add(g, cyl(7.4, 7, 24), mat.black, 0, 0, s * (stroke / 2 + 9), PI / 2);
  const rod = add(g, cyl(2.2, stroke + 12, 12), mat.steel, 0, 0, 0, PI / 2);
  return e => { rod.position.z = -stroke / 2 - 4 - e * stroke; };
}
