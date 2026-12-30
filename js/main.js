import * as THREE from 'three';
import { createWorld } from './world.js';
import { Field } from './field.js';
import { Robot, PARTS, PORTS, SPEC } from './robot.js';
import * as R from './rules.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const qs = new URLSearchParams(location.search);
await Promise.race([document.fonts?.load('700 40px "Be Vietnam Pro"'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});

const world = createWorld($('#view')), { scene, camera, controls } = world;
const coarse = matchMedia('(pointer:coarse)').matches;
world.setLevel(qs.has('q') ? +qs.get('q') : coarse ? 1 : 2);
const A = new Field('A', world.whiteboard), B = new Field('B', world.whiteboard), fields = [A, B];
scene.add(A.root, B.root);
const ra = new Robot(A, 'MEDI-IQ', 0xc4211f), rb = new Robot(B, 'CARE-IQ', 0x1b62b5), robots = [ra, rb];

const DUR = 120;
const S = { mode: 'auto', cat: 'senior', run: false, ended: false, t: DUR, speed: 1, faults: { A: 0, B: 0 }, layout: null, undo: [], labels: true, dims: false, cam: 'main' };

// ---------- trạng thái trận đấu
function reset(newLayout = false) {
  if (newLayout || !S.layout || S.cat === 'junior') S.layout = R.makeLayout(S.cat);
  S.run = S.ended = false; S.t = DUR; S.faults = { A: 0, B: 0 }; S.undo = [];
  fields.forEach(f => f.setup(S.layout));
  robots.forEach(r => { r.reset(S.mode !== 'hand', r === ra && S.mode === 'drive'); r.noise = !(r === ra && S.mode === 'drive'); r.g.visible = S.mode !== 'hand'; r.aim.visible = false; });
  fields.forEach(f => f.sync());
  $('#toast').classList.remove('on'); ui();
}
function play() {
  if (S.ended) { reset(true); return; }
  S.run = !S.run;
  if (S.run && S.t === DUR && !ra.proc) {
    ra.proc = S.mode === 'drive' ? ra.manualStart() : ra.plan();
    rb.proc = rb.plan(); if (S.mode === 'drive') setCam('follow');
  }
  ui();
}
function finish(why) {
  S.run = false; S.ended = true;
  const [a, b] = scores().map(s => s.total);
  toast(`${why} ${S.mode === 'drive' ? `Bạn ${a}, máy ${b}.` : a === b ? `Hai đội hoà ${a} điểm.` : `Đội ${a > b ? 'A' : 'B'} thắng ${Math.max(a, b)}–${Math.min(a, b)}.`}`, 7000);
  ui();
}
const scores = () => fields.map((f, i) => R.score(f.items, S.cat, robots[i].g.visible ? robots[i].box() : null, S.faults[f.team]));

let toastT;
function toast(m, ms = 2400) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }

// ---------- giao diện
const seg = (id, val) => $$(`#${id} button`).forEach(b => { const on = b.dataset.v === String(val); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
function ui() {
  seg('mode', S.mode); seg('cat', S.cat); seg('speed', S.speed);
  const hand = S.mode === 'hand';
  $('#play').hidden = $('#speed').hidden = hand; $('#undo').hidden = $('#ideal').hidden = !hand;
  $('#undo').disabled = !S.undo.length;
  $('#shuffle').hidden = S.cat !== 'senior'; $('#shuffle').disabled = S.run;
  $('#play').textContent = S.ended ? 'Trận mới' : S.run ? 'Tạm dừng' : S.t < DUR ? 'Tiếp tục' : 'Bắt đầu';
  $('#pad').hidden = S.mode !== 'drive';
  $('#sheetNote').textContent = `Hạng ${S.cat === 'junior' ? 'Junior (sinh 2013–2017): quân ở vị trí cố định, không trừ điểm nhiệm vụ' : 'Senior (sinh 2009–2012): quân xếp ngẫu nhiên, có điểm trừ'}. Tối đa ${R.MAX_SCORE} điểm.`;
  paint(true);
}
let lastRows = '';
function paint() {
  const [a, b] = scores();
  $('#sa').textContent = a.total; $('#sb').textContent = b.total;
  const s = Math.ceil(S.t - 1e-6); $('#clock').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('#clock').classList.toggle('low', s <= 10);
  $('#status').textContent = S.mode === 'hand' ? 'Kéo quân để xếp. Đang kéo thanh chắn: nhấn R để xoay, hoặc chạm đúp vào thanh'
    : S.mode === 'drive' && !S.run && !S.ended && S.t === DUR ? coarse ? 'Nhấn Bắt đầu, rồi lái bằng cần bên trái' : 'Nhấn Bắt đầu, rồi lái bằng WASD hoặc phím mũi tên. Robot tự hút bệnh nhân ở mũi'
    : S.ended ? 'Trận đấu kết thúc' : S.mode === 'auto' ? `Đội A: ${ra.status}${S.run ? `  ·  Ngăn đỏ ${ra.lane[0].length}, vàng ${ra.lane[1].length}, xanh ${ra.lane[2].length}` : ''}` : ra.status;
  const cell = r => `<td class="${r.pts > 0 ? 'p' : r.pts < 0 ? 'm' : 'z'}">${r.pts > 0 ? '+' : r.pts < 0 ? '−' : ''}${Math.abs(r.pts)}</td>`;
  let g = 0, h = '';
  a.rows.forEach((r, i) => {
    if (r.g !== g) { g = r.g; const sum = x => x.rows.filter(q => q.g === g).reduce((p, q) => p + q.pts, 0); h += `<tr class="g"><td colspan="2">${['', 'Nhiệm vụ 1: cách ly và mẫu', 'Nhiệm vụ 2: chăm sóc y tế', 'Lỗi trong trận'][g]}</td><td>${sum(a)}</td><td>${sum(b)}</td></tr>`; }
    h += `<tr><td>${r.label}</td><td>${r.unit > 0 ? '+' : '−'}${Math.abs(r.unit)}${r.max > 1 ? ` ×${r.max}` : ''}</td>${cell(r)}${cell(b.rows[i])}</tr>`;
  });
  if (h !== lastRows) $('#rows').innerHTML = lastRows = h;
  if (S.mode === 'drive') cargo();
}

const DROPS = [['kit', 'Cặp bộ y tế', '#f1ebdd;outline:1px solid #b9b2a0'], ['sample', 'Nhả mẫu', '#16181c'], ['red', 'Ca đỏ', '#c4211f'], ['yellow', 'Ca vàng', '#e5c80f'], ['green', 'Ca xanh', '#2a8c35'], ['clampL', 'Thanh trái', '#16181c'], ['clampR', 'Thanh phải', '#16181c']];
$('#cargo').innerHTML = `<button data-d="pick">Hạ tay gắp mẫu${coarse ? '' : ' (Space)'}</button>` + DROPS.map(([k, n, c], i) => `<button data-d="${k}"><s style="background:${c}"></s>${coarse ? '' : i + 1 + ' '}${n}<b></b></button>`).join('');
const count = k => k.startsWith('clamp') ? (ra[k]?.holder === 'clamp' ? 1 : 0) : k === 'kit' || k === 'sample' ? ra.cargo(k).length : ra.cargo('patient', k).length;
function cargo() {
  const ready = S.run && !ra.proc;
  $$('#cargo button').forEach(b => { const k = b.dataset.d; if (k === 'pick') { b.disabled = !ready || !ra.candidate(); return; } const n = count(k); b.querySelector('b').textContent = n; b.disabled = !ready || !n; });
}
function act(k) {
  if (S.mode !== 'drive' || !S.run) return;
  if (k === 'pick') { if (!ra.proc && !ra.doPick()) toast('Lùi cho một trong ba vòng tròn đỏ phía sau trùng với mẫu rồi gắp'); }
  else if (!ra.proc && count(k) && !ra.doDrop(k)) toast('Thả thanh trái trước, vì nó chắn máng bộ y tế');
}
$('#cargo').onclick = e => { const b = e.target.closest('button'); if (b) act(b.dataset.d); };

const setMode = m => { S.mode = m; sheet(m !== 'drive' && !$('#sheet').hidden); $('#card').hidden = true; if (S.cam === 'follow' || (S.cam === 'bot' && m === 'hand')) setCam('main'); reset(); };
$('#mode').onclick = e => { const v = e.target.dataset.v; if (v && v !== S.mode) setMode(v); };
$('#cat').onclick = e => { const v = e.target.dataset.v; if (v && v !== S.cat) { S.cat = v; reset(true); } };
$('#speed').onclick = e => { const v = +e.target.dataset.v; if (v) { S.speed = v; ui(); } };
$('#play').onclick = play; $('#reset').onclick = () => reset(); $('#shuffle').onclick = () => reset(true);
const sheet = v => { $('#sheet').hidden = !v; world.shift = v && innerWidth > 1000 ? 125 : 0; world.shiftY = S.mode === 'drive' && innerWidth < 821 ? .16 : 0; world.resize(); $('#sheetBtn').setAttribute('aria-expanded', v); };
$('#sheetBtn').onclick = () => sheet($('#sheet').hidden); $('#sheetX').onclick = () => sheet(false); sheet(innerWidth > 1180);
$('#camBtn').onclick = () => { const o = $('#cams').classList.toggle('open'); $('#camBtn').setAttribute('aria-expanded', o); };
$('.fault').onclick = e => { const f = e.target.dataset.f; if (f) { S.faults[f[0]] = Math.max(0, S.faults[f[0]] + (f[1] === '+' ? 1 : -1)); paint(); } };
$('#cardX').onclick = () => { $('#card').hidden = true; };
document.addEventListener('click', e => e.target.closest('button')?.blur()); // để Space không bấm nhầm nút

// ---------- thử nhiều trận để so hai phương án
let lab;
$('#trial').onclick = async () => {
  const b = $('#trial'), n = 100, res = [[], []]; b.disabled = true; if (S.run) play();
  if (!lab) { const f = new Field('A', world.whiteboard); lab = new Robot(f, 'LAB', 0x888888); lab.headless = true; f.sync = () => {}; }
  for (let i = 0; i < n; i++) {
    const lay = R.makeLayout(S.cat);
    for (const k of [0, 1]) { SPEC.k = k + 1; SPEC.slow = k ? .9 : 1; res[k].push(simulate(lab, lay)); }
    SPEC.k = SPEC.slow = 1;
    if (i % 2) { b.textContent = `Đang thử ${i + 1}/${n}`; await new Promise(r => setTimeout(r)); }
  }
  const st = (r, name) => { const p = r.map(x => x.pts).sort((a, b) => a - b), pc = f => Math.round(r.filter(f).length * 100 / n) + '%', avg = p.reduce((a, b) => a + b, 0) / n; return `<tr><td>${name}</td><td>${Math.round(avg)}</td><td>${p[10]}–${p[89]}</td><td>${pc(x => x.pts >= R.MAX_SCORE)}</td><td>${pc(x => x.done)}</td></tr>`; };
  $('#trialOut').innerHTML = `<table><thead><tr><th>${n} trận ${S.cat === 'senior' ? 'Senior' : 'Junior'}</th><th>TB</th><th>80% trận</th><th>Đạt 250</th><th>Kịp giờ</th></tr></thead><tbody>${st(res[0], 'Đã tinh chỉnh')}${st(res[1], 'Mới lắp')}</tbody></table>`;
  b.disabled = false; b.textContent = 'Thử lại 100 trận';
};
function simulate(r, layout, dt = 1 / 30) {
  r.field.setup(layout); r.reset(); r.noise = true; r.proc = r.plan(); let t = 0;
  while (t < DUR && !r.done) { r.step(dt); t += dt; }
  return { pts: R.score(r.field.items, S.cat, r.box(), 0).total, done: r.done, t, log: r.log };
}

// ---------- góc máy
const CAMS = { main: ['Toàn cảnh', [11.5, 13, 23], [0, -.6, 1.5]], top: ['Từ trên', [0, 34, .01], [0, 0, 0]], a: ['Sân đội A', [0, 15.8, 20.2], [0, -.3, 7]], ref: ['Trọng tài', [13.5, 5.4, 9], [0, -.4, 4.4]], close: ['Cận cảnh', [6.2, 3.1, 14.6], [1.2, 0, 9.4]], follow: ['Theo robot', null], bot: ['Cơ cấu robot', null] };
$('#cams').innerHTML = Object.entries(CAMS).map(([k, c]) => `<button data-c="${k}">${c[0]}</button>`).join('') + '<hr><button data-t="labels">Tên khu vực</button><button data-t="dims">Kích thước</button><button data-t="xray">Nhìn xuyên</button><button data-t="q"></button>';
let fly = null, botAt = null; const minD = controls.minDistance;
const v3 = a => new THREE.Vector3(...a);
function setCam(k, instant) {
  S.cam = k; $$('#cams [data-c]').forEach(b => b.classList.toggle('on', b.dataset.c === k));
  controls.enabled = k !== 'follow'; controls.minDistance = k === 'bot' ? 2.5 : minD; if (k === 'follow') { fly = null; return; }
  if (k === 'bot') { // bay tới gần robot đội A, sau đó camera đi theo robot và vẫn xoay được
    const s = Math.sin(ra.th), c = Math.cos(ra.th), at = (r, f, h) => new THREE.Vector3((ra.x + r * c + f * s - 571.5) / 100, h, (ra.y + r * s - f * c) / 100), z = camera.aspect < 1 ? 1.75 : 1;
    fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: at(-300 * z, 330 * z, 4.1 * z), t1: at(0, 0, .75), t: 0 }; botAt = [ra.x, ra.y]; return;
  }
  const [, p, t] = k === 'main' && camera.aspect < .8 ? [0, [0, 24, 27], [0, 0, 1]] : CAMS[k], to = v3(t), pos = v3(p);
  const need = k === 'top' ? .62 : 1.45, f = Math.max(world.shift && k === 'main' ? 1.16 : 1, need / camera.aspect); pos.sub(to).multiplyScalar(Math.min(f, 1.9)).add(to);
  if (instant || matchMedia('(prefers-reduced-motion:reduce)').matches) { camera.position.copy(pos); controls.target.copy(to); controls.update(); fly = null; }
  else fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: to, t: 0 };
}
const tog = () => { $('[data-t=labels]').classList.toggle('on', S.labels); $('[data-t=dims]').classList.toggle('on', S.dims); $('[data-t=q]').textContent = 'Đồ hoạ: ' + ['nhẹ', 'vừa', 'cao'][world.level]; dimGroup.visible = S.dims; $('[data-t=xray]').classList.toggle('on', !!S.xray); robots.forEach(r => r.xray(S.xray)); };
$('#cams').onclick = e => {
  const { c, t } = e.target.dataset; if (c) { setCam(c); $('#cams').classList.remove('open'); $('#camBtn').setAttribute('aria-expanded', false); }
  if (t === 'q') { userQ = true; world.setLevel((world.level + 1) % 3); } else if (t) S[t] = !S[t];
  if (t === 'xray' && S.xray) { setCam('bot'); const k = camera.aspect < 1 ? 1.5 : 1; fly.p1.copy(fly.t1).add(tmp.set(-Math.sin(ra.th) * .9 * k, 5 * k, Math.cos(ra.th) * .9 * k)); }
  if (t) tog();
};
controls.addEventListener('start', () => { fly = null; if (S.cam !== 'follow' && S.cam !== 'bot') { S.cam = ''; $$('#cams [data-c]').forEach(b => b.classList.remove('on')); } });

// ---------- nhãn khu vực và kích thước (toạ độ sân A)
const INFO = [
  ['Bệnh viện (H)', 571.5, 95, 'Vùng 503 × 180 mm, giữa cạnh trên sân.\nNhận 6 bộ y tế (+3 mỗi bộ) và 4 ca đỏ nguy kịch (+5 mỗi ca, đủ 4 ca thêm +6).'],
  ['PCC', 150, 95, 'Trung tâm y tế cơ sở, 300 × 180 mm.\nMỗi PCC nhận 2 bộ y tế. Ca vàng đưa vào PCC nào cũng được, chia đều 2 – 2 thêm +8. Phân phối bộ y tế đúng 6 – 2 – 2 thêm +20.'],
  ['PCC', 993, 95, 'Trung tâm y tế cơ sở, 300 × 180 mm.\nMỗi PCC nhận 2 bộ y tế. Ca vàng đưa vào PCC nào cũng được, chia đều 2 – 2 thêm +8.'],
  ['Khu bệnh nhân', 250, 550, '12 trụ gỗ Ø20 × 20 mm đặt trên nhãn tròn, mỗi bên 6 trụ.\nĐỏ → bệnh viện, vàng → PCC, xanh → khu hồi phục.\nJunior: màu cố định. Senior: màu xáo ngẫu nhiên, hai sân giống nhau.'],
  ['Khu cách ly', 140, 905, '280 × 280 mm, dùng 2 vách bàn làm 2 cạnh.\nLấy 3 mẫu ra ngoài, rồi dựng 2 thanh chắn đứng trên cạnh dài để khép kín: +25 mỗi thanh, khép kín thêm +20.'],
  ['Phòng xét nghiệm', 471.5, 1020, 'Tấm gỗ 345 × 150 × 3 mm có 3 ô Ø60 mm.\nMẫu Ø56 phải nằm trọn trong ô: +15 mỗi mẫu, đủ 3 mẫu thêm +5.'],
  ['Xuất phát + Hồi phục (RZ)', 903, 905, '480 × 280 mm.\nRobot, 10 bộ y tế và 2 thanh chắn phải nằm trọn trong vùng này trước trận. Đây cũng là nơi nhận 4 ca xanh (+5 mỗi ca, đủ 4 ca thêm +6).'],
];
const labels = INFO.map(([n, x, y, txt]) => {
  const b = document.createElement('button'); b.textContent = n; $('#labels').append(b);
  b.onclick = () => { $('#card h3').textContent = n; $('#card p').textContent = txt; $('#card').hidden = false; };
  return { el: b, p: new THREE.Vector3((x - 571.5) / 100, .32, y / 100) };
});
const botLabel = document.createElement('button'); botLabel.textContent = 'Robot VEX IQ'; $('#labels').append(botLabel);
botLabel.onclick = () => setCam('bot');
const bot = { el: botLabel, p: new THREE.Vector3(), robot: true }; labels.push(bot);
const parts = PARTS.map(([n, r, f, h, txt]) => {
  const b = document.createElement('button'); b.textContent = n; b.className = 'part'; $('#labels').append(b);
  b.onclick = () => { $('#card h3').textContent = n; $('#card p').textContent = txt; $('#card').hidden = false; };
  const l = { el: b, p: new THREE.Vector3(), part: [r, f, h] }; labels.push(l); return l;
});
const dimGroup = new THREE.Group(); scene.add(dimGroup);
{
  const mat = new THREE.MeshBasicMaterial({ color: 0xc4211f, depthTest: false, transparent: true }), box = (w, d, x, z, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .01, d), mat); m.position.set(x, y, z); m.renderOrder = 5; dimGroup.add(m); };
  const dim = (x0, y0, x1, y1, h = .02) => {
    const hor = y0 === y1, a = (x0 - 571.5) / 100, b = (x1 - 571.5) / 100, c = y0 / 100, d = y1 / 100;
    if (hor) { box(b - a, .035, (a + b) / 2, c, h); box(.035, .3, a, c, h); box(.035, .3, b, c, h); } else { box(.035, d - c, a, (c + d) / 2, h); box(.3, .035, a, c, h); box(.3, .035, a, d, h); }
    const s = document.createElement('span'); s.className = 'dim'; s.textContent = Math.round((hor ? x1 - x0 : y1 - y0) * 10) / 10; $('#labels').append(s);
    labels.push({ el: s, dim: true, p: new THREE.Vector3((a + b) / 2, h, (c + d) / 2) });
  };
  dim(0, 1225, 1143, 1225, .3); dim(-45, 0, -45, 1181, .68); dim(1190, -1181, 1190, 1181, .68);
  dim(0, 150, 300, 150); dim(320, 150, 823, 150); dim(843, 150, 1143, 150); dim(1120, 0, 1120, 180);
  dim(321.5, 385, 821.5, 385); dim(700, 350, 700, 750); dim(0, 450, 150, 450); dim(150, 650, 250, 650); dim(50, 450, 50, 650);
  dim(0, 1165, 280, 1165); dim(20, 901, 20, 1181); dim(299, 1050, 644, 1050); dim(663, 1170, 1143, 1170); dim(1125, 901, 1125, 1181);
}
const tmp = new THREE.Vector3();
function placeLabels() {
  bot.p.set((ra.x - 571.5) / 100, 2.5, ra.y / 100);
  const s = Math.sin(ra.th), c = Math.cos(ra.th), bw = S.cam === 'bot' && !fly && S.mode !== 'hand';
  for (const { p, part: [r, f, h] } of bw ? parts : []) p.set((ra.x + r * c + f * s - 571.5) / 100, h / 100, (ra.y + r * s - f * c) / 100);
  for (const l of labels) {
    const show = l.part ? bw && S.labels && !S.xray : bw ? false : l.dim ? S.dims : S.labels && S.cam !== 'follow' && !(l.robot && S.mode === 'hand'); tmp.copy(l.p).project(camera);
    const vis = show && tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1; l.el.style.display = vis ? '' : 'none';
    if (vis) l.el.style.transform = `translate(${((tmp.x + 1) * innerWidth / 2).toFixed(1)}px,${((1 - tmp.y) * innerHeight / 2).toFixed(1)}px) translate(-50%,-50%)`;
  }
}

// ---------- kéo thả quân
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.1);
let drag = null, lastTap = { t: 0 };
const NAMES = { sample: ['Mẫu bệnh phẩm', 'Đĩa gỗ Ø56 × 5 mm. Cần 3 mẫu vào 3 ô của phòng xét nghiệm, +15 mỗi mẫu.'], kit: ['Bộ y tế', 'Khối gỗ 25 × 25 × 20 mm, có 10 khối. Bệnh viện 6, mỗi PCC 2.'], red: ['Ca nguy kịch (đỏ)', 'Trụ gỗ Ø20 × 20 mm. Đưa vào bệnh viện (H).'], yellow: ['Ca theo dõi (vàng)', 'Trụ gỗ Ø20 × 20 mm. Đưa vào một trong hai PCC, tốt nhất chia 2 – 2.'], green: ['Ca nhẹ (xanh)', 'Trụ gỗ Ø20 × 20 mm. Đưa về khu hồi phục (RZ) trong khu xuất phát.'], beam: ['Thanh chắn', 'Hai thanh gỗ 280 × 60 × 20 và 250 × 60 × 20 mm. Dựng đứng trên cạnh dài để khép kín khu cách ly.'] };
const aimRay = e => { ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ptr, camera); };
const hit = () => ray.intersectObjects(fields.flatMap(f => f.items.map(i => i.mesh)))[0]?.object.userData.item;
const local = f => { const p = ray.ray.intersectPlane(plane, tmp); if (!p) return null; const s = f.team === 'A' ? 1 : -1; return [s * p.x * 100 + 571.5, s * p.z * 100]; };
const snap = () => JSON.stringify(fields.map(f => f.items.map(i => [i.x, i.y, i.h, i.rot, i.flat])));
const pushUndo = () => { S.undo.push(snap()); if (S.undo.length > 60) S.undo.shift(); };
function undo() { const s = S.undo.pop(); if (!s) return; JSON.parse(s).forEach((l, i) => l.forEach((v, j) => { const it = fields[i].items[j];[it.x, it.y, it.h, it.rot, it.flat] = v; })); fields.forEach(f => f.sync()); ui(); }
$('#undo').onclick = undo;
$('#ideal').onclick = () => { pushUndo(); fields.forEach(f => f.ideal()); ui(); };
function rotate(it) { it.flat = false; it.rot = it.rot ? 0 : Math.PI / 2; it.field.clamp(it); it.field.sync(); paint(); }

const cv = $('#view'); let down = null;
cv.addEventListener('pointerdown', e => {
  down = [e.clientX, e.clientY]; if (S.mode !== 'hand' || !e.isPrimary) return;
  aimRay(e); const it = hit(); if (!it) return;
  e.stopImmediatePropagation(); fly = null; controls.enabled = false; cv.setPointerCapture(e.pointerId);
  const p = local(it.field) || [it.x, it.y], now = performance.now();
  pushUndo();
  if (it.type === 'beam' && lastTap.it === it && now - lastTap.t < 380) { rotate(it); lastTap = { t: 0 }; ui(); }
  else lastTap = { it, t: now };
  drag = { it, dx: it.x - p[0], dy: it.y - p[1], from: [it.x, it.y, it.h] };
}, true);
cv.addEventListener('pointermove', e => {
  if (!drag) { if (S.mode === 'hand' && e.pointerType === 'mouse' && !e.buttons) { aimRay(e); cv.style.cursor = hit() ? 'grab' : ''; } return; }
  aimRay(e); const p = local(drag.it.field), it = drag.it; if (!p) return;
  if (!drag.moved && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 4) return;
  drag.moved = true; cv.style.cursor = 'grabbing'; if (it.type === 'beam') it.flat = false;
  it.x = p[0] + drag.dx; it.y = p[1] + drag.dy; it.field.clamp(it); it.h = 14; it.field.sync();
});
function drop() {
  if (!drag) return; const { it, from, moved } = drag; drag = null; controls.enabled = S.cam !== 'follow'; cv.style.cursor = '';
  if (!moved) { if (it.type !== 'beam' || lastTap.it) S.undo.pop(); it.h = from[2]; it.field.sync(); ui(); return; }
  const f = it.field;
  if (it.type === 'sample') { const s = R.SLOTS.find(s => Math.hypot(s[0] - it.x, s[1] - it.y) < 16 && f.free(it, ...s)); if (s) [it.x, it.y] = s; }
  if (it.type === 'beam') { // hút nhẹ vào vị trí chuẩn quanh khu cách ly
    const v = it.rot !== 0, near = (a, b) => Math.abs(a - b) < 16;
    if (!v && near(it.x, it.len / 2) && near(it.y, 921)) { it.x = it.len / 2; it.y = 921; }
    if (v && near(it.x, 270) && near(it.y, R.L - it.len / 2)) { it.x = 270; it.y = R.L - it.len / 2; }
    const hits = f.items.some(q => q !== it && R.sat(q.type === 'beam' ? R.beamBox(q, -.6) : R.obb(q.x, q.y, 0, q.r, q.r), R.beamBox(it, -.6)));
    if (hits) { undo(); toast('Chỗ này đã có quân khác'); return; }
  } else if (!f.free(it, it.x, it.y)) {
    let ok = false; const [x, y] = [it.x, it.y];
    for (let i = 1; i < 200 && !ok; i++) { const a = i * 2.4, q = 3 * Math.sqrt(i); it.x = x + q * Math.cos(a); it.y = y + q * Math.sin(a); f.clamp(it); ok = f.free(it, it.x, it.y); }
    if (!ok) { [it.x, it.y] = from; toast('Chỗ này đã có quân khác'); }
  }
  f.settle(it); f.sync(); ui();
}
cv.addEventListener('pointerup', e => {
  const still = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5; drop();
  if (still && S.mode !== 'drive') { aimRay(e); const it = hit(); if (it && !it.holder) { const [h, p] = NAMES[it.color || it.type]; $('#card h3').textContent = h; $('#card p').textContent = p; $('#card').hidden = false; } else $('#card').hidden = true; }
});
cv.addEventListener('pointercancel', drop);

// ---------- phím và cần lái
const keys = new Set(), stick = { f: 0, t: 0 };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey) { if (e.code === 'KeyZ' && S.mode === 'hand') { e.preventDefault(); undo(); } return; }
  if (e.code === 'KeyR' && S.mode === 'hand' && drag?.it.type === 'beam') { rotate(drag.it); drag.moved = true; }
  if (S.mode !== 'drive') return;
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (!e.repeat) { if (e.code === 'Space') act('pick'); const d = DROPS[+e.key - 1]; if (d) act(d[0]); }
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const st = $('#stick'), knob = st.firstElementChild;
const moveStick = e => { const r = st.getBoundingClientRect(), m = r.width / 2; let x = (e.clientX - r.left - m) / m, y = (e.clientY - r.top - m) / m; const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l; knob.style.transform = `translate(${x * m * .6}px,${y * m * .6}px)`; stick.f = Math.abs(y) < .12 ? 0 : -y; stick.t = Math.abs(x) < .15 ? 0 : x * .85; };
st.onpointerdown = e => { st.setPointerCapture(e.pointerId); moveStick(e); st.onpointermove = moveStick; };
st.onpointerup = st.onpointercancel = () => { st.onpointermove = null; stick.f = stick.t = 0; knob.style.transform = ''; };
const K = (...c) => c.some(k => keys.has(k)) ? 1 : 0;
const input = () => ({ f: K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown') || stick.f, t: K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft') || stick.t });

// ---------- vòng lặp
function tick(dt) {
  if (!S.run) return;
  S.t = Math.max(0, S.t - dt);
  ra.step(dt, S.mode === 'drive' ? input() : null); rb.step(dt);
  fields.forEach(f => f.sync());
  if (S.t <= 0) finish('Hết 2 phút!');
  else if (S.mode === 'auto' && ra.done && rb.done && !ra.proc && !rb.proc) finish('Hai robot chạy xong.');
}
let userQ = qs.has('q'), last = performance.now(), slow = 0, pt = 0; const look = new THREE.Vector3(), eye = new THREE.Vector3();
function frame(now) {
  const real = Math.min(.1, (now - last) / 1000); last = now;
  let left = real * S.speed; while (left > 1e-5) { const h = Math.min(left, 1 / 60); tick(h); left -= h; }
  ra.aim.visible = S.mode === 'drive' && S.run && !ra.proc;
  if (S.cam === 'follow') {
    const s = Math.sin(ra.th), c = Math.cos(ra.th), x = (ra.x - 571.5) / 100, z = ra.y / 100, k = 1 - Math.exp(-real * 4);
    const far = camera.aspect < 1 ? 1.5 : 1;
    eye.set(x - s * 5.6 * far, 4.6 * far, z + c * 5.6 * far); look.set(x + s * 1.7, .3, z - c * 1.7);
    camera.position.lerp(eye, k); controls.target.lerp(look, k * 1.3 > 1 ? 1 : k * 1.3); camera.lookAt(controls.target);
  } else {
    if (fly) { fly.t = Math.min(1, fly.t + real / 1.1); const e = 1 - (1 - fly.t) ** 3; camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); if (fly.t >= 1) fly = null; }
    if (S.cam === 'bot') { const dx = (ra.x - botAt[0]) / 100, dz = (ra.y - botAt[1]) / 100; botAt = [ra.x, ra.y]; for (const q of fly ? [fly.p1, fly.t1] : [camera.position, controls.target]) { q.x += dx; q.z += dz; } }
    controls.update();
  }
  if (now - pt > 120) { pt = now; paint(); }
  placeLabels(); world.render();
  if (!userQ && document.visibilityState === 'visible') { slow = real > .042 ? slow + 1 : Math.max(0, slow - 1); if (slow > 45 && world.level > 0) { world.setLevel(world.level - 1); tog(); slow = 0; } }
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { world.shift = !$('#sheet').hidden && innerWidth > 1000 ? 125 : 0; world.shiftY = S.mode === 'drive' && innerWidth < 821 ? .16 : 0; world.resize(); if (S.cam && S.cam !== 'follow' && S.cam !== 'bot') setCam(S.cam, true); });

// giữ hạng đấu và chế độ khi trang được cập nhật
const boot = d => { if (d?.mode) S.mode = d.mode; if (d?.cat) S.cat = d.cat; reset(true); setCam('main', true); tog(); requestAnimationFrame(t => { last = t; frame(t); $('#loading').style.opacity = 0; setTimeout(() => $('#loading').remove(), 700); }); };
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ mode: S.mode, cat: S.cat }));
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
if (qs.has('debug')) window.sim = { SPEC, simulate, Field, Robot, R, S, A, B, ra, rb, tick, setCam, play, reset, scores, world, setMode, act, keys, tog, frame };
