// Robot vi sai 200 × 150 mm với tay hút chân không 2 khớp, khay chở quân và 2 kẹp thanh chắn bên hông.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex } from './textures.js';
import * as R from './rules.js';

const HL = 100, HW = 75, DECK = 72, TURRET = 60, SHOULDER = 100, L1 = 112, L2 = 122, WRIST = 42;
const ease = t => t * t * (3 - 2 * t), PI = Math.PI;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const START = { x: 741, y: 1041, th: 0 };
export const REACH = [55, 195], AIM = 150;

export class Robot {
  constructor(field, name, color) {
    this.field = field; this.name = name;
    this.g = new THREE.Group(); field.root.add(this.g);
    this.build(color); this.reset();
  }
  build(color) {
    const std = (c, r = .45, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const shell = new THREE.MeshPhysicalMaterial({ color: 0xf4f5f6, roughness: .32, clearcoat: .7, clearcoatRoughness: .15 });
    const accent = new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: .8, clearcoatRoughness: .15 });
    const dark = std(0x1b1d20, .6), rubber = std(0x141415, .85), alu = std(0xc3c7cb, .32, .9), glow = new THREE.MeshStandardMaterial({ color: 0x0c2a33, emissive: 0x39d3ff, emissiveIntensity: 2.4 });
    const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
    const rbox = (w, h, d, r = 3) => new RoundedBoxGeometry(w, h, d, 4, r), cyl = (r, h, n = 32, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
    const g = this.g;
    add(g, rbox(112, 18, 192, 4), dark, 0, 23);                 // gầm
    add(g, rbox(116, 30, 198, 9), shell, 0, 44);                // vỏ
    add(g, rbox(118, 6, 199, 3), accent, 0, 38);                // dải màu đội
    add(g, rbox(148, 6, 196, 3), dark, 0, DECK - 6 + 2.5);      // mặt khay
    add(g, rbox(140, 1.4, 118, .6), alu, 0, DECK - .8, 34);
    for (const x of [-71, 71]) add(g, rbox(3, 9, 118, 1.2), accent, x, DECK + 3, 34); // gờ khay
    add(g, rbox(142, 9, 3, 1.2), accent, 0, DECK + 3, 95);
    this.wheels = [];
    for (const s of [-1, 1]) for (const z of [-62, 62]) {
      const w = new THREE.Group(); w.position.set(s * 65, 31, z); g.add(w);
      const tyre = add(w, new THREE.TorusGeometry(24, 7, 14, 40), rubber); tyre.rotation.y = PI / 2; tyre.scale.z = 1.25;
      add(w, cyl(23, 11, 40), alu).rotation.z = PI / 2;
      for (let i = 0; i < 6; i++) { const b = add(w, rbox(13, 5, 17, 1.5), dark); const a = i * PI / 3; b.position.set(0, Math.cos(a) * 12.5, Math.sin(a) * 12.5); b.rotation.x = a + PI / 2; }
      add(w, cyl(5, 15, 20), accent).rotation.z = PI / 2;
      this.wheels.push(w);
    }
    // mặt trước: màn hình, camera, cảm biến
    const face = canvasTex(512, 160, (c, w, h) => {
      c.fillStyle = '#071318'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#62e4ff';
      for (const x of [150, 362]) { c.beginPath(); c.roundRect(x - 26, 38, 52, 62, 26); c.fill(); }
      c.lineWidth = 9; c.strokeStyle = '#62e4ff'; c.lineCap = 'round'; c.beginPath(); c.arc(256, 78, 34, .5, PI - .5); c.stroke();
    });
    const fm = new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: .15 });
    add(g, rbox(84, 26, 4, 2), dark, 0, 47, -98.5);
    const scr = add(g, new THREE.PlaneGeometry(76, 22), fm, 0, 47, -100.7); scr.rotation.y = PI;
    for (const x of [-50, 50]) { const l = add(g, cyl(5, 4, 24), glow, x, 47, -98.5); l.rotation.x = PI / 2; }
    // bảng tên + chữ thập hai bên và phía sau
    const plate = (w, h, draw) => new THREE.MeshStandardMaterial({ map: canvasTex(w, h, draw), roughness: .4 });
    const hex = '#' + new THREE.Color(color).getHexString();
    const nm = plate(512, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = hex; c.fillRect(0, 0, 128, h); c.fillStyle = '#fff'; c.fillRect(50, 24, 28, 80); c.fillRect(24, 50, 80, 28); c.fillStyle = '#15181c'; c.font = '700 74px "Be Vietnam Pro",Arial,sans-serif'; c.textBaseline = 'middle'; c.fillText(this.name, 152, 68, 345); });
    add(g, new THREE.PlaneGeometry(88, 22), nm, 0, 47, 99.3);
    for (const s of [-1, 1]) { const p = add(g, new THREE.PlaneGeometry(56, 14), nm, s * 58.4, 50, 0); p.rotation.y = s * PI / 2; }
    // nút dừng khẩn cấp, giá mẫu, đèn trạng thái
    add(g, cyl(13, 6), std(0xf2c200, .5), 46, DECK + 3, -12); add(g, cyl(8, 6, 32, 9.5), std(0xd01818, .35), 46, DECK + 9, -12);
    add(g, cyl(29.5, 2, 48), dark, -40, DECK + 1, -10);
    this.lamp = add(g, cyl(3.5, 12, 20), new THREE.MeshStandardMaterial({ color: 0x113311, emissive: 0x3dff6a, emissiveIntensity: 2 }), 66, DECK + 6, -40);
    // kẹp thanh chắn
    for (const s of [-1, 1]) for (const z of [-34, 34]) { add(g, rbox(5, 8, 16, 1.5), alu, s * 74, DECK - 2, z); }
    // tay máy
    this.turret = new THREE.Group(); this.turret.position.set(0, 0, -TURRET); g.add(this.turret);
    add(this.turret, cyl(23, 8, 40), dark, 0, DECK + 4); add(this.turret, cyl(18, 14, 40), accent, 0, DECK + 14);
    for (const x of [-13, 13]) add(this.turret, rbox(4, 28, 24, 2), alu, x, SHOULDER - 5);
    const servo = (p, z = 0) => { add(p, cyl(11, 24, 32), dark, 0, 0, z).rotation.z = PI / 2; add(p, cyl(6, 32, 24), alu, 0, 0, z).rotation.z = PI / 2; };
    const link = (len, w) => { const a = new THREE.Group(); this.turret.add(a); servo(a); for (const x of [-w, w]) add(a, rbox(4, len + 14, 15, 2), shell, x, len / 2); add(a, rbox(w * 2, len * .45, 8, 2), accent, 0, len / 2); return a; };
    this.up = link(L1, 9); this.fore = link(L2, 13.5);
    this.wrist = new THREE.Group(); this.turret.add(this.wrist); servo(this.wrist);
    add(this.wrist, rbox(16, 18, 16, 3), shell, 0, -13); add(this.wrist, cyl(3, 14, 16), alu, 0, -26);
    for (let i = 0; i < 3; i++) add(this.wrist, cyl(8.5 - i * .6, 3, 24, 6), rubber, 0, -WRIST + 2 + i * 3.4);
    // vòng ngắm (chế độ tự lái)
    this.aim = new THREE.Mesh(new THREE.RingGeometry(13, 16, 40), new THREE.MeshBasicMaterial({ color: 0xe0202c, transparent: true, opacity: .9, depthWrite: false }));
    this.aim.rotation.x = -PI / 2; this.aim.position.set(0, 4, -TURRET - AIM); this.aim.visible = false; g.add(this.aim);
  }
  reset() {
    Object.assign(this, { x: START.x, y: START.y, th: START.th, v: 0, w: 0, roll: [0, 0], arm: { yaw: 0, d: 72, h: 122 }, grip: null, tray: { kit: Array(10).fill(null), patient: Array(12).fill(null), sample: Array(3).fill(null) }, clampL: null, clampR: null, tweens: [], proc: null, loaded: false, done: false, status: 'Chờ xuất phát' });
    this.pose();
  }
  box(m = 0) { return R.obb(this.x, this.y, this.th - PI / 2, HL + m, HW + m); }
  world(r, f) { const s = Math.sin(this.th), c = Math.cos(this.th); return [this.x + r * c + f * s, this.y + r * s - f * c]; }
  local(x, y) { const dx = x - this.x, dy = y - this.y, s = Math.sin(this.th), c = Math.cos(this.th); return [dx * c + dy * s, dx * s - dy * c]; }
  polar(x, y) { const [r, f] = this.local(x, y); return { yaw: Math.atan2(r, f - TURRET), d: Math.hypot(r, f - TURRET) }; }
  slotPos(type, i) { // toạ độ trên khay [ngang, dọc, cao]
    if (type === 'kit') return [-52 + (i % 5) * 26, -81, DECK + (i >= 5 ? 20.3 : 0)];
    if (type === 'patient') return [-55 + (i % 6) * 22, i < 6 ? -29 : -54, DECK];
    return [-40, 10, DECK + 2 + i * 5.2];
  }
  cargo(type, color) { return this.tray[type].filter(i => i && (!color || i.color === color)); }

  pose() { // cập nhật mesh robot và mọi quân đang chở
    this.g.position.set(this.x - R.W / 2, .5, this.y); this.g.rotation.y = -this.th;
    this.wheels.forEach((w, i) => { w.rotation.x = -this.roll[i < 2 ? 0 : 1]; });
    const a = this.arm; this.turret.rotation.y = -a.yaw;
    const wh = a.h + WRIST, dh = wh - SHOULDER, D = Math.min(L1 + L2 - 1, Math.hypot(a.d, dh)), base = Math.atan2(a.d, dh);
    const k = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)))), t1 = base - k;
    const ed = Math.sin(t1) * L1, eh = SHOULDER + Math.cos(t1) * L1;
    this.up.position.set(0, SHOULDER, 0); this.up.rotation.x = -t1;
    this.fore.position.set(0, eh, -ed); this.fore.rotation.x = -Math.atan2(a.d - ed, wh - eh);
    this.wrist.position.set(0, wh, -a.d);

    const hold = (it, r, f, h, rot) => { [it.x, it.y] = this.world(r, f); it.h = h; it.rot = rot; };
    for (const t in this.tray) this.tray[t].forEach((it, i) => { if (it && it.holder === 'tray') hold(it, ...this.slotPos(t, i), this.th); });
    if (this.grip) hold(this.grip, Math.sin(a.yaw) * a.d, TURRET + Math.cos(a.yaw) * a.d, a.h - this.grip.top, this.th + a.yaw);
    for (const s of [-1, 1]) { const b = s < 0 ? this.clampL : this.clampR; if (b && b.holder === 'clamp') { hold(b, s * 87, 0, b.lift ?? 14, this.th - PI / 2); } }
  }

  // ---------- các động tác, viết dạng generator, mỗi yield là một bước thời gian this.dt
  *wait(t) { while (t > 0) { t -= this.dt; yield; } }
  *face(th) {
    let w = 0;
    for (;;) {
      const e = wrap(th - this.th); if (Math.abs(e) < .002) break;
      w = Math.min(w + 12 * this.dt, 3.3, Math.sqrt(2 * 9 * Math.abs(e)) + .03);
      const s = Math.min(Math.abs(e), w * this.dt) * Math.sign(e);
      this.th += s; this.roll[0] += s * 65 / 31; this.roll[1] -= s * 65 / 31; yield;
    }
    this.th = wrap(th);
  }
  *go(x, y, back = false) {
    const len = Math.hypot(x - this.x, y - this.y); if (len < .5) return;
    yield* this.face(Math.atan2(x - this.x, -(y - this.y)) + (back ? PI : 0));
    const x0 = this.x, y0 = this.y; let s = 0, v = 0;
    while (s < len) {
      v = Math.min(v + 900 * this.dt, 460, Math.sqrt(2 * 800 * (len - s)) + 8);
      s = Math.min(len, s + v * this.dt); this.x = x0 + (x - x0) * s / len; this.y = y0 + (y - y0) * s / len;
      const q = v * this.dt / 31 * (back ? -1 : 1); this.roll[0] += q; this.roll[1] += q; yield;
    }
  }
  *move(yaw, d, h, T, bump = 0) {
    const a = this.arm, y0 = a.yaw, d0 = a.d, h0 = a.h, dy = wrap(yaw - y0); T *= .75 + .25 * Math.abs(dy) / PI * 2;
    for (let t = 0; t < T;) { t = Math.min(T, t + this.dt); const e = ease(t / T); a.yaw = y0 + dy * e; a.d = d0 + (d - d0) * e; a.h = h0 + (h - h0) * e + bump * Math.sin(PI * t / T); yield; }
    a.yaw = wrap(yaw);
  }
  trayPolar(type, i) { const [r, f] = this.slotPos(type, i); return { yaw: Math.atan2(r, f - TURRET), d: Math.hypot(r, f - TURRET) }; }
  *pick(it) {
    const slots = this.tray[it.type], i = slots.indexOf(null); if (i < 0) return;
    const p = this.polar(it.x, it.y), top = it.h + it.top;
    yield* this.move(p.yaw, p.d, top + 40, .34, 14); yield* this.move(p.yaw, p.d, top, .15); yield* this.wait(.05);
    it.holder = 'grip'; this.grip = it; it.lift = null;
    yield* this.move(p.yaw, p.d, top + 100, .18);
    const s = this.trayPolar(it.type, i), z = this.slotPos(it.type, i)[2] + it.top;
    yield* this.move(s.yaw, s.d, z + 24, .34, 10); yield* this.move(s.yaw, s.d, z, .11);
    this.grip = null; it.holder = 'tray'; slots[i] = it;
    yield* this.move(s.yaw, s.d, z + 24, .1);
  }
  *place(it, x, y) {
    const slots = this.tray[it.type], i = slots.lastIndexOf(it); if (i < 0) return;
    const s = this.trayPolar(it.type, i), z = this.slotPos(it.type, i)[2] + it.top;
    yield* this.move(s.yaw, s.d, z + 24, .32, 12); yield* this.move(s.yaw, s.d, z, .11);
    slots[i] = null; it.holder = 'grip'; this.grip = it;
    yield* this.move(s.yaw, s.d, z + 34, .13);
    const p = this.polar(x, y);
    yield* this.move(p.yaw, p.d, it.top + 34, .36, 16); yield* this.move(p.yaw, p.d, it.top + .3, .14);
    this.grip = null; it.holder = null; it.x = x; it.y = y; this.field.settle(it);
    yield* this.move(p.yaw, p.d, it.top + 36, .12);
  }
  *home() { yield* this.move(0, 72, 122, .3); }
  *release(side) {
    const b = this[side]; if (!b) return;
    for (let t = 0; t < 1;) { t = Math.min(1, t + this.dt / .35); b.lift = 14 * (1 - t); yield; }
    b.holder = null; b.h = 0; b.lift = null; this[side] = null; yield* this.wait(.1);
  }
  // Đội nạp quân bằng tay khi robot còn nằm trọn trong khu xuất phát (luật g.4.1 – 4.2)
  *load() {
    this.status = 'Đội nạp bộ y tế và thanh chắn';
    const tween = (it, end, onEnd, T = .45) => { it.holder = 'hand'; this.tweens.push({ it, x: it.x, y: it.y, h: it.h, rot: it.rot, end, onEnd, T, t: 0 }); };
    const [big, small] = this.field.of('beam');
    for (const it of this.field.of('kit').reverse()) {
      const i = this.tray.kit.indexOf(null); this.tray.kit[i] = it;
      tween(it, () => { const [r, f, h] = this.slotPos('kit', i); return [...this.world(r, f), h, this.th]; }, () => { it.holder = 'tray'; });
      yield* this.wait(.1);
    }
    for (const [b, s, key] of [[big, -1, 'clampL'], [small, 1, 'clampR']]) {
      this[key] = b; b.lift = 14;
      tween(b, () => [...this.world(s * 87, 0), 14, this.th - PI / 2], () => { b.holder = 'clamp'; }, .55);
      yield* this.wait(.25);
    }
    while (this.tweens.length) yield;
    this.loaded = true;
  }
  *plan() {
    const F = this.field, S = Math.PI, W = -PI / 2, E = PI / 2;
    yield* this.load();
    this.status = 'Nhiệm vụ 1: thu mẫu trong khu cách ly';
    yield* this.go(741, 850); yield* this.go(180, 850); yield* this.face(S);
    for (const s of F.of('sample').sort((a, b) => a.y - b.y)) {
      const y = s.y - Math.sqrt(Math.max(0, 170 ** 2 - (s.x - 180) ** 2)) - TURRET;
      const ty = Math.max(815, Math.min(1030, y)); if (Math.abs(ty - this.y) > 1) yield* this.go(180, ty, ty < this.y);
      yield* this.pick(s);
    }
    yield* this.home(); yield* this.go(180, 850, this.y > 850);
    this.status = 'Nhiệm vụ 1: dựng thanh chắn ngắn';
    yield* this.go(357, 850); yield* this.go(357, 1056); yield* this.release('clampR'); yield* this.go(357, 850, true);
    this.status = 'Nhiệm vụ 1: giao mẫu vào phòng xét nghiệm';
    yield* this.go(471.5, 850); yield* this.go(471.5, 909);
    for (const [i, s] of this.cargo('sample').reverse().entries()) yield* this.place(s, ...R.SLOTS[i]);
    yield* this.home(); yield* this.go(471.5, 834, true);
    this.status = 'Nhiệm vụ 1: khép kín khu cách ly';
    yield* this.go(140, 834); yield* this.release('clampL'); yield* this.go(596, 834, true);
    this.status = 'Nhiệm vụ 2: đón bệnh nhân bên phải';
    yield* this.go(596, 550); yield* this.face(E); yield* this.collect([793, 893, 993], -197);
    this.status = 'Nhiệm vụ 2: đón bệnh nhân bên trái';
    yield* this.go(547, 550, true); yield* this.face(W); yield* this.collect([350, 250, 150], 197);
    yield* this.home();
    this.status = 'Nhiệm vụ 2: tiếp tế trung tâm y tế cơ sở';
    yield* this.go(150, 550); yield* this.go(150, 310); yield* this.deliver(150, 2, 'yellow', 2);
    this.status = 'Nhiệm vụ 2: tiếp tế bệnh viện, bàn giao ca đỏ';
    yield* this.go(571.5, 310); yield* this.face(0); yield* this.deliver(571.5, 6, 'red', 4);
    this.status = 'Nhiệm vụ 2: tiếp tế trung tâm y tế cơ sở còn lại';
    yield* this.go(993, 310); yield* this.face(0); yield* this.deliver(993, 2, 'yellow', 2);
    this.status = 'Nhiệm vụ 2: đưa ca xanh về khu hồi phục';
    yield* this.go(900, 840); yield* this.face(S);
    for (const [i, p] of this.cargo('patient', 'green').entries()) yield* this.place(p, 840 + i * 40, 1040);
    yield* this.home();
    this.status = 'Hoàn thành mọi nhiệm vụ'; this.done = true;
  }
  *collect(cols, off) {
    for (const px of cols) {
      yield* this.go(px + off, 550);
      for (const p of this.field.of('patient').filter(p => !p.holder && Math.abs(p.x - px) < 3 && p.y > 400 && p.y < 700)) yield* this.pick(p);
    }
  }
  *deliver(cx, nk, color, np) {
    for (let i = 0; i < nk; i++) { const k = this.cargo('kit').at(-1); if (k) yield* this.place(k, cx + (i - (nk - 1) / 2) * (nk > 2 ? 30 : 40), 88); }
    for (let i = 0; i < np; i++) { const p = this.cargo('patient', color)[0]; if (p) yield* this.place(p, cx + (i - (np - 1) / 2) * (np > 2 ? 40 : 50), 142); }
    yield* this.home();
  }

  // ---------- tự lái
  *manualStart() { yield* this.load(); this.status = 'Bạn đang điều khiển'; }
  candidate() { // quân gần vòng ngắm nhất mà tay với tới
    const [ax, ay] = this.world(0, TURRET + AIM); let best = null;
    for (const it of this.field.items) {
      if (it.holder) continue;
      if (it.type === 'beam') {
        if (it.flat || (this.clampL && this.clampR) || Math.hypot(it.x - this.x, it.y - this.y) > 130 || Math.abs(Math.sin(it.rot - this.th + PI / 2)) > .3) continue;
        const side = this.local(it.x, it.y)[0] < 0 ? 'clampL' : 'clampR';
        if (!this[side] && !best) best = { it, d: 400, side }; continue;
      }
      const p = this.polar(it.x, it.y);
      if (p.d < REACH[0] || p.d > REACH[1] || Math.abs(p.yaw) > 1.9 || !this.tray[it.type].includes(null)) continue;
      const d = Math.hypot(it.x - ax, it.y - ay); if (!best || d < best.d) best = { it, d };
    }
    return best;
  }
  doPick() {
    const c = this.candidate(); if (!c || this.proc) return false;
    if (c.side) { this[c.side] = c.it; c.it.holder = 'clamp'; c.it.lift = 14; return true; }
    this.proc = function* () { yield* this.pick(c.it); yield* this.home(); }.call(this); return true;
  }
  doDrop(kind) {
    if (this.proc) return false;
    if (kind === 'clampL' || kind === 'clampR') {
      const b = this[kind]; if (!b || b.holder !== 'clamp') return false;
      this.proc = this.release(kind); return true;
    }
    const it = kind === 'kit' || kind === 'sample' ? this.cargo(kind).at(-1) : this.cargo('patient', kind)[0]; if (!it) return false;
    let [x, y] = this.world(0, TURRET + AIM);
    if (kind === 'sample') {
      const s = R.SLOTS.filter(s => this.field.free(it, ...s)).map(s => [s, Math.hypot(s[0] - x, s[1] - y)]).sort((a, b) => a[1] - b[1])[0];
      if (s && s[1] < 32) [x, y] = s[0];
    }
    const ok = (x, y) => { const d = this.polar(x, y).d; return d > REACH[0] && d < REACH[1] && x > it.r && x < R.W - it.r && y > R.YMIN + it.r && y < R.L - it.r && this.field.free(it, x, y, it.r + 1) && !R.sat(this.box(), R.obb(x, y, 0, it.r, it.r)); };
    let spot = null;
    for (let i = 0; i < 160 && !spot; i++) { const a = i * 2.4, q = 7 * Math.sqrt(i), p = [x + q * Math.cos(a), y + q * Math.sin(a)]; if (ok(...p)) spot = p; }
    if (!spot) return false;
    this.proc = function* () { yield* this.place(it, ...spot); yield* this.home(); }.call(this); return true;
  }
  drive(f, t) {
    const dt = this.dt, lim = (a, b, m) => a + Math.max(-m, Math.min(m, b - a));
    this.v = lim(this.v, f * 420, 1500 * dt); this.w = lim(this.w, t * 2.6, 14 * dt);
    if (Math.abs(this.v) < .01 && Math.abs(this.w) < .0001) return;
    const old = [this.x, this.y, this.th];
    this.th = wrap(this.th + this.w * dt); this.x += Math.sin(this.th) * this.v * dt; this.y -= Math.cos(this.th) * this.v * dt;
    if (!this.collide()) { [this.x, this.y, this.th] = old; this.v *= -.15; this.w = 0; return; }
    const q = this.v * dt / 31, s = this.w * dt * 65 / 31; this.roll[0] += q + s; this.roll[1] += q - s;
  }
  collide() { // false = không thể đi tiếp
    const boxes = [this.box(), ...[this.clampL, this.clampR].map((b, i) => { if (!b) return null; const [x, y] = this.world(i ? 87 : -87, 0); return R.obb(x, y, this.th - PI / 2, b.len / 2, 10); }).filter(Boolean)];
    // trượt dọc vách
    const c = boxes.flatMap(R.corners), xs = c.map(p => p[0]), ys = c.map(p => p[1]);
    const dx = Math.max(0, -Math.min(...xs)) - Math.max(0, Math.max(...xs) - R.W), dy = Math.max(0, R.YMIN - Math.min(...ys)) - Math.max(0, Math.max(...ys) - R.L);
    this.x += dx; this.y += dy; for (const b of boxes) { b.x += dx; b.y += dy; }
    for (const it of this.field.items) {
      if (it.holder || it.type === 'sample') continue;
      for (const b of boxes) {
        const shape = () => it.type === 'beam' ? R.beamBox(it) : R.obb(it.x, it.y, this.th, it.r, it.r);
        const p = R.sat(b, shape()); if (!p) continue;
        it.x += p.x; it.y += p.y; this.field.clamp(it); if (it.type !== 'beam') this.field.settle(it);
        const again = R.sat(b, shape()); if (again && again.pen > 1) return false;
      }
    }
    return true;
  }
  step(dt, input) {
    this.dt = dt;
    for (const w of this.tweens) {
      w.t = Math.min(1, w.t + dt / w.T); const e = ease(w.t), q = w.end(), it = w.it;
      if (it.type === 'beam') it.flat = w.t < .5;
      it.x = w.x + (q[0] - w.x) * e; it.y = w.y + (q[1] - w.y) * e; it.h = w.h + (q[2] - w.h) * e + 110 * Math.sin(PI * e); it.rot = w.rot + wrap(q[3] - w.rot) * e;
      if (w.t >= 1) w.onEnd();
    }
    this.tweens = this.tweens.filter(w => w.t < 1);
    if (this.proc) { this.v = this.w = 0; if (this.proc.next().done) this.proc = null; }
    else if (input) this.drive(input.f, input.t);
    this.pose();
  }
}
