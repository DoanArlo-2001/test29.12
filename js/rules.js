// Kích thước & luật tính điểm theo Rulebook 2026–2027 (đơn vị: mm).
// Hệ toạ độ mỗi sân: x = 0 (vách trái) → 1143, y = 0 (vách giữa, phía bệnh viện) → 1181 (vách ngoài).
export const W = 1143, L = 1181, TAPE = 20;
export const YMIN = 9.5; // vách giữa dày 19 mm nằm chồng lên đường chia đôi

export const ZONES = {
  H:    { x0: 320, x1: 823,  y0: YMIN, y1: 180 },
  PCC1: { x0: 0,   x1: 300,  y0: YMIN, y1: 180 },
  PCC2: { x0: 843, x1: 1143, y0: YMIN, y1: 180 },
  RZ:   { x0: 663, x1: 1143, y0: 901, y1: 1181 },
  Q:    { x0: 0,   x1: 280,  y0: 901, y1: 1181 },
  LAB:  { x0: 299, x1: 644,  y0: 1031, y1: 1181 },
};
// Băng keo đen rộng 20 mm: [x0, y0, x1, y1]
export const TAPES = [
  [0, 180, 1143, 200], [300, 0, 320, 180], [823, 0, 843, 180],
  [321.5, 330, 821.5, 350], [321.5, 750, 821.5, 770], [561.5, 350, 581.5, 750],
  [0, 881, 300, 901], [280, 901, 300, 1181],
  [643, 881, 1143, 901], [643, 901, 663, 1181],
];
export const SLOTS = [[371.5, 1106], [471.5, 1106], [571.5, 1106]]; // Ø60, cách nhau 100
export const SPOTS = [450, 650].flatMap(y => [150, 250, 350, 793, 893, 993].map(x => [x, y]));
const JUNIOR = ['yellow', 'green', 'red', 'red', 'green', 'yellow'];

export function makeLayout(cat) {
  let colors = [...JUNIOR, ...JUNIOR];
  let samples = [[150, 1007], [100, 1107], [200, 1107]];
  if (cat === 'senior') {
    for (let i = 11; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [colors[i], colors[j]] = [colors[j], colors[i]];
    }
    samples = [];
    while (samples.length < 3) {
      const p = [32 + Math.random() * 216, 933 + Math.random() * 216];
      if (samples.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) > 64)) samples.push(p);
    }
  }
  return { colors, samples, known: cat !== 'senior' };
}

const inside = (it, z, r) => it.x - r >= z.x0 - .5 && it.x + r <= z.x1 + .5 && it.y - r >= z.y0 - .5 && it.y + r <= z.y1 + .5;
export const kitZone = k => k.holder ? null : ['H', 'PCC1', 'PCC2'].find(n => inside(k, ZONES[n], 12.5)) || null;
export const patientZone = p => p.holder ? null : ['H', 'PCC1', 'PCC2', 'RZ'].find(n => inside(p, ZONES[n], 10)) || null;
export const patientOk = p => {
  const z = patientZone(p);
  return !!z && (p.color === 'red' ? z === 'H' : p.color === 'green' ? z === 'RZ' : z.startsWith('PCC'));
};
export const slotOf = s => s.holder ? -1 : SLOTS.findIndex(q => Math.hypot(s.x - q[0], s.y - q[1]) <= 2);

// ---- hình chữ nhật xoay (OBB) và kiểm tra va chạm SAT
export const obb = (x, y, ang, hl, hw) => ({ x, y, ax: Math.cos(ang), ay: Math.sin(ang), hl, hw });
export const beamBox = (b, m = 0) => obb(b.x, b.y, b.rot, b.len / 2 + m, (b.flat ? 30 : 10) + m);
export function corners(o) {
  const out = [];
  for (const [i, j] of [[1, 1], [1, -1], [-1, -1], [-1, 1]])
    out.push([o.x + o.ax * o.hl * i - o.ay * o.hw * j, o.y + o.ay * o.hl * i + o.ax * o.hw * j]);
  return out;
}
export function sat(a, b) { // trả về vector đẩy b ra khỏi a, hoặc null nếu không chạm
  let best = null;
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const [nx, ny] of [[a.ax, a.ay], [-a.ay, a.ax], [b.ax, b.ay], [-b.ay, b.ax]]) {
    const ext = o => o.hl * Math.abs(o.ax * nx + o.ay * ny) + o.hw * Math.abs(-o.ay * nx + o.ax * ny);
    const d = dx * nx + dy * ny, pen = ext(a) + ext(b) - Math.abs(d);
    if (pen <= 0) return null;
    if (!best || pen < best.pen) best = { pen, x: nx * Math.sign(d || 1) * pen, y: ny * Math.sign(d || 1) * pen };
  }
  return best;
}
// 'h' = thanh ngang chạm vách trái, 'v' = thanh dọc chạm vách ngoài
export function beamSide(b, robotBox) {
  if (b.holder || b.flat || (robotBox && sat(robotBox, beamBox(b)))) return null;
  const c = corners(beamBox(b)), xs = c.map(p => p[0]), ys = c.map(p => p[1]);
  if (Math.max(...xs) > 312 || Math.min(...ys) < 869) return null;
  const s = Math.abs(Math.sin(b.rot)), tol = Math.sin(12 * Math.PI / 180);
  if (s < tol && Math.min(...xs) <= 4 && b.y > 875 && b.y < 960) return 'h';
  if (s > Math.cos(12 * Math.PI / 180) && Math.max(...ys) >= L - 4 && b.x > 220 && b.x < 305) return 'v';
  return null;
}

export const MAX_SCORE = 250;
export function score(items, cat, robotBox, faults = 0) {
  const sr = cat === 'senior', by = t => items.filter(i => i.type === t);
  const S = by('sample'), K = by('kit'), P = by('patient'), B = by('beam');
  const rows = [], add = (g, label, unit, n, max) => rows.push({ g, label, unit, n, max, pts: unit * n });

  const inLab = S.filter(s => slotOf(s) >= 0).length;
  const inQ = S.filter(s => s.x >= 0 && s.x <= 280 && s.y >= 901).length;
  const labArea = S.filter(s => !s.holder && slotOf(s) < 0 && s.y > ZONES.LAB.y0 && s.x > ZONES.LAB.x0 && s.x < ZONES.LAB.x1).length;
  add(1, 'Mẫu nằm gọn trong ô phòng xét nghiệm', 15, inLab, 3);
  add(1, 'Đủ cả 3 mẫu trong ô', 5, inLab === 3 ? 1 : 0, 1);
  const sides = B.map(b => beamSide(b, robotBox)), okB = sides.filter(Boolean).length;
  add(1, 'Thanh chắn đúng vị trí, đứng vững', 25, okB, 2);
  const closed = sides.includes('h') && sides.includes('v') && !!sat(beamBox(B[0], 2), beamBox(B[1], 2));
  add(1, 'Khép kín khu cách ly', 20, closed ? 1 : 0, 1);
  if (sr) {
    add(1, 'Mẫu ở ngoài khu cách ly và phòng xét nghiệm', -3, 3 - inLab - inQ - labArea);
    add(1, 'Mẫu còn trong khu cách ly', -5, inQ);
  }
  const kz = { H: 0, PCC1: 0, PCC2: 0 };
  K.forEach(k => { const z = kitZone(k); if (z) kz[z]++; });
  add(2, 'Bộ y tế trong khu hợp lệ', 3, kz.H + kz.PCC1 + kz.PCC2, 10);
  add(2, 'Phân phối đủ 6 – 2 – 2', 20, kz.H === 6 && kz.PCC1 === 2 && kz.PCC2 === 2 ? 1 : 0, 1);
  const ok = P.filter(patientOk), n = c => ok.filter(p => p.color === c).length;
  add(2, 'Bệnh nhân đúng khu điều trị', 5, ok.length, 12);
  add(2, 'Đủ 4 ca đỏ trong bệnh viện (H)', 6, n('red') === 4 ? 1 : 0, 1);
  const y1 = ok.filter(p => p.color === 'yellow' && patientZone(p) === 'PCC1').length;
  add(2, 'Ca vàng chia đều 2 – 2 giữa hai PCC', 8, n('yellow') === 4 && y1 === 2 ? 1 : 0, 1);
  add(2, 'Đủ 4 ca xanh trong khu hồi phục (RZ)', 6, n('green') === 4 ? 1 : 0, 1);
  if (sr) {
    add(2, 'Khu đích không có bộ y tế nào', -10, Object.values(kz).filter(v => !v).length);
    add(2, 'Bệnh nhân ngoài khu đúng', -3, 12 - ok.length);
  }
  add(3, 'Lỗi can thiệp / robot rời sân', -20, faults);
  return { rows, total: rows.reduce((a, r) => a + r.pts, 0) };
}
