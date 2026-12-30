// Linh kiện VEX IQ dựng theo tài liệu VEX Knowledge Base: bước lỗ 12,7 mm, mã màu nhựa chính thức,
// Smart Motor 56,9 × 50,8 × 25,4 mm (trục ra ở mặt 56,9 × 25,4), bánh 200 mm/vòng (Ø63,7), xi lanh hành trình 2 bước lỗ.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex } from './textures.js';
import * as D from './cam-bien/devices.js';
export const P = 12.7;
const PI = Math.PI, std = (c, r = .5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
export const RED = 0xd22630, BLUE = 0x0077c8, DARK = 0x54585a, GREY = 0xa4a9aa, JET = 0x25282a;
export const mat = {
  grey: std(GREY, .5), dark: std(DARK, .5), black: std(JET, .6), white: std(0xd9d9d6, .45), blue: std(BLUE, .42), orange: std(0xff671f, .5),
  steel: std(0xc9ccd0, .3, .9), clear: new THREE.MeshPhysicalMaterial({ color: 0xdfeaf0, roughness: .12, transparent: true, opacity: .34, depthWrite: false }),
  tube: new THREE.MeshPhysicalMaterial({ color: 0x35c3ea, roughness: .25, transparent: true, opacity: .86 }), led: new THREE.MeshStandardMaterial({ color: 0xf6f7f7, roughness: .35, emissive: 0xbfd8ff, emissiveIntensity: 1.5 }),
  flap: std(0x1b1d1e, .9), ring: new THREE.MeshStandardMaterial({ color: 0xd9d9d6, roughness: .45, side: 2 }),
};
export function add(p, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; p.add(o); return o;
}
export const rbox = (w, h, d, r = 1.4) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
export const cyl = (r, h, n = 24) => new THREE.CylinderGeometry(r, r, h, n);

// ---------- thanh và tấm: lỗ thật, gân chữ X giữa các lỗ
const lattice = canvasTex(128, 128, (g, w) => { // một ô lưới 12,7 mm, lỗ ở giữa ô
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.fillStyle = '#8f8f8f';
  for (const [x, y] of [[0, 0], [w, 0], [0, w], [w, w]]) { g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); } g.fillStyle = '#a9a9a9'; for (const [x, y, a, b] of [[64, 0, 15, 11], [64, w, 15, 11], [0, 64, 11, 15], [w, 64, 11, 15]]) { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, w); g.moveTo(w, 0); g.lineTo(0, w); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 34, 0, 7); g.fill(); g.strokeStyle = '#777'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 35, 0, 7); g.stroke();
}); lattice.wrapS = lattice.wrapT = THREE.RepeatWrapping;
const geos = {}, plas = {};
// tên linh kiện để lập danh sách trong hướng dẫn lắp: [tên, nhóm]; pins = số chốt nối đi kèm
const tag = (o, name, pins = 0) => { o.userData.part = name; o.userData.pins = pins; return o; };
const plastic = c => plas[c] ||= new THREE.MeshStandardMaterial({ color: c, roughness: .5, map: lattice, bumpMap: lattice, bumpScale: 1.4 });
function beamGeo(n, w) {
  const k = n + 'x' + w; if (geos[k]) return geos[k]; const L = n * P / 2 - .2, W = w * P / 2 - .2, r = w > 1 ? 4.4 : W - .01, s = new THREE.Shape();
  s.moveTo(-L + r, -W); s.lineTo(L - r, -W); s.absarc(L - r, -W + r, r, -PI / 2, 0); s.lineTo(L, W - r); s.absarc(L - r, W - r, r, 0, PI / 2); s.lineTo(-L + r, W); s.absarc(-L + r, W - r, r, PI / 2, PI); s.lineTo(-L, -W + r); s.absarc(-L + r, -W + r, r, PI, PI * 1.5);
  const hole = (x, y) => { const h = new THREE.Path(); h.absarc(x, y, 2.15, 0, PI * 2, true); s.holes.push(h); };
  for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) hole((i - (n - 1) / 2) * P, (j - (w - 1) / 2) * P); if (w > 1) for (let i = 0; i < n - 1; i++) for (let j = 0; j < w - 1; j++) hole((i - n / 2 + 1) * P, (j - w / 2 + 1) * P);
  const g = new THREE.ExtrudeGeometry(s, { depth: 5.4, bevelEnabled: true, bevelThickness: .4, bevelSize: .4, bevelOffset: -.4, bevelSegments: 1, curveSegments: 7 }); g.translate(0, 0, -2.7); const u = g.attributes.uv, a = g.attributes.position, nn = g.attributes.normal; for (let i = 0; i < u.count; i++) Math.abs(nn.getZ(i)) > .5 ? u.setXY(i, (a.getX(i) + n * P / 2) / P, (a.getY(i) + w * P / 2) / P) : u.setXY(i, .5, .3); g.rotateX(-PI / 2); return geos[k] = g;
}
function pin(p, x, y, z) { add(p, cyl(2.75, 1.1, 14), mat.blue, x, y, z); add(p, new THREE.BoxGeometry(3.4, .3, .8), mat.black, x, y + Math.sign(y) * .5, z); add(p, new THREE.BoxGeometry(.8, .3, 3.4), mat.black, x, y + Math.sign(y) * .5, z); }
export function beam(p, n, w, color, x, y, z, rx = 0, ry = 0, rz = 0, pins = [0, n - 1]) { // nằm phẳng, dài theo X
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.set(rx, ry, rz); p.add(g); add(g, beamGeo(n, w), plastic(color)); tag(g, `Thanh ${w}×${n}`, pins.length);
  for (const i of pins) for (const s of [-1, 1]) pin(g, (i - (n - 1) / 2) * P, s * 3.4, w > 1 ? (w - 1) / 2 * P * (i ? 1 : -1) : 0); return g;
}
// cọc nối (standoff), cút góc, trục thép, vòng chặn trục
const AX = { x: [0, 0, PI / 2], y: [0, 0, 0], z: [PI / 2, 0, 0] };
export function post(p, x, y, z, len, axis = 'y') { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(...AX[axis]); p.add(g); add(g, new THREE.CylinderGeometry(3.6, 3.6, len, 8), mat.black); for (const s of [-1, 1]) add(g, cyl(4.3, Math.min(2, len / 4), 16), mat.black, 0, s * (len / 2 - Math.min(1, len / 8)), 0); return tag(g, `Cọc nối ${len < 9 ? '½' : len < 15 ? '1' : len < 21 ? '1 + ½' : len < 27 ? '2' : '2 + ¼'} bước`); }
export function corner(p, x, y, z, w = 11, h = 11, d = 9) { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); add(g, rbox(w, h, d, 1.6), mat.black); return tag(g, 'Cút góc'); }
const trName = len => `Trục ${[2, 3, 4, 5, 6, 8].find(n => n * P >= len - 1) || 9} bước`;
export function shaft(p, x, y, z, len, axis = 'x') { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(...AX[axis]); p.add(g); add(g, new THREE.BoxGeometry(3.2, len, 3.2), mat.steel); return tag(g, trName(len)); }
export function collar(p, x, y, z, axis = 'x', h = 4) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(...AX[axis]); p.add(g); add(g, cyl(4.4, h, 18), mat.black); return tag(g, 'Vòng chặn trục'); }
export const custom = (o, name) => tag(o, '*' + name); // chi tiết tự làm
const extrude = (s, d, m = 6) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: m }); g.translate(0, 0, -d / 2); return g; };

// ---------- động cơ: trục ra theo +Y tại gốc toạ độ, thân nằm phía −Y, lệch về +Z
const motorTop = canvasTex(512, 224, (g, w, h) => { g.fillStyle = '#4b5053'; g.fillRect(0, 0, w, h); g.strokeStyle = '#25282a'; g.lineWidth = 4; g.strokeRect(34, 26, w - 68, h - 52); D.logo(g, 330, 118, 210, '#e6e8e9'); g.strokeStyle = '#a4a9aa'; g.lineWidth = 9; g.beginPath(); g.arc(120, 112, 40, -1.1, 4.1); g.stroke(); g.fillStyle = '#a4a9aa'; g.fillRect(104, 108, 32, 8); g.fillRect(116, 96, 8, 32); });
const mTop = new THREE.MeshStandardMaterial({ map: motorTop, roughness: .5 });
export function motor(p, x, y, z, rx = 0, ry = 0, rz = 0, shaft = 10) {
  const o = new THREE.Group(), g = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); g.position.set(0, -50.8, P); g.rotation.y = PI / 2; o.add(g);
  add(g, D.loft(56.9, 25.4, 6, [[.8, 0], [38, 0]], null, 0), mat.grey); add(g, D.loft(56.9, 25.4, 6, [[38, .15], [50, .15], [50.8, .9]], null, 2), mat.dark); add(g, D.loft(56.9, 25.4, 6, [[-.4, 1.2], [.6, .2], [3.6, .2]], null, 1), mat.dark);
  for (const s of [-1, 1]) { add(g, rbox(15, 9, .8, .3), mat.dark, 0, 35, s * 12.5); add(g, rbox(13, 8, .8, .3), mat.dark, 0, 5, s * 12.5); }
  add(g, new THREE.PlaneGeometry(49, 20), mTop, 0, -.45, 0, PI / 2); for (const a of [-1.5, -.5, .5, 1.5]) for (const b of [-.5, .5]) { add(g, cyl(3.2, .5, 16), mat.dark, a * P, 50.9, b * P); add(g, cyl(2.1, .6, 14), mat.black, a * P, 51, b * P); }
  add(o, cyl(5, 1.6, 20), mat.black, 0, .6, 0); if (shaft) add(o, new THREE.BoxGeometry(3.2, shaft, 3.2), mat.steel, 0, shaft / 2, 0); if (shaft) o.userData.extra = trName(shaft + 10); return tag(o, 'Smart Motor');
}

// ---------- bánh xe, trục theo X
const lathe = (a, n = 40) => { const g = new THREE.LatheGeometry(a.map(q => new THREE.Vector2(...q)), n); g.rotateZ(PI / 2); return g; };
const tread = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#6d6d6d'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 32; i++) for (let j = -1; j < 4; j++) { const x = i * 32 + (j & 1 ? 16 : 0), y = j * 40 + 24; g.beginPath(); g.moveTo(x, y - 34); g.lineTo(x + 13, y); g.lineTo(x, y + 34); g.lineTo(x - 13, y); g.fill(); } }, false); tread.wrapS = THREE.RepeatWrapping;
const rubber = new THREE.MeshStandardMaterial({ color: 0x1c1d1e, roughness: .88, bumpMap: tread, bumpScale: 6, map: canvasTex(4, 4, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); }) }); rubber.map.dispose(); rubber.map = tread;
function hub(g, R, w) { // vành 44 mm nhiều nan
  add(g, lathe([[R, -w / 2], [R, w / 2], [R - 1.8, w / 2], [R - 3, w / 2 - 3], [R - 3, -w / 2 + 3], [R - 1.8, -w / 2], [R, -w / 2]]), mat.white); add(g, cyl(R - 1, 2.4, 40), mat.white, 0, 0, 0, 0, 0, PI / 2); add(g, cyl(5.4, w - 2, 20), mat.white, 0, 0, 0, 0, 0, PI / 2);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; add(g, new THREE.BoxGeometry(w - 5, R - 6, 1.6), mat.white, 0, Math.cos(a) * (R / 2 + 1), Math.sin(a) * (R / 2 + 1), a); add(g, cyl(3.1, w - 7, 14), mat.white, 0, Math.cos(a + .39) * P, Math.sin(a + .39) * P, 0, 0, PI / 2); add(g, cyl(2.1, w - 6.6, 12), mat.black, 0, Math.cos(a + .39) * P, Math.sin(a + .39) * P, 0, 0, PI / 2); }
  add(g, new THREE.BoxGeometry(w + 6, 3.2, 3.2), mat.steel); add(g, cyl(4.4, 3, 18), mat.black, w / 2 + 1, 0, 0, 0, 0, PI / 2);
}
export function wheel(p, x, y, z, omni) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); const R = 31.8;
  if (!omni) { add(g, lathe([[21.6, -10.6], [R - 3, -10.8], [R - 1, -9.6], [R, -6], [R, 6], [R - 1, 9.6], [R - 3, 10.8], [21.6, 10.6]], 64), rubber); hub(g, 22, 20); return tag(g, 'Bánh 200 mm'); }
  // omni: khung trắng, hai hàng con lăn cao su hình thùng
  add(g, cyl(21, 20, 7), mat.white, 0, 0, 0, 0, 0, PI / 2); const barrel = new THREE.LatheGeometry([[0, -8.6], [3.4, -8.6], [4.8, -5], [5.5, 0], [4.8, 5], [3.4, 8.6], [0, 8.6]].map(q => new THREE.Vector2(...q)), 16);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = (i + (s > 0 ? .5 : 0)) * 2 * PI / 7, q = new THREE.Group(); q.rotation.x = a; g.add(q); add(q, barrel, mat.flap, s * 5.4, R - 5.6, 0, PI / 2); add(q, rbox(10, 9, 4, 1), mat.white, s * 5.4, 22, 10.6, .4); add(q, rbox(10, 9, 4, 1), mat.white, s * 5.4, 22, -10.6, -.4); }
  for (const s of [-1, 1]) { add(g, cyl(16.4, .8, 7), mat.grey, s * 10, 0, 0, 0, 0, PI / 2); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .78; add(g, cyl(3.2, 1, 16), mat.white, s * 10.6, Math.cos(a) * 9, Math.sin(a) * 9, 0, 0, PI / 2); add(g, cyl(2.1, 1.2, 14), mat.blue, s * 10.7, Math.cos(a) * 9, Math.sin(a) * 9, 0, 0, PI / 2); } }
  add(g, new THREE.BoxGeometry(27, 3.2, 3.2), mat.steel); add(g, cyl(4.4, 3, 18), mat.black, 12, 0, 0, 0, 0, PI / 2); return tag(g, 'Bánh omni 200 mm');
}
export function tyre(p, x, y, z) { // lốp bóng 3 bước lỗ, trục đứng: bánh mềm dùng cho intake
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.z = PI / 2; p.add(g); add(g, lathe([[13, -6], [16, -6.4], [18.4, -4], [19, 0], [18.4, 4], [16, 6.4], [13, 6]], 44), rubber); add(g, lathe([[13.2, -6], [13.2, 6], [11, 5], [11, -5], [13.2, -6]]), mat.white); add(g, cyl(12, 3), mat.white, 0, 0, 0, 0, 0, PI / 2); add(g, lathe([[18.8, -4.6], [21.6, -3.6], [21.9, 0], [21.6, 3.6], [18.8, 4.6]], 40), mat.flap); return tag(g, 'Lốp nhỏ quấn dây thun');
}
export function gear(p, x, y, z, teeth = 36) { // bánh răng xanh, môđun 12,7/12, trục theo X
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); const k = 'g' + teeth;
  if (!geos[k]) { const r = teeth * P / 24, s = new THREE.Shape(), q = 2 * PI / teeth; for (let i = 0; i < teeth; i++) for (const [a, d] of [[-.27, -1.2], [-.13, 1], [.13, 1], [.27, -1.2]]) { const t = (i + a) * q; s[i || a !== -.27 ? 'lineTo' : 'moveTo'](Math.cos(t) * (r + d), Math.sin(t) * (r + d)); } s.closePath(); if (r > 12) for (const R of r > 24 ? [P, 2 * P * .87] : [P]) for (let i = 0; i < 8; i++) { if (r < 20 && i & 1) continue; const a = i * PI / 4, h = new THREE.Path(); h.absarc(Math.cos(a) * R, Math.sin(a) * R, 2.15, 0, 2 * PI, true); s.holes.push(h); } geos[k] = extrude(s, 5.6).rotateY(PI / 2); }
  add(g, geos[k], mat.blue); add(g, cyl(Math.min(5, teeth / 3), 8, 18), mat.blue, 0, 0, 0, 0, 0, PI / 2); add(g, new THREE.BoxGeometry(12, 3.2, 3.2), mat.steel); return tag(g, `Bánh răng ${teeth} răng`);
}

// ---------- điện tử: dùng chung mô hình với trang bàn thử cảm biến
export function brain(p, x, y, z, ry) { // trả về hàm vẽ màn hình
  const c = document.createElement('canvas'); c.width = 480; c.height = 390; const g = D.brain(c); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); g.userData.scr.userData.dyn = true; tag(g, 'Brain + pin'); const q = c.getContext('2d'); q.scale(3, 3);
  const T = (s, x, y, a, col, f) => { q.fillStyle = col; q.font = f; q.textAlign = a; q.fillText(s, x, y); }; let old = '';
  return { g, port: i => { const [a, d] = g.userData.portAt(i); return [a.clone().applyEuler(g.rotation).add(g.position), d.clone().applyEuler(g.rotation)]; }, draw(name, rows) {
    const k = name + rows; if (k === old) return; old = k; q.fillStyle = '#e9ebeb'; q.fillRect(0, 0, 160, 130); q.fillStyle = '#aeb3b3'; q.fillRect(0, 0, 160, 21); q.fillStyle = '#25d13c'; q.fillRect(122, 6, 6, 11); T('90%', 156, 15, 'right', '#1b1d1f', '600 9.5px "Be Vietnam Pro",Arial');
    rows.forEach(([a, v, col], i) => { const y = 38 + i * 16.5; q.fillStyle = col; q.fillRect(8, y - 9, 10, 10); T(a, 24, y, 'left', '#1b1d1f', '600 11px "Be Vietnam Pro",Arial'); T(v, 152, y, 'right', '#1a7fcc', '700 13px "Be Vietnam Pro",Arial'); }); q.fillStyle = '#17191b'; q.fillRect(0, 108, 160, 22); T(name, 80, 123, 'center', '#fff', '600 11px "Be Vietnam Pro",Arial'); g.userData.tex.needsUpdate = true;
  } };
}
export function sensor(p, x, y, z, rx = 0, ry = 0) { // cảm biến quang, mặt nhìn theo −Z cách gốc 7,8 mm
  const o = new THREE.Group(), g = D.optical(); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); p.add(o); g.rotation.x = -PI / 2; g.position.z = 20.8; g.userData.win.material = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.6 }); o.add(g); return tag(o, 'Cảm biến quang');
}
export function cable(p, pts, m = mat.black, r = 2.1) { const v = pts.map(a => a.isVector3 ? a : new THREE.Vector3(...a)); return add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v, false, 'centripetal'), 40, r, 9), m); }
export function wire(p, port, pts) { // cáp thông minh cắm vào một cổng của Brain
  const [a, d] = port, g = new THREE.Group(); D.plug(g); tag(g, 'Cáp thông minh'); g.position.copy(a); g.lookAt(a.clone().add(d)); p.add(g); cable(p, [a.clone().addScaledVector(d, 8), a.clone().addScaledVector(d, 13), ...pts], mat.black, 2.3);
}

// ---------- khí nén
const cylLabel = canvasTex(256, 96, (g, w, h) => { g.clearRect(0, 0, w, h); D.logo(g, w / 2, h / 2, 190, '#fff'); }), mCyl = new THREE.MeshStandardMaterial({ map: cylLabel, transparent: true, roughness: .4 });
export function piston(p, x, y, z, ry, stroke, rx = 0) { // cần đẩy theo −Z; trả về hàm đặt độ duỗi 0..1
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, 0); p.add(g); tag(g, 'Xi lanh 2 bước'); const L = stroke + 24;
  add(g, cyl(6.1, L, 28), mat.blue, 0, 0, 0, PI / 2); add(g, cyl(6.3, 9, 24), mat.blue, 0, 0, L / 2 + 2, 0, 0, PI / 2); add(g, cyl(2.2, 13, 14), mat.black, 0, 0, L / 2 + 2, 0, 0, PI / 2); add(g, rbox(12.6, 12.6, 9, 1.6), mat.dark, 0, 0, -L / 2 - 1); add(g, new THREE.PlaneGeometry(26, 9), mCyl, 0, 6.2, 1, -PI / 2, 0, PI / 2);
  for (const s of [-1, 1]) { add(g, cyl(1.7, 9, 12), mat.blue, 0, 9, s * (L / 2 - 6)); add(g, cyl(2.2, 2.4, 12), mat.blue, 0, 11.6, s * (L / 2 - 6)); }
  const rod = new THREE.Group(); rod.userData.dyn = true; g.add(rod); add(rod, cyl(1.9, stroke + 14, 12), mat.steel, 0, 0, stroke / 2 - 1, PI / 2); add(rod, rbox(8, 8, 6, 1.4), mat.dark, 0, 0, -8); return e => { rod.position.z = -L / 2 - 2 - e * stroke; };
}
const can = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#1763e0'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9ced3'; g.fillRect(0, 0, w, 74); g.fillRect(0, 400, 300, 112); g.fillRect(512, 400, 300, 112); g.fillStyle = '#1763e0'; g.font = '700 46px Arial'; g.fillText('vex.com', 60, 56); g.fillText('vex.com', 572, 56); g.fillStyle = '#26292c'; g.font = '700 40px Arial'; for (const x of [20, 532]) { g.fillText('30 PSI MAX', x, 450); g.fillText('70 mL', x, 496); } for (const x of [180, 690]) { g.save(); g.translate(x, 236); g.rotate(PI / 2); D.logo(g, 0, 0, 270, '#fff'); g.restore(); } });
export function tank(p, x, y, z) { // bình khí 70 mL, dựng đứng, y là đáy
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); add(g, cyl(16, 72, 48).translate(0, 38, 0), new THREE.MeshStandardMaterial({ map: can, roughness: .28, metalness: .35 })); add(g, new THREE.LatheGeometry([[0, 0], [13, 0], [16, 2]].map(q => new THREE.Vector2(...q)), 40), mat.steel); add(g, new THREE.LatheGeometry([[16, 74], [13, 80], [13, 83], [0, 83]].map(q => new THREE.Vector2(...q)), 40), mat.steel); add(g, D.loft(34, 34, 14, [[82, 0], [94, 0], [96, 1.6]], null, 3), mat.grey); add(g, cyl(2, 8, 12), mat.white, 0, 99, 0); add(g, cyl(2, 10, 12), mat.grey, -20, 88, 5, 0, 0, PI / 2); return tag(g, 'Bình khí');
}
export function pump(p, x, y, z) { // bơm khí, dài theo Z, y là đáy
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); add(g, rbox(24, 34, 58, 4), mat.dark, 0, 17, 0); add(g, rbox(21, 35.4, 40, 3), mat.grey, 0, 17, 0); add(g, rbox(25, 14, 26, 2), mat.grey, 0, 17, 0); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (const h of [6, 28]) { add(g, cyl(3, .8, 14), mat.dark, s * 12, h, (i - 1.5) * P, 0, 0, PI / 2); add(g, cyl(2, 1, 12), mat.black, s * 12, h, (i - 1.5) * P, 0, 0, PI / 2); } return tag(g, 'Bơm khí');
}
export function solenoid(p, x, y, z, ry = 0) { // van 2 mạch khí
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); add(g, D.loft(46, 46, 6, [[0, .8], [.8, 0], [5, 0]], null, 1), mat.dark); add(g, D.loft(46, 46, 6, [[5, 0], [23, 0]], null, 0), mat.grey); add(g, D.loft(46, 46, 6, [[23, 0], [27, 0], [28, 1]], null, 2), mat.dark); add(g, new THREE.PlaneGeometry(22, 9), new THREE.MeshStandardMaterial({ map: cylLabel, transparent: true, roughness: .5 }), 0, 28.2, 16, -PI / 2);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3 - PI / 2; add(g, cyl(1.9, 7, 12), mat.dark, s * 10 + Math.cos(a) * 6.5, 31, -6 + Math.sin(a) * 6.5); add(g, rbox(6, 3, 1.6, .5), mat.dark, s * 10 + Math.cos(a) * 3, 29, -6 + Math.sin(a) * 3, 0, -a); } return tag(g, 'Van solenoid');
}

// Gộp các chi tiết tĩnh trong một cụm theo vật liệu để vẽ nhanh; nhánh có userData.dyn được giữ nguyên
export function merge(root, list = root.children.slice()) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = new Map(), m4 = new THREE.Matrix4(), dyn = [];
  const walk = o => { if (o.userData.dyn) { dyn.push(o); return; } if (o.isMesh) { const k = o.material; by.has(k) || by.set(k, []); by.get(k).push(o); } o.children.forEach(walk); }; list.forEach(walk); const out = [];
  for (const o of dyn) if (o.parent !== root) { const h = new THREE.Group(); h.applyMatrix4(m4.multiplyMatrices(inv, o.parent.matrixWorld)); h.add(o); root.add(h); }
  for (const [m, L] of by) {
    const gs = L.map(o => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)); }), n = gs.reduce((s, g) => s + g.attributes.position.count, 0), G = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * s); let i = 0; for (const g of gs) { a.set(g.attributes[k].array, i); i += g.attributes.position.count * s; } G.setAttribute(k, new THREE.BufferAttribute(a, s)); }
    const o = new THREE.Mesh(G, m); o.castShadow = !m.transparent; o.receiveShadow = true; out.push(o);
  }
  list.forEach(o => { if (!o.userData.dyn) o.removeFromParent(); }); if (out.length) root.add(...out); return out;
}
