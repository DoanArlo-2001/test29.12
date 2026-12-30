import * as THREE from 'three';
import { createStage } from './stage.js';
import * as D from './devices.js';
import { motor, wheel } from '../vexparts.js';

const $ = s => document.querySelector(s), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), PI = Math.PI, DEG = PI / 180;
await document.fonts?.load('700 20px "Be Vietnam Pro"').catch(() => {});
const S = createStage($('#view')), { scene, camera, controls } = S, gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * PI * Math.random()), noiseOff = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- dữ liệu thiết bị (theo bài viết của VEX)
const DEV = {
  bumper: { name: 'Công tắc va chạm', en: 'Bumper Switch', port: 9, what: 'Cho Brain biết nút đang được nhấn hay không: 1 khi nhấn, 0 khi nhả. Nhấn nút làm kín mạch điện bên trong.', use: ['Dừng robot khi chạm tường hoặc vật cản', 'Nhấn để bật, tắt một hành động', 'Báo tay máy của robot đã hạ tới nơi'],
    code: 'drivetrain.drive(FORWARD)\nwhile not bumper_9.pressing():\n    wait(20, MSEC)\ndrivetrain.stop()' },
  touch: { name: 'LED cảm ứng', en: 'Touch LED', port: 10, what: 'Vừa là đèn nhiều màu, vừa là nút chạm. Cảm ứng điện dung nhận ngón tay mà không cần chạm trực tiếp vào mạch.', use: ['Chạm để bắt đầu hoặc tạm dừng chương trình', 'Đổi màu để báo robot đang ở bước nào', 'Báo mã lỗi bằng màu'],
    code: 'touchled_10.set_fade(FadeType.SLOW)\ntouchled_10.set_brightness(80)\nwhile not touchled_10.pressing():\n    wait(20, MSEC)\ntouchled_10.set_color(Color.GREEN)' },
  optical: { name: 'Cảm biến quang học', en: 'Optical Sensor', port: 3, what: 'Đo màu, độ sáng và vật ở gần hay xa. Đọc màu tốt nhất khi vật cách dưới 100 mm. Có đèn trắng riêng để đọc trong chỗ tối.', use: ['Phân loại vật theo màu', 'Dò vạch trên sân', 'Biết đã có vật trong tay gắp'],
    code: 'optical_3.set_light(LedStateType.ON)\nif optical_3.is_near_object():\n    if optical_3.color() == Color.RED:\n        brain.screen.print("Do")' },
  distance: { name: 'Cảm biến khoảng cách', en: 'Distance Sensor', port: 2, what: 'Phát xung laser Class 1 và đo thời gian phản xạ. Đo từ 20 đến 2000 mm, sai số ±15 mm khi dưới 200 mm, khoảng 5% khi xa hơn. Báo thêm cỡ vật và tốc độ.', use: ['Dừng robot trước tường ở khoảng cách định sẵn', 'Tìm vật gần nhất', 'Đo vật đang tiến lại nhanh hay chậm'],
    code: 'drivetrain.drive(FORWARD)\nwhile distance_2.object_distance(MM) > 200:\n    wait(20, MSEC)\ndrivetrain.stop()' },
  ai: { name: 'Cảm biến thị giác AI', en: 'AI Vision Sensor', port: 8, what: 'Camera có AI ngay trong cảm biến. Nhận màu đã cài (tối đa 7), mã màu, thẻ AprilTag và vật có trong mô hình AI như khối, vòng, bóng.', use: ['Tìm và bám theo vật có màu đã cài', 'Định vị robot bằng AprilTag', 'Phân biệt khối, vòng và bóng'],
    code: 'objects = ai_vision_8.take_snapshot(\n    ai_vision_8__Blue)\nif objects and objects[0].exists:\n    x = objects[0].centerX\n    # x < 160: vat o ben trai khung hinh' },
  inertial: { name: 'Cảm biến quán tính', en: 'Brain thế hệ 2, có sẵn bên trong', port: 0, what: 'Nằm sẵn trong Brain nên không tốn cổng. Đo hướng (0 đến 359,99°), góc quay cộng dồn, độ nghiêng trước sau, nghiêng trái phải và gia tốc.', use: ['Quay robot đúng góc', 'Giữ robot chạy thẳng', 'Nhận biết robot đang nghiêng trên dốc'],
    code: 'drivetrain.set_heading(0, DEGREES)\ndrivetrain.turn_to_heading(90, DEGREES)\ndrivetrain.turn_to_rotation(450, DEGREES)' },
};
const KEYS = Object.keys(DEV), SHORT = { bumper: 'Va chạm', touch: 'LED cảm ứng', optical: 'Quang học', distance: 'Khoảng cách', ai: 'Thị giác AI', inertial: 'Quán tính' };

// ---------- trạng thái
const st = { mode: 'all', press: false, auto: 0, prog: 'stop', spin: 0, spinOn: true, touch: false, color: 0, fade: 'slow', bright: 80, onTouch: 'next', touches: 0, obj: 0, oDist: 45, led: 0, amb: 100, size: 1, dist: 420, move: 0, inch: false, aim: 'color', heading: 0, rot: 0, pitch: 0, roll: 0, zero: 0, zeroR: 0, goal: null, overview: false };
const LED = [['Đỏ', '#ff2a1c'], ['Cam', '#ff7a12'], ['Vàng', '#ffd21a'], ['Xanh lá', '#25d94a'], ['Xanh dương', '#1f6bff'], ['Tím', '#9a3dff'], ['Trắng', '#ffffff'], ['Tắt', '#000000']];
const OBJ = [['Đỏ', '#c81f1c', 'RED'], ['Cam', '#e8701a', 'ORANGE'], ['Vàng', '#edbf18', 'YELLOW'], ['Xanh lá', '#219a45', 'GREEN'], ['Xanh dương', '#1c62bd', 'BLUE'], ['Tím', '#6d37a6', 'VIOLET'], ['Trắng', '#eeeeea', 'WHITE'], ['Đen', '#1a1b1d', 'BLACK']];
const SIZES = [['Nhỏ', 'SMALL', 8], ['Vừa', 'MEDIUM', 38], ['Lớn', 'LARGE', 110]];
const read = { hue: 0, sat: 0, brt: 0, near: false, name: '–', d: 0, found: false, vel: 0, dets: [] };

// ---------- màn hình Brain
const sc = document.createElement('canvas'); sc.width = 640; sc.height = 520; const G = sc.getContext('2d'); G.scale(4, 4);
const F = (n, b = 600) => { G.font = `${b} ${n}px "Be Vietnam Pro",Arial`; }, T = (s, x, y, a = 'left', c = '#1b1d1f') => { G.fillStyle = c; G.textAlign = a; G.fillText(s, x, y); }, n2 = v => (Math.abs(v) < .005 ? 0 : v).toFixed(2);
function tile(k) {
  switch (k) { case 'bumper': return ['Nút', st.press ? '1' : '0', st.press ? 'Nhấn' : 'Nhả']; case 'touch': return ['Chạm', st.touch ? '1' : '0', LED[st.color][0]]; case 'optical': return ['Hue', read.hue + '', read.name]; case 'distance': return ['Distance', read.found ? st.inch ? (read.d / 25.4).toFixed(1) : read.d.toFixed(0) : '––', st.inch ? 'Inches' : 'mm']; case 'ai': return ['AI Vision', read.dets.length + '', 'vật thấy']; default: return ['Heading', wrap(st.heading - st.zero).toFixed(0), 'Degrees']; }
}
const wrap = a => ((a % 360) + 360) % 360, half = a => { a = wrap(a); return a > 180 ? a - 360 : a; };
function drawScreen() {
  G.fillStyle = '#e9ebeb'; G.fillRect(0, 0, 160, 130); G.fillStyle = '#aeb3b3'; G.fillRect(0, 0, 160, 21); G.fillStyle = '#1b1d1f'; G.fillRect(0, 21, 160, 1); for (let i = 0; i < 5; i++) G.fillRect(88 + i * 3, 15 - i * 2, 2, 2 + i * 2);
  G.fillStyle = '#25d13c'; G.fillRect(122, 6, 6, 11); G.fillStyle = '#1b1d1f'; G.fillRect(123.6, 4, 2.8, 2); F(9.5); T('80%', 156, 15, 'right'); G.strokeStyle = '#1b1d1f'; G.lineWidth = 1; G.strokeRect(105.5, 6.5, 12, 9);
  const k = st.mode === 'all' ? pick : st.mode, d = DEV[k]; G.fillStyle = '#17191b'; G.fillRect(0, 108, 160, 22);
  if (st.mode === 'all' || st.overview) {
    F(11); T('Devices', 6, 34); const i = KEYS.indexOf(k); [-1, 0, 1].forEach((o, j) => { const [a, b, c] = tile(KEYS[(i + o + 6) % 6]), x = 1 + j * 53; G.fillStyle = o ? '#f8f9f9' : '#17191b'; G.fillRect(x, 40, 52, 66); const ink = o ? '#1b1d1f' : '#fff'; F(8.6); T(a, x + 26, 52, 'center', ink); F(15, 700); T(b, x + 26, 77, 'center', '#1a8fe3'); F(8); T(c, x + 26, 98, 'center', ink); });
    F(10.5); T((d.port ? d.port + ':' : '') + { bumper: 'Bumper', touch: 'Touch LED', optical: 'Optical', distance: 'Distance', ai: 'AI Vision', inertial: 'Inertial' }[k], 80, 123, 'center', '#fff'); T('◀', 6, 123, 'left', '#fff'); T('▶', 154, 123, 'right', '#fff'); return;
  }
  const row = (a, b, i, x = 8, x2 = 60) => { T(a, x, 38 + i * 13.4); T(b, x2, 38 + i * 13.4); }; F(10);
  if (k === 'bumper') { row('Pressed', ': ' + (st.press ? 'True' : 'False'), 0); row('Value', ': ' + +st.press, 1); G.fillStyle = st.press ? '#25d13c' : '#b9bebf'; G.beginPath(); G.arc(128, 72, 19, 0, 7); G.fill(); F(22, 700); T(+st.press, 128, 80, 'center', st.press ? '#0c3313' : '#44494c'); }
  else if (k === 'touch') { row('Touch', ': ' + (st.touch ? 'Yes' : 'No'), 0); row('BRT', ': ' + st.bright + '%', 1); row('Fade', ': ' + st.fade, 2); G.fillStyle = st.color === 7 ? '#6b7072' : LED[st.color][1]; G.strokeStyle = '#1b1d1f'; G.lineWidth = 2; G.beginPath(); G.roundRect(108, 50, 40, 40, 8); G.fill(); G.stroke(); }
  else if (k === 'optical') { row('LED', ': ' + st.led + '%', 0); row('BRT', ': ' + read.brt + '%', 1); row('PROX', ': ' + (read.near ? 'Near' : 'Far'), 2); T('Hue', 122, 38, 'center'); G.lineWidth = 9; G.strokeStyle = read.name === '–' ? '#8b9092' : `hsl(${read.hue},${Math.round(read.sat)}%,42%)`; G.fillStyle = '#33383b'; G.beginPath(); G.arc(122, 72, 20, 0, 7); G.fill(); G.stroke(); F(13, 700); T(read.hue, 122, 77, 'center', '#3aa6f2'); }
  else if (k === 'distance') { F(30, 700); T(read.found ? st.inch ? (read.d / 25.4).toFixed(1) : read.d.toFixed(0) : '––', 80, 62, 'center', '#1a7fcc'); F(9.5); T(st.inch ? 'Inches' : 'mm', 80, 75, 'center'); T('Size: ' + (read.found ? SIZES[st.size][1] : 'NONE'), 7, 97); T((read.vel || 0).toFixed(2) + ' m/s', 153, 97, 'right'); }
  else if (k === 'ai') { G.fillStyle = '#17191b'; G.fillRect(8, 26, 104, 78); if (cam.ready) G.drawImage(cam.c, 8, 26, 104, 78); F(9); T('Vật', 136, 44, 'center'); F(24, 700); T(read.dets.length, 136, 72, 'center', '#1a7fcc'); }
  else { F(8.8); const h = half(st.heading - st.zero), R = [['Heading', wrap(st.heading - st.zero)], ['Rotation', st.rot - st.zeroR], ['Roll', st.roll], ['Pitch', st.pitch], ['Yaw', h]], sp = Math.sin(st.pitch * DEG), sr = Math.sin(st.roll * DEG), A = [['ax', sp], ['ay', sr * Math.cos(st.pitch * DEG)], ['az', -Math.cos(st.pitch * DEG) * Math.cos(st.roll * DEG)], ['gx', gy.x], ['gy', gy.y], ['gz', gy.z]]; R.forEach(([a, v], i) => { T(a, 5, 34 + i * 12.4); T(n2(v), 88, 34 + i * 12.4, 'right'); }); A.forEach(([a, v], i) => { T(a + ':', 98, 34 + i * 12.4); T(n2(v), 155, 34 + i * 12.4, 'right'); }); T('✓ Calibrate', 5, 97, 'left', '#1a7fcc'); }
  F(10.5); T((d.port ? d.port + ':' : '') + { bumper: 'Bumper', touch: 'Touch LED', optical: 'Optical', distance: 'Distance', ai: 'AI Vision', inertial: 'Inertial' }[k], 80, 123, 'center', '#fff');
}

// ---------- dựng cảnh
const PAD = 3, brain = D.brain(sc), bPos = V(0, PAD, 0), bRig = new THREE.Group(); bRig.rotation.order = 'YXZ'; bRig.add(brain); scene.add(bRig);
const make = { bumper: D.bumper, touch: D.touchLED, optical: D.optical, distance: D.distance, ai: D.aiVision }, dev = {}; for (const k in make) { dev[k] = make[k](); scene.add(dev[k]); }
const stand = new THREE.Group(); scene.add(stand); { // giá đỡ cảm biến
  D.mesh(stand, D.loft(52, 38, 5, [[0, .6], [.6, 0], [5.8, 0], [6.4, .6]], null, 3), D.M.dark, -6, 0, 0);
  D.mesh(stand, D.rbox(6.4, 58, 25, 1.4), D.M.light, -3.4, 33, 0); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const h = D.mesh(stand, new THREE.CylinderGeometry(2.1, 2.1, 6.8, 20), D.M.hole, -3.4, 14 + i * 12.7, s * 6.35); h.rotation.z = PI / 2; }
}
let wire = null; const props = {}, group = k => { const g = new THREE.Group(); g.visible = false; scene.add(g); return props[k] = g; };
// công tắc: động cơ quay bánh xe
const mg = group('bumper'), mm = motor(mg, 0, 28, 0, 0, 0, PI / 2); mg.position.set(118, PAD, 42); const wh = wheel(mg, -34, 34, -14, false); mm.position.y = 34; D.mesh(mg, D.rbox(40, 9, 60, 1.5), D.M.dark, 6, 4.5, 0); mg.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
// quang học
const og = group('optical'), oCube = D.cube(50, OBJ[0][1]); oCube.position.y = 0; og.add(oCube); og.position.set(0, PAD, 0);
const cone = new THREE.Mesh(new THREE.ConeGeometry(34, 110, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying float h;void main(){gl_FragColor=vec4(1.,1.,1.,k*h*h*.42);}' })); cone.userData.fx = 1;
const spot = new THREE.SpotLight(0xffffff, 0, 400, .42, .7, 1); og.add(spot, spot.target);
og.add(cone);
// khoảng cách
const dg = group('distance'), rod = new THREE.Group(), med = D.cube(76, '#e2a51c'), big = new THREE.Group(); D.mesh(rod, new THREE.CylinderGeometry(8, 8, 84, 32), new THREE.MeshPhysicalMaterial({ color: 0x219a45, roughness: .4 }), 0, 45, 0); D.mesh(rod, new THREE.CylinderGeometry(20, 21, 4, 40), D.M.dark, 0, 2, 0);
D.mesh(big, D.rbox(24, 220, 220, 2), new THREE.MeshPhysicalMaterial({ color: 0xc8472e, roughness: .6 }), 12, 110, 0); D.mesh(big, D.rbox(70, 10, 120, 2), D.M.dark, 26, 5, 0); const targets = [rod, med, big], frontX = [8, 38, 0]; dg.add(...targets);
const ruler = new THREE.Mesh(new THREE.PlaneGeometry(2100, 26), new THREE.MeshStandardMaterial({ roughness: .5 })); { const c = document.createElement('canvas'); c.width = 8192; c.height = 101; const g = c.getContext('2d'), k = 8192 / 2100; g.fillStyle = '#f1cf3c'; g.fillRect(0, 0, 8192, 101); g.fillStyle = '#1b1b1b'; g.font = '700 36px "Be Vietnam Pro",Arial'; g.textAlign = 'center'; for (let m = 0; m <= 2050; m += 10) { const L = m % 100 ? m % 50 ? 20 : 32 : 44; g.fillRect((m + 25) * k - 1.5, 0, 3, L); if (m % 100 === 0) g.fillText(m, (m + 25) * k, 86); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; ruler.material.map = t; } ruler.rotation.x = -PI / 2; ruler.receiveShadow = true; dg.add(ruler);
const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2a1c, transparent: true, opacity: .5, depthWrite: false })); beam.rotation.z = PI / 2; const dot = new THREE.Mesh(new THREE.CircleGeometry(4, 28), new THREE.MeshBasicMaterial({ color: 0xff5a48 })); dot.rotation.y = -PI / 2; dg.add(beam, dot); beam.userData.fx = dot.userData.fx = 1;
// thị giác AI
const ag = group('ai'), AIO = []; const put = (o, kind, name, x, z, r, ry = 0) => { ag.add(o); o.position.set(x, 0, z); o.rotation.y = ry; AIO.push(Object.assign(o.userData, { o, kind, name, r })); return o; };
put(D.cube(50, '#1c62bd'), 'cube', 'Blue', 330, -5, 28); put(D.cube(50, '#219a45'), 'cube', 'Green', 330, 46, 28); put(D.ball(32, '#c81f1c'), 'ball', 'Red', 330, -116, 34); put(D.ring(38, '#219a45'), 'ring', 'Green', 330, 165, 34); put(D.ball(32, '#1c62bd'), 'ball', 'Blue', 210, -190, 34); put(D.tag(0), 'tag', 0, 480, -105, 40, -.12); put(D.tag(3), 'tag', 3, 480, 125, 40, .05); put(D.tag(9), 'tag', 9, 540, 335, 40, .4);
for (const u of AIO) { const pts = []; u.o.updateMatrixWorld(true); const inv = u.o.matrixWorld.clone().invert(); u.o.traverse(m => { if (!m.isMesh || m.material === D.M.dark || m.material === u.dots) return; const a = m.geometry.attributes.position, q = inv.clone().multiply(m.matrixWorld), s = Math.max(1, Math.floor(a.count / 260)); for (let i = 0; i < a.count; i += s) pts.push(V(0, 0, 0).fromBufferAttribute(a, i).applyMatrix4(q)); }); u.pts = pts; if (u.kind === 'tag') { const s = 73 / 12, h = 3; u.quad = [[-h, h], [h, h], [h, -h], [-h, -h]].map(([a, b]) => V(-1.4, 39 + b * s * .83, a * s * .83)); } }
const eyeCam = new THREE.PerspectiveCamera(50, 4 / 3, 10, 3000), rt = new THREE.WebGLRenderTarget(320, 240, { type: THREE.HalfFloatType, samples: 4 }); const cam = { c: Object.assign(document.createElement('canvas'), { width: 320, height: 240 }), ready: false, buf: new Uint16Array(320 * 240 * 4) }; const cg = cam.c.getContext('2d'), px = cg.createImageData(320, 240), LUT = new Uint8Array(65536); for (let i = 0; i < 31744; i++) { const v = THREE.DataUtils.fromHalfFloat(i) * 1.05, t = v * (2.51 * v * .62 + .03) / (v * (2.43 * v * .62 + .59) + .14) * 1.12; LUT[i] = 255 * clamp(Math.pow(clamp(t, 0, 1), 1 / 2.2), 0, 1); }

const MOUNT = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(1, 0, 0), V(0, -1, 0)));
const eye = k => dev[k].userData.eye.clone().applyQuaternion(dev[k].quaternion).add(dev[k].position);
const VIEW = { // vị trí camera và điểm nhìn
  all: [[-10, 330, 500], [0, 14, 12]], bumper: [[-130, 230, 440], [8, 22, 8]], touch: [[-110, 220, 390], [-10, 18, 8]], optical: [[-70, 215, 430], [14, 26, 10]], distance: [[-330, 330, 640], [185, 30, 0]], ai: [[-330, 380, 600], [190, 20, 40]], inertial: [[-95, 235, 330], [0, 42, 0]] };
let pick = 'optical', fly = null;
const label = {}; for (const k of KEYS) { const b = document.createElement('button'); b.className = 'tag'; b.textContent = SHORT[k]; b.onclick = () => go(k); $('#tags').append(b); label[k] = b; }

function layout() {
  const m = st.mode, all = m === 'all'; for (const k in dev) { dev[k].visible = all || k === m; dev[k].quaternion.identity(); } for (const k in props) props[k].visible = k === m;
  stand.visible = ['optical', 'distance', 'ai'].includes(m); wire?.removeFromParent(); wire = null; bRig.position.copy(bPos); bRig.rotation.set(0, 0, 0);
  if (all) { bRig.position.set(0, PAD, -62); const xs = { bumper: -150, touch: -82, optical: -30, distance: 22, ai: 98 }; for (const k in xs) dev[k].position.set(xs[k], PAD, 68); }
  else if (m !== 'inertial') {
    bRig.position.set(-118, PAD, -48); const d = dev[m];
    if (stand.visible) { const w = m === 'ai'; stand.position.set(-32, PAD, 46); d.quaternion.copy(MOUNT); d.position.set(-32, PAD + 46, 46); if (w) d.position.y += 2; }
    else d.position.set(m === 'touch' ? 30 : 10, PAD, 46);
    const g = new THREE.Group(); scene.add(g); wire = g; d.updateMatrixWorld(); const [pp, pd] = d.userData.port, [bp, bd] = brain.userData.portAt(DEV[m].port);
    D.cable(g, pp.clone().applyMatrix4(d.matrixWorld), pd.clone().applyQuaternion(d.quaternion), bp.clone().add(bRig.position), bd.clone(), PAD + 2.6);
  }
  if (m === 'optical') { const e = eye(m); cone.position.set(e.x + 55, e.y - PAD, e.z); cone.rotation.z = PI / 2; spot.position.set(e.x + 1, e.y - PAD, e.z); spot.target.position.set(e.x + 100, e.y - PAD, e.z); }
  if (m === 'distance') { ruler.position.set(eye(m).x + 1025, .35 + PAD, eye(m).z + 62); }
  if (m === 'ai') { const e = eye(m); eyeCam.position.set(e.x + 2, e.y, e.z); eyeCam.lookAt(e.x + 200, e.y - 12, e.z); }
  S.ambient(m === 'optical' ? st.amb / 100 : 1); S.span(m === 'distance' ? 700 : m === 'ai' ? 180 : 30, m === 'distance' ? 1250 : m === 'ai' ? 620 : 380);
}
function go(k, snap) {
  st.mode = k; if (k !== 'all') pick = k; st.overview = false; st.press = st.touch = false; st.move = 0; st.goal = null; layout(); panel(); view(snap); for (const b of document.querySelectorAll('#nav button')) b.setAttribute('aria-current', b.dataset.k === k); $(`#nav [data-k=${k}]`).scrollIntoView({ block: 'nearest', inline: 'center' }); history.replaceState(null, '', '#' + k);
}
function view(snap) { const [p, t] = VIEW[st.mode].map(a => V(...a)), k = Math.max(1, 1.24 / camera.aspect); p.sub(t).multiplyScalar(k).add(t); if (snap || noiseOff) { camera.position.copy(p); controls.target.copy(t); fly = null; } else fly = { p0: camera.position.clone(), t0: controls.target.clone(), p, t, a: 0 }; }

// ---------- cảm biến
const hsv = c => { const { r, g, b } = c, M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = d ? M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d : 0; return [wrap(h * 60), M ? d / M * 100 : 0, M]; };
let sense = 0, oldD = null; function measure(dt) {
  sense -= dt; if (sense > 0) return; const step = .12; sense = step; const N = noiseOff ? 0 : 1;
  if (st.mode === 'optical') {
    const c = new THREE.Color(OBJ[st.obj][1]).convertLinearToSRGB(), [h, s, v] = hsv(new THREE.Color().setStyle(OBJ[st.obj][1], THREE.LinearSRGBColorSpace)), fall = 1 / (1 + (st.oDist / 55) ** 2), light = st.led / 100 * fall * 1.1 + st.amb / 100 * .42 * (.45 + .55 * fall) * clamp(st.oDist / 22, .12, 1);
    const sig = light * v * fall, sd = N * clamp(.25 / (sig + .012), .4, 60); read.brt = Math.round(clamp(light * v * 100 + N * gauss() * .5, 0, 100)); read.near = st.oDist < 100; read.hue = Math.round(wrap(h + gauss() * sd * (s < 20 ? 6 : 1))) % 360; read.sat = s;
    read.name = sig < .012 ? '–' : v < .2 || s < 14 ? 'Không rõ' : (([a]) => a)([['Đỏ', 0], ['Cam', 25], ['Vàng', 48], ['Xanh lá', 140], ['Xanh dương', 214], ['Tím', 270], ['Đỏ', 360]].reduce((a, b) => Math.abs(b[1] - read.hue) < Math.abs(a[1] - read.hue) ? b : a)); void c;
  } else if (st.mode === 'distance') { read.found = st.dist >= 20 && st.dist <= 2000; const sd = st.dist < 200 ? 4 : st.dist * .014; read.d = clamp(st.dist + N * gauss() * sd, 20, 2000); if (st.dist < 200) read.d = clamp(read.d, st.dist - 15, st.dist + 15); read.vel = oldD === null ? 0 : (oldD - st.dist) / 1000 / step; oldD = st.dist; }
  else if (st.mode === 'ai') look();
  live();
}
function look() {
  const hide = []; scene.traverse(o => { if (o.userData.fx && o.visible) { o.visible = false; hide.push(o); } }); const own = [dev.ai, stand, wire]; own.forEach(o => o.visible = false); const R = S.renderer, tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(rt); R.render(scene, eyeCam); R.readRenderTargetPixels(rt, 0, 0, 320, 240, cam.buf); R.setRenderTarget(null); R.toneMapping = tm; own.forEach(o => o.visible = true); hide.forEach(o => o.visible = true);
  const b = cam.buf, d = px.data; for (let y = 0; y < 240; y++) for (let x = 0; x < 320; x++) { const i = ((239 - y) * 320 + x) * 4, j = (y * 320 + x) * 4; d[j] = LUT[b[i]]; d[j + 1] = LUT[b[i + 1]]; d[j + 2] = LUT[b[i + 2]]; d[j + 3] = 255; } cg.putImageData(px, 0, 0); cam.ready = true;
  eyeCam.updateMatrixWorld(); const proj = p => { p.project(eyeCam); return [(p.x + 1) * 160, (1 - p.y) * 120, p.z]; }, e = eyeCam.position, L = [];
  for (const u of AIO) {
    u.o.updateMatrixWorld(true); let a = 999, c = 999, x1 = -999, y1 = -999, bad = 0; const src = u.kind === 'tag' ? u.quad : u.pts, q = src.map(p => proj(p.clone().applyMatrix4(u.o.matrixWorld))); for (const [x, y, z] of q) { if (z > 1) bad++; a = Math.min(a, x); c = Math.min(c, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const X0 = clamp(a, 0, 319), Y0 = clamp(c, 0, 239), X1 = clamp(x1, 0, 319), Y1 = clamp(y1, 0, 239), w = X1 - X0, h = Y1 - Y0, full = (x1 - a) * (y1 - c); if (bad || w < 5 || h < 5 || w * h < full * .55) continue;
    L.push({ u, x: X0, y: Y0, w, h, q, dist: e.distanceTo(u.o.position) });
  }
  // bỏ vật bị vật gần hơn che quá nửa
  const seen = L.filter(a => { const cov = L.reduce((s, b) => b === a || b.dist >= a.dist ? s : s + Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), 0) / (a.w * a.h); return cov < (a.u.kind === 'tag' ? .06 : .5); });
  const VN = { Red: 'đỏ', Green: 'xanh lá', Blue: 'xanh dương' }, KN = { cube: 'Khối', ball: 'Bóng', ring: 'Vòng' }, out = [];
  if (st.aim === 'tag') for (const s of seen.filter(s => s.u.kind === 'tag')) { const ang = Math.round(wrap(Math.atan2(s.q[1][1] - s.q[0][1], s.q[1][0] - s.q[0][0]) / DEG)) % 360; out.push({ ...s, t: 'Thẻ ' + s.u.name, a: ang, quad: s.q }); }
  else if (st.aim === 'code') { const c = seen.filter(s => s.u.kind === 'cube').sort((a, b) => a.x - b.x); if (c.length > 1) { const [a, b] = c, gap = b.x - a.x - a.w; if (gap < 8 && Math.abs(a.y - b.y) < a.h * .5) { const x = a.x, y = Math.min(a.y, b.y), x1 = b.x + b.w, y1 = Math.max(a.y + a.h, b.y + b.h); out.push({ x, y, w: x1 - x, h: y1 - y, t: `${a.u.name}_${b.u.name}` }); } } }
  else for (const s of seen.filter(s => s.u.kind !== 'tag')) out.push({ ...s, t: st.aim === 'color' ? 'Màu ' + VN[s.u.name] : `${KN[s.u.kind]} ${VN[s.u.name]}`, score: st.aim === 'class' ? Math.round(clamp(99 - Math.max(0, s.dist - 420) * .03, 80, 99)) : 0 });
  read.dets = out;
}

// ---------- giao diện
const seg = (id, a, cur) => `<div class="seg" id="${id}" role="group">${a.map(([v, t]) => `<button data-v="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div>`, rng = (id, t, a, b, v, u) => `<label class="rng" for="${id}"><span>${t}</span><output id="${id}O">${v} ${u}</output><input type="range" id="${id}" min="${a}" max="${b}" value="${v}"></label>`, sw = (id, a, cur) => `<div class="sw" id="${id}">${a.map(([t, c], i) => `<button data-v="${i}" style="--c:${c}" aria-label="${t}" title="${t}" aria-pressed="${i === cur}"></button>`).join('')}</div>`;
const UI = {
  all: () => `<h2>Bàn thử thiết bị</h2><p>Bấm vào một thiết bị trên bàn để thử nó hoạt động. Tất cả đều nối với Brain, và màn hình Brain hiện số đo trực tiếp.</p><ul class="pick">${KEYS.map(k => `<li><button data-go="${k}"><b>${DEV[k].name}</b><span>${DEV[k].en}</span></button></li>`).join('')}</ul>`,
  bumper: () => `<button class="big" id="hold">Giữ để nhấn công tắc</button><p class="hint">Hoặc nhấn thẳng vào nút trên mô hình, hay giữ phím cách.</p><h3>Chương trình của bánh xe</h3>${seg('prog', [['stop', 'Chạy, nhấn thì dừng'], ['toggle', 'Nhấn để bật, tắt']], st.prog)}<button id="again" class="line">Chạy lại bánh xe</button>`,
  touch: () => `<button class="big" id="hold">Giữ để chạm</button><p class="hint">Hoặc chạm vào mặt trên của mô hình.</p><h3>Khi chạm vào</h3>${seg('onTouch', [['next', 'Đổi màu kế tiếp'], ['power', 'Bật, tắt đèn']], st.onTouch)}<h3>Màu đèn</h3>${sw('col', LED, st.color)}<h3>Chuyển màu</h3>${seg('fade', [['slow', 'Chậm'], ['fast', 'Nhanh'], ['off', 'Ngay']], st.fade)}${rng('bright', 'Độ sáng', 0, 100, st.bright, '%')}`,
  optical: () => `<h3>Màu của khối</h3>${sw('ob', OBJ, st.obj)}${rng('oDist', 'Khoảng cách tới khối', 5, 220, st.oDist, 'mm')}${rng('led', 'Đèn trắng của cảm biến', 0, 100, st.led, '%')}${rng('amb', 'Ánh sáng trong phòng', 0, 100, st.amb, '%')}<p class="hint">Kéo khối trên bàn cũng được. Thử tắt đèn phòng rồi bật đèn cảm biến. Khối trắng và đen không có tên màu, vì cảm biến chỉ gọi tên được 7 màu.</p>`,
  distance: () => `<h3>Cỡ vật</h3>${seg('size', SIZES.map((s, i) => [i, s[0]]), st.size)}${rng('dist', 'Khoảng cách thật', 5, 2050, Math.round(st.dist), 'mm')}<h3>Cho vật chuyển động</h3>${seg('move', [[1, 'Tiến lại'], [0, 'Đứng yên'], [-1, 'Lùi xa']], st.move)}<h3>Đơn vị trên Brain</h3>${seg('inch', [[false, 'mm'], [true, 'inch']], st.inch)}`,
  ai: () => `<canvas id="cam" width="640" height="480" aria-label="Hình từ camera của cảm biến"></canvas>${seg('aim', [['color', 'Màu'], ['code', 'Mã màu'], ['tag', 'AprilTag'], ['class', 'Vật thể AI']], st.aim)}<p class="hint" id="aiHint"></p>`,
  inertial: () => `${rng('heading', 'Quay ngang', -720, 720, Math.round(st.rot), '°')}${rng('pitch', 'Nghiêng trước, sau', -90, 90, Math.round(st.pitch), '°')}${rng('roll', 'Nghiêng trái, phải', -180, 180, Math.round(st.roll), '°')}<p class="hint">Kéo Brain để quay ngang và nghiêng trước, sau.</p><h3>Lệnh quay</h3><div class="btns"><button data-h="90">Đến hướng 90°</button><button data-h="270">Đến hướng 270°</button><button data-r="90">Quay thêm 90°</button><button data-r="-90">Quay lại 90°</button></div><div class="btns"><button id="cal">Đặt hướng về 0</button><button id="flat">Đặt phẳng</button></div>`,
};
function panel() {
  const k = st.mode, d = DEV[k], p = $('#panel'); p.scrollTop = 0; p.dataset.k = k;
  p.innerHTML = d ? `<h2>${d.name}</h2><p class="en">${d.en}${d.port ? `, cắm cổng ${d.port}` : ''}</p><dl id="vals"></dl>${UI[k]()}<div class="info"><h3>Hoạt động thế nào</h3><p>${d.what}</p><h3>Dùng để làm gì</h3><ul>${d.use.map(u => `<li>${u}</li>`).join('')}</ul><h3>Ví dụ VEXcode Python</h3><pre><code></code></pre></div>` : UI.all(); if (d) p.querySelector('code').textContent = d.code;
  const S1 = (id, f) => $('#' + id)?.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; for (const o of b.parentNode.children) o.setAttribute('aria-pressed', o === b); f(b.dataset.v); live(); }), R = (id, u, f) => $('#' + id)?.addEventListener('input', e => { f(+e.target.value); $('#' + id + 'O').textContent = `${e.target.value} ${u}`; live(); });
  p.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  const h = $('#hold'); if (h) { h.onpointerdown = e => { h.setPointerCapture(e.pointerId); push(true); }; h.onpointerup = h.onpointercancel = () => push(false); h.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); push(true); } }; h.onkeyup = () => push(false); h.onblur = () => push(false); h.oncontextmenu = e => e.preventDefault(); }
  S1('prog', v => { st.prog = v; st.spinOn = v === 'stop'; }); if ($('#again')) $('#again').onclick = () => { st.spinOn = true; live(); };
  S1('onTouch', v => st.onTouch = v); S1('col', v => st.color = +v); S1('fade', v => st.fade = v); R('bright', '%', v => st.bright = v);
  S1('ob', v => { st.obj = +v; }); R('oDist', 'mm', v => st.oDist = v); R('led', '%', v => st.led = v); R('amb', '%', v => { st.amb = v; S.ambient(v / 100); });
  S1('size', v => st.size = +v); R('dist', 'mm', v => { st.dist = v; setMove(0); }); S1('move', v => st.move = +v); S1('inch', v => st.inch = v === 'true'); S1('aim', v => { st.aim = v; hintAI(); look(); }); if (k === 'ai') hintAI();
  R('heading', '°', v => { st.goal = null; turn(v); }); R('pitch', '°', v => st.pitch = v); R('roll', '°', v => st.roll = v); p.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { st.goal = st.rot + half(+b.dataset.h - (st.heading - st.zero)); }); p.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { st.goal = (st.goal ?? st.rot) + +b.dataset.r; }); if ($('#cal')) { $('#cal').onclick = calib; $('#flat').onclick = () => { st.pitch = st.roll = 0; sync('pitch', 0); sync('roll', 0); }; }
  live();
}
const HINT = { color: 'Khoanh mọi vùng trùng màu đã cài: đỏ, xanh lá, xanh dương. Kéo vật trên bàn để thử.', code: 'Hai khối đứng sát nhau được đọc thành một mã, ví dụ Blue_Green. Kéo tách ra thì mất mã, đổi chỗ thì mã đảo thứ tự.', tag: 'Đọc số thẻ và góc nghiêng. Kéo khối che lên thẻ thì cảm biến không đọc được nữa.', class: 'Mô hình AI gọi tên vật: khối, vòng, bóng, kèm độ tin cậy.' }, hintAI = () => { $('#aiHint').textContent = HINT[st.aim]; };
const sync = (id, v) => { const e = $('#' + id); if (e) { e.value = v; const o = $('#' + id + 'O'); o.textContent = `${Math.round(v)} ${o.textContent.split(' ').pop()}`; } }, setMove = v => { st.move = v; document.querySelectorAll('#move button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === v)); }, turn = r => { st.heading += r - st.rot; st.rot = r; }, calib = () => { st.zero = st.heading; st.zeroR = st.rot; live(); };
const nf = (v, d = 0) => v.toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
function live() {
  drawScreen(); brain.userData.tex.needsUpdate = true; const v = $('#vals'); if (!v) return; const k = st.mode;
  const R = { bumper: () => [['Tín hiệu', +st.press, st.press ? 'đang nhấn' : 'đã nhả'], ['Bánh xe', st.spinOn ? 'Quay' : 'Dừng']], touch: () => [['Chạm', st.touch ? 'Có' : 'Không'], ['Màu', LED[st.color][0]], ['Số lần chạm', st.touches]], optical: () => [['Màu đọc được', read.name === '–' ? 'Quá tối' : read.name], ['Sắc độ', read.hue + '°'], ['Độ sáng', read.brt + '%'], ['Vật ở', read.near ? 'Gần' : 'Xa']], distance: () => [['Đo được', read.found ? st.inch ? nf(read.d / 25.4, 1) + ' in' : nf(read.d) + ' mm' : 'Ngoài tầm'], ['Cỡ vật', read.found ? SIZES[st.size][0] : '–'], ['Tốc độ', nf(read.vel, 2) + ' m/s']], ai: () => [['Vật thấy được', read.dets.length]], inertial: () => [['Hướng', nf(wrap(st.heading - st.zero), 1) + '°'], ['Góc quay', nf(st.rot - st.zeroR, 1) + '°'], ['Nghiêng trước sau', nf(st.pitch) + '°'], ['Nghiêng trái phải', nf(st.roll) + '°']] }[k]();
  v.innerHTML = R.map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}${c ? ` <small>${c}</small>` : ''}</dd></div>`).join(''); if (k === 'ai') overlay();
}
function overlay() {
  const c = $('#cam'); if (!c || !cam.ready) return; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(cam.c, 0, 0, 640, 480); g.lineWidth = 3; g.strokeStyle = '#fff'; g.font = '600 18px ui-monospace,Menlo,Consolas,monospace'; g.textBaseline = 'top';
  for (const d of read.dets) { g.beginPath(); if (d.quad) { d.quad.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * 2, y * 2)); g.closePath(); } else g.rect(d.x * 2, d.y * 2, d.w * 2, d.h * 2); g.stroke(); const r = Math.round, L = [d.t, ...(d.a !== undefined ? [`A:${d.a}°`] : []), ...(read.dets.length < 4 ? [`X:${r(d.x + d.w / 2)} Y:${r(d.y + d.h / 2)}`, `W:${r(d.w)} H:${r(d.h)}`] : []), ...(d.score ? [`${d.score}%`] : [])], w = Math.max(...L.map(s => g.measureText(s).width)) + 12, h = L.length * 20 + 6, x = clamp(d.x * 2, 0, 640 - w), y = Math.max(0, d.y * 2 - h - 3); g.fillStyle = 'rgba(16,18,20,.78)'; g.fillRect(x, y, w, h); g.fillStyle = '#fff'; L.forEach((s, i) => g.fillText(s, x + 6, y + 5 + i * 20)); }
}
function push(on) {
  if (st.mode === 'bumper') { if (on && !st.press) st.spinOn = st.prog === 'stop' ? false : !st.spinOn; st.press = on; }
  if (st.mode === 'touch') { if (on && !st.touch) { st.touches++; if (st.onTouch === 'next') st.color = (st.color + 1) % 7; else st.color = st.color === 7 ? lastCol : (lastCol = st.color, 7); document.querySelectorAll('#col button').forEach((b, i) => b.setAttribute('aria-pressed', i === st.color)); } st.touch = on; }
  $('#hold')?.classList.toggle('on', on); live();
}
let lastCol = 3; $('#nav').innerHTML = [['all', 'Tất cả'], ...KEYS.map(k => [k, SHORT[k]])].map(([k, t]) => `<button data-k="${k}">${t}</button>`).join(''); $('#nav').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.k); };
addEventListener('keydown', e => { if (e.key === ' ' && !e.repeat && !/BUTTON|INPUT|SUMMARY/.test(e.target.tagName)) { e.preventDefault(); push(true); } }); addEventListener('keyup', e => e.key === ' ' && push(false)); addEventListener('blur', () => push(false));
$('#home').onclick = () => view(); const Q = ['Nhẹ', 'Vừa', 'Đẹp']; $('#q').onclick = () => { S.setLevel((S.level + 2) % 3); slow = -1e9; q(); }; const q = () => { $('#q').textContent = 'Đồ hoạ: ' + Q[S.level]; };

// ---------- bấm và kéo trên mô hình
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), cv = $('#view'); let drag = null, down = null; const plane = new THREE.Plane(), hit = V(0, 0, 0);
const cast = e => { mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / S.h * 2); ray.setFromCamera(mouse, camera); }, over = o => o.visible && ray.intersectObject(o, true).length > 0;
function what() {
  for (const [b, o] of Object.entries(brain.userData.btn)) if (over(o)) return { b }; const m = st.mode;
  if (m === 'all') { let best = null; for (const k in dev) { const h = ray.intersectObject(dev[k], true)[0]; if (h && (!best || h.distance < best.d)) best = { d: h.distance, open: k }; } if (!best && over(brain)) best = { open: 'inertial' }; return best; }
  if (m === 'bumper' && over(dev.bumper.userData.cap)) return { hold: 1 }; if (m === 'touch' && ray.intersectObject(dev.touch, true).some(h => h.point.y > PAD + 19)) return { hold: 1 }; if (m === 'optical' && over(oCube)) return { x: 'oDist' }; if (m === 'distance' && over(targets[st.size])) return { x: 'dist' };
  if (m === 'ai') { let best = null; for (const u of AIO) { const h = ray.intersectObject(u.o, true)[0]; if (h && (!best || h.distance < best.d)) best = { d: h.distance, u }; } return best; } if (m === 'inertial' && over(brain)) return { rot: 1 }; return null;
}
cv.addEventListener('pointerdown', e => {
  if (e.button || !e.isPrimary) return; cast(e); const w = what(); down = [e.clientX, e.clientY]; if (!w) return; fly = null; e.stopImmediatePropagation(); cv.setPointerCapture(e.pointerId); drag = w;
  if (w.b) button(w.b); if (w.hold) push(true); if (w.x || w.u) { plane.set(V(0, 1, 0), -(w.x ? 30 : PAD)); if (ray.ray.intersectPlane(plane, hit)) w.off = w.x ? st[w.x] - hit.x : w.u.o.position.clone().sub(hit); if (w.x) setMove(0); } if (w.rot) { st.goal = null; w.s = [st.rot, st.pitch]; }
}, true);
cv.addEventListener('pointermove', e => {
  cast(e); if (!drag) { if (e.pointerType === 'mouse' && !e.buttons) cv.style.cursor = what() ? 'pointer' : ''; return; } const w = drag;
  if (w.x && w.off !== undefined && ray.ray.intersectPlane(plane, hit)) { const r = $('#' + w.x); st[w.x] = clamp(Math.round(hit.x + w.off), +r.min, +r.max); sync(w.x, st[w.x]); }
  if (w.u && w.off && ray.ray.intersectPlane(plane, hit)) { const p = hit.add(w.off), x = clamp(p.x, 60, 900), z = clamp(p.z, -300, 380); if (AIO.every(o => o === w.u || Math.hypot(o.o.position.x - x, o.o.position.z - z) > (o.kind === 'cube' && w.u.kind === 'cube' ? 50.5 : (o.r + w.u.r) * .8))) w.u.o.position.set(x, 0, z); }
  if (w.rot) { const t = clamp(w.s[0] + (down[0] - e.clientX) * .5, -720, 720); turn(t); st.pitch = clamp(w.s[1] - (e.clientY - down[1]) * .4, -90, 90); sync('heading', st.rot); sync('pitch', st.pitch); live(); }
});
const up = e => { if (!drag) return; if (drag.hold) push(false); if (drag.open && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) go(drag.open); drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
controls.addEventListener('start', () => { fly = null; });
const hot = { prev: 0, next: 0, check: 0, x: 0 };
function button(b) {
  hot[b] = 1; if (b === 'prev' || b === 'next') { const n = KEYS[(KEYS.indexOf(pick) + (b === 'next' ? 1 : 5)) % 6]; if (st.mode === 'all') { pick = n; live(); } else go(n); return; }
  if (b === 'x') { if (st.mode !== 'all') { st.overview = !st.overview; live(); } return; } if (st.mode === 'all') return go(pick);
  if (st.mode === 'inertial') calib(); if (st.mode === 'optical') { st.led = st.led ? 0 : 100; sync('led', st.led); } if (st.mode === 'distance') { st.inch = !st.inch; document.querySelectorAll('#inch button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === String(st.inch))); } live();
}

// ---------- vòng lặp
const gy = { x: 0, y: 0, z: 0 }, now = new THREE.Color(0, 0, 0), want = new THREE.Color(), pv = V(0, 0, 0); let last = 0, slow = 0, frames = 0, prev3 = [0, 0, 0], show = [0, 0, 0], spinV = 0;
function tick(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0), raw = t - last; last = t; step(dt); S.render();
  if (!noiseOff && ++frames > 20 && raw < 400) { slow = raw > 45 ? slow + 1 : Math.max(0, slow - .5); if (slow > 50 && S.level) { S.setLevel(S.level - 1); slow = 0; q(); } } requestAnimationFrame(tick);
}
function step(dt) {
  if (fly) { fly.a = Math.min(1, fly.a + dt / .9); const e = 1 - (1 - fly.a) ** 3; camera.position.lerpVectors(fly.p0, fly.p, e); controls.target.lerpVectors(fly.t0, fly.t, e); if (fly.a === 1) fly = null; } controls.update();
  const ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt)); for (const k in hot) { hot[k] = Math.max(0, hot[k] - dt * 6); brain.userData.btn[k].position.y = 38.6 - .8 * hot[k]; }
  const cap = dev.bumper.userData.cap; cap.position.y = ease(cap.position.y, st.press ? 21.6 : 24.4, 40); spinV = ease(spinV, st.spinOn ? 9 : 0, 14); if (st.mode === 'bumper') wh.rotation.x -= spinV * dt;
  const u = dev.touch.userData, b = st.bright / 100; want.set(LED[st.color][1]).multiplyScalar(b); const f = { slow: 2.4, fast: 9, off: 400 }[st.fade]; now.r = ease(now.r, want.r, f); now.g = ease(now.g, want.g, f); now.b = ease(now.b, want.b, f); u.glow.emissive.copy(now); u.glow.emissiveIntensity = .95; u.glow.color.setScalar(.92 - .84 * Math.min(1, Math.max(now.r, now.g, now.b))); u.light.color.copy(now); u.light.intensity = st.mode === 'touch' ? 900 : 0; u.top.position.y = 0;
  if (st.mode === 'optical') { const e = eye('optical'); oCube.position.set(e.x + st.oDist + 25, 0, e.z); const c = oCube.userData; want.set(OBJ[st.obj][1]); c.mat.color.lerp(want, 1 - Math.exp(-12 * dt)); c.dots.color.copy(c.mat.color).multiplyScalar(.35); cone.scale.set(1, 1, 1); const L = Math.min(110, st.oDist); cone.scale.y = L / 110; cone.scale.x = cone.scale.z = L / 110; cone.position.x = e.x + L / 2; cone.material.uniforms.k.value = st.led / 100 * (1.2 - .7 * st.amb / 100); spot.intensity = st.led * 5; dev.optical.userData.win.emissiveIntensity = st.led / 100 * 3; }
  if (st.mode === 'distance') {
    if (st.move) { st.dist = clamp(st.dist - st.move * 260 * dt, 20, 2050); if (st.dist <= 20 || st.dist >= 2050) setMove(0); sync('dist', st.dist); }
    const e = eye('distance'); targets.forEach((o, i) => { o.visible = i === st.size; }); targets[st.size].position.set(e.x + st.dist + frontX[st.size], 0, e.z); const L = Math.min(st.dist, 2050); beam.scale.set(.9, L, .9); beam.position.set(e.x + L / 2, e.y - PAD, e.z); dot.position.set(e.x + st.dist - .4, e.y - PAD, e.z); dot.visible = beam.visible = true;
  }
  if (st.mode === 'distance') dg.position.y = PAD; ruler.position.y = .35 - PAD + (st.mode === 'distance' ? .1 : 0); 
  if (st.goal !== null) { const d = st.goal - st.rot, s = Math.sign(d) * Math.min(Math.abs(d), 190 * dt, Math.abs(d) * 7 * dt + .05); turn(st.rot + s); if (Math.abs(st.goal - st.rot) < .01) { turn(st.goal); st.goal = null; } sync('heading', st.rot); live(); }
  if (st.mode === 'inertial') {
    const w = [st.rot, st.pitch, st.roll]; show = show.map((v, i) => ease(v, w[i], 16)); bRig.rotation.set(-show[1] * DEG, -show[0] * DEG, -show[2] * DEG); const lift = Math.min(1, (Math.abs(show[1]) + Math.abs(show[2])) / 14); bRig.position.y = PAD + lift * 8 + Math.abs(Math.sin(show[1] * DEG)) * 40 + Math.abs(Math.sin(show[2] * DEG)) * 58 + (1 - Math.cos(show[2] * DEG)) * 20;
    if (dt) { const g = show.map((v, i) => (v - prev3[i]) / dt); gy.x = g[2]; gy.y = g[1]; gy.z = g[0]; prev3 = [...show]; if (Math.hypot(...g) > .05) gyLive = 1; else if (gyLive) { gyLive = 0; gy.x = gy.y = gy.z = 0; live(); } if (gyLive) live(); }
  }
  measure(dt); for (const k of KEYS) { const l = label[k], a = st.mode === 'all'; l.hidden = !a; if (!a) continue; const o = k === 'inertial' ? bRig : dev[k]; pv.copy(o.position); pv.z += k === 'inertial' ? -38 : 0; pv.y += k === 'inertial' ? 44 : 46; pv.project(camera); const x = Math.max(l.offsetWidth / 2 + 6, (pv.x + 1) / 2 * innerWidth), y = (1 - pv.y) / 2 * S.h - (innerWidth < 760 && KEYS.indexOf(k) % 2 && k !== 'inertial' ? 32 : 0); l.style.transform = `translate(-50%,-100%) translate(${x}px,${y}px)`; }
}
let gyLive = 0;
function fit() { const p = $('#panel').getBoundingClientRect(), W = innerWidth, H = S.h = W > 760 ? innerHeight : Math.round(p.top), t = $('header').getBoundingClientRect().bottom, n = $('#nav').getBoundingClientRect(); Object.assign(S.inset, W > 760 ? { x: 0, y: t / H, w: p.left / W, h: (n.top - t) / H } : { x: 0, y: n.bottom / H, w: 1, h: (p.top - n.bottom) / H }); S.resize(); }
addEventListener('resize', () => { fit(); view(true); }); S.setLevel(+(new URLSearchParams(location.search).get('q') ?? (Math.min(innerWidth, innerHeight) < 600 ? 1 : 2))); fit(); q();
const h0 = location.hash.slice(1); go(DEV[h0] ? h0 : 'all', true); step(0); S.render(); $('#loading').remove(); if (new URLSearchParams(location.search).has('debug')) window.sim = { st, read, S, go, dev, AIO, eye, step, camera, tick, button }; requestAnimationFrame(tick);
