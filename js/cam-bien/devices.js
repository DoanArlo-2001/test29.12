// Mô hình thiết bị VEX IQ (đơn vị mm), dựng theo ảnh trong VEX Knowledge Base. Bước lỗ 12,7 mm.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex } from '../textures.js';

const P = 12.7, PI = Math.PI;
const grain = canvasTex(256, 256, (g, w) => { const d = g.createImageData(w, w); for (let i = 0; i < d.data.length; i += 4) { const v = 118 + Math.random() * 20; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }, false);
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
const abs = (color, roughness = .52, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, bumpMap: grain, bumpScale: .5, clearcoat: .12, clearcoatRoughness: .5, ...o });
export const M = {
  light: abs(0x9fa4a6), pale: abs(0xc9cccd), dark: abs(0x51575b), face: abs(0x3f4549, .46), black: abs(0x16181a, .5), white: abs(0xf0f1f1, .4),
  hole: new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: .9 }), gold: new THREE.MeshStandardMaterial({ color: 0xd9a93c, metalness: 1, roughness: .28 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0b0d12, roughness: .06, clearcoat: 1, clearcoatRoughness: .03 }), cable: abs(0x17181a, .62), steel: new THREE.MeshStandardMaterial({ color: 0xc6cacd, metalness: .9, roughness: .3 }),
};
export const mesh = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
export const rbox = (w, h, d, r = 1) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
const cyl = (r, h, n = 32) => new THREE.CylinderGeometry(r, r, h, n);

// ---------- khối có tiết diện chữ nhật bo góc, có thể khoét rãnh ở cạnh (cổng cắm)
function outline(w, d, r, notch = []) { // trả về các đoạn [x0,z0,nx0,nz0, x1,z1,nx1,nz1]
  const out = [], S = [[0, 1, 1, 0, w, d], [1, 0, 0, -1, d, w], [0, -1, -1, 0, w, d], [-1, 0, 0, 1, d, w]];
  S.forEach(([nx, nz, tx, tz, len, dep], i) => {
    const at = (s, o) => [nx * (dep / 2 - o) + tx * s, nz * (dep / 2 - o) + tz * s], line = (a, b, n) => out.push([...a, ...n, ...b, ...n]);
    let s = -len / 2 + r;
    for (const q of (notch || []).filter(q => q.side === i).sort((a, b) => a.s - b.s)) {
      const a = q.s - q.w / 2, b = q.s + q.w / 2;
      line(at(s, 0), at(a, 0), [nx, nz]); line(at(a, 0), at(a, q.d), [tx, tz]); line(at(a, q.d), at(b, q.d), [nx, nz]); line(at(b, q.d), at(b, 0), [-tx, -tz]); s = b;
    }
    line(at(s, 0), at(len / 2 - r, 0), [nx, nz]);
    const c = at(len / 2 - r, r), K = 10;
    for (let k = 0; k < K; k++) { const f = a => [nx * Math.cos(a) + tx * Math.sin(a), nz * Math.cos(a) + tz * Math.sin(a)], A = f(k / K * PI / 2), B = f((k + 1) / K * PI / 2); out.push([c[0] + A[0] * r, c[1] + A[1] * r, ...A, c[0] + B[0] * r, c[1] + B[1] * r, ...B]); }
  });
  return out;
}
export function loft(w, d, r, rings, notch, caps = 3) { // rings: [[y, thụt vào]...]; caps: 1 đáy, 2 nắp
  const pos = [], nor = [], uv = [], put = (x, y, z, a, b, c) => { pos.push(x, y, z); nor.push(a, b, c); uv.push((x + z) / 14, (y + z * .5) / 14); };
  const at = i => outline(w - 2 * i, d - 2 * i, Math.max(.05, r - i), notch);
  for (let k = 0; k + 1 < rings.length; k++) {
    const [y0, i0] = rings[k], [y1, i1] = rings[k + 1], A = at(i0), B = at(i1), dy = y1 - y0, di = i1 - i0, l = Math.hypot(dy, di) || 1, h = dy / l, v = di / l;
    A.forEach((a, j) => { const b = B[j], q = [[a[0], y0, a[1], a[2], a[3]], [a[4], y0, a[5], a[6], a[7]], [b[4], y1, b[5], b[6], b[7]], [b[0], y1, b[1], b[2], b[3]]]; for (const e of [0, 1, 2, 0, 2, 3]) { const [x, y, z, nx, nz] = q[e]; put(x, y, z, nx * h, v, nz * h); } });
  }
  const cap = ([y, i], up) => {
    const c = at(i).map(s => new THREE.Vector2(s[0], s[1])).filter((p, j, a) => p.distanceTo(a[(j + 1) % a.length]) > 1e-4);
    for (const f of THREE.ShapeUtils.triangulateShape(c, [])) { let [a, b, e] = f.map(n => c[n]); const s = (b.x - a.x) * (e.y - a.y) - (b.y - a.y) * (e.x - a.x); if (s > 0 === up) [b, e] = [e, b]; for (const p of [a, b, e]) put(p.x, y, p.y, 0, up ? 1 : -1, 0); }
  };
  if (caps & 1) cap(rings[0], false); if (caps & 2) cap(rings.at(-1), true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
const round = (y, r, up = true, K = 5) => Array.from({ length: K + 1 }, (_, k) => { const a = k / K * PI / 2; return up ? [y - r + r * Math.sin(a), r - r * Math.cos(a)] : [y + r - r * Math.cos(a), r - r * Math.sin(a)]; });

// ---------- logo và hình in
export function logo(g, x, y, w, color) { // chữ VEX cách điệu
  const s = w / 100, T = (px, py) => [x + (px - 50) * s, y + (py - 20) * s], poly = a => { g.beginPath(); a.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...T(...p))); g.closePath(); g.fill(); };
  g.fillStyle = color; poly([[0, 13], [9, 13], [21, 33], [30, 13], [38, 13], [24, 40], [17, 40]]);
  g.lineCap = 'round'; g.strokeStyle = color; g.lineWidth = 5.4 * s; for (const [a, b, c] of [[44, 63, 3], [42, 60, 14], [44, 62, 25]]) { g.beginPath(); g.moveTo(...T(a, c)); g.lineTo(...T(b, c)); g.stroke(); }
  g.beginPath(); g.moveTo(...T(44, 3)); g.quadraticCurveTo(...T(39.5, 3.5), ...T(40, 14)); g.quadraticCurveTo(...T(39.5, 24.5), ...T(44, 25)); g.stroke();
  poly([[66, 13], [75, 13], [100, 40], [91, 40]]); poly([[92, 13], [100, 13], [73, 40], [64, 40]]);
}
const decal = (p, w, d, y, draw, px = 20) => { const t = canvasTex(Math.round(w * px), Math.round(d * px), (g, a, b) => { g.clearRect(0, 0, a, b); g.scale(px, px); draw(g); }); t.anisotropy = 8; const m = mesh(p, new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }), 0, y, 0); m.rotation.x = -PI / 2; m.castShadow = false; return m; };
const groove = (g, x, y, w, h, tab) => { for (const [o, c] of [[0, 'rgba(12,14,16,.85)'], [.22, 'rgba(255,255,255,.12)']]) { g.strokeStyle = c; g.lineWidth = .26; g.beginPath(); g.moveTo(x + o, y + o); g.lineTo(x + w + o, y + o); g.lineTo(x + w + o, y + h + o); g.lineTo(x + w / 2 + tab + o, y + h + o); g.lineTo(x + w / 2 + tab - .6 + o, y + h - .9 + o); g.lineTo(x + w / 2 - tab + .6 + o, y + h - .9 + o); g.lineTo(x + w / 2 - tab + o, y + h + o); g.lineTo(x + o, y + h + o); g.closePath(); g.stroke(); } };

// ---------- mặt lưới có lỗ Ø chốt, như các chi tiết nhựa VEX IQ
function lattice(p, w, d, r, y, holes, links, m, deep = 3.4) {
  const o = outline(w, d, r).map(s => new THREE.Vector2(s[0], s[1])), i = outline(w - 2.6, d - 2.6, Math.max(.3, r - 1.3)).map(s => new THREE.Vector2(s[0], s[1]));
  const s = new THREE.Shape(o); s.holes.push(new THREE.Path(i)); const rim = new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }); rim.rotateX(PI / 2); mesh(p, rim, m, 0, y, 0);
  for (const [x, z] of holes) {
    const t = new THREE.LatheGeometry([[2.15, -deep], [2.15, -.25], [2.4, 0], [3.35, 0], [3.35, -deep]].map(a => new THREE.Vector2(...a)), 32); const b = mesh(p, t.toNonIndexed(), m.clone(), x, y - .1, z); b.geometry.computeVertexNormals(); b.material.side = 2;
    const h = mesh(p, new THREE.CircleGeometry(2.2, 28), M.hole, x, y - deep + .15, z); h.rotation.x = -PI / 2;
  }
  for (const [x0, z0, x1, z1] of links) { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), e0 = holes.some(q => q[0] === x0 && q[1] === z0) ? 3 : 0, e1 = holes.some(q => q[0] === x1 && q[1] === z1) ? 3 : 0, l = L - e0 - e1; const b = mesh(p, new THREE.BoxGeometry(l, deep, 1), m, x0 + Math.cos(a) * (e0 + l / 2), y - .3 - deep / 2, z0 + Math.sin(a) * (e0 + l / 2)); b.rotation.y = -a; }
}
const H4 = [[-P / 2, -P / 2], [P / 2, -P / 2], [P / 2, P / 2], [-P / 2, P / 2]];
const NET = (h, e, f) => [...H4.map((a, i) => [...a, ...H4[(i + 1) % 4]]), ...H4.map(a => [...a, 0, 0]), ...H4.flatMap(([x, z]) => [[x, z, Math.sign(x) * e, z * .45], [x, z, x * .45, Math.sign(z) * f]])];

// cổng thông minh: hốc, gờ khoá, chân tiếp xúc. Miệng hướng +Z tại z = d
function port(p, x, y0, h, z, deep, w) {
  mesh(p, new THREE.BoxGeometry(w - .1, .5, deep), M.hole, x, y0 + .2, z - deep / 2);
  mesh(p, rbox(w * .62, 1.4, deep * .6, .3), M.light, x, y0 + 1.1, z - deep * .62);
  for (const s of [-1, 1]) mesh(p, rbox(w * .2, h * .28, deep * .75, .3), M.light, x + s * w * .4, y0 + h - h * .14, z - deep * .55);
  for (let i = 0; i < 6; i++) mesh(p, new THREE.BoxGeometry(.55, .5, deep * .4), M.gold, x + (i - 2.5) * w * .115, y0 + h * .62, z - deep * .72);
}
export function plug(p) { // đầu cáp, đầu cắm hướng −Z, dây ra +Z
  mesh(p, rbox(9.4, 8.4, 11, .8), M.white, 0, 0, -3); mesh(p, rbox(10.4, 9.4, 4, 1), M.white, 0, 0, 3.6); mesh(p, rbox(4.6, 1.2, 9, .5), M.white, 0, 5, -1); mesh(p, rbox(7, 5.4, 5, 1.6), M.cable, 0, 0, 7.4);
}
export function cable(p, A, da, B, db, floor = 2.6) { // A, B: Vector3 miệng cổng; da, db hướng ra
  for (const [q, d] of [[A, da], [B, db]]) { const g = new THREE.Group(); plug(g); g.position.copy(q); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); if (Math.abs(d.y) < .5) g.up.set(0, 1, 0), g.lookAt(q.clone().add(d)); p.add(g); }
  const a = A.clone().addScaledVector(da, 9), b = B.clone().addScaledVector(db, 9), n = A.distanceTo(B), k = Math.min(34, n * .3), a2 = a.clone().addScaledVector(da, k), b2 = b.clone().addScaledVector(db, k); a2.y = Math.max(floor, a2.y * .4); b2.y = Math.max(floor, b2.y * .3);
  const mid = a2.clone().lerp(b2, .5); mid.y = floor; const c = new THREE.CatmullRomCurve3([a, a.clone().addScaledVector(da, 5), a2, mid, b2, b.clone().addScaledVector(db, 5), b], false, 'centripetal');
  const pts = c.getPoints(70); pts.forEach(q => { q.y = Math.max(floor, q.y); }); return mesh(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, 2.5, 14), M.cable);
}

// ---------- vỏ chung 25,2 mm của Touch LED, quang, khoảng cách
const W = 25.2, RR = 5.6;
function shell(g, body, h) {
  const n = [{ side: 0, s: 0, w: 12, d: 13 }];
  mesh(g, loft(W, W, RR, [...round(0, 1, false), [4, 0]], null, 1), M.dark); mesh(g, loft(W, W, RR, [[4, 0], [7, 0]], n, 3), M.dark);
  mesh(g, loft(W, W, RR, [[7, 0], [17, 0]], n, 0), body); mesh(g, loft(W, W, RR, [[17, 0], [h, 0]], null, 1), body); port(g, 0, 4, 13, W / 2, 13, 12);
  const back = new THREE.Group(); back.rotation.x = PI; g.add(back); lattice(back, W - .6, W - .6, RR, .5, [...H4, [0, 0]], NET(0, W / 2 - 1, W / 2 - 1), M.dark, .8);
  g.userData.port = [new THREE.Vector3(0, 10.4, W / 2), new THREE.Vector3(0, 0, 1)];
}
function facePlate(g, h, w = W, d = W) { mesh(g, loft(w, d, RR, [[h - 1.4, 0], ...round(h, 1.1)], null, 2), M.light); mesh(g, loft(w - 3, d - 3, RR - 1.2, [[h - .4, 0], ...round(h + .35, .35)], null, 2), M.face); }

export function touchLED() {
  const g = new THREE.Group(), h = 20; shell(g, M.pale, h);
  const glow = new THREE.MeshPhysicalMaterial({ color: 0xf6f7f7, roughness: .34, emissive: 0xffffff, emissiveIntensity: 0, clearcoat: .3 });
  mesh(g, loft(W + .1, W + .1, RR, [[h, 0], [h + 4, 0], [h + 8.6, 1.7], [h + 9.4, 2.3]], null, 2), glow);
  const top = mesh(g, loft(W - 4.4, W - 4.4, RR - 1.4, [[h + 9.3, 0], ...round(h + 9.9, .4)], null, 2), M.dark); decal(g, 20, 20, h + 9.96, c => logo(c, 10, 10, 17, '#f6f7f7'));
  const light = new THREE.PointLight(0xffffff, 0, 30, 1.6); light.position.y = h + 16; g.add(light);
  Object.assign(g.userData, { glow, light, top, size: h + 10 }); return g;
}
export function optical() {
  const g = new THREE.Group(), h = 28.6; shell(g, M.light, h - 1.4); facePlate(g, h);
  decal(g, 22, 22, h + .4, c => { groove(c, 4.2, 6.6, 13.6, 12.2, 2.6); logo(c, 11, 13.2, 9.5, '#1a8fe3'); });
  mesh(g, loft(15.4, 7, 2.6, [[h + .2, 0], ...round(h + .9, .5)], null, 2), M.face, 0, 0, -6);
  const win = new THREE.MeshPhysicalMaterial({ color: 0xe4e8ea, roughness: .16, emissive: 0xffffff, emissiveIntensity: 0, clearcoat: 1 }); mesh(g, loft(12.4, 4.2, 1.7, [[h + .5, 0], ...round(h + 1.05, .2)], null, 2), win, 0, 0, -6);
  Object.assign(g.userData, { win, eye: new THREE.Vector3(0, h + 1, -6), size: h }); return g;
}
export function distance() {
  const g = new THREE.Group(), h = 28.6; shell(g, M.light, h - 1.4); facePlate(g, h);
  decal(g, 22, 22, h + .4, c => { groove(c, 4.2, 6.6, 13.6, 12.2, 2.6); logo(c, 11, 14, 9.5, '#1a8fe3'); });
  mesh(g, loft(10.6, 8, 2, [[h + .2, 0], ...round(h + 1.3, .5)], null, 2), M.face, 0, 0, -5.4); mesh(g, loft(7.6, 5.4, 1.3, [[h + 1.1, 0], [h + 1.36, 0]], null, 2), M.black, 0, 0, -5.4);
  const win = new THREE.MeshPhysicalMaterial({ color: 0xf0f3f4, roughness: .1, emissive: 0xff4030, emissiveIntensity: .12, clearcoat: 1 }); mesh(g, loft(5, 3.4, .8, [[h + 1.2, 0], [h + 1.45, 0]], null, 2), win, 0, 0, -5.4);
  Object.assign(g.userData, { win, eye: new THREE.Vector3(0, h + 1.5, -5.4), size: h }); return g;
}
export function aiVision() {
  const g = new THREE.Group(), w = 50.6, d = 37.9, h = 28, n = [{ side: 2, s: -11, w: 12, d: 12 }, { side: 2, s: 11, w: 12, d: 12 }];
  mesh(g, loft(w, d, RR, [...round(0, 1, false), [3.6, 0]], null, 1), M.dark); mesh(g, loft(w, d, RR, [[3.6, 0], [7, 0]], n, 3), M.dark); mesh(g, loft(w, d, RR, [[7, 0], [16, 0]], n, 0), M.light); mesh(g, loft(w, d, RR, [[16, 0], [h - 1.4, 0]], null, 1), M.light); facePlate(g, h, w, d);
  for (const x of [-11, 11]) { const q = new THREE.Group(); q.rotation.y = PI; g.add(q); port(q, x, 3.6, 12.4, d / 2, 12, 12); }
  decal(g, 46, 34, h + .4, c => { groove(c, 5, 6, 36, 22.5, 4); logo(c, 23, 23.5, 15, '#c9ced1'); });
  mesh(g, loft(21, 14, 3, [[h + .2, 0], ...round(h + 1, .6)], null, 2), M.face, 0, 0, -6.5); mesh(g, loft(14.5, 11.5, 2.4, [[h + .9, 0], ...round(h + 1.7, .5)], null, 2), M.face, 0, 0, -6.5);
  const ring = mesh(g, new THREE.TorusGeometry(4.4, .75, 14, 48), M.black, 0, h + 1.75, -6.5); ring.rotation.x = PI / 2; mesh(g, cyl(4.2, .5), M.hole, 0, h + 1.55, -6.5);
  const lens = mesh(g, new THREE.SphereGeometry(4.6, 40, 16, 0, 7, 0, .72), new THREE.MeshPhysicalMaterial({ color: 0x0a0d1a, roughness: .02, clearcoat: 1, iridescence: .9, iridescenceIOR: 1.7, envMapIntensity: 1.6 }), 0, h - 1.7, -6.5); lens.castShadow = false;
  const side = decal(g, 24, 12, 0, c => { c.fillStyle = '#33393d'; c.font = '900 7.6px Rockwell,"Roboto Slab",Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('AI', 7.4, 6.2); c.beginPath(); c.moveTo(13.6, 6); c.quadraticCurveTo(17.6, 1.2, 21.6, 6); c.quadraticCurveTo(17.6, 10.8, 13.6, 6); c.fill(); c.fillStyle = '#9fa4a6'; c.beginPath(); c.arc(17.6, 6, 1.95, 0, 7); c.fill(); c.fillStyle = '#33393d'; c.beginPath(); c.arc(17.6, 6, 1.1, 0, 7); c.fill(); });
  side.rotation.set(0, 0, 0); side.position.set(0, 17.5, d / 2 + .06);
  const usb = new THREE.Group(); usb.position.set(w / 2, 15, 0); usb.rotation.y = PI / 2; g.add(usb); mesh(usb, rbox(11, 5, 1, 2.4), M.dark); mesh(usb, rbox(9, 3.2, 1.2, 1.5), M.steel, 0, 0, .1); mesh(usb, rbox(8.2, 2.4, 1.4, 1.1), M.hole, 0, 0, .12); mesh(usb, new THREE.BoxGeometry(6, .7, .3), M.black, 0, 0, .75);
  g.userData.port = [new THREE.Vector3(-11, 9.8, -d / 2), new THREE.Vector3(0, 0, -1)]; g.userData.eye = new THREE.Vector3(0, h + 2, -6.5); g.userData.size = h; return g;
}
export function bumper() {
  const g = new THREE.Group(), n = [{ side: 0, s: 0, w: 11.5, d: 11 }], bw = 23.4, L = 4 * P - .4, D = 2 * P - .2;
  const nb = [{ side: 1, s: 0, w: 2.2, d: 1.5 }, { side: 3, s: 0, w: 2.2, d: 1.5 }]; mesh(g, loft(L, D, 6, [...round(0, .7, false)], null, 1), M.dark); mesh(g, loft(L, D, 6, [[.7, 0], [7.2, 0]], nb, 2), M.dark);
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.x = s * 1.5 * P; g.add(e); // hai đầu đế có lỗ chốt
    const rim = new THREE.Group(); g.add(rim); lattice(e, 12.2, D, 5.6, 10.6, [[0, -P / 2], [0, P / 2]], [[0, -P / 2, -s * 5.4, 0], [0, P / 2, -s * 5.4, 0], [0, -P / 2, s * 5, -1.8], [0, P / 2, s * 5, 1.8], [0, -P / 2, 0, -D / 2 + 1], [0, P / 2, 0, D / 2 - 1]], M.dark, 3.5); }
  mesh(g, loft(bw + 2, D, 5.4, [[7.2, 0], [10.6, 0]], n, 2), M.dark);
  mesh(g, loft(bw, bw, 5, [[10.4, 0], [21, 0]], n, 0), M.white); mesh(g, loft(bw, bw, 5, [[21, 0], [25, 0]], null, 3), M.white); port(g, 0, 10, 11, bw / 2, 11, 11.5);
  const cap = new THREE.Group(); cap.position.y = 24.4; g.add(cap); mesh(cap, loft(bw + 1.4, bw + 1.4, 5.6, [[0, .5], [.5, 0], [8, .55]], null, 1), M.dark); mesh(cap, loft(bw + .3, bw + .3, 5, [[4.6, 0], [4.7, 0]], null, 2), M.dark);
  lattice(cap, bw + .3, bw + .3, 5, 8, [...H4, [0, 0]], NET(0, bw / 2 - .5, bw / 2 - .5), M.dark, 3.4); mesh(g, loft(bw - 2, bw - 2, 4, [[24, 0], [26, 0]], null, 0), M.black);
  g.userData.port = [new THREE.Vector3(0, 15.4, bw / 2), new THREE.Vector3(0, 0, 1)]; g.userData.cap = cap; g.userData.size = 32; return g;
}

// ---------- Brain thế hệ 2
export function brain(screenCanvas) {
  const g = new THREE.Group(), w = 101.4, d = 76, n = []; for (const side of [0, 2]) for (let i = 0; i < 6; i++) n.push({ side, s: (i - 2.5) * 14, w: 10.4, d: 11 });
  mesh(g, loft(w - 1, d - 2, 6, [[3, 0], [13, 0]], null, 1), M.dark); mesh(g, rbox(w + 9, 11, d - 26, 3), M.black, 0, 6.6, 0); // đế và pin
  for (const s of [-1, 1]) { const f = new THREE.Group(); f.position.set(0, 7.6, s * (d / 2 - 1)); f.rotation.x = s * PI / 2; g.add(f); lattice(f, w - 4, 11.4, 4, .8, Array.from({ length: 7 }, (_, i) => [(i - 3) * P, 0]), Array.from({ length: 7 }, (_, i) => [(i - 3) * P, 0]).flatMap(([x]) => [[x, 0, x + P / 2, 5], [x, 0, x - P / 2, -5]]), M.dark, 1.6); }
  mesh(g, loft(w, d, 7, [...round(13, .8, false), [19, 0]], null, 1), M.light); mesh(g, loft(w, d, 7, [[19, 0], [30, 0]], n, 3), M.light); mesh(g, loft(w, d, 7, [[30, 0], [36, 0], ...round(38, 1.6)], null, 2), M.light);
  for (const s of [0, 1]) { const q = new THREE.Group(); q.rotation.y = s * PI; g.add(q); for (let i = 0; i < 6; i++) port(q, (i - 2.5) * 14, 19, 11, d / 2, 11, 10.4); }
  mesh(g, loft(w - 4, d - 4, 5.6, [[37.6, 0], ...round(38.5, .5)], null, 2), M.face);
  decal(g, w - 6, d - 6, 38.56, c => {
    const X = (w - 6) / 2, Y = (d - 6) / 2; c.fillStyle = '#c4c9cc'; c.font = '700 3.4px "Be Vietnam Pro",Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 12; i++) c.fillText(i + 1, X + (i % 6 - 2.5) * 14, Y + (i < 6 ? -33 : 33.4));
    c.lineWidth = .28; for (const [o, k] of [[0, 'rgba(10,12,14,.75)'], [.25, 'rgba(255,255,255,.1)']]) { c.strokeStyle = k; c.strokeRect(X - 45 + o, Y - 29.5 + o, 90, 59); for (const [x, z, a, b, r] of [[0, 0, 41, 34, 3], [-29.3, 0, 10, 33.6, 3.4], [29.3, 0, 10, 33.6, 3.4]]) { c.beginPath(); c.roundRect(X + x - a / 2 + o, Y + z - b / 2 + o, a, b, r); c.stroke(); } }
    logo(c, X, Y + 23.6, 26, '#1a8fe3'); c.strokeStyle = '#14171a'; c.lineWidth = .75; c.lineCap = 'round'; for (const z of [-1.9, 0, 1.9]) { c.beginPath(); c.moveTo(X - 32, Y + z); c.lineTo(X - 26.6, Y + z); c.stroke(); }
  }, 18);
  mesh(g, rbox(39.4, 1.2, 32.4, .6), M.black, 0, 38.3, 0);
  const tex = new THREE.CanvasTexture(screenCanvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const scr = mesh(g, new THREE.PlaneGeometry(37.7, 30.6), new THREE.MeshPhysicalMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .55, roughness: .16, clearcoat: .6 }), 0, 38.95, 0); scr.rotation.x = -PI / 2; scr.castShadow = false;
  const btn = {}; for (const [k, x, z] of [['prev', -29.3, -9.8], ['next', -29.3, 9.8], ['check', 29.3, -9.8], ['x', 29.3, 9.8]]) {
    const b = new THREE.Group(); b.position.set(x, 38.6, z); g.add(b); mesh(b, rbox(6.3, 2.4, 10.4, .7), M.black, 0, .5, 0); btn[k] = b;
    decal(b, 5, 5, 1.74, c => { c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = .7; c.lineCap = c.lineJoin = 'round'; c.beginPath(); if (k === 'prev' || k === 'next') { const s = k === 'prev' ? -1 : 1; c.moveTo(2.5 + s * 1.2, 2.5); c.lineTo(2.5 - s, 1.2); c.lineTo(2.5 - s, 3.8); c.closePath(); c.fill(); } else if (k === 'check') { c.moveTo(1.3, 2.7); c.lineTo(2.2, 3.7); c.lineTo(3.8, 1.2); c.stroke(); } else { c.moveTo(1.4, 1.4); c.lineTo(3.6, 3.6); c.moveTo(3.6, 1.4); c.lineTo(1.4, 3.6); c.stroke(); } }, 48);
  }
  mesh(g, rbox(6.6, 1, 2.2, .5), new THREE.MeshStandardMaterial({ color: 0x9bffb0, emissive: 0x35ff5e, emissiveIntensity: 1.6 }), 29.3, 38.7, 0);
  const u = new THREE.Group(); u.position.set(-w / 2, 24, 8); u.rotation.y = -PI / 2; g.add(u); mesh(u, rbox(9.6, 3.6, 1, 1.7), M.steel); mesh(u, rbox(8.4, 2.4, 1.3, 1.1), M.hole); mesh(u, rbox(12, .9, 1.2, .3), M.hole, -26, 2, 0);
  for (let i = 0; i < 4; i++) mesh(g, cyl(.8, .5, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .8 }), -w / 2 - 4.5, 7, (i - 1.5) * 4).rotation.z = PI / 2;
  Object.assign(g.userData, { tex, btn, scr }); g.userData.portAt = i => i <= 6 ? [new THREE.Vector3((i - 3.5) * 14, 24.4, -d / 2), new THREE.Vector3(0, 0, -1)] : [new THREE.Vector3((i - 9.5) * 14, 24.4, d / 2), new THREE.Vector3(0, 0, 1)];
  return g;
}

// ---------- vật mẫu
export function cube(size, color) {
  const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color, roughness: .45, clearcoat: .15 }); mesh(g, rbox(size, size, size, size * .09), m, 0, size / 2, 0);
  const dk = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(.35), roughness: .8 }), q = size / 2 + .06, c = new THREE.CircleGeometry(size * .036, 20);
  for (const [nx, ny, nz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) { const h = new THREE.Mesh(c, dk), s = size * .13, n = new THREE.Vector3(nx, ny, nz), u = ny ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), v = n.clone().cross(u); h.position.copy(n).multiplyScalar(q).addScaledVector(u, a * s).addScaledVector(v, b * s); h.position.y += size / 2; h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); g.add(h); }
  g.userData.mat = m; g.userData.dots = dk; return g;
}
export function ball(r, color) { const g = new THREE.Group(); mesh(g, new THREE.IcosahedronGeometry(r, 1), new THREE.MeshPhysicalMaterial({ color, roughness: .42, flatShading: true, clearcoat: .15 }), 0, r * .97, 0); return g; }
export function ring(R, color) { // vòng nhựa nhiều cạnh, dựng nghiêng trên giá nhỏ
  const g = new THREE.Group(), t = R * .2, q = new THREE.Group(); q.position.y = R; q.rotation.y = PI / 2; g.add(q); mesh(q, new THREE.TorusGeometry(R - t, t, 8, 20).toNonIndexed(), new THREE.MeshPhysicalMaterial({ color, roughness: .42, flatShading: true })); mesh(g, rbox(26, 7, 26, 2), M.dark, 0, 3.5, 0); return g;
}
const TAG = { 0: ['100/000/101', '010', '011', '100', '110'], 9: ['000/101/101', '000', '101', '000', '000'], 3: ['110/111/011', '011', '000', '011', '010'] }; // 9 ô trong; bit ngoài: trên, trái, phải, dưới
export function tag(id, size = 74) {
  const g = new THREE.Group(), t = canvasTex(512, 512, (c, w) => {
    c.fillStyle = '#efebe2'; c.fillRect(0, 0, w, w); const u = w / 12, o = u * 1.5, f = (r, k) => c.fillRect(o + k * u, o + r * u, u + .6, u + .6); c.fillStyle = '#141414';
    for (let i = 1; i < 8; i++) for (const [r, k] of [[1, i], [7, i], [i, 1], [i, 7]]) f(r, k);
    const [q, a, b, e, d] = TAG[id]; q.split('/').forEach((s, r) => [...s].forEach((v, k) => +v && f(r + 3, k + 3))); [...a].forEach((v, i) => +v && f(0, i + 3)); [...b].forEach((v, i) => +v && f(i + 3, 0)); [...e].forEach((v, i) => +v && f(i + 3, 8)); [...d].forEach((v, i) => +v && f(8, i + 3));
    c.font = '700 44px Arial'; c.textAlign = 'left'; c.fillText(id, 14, 48);
  });
  mesh(g, rbox(2.4, size, size, .8), new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: .7 }), 0, size / 2 + 2, 0); const f = mesh(g, new THREE.PlaneGeometry(size - 1, size - 1), new THREE.MeshStandardMaterial({ map: t, roughness: .7 }), -1.24, size / 2 + 2, 0); f.rotation.y = -PI / 2; mesh(g, rbox(22, 5, 34, 1.5), M.dark, 0, 2.5, 0); g.userData.face = f; return g;
}
