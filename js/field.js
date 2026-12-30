// Một sân thi đấu 1181 × 1143 mm cùng toàn bộ quân. Mọi mesh dựng bằng mm, nhóm cha thu nhỏ 1/100.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, biohazard } from './textures.js';
import * as R from './rules.js';

export const COLORS = { red: 0xc4211f, yellow: 0xf0d318, green: 0x2a8c35 };
const M = {};
function materials() {
  if (M.tape) return M;
  M.tape = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: .42 });
  M.lab = new THREE.MeshStandardMaterial({ color: 0x9d9d9b, roughness: .55 });
  M.black = new THREE.MeshPhysicalMaterial({ color: 0x111112, roughness: .5, clearcoat: .25, clearcoatRoughness: .4 });
  M.kit = new THREE.MeshStandardMaterial({ color: 0xf1ebdd, roughness: .6 });
  M.cross = new THREE.MeshStandardMaterial({ color: 0xc7201f, roughness: .5 });
  const emblem = canvasTex(256, 256, (g, w) => { g.clearRect(0, 0, w, w); biohazard(g, 128, 122, 104, '#f3f1ea', '#131314'); });
  M.emblem = new THREE.MeshStandardMaterial({ map: emblem, transparent: true, alphaTest: .02, roughness: .5 });
  for (const c in COLORS) M[c] = new THREE.MeshPhysicalMaterial({ color: COLORS[c], roughness: .42, clearcoat: .5, clearcoatRoughness: .25 });
  return M;
}
const shade = o => (o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }), o);

function bevelCyl(r, h, b, seg = 48) { // trụ vát mép
  const p = [[0, 0], [r - b, 0], [r, b], [r, h - b], [r - b, h], [0, h]].map(a => new THREE.Vector2(...a));
  const g = new THREE.LatheGeometry(p, seg).toNonIndexed(); g.computeVertexNormals();
  // giữ thân trụ mượt: pháp tuyến hướng tâm cho mặt bên
  const P = g.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) if (Math.abs(N.getY(i)) < .3) { const l = Math.hypot(P.getX(i), P.getZ(i)); N.setXYZ(i, P.getX(i) / l, 0, P.getZ(i) / l); }
  return g;
}
const emblemPlane = s => new THREE.Mesh(new THREE.PlaneGeometry(s, s), materials().emblem);

function buildItem(type, opt) {
  const m = materials(), g = new THREE.Group();
  if (type === 'sample') {
    g.add(new THREE.Mesh(bevelCyl(28, 5, .7, 64), m.black));
    const e = emblemPlane(38); e.rotation.x = -Math.PI / 2; e.position.y = 5.15; g.add(e);
  } else if (type === 'kit') {
    const b = new THREE.Mesh(new RoundedBoxGeometry(25, 20, 25, 3, 1.1), m.kit); b.position.y = 10; g.add(b);
    for (const [w, d] of [[20, 5], [5, 20]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(w, .5, d), m.cross); c.position.y = 20; g.add(c); }
  } else if (type === 'patient') {
    g.add(new THREE.Mesh(bevelCyl(10, 20, .7), m[opt.color]));
  } else if (type === 'beam') {
    const inner = new THREE.Group();
    inner.add(new THREE.Mesh(new RoundedBoxGeometry(opt.len, 60, 20, 3, 1.2), m.black));
    for (const s of [1, -1]) { const e = emblemPlane(34); e.position.z = 10.12 * s; if (s < 0) e.rotation.y = Math.PI; inner.add(e); }
    g.add(inner); g.userData.inner = inner;
  }
  return shade(g);
}

export class Field {
  constructor(team, whiteboard) {
    this.team = team;
    const root = this.root = new THREE.Group();
    root.scale.setScalar(.01);
    if (team === 'B') root.rotation.y = Math.PI;
    const m = materials();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(R.W, R.L), whiteboard);
    floor.rotation.x = -Math.PI / 2; this.put(floor, R.W / 2, R.L / 2, 0); floor.receiveShadow = true; root.add(floor);
    for (const [x0, y0, x1, y1] of R.TAPES) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .4, y1 - y0), m.tape);
      this.put(t, (x0 + x1) / 2, (y0 + y1) / 2, .1); t.receiveShadow = true; root.add(t);
    }
    for (const [x, y] of R.SPOTS) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, .3, 32), m.tape);
      this.put(s, x, y, .1); s.receiveShadow = true; root.add(s);
    }
    // phòng xét nghiệm: tấm 345 × 150 × 3 mm, ba lỗ Ø60
    const sh = new THREE.Shape(); sh.moveTo(-171.5, -75); sh.lineTo(171.5, -75); sh.lineTo(171.5, 75); sh.lineTo(-171.5, 75); sh.closePath();
    for (const x of [-100, 0, 100]) sh.holes.push(new THREE.Path().absarc(x, 0, 30, 0, Math.PI * 2, true));
    const lab = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: true, bevelSize: .2, bevelThickness: .2, bevelSegments: 1, curveSegments: 48 }), m.lab);
    lab.rotation.x = -Math.PI / 2; this.put(lab, 471.5, 1106, .2); shade(lab); root.add(lab);

    this.items = [];
    const add = (type, opt = {}) => {
      const it = { type, x: 0, y: 0, h: 0, rot: 0, holder: null, ...opt, mesh: buildItem(type, opt), field: this };
      it.r = type === 'sample' ? 28 : type === 'kit' ? 13 : type === 'patient' ? 10 : 0;
      it.top = type === 'sample' ? 5 : type === 'beam' ? 60 : 20;
      it.mesh.traverse(o => { o.userData.item = it; });
      root.add(it.mesh); this.items.push(it);
    };
    for (let i = 0; i < 3; i++) add('sample');
    add('beam', { len: 280, name: 'Thanh chắn dài' }); add('beam', { len: 250, name: 'Thanh chắn ngắn' });
    for (let i = 0; i < 10; i++) add('kit');
    for (const c of ['red', 'yellow', 'green']) for (let i = 0; i < 4; i++) add('patient', { color: c });
  }
  put(o, x, y, h) { o.position.set(x - R.W / 2, h, y); }
  of(t) { return this.items.filter(i => i.type === t); }

  setup({ colors, samples, known }) { this.known = known; // vị trí xuất phát như hình trong rulebook (trang 13)
    for (const it of this.items) Object.assign(it, { h: 0, rot: 0, holder: null, flat: it.type === 'beam' });
    this.of('sample').forEach((s, i) => { [s.x, s.y] = samples[i]; });
    this.of('kit').forEach((k, i) => { k.x = 884 + (i % 5) * 45.5; k.y = i < 5 ? 938 : 984; });
    const [big, small] = this.of('beam');
    big.x = 959; big.y = 1054; small.x = 974; small.y = 1131;
    const pool = { red: [], yellow: [], green: [] };
    this.of('patient').forEach(p => pool[p.color].push(p));
    R.SPOTS.forEach(([x, y], i) => { const p = pool[colors[i]].pop(); p.x = x; p.y = y; });
    this.sync();
  }
  ideal() { // cách xếp đạt điểm tối đa
    for (const it of this.items) Object.assign(it, { h: 0, rot: 0, holder: null, flat: false });
    this.of('sample').forEach((s, i) => { [s.x, s.y] = R.SLOTS[i]; });
    const [big, small] = this.of('beam');
    big.x = 140; big.y = 921; small.x = 270; small.y = 1056; small.rot = Math.PI / 2;
    this.of('kit').forEach((k, i) => { k.y = 80; k.x = i < 6 ? 496.5 + i * 30 : i < 8 ? 130 + (i - 6) * 40 : 973 + (i - 8) * 40; });
    const n = { red: 0, yellow: 0, green: 0 };
    this.of('patient').forEach(p => {
      const i = n[p.color]++; p.y = 135;
      if (p.color === 'red') p.x = 511.5 + i * 40;
      if (p.color === 'yellow') p.x = i < 2 ? 125 + i * 50 : 968 + (i - 2) * 50;
      if (p.color === 'green') { p.x = 840 + i * 40; p.y = 1000; }
    });
    this.sync();
  }
  settle(it) { // cao độ khi thả xuống sân: nằm lên tấm phòng xét nghiệm hay lọt lỗ
    it.h = 0;
    const z = R.ZONES.LAB;
    if (it.type !== 'beam' && it.x + it.r > z.x0 && it.x - it.r < z.x1 && it.y + it.r > z.y0 && !(it.r <= 28 && R.SLOTS.some(s => Math.hypot(it.x - s[0], it.y - s[1]) <= 30 - it.r))) it.h = 3;
  }
  clamp(it) {
    if (it.type === 'beam') {
      const c = R.corners(R.beamBox(it)), xs = c.map(p => p[0]), ys = c.map(p => p[1]);
      it.x += Math.max(0, -Math.min(...xs)) - Math.max(0, Math.max(...xs) - R.W);
      it.y += Math.max(0, R.YMIN - Math.min(...ys)) - Math.max(0, Math.max(...ys) - R.L);
    } else {
      it.x = Math.min(R.W - it.r, Math.max(it.r, it.x));
      it.y = Math.min(R.L - it.r, Math.max(R.YMIN + it.r, it.y));
    }
  }
  free(it, x, y, r = it.r) { // vị trí (x,y) có trống không?
    return this.items.every(o => {
      if (o === it || o.holder) return true;
      if (o.type !== 'beam') return Math.hypot(o.x - x, o.y - y) >= o.r + r;
      return !R.sat(R.beamBox(o), R.obb(x, y, 0, r, r));
    });
  }
  sync() {
    for (const it of this.items) {
      this.put(it.mesh, it.x, it.y, it.h);
      it.mesh.rotation.y = -it.rot;
      if (it.type === 'beam') {
        const i = it.mesh.userData.inner;
        i.rotation.x = it.flat ? -Math.PI / 2 : 0; i.position.y = it.flat ? 10 : 30;
      }
    }
  }
}
