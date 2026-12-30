// Robot VEX IQ 1 Brain, theo thiết kế của đội:
//  1. đế 4 động cơ   2. intake cuốn trụ   3. cảm biến màu   4. vách phân loại 1 động cơ → 3 ngăn chứa
//  5. tay gắp 1 động cơ mang khung 3 ngàm, ôm phòng xét nghiệm   6. băng đạn chia 10 bộ y tế   7. hai kẹp thanh chắn
// Hệ trục robot: r = sang phải, f = về phía trước. Toạ độ THREE: x = r, z = −f.
import * as THREE from 'three';
import * as R from './rules.js';
import { P, RED, DARK, GREY, mat, add, rbox, cyl, beam, motor, wheel, tyre, gear, brain, sensor, cable, wire, piston, tank, pump, solenoid, merge, post, corner, shaft, collar, custom } from './vexparts.js';

const PI = Math.PI, HL = 120, HW = 93, ARM = 11 * 12.7, ARMF = -7.5 * 12.7, CLAW = ARMF - ARM, PITCH = 100, CLAMP = 106, BL = 140, WR = 200 / (2 * PI), TRACK = 82.6;
const HOVER = 32, STOW = 105;                       // góc tay gắp: rà (khung cao hơn vách bàn) và gập trên thân
const EYE = 84, G0 = 58, G1 = -10, LANE = 26, LF0 = -105, LGAP = 20.5, CAP = 5, HOOK = 13; // cảm biến màu, trục vách, miệng ngăn, ngăn chứa
export const LANES = ['red', 'yellow', 'green'];    // ngăn trái, giữa, phải
const laneR = i => (i - 1) * LANE;
export const START = { x: 985, y: 1041, th: PI / 2 };
export const SPEC = { // số có nguồn từ VEX KB, và các giả định (ghi rõ trong giao diện)
  k: 1,           // hệ số sai số: 1 = đã tinh chỉnh, 2 = mới lắp
  slow: 1,        // hệ số tốc độ
  vmax: 340,      // mm/s; lý thuyết 120 vòng/phút × 200 mm = 400 mm/s không tải, lấy 85 % vì có 4 động cơ
  shy: 3,         // mức tránh cho thân robot lấn vào chỗ chưa rà
  tSample: 60,    // giây, hết mốc này thì thôi tìm mẫu
  sweep: 230,     // mm/s khi hút bệnh nhân
  wmax: 2.6,      // rad/s
  turnErr: .55 * PI / 180, drift: .08 * PI / 180, distErr: .007, seeErr: 2.4,
  colorMiss: .03, // xác suất đọc sai một lần, đọc 5 lần lấy đa số
  intakeMiss: .04, clawMiss: .04,
};
export const PORTS = [
  'Động cơ (7): 4 bánh xe, 1 intake, 1 vách phân loại, 1 tay gắp mẫu.',
  'Van solenoid (3 van, 6 mạch khí): cửa đỏ; cửa vàng; cửa xanh + nhả mẫu; đẩy bộ y tế; kẹp trái; kẹp phải. Cửa xanh chung mạch với nhả mẫu được, vì lúc nhả mẫu các ngăn còn trống.',
  'Cảm biến quang (2): đọc màu bệnh nhân, tìm mẫu.',
  'Tổng 12/12 cổng. Giữ hướng bằng cảm biến quán tính có sẵn trong Brain.'].join('\n');
// nhãn cơ cấu: [tên, r, f, cao, mô tả]
export const PARTS = [
  ['Đế 4 động cơ', 78, -72, 34, 'Mỗi bánh một động cơ có encoder, truyền qua cặp bánh răng 24 răng 1:1.\nHai bánh thường phía trước, hai bánh omni phía sau để xoay nhẹ.\nBốn động cơ cho lực kéo và gia tốc tốt hơn hai động cơ, còn tốc độ tối đa vẫn khoảng 0,4 m/s.'],
  ['Intake', 0, 112, 34, 'Hai trục gắn lốp mềm quay ngược chiều nhau, ăn khớp bánh răng, dùng chung 1 động cơ.\nCuốn trụ đỏ, vàng, xanh Ø20 mm trượt đứng trên mặt sân vào trong robot.'],
  ['Cảm biến màu', 0, 84, 62, 'Cảm biến quang nhìn thẳng xuống, cách đỉnh trụ khoảng 2 cm.\nĐọc 5 lần rồi lấy màu chiếm đa số, sau đó ra lệnh cho vách phân loại.'],
  ['Vách phân loại', 0, 26, 40, 'Máng hai vách xoay quanh trục phía trước nhờ 1 động cơ, dừng ở 3 góc: −21°, 0°, +21°.\nMỗi góc nối thẳng vào một ngăn chứa.'],
  ['3 ngăn chứa', 0, -80, 34, 'Trái: đỏ. Giữa: vàng. Phải: xanh. Mỗi ngăn chứa 5 trụ, hở đáy.\nMuốn thả: lùi đuôi vào khu đích, piston nâng cửa sau, robot chạy tới, trụ đứng lại tại chỗ.\nCa vàng: cửa đóng lại sau 2 trụ để chia 2 – 2.'],
  ['Tay gắp + khung ôm', 0, -70, 190, 'Một động cơ qua cặp bánh răng 12:36 (khoẻ gấp 3, chậm còn 1/3) hạ và nâng khung 3 ngàm cách nhau 100 mm, đúng khoảng cách 3 ô của phòng xét nghiệm.\nẤn xuống thì đĩa mẫu tự bập vào ngàm đàn hồi.\nTới phòng xét nghiệm, hai vấu móc mép trước tấm gỗ, ba vành côn lọt vào ba lỗ, piston nhả cả 3 mẫu cùng lúc.'],
  ['Chia 10 bộ y tế', -76, 9, 200, 'Hai cột × 5 khối nạp sẵn. Xi lanh đẩy ngang cặp dưới cùng ra máng, rụt về thì cặp sau rơi xuống.\nPCC trái 1 lần, bệnh viện 3 lần, PCC phải 1 lần: 2 – 6 – 2.'],
  ['Kẹp thanh chắn', 112, 43, 96, 'Mỗi bên hông 2 xi lanh khí nén giữ thanh chắn dựng đứng, nhấc khỏi sân 12 mm.\nTrái: thanh 250 mm. Phải: thanh 280 mm. Nhả từng bên khi robot đã tì vào vách.'],
  ['Brain', 28, 0, 134, PORTS],
];
const ease = t => t * t * (3 - 2 * t), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const N = s => s * SPEC.k * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * PI * Math.random());
const OFF = b => (280 - b.len) / 2; // thanh ngắn kẹp lệch về trước để hai đầu thanh cùng chạm vách
const rear = deg => { const a = deg * PI / 180; return Math.atan2(Math.cos(a), Math.sin(a)); }; // hướng mũi để đuôi chỉ theo góc deg (0 = trái, 90 = xuống)
const rect = (x, y, th, r, f0, f1) => [[-r, f0], [r, f0], [-r, f1], [r, f1]].map(([a, f]) => [x + a * Math.cos(th) + f * Math.sin(th), y + a * Math.sin(th) - f * Math.cos(th)]);
const loc = (x, y, th, px, py) => { const dx = px - x, dy = py - y, s = Math.sin(th), c = Math.cos(th); return [dx * c + dy * s, dx * s - dy * c]; };
const within = (c, e = 1) => c.every(p => p[0] >= -e && p[0] <= R.W + e && p[1] >= 0 && p[1] <= R.L + e); // e: độ võng cho phép của chi tiết
const underFrame = (l, m = 0) => (Math.abs(l[0]) < 160 + m && Math.abs(l[1] - CLAW) < 61 + m) || Math.hypot(Math.abs(l[0]) - HOOK, l[1] - CLAW - 74) < 34 + m;

// ---------- bản đồ khu cách ly: ô lưới 9 mm, mỗi ô là một vị trí tâm mẫu có thể có
const CELLS = []; for (let x = 30; x <= 250; x += 9) for (let y = 931; y <= 1152; y += 9) CELLS.push([x, y]);
const SEE = 22; let VIEWS = null;
function views() { // mọi cung quét hợp lệ, kèm ô nhìn thấy và ô bị thân robot quét qua; tính một lần
  if (VIEWS) return VIEWS; VIEWS = []; const A = [8, 22, 36, 50, 64, 78, 92];
  for (let x = 170; x <= 450; x += 28) for (let y = 836; y <= 965; y += 21) {
    const ok = a => { const th = rear(a); return within(rect(x, y, th, 117, -BL - 1, BL + 1)) && !rect(x, y, th, HW, -HL, HL).some(c => c[0] > 297 && c[0] < 646 && c[1] > 1066) && !R.SPOTS.some(([px, py]) => { const l = loc(x, y, th, px, py); return Math.abs(l[0]) < 131 && Math.abs(l[1]) < 153; }); };
    for (let i = 0; i < A.length; i++) for (let j = i; j < A.length && ok(A[j]); j++) {
      const see = [], hit = []; CELLS.forEach(([cx, cy], n) => { const d = Math.hypot(cx - x, cy - y); if (Math.abs(d + CLAW) < SEE + 12) { let t = Math.atan2(cy - y, x - cx) * 180 / PI; const m = Math.asin(Math.min(1, SEE * .8 / d)) * 180 / PI; if (t > A[i] - m && t < A[j] + m && Math.abs(d + CLAW) < SEE) see.push(n); } if (d < 185) for (let a = A[i]; a <= A[j]; a += 14) { const l = loc(x, y, rear(a), cx, cy); if (Math.abs(l[0]) < 120 && Math.abs(l[1]) < 150) { hit.push(n); break; } } });
      if (see.length) VIEWS.push({ x, y, a0: A[i], a1: A[j], see, hit });
    }
  }
  return VIEWS;
}

setTimeout(views, 1500); // tính sẵn khi rảnh

export class Robot {
  constructor(field, name, color, raw = false) { // raw: giữ rời từng linh kiện, dùng cho trang hướng dẫn lắp
    this.field = field; this.name = name; this.noise = true;
    this.g = new THREE.Group(); field.root.add(this.g);
    this.build(color, raw); this.reset(false);
  }
  build(team, raw) {
    const g = this.g, dk = DARK, gy = GREY, dyn = o => { o.userData.dyn = true; return o; }, V = PI / 2; // thanh đứng/dọc: (0|V, V, V)
    const h1 = 2.5 * P, h2 = 4.5 * P, F = -4.5 * P, B = 5.5 * P, DECK = 73.2; // tâm trục bánh, tâm trục motor, trục trước, trục sau, sàn máy
    const step = n => { for (const p of [g, this.claw]) p?.children.forEach(o => { o.userData.step ??= n; }); };
    const own = (n, ...o) => { const q = new THREE.Group(); g.add(q); q.add(...o); return custom(q, n); };
    // ---- 1. hai khung hông. Mọi lỗ trục nằm đúng lưới 12,7 mm (tính cả nửa bước)
    for (const s of [-1, 1]) {
      beam(g, 18, 1, team, s * 61.8, h1, 0, V, V); beam(g, 16, 1, dk, s * 61.8, h2, 0, V, V); beam(g, 13, 1, dk, s * 48, h1, P / 2, V, V);
      beam(g, 3, 1, gy, s * 54.9, 3.5 * P, P / 2, 0, V, V); beam(g, 3, 1, gy, s * 68.2, 3.5 * P, -7.5 * P, 0, V, V);
      for (const z of [-3.5 * P, 3.5 * P]) post(g, s * 54.9, h1, z, 7.2, 'x');
    }
    step(1);
    // ---- 2, 3. mỗi bánh một động cơ nằm ngang, bánh răng 24 : 24 (tỉ số 1 : 1)
    this.wheels = []; this.gears = [];
    for (const s of [-1, 1]) for (const f of [1, -1]) {
      const z = f > 0 ? F : B;
      motor(g, s * 58.4, h2, z, f > 0 ? 0 : PI, 0, -s * V, 14); const b = dyn(gear(g, s * 68.4, h2, z, 24)); step(2);
      const a = dyn(gear(g, s * 68.4, h1, z, 24)); shaft(g, s * 57, h1, z, 26); collar(g, s * 42.6, h1, z, 'x', 3); this.wheels.push(dyn(wheel(g, s * 82.6, h1, z, f < 0))); this.gears.push(a, b); step(3);
    }
    // ---- 4. nối hai hông: ba thanh ngang trên lưng motor, một thanh trước, một thanh sau
    for (const z of [-20, 24]) { beam(g, 12, 2, gy, 0, DECK, z); for (const s of [-1, 1]) post(g, s * 61.8, 66.7, z, 6.4); }
    beam(g, 11, 1, dk, 0, DECK, -G0); for (const s of [-1, 1]) post(g, s * 61.8, 66.7, -G0, 6.4);
    beam(g, 10, 1, dk, 0, 71, -99); for (const s of [-1, 1]) post(g, s * 60.5, 65.7, -97, 4.2);
    beam(g, 13, 1, gy, 0, h2, 104.8, V); for (const s of [-1, 1]) corner(g, s * 61.8, 66.9, 101, 6.2, 6.6, 13);
    step(4);
    // ---- 5. vách phân loại
    const gate = this.gate = dyn(new THREE.Group()); gate.position.set(0, 0, -G0); g.add(gate); const vane = new THREE.Group(); gate.add(vane); custom(vane, 'Vách phân loại hai cánh');
    for (const s of [-1, 1]) add(vane, rbox(2.4, 22, 64, .8), mat.orange, s * 12.6, 14, 34);
    add(vane, rbox(27, 3, 24, 1), mat.orange, 0, 26.5, 10); shaft(gate, 0, 61, 0, 68, 'y'); collar(gate, 0, 30.5, 0, 'y');
    const gm = motor(g, 0, 93.6, -G0, PI, 0, 0, 0); gm.rotation.set(PI, -V, 0); for (const x of [-25.4, 6.4]) post(g, x, 85, -G0, 17);
    for (const s of [-1, 1]) { own('Má dẫn trụ', add(g, rbox(3, 24, 18, 1), mat.dark, s * 13.4, 15, -67)); post(g, s * 14, 36, -67, 17); }
    step(5);
    // ---- 6. ba ngăn, treo dưới bụng hai motor sau
    own('Bộ 3 ngăn: 4 vách + nắp trong', ...[-39, -13, 13, 39].map(x => add(g, rbox(2.4, 22, 104, .8), x < -13 || x > 13 ? mat.dark : mat.grey, x, 15.5, 64)), add(g, rbox(80, 2, 100, .8), mat.clear, 0, 28, 62));
    for (const x of [-30, 30]) for (const z of [40, 74]) post(g, x, 36.7, z, 15.4);
    step(6);
    // ---- 7. cửa ngăn, mỗi cửa một xi lanh kéo lên
    const tint = [RED, 0xffcd00, 0x009639], lift = [];
    this.doors = [0, 1, 2].map(i => {
      const d = dyn(new THREE.Group()); d.position.set(laneR(i), 0, 118); g.add(d); custom(d, 'Cửa ngăn'); add(d, rbox(22, 22, 2.4, .8), new THREE.MeshStandardMaterial({ color: tint[i], roughness: .5 }), 0, 15.5, 0); add(d, rbox(8, 21, 5, 1), mat.dark, 0, 35, 0);
      lift.push(piston(g, laneR(i), 102, 117.6, PI, 2 * P, V)); post(g, laneR(i), 6 * P, 109.7, 3.6, 'z'); return d;
    }); this.lift = lift; beam(g, 5, 1, gy, 0, 6 * P, 104.8, V); step(7);
    // ---- 8. intake: hai cột lốp mềm quay ngược chiều nhờ bốn bánh răng 36-12-12-36 thẳng hàng
    this.roll = []; const IX = 2.5 * P;
    for (const s of [-1, 1]) {
      const r = dyn(new THREE.Group()); r.position.set(s * IX, 0, -99); g.add(r); this.roll.push(r);
      shaft(r, 0, 51, 0, 98, 'y'); tyre(r, 0, 9.6, 0); tyre(r, 0, 23, 0); collar(r, 0, 33, 0, 'y'); gear(r, 0, 79.8, 0, 36).rotation.z = V;
      const q = dyn(new THREE.Group()); q.position.set(s * P / 2, 79.8, -99); g.add(q); gear(q, 0, 0, 0, 12).rotation.z = V; shaft(q, 0, 0, 0, 24, 'y'); this.roll.push(q);
      post(g, s * 4.5 * P, 79.8, -99, 11);
    }
    beam(g, 10, 1, dk, 0, 88.6, -99); const im = motor(g, IX, 92.4, -99, PI, 0, 0, 0); im.rotation.set(PI, -V, 0); step(8);
    // ---- 9. cảm biến quang đọc màu từ trên xuống, hai tay phễu
    this.eye = sensor(g, 0, 46, -EYE, -V, 0); post(g, 0, 71, -90, 6);
    for (const s of [-1, 1]) { beam(g, 3, 2, team, s * 73, 16, -112, V, s > 0 ? .5 : PI - .5, 0, []); corner(g, s * 68.5, 27, -110, 7, 10, 6); }
    step(9);
    // ---- 10. tay gắp: 1 động cơ, 12 : 36 răng (lực gấp 3), hình bình hành nên khung luôn nằm ngang
    // hai chốt quay lệch chéo 2 bước để khi gập lên hai thanh không chập vào nhau
    const pa = 7.5 * P, za = -ARMF, pb = 9.5 * P, zb = za - 2 * P;
    for (const s of [-1, 1]) {
      beam(g, 8, 1, dk, s * 55.2, 6 * P, za, 0, V, V); beam(g, 8, 1, dk, s * 68.4, 6 * P, za, 0, V, V); beam(g, 7, 1, gy, s > 0 ? 23.4 : -34.4, 7.5 * P, za, 0, V, V);
      for (const x of [61.8, 74.8]) beam(g, 3, 1, gy, s * x, pb, za - P, V, V, 0); shaft(g, s * 60, pb, zb, 38); collar(g, s * 79.8, pb, zb, 'x', 3); collar(g, s * 73.4, pa, za, 'x', 3);
    }
    step(9.5);
    shaft(g, 48, pa, za, 52); shaft(g, -57, pa, za, 32);
    motor(g, 20, pa, zb, 0, 0, -V, 22); this.armGear = [dyn(gear(g, 38, pa, zb, 12)), dyn(gear(g, 38, pa, za, 36))];
    this.bars = [];
    for (const x of [-46, 46]) for (const [h, z, c] of [[pa, za, team], [pb, zb, dk]]) { const b = dyn(new THREE.Group()); b.position.set(x, h, z); g.add(b); beam(b, 12, 1, c, 0, 0, ARM / 2, V, V, 0, []); this.bars.push(b); }
    step(10);
    // ---- 11. khung 3 ngàm: tấm giữa và hai tấm ngoài, chừa khe cho tay gắp chui qua khi gập
    const c = this.claw = dyn(new THREE.Group()); g.add(c);
    beam(c, 6, 2, gy, 0, 47.4, 0); for (const x of [-1, 1]) {
      beam(c, 6, 2, gy, x * 88.9, 47.4, 0); for (const q of [39.6, 52.4]) beam(c, 6, 1, team, x * q, 7 * P, 0, 0, V, V); for (const q of [33.2, 58.8]) beam(c, 3, 1, gy, x * q, pb, -P, V, V, 0);
      shaft(c, x * 46, pa, 0, 26); shaft(c, x * 46, pb, -2 * P, 38); collar(c, x * 57.2, pa, 0, 'x', 3); collar(c, x * 63.6, pb, -2 * P, 'x', 3);
    }
    beam(c, 10, 1, team, 0, 130.3, 0);
    this.clips = [];
    for (const k of [-1, 0, 1]) { // ngàm đàn hồi: vành côn hở và 2 càng trước, sau
      const m = new THREE.Group(); m.position.x = k * PITCH; c.add(m); custom(m, 'Vành ôm mẫu Ø58');
      add(m, new THREE.CylinderGeometry(29.2, 28.5, 16, 48, 1, true, .55, PI - 1.1), mat.ring, 0, 9, 0); add(m, new THREE.CylinderGeometry(29.2, 28.5, 16, 48, 1, true, PI + .55, PI - 1.1), mat.ring, 0, 9, 0);
      for (const s of [-1, 1]) { corner(c, k * PITCH, 46.5, s * 18.5, 10, 7, 12); const f = dyn(new THREE.Group()); f.position.set(k * PITCH, 44, s * 27); c.add(f); beam(f, 3, 1, dk, 0, -21, 0, 0, V, V, [2]); custom(add(f, rbox(18, 5, 5, 1), mat.flap, 0, -41, -s * .6), 'Đệm cao su'); f.s = s; this.clips.push(f); }
      for (const s of [-1, 1]) add(m, rbox(3, 30, 10, 1), mat.grey, s * 27.6 - k * (s * k > 0 ? 3 : 0), 29.5, 0);
    }
    step(11);
    // ---- 12. vấu ôm mép phòng xét nghiệm, xi lanh nhả mẫu, cảm biến tìm mẫu
    for (const x of [-HOOK, HOOK]) { beam(c, 6, 1, team, x, 53.9, -40, 0, V); beam(c, 4, 1, gy, x, 31, -76, 0, V, V, [3]); custom(add(c, rbox(12, 4, 9, 1), mat.flap, x, 8, -79), 'Đệm cao su'); }
    this.clawPush = piston(c, 5, 57, 19, V, 2 * P); this.eye2 = sensor(c, 0, 23.4, 0, -V, 0); step(12);
    // ---- 13. băng đạn bộ y tế, kê cao để hai xi lanh kẹp chui phía dưới
    const U = 9.2; beam(g, 9, 1, dk, -68.6, 97, P, 0, V); for (const z of [-20, 24]) post(g, -68.6, 85.1, z, 17.4);
    const box = [-35.5, -9.3, 17].map(z => add(g, rbox(27, 134, 1.8, .7), mat.clear, -76, 161 + U, z)); box.push(add(g, rbox(2, 112, 54, .8), mat.clear, -61.5, 181.4, -9.3), add(g, rbox(29, 3, 56, 1), mat.dark, -76, 92.5 + U, -9.3)); own('Băng đạn 2 cột (nhựa trong)', ...box);
    for (const z of [-40, 21.4]) { beam(g, 10, 1, dk, -66, 164.2, z, 0, V, V, [0, 4, 9]); if (z > 0) corner(g, -66, 104.5, z + 7.4, 9, 8, 8); }
    step(13);
    // ---- 14. xi lanh đẩy cặp bộ y tế dưới cùng; mui phía sau đỡ chồng phía trên khi đang đẩy
    this.push = dyn(new THREE.Group()); this.push.position.set(0, 0, -9.3); g.add(this.push); const hood = new THREE.Group(); this.push.add(hood); custom(hood, 'Mặt đẩy có mui'); add(hood, rbox(2.5, 18, 48, .8), mat.orange, -60, 113.6, 0); add(hood, rbox(27, 2, 48, .8), mat.orange, -47.5, 122.2, 0);
    this.kitPush = piston(g, -24.2, 112, -9.3, -V, 2 * P, PI); post(g, -8, 91, -13, 28.6);
    this.ramp = dyn(new THREE.Group()); this.ramp.position.set(-91, 91 + U, -9.3); g.add(this.ramp); custom(this.ramp, 'Cửa hông bộ y tế'); add(this.ramp, rbox(2.5, 82, 56, 1), mat.clear, 0, 41, 0); step(14);
    // ---- 15. kẹp thanh chắn: xi lanh kéo càng vào, thanh tì lên hai cọc chặn
    this.jaws = [-1, 1].map(s => {
      const zs = [-3.5 * P, 3.5 * P], j = zs.map(z => piston(g, s * 57, 80, z, -s * V, 2 * P)); zs.forEach(z => post(g, s * 61.8, 68.5, z, 10));
      const pad = zs.map(z => { const h = dyn(new THREE.Group()); g.add(h); h.position.set(0, 0, z); beam(h, 3, 1, gy, s * 119, 70, 0, 0, 0, V, []); custom(add(h, rbox(24, 4, 12, 1.5), mat.grey, s * 105, 85, 0), 'Càng nối xi lanh'); custom(add(h, rbox(2, 16, 12, .8), mat.flap, s * 115, 62, 0), 'Đệm cao su'); return h; });
      post(g, s * 79.5, h2, P / 2, 29, 'x'); post(g, s * 88.3, h2, 104.8, 11, 'x'); for (const [y, z] of [[h2, P / 2], [h2, 104.8]]) custom(add(g, rbox(1.6, 14, 14, .6), mat.flap, s * 94.8, y, z), 'Đệm cao su');
      return e => { j.forEach(f => f(e)); pad.forEach(h => { h.position.x = s * e * 16; }); };
    }); step(15);
    // ---- 16. khí nén
    tank(g, 68, 77, -71); post(g, 62, 70.2, -80, 13); pump(g, 83.9, 65, 86); solenoid(g, -65, 92.2, -78); solenoid(g, -65, 145.6, -78); for (const x of [-19, 19]) for (const z of [-97, -59]) post(g, -65 + x, 132.9, z, 25.4); solenoid(g, -16.6, 93.4, 28); for (const x of [-30, -4]) post(g, x, 84.8, 24, 16.6); step(16);
    // ---- 17. ống khí 4 mm (vẽ một ống cho mỗi xi lanh)
    const tb = pts => custom(cable(g, pts, mat.tube, 1.9), 'Ống khí 4 mm');
    tb([[68, 176, -71], [30, 186, -84], [-20, 196, -90], [-54, 178, -84]]); tb([[84, 99, 60], [99, 134, 20], [94, 160, -40], [68, 168, -54]]); tb([[-54, 177, -78], [-34, 172, -30], [-24, 146, 6], [-18, 125, 22]]);
    tb([[-28, 125, 26], [-46, 150, 40], [-60, 142, 100], [-26, 124, 131]]); tb([[-8, 125, 26], [-20, 156, 60], [-36, 142, 112], [0, 124, 131]]); tb([[-58, 177, -88], [-30, 176, -40], [6, 160, 30], [14, 142, 104], [26, 124, 131]]); tb([[-62, 177, -84], [-40, 186, -30], [-32, 190, 40], [-8, 203, 78]]);
    tb([[-78, 124, -84], [-60, 118, -52], [-30, 100, -40], [-36, 97, -20]]); tb([[-70, 124, -84], [-52, 110, -54], [-40, 94, -45]]); tb([[-56, 124, -88], [-20, 100, -76], [18, 96, -52], [36, 94, -45]]); step(17);
    // ---- 18. Brain xoay dọc để 12 cổng quay ra hai bên
    for (const x of [34, 72]) for (const z of [-20, 24]) post(g, x, 86.2, z, 19.4);
    this.brain = brain(g, 57.6, 93, 1, -V); const pt = this.brain.port; this.ports = Array.from({ length: 12 }, (_, i) => pt(i + 1)); step(18);
    // ---- 19. dây. T: năm cổng sát băng đạn trở vào; N: phía bên phải. Xếp từ trước ra sau
    const W = (n, ...pts) => wire(g, pt(n), pts), T = [7, 8, 9, 10, 11, 12], N = [1, 2, 3, 4, 5, 6]; for (const q of [T, N]) if (pt(q[0])[0].z > pt(q[5])[0].z) q.reverse();
    this.wiring = { van2: T[0], vach: T[1], van3: T[2], van1: T[3], tay: T[4], mau2: T[5], intake: N[0], truocPhai: N[1], mau: N[2], truocTrai: N[3], sauPhai: N[4], sauTrai: N[5] };
    W(T[0], [8, 142, -40], [-20, 160, -58], [-46, 166, -56], [-52, 158, -55]); W(T[1], [8, 140, -28], [2, 148, -40], [-8, 143, -56]); W(T[2], [10, 134, -10], [-6, 142, -30], [-36, 122, -46], [-48, 106, -55]); W(T[3], [10, 134, 6], [2, 136, 2], [-10, 112, 5]); W(T[4], [8, 138, 24], [2, 132, 44], [-8, 119, 60]); W(T[5], [10, 146, 38], [16, 176, 50], [14, 188, 52], [6, 166, 54]);
    W(N[0], [106, 120, -40], [92, 142, -56], [48, 150, -80], [28, 142, -94]); W(N[1], [106, 106, -26], [90, 88, -28], [46, 72, -30], [36, 69, -36]); W(N[2], [106, 106, -14], [88, 86, -4], [30, 74, -40], [6, 62, -70]); W(N[3], [106, 104, 2], [88, 84, 2], [10, 80, 2], [-28, 69, -30]); W(N[4], [106, 104, 20], [90, 86, 24], [48, 80, 40], [36, 69, 46]); W(N[5], [106, 104, 34], [90, 88, 40], [10, 80, 42], [-28, 69, 46]);
    step(19);
    this.led = mat.led.clone(); this.lamp = dyn(new THREE.Group()); g.add(this.lamp);
    if (!raw) {
    // các chi tiết nằm trên sàn phân loại, ẩn được để nhìn xuống vách và 3 ngăn
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), keep = new Set([...this.roll, ...this.doors]);
    const all = g.children.slice(), high = o => !keep.has(o) && new THREE.Box3().setFromObject(o).applyMatrix4(inv).min.y > 26.9 || o === gm || o === c || this.bars.includes(o), up = all.filter(high), lo = all.filter(o => !up.includes(o));
    const nest = L => { const out = []; L.forEach(o => o.traverse(q => q !== o && !o.userData.dyn && q.userData.dyn && out.push(q))); return out; }, extra = nest(up), upDyn = up.filter(o => o.userData.dyn);
    this.upper = [...merge(g, up), ...upDyn, ...extra]; merge(g, lo); for (const o of all.filter(o => o.userData.dyn && !(o === c))) merge(o); merge(c); this.clips.forEach(f => merge(f)); extra.forEach(o => { if (!o.isMesh) merge(o); });
    }
    this.aim = new THREE.Group(); this.aim.visible = false; g.add(this.aim);
    const am = new THREE.MeshBasicMaterial({ color: 0xe0202c, transparent: true, opacity: .85, depthWrite: false });
    for (const [x, z, r] of [[0, -132, 11], ...[-1, 0, 1].map(k => [k * PITCH, -CLAW, 29])]) { const m = new THREE.Mesh(new THREE.RingGeometry(r, r + 2.6, 44), am); m.rotation.x = -PI / 2; m.position.set(x, 4, z); this.aim.add(m); }
  }

  xray(on) { this.upper.forEach(o => { o.visible = !on; }); }

  reset(preload = true) {
    Object.assign(this, START, { t: 0, v: 0, w: 0, ds: 0, turn: [0, 0], armA: STOW * PI / 180, spin: 0, spinA: 0, gateA: 0, gateT: 0, last: null, lane: [[], [], []], way: [], door: [0, 0, 0], shut: [], held: [null, null, null], bad: [], open: 0, jaw: [0, 0], ramp_: 0, padA: 0, clampL: null, clampR: null, tweens: [], bg: [], proc: null, intake: false, done: false, status: 'Nạp sẵn 10 bộ y tế và 2 thanh chắn, nằm trọn trong khu xuất phát', kits: [], log: { misread: 0, lost: 0 } });
    this.bx = this.x; this.by = this.y; this.bth = this.th; this.gy = 0; this.dt = 0;
    this.field.items.forEach(i => { i.skip = 0; i.moved = 0; i.under = null; });
    if (preload) { // rulebook: bộ y tế và thanh chắn được gắn sẵn vào robot, miễn là nằm trọn trong khu xuất phát
      this.kits = this.field.of('kit').slice(); this.kits.forEach(k => { k.holder = 'mag'; });
      const [big, small] = this.field.of('beam'); this.clampL = small; this.clampR = big;
      for (const b of [big, small]) Object.assign(b, { holder: 'clamp', lift: 12, flat: false });
    }
    this.pose();
  }
  box() { return R.obb(this.x, this.y, this.th - PI / 2, HL, HW); }
  world(r, f) { const s = Math.sin(this.th), c = Math.cos(this.th); return [this.x + r * c + f * s, this.y + r * s - f * c]; }
  local(x, y) { return loc(this.x, this.y, this.th, x, y); }
  get inside() { return [...this.way, ...this.lane.flat()]; }
  cargo(type, color) { return type === 'kit' ? this.kits : type === 'sample' ? this.held.filter(Boolean) : color ? this.lane[LANES.indexOf(color)] : this.inside; }
  kitPos(i) { return [-76, (i % 2 ? -4 : 22), 103.7 + (i >> 1) * 20.4]; }

  pose() {
    const hold = (it, r, f, h, rot = this.th) => { [it.x, it.y] = this.world(r, f); it.h = h; it.rot = rot; };
    for (const p of this.inside) hold(p, p.lr, p.lf, .3);
    this.kits.forEach((k, i) => { if (k.holder === 'mag') hold(k, ...this.kitPos(i)); });
    const tf = ARMF - ARM * Math.cos(this.armA), th = ARM * Math.sin(this.armA);
    this.held.forEach((s, k) => { if (s) hold(s, (k - 1) * PITCH, tf, th + .6); });
    [this.clampL, this.clampR].forEach((b, i) => { if (b?.holder === 'clamp') hold(b, i ? CLAMP : -CLAMP, OFF(b), b.lift ?? 12, this.th - PI / 2); });
    if (this.headless) return;
    this.g.position.set(this.x - R.W / 2, .4, this.y); this.g.rotation.y = -this.th;
    this.wheels.forEach((w, i) => { w.rotation.x = -this.turn[i >> 1]; }); this.gears.forEach((q, i) => { q.rotation.x = (i % 2 ? 1 : -1) * this.turn[i >> 2]; });
    this.gate.rotation.y = this.gateA; this.roll.forEach((r, i) => { r.rotation.y = [1, -3, -1, 3][i] * this.spinA; });
    this.doors.forEach((d, i) => { d.position.y = this.door[i] * 24; this.lift[i](1 - this.door[i]); });
    this.bars.forEach(b => { b.rotation.x = -this.armA; }); this.armGear[1].rotation.x = -this.armA; this.armGear[0].rotation.x = this.armA * 3 + .26; this.claw.position.set(0, th, -tf);
    this.clips.forEach(f => { f.rotation.x = -f.s * this.open * .22; }); this.clawPush(this.open);
    this.jaws.forEach((j, i) => j(this.jaw[i])); this.ramp.rotation.z = this.ramp_ * 2.62; this.push.position.x = -25.4 * this.padA; this.kitPush(this.padA);
    const n = c => this.lane[LANES.indexOf(c)].length + ''; this.brain.draw(this.name, [['Ca đỏ', n('red'), '#d22630'], ['Ca vàng', n('yellow'), '#ffcd00'], ['Ca xanh', n('green'), '#009639'], ['Bộ y tế', this.kits.length + '', '#8b9092']]);
    this.led.emissive.setHex({ red: 0xff2a20, yellow: 0xffd21a, green: 0x2dff5a }[this.last] || 0xbfd8ff);
  }

  // ---------- chuyển động, mỗi yield là một bước this.dt
  *wait(t) { while (t > 0) { t -= this.dt; yield; } }
  *anim(k, to, T) { const a = this[k]; for (let t = 0; t < T;) { t = Math.min(T, t + this.dt); this[k] = a + (to - a) * ease(t / T); yield; } }
  *arm(deg, T) { yield* this.anim('armA', deg * PI / 180, T); }
  *face(th, each, wmax = SPEC.wmax) {
    const e = this.noise; if (e) this.gy += N(SPEC.drift);
    const goal = th + (e ? this.gy + N(SPEC.turnErr) : 0); let w = 0; const far = Math.abs(wrap(goal - this.th)) > .05;
    for (;;) {
      const d = wrap(goal - this.th); if (Math.abs(d) < .001) break;
      w = Math.min(w + 11 * this.dt, wmax * SPEC.slow, Math.sqrt(2 * 9 * Math.abs(d)) + .03);
      const s = Math.min(Math.abs(d), w * this.dt) * Math.sign(d); this.th += s; this.turn[0] += s * TRACK / WR; this.turn[1] -= s * TRACK / WR;
      this.keepIn(); this.shove(); each?.(); yield;
    }
    this.th = wrap(this.th); this.bth = th; if (far) yield* this.wait(.08);
  }
  *go(x, y, { back = false, v: vm = SPEC.vmax, each } = {}) {
    const len = Math.hypot(x - this.bx, y - this.by); if (len < 1.5) return;
    const a = Math.atan2(x - this.bx, -(y - this.by)), k = this.noise ? 1 + N(SPEC.distErr) : 1; let v = 0;
    if (back === 'auto') back = Math.cos(a - this.th) < 0;
    yield* this.face(a + (back ? PI : 0));
    const ux = Math.sin(a), uy = -Math.cos(a), sg = back ? -1 : 1;
    for (;;) {
      const rem = (x - this.bx) * ux + (y - this.by) * uy; if (rem <= .3) break;
      v = Math.min(v + 1000 * this.dt, vm * SPEC.slow, Math.sqrt(2 * 850 * rem) + 8);
      const s = Math.min(rem, v * this.dt); this.bx += ux * s; this.by += uy * s; this.roll_(s * k * sg); each?.(); yield;
    }
  }
  roll_(s) { this.x += Math.sin(this.th) * s; this.y -= Math.cos(this.th) * s; this.ds += s; this.turn[0] += s / WR; this.turn[1] += s / WR; this.keepIn(); this.shove(); }
  boxes() { return [this.box(), ...[this.clampL, this.clampR].map((b, i) => { if (b?.holder !== 'clamp') return null; const [x, y] = this.world(i ? CLAMP : -CLAMP, OFF(b)); return R.obb(x, y, this.th - PI / 2, b.len / 2, 10); }).filter(Boolean)]; }
  keepIn() { const c = this.boxes().flatMap(R.corners), xs = c.map(p => p[0]), ys = c.map(p => p[1]); this.x += Math.max(0, -Math.min(...xs)) - Math.max(0, Math.max(...xs) - R.W); this.y += Math.max(0, R.YMIN - Math.min(...ys)) - Math.max(0, Math.max(...ys) - R.L); }
  *ram(axis, target, sg) { // tì sát vách: vừa đúng chỗ, vừa sửa góc và vị trí
    const T = .3, a = this[axis], th0 = this.th, want = this.bth;
    for (let t = 0; t < T;) { t = Math.min(T, t + this.dt); const e = t / T; this[axis] = a + (target - a) * e; this.th = th0 + wrap(want - th0) * e; this.turn[0] += sg * 60 * this.dt / WR; this.turn[1] += sg * 60 * this.dt / WR; yield; }
    this.gy = 0; this['b' + axis] = target;
  }

  // ---------- va chạm: thân robot xô mọi quân nó chạm phải
  shove() {
    const body = this.box();
    for (const it of this.field.items) {
      if (it.holder) continue;
      const q = it.type === 'beam' ? R.beamBox(it) : R.obb(it.x, it.y, this.th, it.r, it.r);
      if (it.under === this) { if (R.sat(body, q)) continue; it.under = null; }
      const l = this.local(it.x, it.y); if (it.type !== 'beam' && (Math.abs(l[0]) > 170 || Math.abs(l[1]) > 190)) continue;
      if (it.type === 'patient' && Math.abs(l[0]) < 32 && l[1] > 60) { // trong phễu intake
        if (l[1] < 119 && this.intake && this.suck(it)) continue;
        if (l[1] < 113) { [it.x, it.y] = this.world(l[0] * .9, 113); this.field.clamp(it); } continue;
      }
      for (const b of it.type === 'sample' ? [body] : this.boxes()) { const p = R.sat(b, q); if (p) { it.x += p.x; it.y += p.y; it.moved += Math.hypot(p.x, p.y); this.field.clamp(it); if (it.type === 'sample') for (const o of this.field.items) { // hai đĩa mẫu chạm nhau thì đẩy nhau
          const d = Math.hypot(o.x - it.x, o.y - it.y); if (o === it || o.type !== 'sample' || o.holder || d >= 56 || R.slotOf(o) >= 0) continue;
          const e = (56 - d) / (d || 1); o.x += (o.x - it.x) * e; o.y += (o.y - it.y) * e; o.moved += 56 - d; this.field.clamp(o); this.field.settle(o);
        }
        if (it.type !== 'beam') this.field.settle(it); } }
    }
  }
  suck(it) {
    if (it.skip > this.t || this.inside.length >= 13 || this.way.some(p => p.lf > 88)) return false;
    if (this.noise && Math.random() < SPEC.intakeMiss * SPEC.k) { it.skip = this.t + .3; const l = this.local(it.x, it.y);[it.x, it.y] = this.world(l[0] + N(7), l[1] + 4); this.log.lost++; return false; }
    const l = this.local(it.x, it.y); it.holder = 'lane'; it.lr = l[0]; it.lf = l[1]; it.to = null; this.way.push(it); return true;
  }
  sort(dt) { // trụ đứng yên trên sân khi robot chạy tới, nên trôi dần về cuối ngăn; intake chỉ đẩy đoạn đầu
    const mv = Math.max(0, this.ds); this.ds = 0;
    for (const p of [...this.way]) {
      const was = p.lf; p.lf -= mv + (this.spin > 0 && p.lf > G0 - 8 ? 170 * dt : 0);
      if (p.to === null && p.lf <= EYE) { // đọc màu 5 lần, lấy đa số
        let ok = 0; for (let k = 0; k < 5; k++) if (!this.noise || Math.random() > SPEC.colorMiss * SPEC.k) ok++;
        this.last = ok >= 3 ? p.color : LANES.filter(c => c !== p.color)[Math.random() * 2 | 0]; if (ok < 3) this.log.misread++;
        p.to = LANES.indexOf(this.last); const n = i => this.lane[i].length + this.way.filter(q => q !== p && q.to === i).length;
        if (n(p.to) >= CAP) p.to = [1, 0, 2].find(i => n(i) < CAP) ?? 1;
      }
      const first = this.way.find(q => q.to !== null && q.lf > G1);
      if (first === p) this.gateT = Math.atan2(laneR(p.to), G0 - G1); // vách chờ trụ trước ra hết rồi mới đổi góc
      if (p.lf < G0 + 11 && was >= G0 + 11 - 1e-6 && (first !== p || Math.abs(this.gateA - this.gateT) > .06)) p.lf = G0 + 11;
      p.lr += ((p.lf > G0 ? 0 : laneR(p.to) * Math.min(1, (G0 - p.lf) / (G0 - G1))) - p.lr) * Math.min(1, p.lf > G0 ? dt * 14 : 1);
      if (p.lf <= G1) { p.lr = laneR(p.to); this.lane[p.to].push(p); this.way.splice(this.way.indexOf(p), 1); }
    }
    this.lane.forEach(l => l.forEach((p, i) => { p.lf = Math.max(LF0 + i * LGAP, p.lf - mv); }));
    const d = this.gateT - this.gateA; this.gateA += Math.sign(d) * Math.min(Math.abs(d), 9 * dt);
    this.shut = this.shut.filter(s => { s.left -= mv; if (s.left > 0) return true; this.bg.push(this.shutDoor(s.i)); return false; });
  }
  *slideDoor(i, to) { const a = this.door[i]; for (let t = 0; t < 1;) { t = Math.min(1, t + this.dt / .12); this.door[i] = a + (to - a) * t; yield; } }
  *shutDoor(i) { yield* this.slideDoor(i, 0); }
  fly(it, end, T, arc, done) { it.holder ||= 'move'; this.tweens.push({ it, x: it.x, y: it.y, h: it.h, rot: it.rot, end, T, arc, done, t: 0 }); }

  // ---------- các thao tác
  *release(color, n) { // nâng cửa sau của ngăn; robot chạy tới thì n trụ đầu đứng lại trên sân
    const i = LANES.indexOf(color); if (!this.lane[i].length) return;
    yield* this.slideDoor(i, 1);
    const out = this.lane[i].splice(0, n);
    for (const p of out) { [p.x, p.y] = this.world(p.lr + (this.noise ? N(1.2) : 0), p.lf); p.holder = null; p.under = this; p.skip = 1e9; this.field.clamp(p); this.field.settle(p); }
    this.shut.push({ i, left: out.length * LGAP + 6 });
  }
  *kick() { // xi lanh đẩy ngang, nhả 1 cặp bộ y tế xuống máng bên trái
    if (!this.kits.length) return; if (!this.ramp_) yield* this.anim('ramp_', 1, .25);
    const two = this.kits.splice(0, 2); let n = two.length;
    two.forEach((k, i) => { k.holder = 'move'; const e = this.world(-136 + (this.noise ? N(4) : 0), (i ? -4 : 22) + (this.noise ? N(1.5) : 0)), rot = this.th + (this.noise ? N(.1) : 0); this.fly(k, () => [...e, 0, rot], .34, 6, () => { k.holder = null; k.x = e[0]; k.y = e[1]; this.field.clamp(k); this.field.settle(k); n--; }); });
    yield* this.anim('padA', 1, .22); while (n) yield; yield* this.anim('padA', 0, .2);
  }
  *unclamp(key) {
    const b = this[key], i = key === 'clampL' ? 0 : 1; if (!b) return;
    for (let t = 0; t < 1;) { t = Math.min(1, t + this.dt / .3); this.jaw[i] = t; b.lift = 12 * (1 - t); yield; }
    b.holder = null; b.h = 0; b.lift = null; this[key] = null; yield* this.wait(.1); this.bg.push(this.rejaw(i));
  }
  *rejaw(i) { yield* this.wait(1.2); for (let t = 0; t < 1;) { t = Math.min(1, t + this.dt / .3); this.jaw[i] = 1 - t; yield; } }
  *align(x, y, k, err) { // chỉnh tinh theo cảm biến quang trên khung: tiến/lùi rồi xoay cho ngàm k vào đúng mục tiêu
    const e = this.noise ? err : 0, tx = x + N(e), ty = y + N(e), rk = (k - 1) * PITCH, l = this.local(tx, ty);
    let m = l[1] + Math.sqrt(Math.max(0, rk * rk + CLAW * CLAW - l[0] * l[0]));
    if (Math.abs(m) > 45) return 99;
    while (Math.abs(m) > .05) { const s = Math.sign(m) * Math.min(Math.abs(m), 150 * this.dt); this.roll_(s); this.bx += Math.sin(this.th) * s; this.by -= Math.cos(this.th) * s; m -= s; yield; }
    const q = this.local(tx, ty); let a = wrap(Math.atan2(q[0], q[1]) - Math.atan2(rk, CLAW));
    while (Math.abs(a) > 1e-4) { const s = Math.sign(a) * Math.min(Math.abs(a), 1.3 * this.dt); this.th += s; a -= s; yield; }
    yield* this.wait(.12); const z = this.local(x, y); return Math.hypot(z[0] - rk, z[1] - CLAW);
  }
  // các tư thế gắp hợp lệ cho mẫu s bằng ngàm k: khung lọt giữa các vách, không đè mẫu khác, thân không chạm gì
  poses(s, free, others, push) { // push: chấp nhận thân xô mẫu khác khi không còn cách nào
    const out = [], stay = this.field.items.filter(i => i.type === 'patient' && !i.holder && i.x < 400 && i.y > 600), beams = this.clampL || this.clampR;
    for (const k of free) for (let a = -40; a <= 130; a += 2.5) {
      const th = rear(a), r = (k - 1) * PITCH, x = s.x - r * Math.cos(th) - CLAW * Math.sin(th), y = s.y - r * Math.sin(th) + CLAW * Math.cos(th);
      if (!within(rect(x, y, th, 129.2, CLAW - 29.2, CLAW + 29.2), 1.6) || !within(rect(x, y, th, beams ? 117 : 91, beams ? -BL - 1 : -HL - 1, beams ? BL + 1 : HL + 1))) continue;
      if (stay.some(p => { const l = loc(x, y, th, p.x, p.y); return Math.abs(l[0]) < 131 && Math.abs(l[1]) < 153; })) continue;
      if (rect(x, y, th, HW, -HL, HL).some(c => c[0] > 297 && c[0] < 646 && c[1] > 1066)) continue; // được leo mép tấm gỗ 3 mm nhưng không chạm ô
      if ((push ? [s] : [s, ...others]).some(o => { const l = loc(x, y, th, o.x, o.y); return Math.abs(l[0]) < 119 && Math.abs(l[1]) < 149; })) continue;
      if (others.some(o => underFrame(loc(x, y, th, o.x, o.y), 5)) || this.bad.some(b => b.s === s && b.k === k && Math.abs(b.th - th) < .1)) continue;
      out.push({ s, k, x, y, th });
    }
    return out;
  }
  best(from, S, free, push) { // thử mọi thứ tự và cách chia ngàm, chọn cách gắp được nhiều nhất và nhanh nhất
    let top = { n: 0, c: 0, path: [] };
    for (const s of S) {
      const o = S.filter(q => q !== s), all = this.poses(s, free, o, push), cost = p => Math.hypot(p.x - from.x, p.y - from.y) / 300 + Math.abs(wrap(p.th - from.th)) / 2.2;
      for (const k of free) {
        const p = all.filter(p => p.k === k).sort((a, b) => cost(a) - cost(b))[0]; if (!p) continue;
        const z = this.best(p, o, free.filter(q => q !== k), push), n = z.n + 1, c = z.c + cost(p); if (n > top.n || (n === top.n && c < top.c)) top = { n, c, path: [p, ...z.path] };
      }
    }
    return top;
  }
  *takeSample(p) {
    yield* this.go(p.x, p.y, { back: 'auto' }); yield* this.face(p.th);
    for (let i = 0; i < 2; i++) {
      const e = yield* this.align(p.s.x, p.s.y, p.k, SPEC.seeErr); if (e > 40) return false;
      const jam = this.field.of('sample').some(o => o !== p.s && !o.holder && underFrame(this.local(o.x, o.y)));
      yield* this.arm(0, .3);
      if (!jam && (!this.noise || (e < 8 && Math.random() > SPEC.clawMiss * SPEC.k))) { this.held[p.k] = p.s; p.s.holder = 'claw'; yield* this.arm(HOVER, .28); return true; }
      yield* this.arm(HOVER, .28); if (jam) return false;
    }
    return false;
  }
  *putSamples(d = 0) { // d: dịch khung d ô khi chỉ còn một ô trống
    // khung ôm mép tấm, vành côn lọt lỗ, một piston nhả cả 3 mẫu
    const cx = R.SLOTS[1][0] + d * PITCH, cy = R.SLOTS[1][1], e = yield* this.align(cx, cy, 1, 2); yield* this.arm(1.3, .3);
    if (e < 9) { // vành côn tự kéo khung vào đúng tâm lỗ
      const [x, y, th] = [this.x, this.y, this.th], h = this.noise ? N(.5) : 0;
      for (let t = 0; t < 1;) { t = Math.min(1, t + this.dt / .2); this.x = x + (cx + h - x) * t; this.y = y + (cy + CLAW - y) * t; this.th = th + wrap(-th) * t; yield; }
    }
    yield* this.anim('open', 1, .12);
    this.held.forEach((s, k) => { if (!s) return; this.held[k] = null; s.holder = null;[s.x, s.y] = this.world((k - 1) * PITCH, CLAW); const q = R.SLOTS[k + d]; if (e < 9 && Math.hypot(s.x - q[0], s.y - q[1]) > 2) { s.x = q[0] + 1; s.y = q[1]; } this.field.settle(s); });
    yield* this.wait(.2); yield* this.arm(HOVER, .28); this.open = 0;
    if (e < 9) { this.bx = cx; this.by = cy + CLAW; this.gy = 0; this.bth = 0; } // ôm được tấm nghĩa là biết chính xác mình ở đâu
  }

  // ---------- chương trình tự động
  *plan() {
    const S = PI, E = PI / 2, sw = { v: SPEC.sweep }, lane = 262, rl = R.YMIN + HL, bk = { back: true };
    yield* this.samples();
    this.status = 'Hút bệnh nhân hàng dưới, cảm biến màu lái vách phân loại'; this.bg.push(this.arm(STOW, .6));
    yield* this.go(552, 650); this.intake = true; this.spin = 1; yield* this.go(243, 650, sw); yield* this.go(900, 650, sw);
    if (this.inside.length < 6 && this.t < 74) { this.status = 'Đếm thiếu trụ: quét lại hàng dưới'; yield* this.go(243, 650, sw); }
    this.status = 'Hút bệnh nhân hàng trên, cảm biến màu lái vách phân loại';
    yield* this.go(600, 650); yield* this.go(600, 450); yield* this.go(900, 450, sw); yield* this.go(243, 450, sw);
    if (this.inside.length < 12 && this.t < 76) { this.status = 'Đếm thiếu trụ: quét lại hàng trên'; yield* this.go(900, 450, sw); yield* this.go(243, 450, sw); }
    // ---- thanh chắn
    this.status = 'Dựng thanh chắn ngắn, tì vào vách ngoài cho thẳng';
    yield* this.go(164, 640); this.intake = false; this.spin = 0; yield* this.go(164, 1034); yield* this.face(S); yield* this.ram('y', 1041, 1); yield* this.unclamp('clampL');
    this.status = 'Dựng thanh chắn dài, đẩy khép kín khu cách ly';
    yield* this.go(170, 765, bk); yield* this.go(430, 803); yield* this.face(E); yield* this.go(147, 803, bk); yield* this.ram('x', 140, -1); yield* this.unclamp('clampR'); yield* this.nudge();
    // ---- khu y tế: luôn lùi đuôi vào, tì vách, nâng cửa rồi chạy tới
    this.status = 'PCC trái: thả 2 ca vàng và 2 bộ y tế';
    yield* this.go(430, 790); yield* this.go(154, 420, bk); yield* this.dock(154, rl + 4, S, 'y', rl); yield* this.release('yellow', 2);
    yield* this.go(154, lane); yield* this.face(E); yield* this.kick();
    this.status = 'Bệnh viện: 6 bộ y tế và ca đỏ';
    yield* this.go(352, lane); yield* this.kick(); yield* this.go(408, lane); yield* this.kick();
    yield* this.go(590, lane); yield* this.dock(590, rl + 4, S, 'y', rl); yield* this.release('red', 9); yield* this.go(590, lane); yield* this.go(700, lane); yield* this.face(E); yield* this.kick();
    this.status = 'PCC phải: 2 bộ y tế và ca vàng';
    yield* this.go(988, lane); yield* this.dock(988, rl + 4, S, 'y', rl); yield* this.release('yellow', 9); yield* this.go(988, lane); yield* this.face(E); yield* this.kick();
    this.status = 'Đưa ca xanh về khu hồi phục';
    yield* this.go(985, 600); yield* this.dock(985, R.L - HL - 4, 0, 'y', R.L - HL); yield* this.release('green', 9); yield* this.go(985, 900);
    this.status = 'Hoàn thành chương trình'; this.done = true;
  }
  *dock(x, y, th, ax, to) { yield* this.face(th); yield* this.go(x, y, { back: true }); yield* this.face(th); yield* this.ram(ax, to, -1); }
  *samples() {
    const all = this.field.of('sample'), seen = new Set(this.field.known ? all : []); // Junior: vị trí mẫu cố định, không cần rà
    const fog = new Uint8Array(CELLS.length).fill(1); // ô chưa rà
    const look = () => { const [x, y] = this.world(0, ARMF - ARM * Math.cos(this.armA)); if (x < 300 && y > 870) for (let i = 0; i < CELLS.length; i++) if (fog[i] && Math.hypot(CELLS[i][0] - x, CELLS[i][1] - y) < SEE) fog[i] = 0; for (const s of all) if (!s.holder && s.y > 895 && s.x < 290 && Math.hypot(s.x - x, s.y - y) < 24) { if (!seen.has(s)) s.moved = 0; seen.add(s); } };
    this.status = 'Quét khu cách ly tìm 3 mẫu'; this.bg.push(this.arm(HOVER, .9));
    yield* this.go(815, 1006, { back: true }); yield* this.go(690, 868, { back: true });
    const need = () => all.filter(s => R.slotOf(s) < 0 && !s.holder).length;
    const free = () => { const e = this.empty(); return e.length === 1 && !this.held.some(Boolean) ? [0, 1, 2] : e.filter(k => !this.held[k]); }, open = () => { for (const s of seen) if (s.moved > 15) { s.moved = 0; seen.delete(s); } return [...seen].filter(s => !s.holder && R.slotOf(s) < 0); }; // mẫu bị xô xa thì coi như mất dấu, phải rà lại
    const clear = ({ x, y, a0, a1 }) => open().every(s => [a0, (a0 + a1) / 2, a1].every(a => { const l = loc(x, y, rear(a), s.x, s.y); return Math.abs(l[0]) > 119 || Math.abs(l[1]) > 149; }));
    const next = any => { // cung quét rà được nhiều ô mới nhất trong mỗi giây, tránh lấn thân vào chỗ chưa rà
      let top = null, best = 0; for (const v of views()) {
        let n = 0, h = 0; for (const i of v.see) n += fog[i]; if (n < 3) continue; for (const i of v.hit) h += fog[i]; const t = .7 + Math.hypot(v.x - this.x, v.y - this.y) / 260 + Math.min(Math.abs(wrap(rear(v.a0) - this.th)), Math.abs(wrap(rear(v.a1) - this.th))) / 2.2 + (v.a1 - v.a0) * PI / 180 / 1.8, q = (n - h * SPEC.shy) / t;
        if (q > best && (any || clear(v))) { best = q; top = v; } } return top; };
    let force = false, tries = 0;
    while (need() && this.t < SPEC.tSample) {
      while ((force || (open().length < need() && !(open().length && this.best(this, open(), free()).n))) && this.t < SPEC.tSample - 8) {
        let v = next(force); if (!v) { if (!force) break; fog.fill(1); v = next(true); if (!v) break; } force = false; const { x, y, a0, a1 } = v; // rà hết mà vẫn thiếu: rà lại từ đầu
        this.status = 'Quét khu cách ly tìm mẫu'; const flip = Math.abs(wrap(rear(a0) - this.th)) > Math.abs(wrap(rear(a1) - this.th));
        yield* this.go(x, y, { back: 'auto', each: look }); yield* this.face(rear(flip ? a1 : a0), look); yield* this.face(rear(flip ? a0 : a1), look, 2); for (const i of v.see) if (fog[i]) fog[i] = 0;
      }
      let b = this.best(this, open(), free()); if (!b.n) b = this.best(this, open(), free(), true);
      if (!b.n && this.bad.length && open().length && tries++ < 4) { this.bad = []; b = this.best(this, open(), free(), true); } // hết tư thế mới thì thử lại tư thế từng gắp hụt
      if (b.n) {
        const p = b.path[0]; this.status = `Tay gắp: mẫu ${4 - need()}/3 vào ngàm ${p.k + 1}`;
        if (!(yield* this.takeSample(p))) { this.bad.push(p); for (const o of all) if (!o.holder && underFrame(this.local(o.x, o.y))) seen.add(o); } // khung bị cấn: biết thêm chỗ có mẫu
        continue;
      }
      if (!this.held.some(Boolean)) { if (this.t > SPEC.tSample - 9) break; force = true; continue; }
      yield* this.toLab();
    }
    if (this.held.some(Boolean)) yield* this.toLab();
  }
  *toLab() { this.status = 'Khung ôm phòng xét nghiệm, nhả mẫu vào các ô'; const e = this.empty(), k = this.held.findIndex(Boolean), d = e.length === 1 ? e[0] - k : 0; yield* this.go(R.SLOTS[1][0] + d * PITCH, 862, { back: 'auto' }); yield* this.face(0); yield* this.putSamples(d); }
  empty() { return [0, 1, 2].filter(i => !this.field.of('sample').some(s => R.slotOf(s) === i)); }
  *nudge() { // quay rất nhẹ để đẩy đầu thanh dài khít vào thanh ngắn đang tựa vách
    const [big, small] = this.field.of('beam'), gap = small.y - small.len / 2 - (big.y + 10), a = this.th; if (gap < -1) return;
    let q = 0; const y0 = big.y;
    for (let t = 0; t < .5;) { t = Math.min(.5, t + this.dt); q = Math.min(gap, 26 * t / .5); this.th = a + .13 * t / .5; big.y = y0 + q * .53; big.rot = q / 266; yield; }
    for (let t = 0; t < .25;) { t = Math.min(.25, t + this.dt); this.th = a + .13 * (1 - t / .25); yield; }
  }

  // ---------- tự lái
  *manualStart() { this.intake = true; this.spin = 1; this.status = 'Bạn đang điều khiển'; yield* this.arm(HOVER, .9); }
  candidate() {
    let top = null; for (const s of this.field.of('sample')) if (!s.holder && R.slotOf(s) < 0) for (const k of [0, 1, 2]) if (!this.held[k]) { const [x, y] = this.world((k - 1) * PITCH, CLAW), d = Math.hypot(s.x - x, s.y - y); if (d < 32 && (!top || d < top.d)) top = { s, k, d }; } return top;
  }
  doPick() {
    const c = this.candidate(); if (!c || this.proc) return false;
    this.proc = function* () { yield* this.align(c.s.x, c.s.y, c.k, 0); yield* this.arm(0, .3); this.held[c.k] = c.s; c.s.holder = 'claw'; yield* this.arm(HOVER, .28); }.call(this); return true;
  }
  doDrop(kind) {
    if (this.proc) return false; const run = f => { this.proc = f.call(this); return true; };
    if (kind.startsWith('clamp')) return run(function* () { yield* this.unclamp(kind); });
    if (kind === 'kit') return this.clampL ? false : run(this.kick);
    if (kind === 'sample') return run(function* () {
      const [x, y] = this.world(0, CLAW), lab = Math.hypot(x - R.SLOTS[1][0], y - R.SLOTS[1][1]) < 40 && Math.abs(wrap(this.th)) < .3; if (lab) { yield* this.putSamples(); return; }
      yield* this.arm(0, .3); yield* this.anim('open', 1, .12); this.held.forEach((s, k) => { if (!s) return; this.held[k] = null; s.holder = null;[s.x, s.y] = this.world((k - 1) * PITCH, CLAW); this.field.clamp(s); this.field.settle(s); }); yield* this.arm(HOVER, .28); this.open = 0;
    });
    return run(function* () { yield* this.release(kind, kind === 'yellow' ? 2 : 9); });
  }
  drive(f, t) {
    const dt = this.dt, lim = (a, b, m) => a + Math.max(-m, Math.min(m, b - a));
    this.v = lim(this.v, f * SPEC.vmax, 1300 * dt); this.w = lim(this.w, t * 2.2, 11 * dt);
    if (Math.abs(this.v) < .01 && Math.abs(this.w) < 1e-4) return;
    this.th = wrap(this.th + this.w * dt); const s = this.w * dt * TRACK / WR; this.turn[0] += s; this.turn[1] -= s; this.roll_(this.v * dt);
    this.field.items.forEach(p => { if (p.skip > 1e6 && Math.hypot(p.x - this.x, p.y - this.y) > 230) p.skip = 0; }); // trụ vừa thả chỉ hút lại khi robot đã rời xa
  }
  step(dt, input) {
    this.dt = dt; this.t += dt; this.spinA += this.spin * 11 * dt;
    if (this.proc) { this.v = this.w = 0; if (this.proc.next().done) this.proc = null; } else if (input) this.drive(input.f, input.t);
    this.sort(dt);
    for (const w of this.tweens) {
      w.t = Math.min(1, w.t + dt / w.T); const e = ease(w.t), q = w.end(), it = w.it;
      it.x = w.x + (q[0] - w.x) * e; it.y = w.y + (q[1] - w.y) * e; it.h = w.h + (q[2] - w.h) * e + w.arc * Math.sin(PI * e); it.rot = w.rot + wrap(q[3] - w.rot) * e; if (w.t >= 1) w.done?.();
    }
    this.tweens = this.tweens.filter(w => w.t < 1); const bg = this.bg; this.bg = []; this.bg.unshift(...bg.filter(p => !p.next().done));
    this.pose();
  }
}
