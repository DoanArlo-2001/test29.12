// Robot VEX IQ 1 Brain: đế 2 bánh thường + 2 bánh omni, intake 2 trục, mâm xoay 12 ngăn sát mặt sân,
// băng đạn bộ y tế nhả từng cặp, 2 kẹp khí nén giữ thanh chắn, tay sau 4 thanh gắp mẫu.
// Hệ trục robot: r = sang phải, f = về phía trước. Toạ độ THREE: x = r, z = −f.
import * as THREE from 'three';
import * as R from './rules.js';
import { P, mat, add, rbox, cyl, beam, motor, wheel, brain, sensor, cable, piston } from './vexparts.js';

const PI = Math.PI, HL = 120, HW = 90, CAR = 10, CR = 53.5, ARM = 135, ARMF = -105, CLAW = -(105 + ARM), CLAMP = 106, WR = 200 / (2 * PI), TRACK = 78;
export const START = { x: 756, y: 1041, th: 0 };
export const SPEC = { // con số có nguồn từ VEX KB, và các giả định (ghi rõ trong giao diện)
  k: 1,           // hệ số sai số: 1 = đã tinh chỉnh, 2 = mới lắp
  slow: 1,        // hệ số tốc độ
  vmax: 330,      // mm/s; lý thuyết 120 vòng/phút × 200 mm = 400 mm/s không tải, lấy ~83 % khi có tải
  sweep: 230,     // mm/s khi hút bệnh nhân
  wmax: 2.6,      // rad/s
  turnErr: .55 * PI / 180, drift: .08 * PI / 180, distErr: .007, lineErr: 2.5, seeErr: 2.4,
  colorMiss: .03, // xác suất đọc sai một lần, đọc 5 lần lấy đa số
  intakeMiss: .015, clawMiss: .04,
};
export const PORTS = 'Motor (6): bánh trái, bánh phải, intake, mâm xoay, nhả bộ y tế, tay gắp mẫu.\nVan solenoid (2): kẹp trái + kẹp phải; đẩy trụ + ngàm gắp mẫu.\nCảm biến quang (3): đọc màu ở mâm xoay, dò vạch đen, tìm mẫu trên tay sau.\nCảm biến khoảng cách (1): đo tới vách.\nTổng 12/12 cổng. Giữ hướng bằng cảm biến quán tính có sẵn trong Brain.';
const OFF = b => (280 - b.len) / 2; // thanh ngắn kẹp lệch về trước để hai đầu thanh cùng chạm vách
const ease = t => t * t * (3 - 2 * t), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const N = s => s * SPEC.k * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * PI * Math.random());
// Các cung quét khu cách ly [x, y, góc đầu, góc cuối]; đã kiểm bằng lưới 6 mm là phủ hết mọi vị trí mẫu
const ARCS = [[280, 890, 2, 90], [320, 860, 10, 80], [250, 920, 26, 72], [350, 830, 16, 74], [390, 815, 20, 60], [160, 905, 58, 100], [440, 815, 20, 48], [310, 905, 0, 84], [150, 920, 62, 72], [210, 830, 42, 100], [150, 860, 62, 100]];
const rear = deg => { const a = deg * PI / 180; return Math.atan2(Math.cos(a), Math.sin(a)); }; // hướng mũi robot để đuôi chỉ theo góc deg

export class Robot {
  constructor(field, name, color) {
    this.field = field; this.name = name; this.noise = true;
    this.g = new THREE.Group(); field.root.add(this.g);
    this.build(color); this.reset(false);
  }
  build(color) {
    const g = this.g, team = color;
    // ---- khung đế: hai dầm dọc kép và dầm ngang
    for (const s of [-1, 1]) { beam(g, 18, 2, team, s * 62, 58, 0, PI / 2, PI / 2); beam(g, 18, 1, 0x3a3d42, s * 87, 32, 0, PI / 2, PI / 2); }
    for (const z of [-100, 82, 108]) beam(g, 12, 2, 0xa9adb1, 0, 74, z);
    beam(g, 14, 1, team, 0, 46, 113, PI / 2);
    this.wheels = [];
    for (const s of [-1, 1]) { this.wheels.push(wheel(g, s * 76, 31.8, 84, false), wheel(g, s * 76, 31.8, -72, true)); motor(g, s * 34, 52, 88, 0, 0, -s * PI / 2); }
    // ---- mâm xoay 12 ngăn, sát mặt sân, hở đáy
    const car = this.car = new THREE.Group(); car.position.set(0, 0, -CAR); g.add(car);
    add(car, cyl(37, 26, 48), mat.grey, 0, 16, 0); add(car, cyl(66, 3, 60), mat.clear, 0, 31, 0); add(car, cyl(20, 6), mat.dark, 0, 34, 0);
    for (let i = 0; i < 12; i++) { const a = (i + .5) * PI / 6; add(car, rbox(2.6, 25, 27, .8), i % 3 ? mat.dark : mat.orange, Math.sin(a) * 52, 16.5, -Math.cos(a) * 52, 0, -a); }
    const wall = new THREE.CylinderGeometry(69, 69, 22, 60, 1, true, PI + .42, 2 * PI - .84); add(g, wall, new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: .6, side: 2 }), 0, 15, -CAR);
    motor(g, 0, 56, 6, PI);
    this.push = piston(g, 0, 40, -CAR + 4, 0, 4 * P);
    // ---- intake: hai trục đứng gắn cánh cuốn, có máng loe
    this.roll = [];
    for (const s of [-1, 1]) {
      const r = new THREE.Group(); r.position.set(s * 29, 0, -97); g.add(r); this.roll.push(r);
      add(r, cyl(2, 62), mat.steel, 0, 38, 0); for (const y of [9, 19]) { add(r, cyl(9, 7), mat.grey, 0, y, 0); for (let i = 0; i < 6; i++) { const a = i * PI / 3; add(r, rbox(2, 8, 13, .8), mat.flap, Math.sin(a) * 12, y, Math.cos(a) * 12, 0, a); } }
      add(r, cyl(11, 5, 30), mat.dark, 0, 66, 0);
      beam(g, 3, 2, team, s * 50, 15, -103, PI / 2, s > 0 ? 1.2 : PI - 1.2);
      add(g, rbox(4, 22, 34, 1), mat.dark, s * 15.5, 14, -84);
    }
    motor(g, 29, 88, -84, 0, PI);
    this.eye = sensor(g, 0, 48, -76, -PI / 2, 0, 0xffffff);   // đọc màu, nhìn xuống ngăn trước
    sensor(g, -44, 30, -108, -PI / 2, 0, 0x7a1010);           // dò vạch
    sensor(g, 70, 74, -112, 0, 0);                            // khoảng cách
    // ---- băng đạn bộ y tế bên trái: 2 cột × 5 khối
    for (const f of [-112, -87.5, -34]) add(g, rbox(3, 134, 27, 1), mat.clear, -74, 146, -f - 13, 0, PI / 2);
    add(g, rbox(2, 134, 54, .8), mat.clear, -60.5, 146, 74); add(g, rbox(30, 3, 58, 1), mat.dark, -75, 78, 74);
    this.paddle = new THREE.Group(); this.paddle.position.set(-54, 88, 74); g.add(this.paddle);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2; add(this.paddle, rbox(3, 16, 48, 1), mat.orange, Math.sin(a) * 7, Math.cos(a) * 7, 0, 0, 0, -a); }
    motor(g, -22, 92, 76, 0, PI / 2, PI / 2);
    this.ramp = new THREE.Group(); this.ramp.position.set(-90, 77, 74); g.add(this.ramp); add(this.ramp, rbox(2.5, 70, 56, 1), mat.clear, 0, 35, 0);
    // ---- kẹp thanh chắn bằng khí nén
    this.jaws = [-1, 1].map(s => { const j = []; for (const z of [-46, 40]) { j.push(piston(g, s * 66, 84, z, -s * PI / 2, 2 * P)); } const pad = [-46, 40].map(z => { const h = new THREE.Group(); g.add(h); h.position.set(0, 0, z); add(h, rbox(4, 34, 16, 1.5), mat.grey, s * 119, 72, 0); add(h, rbox(36, 4, 14, 1.5), mat.grey, s * 103, 88, 0); add(h, rbox(2, 16, 14, .8), mat.flap, s * 116.4, 62, 0); return h; }); return e => { j.forEach(f => f(e)); pad.forEach(h => { h.position.x = s * (e ? e * 16 : 0); }); }; });
    // ---- tay sau: hình bình hành 4 thanh nên ngàm luôn nằm ngang
    motor(g, 40, 66, -ARMF - 8, 0, 0, PI / 2);
    this.bars = []; for (const [x, h, c] of [[-15, 58, team], [15, 58, team], [-15, 78, 0x3a3d42], [15, 78, 0x3a3d42]]) { const b = new THREE.Group(); b.position.set(x, h, -ARMF); g.add(b); beam(b, 11, 1, c, 0, 0, ARM / 2, PI / 2, PI / 2); add(b, cyl(4, 9), mat.black, 0, 0, 0, 0, 0, PI / 2); this.bars.push(b); }
    const c = this.claw = new THREE.Group(); g.add(c);
    beam(c, 4, 2, 0xa9adb1, 0, 56, 0); for (const x of [-15, 15]) beam(c, 3, 1, team, x, 66, 0, 0, 0, PI / 2);
    sensor(c, 0, 40, 0, -PI / 2, 0, 0xffffff);
    this.fingers = [-1, 1].map(s => { const f = new THREE.Group(); c.add(f); add(f, rbox(38, 5, 6, 1.5), mat.dark, 0, 50, s * 14); add(f, rbox(34, 50, 4, 1.5), mat.dark, 0, 27, s * 31); add(f, rbox(32, 10, 2.5, 1), mat.flap, 0, 5.5, s * 28.6); f.s = s; return f; });
    // ---- Brain, khí nén, dây
    brain(g, 30, 118, 40, 0, this.name); for (const x of [0, 62]) beam(g, 3, 1, 0xa9adb1, x, 90, 62, 0, 0, PI / 2);
    for (const z of [-26, -50]) { add(g, cyl(13, 74, 28), mat.white, 34, 92, z, 0, 0, PI / 2); for (const x of [-4, 72]) add(g, cyl(13.4, 5, 28), mat.dark, x, 92, z, 0, 0, PI / 2); }
    add(g, rbox(34, 30, 46, 4), mat.grey, -40, 94, 0); add(g, rbox(26, 20, 34, 3), mat.dark, -42, 92, -52); // bơm + van
    cable(g, [[-30, 104, -10], [-10, 128, -20], [20, 112, -26]], mat.tube); cable(g, [[-42, 102, -52], [-62, 108, -50], [-72, 88, -46]], mat.tube); cable(g, [[-42, 102, -56], [10, 122, -66], [70, 100, -54], [74, 88, -46]], mat.tube); cable(g, [[-34, 102, -44], [-20, 78, -30], [0, 52, -10]], mat.tube);
    cable(g, [[60, 114, 8], [66, 106, -30], [50, 96, -70]]); cable(g, [[10, 114, 8], [-10, 96, -10], [0, 70, -30], [0, 60, -70]]); cable(g, [[-2, 114, 72], [-14, 104, 84], [-22, 94, 92]]); cable(g, [[60, 114, 72], [66, 86, 90], [46, 66, 110]]); cable(g, [[72, 114, 30], [84, 90, 50], [60, 56, 84]]);
    this.lamp = add(g, cyl(9, 5, 28), mat.led, 62, 134, 58); // Touch LED: nút dừng khẩn
    this.aim = new THREE.Group(); this.aim.visible = false; g.add(this.aim);
    const am = new THREE.MeshBasicMaterial({ color: 0xe0202c, transparent: true, opacity: .85, depthWrite: false });
    for (const [z, r] of [[-128, 11], [-CLAW, 29]]) { const m = new THREE.Mesh(new THREE.RingGeometry(r, r + 2.6, 44), am); m.rotation.x = -PI / 2; m.position.set(0, 4, z); this.aim.add(m); }
  }

  reset(preload = true, manual = false) {
    Object.assign(this, START, { x: manual ? 785 : START.x, v: 0, w: 0, turn: [0, 0], armA: PI / 2, spin: 0, spinA: 0, carA: 0, carT: null, pocket: Array(12).fill(null), read: Array(12).fill(null), claw_: null, open: 1, pushE: 0, jaw: [0, 0], ramp_: 0, padA: 0, clampL: null, clampR: null, tweens: [], bg: [], proc: null, intake: false, done: false, status: 'Chờ xuất phát', kits: [], log: { misread: 0, lost: 0 } });
    this.bx = this.x; this.by = this.y; this.gy = 0; this.dt = 0; this.field.items.forEach(i => { i.skip = false; });
    if (preload) { // nạp sẵn 10 bộ y tế trước trận; thanh chắn dịch sát phải cho robot đủ chỗ
      this.kits = this.field.of('kit').slice(); this.kits.forEach(k => { k.holder = 'mag'; });
      this.field.of('beam').forEach(b => { b.x = 1140 - b.len / 2; });
    }
    this.pose();
  }
  box() { return R.obb(this.x, this.y, this.th - PI / 2, HL, HW); }
  world(r, f) { const s = Math.sin(this.th), c = Math.cos(this.th); return [this.x + r * c + f * s, this.y + r * s - f * c]; }
  local(x, y) { const dx = x - this.x, dy = y - this.y, s = Math.sin(this.th), c = Math.cos(this.th); return [dx * c + dy * s, dx * s - dy * c]; }
  cargo(type, color) { return type === 'kit' ? this.kits : type === 'sample' ? (this.claw_ ? [this.claw_] : []) : this.pocket.filter((p, i) => p && (!color || this.read[i] === color)); }
  slot(i) { const a = i * PI / 6 + this.carA; return [CR * Math.sin(a), CAR + CR * Math.cos(a)]; }
  kitPos(i) { return [-75, -62 - (i % 2) * 25.5, 80 + (i >> 1) * 20.4]; }

  pose() {
    const hold = (it, r, f, h, rot = this.th) => { [it.x, it.y] = this.world(r, f); it.h = h; it.rot = rot; };
    this.pocket.forEach((p, i) => { if (p && p.holder === 'car') hold(p, ...this.slot(i), .6); });
    this.kits.forEach((k, i) => { if (k.holder === 'mag') hold(k, ...this.kitPos(i)); });
    const tf = ARMF - ARM * Math.cos(this.armA), th = ARM * Math.sin(this.armA);
    if (this.claw_?.holder === 'claw') hold(this.claw_, 0, tf, th + .5);
    [this.clampL, this.clampR].forEach((b, i) => { if (b?.holder === 'clamp') hold(b, i ? CLAMP : -CLAMP, OFF(b), b.lift ?? 12, this.th - PI / 2); });
    if (this.headless) return;
    this.g.position.set(this.x - R.W / 2, .4, this.y); this.g.rotation.y = -this.th;
    this.wheels.forEach((w, i) => { w.rotation.x = -this.turn[i >> 1]; });
    this.car.rotation.y = -this.carA; this.push(this.pushE); this.roll.forEach((r, i) => { r.rotation.y = (i ? -1 : 1) * this.spinA; });
    this.bars.forEach(b => { b.rotation.x = -this.armA; }); this.claw.position.set(0, th, -tf);
    this.fingers.forEach(f => { f.position.z = f.s * this.open * 7; });
    this.jaws.forEach((j, i) => j(this.jaw[i])); this.ramp.rotation.z = this.ramp_ * 2.62; this.paddle.rotation.z = this.padA;
  }

  // ---------- chuyển động, mỗi yield là một bước this.dt
  *wait(t) { while (t > 0) { t -= this.dt; yield; } }
  *anim(k, to, T) { const a = this[k]; for (let t = 0; t < T;) { t = Math.min(T, t + this.dt); this[k] = a + (to - a) * ease(t / T); yield; } }
  *face(th, each, wmax = SPEC.wmax) {
    const e = this.noise; if (e) this.gy += N(SPEC.drift);
    const goal = th + (e ? this.gy + N(SPEC.turnErr) : 0); let w = 0, far = Math.abs(wrap(goal - this.th)) > .05;
    for (;;) {
      const d = wrap(goal - this.th); if (Math.abs(d) < .001) break;
      w = Math.min(w + 9 * this.dt, wmax * SPEC.slow, Math.sqrt(2 * 7 * Math.abs(d)) + .03);
      const s = Math.min(Math.abs(d), w * this.dt) * Math.sign(d); this.th += s; this.turn[0] += s * TRACK / WR; this.turn[1] -= s * TRACK / WR;
      this.shove(); each?.(); yield;
    }
    this.th = wrap(this.th); this.bth = th; if (far) yield* this.wait(.1);
  }
  *go(x, y, { back = false, v: vm = SPEC.vmax, each } = {}) {
    const len = Math.hypot(x - this.bx, y - this.by); if (len < 1.5) return;
    const a = Math.atan2(x - this.bx, -(y - this.by)), k = this.noise ? 1 + N(SPEC.distErr) : 1; let v = 0;
    yield* this.face(a + (back ? PI : 0));
    const ux = Math.sin(a), uy = -Math.cos(a), sg = back ? -1 : 1;
    for (;;) {
      const rem = (x - this.bx) * ux + (y - this.by) * uy; if (rem <= .3) break;
      v = Math.min(v + 750 * this.dt, vm * SPEC.slow, Math.sqrt(2 * 650 * rem) + 8);
      const s = Math.min(rem, v * this.dt), px = this.x, py = this.y;
      this.bx += ux * s; this.by += uy * s; this.x += Math.sin(this.th) * s * k * sg; this.y -= Math.cos(this.th) * s * k * sg;
      this.turn[0] += s / WR * sg; this.turn[1] += s / WR * sg;
      this.keepIn(); this.lines(px, py); this.shove(); each?.(); yield;
    }
  }
  keepIn() { const c = this.boxes().flatMap(R.corners), xs = c.map(p => p[0]), ys = c.map(p => p[1]); this.x += Math.max(0, -Math.min(...xs)) - Math.max(0, Math.max(...xs) - R.W); this.y += Math.max(0, R.YMIN - Math.min(...ys)) - Math.max(0, Math.max(...ys) - R.L); }
  boxes() { return [this.box(), ...[this.clampL, this.clampR].map((b, i) => { if (b?.holder !== 'clamp') return null; const [x, y] = this.world(i ? CLAMP : -CLAMP, OFF(b)); return R.obb(x, y, this.th - PI / 2, b.len / 2, 10); }).filter(Boolean)]; }
  lines(px, py) { // cảm biến quang dò mép băng đen → sửa sai số theo trục cắt vạch
    if (!this.noise) return; const s = Math.sin(this.th), c = Math.cos(this.th), ox = -44 * c + 108 * s, oy = -44 * s - 108 * c;
    const x0 = px + ox, y0 = py + oy, x1 = this.x + ox, y1 = this.y + oy;
    for (const [a, b, e, d] of R.TAPES) {
      const wide = e - a > d - b;
      if (wide && Math.abs(c) > .9 && x1 > a && x1 < e && (y0 - b) * (y1 - b) < 0) this.by = this.y + N(SPEC.lineErr);
      if (!wide && Math.abs(s) > .9 && y1 > b && y1 < d && (x0 - a) * (x1 - a) < 0) this.bx = this.x + N(SPEC.lineErr);
    }
  }
  *ram(axis, target, sg) { // đẩy sát vách bằng chính đầu thanh chắn: vừa đúng chỗ, vừa sửa góc và vị trí
    const T = .35, a = this[axis], th0 = this.th, want = this.bth;
    for (let t = 0; t < T;) { t = Math.min(T, t + this.dt); const e = t / T; this[axis] = a + (target - a) * e; this.th = th0 + wrap(want - th0) * e; this.turn[0] += sg * 60 * this.dt / WR; this.turn[1] += sg * 60 * this.dt / WR; yield; }
    this.gy = 0; this['b' + axis] = target;
  }

  // ---------- va chạm thật: thân robot xô mọi quân nó chạm phải
  shove() {
    for (const it of this.field.items) {
      if (it.holder) continue;
      if (it.type === 'sample') { // mâm xoay nằm sát sàn nên gạt cả đĩa mẫu
        const [cx, cy] = this.world(0, CAR), d = Math.hypot(it.x - cx, it.y - cy); if (d < 96) { it.x = cx + (it.x - cx) / d * 96; it.y = cy + (it.y - cy) / d * 96; this.field.clamp(it); this.field.settle(it); } continue;
      }
      const l = this.local(it.x, it.y); if (Math.abs(l[0]) > 200 || Math.abs(l[1]) > 280) { if (it.type !== 'beam') continue; }
      if (it.type === 'patient' && Math.abs(l[0]) < 25 && l[1] > 60) { // trong miệng intake
        if (l[1] < 118 && this.intake) { if (this.suck(it)) continue; }
        if (l[1] < 107) { [it.x, it.y] = this.world(l[0], 107); this.field.clamp(it); } continue;
      }
      for (const b of this.boxes()) { const q = it.type === 'beam' ? R.beamBox(it) : R.obb(it.x, it.y, this.th, it.r, it.r), p = R.sat(b, q); if (p) { it.x += p.x; it.y += p.y; this.field.clamp(it); if (it.type !== 'beam') this.field.settle(it); } }
    }
  }
  front() { for (let i = 0; i < 12; i++) if (Math.abs(wrap(i * PI / 6 + this.carA)) < .02) return i; return -1; }
  suck(it) { // nuốt một trụ vào ngăn đang ở phía trước
    const i = this.front(); if (i < 0 || this.pocket[i] || this.carT !== null || this.tweens.some(t => t.it.type === 'patient') || it.skip) return false;
    if (this.noise && Math.random() < SPEC.intakeMiss * SPEC.k) { it.skip = true; this.log.lost++; return false; }
    this.pocket[i] = it; it.holder = 'move';
    this.fly(it, () => [...this.world(0, CAR + CR), .6, this.th], .16, 0, () => {
      it.holder = 'car'; let ok = 0; for (let k = 0; k < 5; k++) if (!this.noise || Math.random() > SPEC.colorMiss * SPEC.k) ok++;
      this.read[i] = ok >= 3 ? it.color : ['red', 'yellow', 'green'].filter(c => c !== it.color)[Math.random() * 2 | 0]; if (ok < 3) this.log.misread++;
      const n = this.nextEmpty(i); if (n >= 0) this.bg.push(this.index(n));
    });
    return true;
  }
  nextEmpty(i) { for (let k = 1; k < 12; k++) { const j = (i + 12 - k) % 12; if (!this.pocket[j]) return j; } return -1; }
  *index(i) { const d = wrap(-i * PI / 6 - this.carA), a = this.carA, T = .1 + Math.abs(d) / 5.2; this.carT = i; for (let t = 0; t < T;) { t = Math.min(T, t + this.dt); this.carA = a + d * ease(t / T); yield; } this.carA = wrap(-i * PI / 6); this.carT = null; }
  fly(it, end, T, arc, done) { it.holder ||= 'move'; this.tweens.push({ it, x: it.x, y: it.y, h: it.h, rot: it.rot, end, T, arc, done, t: 0 }); }

  // ---------- các thao tác
  *eject(color, n) { // xoay đúng màu ra cửa, piston đẩy, intake quay ngược
    let k = 0; this.intake = false;
    while (k < n) {
      while (this.carT !== null) yield;
      const c = this.pocket.map((p, i) => i).filter(i => this.pocket[i] && this.read[i] === color).sort((a, b) => Math.abs(wrap(-a * PI / 6 - this.carA)) - Math.abs(wrap(-b * PI / 6 - this.carA)))[0];
      if (c === undefined) return k;
      yield* this.index(c); this.spin = -1; const it = this.pocket[c]; this.pocket[c] = this.read[c] = null; it.holder = 'move';
      yield* this.anim('pushE', 1, .14); let end = false, at = this.world(this.noise ? N(2.5) : 0, 129);
      this.fly(it, () => [...at, 0, this.th], .16, 0, () => { end = true; });
      while (!end) { this.line(it); yield; }
      it.holder = null; it.skip = false; [it.x, it.y] = at; this.field.clamp(it); this.line(it); this.field.settle(it); yield* this.anim('pushE', 0, .1); k++;
    }
    this.spin = 0; return k;
  }
  line(it) { // trụ mới đẩy các trụ trước nó thành hàng
    const s = Math.sin(this.th), c = Math.cos(this.th); let prev = it;
    const q = this.field.items.filter(o => o !== it && !o.holder && (o.type === 'patient' || o.type === 'kit')).map(o => [o, this.local(o.x, o.y)]).filter(([, l]) => Math.abs(l[0]) < 22 && l[1] > 95 && l[1] < 260).sort((a, b) => a[1][1] - b[1][1]);
    for (const [o] of q) { const l0 = this.local(prev.x, prev.y)[1], l = this.local(o.x, o.y)[1], need = prev.r + o.r + .4 - (l - l0); if (need > 0) { o.x += s * need; o.y -= c * need; this.field.clamp(o); } prev = o; }
  }
  *kick() { // cánh gạt quay ¼ vòng, nhả 2 bộ y tế xuống máng bên trái
    if (!this.kits.length) return; if (!this.ramp_) yield* this.anim('ramp_', 1, .3);
    const two = this.kits.splice(0, 2); let n = two.length;
    two.forEach((k, i) => { k.holder = 'move'; const e = this.world(-136 + (this.noise ? N(5) : 0), -61.5 - i * 27 + (this.noise ? N(2) : 0)), rot = this.th + (this.noise ? N(.12) : 0); this.fly(k, () => [...e, 0, rot], .36, 6, () => { k.holder = null; k.x = e[0]; k.y = e[1]; this.field.clamp(k); this.field.settle(k); n--; }); });
    yield* this.anim('padA', this.padA + PI / 2, .3); while (n) yield;
  }
  *arm(deg, T) { yield* this.anim('armA', deg * PI / 180, T); }
  *load() { // luật g.4.1–4.2: đội đưa thanh chắn cho robot khi robot nằm trọn trong khu xuất phát
    this.status = 'Đội trao 2 thanh chắn trong khu xuất phát';
    const bs = this.field.of('beam'); let n = 2; this.jaw = [1, 1];
    // thanh ngắn bên trái (dựng dọc), thanh dài bên phải (dựng ngang)
    for (const [b, key, s] of [[bs[1], 'clampL', -1], [bs[0], 'clampR', 1]]) { this[key] = b; b.holder = 'hand'; b.lift = 12; this.fly(b, () => [...this.world(s * CLAMP, OFF(b)), 12, this.th - PI / 2], .9, 90, () => { b.holder = 'clamp'; n--; }); yield* this.wait(.25); }
    while (n) yield; for (let t = 0; t < 1;) { t = Math.min(1, t + this.dt / .25); this.jaw = [1 - t, 1 - t]; yield; }
  }
  *release(key) {
    const b = this[key], i = key === 'clampL' ? 0 : 1; if (!b) return;
    for (let t = 0; t < 1;) { t = Math.min(1, t + this.dt / .3); this.jaw[i] = t; b.lift = 12 * (1 - t); yield; }
    b.holder = null; b.h = 0; b.lift = null; this[key] = null; yield* this.wait(.1);
  }
  *align(x, y, err) { // chỉnh tinh theo cảm biến quang trên tay: xoay rồi tiến/lùi
    const e = this.noise ? err : 0, l = this.local(x, y), d = Math.atan2(l[0] + N(e), -l[1]); // lệch ngang → góc
    let left = d; while (Math.abs(left) > 1e-4) { const s = Math.sign(left) * Math.min(Math.abs(left), 1.1 * this.dt); this.th -= s; left -= s; yield; }
    let m = this.local(x, y)[1] - CLAW + N(e); while (Math.abs(m) > .05) { const s = Math.sign(m) * Math.min(Math.abs(m), 130 * this.dt); this.x += Math.sin(this.th) * s; this.y -= Math.cos(this.th) * s; this.bx += Math.sin(this.th) * s; this.by -= Math.cos(this.th) * s; m -= s; this.shove(); yield; }
    yield* this.wait(.25); const q = this.local(x, y); return Math.hypot(q[0], q[1] - CLAW);
  }
  *takeSample(s) {
    const near = s.x < 38 || s.y > 1143; // sát vách thì ngàm khó lọt
    const sb = Math.max(.3, Math.min(.85, (s.y - 850) / 240)), cb = Math.sqrt(1 - sb * sb);
    yield* this.go(Math.max(150, s.x + 240 * cb), s.y - 240 * sb); yield* this.face(Math.atan2(this.bx - s.x, s.y - this.by));
    for (let k = 0; k < 2; k++) {
      const e = yield* this.align(s.x, s.y, SPEC.seeErr);
      yield* this.arm(0, .32); yield* this.anim('open', 0, .12);
      if (!this.noise || (e < 7 && Math.random() > SPEC.clawMiss * SPEC.k + (near ? .3 : 0))) { this.claw_ = s; s.holder = 'claw'; yield* this.arm(17, .28); return true; }
      yield* this.anim('open', 1, .1); yield* this.arm(17, .28);
    }
    return false;
  }
  *putSample(q) {
    const s = this.claw_; if (!s) return;
    yield* this.go(q[0], 866); yield* this.face(0); const e = yield* this.align(q[0], q[1], 1.9);
    yield* this.arm(1, .32); yield* this.wait(.35); // rung nhẹ cho đĩa tự rơi vào lỗ
    this.claw_ = null; s.holder = null;
    if (e < 6) { const a = Math.random() * 7, r = this.noise ? Math.random() * 1.6 : 0; s.x = q[0] + r * Math.cos(a); s.y = q[1] + r * Math.sin(a); } else [s.x, s.y] = this.world(0, CLAW);
    this.field.settle(s); yield* this.anim('open', 1, .12); yield* this.arm(17, .28);
  }

  // ---------- chương trình tự động. skip = bỏ nhiệm vụ mẫu
  *plan(skip) {
    this.t = 0; const F = this.field, W = -PI / 2, E = PI / 2, S = PI;
    F.of('beam').forEach((b, i) => { this.fly(b, () => [b.len / 2 + 830, 1232 + i * 26, -19, 0], 1.1, 60, () => { b.holder = 'team'; }); b.holder = 'hand'; }); // đội cầm thanh ra mép bàn
    yield* this.go(756, 800);
    if (!skip) yield* this.samples();
    // ---- 12 bệnh nhân: 4 lượt chạy dọc hàng, đọc màu ngay khi nuốt
    this.status = 'Hút bệnh nhân hàng dưới, đọc màu từng trụ'; const sw = { v: SPEC.sweep };
    this.bg.push(this.arm(90, .5)); yield* this.go(560, 800); yield* this.go(560, 650); this.intake = true; this.spin = 1;
    yield* this.go(247, 650, sw); yield* this.go(896, 650, sw);
    this.status = 'Hút bệnh nhân hàng trên, đọc màu từng trụ';
    yield* this.go(600, 450); yield* this.go(896, 450, sw); yield* this.go(247, 450, sw); this.intake = false; this.spin = 0;
    // ---- khu y tế, đi từ trái sang phải
    const lane = 262;
    this.status = 'PCC trái: thả ca vàng và 2 bộ y tế';
    yield* this.go(168, 330); yield* this.go(168, lane - 22); yield* this.face(0); yield* this.eject('yellow', 2); yield* this.go(168, 318, { back: true });
    yield* this.go(300, lane); yield* this.go(312, lane); yield* this.face(E); yield* this.kick();
    this.status = 'Bệnh viện: 6 bộ y tế và ca đỏ';
    yield* this.go(459, lane); yield* this.kick(); yield* this.go(514, lane); yield* this.kick();
    yield* this.go(571, 300); yield* this.go(571, lane + 4); yield* this.face(0); yield* this.eject('red', 12); yield* this.go(571, 316, { back: true });
    yield* this.go(786, lane); yield* this.face(E); yield* this.kick();
    this.status = 'PCC phải: 2 bộ y tế và ca vàng';
    yield* this.go(962, lane); yield* this.kick(); yield* this.go(985, 300); yield* this.go(985, lane); yield* this.face(0); yield* this.eject('yellow', 12);
    // ---- khu hồi phục
    this.status = 'Đưa ca xanh về khu hồi phục';
    yield* this.go(985, 420, { back: true }); yield* this.go(985, 886); yield* this.eject('green', 12); yield* this.go(985, 760, { back: true });
    // ---- thanh chắn
    this.status = 'Về nhận thanh chắn'; yield* this.go(785, 790); yield* this.go(785, 1038); yield* this.load();
    this.status = 'Dựng thanh ngắn, tì vào vách để thẳng góc';
    yield* this.go(785, 770, { back: true }); yield* this.go(205, 770); yield* this.go(164, 880); yield* this.go(164, 1034); yield* this.face(S); yield* this.ram('y', 1041, 1); yield* this.release('clampL');
    this.status = 'Dựng thanh dài và đẩy khép kín';
    yield* this.go(164, 795, { back: true }); yield* this.go(200, 690, { back: true }); yield* this.go(440, 803); yield* this.face(E);
    yield* this.go(147, 803, { back: true }); yield* this.ram('x', 140, -1); yield* this.release('clampR'); yield* this.nudge(); yield* this.go(430, 795);
    this.status = 'Hoàn thành chương trình'; this.done = true;
  }
  *samples() {
    const F = this.field, all = F.of('sample'), seen = new Set(), tried = new Set(); let slot = 0;
    const look = () => { const [x, y] = this.world(0, CLAW); for (const s of all) if (!s.holder && s.y > 895 && s.x < 290 && Math.hypot(s.x - x, s.y - y) < 24) seen.add(s); };
    this.status = 'Quét khu cách ly tìm mẫu'; this.bg.push(this.arm(17, .7));
    for (const [x, y, a0, a1] of ARCS) {
      if (tried.size === 3 || this.t > 52) break;
      const flip = Math.abs(wrap(rear(a0) - this.th)) > Math.abs(wrap(rear(a1) - this.th));
      yield* this.go(x, y, { back: Math.cos(Math.atan2(x - this.bx, this.by - y) - this.th) < 0 }); yield* this.face(rear(flip ? a1 : a0), look); yield* this.face(rear(flip ? a0 : a1), look, 1.9);
      for (const s of [...seen].filter(s => !tried.has(s)).sort((a, b) => a.y - b.y)) {
        if (this.t > 52) break; tried.add(s); this.status = `Gắp mẫu ${tried.size}/3`;
        if (yield* this.takeSample(s)) { this.status = `Đặt mẫu vào ô ${slot + 1} phòng xét nghiệm`; yield* this.putSample(R.SLOTS[slot++]); }
        this.status = 'Quét khu cách ly tìm mẫu';
      }
    }
  }
  *nudge() { // chỉ quay một chút để đẩy đầu thanh dài khít vào thanh ngắn đang tựa vách
    const [big, small] = this.field.of('beam'), gap = small.y - small.len / 2 - (big.y + 10), a = this.th;
    const hit = gap < -1 || !!R.sat(R.beamBox(small), R.beamBox(big)); let q = 0; const y0 = big.y;
    if (hit) { small.x -= 70; return; }
    for (let t = 0; t < .5;) { t = Math.min(.5, t + this.dt); q = Math.min(gap, 26 * t / .5); this.th = a + .13 * t / .5; big.y = y0 + q * .53; big.rot = q / 266; yield; }
    for (let t = 0; t < .25;) { t = Math.min(.25, t + this.dt); this.th = a + .13 * (1 - t / .25); yield; }
  }

  // ---------- tự lái
  *manualStart() { yield* this.load(); this.intake = true; this.spin = 1; this.bg.push(this.arm(17, .5)); this.status = 'Bạn đang điều khiển'; }
  candidate() { const [x, y] = this.world(0, CLAW); if (this.claw_) return null; const s = this.field.of('sample').filter(s => !s.holder && R.slotOf(s) < 0).map(s => [s, Math.hypot(s.x - x, s.y - y)]).sort((a, b) => a[1] - b[1])[0]; return s && s[1] < 32 ? s[0] : null; }
  doPick() {
    const s = this.candidate(); if (!s || this.proc) return false;
    this.proc = function* () { yield* this.align(s.x, s.y, 0); yield* this.arm(0, .32); yield* this.anim('open', 0, .12); this.claw_ = s; s.holder = 'claw'; yield* this.arm(17, .28); }.call(this); return true;
  }
  doDrop(kind) {
    if (this.proc) return false; const run = f => { this.proc = f.call(this); return true; };
    if (kind.startsWith('clamp')) return run(function* () { yield* this.release(kind); });
    if (kind === 'kit') return this.clampL ? false : run(this.kick);
    if (kind === 'sample') {
      const [x, y] = this.world(0, CLAW), q = R.SLOTS.filter(s => this.field.free(this.claw_, ...s)).find(s => Math.hypot(s[0] - x, s[1] - y) < 30);
      return run(function* () { if (q) yield* this.align(...q, 0); yield* this.arm(1, .32); const s = this.claw_; this.claw_ = null; s.holder = null; [s.x, s.y] = q || this.world(0, CLAW); this.field.clamp(s); this.field.settle(s); yield* this.anim('open', 1, .12); yield* this.arm(17, .28); });
    }
    return run(function* () { yield* this.eject(kind, 1); const l = this.world(0, 129); this.field.items.forEach(p => { if (p.type === 'patient') p.skip = Math.hypot(p.x - l[0], p.y - l[1]) < 90; }); this.spin = 1; this.intake = true; });
  }
  drive(f, t) {
    const dt = this.dt, lim = (a, b, m) => a + Math.max(-m, Math.min(m, b - a));
    this.v = lim(this.v, f * SPEC.vmax, 1100 * dt); this.w = lim(this.w, t * 2.2, 11 * dt);
    if (Math.abs(this.v) < .01 && Math.abs(this.w) < 1e-4) return;
    this.th = wrap(this.th + this.w * dt); this.x += Math.sin(this.th) * this.v * dt; this.y -= Math.cos(this.th) * this.v * dt;
    this.keepIn(); this.shove(); const q = this.v * dt / WR, s = this.w * dt * TRACK / WR; this.turn[0] += q + s; this.turn[1] += q - s;
    // trụ vừa nhả được hút lại khi robot đã rời xa
    this.field.items.forEach(p => { if (p.skip && Math.hypot(p.x - this.x, p.y - this.y) > 230) p.skip = false; });
  }
  step(dt, input) {
    this.dt = dt; this.t = (this.t || 0) + dt; this.spinA += this.spin * 9 * dt;
    if (this.proc) { this.v = this.w = 0; if (this.proc.next().done) this.proc = null; } else if (input) this.drive(input.f, input.t);
    for (const w of this.tweens) {
      w.t = Math.min(1, w.t + dt / w.T); const e = ease(w.t), q = w.end(), it = w.it; if (it.type === 'beam') it.flat = w.t < .5 && it.flat;
      it.x = w.x + (q[0] - w.x) * e; it.y = w.y + (q[1] - w.y) * e; it.h = w.h + (q[2] - w.h) * e + w.arc * Math.sin(PI * e); it.rot = w.rot + wrap(q[3] - w.rot) * e; if (w.t >= 1) w.done?.();
    }
    this.tweens = this.tweens.filter(w => w.t < 1); this.bg = this.bg.filter(p => !p.next().done);
    this.pose();
  }
}
