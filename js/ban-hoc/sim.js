// Mô phỏng thiết bị: động cơ, cảm biến, mạch khí. Không phụ thuộc giao diện nên chạy thử được bằng Node.
// Số lấy theo VEX: động cơ 120 vòng/phút, 960 xung/vòng, bình 70 mL, cảm biến khoảng cách 20–2000 mm.
// Lưu lượng bơm, thể tích xi lanh và áp suất tối thiểu để đẩy là giả định, nên áp suất chỉ hiện theo %.
import { parse, machine, PyErr, str } from './py.js';
export const COLORS = { RED: ['Đỏ', '#d22a22', 4], YELLOW: ['Vàng', '#f0c419', 48], GREEN: ['Xanh lá', '#1f9a48', 138], BLUE: ['Xanh dương', '#1c62bd', 214], ORANGE: ['Cam', '#f0761c', 24], VIOLET: ['Tím', '#7a3bc0', 272], WHITE: ['Trắng', '#ffffff', 0], BLACK: ['Đen', '#111315', 0], NONE: ['Tắt', '#6b7072', 0] };
export const NAME = { motor: 'motor_', distance: 'distance_', optical: 'optical_', bumper: 'bumper_', touch: 'touchled_', valve: 'pneumatic_' };
export const VI = { brain: 'Brain', motor: 'Động cơ', distance: 'Cảm biến khoảng cách', optical: 'Cảm biến quang học', bumper: 'Công tắc va chạm', touch: 'LED cảm ứng', valve: 'Van solenoid', pump: 'Bơm khí', tank: 'Bình khí', c1: 'Xi lanh 1', c2: 'Xi lanh 2', t1: 'Cút chữ T 1', t2: 'Cút chữ T 2', pad: 'Tay điều khiển' };
export const AIR = { pump: ['OUT'], tank: ['IN'], t1: ['a', 'b', 'c'], t2: ['a', 'b', 'c'], valve: ['1A', '1P', '1B', '2A', '2P', '2B'], c1: ['A', 'B'], c2: ['A', 'B'] };
export const airName = id => { const [d, p] = id.split(':'); return d === 'valve' ? `Van, mạch ${p[0]}, lỗ ${p[1]}` : d === 'pump' ? 'Bơm' : d === 'tank' ? 'Bình khí' : d[0] === 't' ? `${VI[d]}, nhánh ${'abc'.indexOf(p) + 1}` : `${VI[d]}, lỗ ${p}`; };
export const TUBES = { one: [['pump:OUT', 't1:a'], ['t1:b', 'tank:IN'], ['t1:c', 'valve:1P'], ['valve:1A', 'c1:A'], ['valve:1B', 'c1:B']], two: [['pump:OUT', 't1:a'], ['t1:b', 'tank:IN'], ['t1:c', 't2:a'], ['t2:b', 'valve:1P'], ['t2:c', 'valve:2P'], ['valve:1A', 'c1:A'], ['valve:1B', 'c1:B'], ['valve:2A', 'c2:A'], ['valve:2B', 'c2:B']] };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => ((a % 360) + 360) % 360;
const E = (e, list) => Object.fromEntries(list.split(' ').map(n => [n, { e, n }]));
const plain = Object.assign({}, E('dir', 'FORWARD REVERSE'), E('unit', 'SECONDS MSEC PERCENT DEGREES TURNS RPM DPS MM INCHES'), E('stop', 'BRAKE COAST HOLD'), E('cyl', 'CYLINDER1 CYLINDER2 CYLINDERALL'));
const group = (title, list) => ({ title, members: E(title, list) });

export function createSim() {
  const s = { t: 0, ports: {}, tubes: [], have: new Set(['brain']), belt: null, running: false, paused: false, line: 0, runT: 0, log: [], error: null, speedLimit: 1,
    motor: { cmd: 0, vel: 0, pos: 0, set: 60, goal: null, off: 0, rev: 1 }, led: { color: 'NONE', bright: 50, fade: 'SLOW', now: [0, 0, 0] }, opt: { light: false, power: 50 }, air: { P: 0, pump: false, valve: [0, 0], x: [0, 0], cp: { 'c1:A': 0, 'c1:B': 0, 'c2:A': 0, 'c2:B': 0 }, leak: false, fed: [false, false], tank: false }, note: null,
    env: { press: false, touch: false, cube: 'NONE', cubeD: 30, target: 420, heading: 0, rotation: 0, pitch: 0, roll: 0, axis: { A: 0, B: 0, C: 0, D: 0 }, btn: {} }, scr: null };
  const m = s.motor, a = s.air, e = s.env; const newScr = () => ({ rows: Array.from({ length: 9 }, () => []), r: 1, c: 1, ops: [], pen: 'BLACK', fill: 'NONE', used: false }); s.scr = newScr();
  s.portOf = k => +Object.keys(s.ports).find(p => s.ports[p] === k) || 0; s.nameOf = k => s.portOf(k) ? NAME[k] + s.portOf(k) : null;

  // ---------- mạch khí: tìm các đầu ống thông nhau
  s.topo = () => {
    const up = {}, f = x => { while (up[x] && up[x] !== x) x = up[x]; return x; }, u = (x, y) => { up[f(x)] = f(y); }; for (const [x, y] of s.tubes) u(x, y); for (const t of ['t1', 't2']) if (s.have.has(t)) { u(t + ':a', t + ':b'); u(t + ':b', t + ':c'); }
    const sup = f('pump:OUT'), busy = new Set(s.tubes.flat()); a.leak = ['t1', 't2'].some(t => f(t + ':a') === sup && [...'abc'].some(q => !busy.has(t + ':' + q))) && busy.has('pump:OUT'); a.tank = f('tank:IN') === sup; a.fed = [1, 2].map(i => f(`valve:${i}P`) === sup);
    a.src = {}; for (const c of Object.keys(a.cp)) { a.src[c] = null; if (!busy.has(c)) continue; if (f(c) === sup) a.src[c] = 'P'; for (const i of [1, 2]) for (const q of 'AB') if (f(`valve:${i}${q}`) === f(c)) a.src[c] = i + q; } a.find = f; a.sup = sup; return a;
  };
  s.level = id => { const f = a.find; if (!f) return 0; const c = f(id); if (c === a.sup) return a.P; for (const i of [1, 2]) if (a.fed[i - 1]) for (const q of 'AB') if (f(`valve:${i}${q}`) === c && (q === 'B') === !!a.valve[i - 1]) return a.P; return 0; };
  function airStep(dt) {
    const V = (a.tank ? 70 : 0) + 8; if (a.pump && s.portOf('valve')) a.P += 26 * (1 - a.P) * dt / V * 1.6; if (a.leak) a.P -= a.P * 70 * dt / V; a.P -= a.P * dt / 160;
    const out = {}; for (const i of [1, 2]) { const p = a.fed[i - 1] ? a.P : 0; out[i + 'A'] = a.valve[i - 1] ? 0 : p; out[i + 'B'] = a.valve[i - 1] ? p : 0; }
    for (const c of [1, 2]) { if (!s.have.has('c' + c)) continue; for (const q of 'AB') { const k = `c${c}:${q}`, r = a.src[k]; a.cp[k] = r === 'P' ? a.P : r ? out[r] : 0; } const d = a.cp[`c${c}:B`] - a.cp[`c${c}:A`]; if (Math.abs(d) < .28) continue; const x = clamp(a.x[c - 1] + Math.sign(d) * (Math.abs(d) - .15) * dt * (c === 1 ? 7 : 4.5), 0, 1), k = Math.abs(x - a.x[c - 1]); a.x[c - 1] = x; a.P -= a.P * k * (c === 1 ? 2 : 4) / V; }
    a.P = clamp(a.P, 0, 1);
  }

  // ---------- cảm biến
  const B = () => s.belt; s.seen = () => { if (B()) { const q = B().items.find(i => i.z < 6 && !i.bin && Math.abs(i.x - B().xs) < 12); return q ? { c: q.color, d: 22 } : { c: 'NONE', d: 999 }; } return { c: e.cube, d: e.cube === 'NONE' ? 999 : e.cubeD }; };
  const noise = k => Math.sin(s.t * 37.7) * k * .6 + Math.sin(s.t * 91.3) * k * .4;
  s.read = { near: () => s.seen().d < 65, hue: () => { const q = s.seen(); return q.d < 110 ? Math.round(wrap(COLORS[q.c][2] + noise(1.5))) : 0; }, color: () => { const q = s.seen(); return q.d < 110 ? q.c : 'NONE'; }, bright: () => { const q = s.seen(); return q.d > 200 ? 2 : Math.round(clamp((s.opt.light ? 25 + s.opt.power * .75 : 12) * Math.exp(-q.d / 90), 1, 100)); }, dist: () => { const d = e.target; return Math.round(d + (d < 200 ? noise(4) : noise(d * .008))); }, pos: () => (m.pos - m.off) * m.rev };

  // ---------- băng chuyền phân loại
  s.setBelt = on => { s.belt = on ? { xs: -40, x1: 0, x2: 50, trav: 0, next: 0, items: [], queue: ['RED', 'GREEN', 'YELLOW', 'YELLOW', 'RED', 'GREEN'], n: 0, done: [] } : null; };
  function beltStep(dt) {
    const b = s.belt, dx = m.vel / 360 * 200 * dt; b.trav += dx; if (dx > 0 && b.trav >= b.next && b.n < b.queue.length) { b.items.push({ x: -170, z: 0, y: 0, color: b.queue[b.n++], bin: null, id: b.n }); b.next += 130; }
    for (const i of b.items) { if (i.bin) { i.f = Math.min(1, (i.f || 0) + dt * 2.6); continue; } if (i.z < 8) i.x += dx; for (const c of [0, 1]) { const front = a.x[c] * (c ? 50.8 : 25.4) - 4; if (Math.abs(i.x - (c ? b.x2 : b.x1)) < 21 && front > i.z) { i.z = front; if (i.z > 15) { i.bin = c + 1; b.done.push(i); } } } if (i.x > 172) { i.bin = 3; b.done.push(i); } }
  }

  // ---------- một bước thời gian
  s.step = dt => {
    s.t += dt; if (s.running) s.runT += dt;
    let v = m.cmd; if (m.goal != null) { const d = m.goal - m.pos, lim = Math.sqrt(2 * 3600 * Math.abs(d)); v = Math.sign(d) * Math.min(Math.abs(m.gv), lim); if (Math.abs(d) < 1.2 && Math.abs(m.vel) < 60) { m.pos = m.goal; m.vel = 0; v = 0; m.goal = null; m.cmd = 0; } }
    m.vel += clamp(v - m.vel, -4800 * dt, 4800 * dt); m.pos += m.vel * dt;
    const tg = s.led.color === 'NONE' ? [0, 0, 0] : hex(COLORS[s.led.color][1]).map(q => q * s.led.bright / 100), k = { SLOW: 5, FAST: 14, OFF: 400 }[s.led.fade] * dt; s.led.now = s.led.now.map((q, i) => q + (tg[i] - q) * Math.min(1, k));
    airStep(dt); if (s.belt) beltStep(dt); prog(dt);
  };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  // ---------- lệnh của VEX (tên lệnh theo api.vex.com, IQ thế hệ 2)
  const bad = t => { throw new PyErr(t); }, num = (v, w) => typeof v === 'number' ? v : bad(`${w} phải là một số`), en = (v, k, ex) => v?.e === k ? v.n : bad(`Chỗ này cần ${ex}`), unit = (v, ok, d) => { if (v == null) return d; const u = v.e === 'unit' ? v.n : ''; return ok.includes(u) ? u : bad(`Đơn vị phải là ${ok.join(' hoặc ')}`); };
  const col = v => v?.e === 'Color' ? v.n : bad('Chỗ này cần một màu, ví dụ Color.RED'), dps = (v, u) => clamp(u === 'PERCENT' ? v * 7.2 : u === 'DPS' ? v : v * 6, -720, 720), deg = (v, u) => u === 'TURNS' ? v * 360 : v;
  function* until(f) { while (!f()) yield { k: 'until', f }; return null; }
  const cmd = (title, o) => ({ title, members: Object.fromEntries(Object.entries(o).map(([n, f]) => [n, typeof f === 'function' ? { name: n, call: f } : f])) });
  const btn = f => cmd('Nút này', { pressing: () => f(), pressed: q => { ev.push({ f, cb: q[0], was: f() }); return null; } });
  let ev = [], threads = [];
  const api = {
    motor: () => cmd('Động cơ', {
      spin: (q, w) => { const d = en(q[0] ?? w.direction, 'dir', 'chiều quay FORWARD hoặc REVERSE'), v = q[1] ?? w.velocity; m.goal = null; m.cmd = (v == null ? m.set * 6 : dps(num(v, 'Tốc độ'), unit(q[2] ?? w.units, ['RPM', 'PERCENT', 'DPS'], 'RPM'))) * (d === 'FORWARD' ? 1 : -1) * m.rev; },
      spin_for: (q, w) => { const d = en(q[0], 'dir', 'chiều quay FORWARD hoặc REVERSE'), n = deg(num(q[1], 'Góc quay'), unit(q[2], ['DEGREES', 'TURNS'], 'DEGREES')), v = q[3] ?? w.velocity; go(m.pos + n * (d === 'FORWARD' ? 1 : -1) * m.rev, v == null ? m.set * 6 : dps(v, unit(q[4] ?? w.units_v, ['RPM', 'PERCENT', 'DPS'], 'RPM'))); return w.wait === false ? null : until(() => m.goal == null); },
      spin_to_position: (q, w) => { go(deg(num(q[0], 'Vị trí'), unit(q[1], ['DEGREES', 'TURNS'], 'DEGREES')) * m.rev + m.off, m.set * 6); return w.wait === false ? null : until(() => m.goal == null); },
      stop: () => { m.goal = null; m.cmd = 0; }, set_velocity: (q, w) => { m.set = dps(num(q[0], 'Tốc độ'), unit(q[1] ?? w.units, ['RPM', 'PERCENT', 'DPS'], 'RPM')) / 6; }, set_stopping: q => { en(q[0], 'stop', 'BRAKE, COAST hoặc HOLD'); }, set_max_torque: () => { }, set_timeout: () => { }, set_reversed: q => { m.rev = q[0] ? -1 : 1; },
      reset_position: () => { m.off = m.pos; }, set_position: q => { m.off = m.pos - num(q[0], 'Vị trí') * m.rev; }, position: q => { const p = s.read.pos(); return unit(q[0], ['DEGREES', 'TURNS'], 'DEGREES') === 'TURNS' ? p / 360 : Math.round(p / .375) * .375; }, velocity: q => { const v = m.vel * m.rev; return { PERCENT: v / 7.2, DPS: v, RPM: v / 6 }[unit(q[0], ['RPM', 'PERCENT', 'DPS'], 'RPM')]; }, is_spinning: () => Math.abs(m.vel) > 1, is_done: () => m.goal == null }),
    bumper: () => btn(() => e.press),
    touch: () => { const b = btn(() => e.touch); Object.assign(b.members, cmd('', { set_color: q => { s.led.color = col(q[0]); }, set_brightness: q => { s.led.bright = clamp(num(q[0], 'Độ sáng'), 0, 100); }, set_fade: q => { s.led.fade = en(q[0], 'FadeType', 'FadeType.SLOW, FadeType.FAST hoặc FadeType.OFF'); } }).members); b.title = 'LED cảm ứng'; return b; },
    optical: () => cmd('Cảm biến quang học', { set_light: q => { s.opt.light = en(q[0], 'LedStateType', 'LedStateType.ON hoặc LedStateType.OFF') === 'ON'; }, set_light_power: q => { s.opt.power = clamp(num(q[0], 'Độ sáng'), 0, 100); s.opt.light = s.opt.power > 0; }, color: () => ({ e: 'Color', n: s.read.color() }), hue: () => s.read.hue(), brightness: () => s.read.bright(), is_near_object: () => s.read.near(), object_detect_threshold: () => { } }),
    distance: () => cmd('Cảm biến khoảng cách', { object_distance: q => unit(q[0], ['MM', 'INCHES'], 'MM') === 'MM' ? s.read.dist() : s.read.dist() / 25.4, is_object_detected: () => true, object_size: () => ({ e: 'ObjectSizeType', n: 'MEDIUM' }), object_velocity: () => 0 }),
    valve: () => { const w = v => ({ CYLINDER1: [0], CYLINDER2: [1], CYLINDERALL: [0, 1] })[en(v, 'cyl', 'CYLINDER1, CYLINDER2 hoặc CYLINDERALL')]; return cmd('Van khí nén', { extend: q => { w(q[0]).forEach(i => { if (!a.valve[i]) s.cue = 'air'; a.valve[i] = 1; }); }, retract: q => { w(q[0]).forEach(i => { if (a.valve[i]) s.cue = 'air'; a.valve[i] = 0; }); }, pump_on: () => { a.pump = true; }, pump_off: () => { a.pump = false; } }); },
  };
  const go = (g, v) => { m.goal = g; m.gv = Math.abs(v); m.cmd = 0; if (!m.gv) bad('Tốc độ đang là 0 nên động cơ không tới nơi được'); };
  const scrApi = () => { const S = () => s.scr, put = t => { const q = S(); q.used = true; const r = q.rows[q.r - 1]; if (r) for (const ch of t) { if (ch === '\n') { q.r++; q.c = 1; continue; } if (q.r < 10) q.rows[q.r - 1][q.c - 1] = [ch, q.pen]; q.c++; } }, op = o => { S().used = true; S().ops.push({ pen: S().pen, fill: S().fill, ...o }); if (S().ops.length > 400) S().ops.shift(); };
    return cmd('Màn hình', { print: (q, w) => put(str(q[0], typeof q[0] === 'number' ? w.precision : null)), next_row: () => { S().r++; S().c = 1; }, new_line: () => { S().r++; S().c = 1; }, set_cursor: q => { S().r = clamp(num(q[0], 'Hàng'), 1, 9); S().c = Math.max(1, num(q[1], 'Cột')); }, clear_screen: q => { const p = S().pen, f = S().fill; s.scr = newScr(); Object.assign(s.scr, { pen: p, fill: f, used: true }); if (q[0]) s.scr.bg = col(q[0]); }, clear_row: q => { S().rows[(q[0] ?? S().r) - 1] = []; if (q[0] == null || q[0] === S().r) S().c = 1; }, set_pen_color: q => { S().pen = col(q[0]); }, set_fill_color: q => { S().fill = col(q[0]); }, set_pen_width: () => { }, set_font: () => { }, draw_circle: q => op({ k: 'c', p: q.slice(0, 3), ...(q[3] && { fill: col(q[3]) }) }), draw_rectangle: q => op({ k: 'r', p: q.slice(0, 4), ...(q[4] && { fill: col(q[4]) }) }), draw_line: q => op({ k: 'l', p: q.slice(0, 4) }), row: () => S().r, column: () => S().c }); };
  function globals() {
    const inert = () => cmd('Cảm biến quán tính', { heading: () => Math.round(wrap(e.heading - (s.h0 || 0)) * 100) / 100, rotation: () => e.rotation - (s.r0 || 0), set_heading: q => { s.h0 = e.heading - num(q[0], 'Hướng'); }, set_rotation: q => { s.r0 = e.rotation - num(q[0], 'Góc'); }, reset_heading: () => { s.h0 = e.heading; }, reset_rotation: () => { s.r0 = e.rotation; }, orientation: q => { const o = en(q[0], 'OrientationType', 'OrientationType.ROLL, PITCH hoặc YAW'); const h = wrap(e.heading - (s.h0 || 0)); return o === 'ROLL' ? e.roll : o === 'PITCH' ? e.pitch : h > 180 ? h - 360 : h; }, calibrate: () => { s.h0 = e.heading; s.r0 = e.rotation; }, is_calibrating: () => false });
    const g = { ...plain, Color: group('Color', Object.keys(COLORS).join(' ')), LedStateType: group('LedStateType', 'ON OFF'), FadeType: group('FadeType', 'SLOW FAST OFF'), OrientationType: group('OrientationType', 'ROLL PITCH YAW'), ObjectSizeType: group('ObjectSizeType', 'NONE SMALL MEDIUM LARGE'), SoundType: group('SoundType', 'SIREN SIREN2 ALARM ALARM2 TADA TOLL_BOOTH WRONG_WAY WRONG_WAY_SLOW HEADLIGHTS_ON HEADLIGHTS_OFF POWER_DOWN DOOR_CLOSE RATCHET RATCHET2 FILLUP WRENCH'), PercentUnits: group('PercentUnits', 'PERCENT'),
      wait: { name: 'wait', call: q => { if (q.length < 1) bad('wait cần thời gian, ví dụ wait(1, SECONDS)'); const t = num(q[0], 'Thời gian') * (unit(q[1], ['SECONDS', 'MSEC'], 'MSEC') === 'SECONDS' ? 1 : .001); return (function* () { yield { k: 'wait', t }; return null; })(); } },
      Thread: { name: 'Thread', call: q => { if (!q[0]?.fn) bad('Thread cần tên hàm, không có dấu (). Ví dụ Thread(nhay_den)'); const th = spawn(q[0]); return cmd('Luồng', { stop: () => { th.dead = true; } }); } },
      brain: cmd('Brain', { screen: scrApi(), buttonLeft: btn(() => !!e.btn.left), buttonRight: btn(() => !!e.btn.right), buttonCheck: btn(() => !!e.btn.check), timer: cmd('Đồng hồ', { time: q => unit(q[0], ['SECONDS', 'MSEC'], 'MSEC') === 'SECONDS' ? s.runT - s.t0 : Math.round((s.runT - s.t0) * 1000), clear: () => { s.t0 = s.runT; } }), battery: cmd('Pin', { capacity: () => 90 }), play_sound: q => { s.note = { s: en(q[0], 'SoundType', 'một âm thanh, ví dụ SoundType.TADA') }; }, play_note: q => { const [o, n, d] = q.map(x => num(x, 'Nốt nhạc')); s.note = { f: 261.63 * 2 ** (o - 4 + [0, 2, 4, 5, 7, 9, 11][clamp(n, 0, 6)] / 12), d }; return (function* () { yield { k: 'wait', t: d / 1000 }; return null; })(); }, sound_off: () => { s.note = { off: true }; }, program_stop: () => { s.stop(); } }), brain_inertial: inert() };
    if (s.have.has('pad')) g.controller = cmd('Tay điều khiển', Object.fromEntries([...['LUp', 'LDown', 'RUp', 'RDown', 'EUp', 'EDown', 'FUp', 'FDown', 'L3', 'R3'].map(n => ['button' + n, btn(() => !!e.btn[n])]), ...[...'ABCD'].map(n => ['axis' + n, cmd('Cần gạt', { position: () => Math.round(e.axis[n]) })])]));
    for (const p in s.ports) if (api[s.ports[p]]) g[NAME[s.ports[p]] + p] = api[s.ports[p]](); return g;
  }
  const unknown = n => { if (COLORS[n]) return `Tên màu phải viết là Color.${n}`; const q = /^(motor|distance|optical|bumper|touchled|pneumatic)_(\d+)$/.exec(n); if (!q) return /^(controller)$/.test(n) ? 'Bài này không có tay điều khiển' : /^drivetrain$/.test(n) ? 'Bàn học chỉ có một động cơ, không có bộ bánh drivetrain' : null; const k = Object.keys(NAME).find(x => NAME[x] === q[1] + '_'), at = s.portOf(k); return at ? `${VI[k]} đang cắm cổng ${at}, nên tên đúng là ${NAME[k]}${at}` : `${VI[k]} chưa cắm vào Brain. Hãy dùng công cụ Cắm dây`; };

  // ---------- chạy chương trình
  let mc = null; const spawn = (f, main) => { const th = { g: main ? mc.main() : mc.call(f), w: 0, main, until: null, lag: 0 }; threads.push(th); return th; };
  s.compile = src => parse(src);
  s.start = src => { s.stop(); s.error = null; s.src = src; try { const ast = parse(src); if (!ast.length) throw new PyErr('Chưa có lệnh nào để chạy', 1); mc = machine(ast, { globals: globals(), unknown, print: t => { s.log.push(t); if (s.log.length > 200) s.log.shift(); } }); } catch (x) { if (!(x instanceof PyErr)) throw x; s.error = x; return false; } ev = []; threads = []; s.log = []; s.scr = newScr(); s.scr.used = true; s.runT = s.t0 = 0; s.h0 = s.r0 = 0; m.off = m.pos; m.set = 60; m.rev = 1; s.led.bright = 50; s.led.fade = 'SLOW'; s.running = true; s.paused = false; s.ended = false; s.runs = (s.runs || 0) + 1; spawn(null, true); return true; };
  s.stop = () => { if (!s.running) return; s.running = false; s.paused = false; s.line = 0; threads = []; ev = []; m.goal = null; m.cmd = 0; s.led.color = 'NONE'; s.opt.light = false; a.pump = false; s.note = { off: true }; s.ended = true; };
  const COST = .0002; // mỗi dòng lệnh tốn 0,2 ms
  function prog(dt) {
    if (!s.running) return;
    for (const q of ev) { const n = q.f(); if (n && !q.was && q.cb) spawn(q.cb); q.was = n; }
    for (const th of [...threads]) {
      if (th.dead) continue; let left = dt + th.lag; th.lag = 0; if (th.w > 0) { const u = Math.min(th.w, left); th.w -= u; left -= u; if (th.w > 1e-9) continue; } if (th.until) { if (!th.until()) continue; th.until = null; }
      while (left > 0 && s.running && !th.dead) {
        let r; try { r = th.g.next(); } catch (x) { if (!(x instanceof PyErr)) { s.stop(); throw x; } const l = x.line; s.stop(); s.error = x; x.line = l; return; }
        if (r.done) { th.dead = true; break; } const v = r.value;
        if (v.k === 'line') { left -= COST; if (th.main || !threads.some(q => q.main && !q.dead)) s.line = v.n; if (s.stepping && th.main) { s.stepping = false; s.paused = true; return; } }
        else if (v.k === 'wait') { if (v.t <= left) left -= Math.max(v.t, COST); else { th.w = v.t - left; left = 0; } } else if (v.k === 'until') { if (!v.f()) { th.until = v.f; break; } }
      }
    }
    threads = threads.filter(q => !q.dead); if (!threads.length && s.running) { // hết lệnh: chương trình thật vẫn mở, thiết bị giữ trạng thái cho tới khi bấm dừng
      s.line = 0; s.idle = true; } else s.idle = false;
  }
  s.reset = () => { s.stop(); Object.assign(m, { cmd: 0, vel: 0, pos: 0, goal: null, off: 0, rev: 1, set: 60 }); Object.assign(a, { P: 0, pump: false, valve: [0, 0], x: [0, 0] }); s.led.color = 'NONE'; s.scr = newScr(); s.error = null; s.log = []; s.ended = false; Object.assign(e, { press: false, touch: false, cube: 'NONE', cubeD: 30, target: 420, heading: 0, rotation: 0, pitch: 0, roll: 0, axis: { A: 0, B: 0, C: 0, D: 0 }, btn: {} }); if (s.belt) s.setBelt(true); };
  return s;
}
