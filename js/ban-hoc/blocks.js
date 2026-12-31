// Khối lệnh là cách nhìn khác của chính đoạn mã Python: mỗi dòng ứng với một khối, sửa khối là sửa dòng mã.
const SEL = {
  dir: [['FORWARD', 'tới'], ['REVERSE', 'lùi']], u: [['DEGREES', 'độ'], ['TURNS', 'vòng']], tu: [['SECONDS', 'giây'], ['MSEC', 'mili giây']], onoff: [['LedStateType.ON', 'bật'], ['LedStateType.OFF', 'tắt']],
  col: [['Color.RED', 'đỏ'], ['Color.YELLOW', 'vàng'], ['Color.GREEN', 'xanh lá'], ['Color.BLUE', 'xanh dương'], ['Color.ORANGE', 'cam'], ['Color.VIOLET', 'tím'], ['Color.WHITE', 'trắng'], ['Color.NONE', 'tắt / không có']],
  cyl: [['CYLINDER1', 'xi lanh 1'], ['CYLINDER2', 'xi lanh 2'], ['CYLINDERALL', 'cả hai xi lanh']],
};
export const CAT = { motor: ['Động cơ', '#1763e0'], touch: ['Đèn LED', '#b3400f'], optical: ['Cảm biến màu', '#a3174f'], air: ['Khí nén', '#0b7285'], screen: ['Màn hình', '#6a35b5'], ctl: ['Điều khiển', '#8a5a00'], v: ['Biến, hàm', '#3a6b1f'], note: ['', '#5b6570'] };
const T = (c, dev, py, vi, o = {}) => ({ c, dev, py, vi, ...o });
export const TPL = [
  T('motor', 'motor', '{d}.spin({dir})', 'quay {dir}, không chờ', { ins: ['FORWARD'] }), T('motor', 'motor', '{d}.spin_for({dir}, {n}, {u})', 'quay {dir} {n} {u}', { ins: ['FORWARD', '90', 'DEGREES'] }), T('motor', 'motor', '{d}.spin_to_position({n}, DEGREES)', 'quay tới vị trí {n} độ', { ins: ['90'] }), T('motor', 'motor', '{d}.stop()', 'dừng động cơ'),
  T('motor', 'motor', '{d}.set_velocity(controller.axisA.position(), PERCENT)', 'tốc độ theo cần gạt A', { need: 'pad' }), T('motor', 'motor', '{d}.set_velocity({n}, PERCENT)', 'đặt tốc độ {n} %', { ins: ['50'] }), T('motor', 'motor', '{d}.reset_position()', 'đặt góc về 0'),
  T('touch', 'touch', '{d}.set_color({col})', 'đèn sáng màu {col}', { ins: ['Color.GREEN'] }), T('touch', 'touch', '{d}.set_brightness({n})', 'độ sáng {n} %', { ins: ['80'] }),
  T('optical', 'optical', '{d}.set_light({onoff})', '{onoff} đèn của cảm biến màu', { ins: ['LedStateType.ON'] }),
  T('air', 'valve', '{d}.pump_on()', 'bật bơm khí'), T('air', 'valve', '{d}.pump_off()', 'tắt bơm khí'), T('air', 'valve', '{d}.extend({cyl})', 'đẩy {cyl} ra', { ins: ['CYLINDER1'] }), T('air', 'valve', '{d}.retract({cyl})', 'thu {cyl} về', { ins: ['CYLINDER1'] }),
  T('air', 'valve', '{d}.extend({v})', 'đẩy {v} ra', { hide: 1 }), T('air', 'valve', '{d}.retract({v})', 'thu {v} về', { hide: 1 }),
  T('screen', '', 'brain.screen.print("{str}")', 'viết chữ {str}', { ins: ['Xin chao'] }), T('screen', '', 'brain.screen.print({x})', 'viết giá trị {x}', { ins: ['1'] }), T('screen', '', 'brain.screen.next_row()', 'xuống hàng'), T('screen', '', 'brain.screen.clear_screen()', 'xoá màn hình'), T('screen', '', 'brain.play_note({n}, {n}, {n})', 'phát nốt: quãng {n}, nốt {n}, dài {n} mili giây', { ins: ['4', '0', '300'] }),
  T('ctl', '', 'wait({n}, {tu})', 'chờ {n} {tu}', { ins: ['1', 'SECONDS'] }), T('ctl', '', 'while True:', 'lặp mãi mãi', { body: 'wait(20, MSEC)' }), T('ctl', '', 'for {v} in range({n}):', 'lặp {n} lần (biến đếm {v})', { ins: ['i', '3'] }), T('ctl', '', 'while not {cond}:', 'lặp khi chưa: {cond}', { ins: ['?'], body: 'wait(20, MSEC)' }), T('ctl', '', 'while {cond}:', 'lặp khi còn: {cond}', { ins: ['?'], body: 'wait(20, MSEC)' }),
  T('ctl', '', 'if {cond}:', 'nếu {cond} thì', { ins: ['?'] }), T('ctl', '', 'elif {cond}:', 'không thì nếu {cond}', { ins: ['?'], arm: 1 }), T('ctl', '', 'else:', 'nếu không thì', { arm: 2 }), T('ctl', '', 'break', 'thoát vòng lặp'),
  T('v', '', 'goc = brain_inertial.orientation(OrientationType.ROLL, DEGREES)', 'goc = góc nghiêng của Brain'), T('v', '', 'def {v}({args}):', 'tạo hàm {v} nhận {args}', { ins: ['lam_viec', ''] }), T('v', '', '{v} = {x}', 'đặt {v} = {x}', { ins: ['dem', '0'] }), T('v', '', '{v}({args})', 'gọi hàm {v} với {args}', { ins: ['lam_viec', ''] }),
];
export const COND = [['bumper', '{d}.pressing()', 'công tắc đang nhấn'], ['touch', '{d}.pressing()', 'đang chạm LED'], ['optical', '{d}.color() == {col}', 'thấy màu {col}'], ['optical', '{d}.is_near_object()', 'có vật ở gần'], ['distance', '{d}.object_distance(MM) < {n}', 'vật gần hơn {n} mm'], ['distance', '{d}.object_distance(MM) > {n}', 'vật xa hơn {n} mm'], ['', 'abs(goc) > {n}', 'góc nghiêng quá {n} độ'], ['pad', 'controller.buttonLUp.pressing()', 'nút L▲ đang giữ'], ['', 'brain.buttonCheck.pressing()', 'nút ✓ trên Brain đang nhấn'], ['', 'True', 'luôn đúng']];
const NM = { motor: 'motor_', distance: 'distance_', optical: 'optical_', bumper: 'bumper_', touch: 'touchled_', valve: 'pneumatic_' };
const PAT = { n: '(.+?)', x: '(.+)', cond: '(.+)', str: '([^"]*)', v: '([\\p{L}_][\\p{L}\\p{N}_]*)', args: '([^()]*)' };
const comp = (py, dev) => { const f = []; const re = py.split(/(\{\w+\})/).map(q => { const m = /^\{(\w+)\}$/.exec(q); if (!m) return q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); if (m[1] === 'd') return `(?:${NM[dev]}\\d+)`; f.push(m[1]); return SEL[m[1]] ? `(${SEL[m[1]].map(o => o[0].replace('.', '\\.')).join('|')})` : PAT[m[1]]; }).join(''); return { re: new RegExp('^' + re + '$', 'u'), f }; };
for (const t of TPL) Object.assign(t, comp(t.py, t.dev)); const CT = COND.map(([dev, py, vi]) => ({ dev, py, vi, ...comp(py, dev) }));
const fill = (py, vals, name) => { let i = 0; return py.replace(/\{(\w+)\}/g, (_, k) => k === 'd' ? name : vals[i++]); };
const find = s => { for (const t of TPL) { const m = t.re.exec(s); if (m) return { t, v: m.slice(1), d: /^\w+/.exec(s)[0] }; } return null; };
const ind = s => /^ */.exec(s)[0].length, blank = s => !s.trim(), isArm = s => /^\s*(elif\b|else\b)/.test(s), isHead = s => /:\s*$/.test(s) && !/^\s*#/.test(s);

export function createBlocks(host, { nameOf, have, change }) {
  let L = [], sel = -1; const api = {};
  const end = i => { let j = i + 1, e = j; while (j < L.length && (blank(L[j]) || ind(L[j]) > ind(L[i]))) { j++; if (!blank(L[j - 1])) e = j; } return e; }, chain = i => { let e = end(i); if (/^\s*if\b/.test(L[i]) || isArm(L[i])) for (let j = e; j < L.length; j = e) { while (j < L.length && blank(L[j])) j++; if (j < L.length && ind(L[j]) === ind(L[i]) && isArm(L[j])) e = end(j); else break; } return e; };
  const shift = (a, d) => a.map(s => blank(s) ? s : d > 0 ? ' '.repeat(d) + s : s.slice(-d));
  function tidy() { for (let i = 0; i < L.length; i++) if (isHead(L[i]) && end(i) === i + 1) L.splice(i + 1, 0, ' '.repeat(ind(L[i]) + 4) + 'pass'); for (let i = L.length - 1; i >= 0; i--) if (L[i].trim() === 'pass') { const p = L[i - 1], n = L.slice(i + 1).find(s => !blank(s)); const alone = p != null && isHead(p) && ind(p) < ind(L[i]) && !(n && ind(n) === ind(L[i])); if (!alone) { L.splice(i, 1); if (sel > i) sel--; } } }
  const commit = () => { tidy(); change(L.join('\n')); api.render(); };
  api.set = s => { L = s.replace(/\t/g, '    ').split('\n'); while (L.length && blank(L.at(-1))) L.pop(); if (sel >= L.length) sel = -1; api.render(); };
  api.select = i => { sel = i; api.render(); }; Object.defineProperty(api, 'sel', { get: () => sel });
  const cond0 = () => { const c = CT.find(q => q.dev && has(q.dev)) || CT.at(-1); return fill(c.py, c.f.map(k => k === 'col' ? 'Color.RED' : '100'), nameOf(c.dev)); }, has = d => d === 'pad' ? have('pad') : !!nameOf(d);
  api.usable = t => (!t.dev || has(t.dev)) && (!t.need || has(t.need));
  api.text = t => { const v = (t.ins || []).map(x => x === '?' ? cond0() : x), s = fill(t.py, v, nameOf(t.dev)); return isHead(s) ? [s, '    ' + (t.body || 'pass')] : [s]; };
  api.insert = t => {
    const a = api.text(t);
    if (t.arm) { let i = sel; while (i >= 0 && !(/^\s*(if|elif|else)\b/.test(L[i]) && (i === sel || ind(L[i]) < ind(L[sel])))) i--; if (i < 0) for (i = L.length - 1; i >= 0 && !/^\s*if\b/.test(L[i]); i--); if (i < 0) return 'Cần có khối "nếu" trước. Hãy chọn khối đó rồi thêm lại.'; const d = ind(L[i]); while (isArm(L[i])) { i--; while (ind(L[i]) !== d || blank(L[i])) i--; } let e = chain(i), k = -1; for (let j = i + 1; j < e; j++) if (ind(L[j]) === d && /^\s*else\b/.test(L[j])) k = j; if (k >= 0) { if (t.arm === 2) return 'Khối này đã có "nếu không thì".'; e = k; } L.splice(e, 0, ...shift(a, d)); sel = e; commit(); return; }
    if (sel < 0 || sel >= L.length) { sel = L.length; L.push(...a); } else if (L[sel].trim() === 'pass') L.splice(sel, 1, ...shift(a, ind(L[sel]))); else if (isHead(L[sel]) && L[sel + 1]?.trim() === 'pass') { const d = ind(L[sel]) + 4; L.splice(sel + 1, 1, ...shift(a, d)); sel++; } else { const e = chain(sel), d = ind(L[sel]); L.splice(e, 0, ...shift(a, d)); sel = e; }
    commit();
  };
  api.del = () => { if (sel < 0) return; const e = isArm(L[sel]) ? end(sel) : chain(sel); L.splice(sel, e - sel); sel = Math.min(sel, L.length - 1); while (sel > 0 && blank(L[sel])) sel--; commit(); };
  api.dup = () => { if (sel < 0 || isArm(L[sel])) return; const e = chain(sel), a = L.slice(sel, e); L.splice(e, 0, ...a); sel = e; commit(); };
  api.wrap = () => { if (sel < 0 || isArm(L[sel])) return; const e = chain(sel), d = ind(L[sel]), a = shift(L.slice(sel, e), 4); L.splice(sel, e - sel, ' '.repeat(d) + 'while True:', ...a, ' '.repeat(d + 4) + 'wait(20, MSEC)'); commit(); };
  api.up = () => { if (sel < 0 || isArm(L[sel])) return; const e = chain(sel), d = ind(L[sel]), a = L.slice(sel, e); let p = sel - 1; while (p >= 0 && blank(L[p])) p--; if (p < 0) return;
    if (ind(L[p]) < d) { L.splice(sel, e - sel); if (isArm(L[p])) L.splice(p, 0, ...a); else L.splice(p, 0, ...shift(a, ind(L[p]) - d)); sel = p; return commit(); }
    let j = p; while (ind(L[j]) !== d || blank(L[j])) j--; if (isHead(L[j])) { L.splice(sel, e - sel, ...shift(a, 4)); return commit(); } L.splice(sel, e - sel); L.splice(j, 0, ...a); sel = j; commit(); };
  api.down = () => { if (sel < 0 || isArm(L[sel])) return; const e = chain(sel), d = ind(L[sel]), a = L.slice(sel, e); let n = e; while (n < L.length && blank(L[n])) n++; const len = e - sel;
    if (n >= L.length || ind(L[n]) < d) { if (!d) return; if (n < L.length && isArm(L[n]) && ind(L[n]) === d - 4) { L.splice(n + 1, 0, ...a); L.splice(sel, len); sel = n + 1 - len; return commit(); } L.splice(sel, len, ...shift(a, -4)); return commit(); }
    if (isHead(L[n])) { L.splice(n + 1, 0, ...shift(a, 4)); L.splice(sel, len); sel = n + 1 - len; return commit(); } L.splice(n + 1, 0, ...a); L.splice(sel, len); sel = n + 1 - len; commit(); };

  // ---------- vẽ khối
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const size = i => { i.style.width = Math.min(26, Math.max(3, i.value.length + 1.4)) + 'ch'; };
  function field(k, v, on, lab) {
    if (SEL[k]) { const s = el('select'); for (const [a, b] of SEL[k]) s.add(new Option(b, a, false, a === v)); s.value = v; s.setAttribute('aria-label', lab); s.onchange = () => on(s.value); return s; }
    if (k === 'cond') { const w = el('span', 'cond'), i = CT.findIndex(t => t.re.test(v)), s = el('select'); s.setAttribute('aria-label', 'Điều kiện'); CT.forEach((t, j) => { if (j === i || !t.dev || has(t.dev)) s.add(new Option(t.vi.replace(/\{\w+\}/g, '…'), j, false, j === i)); }); if (i < 0) s.add(new Option('tự viết', -1, true, true)); s.value = i; s.onchange = () => { const t = CT[+s.value]; on(fill(t.py, t.f.map(q => q === 'col' ? 'Color.RED' : '100'), nameOf(t.dev))); }; w.append(s);
      if (i < 0) w.append(field('x', v, on, 'Điều kiện tự viết')); else { const t = CT[i], q = t.re.exec(v).slice(1), d = /^\w+/.exec(v)[0]; t.f.forEach((f, j) => w.append(field(f, q[j], n => { q[j] = n; on(fill(t.py, q, d)); }, 'Giá trị so sánh'))); } return w; }
    const i = el('input'); i.value = v; i.setAttribute('aria-label', lab); i.spellcheck = false; i.autocapitalize = 'off'; if (k === 'n' && /^[\d.]*$/.test(v)) i.inputMode = 'decimal'; size(i); i.oninput = () => size(i); i.onchange = () => on(k === 'str' ? i.value.replace(/["\\]/g, '') : k === 'args' ? i.value : i.value.trim() || '0'); i.onkeydown = e => { if (e.key === 'Enter') i.blur(); }; return i;
  }
  function row(i) {
    const s = L[i].trim(), f = find(s), r = el('div', 'row'); r.dataset.ln = i + 1; if (s.startsWith('#')) { r.append(el('span', '', s.slice(1).trim())); r.cat = 'note'; return r; } if (!f || s === 'pass') { r.cat = 'note'; if (s === 'pass') { r.classList.add('slot'); r.textContent = 'Chạm vào đây rồi thêm khối'; } else { const c = field('x', s, v => put(i, v), 'Dòng Python'); r.append(c); } return r; }
    r.cat = f.t.c; let k = 0; for (const q of f.t.vi.split(/(\{\w+\})/)) { const m = /^\{(\w+)\}$/.exec(q); if (!m) { if (q.trim()) r.append(el('span', '', q.trim())); continue; } // thứ tự ô trong câu tiếng Việt có thể khác trong mã
      const same = f.t.f.map((x, j) => [x, j]).filter(x => x[0] === m[1]), j = same.length > 1 ? same[k++][1] : same[0][1]; r.append(field(m[1], f.v[j], v => { f.v[j] = v; put(i, fill(f.t.py, f.v, f.d)); }, m[1] === 'n' ? 'Con số' : 'Lựa chọn')); } return r;
  }
  const put = (i, v) => { L[i] = ' '.repeat(ind(L[i])) + v; commit(); };
  function draw(p, a, b) { for (let i = a; i < b;) { if (blank(L[i])) { i++; continue; } const e = end(i), r = row(i), h = isHead(L[i]), q = el('div', 'blk' + (h ? ' c' : '') + (r.classList.contains('slot') ? ' slot' : '') + (i === sel ? ' sel' : '')); q.style.setProperty('--c', CAT[r.cat][1]); q.dataset.i = i; q.tabIndex = 0; q.append(r); if (h) { const d = el('div', 'body'); draw(d, i + 1, e); q.append(d); } p.append(q); i = e; } }
  api.render = () => { host.textContent = ''; draw(host, 0, L.length); if (!L.some(s => !blank(s))) host.append(el('p', 'empty', 'Chưa có khối nào. Chọn một khối ở thanh bên trên để bắt đầu.')); };
  host.addEventListener('click', e => { const q = e.target.closest('.blk'); if (/^(SELECT|INPUT|OPTION)$/.test(e.target.tagName)) { if (q) { sel = +q.dataset.i; host.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); q.classList.add('sel'); } return; } const n = q ? +q.dataset.i : -1; sel = n === sel ? -1 : n; api.render(); });
  host.addEventListener('keydown', e => { if (e.target.classList.contains('blk') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sel = +e.target.dataset.i; api.render(); } });
  return api;
}
