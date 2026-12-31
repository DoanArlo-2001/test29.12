// Học đề: một sân duy nhất, học sinh tự di chuyển quân (hoặc lái robot) và thấy điểm ngay
import * as THREE from 'three';
import { createWorld } from './world.js';
import { Field } from './field.js';
import { Robot } from './robot.js';
import * as R from './rules.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], qs = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, coarse = matchMedia('(pointer:coarse)').matches;
await Promise.race([document.fonts?.load('700 40px "Be Vietnam Pro"'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
const stage = $('#stage'), cv = $('#view'), world = createWorld(cv, { single: true }), { scene, camera, controls } = world;
world.size = () => [stage.clientWidth, stage.clientHeight]; world.setLevel(qs.has('q') ? +qs.get('q') : coarse ? 1 : 2);
Object.assign(controls, { zoomToCursor: false, maxPolarAngle: 1.35, maxDistance: 60 });
const F = new Field('A', world.whiteboard); scene.add(F.root); let bot = null;

// ---------- nội dung bài học, bám theo mục "Mission for teams" và "Game procedure" của thể lệ
const pen = (j, s) => () => S.cat === 'senior' ? s : j;
const LESSONS = [
  { k: 'find', name: 'Các khu', t: 'Nhận biết các khu trên sân', max: 6, intro: 'Trước khi làm nhiệm vụ, em cần biết khu nào ở đâu. Đọc câu hỏi rồi bấm vào đúng chỗ trên sa bàn.' },
  { k: 'sample', name: 'Mẫu', t: 'Đưa 3 mẫu vào phòng xét nghiệm', max: 50, re: /mẫu/i, intro: 'Trong khu cách ly có 3 mẫu bệnh phẩm (đĩa đen). Robot phải lấy ra và đặt vào 3 ô tròn của phòng xét nghiệm.', l: ['Mỗi ô chứa một mẫu.', 'Mẫu phải nằm lọt hẳn trong ô. Đè lên mép ô thì không có điểm.'], w: pen('Junior: mẫu luôn ở 3 vị trí cố định. Mẫu bỏ quên không bị trừ điểm.', 'Senior: vị trí mẫu thay đổi mỗi trận. Mẫu còn trong khu cách ly bị −5, mẫu rơi ra ngoài phòng xét nghiệm bị −3.') },
  { k: 'beam', name: 'Thanh chắn', t: 'Dựng 2 thanh chắn khép kín khu cách ly', max: 70, re: /thanh chắn|khép kín/i, intro: 'Khu cách ly đã có sẵn 2 cạnh là vách sân. Hai thanh gỗ sẽ làm 2 cạnh còn lại.', l: ['Mỗi thanh phải chạm một vách sân.', 'Hai thanh phải chạm nhau ở một đầu.', 'Thanh đứng trên cạnh dài, tự đứng vững, robot đã buông ra hẳn.'], w: () => 'Nên lấy hết mẫu ra trước. Dựng thanh chắn xong thì robot khó vào lấy mẫu.' },
  { k: 'kit', name: 'Bộ y tế', t: 'Chia 10 bộ y tế theo 6 – 2 – 2', max: 50, re: /bộ y tế|phân phối/i, intro: '10 bộ y tế nằm sẵn trong khu xuất phát. Bệnh viện nhận 6, mỗi trung tâm y tế (PCC) nhận 2.', l: ['Mỗi bộ nằm trọn trong một khu hợp lệ được +3.', 'Chia đúng 6 – 2 – 2 mới có thưởng +20.'], w: pen('Junior: khu nào thiếu bộ y tế cũng không bị trừ điểm.', 'Senior: khu nào không có bộ y tế nào thì bị −10.') },
  { k: 'patient', name: 'Bệnh nhân', t: 'Đưa 12 bệnh nhân đến đúng nơi', max: 80, re: /bệnh nhân|^đủ 4 ca|^ca /i, intro: 'Màu của trụ cho biết mức độ khẩn cấp. Hãy nhìn màu rồi đưa đến đúng khu.', l: ['Đỏ, nguy kịch: vào bệnh viện (H).', 'Vàng, cần theo dõi: vào PCC. Chia mỗi bên 2 ca thì thêm +8.', 'Xanh, đang hồi phục: về khu hồi phục (RZ), nằm trong khu xuất phát.'], w: pen('Junior: vị trí 12 trụ giống nhau ở mọi trận. Đặt sai chỗ không bị trừ điểm.', 'Senior: vị trí các màu xáo trộn mỗi trận. Mỗi ca nằm sai khu bị −3. Bốn ca vàng vào cùng một PCC không bị trừ, chỉ mất +8.') },
];
const ZN = {
  H: { n: 'Bệnh viện (H)', c: 0xd8302c, at: [571.5, 60], lab: [571.5, -8, 'up'], i: 'Bệnh viện nhận 6 bộ y tế và 4 ca đỏ.' },
  PCC1: { n: 'PCC trái', c: 0xf0b400, at: [150, 60], lab: [150, -8, 'up'], i: 'Trung tâm y tế cơ sở (PCC) nhận 2 bộ y tế và ca vàng.' },
  PCC2: { n: 'PCC phải', c: 0xf0b400, at: [993, 60], lab: [993, -8, 'up'], i: 'Trung tâm y tế cơ sở (PCC) nhận 2 bộ y tế và ca vàng.' },
  RZ: { n: 'Hồi phục (RZ)', c: 0x2f9e44, at: [903, 1040], lab: [903, 1190, 'dn'], i: 'Khu xuất phát của robot. Khu hồi phục (RZ) cũng ở đây, nhận 4 ca xanh.' },
  Q: { n: 'Khu cách ly', c: 0xe8590c, at: [140, 1040], lab: [140, 1190, 'dn'], i: 'Khu cách ly chứa 3 mẫu. Lấy mẫu ra rồi dựng 2 thanh chắn để khép kín.' },
  LAB: { n: 'Phòng xét nghiệm', c: 0x1c7ed6, at: [471.5, 1004], i: 'Phòng xét nghiệm có 3 ô tròn, mỗi ô nhận một mẫu.' },
  G1: { n: 'Khu bệnh nhân', c: 0x868e96, at: [250, 560], i: 'Mỗi bên có 6 bệnh nhân đứng chờ trên nhãn tròn.' },
  G2: { n: 'Khu bệnh nhân', c: 0x868e96, at: [893, 560], i: 'Mỗi bên có 6 bệnh nhân đứng chờ trên nhãn tròn.' },
};
const BOX = { ...R.ZONES, G1: { x0: 90, x1: 410, y0: 390, y1: 710 }, G2: { x0: 733, x1: 1053, y0: 390, y1: 710 } };
const ASK = [['Bệnh viện (H) ở đâu? Nơi này nhận các ca đỏ.', ['H']], ['Tìm một trung tâm y tế (PCC). Có hai cái ở hai góc.', ['PCC1', 'PCC2']], ['Khu cách ly ở đâu? Trong đó có 3 mẫu bệnh phẩm.', ['Q']], ['Phòng xét nghiệm ở đâu? Tìm tấm gỗ có 3 ô tròn.', ['LAB']], ['Robot xuất phát ở đâu? Đó cũng là khu hồi phục (RZ).', ['RZ']], ['Bệnh nhân đang chờ ở đâu? Tìm các trụ đỏ, vàng, xanh.', ['G1', 'G2']]];
const NAME = { sample: 'mẫu', kit: 'bộ y tế', red: 'ca đỏ', yellow: 'ca vàng', green: 'ca xanh', beam: 'thanh chắn' }, nm = it => it.type === 'beam' ? it.name.toLowerCase() : NAME[it.color || it.type];
const GHOST = [{ x: 140, y: 921, rot: 0 }, { x: 270, y: 1056, rot: Math.PI / 2 }]; // thanh dài, thanh ngắn

const S = { mode: 'learn', les: 0, cat: 'junior', sel: null, undo: [], found: 0, demo: null, run: false, over: false, t: 120, auto: false, speed: 1, layout: null, done: new Set(), helped: false, cam: 'tilt' };
try { JSON.parse(localStorage.getItem('hoc-de') || '[]').forEach(k => S.done.add(k)); } catch { }
const L = () => S.mode === 'learn' ? LESSONS[S.les] : null, live = it => S.mode === 'full' || L()?.k === it.type || L()?.k === 'find';
const cap = s => s[0].toUpperCase() + s.slice(1), mark = k => { S.done.add(k + S.cat); try { localStorage.setItem('hoc-de', JSON.stringify([...S.done])); } catch { } };

// ---------- điểm
function result() {
  const s = R.score(F.items, S.cat, S.mode === 'robot' ? bot.box() : null, 0), l = L(); s.rows = s.rows.filter(r => r.g < 3 && (!l?.re || l.re.test(r.label)));
  if (l?.k === 'find') return { rows: [], total: S.found, max: 6 };
  return { rows: s.rows, total: s.rows.reduce((a, r) => a + r.pts, 0), max: l ? l.max : 250 };
}
function reset(fresh) {
  if (fresh || !S.layout || S.cat === 'junior') S.layout = R.makeLayout(S.cat); S.sel = null; S.demo = null; S.undo = []; S.helped = false; S.found = 0; S.run = S.over = false; S.t = 120; drag = null; controls.enabled = true;
  F.setup(S.layout); const robot = S.mode === 'robot';
  if (robot && !bot) bot = new Robot(F, 'MEDI-IQ', 0xd22630);
  if (bot) { bot.g.visible = robot; bot.aim.visible = false; if (robot) { bot.reset(true, !S.auto); bot.noise = S.auto; if (!S.auto) { bot.th = -Math.PI / 2; bot.pose(); } } }
  F.items.forEach(i => { i.mesh.visible = robot || live(i); if (!i.mesh.visible) i.holder = 'out'; }); F.sync(); // ngoài bài đang học thì cất đi
  document.body.classList.toggle('drv', robot && !S.auto && coarse); $('#stick').hidden = !(robot && !S.auto && coarse); $('[data-c=follow]').hidden = !robot; if (!robot && S.cam === 'follow') setCam('tilt');
  welcome(); panel(); paint();
}
function welcome() {
  const how = coarse ? 'Chạm vào một quân, rồi chạm nơi muốn đặt.' : 'Kéo quân đến đúng khu, hoặc bấm vào quân rồi bấm nơi muốn đặt.';
  say(S.mode === 'robot' ? S.auto ? 'Bấm Bắt đầu để xem robot tự làm cả đề trong 2 phút.' : 'Bấm Bắt đầu rồi lái robot. Robot tự hút bệnh nhân ở phía trước.' : L()?.k === 'find' ? ASK[0][0] : how);
}
let msgT; function say(m, c = '', back) { const e = $('#msg'); e.textContent = m; e.className = c; clearTimeout(msgT); if (back) msgT = setTimeout(() => S.mode !== 'robot' && say(L()?.k === 'find' ? ASK[S.found]?.[0] || '' : ''), back); }

// ---------- vùng sáng, bóng thanh chắn, vòng chọn
const lit = {}, glowMat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false }), flat = (g, x, y, h, m) => { const o = new THREE.Mesh(g, m); o.rotation.x = -Math.PI / 2; F.put(o, x, y, h); o.renderOrder = 3; F.root.add(o); return o; };
for (const [k, z] of Object.entries(BOX)) if (k !== 'LAB') lit[k] = [flat(new THREE.PlaneGeometry(z.x1 - z.x0, z.y1 - z.y0), (z.x0 + z.x1) / 2, (z.y0 + z.y1) / 2, 1, glowMat(ZN[k].c))];
lit.LAB = [flat(new THREE.PlaneGeometry(345, 150), 471.5, 1106, 3.6, glowMat(ZN.LAB.c))];
R.SLOTS.forEach((s, i) => lit['S' + i] = [flat(new THREE.CircleGeometry(30, 40), ...s, 1, glowMat(0x1c7ed6)), flat(new THREE.RingGeometry(30, 36, 48), ...s, 3.8, glowMat(0x1c7ed6))]);
GHOST.forEach((g, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(i ? 250 : 280, 60, 20), glowMat(0xe8590c)); F.put(o, g.x, g.y, 30.5); o.rotation.y = -g.rot; F.root.add(o); lit['B' + i] = [o]; });
Object.values(lit).flat().forEach(o => o.visible = false);
const ring = flat(new THREE.RingGeometry(1, 1.35, 48), 0, 0, 1.4, new THREE.MeshBasicMaterial({ color: 0x1b62b5, transparent: true, depthTest: false })); ring.visible = false;
const flash = {};
const kits = z => F.of('kit').filter(k => R.kitZone(k) === z).length, yel = z => F.of('patient').filter(p => p.color === 'yellow' && R.patientZone(p) === z).length;
function targets(it) { // nơi nên đặt quân này
  if (it.type === 'sample') { const e = [0, 1, 2].filter(i => !F.of('sample').some(s => s !== it && R.slotOf(s) === i)); return e.map(i => 'S' + i); }
  if (it.type === 'beam') return ['B' + F.of('beam').indexOf(it)];
  if (it.type === 'kit') { const me = R.kitZone(it), e = Object.entries({ PCC1: 2, H: 6, PCC2: 2 }).filter(([z, n]) => kits(z) - (me === z) < n).map(x => x[0]); return e.length ? e : ['H']; }
  if (it.color === 'red') return ['H']; if (it.color === 'green') return ['RZ']; const me = R.patientZone(it), e = ['PCC1', 'PCC2'].filter(z => yel(z) - (me === z) < 2); return e.length ? e : ['PCC1', 'PCC2'];
}
const good = it => it.type === 'sample' ? R.slotOf(it) >= 0 : it.type === 'beam' ? !!R.beamSide(it) && !!R.sat(R.beamBox(F.of('beam')[0], 2), R.beamBox(F.of('beam')[1], 2)) || !!R.beamSide(it) && !R.beamSide(F.of('beam').find(b => b !== it)) : it.type === 'kit' ? targets(it).includes(R.kitZone(it)) : R.patientOk(it) && targets(it).includes(R.patientZone(it));
function glow(t) {
  const on = new Set(), it = drag?.it || S.sel; if (it) targets(it).forEach(k => on.add(k)); if (S.demo?.now) targets(S.demo.now).forEach(k => on.add(k));
  for (const k in flash) { if (flash[k] > t) on.add(k); else delete flash[k]; }
  for (const k in lit) for (const o of lit[k]) { o.visible = on.has(k); if (o.visible) o.material.opacity = calm ? .5 : .42 + .16 * Math.sin(t / 190); }
  labels.forEach(l => l.el.classList.toggle('hot', on.has(l.k) || l.k === 'LAB' && (on.has('S0') || on.has('S1') || on.has('S2')) || l.k === 'Q' && (on.has('B0') || on.has('B1'))));
  ring.visible = !!it; if (it) { const r = it.type === 'beam' ? 40 : it.r + 7; ring.scale.set(r, r, 1); F.put(ring, it.x, it.y, 5); }
}

// ---------- nhãn khu có đếm quân
const labels = Object.entries(ZN).map(([k, z]) => { const el = document.createElement('button'); el.innerHTML = `${z.n}<small></small>`; $('#labels').append(el); el.onclick = () => zoneTap(k, ...z.at); return { k, el, sm: el.lastChild, an: z.lab?.[2], p: new THREE.Vector3(((z.lab || z.at)[0] - 571.5) / 100, z.lab ? .66 : .3, (z.lab || z.at)[1] / 100) }; });
const pops = [], tmp = new THREE.Vector3();
function pop(d, x, y) { const el = document.createElement('span'); el.className = 'pop' + (d < 0 ? ' m' : ''); el.textContent = (d > 0 ? '+' : '−') + Math.abs(d); $('#labels').append(el); pops.push({ el, t: performance.now(), p: new THREE.Vector3((x - 571.5) / 100, .5, y / 100) }); }
function counts() {
  const l = L()?.k, k = z => l && l !== 'kit' ? '' : `bộ y tế ${kits(z)}/${z === 'H' ? 6 : 2}`, p = (c, z, n) => l && l !== 'patient' ? '' : `${{ red: 'đỏ', yellow: 'vàng', green: 'xanh' }[c]} ${F.of('patient').filter(q => q.color === c && R.patientZone(q) === z).length}/${n}`, j = (...a) => a.filter(Boolean).join('\n');
  const v = { H: j(k('H'), p('red', 'H', 4)), PCC1: j(k('PCC1'), p('yellow', 'PCC1', 2)), PCC2: j(k('PCC2'), p('yellow', 'PCC2', 2)), RZ: p('green', 'RZ', 4), LAB: l && l !== 'sample' ? '' : `mẫu ${F.of('sample').filter(s => R.slotOf(s) >= 0).length}/3`, Q: l && l !== 'beam' ? '' : `thanh chắn ${F.of('beam').filter(b => R.beamSide(b)).length}/2` };
  const find = l === 'find', seen = new Set(ASK.slice(0, S.found).flatMap(a => a[1])), use = { sample: ['Q', 'LAB'], beam: ['Q'], kit: ['H', 'PCC1', 'PCC2', 'RZ'], patient: ['H', 'PCC1', 'PCC2', 'RZ'] }[l];
  labels.forEach(b => { b.off = find ? !seen.has(b.k) : b.k[0] === 'G' || use && !use.includes(b.k); const t = find || !l && innerWidth < 801 ? '' : v[b.k] || ''; if (b.sm.textContent !== t) b.sm.textContent = t; });
}
function place(o, W, H, up = 0) { tmp.copy(o.p).project(camera); const vis = tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05; o.el.style.display = vis && !o.off ? '' : 'none'; if (vis) { const w = o.w && innerWidth < 801 ? 58 : 0, x = Math.min(W - w, Math.max(w, (tmp.x + 1) * W / 2)); o.el.style.transform = `translate(${x.toFixed(1)}px,${((1 - tmp.y) * H / 2 - up).toFixed(1)}px) translate(-50%,${o.an === 'up' ? '-100%' : o.an === 'dn' ? '0' : '-50%'})`; } }
labels.forEach(l => l.w = 1);

// ---------- di chuyển quân
const snap = () => JSON.stringify(F.items.map(i => [i.x, i.y, i.h, i.rot, i.flat])), pushUndo = () => { S.undo.push(snap()); if (S.undo.length > 80) S.undo.shift(); };
function undo() { const s = S.undo.pop(); if (!s) return; JSON.parse(s).forEach((v, j) => { const i = F.items[j];[i.x, i.y, i.h, i.rot, i.flat] = v; }); F.sync(); S.sel = null; panel(); paint(); }
const clash = it => F.items.some(q => q !== it && !q.holder && (it.type === 'beam' ? R.sat(q.type === 'beam' ? R.beamBox(q, -.6) : R.obb(q.x, q.y, 0, q.r, q.r), R.beamBox(it, -.6)) : false)) || it.type !== 'beam' && !F.free(it, it.x, it.y);
function settle(it, before, from) { // thả quân: hút vào chỗ chuẩn, tránh đè nhau, chấm và giải thích
  if (it.type === 'sample') { const s = R.SLOTS.find(s => Math.hypot(s[0] - it.x, s[1] - it.y) < 24 && F.free(it, ...s)); if (s) [it.x, it.y] = s; }
  if (it.type === 'beam') { const g = GHOST[F.of('beam').indexOf(it)]; if (Math.hypot(it.x - g.x, it.y - g.y) < 70) Object.assign(it, g); }
  F.clamp(it);
  if (it.type !== 'beam') for (let i = 1, x = it.x, y = it.y; i < 300 && clash(it); i++) { const a = i * 2.4, q = 3 * Math.sqrt(i); it.x = x + q * Math.cos(a); it.y = y + q * Math.sin(a); F.clamp(it); }
  if (clash(it)) { Object.assign(it, from); F.sync(); S.undo.pop(); say('Chỗ này đang có quân khác. Em thử chỗ khác nhé.', 'no', 3500); paint(); return; }
  F.settle(it); F.sync(); S.sel = null; const now = result(), d = now.total - before; if (d) pop(d, it.x, it.y); const [ok, t] = verdict(it); say(t, ok ? 'ok' : 'no', 6000);
  if (L() && now.total === now.max && !S.helped) { mark(L().k); say('Hoàn thành bài này!', 'ok'); } else if (S.mode === 'full' && now.total === 250 && !S.helped) say('Đạt tối đa 250 điểm!', 'ok');
  panel(); paint();
}
function verdict(it) {
  const sr = S.cat === 'senior', In = z => it.x > R.ZONES[z].x0 && it.x < R.ZONES[z].x1 && it.y > R.ZONES[z].y0 && it.y < R.ZONES[z].y1, half = ['H', 'PCC1', 'PCC2', 'RZ'].find(In);
  if (it.type === 'sample') return R.slotOf(it) >= 0 ? [1, 'Đúng rồi! Mẫu nằm gọn trong ô, +15 điểm.'] : In('LAB') ? [0, 'Mẫu chưa lọt hẳn vào ô tròn nên chưa có điểm.'] : In('Q') ? [0, 'Mẫu vẫn còn trong khu cách ly.' + (sr ? ' Hạng Senior bị −5.' : '')] : [0, 'Mẫu phải vào ô tròn của phòng xét nghiệm.' + (sr ? ' Bỏ ở đây bị −3.' : '')];
  if (it.type === 'beam') { const b = F.of('beam'), s = R.beamSide(it), all = b.every(q => R.beamSide(q)) && R.sat(R.beamBox(b[0], 2), R.beamBox(b[1], 2)); return all ? [1, 'Hai thanh chạm vách và chạm nhau: khu cách ly đã khép kín, thêm +20.'] : s ? [1, b.every(q => R.beamSide(q)) ? 'Thanh đúng cạnh, nhưng hai thanh chưa chạm nhau nên chưa khép kín.' : 'Thanh chắn đúng vị trí, +25 điểm. Còn một thanh nữa.'] : [0, 'Thanh chắn phải nằm trên cạnh khu cách ly và một đầu chạm vách sân.']; }
  if (it.type === 'kit') { const z = R.kitZone(it), q = z === 'H' ? 6 : 2; return z ? kits(z) > q ? [0, `Vẫn được +3, nhưng ${ZN[z].n} chỉ cần ${q} bộ. Chia lệch thì mất thưởng 6 – 2 – 2.`] : [1, `Đúng rồi! ${ZN[z].n} đã có ${kits(z)}/${q} bộ y tế.`] : half && half !== 'RZ' ? [0, 'Bộ y tế phải nằm trọn trong khu, không đè lên vạch đen.'] : [0, 'Bộ y tế phải vào bệnh viện hoặc một trong hai PCC.']; }
  const z = R.patientZone(it), where = { red: 'bệnh viện (H)', yellow: 'một trong hai PCC', green: 'khu hồi phục (RZ)' }[it.color], less = sr ? ' Nằm sai khu bị −3.' : '';
  if (R.patientOk(it)) return it.color === 'yellow' && yel(z) > 2 ? [0, 'Vẫn được +5, nhưng mỗi PCC nên có 2 ca vàng để được thưởng +8.'] : [1, `Đúng rồi! ${cap(nm(it))} vào ${ZN[z].n}, +5 điểm.`];
  return half && !z ? [0, 'Bệnh nhân phải nằm trọn trong khu, không đè lên vạch đen.'] : [0, `${cap(nm(it))} phải đến ${where}.${less}`];
}
const keep = it => ({ x: it.x, y: it.y, h: it.h, rot: it.rot, flat: it.flat });
function moveTo(it, x, y, rot) { const b = result().total, from = keep(it); pushUndo(); if (it.type === 'beam') { it.flat = false; if (rot != null) it.rot = rot; } it.x = x; it.y = y; settle(it, b, from); }
function spotIn(it, k, px, py) { // chỗ trống gần điểm bấm nhất, nằm trọn trong khu
  if (k === 'LAB' && it.type === 'sample') { const e = targets(it).filter(s => s[0] === 'S').map(s => R.SLOTS[+s[1]]); return e.sort((a, b) => Math.hypot(a[0] - px, a[1] - py) - Math.hypot(b[0] - px, b[1] - py))[0]; }
  if (k === 'LAB') return null; const z = R.ZONES[k], m = it.r + 4; let best = null, bd = 1e9; for (let x = z.x0 + m; x <= z.x1 - m; x += 6) for (let y = z.y0 + m; y <= z.y1 - m; y += 6) { const d = Math.hypot(x - px, y - py); if (d < bd && F.free(it, x, y, it.r + 3)) { bd = d; best = [x, y]; } } return best;
}
const zoneAt = (x, y) => Object.keys(BOX).find(k => { const z = BOX[k]; return x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1; });
function zoneTap(k, x, y) {
  if (S.demo || S.mode === 'robot') return;
  if (L()?.k === 'find') {
    if (S.found >= 6 || !k) return; const a = ASK[S.found][1];
    if (a.includes(k)) { a.forEach(q => flash[q] = performance.now() + 2200); S.found++; pop(1, x, y); if (S.found === 6) { mark('find'); say('Em đã biết hết các khu!', 'ok'); } else { say(ZN[k].i, 'ok', 3200); } panel(); paint(); }
    else { flash[k] = performance.now() + 1200; say(`Đây là ${ZN[k].n[0].toLowerCase() === 'p' && ZN[k].n[1] === 'C' ? ZN[k].n : ZN[k].n.toLowerCase().replace('(h)', '(H)').replace('(rz)', '(RZ)')}. Em tìm lại nhé.`, 'no', 2600); } return;
  }
  const it = S.sel; if (!it) { if (k) { flash[k] = performance.now() + 1500; say(ZN[k].i, '', 5000); } return; }
  if (it.type === 'beam') { const i = F.of('beam').indexOf(it), g = GHOST[i]; if (k === 'Q' || Math.hypot(x - g.x, y - g.y) < 170) moveTo(it, g.x, g.y, g.rot); else moveTo(it, x, y); return; }
  const p = k && R.ZONES[k] ? spotIn(it, k, x, y) : null; moveTo(it, ...(p || [x, y]));
}
function pick(it) { S.sel = it; const t = targets(it), z = t[0][0] === 'S' ? 'ô tròn của phòng xét nghiệm' : t[0][0] === 'B' ? 'cạnh đang sáng của khu cách ly' : t.map(k => ZN[k].n).join(' hoặc '); say(`${cap(nm(it))}: đưa đến ${z}.`); paint(); }
function hint() { const it = F.items.find(i => live(i) && !i.holder && !good(i)); if (!it) { say('Không còn quân nào cần chuyển. Xem bảng điểm bên cạnh.', 'ok', 4000); return; } pick(it); }
function rotate() { const it = drag?.it || S.sel || F.of('beam')[0]; if (it?.type !== 'beam') return; if (drag) { it.rot = it.rot ? 0 : Math.PI / 2; F.clamp(it); F.sync(); } else moveTo(it, it.x, it.y, it.rot ? 0 : Math.PI / 2); }

// ---------- xem làm mẫu
function demo() {
  if (S.demo) { reset(); return; } const l = L(); reset(); const a = F.items.map(keep), hid = F.items.map(i => i.holder); F.ideal(); const b = F.items.map(keep);
  F.items.forEach((i, j) => { Object.assign(i, a[j]); i.holder = hid[j]; i.mesh.visible = !hid[j]; }); F.sync(); S.helped = true; const ord = ['sample', 'beam', 'kit', 'patient'];
  S.demo = { q: F.items.map((it, j) => ({ it, a: a[j], b: b[j] })).filter(q => !q.it.holder && (!l || l.k === q.it.type)).sort((x, y) => ord.indexOf(x.it.type) - ord.indexOf(y.it.type)), i: 0, t: 0 }; panel();
}
const TELL = { sample: 'Lấy 3 mẫu ra khỏi khu cách ly, đặt gọn vào 3 ô.', beam: 'Dựng 2 thanh chắn, mỗi thanh chạm một vách và hai thanh chạm nhau.', kit: 'Chia bộ y tế: bệnh viện 6, mỗi PCC 2.', red: 'Ca đỏ vào bệnh viện (H).', yellow: 'Ca vàng chia đều cho hai PCC.', green: 'Ca xanh về khu hồi phục (RZ).' };
function runDemo(dt) {
  const D = S.demo, q = D.q[D.i]; if (!q) { S.demo = null; F.items.forEach(i => i.holder || F.settle(i)); F.sync(); say('Xong phần làm mẫu. Bấm Làm lại để tự thử nhé.', 'ok'); panel(); return; }
  const it = q.it, T = it.type === 'sample' || it.type === 'beam' ? 1.5 : .75; if (!D.t) { D.now = it; D.before = result().total; say(TELL[it.color || it.type]); } D.t = Math.min(1, D.t + dt / T); const e = D.t * D.t * (3 - 2 * D.t);
  it.flat = q.b.flat; it.x = q.a.x + (q.b.x - q.a.x) * e; it.y = q.a.y + (q.b.y - q.a.y) * e; it.rot = q.a.rot + (q.b.rot - q.a.rot) * e; it.h = 90 * Math.sin(Math.PI * e); it.holder = 'move';
  if (D.t === 1) { Object.assign(it, q.b); it.holder = null; const d = result().total - D.before; if (d) pop(d, it.x, it.y); D.i++; D.t = 0; D.now = null; } F.sync();
}

// ---------- chuột và cảm ứng
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.02); let drag = null, down = null;
const aim = e => { const r = cv.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ptr, camera); return r; };
const local = () => { const p = ray.ray.intersectPlane(plane, tmp); return p && [p.x * 100 + 571.5, p.z * 100]; };
function hit(e) { // trúng quân, hoặc quân gần con trỏ nhất vì quân rất nhỏ trên điện thoại
  const r = aim(e), L_ = F.items.filter(i => !i.holder && live(i)), d = ray.intersectObjects(L_.map(i => i.mesh))[0]?.object.userData.item; if (d) return d;
  let best = null, m = e.pointerType === 'touch' ? 24 : 12; for (const i of L_) { i.mesh.getWorldPosition(tmp).project(camera); const q = Math.hypot((tmp.x - ptr.x) * r.width / 2, (tmp.y - ptr.y) * r.height / 2); if (q < m) { m = q; best = i; } } return best;
}
const canMove = () => S.mode !== 'robot' && !S.demo && L()?.k !== 'find';
cv.addEventListener('pointerdown', e => {
  down = [e.clientX, e.clientY]; if (!canMove() || !e.isPrimary || e.button) return; const it = hit(e); if (!it) return; if (S.sel && S.sel !== it && targets(S.sel).includes(zoneAt(it.x, it.y))) return; // đang chọn quân khác và chạm vào khu đã có quân
  e.stopImmediatePropagation(); controls.enabled = false; fly = null; cv.setPointerCapture(e.pointerId); const p = local() || [it.x, it.y]; drag = { it, dx: it.x - p[0], dy: it.y - p[1], from: keep(it), before: result().total };
}, true);
cv.addEventListener('pointermove', e => {
  if (!drag) { if (e.pointerType === 'mouse' && !e.buttons) cv.style.cursor = canMove() && hit(e) ? 'grab' : ''; return; }
  aim(e); const p = local(), it = drag.it; if (!p || !drag.moved && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) return;
  if (!drag.moved) { drag.moved = true; pushUndo(); S.sel = null; pick(it); S.sel = null; } cv.style.cursor = 'grabbing'; it.flat = false; it.x = p[0] + drag.dx; it.y = p[1] + drag.dy;
  if (it.type === 'beam') { const g = GHOST[F.of('beam').indexOf(it)]; if (Math.hypot(it.x - g.x, it.y - g.y) < 130) it.rot = g.rot; } F.clamp(it); it.h = 14; F.sync();
});
const release = () => { controls.enabled = S.cam !== 'follow'; cv.style.cursor = ''; const d = drag; drag = null; return d; };
cv.addEventListener('pointerup', e => {
  const still = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6, d = release(); down = null;
  if (d?.moved) { settle(d.it, d.before, d.from); return; } if (d) { S.sel === d.it ? (S.sel = null, say('')) : pick(d.it); return; }
  if (still) { aim(e); const p = local(); if (p && p[0] > 0 && p[0] < R.W && p[1] > 0 && p[1] < R.L) zoneTap(zoneAt(...p), ...p); }
});
cv.addEventListener('pointercancel', () => { const d = release(); if (d?.moved) undo(); });

// ---------- lái robot
const DROPS = [['kit', 'Thả 2 bộ y tế', '#d9cfb8'], ['sample', 'Nhả mẫu', '#16181c'], ['red', 'Thả ca đỏ', '#c4211f'], ['yellow', 'Thả ca vàng', '#e5c80f'], ['green', 'Thả ca xanh', '#2a8c35'], ['clampL', 'Dựng thanh trái', '#16181c'], ['clampR', 'Dựng thanh phải', '#16181c']];
const count = k => k.startsWith('clamp') ? +(bot[k]?.holder === 'clamp') : k === 'kit' || k === 'sample' ? bot.cargo(k).length : bot.cargo('patient', k).length;
function act(k) { if (S.mode !== 'robot' || S.auto || !S.run || bot.proc) return; if (k === 'pick') { if (!bot.doPick()) say('Lùi cho một vòng tròn đỏ phía sau robot trùng với mẫu rồi gắp.', 'no', 1); } else if (count(k) && !bot.doDrop(k)) say('Dựng thanh trái trước, vì nó đang chắn máng bộ y tế.', 'no'); }
function start() { if (S.over) { reset(true); } S.run = !S.run; if (S.run && !bot.proc && S.t === 120) { bot.proc = S.auto ? bot.plan() : bot.manualStart(); say(S.auto ? '' : 'Đưa mũi robot chạy qua các bệnh nhân để hút vào.'); if (!S.auto) setCam('follow'); } panel(); }
const keys = new Set(), stick = { f: 0, t: 0 }, K = (...c) => +c.some(k => keys.has(k));
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && canMove()) { e.preventDefault(); undo(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyR' && canMove()) rotate(); if (e.code === 'Escape') { S.sel = null; say(''); }
  if (S.mode !== 'robot' || S.auto) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!e.repeat) { if (e.code === 'Space') act('pick'); const d = DROPS[+e.key - 1]; if (d) act(d[0]); } keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const st = $('#stick'), knob = st.firstElementChild, mv = e => { const r = st.getBoundingClientRect(), m = r.width / 2; let x = (e.clientX - r.left - m) / m, y = (e.clientY - r.top - m) / m; const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l; knob.style.transform = `translate(${x * m * .6}px,${y * m * .6}px)`; stick.f = Math.abs(y) < .12 ? 0 : -y; stick.t = Math.abs(x) < .15 ? 0 : x * .85; };
st.onpointerdown = e => { st.setPointerCapture(e.pointerId); mv(e); st.onpointermove = mv; }; st.onpointerup = st.onpointercancel = () => { st.onpointermove = null; stick.f = stick.t = 0; knob.style.transform = ''; };
let lastStatus = '';
function runBot(dt) {
  S.t = Math.max(0, S.t - dt); bot.step(dt, S.auto ? null : { f: K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown') || stick.f, t: K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft') || stick.t }); F.sync();
  if (S.auto && bot.status !== lastStatus) say(lastStatus = bot.status); if (S.t <= 0 || S.auto && bot.done && !bot.proc) { S.run = false; S.over = true; keys.clear(); say(`${S.t <= 0 ? 'Hết 2 phút' : 'Robot làm xong'}: ${result().total} điểm.`, 'ok'); panel(); }
}

// ---------- bảng bên
const rowsHTML = r => r.rows.map(q => { const plus = q.unit > 0, ok = plus ? q.n === q.max : q.n > 0, part = plus && q.n && !ok; return `<li class="${plus ? ok ? 'ok' : '' : ok ? 'bad' : ''}"><s>${plus ? ok ? '✓' : '○' : ok ? '!' : '–'}</s><span>${q.label} <small>${plus ? '+' : '−'}${Math.abs(q.unit)}${plus ? q.max > 1 ? ' × ' + q.max : '' : ' mỗi ' + (/khu đích/i.test(q.label) ? 'khu' : 'quân')}${part || plus && q.max > 1 ? `, được ${q.n}/${q.max}` : ''}</small></span><b>${q.pts > 0 ? '+' : q.pts < 0 ? '−' : ''}${Math.abs(q.pts)}</b></li>`; }).join('');
const acts = l => `<div class="acts"><button data-a="hint">Gợi ý bước tiếp</button><button data-a="demo" class="${S.demo ? 'on' : ''}">${S.demo ? 'Dừng làm mẫu' : 'Xem làm mẫu'}</button><button data-a="undo" ${S.undo.length ? '' : 'disabled'}>Hoàn tác</button><button data-a="reset">Làm lại</button>${!l || l.k === 'beam' ? '<button data-a="rot">Xoay thanh chắn' + (coarse ? '' : ' (R)') + '</button>' : ''}${S.cat === 'senior' && l?.k !== 'beam' && l?.k !== 'kit' ? '<button data-a="mix">Xáo vị trí mới</button>' : ''}</div>`;
function panel() {
  for (const id of ['mode', 'cat']) $$(`#${id} button`).forEach(b => { const on = b.dataset.v === S[id]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const l = L(), r = result(), full = r.total === r.max; let h = '';
  if (l) {
    h = `<div id="steps">${LESSONS.map((q, i) => { const d = S.done.has(q.k + S.cat); return `<button data-l="${i}" class="${i === S.les ? 'on' : d ? 'done' : ''}" aria-label="Bài ${i + 1}: ${q.name}${d ? ', đã xong' : ''}"><b>${d ? '✓' : i + 1}</b>${q.name}</button>`; }).join('')}</div><h2>${l.t}</h2><p>${l.intro}</p>`;
    if (l.k === 'find') h += `<ul class="find">${ASK.map((a, i) => i < S.found ? `<li class="ok">✓ ${ZN[a[1][0]].i}</li>` : i === S.found ? `<li class="now">${a[0]}</li>` : `<li class="wait">Câu ${i + 1}</li>`).join('')}</ul>`;
    else h += `<ol>${l.l.map(x => `<li>${x}</li>`).join('')}</ol>`;
    if (full) h += `<div class="end">${S.helped ? 'Đây là cách làm mẫu. Giờ em tự làm nhé.' : `Hoàn thành! ${l.k === 'find' ? '' : `Em được ${r.max} điểm.`}`}<button data-a="${S.helped ? 'reset' : 'next'}">${S.helped ? 'Tự làm' : S.les < 4 ? 'Sang bài ' + (S.les + 2) : 'Làm cả đề'}</button></div>`;
    if (l.re) h += acts(l) + `<h3>Cách tính điểm</h3><ul class="rows" id="rows"></ul><p class="warn">${l.w()}</p>`; else if (S.found) h += '<div class="acts"><button data-a="reset" class="w">Làm lại</button></div>';
  } else if (S.mode === 'full') {
    h = `<h2>Làm cả đề</h2><p>Làm cả hai nhiệm vụ theo thứ tự tuỳ em. Tối đa 250 điểm.</p>${full ? `<div class="end">${S.helped ? 'Đây là cách xếp đạt 250 điểm.' : 'Em đã đạt tối đa 250 điểm!'}<button data-a="reset">Làm lại</button></div>` : ''}${acts()}<h3>Nhiệm vụ 1: cách ly và mẫu</h3><ul class="rows" id="r1"></ul><h3>Nhiệm vụ 2: chăm sóc y tế</h3><ul class="rows" id="r2"></ul><p class="warn">Khi thi thật, robot phải tự làm hết trong 2 phút. Chạm vào robot hoặc quân khi đang chạy, hay để robot rời hẳn khỏi sân: −20 điểm mỗi lần.</p>`;
  } else {
    h = `<h2>${S.auto ? 'Xem robot tự làm' : 'Em lái robot'}</h2><div class="seg" id="who"><button data-w="0" class="${S.auto ? '' : 'on'}">Em lái</button><button data-w="1" class="${S.auto ? 'on' : ''}">Robot tự chạy</button></div><p id="clock"></p><div class="acts"><button class="go" data-a="start">${S.over ? 'Chạy lại' : S.run ? 'Tạm dừng' : S.t < 120 ? 'Tiếp tục' : 'Bắt đầu'}</button><button data-a="reset">Đặt lại</button>${S.auto ? [1, 2, 4].map(v => `<button data-s="${v}" class="${S.speed === v ? 'on' : ''}">Tốc độ ${v}×</button>`).join('') : ''}</div>`;
    if (!S.auto) h += `<p>${coarse ? 'Dùng cần tròn trên sân để lái.' : 'Lái bằng phím mũi tên hoặc W A S D.'} Bệnh nhân được hút ở mũi robot và thả ra ở đuôi.</p><div id="cargo"><button data-d="pick">Gắp mẫu${coarse ? '' : ' (phím cách)'}</button>${DROPS.map(([k, n, c], i) => `<button data-d="${k}"><s style="background:${c}"></s>${coarse ? '' : i + 1 + '. '}${n}<b></b></button>`).join('')}</div>`;
    h += '<h3>Bảng điểm</h3><ul class="rows" id="rows"></ul><p class="soft">Đây là robot VEX IQ mô phỏng. Khi thi thật robot phải chạy tự động, chế độ lái tay chỉ để hiểu đề.</p>';
  }
  $('#body').innerHTML = h + '<p class="soft">Bản mô phỏng không chính thức, dựng theo thể lệ Robotics for Good 2026–2027.</p>'; last = {};
}
let last = {}; const put = (id, h) => { if (last[id] !== h) { last[id] = h; const e = $('#' + id); if (e) e.innerHTML = h; } };
function paint() {
  const r = result(), l = L(); $('#pts').textContent = r.total < 0 ? '−' + -r.total : r.total; $('#max').textContent = l?.k === 'find' ? '/ 6 khu' : `/ ${r.max}`; $('#scoreName').textContent = l ? l.k === 'find' ? 'Đã tìm được' : `Điểm bài ${S.les + 1}` : 'Điểm cả đề'; $('#bar').style.width = Math.max(0, r.total / r.max * 100) + '%';
  if (S.mode === 'full') for (const g of [1, 2]) put('r' + g, rowsHTML({ rows: r.rows.filter(q => q.g === g) })); else put('rows', rowsHTML(r));
  if (S.mode === 'robot') { const s = Math.ceil(S.t - 1e-6); put('clock', `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`); const ready = S.run && !bot.proc; $$('#cargo button').forEach(b => { const k = b.dataset.d; if (k === 'pick') { b.disabled = !ready || !bot.candidate(); return; } const n = count(k); b.querySelector('b').textContent = n; b.disabled = !ready || !n; }); }
  counts();
}
$('#body').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const { a, l, w, d, s } = b.dataset; b.blur();
  if (l) { S.les = +l; reset(); $('#panel').scrollTop = 0; } if (w) { S.auto = !!+w; S.speed = 1; reset(); } if (d) act(d); if (s) { S.speed = +s; panel(); paint(); }
  if (a === 'hint') { if (S.demo) reset(); hint(); } if (a === 'demo') demo(); if (a === 'undo' && !S.demo) undo(); if (a === 'reset') reset(); if (a === 'mix') reset(true); if (a === 'rot' && !S.demo) rotate(); if (a === 'start') start();
  if (a === 'next') { if (S.les < 4) S.les++; else S.mode = 'full'; reset(); $('#panel').scrollTop = 0; } paint();
};
$('#mode').onclick = e => { const v = e.target.dataset.v; if (v && v !== S.mode) { S.mode = v; reset(); $('#panel').scrollTop = 0; } };
$('#cat').onclick = e => { const v = e.target.dataset.v; if (v && v !== S.cat) { S.cat = v; reset(true); } };

// ---------- góc máy
let fly = null;
function setCam(k, now) {
  S.cam = k; $$('#cams button').forEach(b => b.classList.toggle('on', b.dataset.c === k)); controls.enabled = k !== 'follow'; if (k === 'follow') { fly = null; return; }
  const to = new THREE.Vector3(0, 0, k === 'top' ? 5.9 : 6.1), dir = k === 'top' ? new THREE.Vector3(0, 1, .001) : new THREE.Vector3(0, 1, .62), [W, H] = world.size(), T = innerWidth < 801 ? 86 : 122, B = innerWidth < 801 ? 86 : 122, use = (H - T - B) / H, tan = Math.tan(camera.fov * Math.PI / 360), d = Math.max(6.2 / tan / (W / H) + (k === 'top' ? 0 : 3.2), (k === 'top' ? 6 : 5.6) / tan / use), pos = dir.normalize().multiplyScalar(d).add(to);
  if (now || calm) { camera.position.copy(pos); controls.target.copy(to); controls.update(); fly = null; } else fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: to, t: 0 };
}
$('#cams').onclick = e => { const c = e.target.dataset.c; if (c) setCam(c); };
controls.addEventListener('start', () => { fly = null; if (S.cam !== 'follow') { S.cam = ''; $$('#cams button').forEach(b => b.classList.remove('on')); } });
const eye = new THREE.Vector3(), look = new THREE.Vector3(); let prev = 0, pt = 0, slow = 0, userQ = qs.has('q');
function tick(dt) { if (S.demo) runDemo(dt); if (S.mode === 'robot' && S.run) for (let n = dt * (S.auto ? S.speed : 1); n > 1e-5 && S.run; n -= 1 / 60) runBot(Math.min(n, 1 / 60)); }
function frame(now) {
  requestAnimationFrame(frame); const real = Math.min(.1, (now - prev) / 1000); prev = now; if (document.hidden) return; tick(real);
  if (bot) bot.aim.visible = S.mode === 'robot' && !S.auto && S.run && !bot.proc;
  if (S.cam === 'follow' && bot) { const s = Math.sin(bot.th), c = Math.cos(bot.th), x = (bot.x - 571.5) / 100, z = bot.y / 100, q = 1 - Math.exp(-real * 4), f = camera.aspect < 1 ? 1.4 : 1.1; eye.set(x - s * 5.6 * f, 8 * f, z + c * 5.6 * f); look.set(x + s * 1.9, 0, z - c * 1.9); camera.position.lerp(eye, q); controls.target.lerp(look, Math.min(1, q * 1.3)); camera.lookAt(controls.target); }
  else { if (fly) { fly.t = Math.min(1, fly.t + real / .8); const e = 1 - (1 - fly.t) ** 3; camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); if (fly.t >= 1) fly = null; } controls.update(); }
  if (now - pt > 150) { pt = now; paint(); } glow(now); const [W, H] = world.size(); labels.forEach(l => place(l, W, H));
  for (let i = pops.length; i--;) { const o = pops[i], a = (now - o.t) / 1500; if (a > 1) { o.el.remove(); pops.splice(i, 1); } else { place(o, W, H, 20 + 40 * a); o.el.style.opacity = Math.min(1, 3 * (1 - a)); } }
  world.render(); if (!userQ) { slow = real > .042 ? slow + 1 : Math.max(0, slow - 1); if (slow > 45 && world.level > 0) { world.setLevel(world.level - 1); slow = 0; } }
}
addEventListener('resize', () => { world.resize(); if (S.cam && S.cam !== 'follow') setCam(S.cam, true); });
world.resize(); setCam('tilt', true); reset(true); $('#loading').remove(); requestAnimationFrame(t => { prev = t; frame(t); });
if (qs.has('debug')) window.hd = { S, F, R, reset, demo, hint, tick, result, setCam, start, keys, world, LESSONS, camera, paint, get bot() { return bot; }, xy: (x, y, h = 0) => { const p = new THREE.Vector3((x - 571.5) / 100, h / 100, y / 100).project(camera), r = cv.getBoundingClientRect(); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; } };
