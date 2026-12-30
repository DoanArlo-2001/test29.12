// Hướng dẫn lắp: dùng chính mô hình robot của sa bàn, mỗi linh kiện đã được gắn số bước trong build()
import * as THREE from 'three';
import { Robot } from './robot.js';
import { createStage } from './cam-bien/stage.js';
const $ = s => document.querySelector(s), V3 = (...a) => new THREE.Vector3(...a);

// id: số bước trong build(); d: hướng linh kiện bay vào; c: [vị trí máy ảnh, điểm nhìn]; solo: làm riêng trên bàn
const STEPS = [
  { id: 1, t: 'Hai khung hông', d: 'side', c: [[-330, 260, -330], [0, 45, 0]], n: 'Làm hai khung đối xứng nhau, một trái một phải.',
    l: ['Đặt thanh 1×18 đỏ nằm dưới, thanh 1×16 xám nằm trên, cách nhau 2 bước lỗ, canh giữa cho hai đầu đều nhau.', 'Nối hai thanh bằng thanh 1×3 ở giữa (mặt trong) và thanh 1×3 ở đầu trước (mặt ngoài).', 'Bắt thanh 1×13 vào mặt trong thanh đỏ, cách bằng cọc nối ½ bước. Thanh này là gối đỡ thứ hai cho trục bánh.'],
    k: 'Xỏ thử một trục qua lỗ bánh trước và bánh sau: trục phải đi thẳng qua cả thanh đỏ lẫn thanh 1×13 và quay nhẹ tay.' },
  { id: 2, t: 'Bốn động cơ bánh xe', d: 'in', c: [[-300, 300, -330], [0, 45, 0]], n: 'Động cơ nằm ngang, trục quay ra ngoài, nằm ngay trên trục bánh 2 bước lỗ.',
    l: ['Bắt mỗi motor vào mặt trong thanh 1×16, trục xuyên qua lỗ thứ 4 tính từ đầu trước và lỗ thứ 3 tính từ đầu sau.', 'Hai motor trước có thân dài hướng ra sau. Hai motor sau có thân dài hướng ra trước.', 'Gắn bánh răng 24 răng lên trục, ở mặt ngoài khung. Cắm sẵn cáp vào cả bốn motor vì về sau khó với tới.'],
    k: 'Giữa hai motor trước còn khe khoảng 15 mm. Trục vách phân loại sẽ chui qua khe này.' },
  { id: 3, t: 'Bốn bánh xe', d: 'out', c: [[-400, 190, -260], [0, 40, 0]], n: 'Bánh thường ở trước, bánh omni ở sau.',
    l: ['Xỏ trục qua thanh 1×13 rồi thanh đỏ, chặn đầu trong bằng vòng chặn.', 'Lồng bánh răng 24 răng, sau đó lồng bánh xe, rồi chặn đầu ngoài.', 'Hai bánh răng 24 răng ăn khớp theo phương đứng, tỉ số 1 : 1.'],
    k: 'Đẩy khung trên bàn: bốn bánh cùng chạm mặt bàn và lăn không kẹt. Khe giữa bánh răng và bánh xe rất hẹp, nếu cọ thì thêm một vòng đệm.' },
  { id: 4, t: 'Nối hai khung hông', d: 'up', c: [[-300, 360, -300], [0, 55, 0]], n: 'Năm thanh ngang khoá hai hông thành một đế cứng.',
    l: ['Hai thanh 2×12 và thanh 1×11 nằm phẳng ngay trên lưng motor, kê bằng cọc ½ bước.', 'Thanh 1×10 bắt ngang đầu trước. Thanh 1×13 dựng đứng bắt ngang đầu sau, giữ bằng cút góc.'],
    k: 'Đo hai đường chéo của đế, lệch nhau không quá 2 mm. Đế méo thì robot chạy lệch.' },
  { id: 5, t: 'Vách phân loại', d: 'mix', c: [[-250, 250, -300], [0, 45, -20]], n: 'Vách hai cánh treo dưới một trục đứng, xoay sang trái, giữa, phải.',
    l: ['Bắt motor lên thanh 1×11 qua hai cọc nối, trục quay xuống, đúng lỗ giữa của thanh.', 'Xỏ trục 6 bước từ dưới lên, chui qua khe giữa hai motor trước. Gắn vách vào đầu dưới, cách mặt bàn khoảng 3 mm.', 'Treo hai má dẫn trụ dưới bụng motor trước, cách nhau 24 mm.'],
    k: 'Xoay tay vách sang mỗi bên 21°. Vách không được chạm má dẫn hay bánh xe.' },
  { id: 6, t: 'Ba ngăn chứa', d: 'down', c: [[-230, 230, 300], [0, 25, 60]], n: 'Ba ngăn hở đáy, mỗi ngăn rộng 24 mm cho trụ Ø20.',
    l: ['Cắt bốn vách 104 × 22 mm và một nắp trong 80 × 100 mm. Dán thành khung ba ngăn.', 'Treo khung dưới bụng hai motor sau bằng bốn cọc nối. Đáy vách cách mặt bàn khoảng 4 mm.'],
    k: 'Đẩy tay một trụ từ vách phân loại vào từng ngăn. Trụ phải trượt đứng, không ngã, không vấp mép.' },
  { id: 8, t: 'Intake hút bệnh nhân', d: 'front', c: [[-230, 240, -360], [0, 55, -90]], n: 'Hai cột lốp mềm quay ngược chiều nhau, một động cơ kéo cả hai.',
    l: ['Mỗi cột: trục 8 bước, hai lốp nhỏ Ø38 ở đầu dưới. Quấn dây thun quanh lốp đến khi khe giữa hai cột còn 19–20 mm.', 'Xếp bốn bánh răng thẳng hàng 36 – 12 – 12 – 36 giữa hai thanh 1×10. Hai bánh 12 ở giữa làm hai cột quay ngược nhau.', 'Bắt motor lên trên, trục khớp với cột bên phải.'],
    k: 'Quay tay: hai cột cùng cuốn vào trong. Trụ Ø20 phải bị kẹp nhẹ và đi vào không xoay.' },
  { id: 9, t: 'Cảm biến màu và phễu', d: 'front', c: [[-250, 170, -330], [0, 40, -90]], n: 'Cảm biến quang nhìn thẳng xuống đường trụ đi qua.',
    l: ['Treo cảm biến quang dưới thanh ngang trước, mặt đọc quay xuống, cách đỉnh trụ khoảng 18 mm.', 'Cắm cáp trước khi bắt chặt.', 'Bắt hai thanh 2×3 đỏ chéo ra trước làm phễu lùa trụ vào giữa.'],
    k: 'Bật đèn cảm biến, đặt lần lượt ba trụ đỏ, vàng, xanh vào dưới. Màn hình Brain phải đọc đúng cả ba.' },
  { id: 9.5, t: 'Trụ đỡ tay gắp', d: 'mix', c: [[330, 280, 330], [0, 80, 80]], n: 'Mỗi bên có hai thanh 1×8 kẹp lấy khung hông, đỡ trục ở hai điểm.',
    l: ['Dựng bốn thanh 1×8 ở lỗ sát đuôi khung hông, hai thanh kẹp hai bên thanh đỏ.', 'Bắt bốn thanh 1×3 nằm ngang ở trên cùng, chìa về phía trước để đỡ chốt quay thứ hai.', 'Dựng hai thanh 1×7 ở giữa, chân tựa vào thanh ngang sau.', 'Chưa đẩy trục vào hết: chừa chỗ để lồng thanh tay gắp ở bước sau.'],
    k: 'Chốt dưới cách mặt bàn 95 mm, chốt trên 121 mm và lùi về trước 25 mm. Hai bên trái, phải phải bằng nhau.' },
  { id: 10, t: 'Tay gắp và động cơ', d: 'up', c: [[360, 300, 300], [10, 130, 70]], n: 'Bốn thanh 1×12 tạo hình bình hành, nên khung gắp luôn nằm ngang.',
    l: ['Lồng hai thanh đỏ vào chốt dưới, hai thanh xám vào chốt trên. Bốn thanh phải dài bằng nhau.', 'Chốt chặt bánh răng 36 răng vào thanh đỏ bên phải bằng 2 chốt, để bánh răng kéo thanh theo.', 'Bắt motor giữa hai thanh 1×7, bánh 12 răng ăn khớp bánh 36 răng: lực gấp 3, tốc độ còn một phần ba.'],
    k: 'Nâng hạ tay bằng tay: đi êm từ nằm ngang đến quá thẳng đứng 15°, không chỗ nào chập nhau.' },
  { id: 7, t: 'Cửa ngăn và xi lanh', d: 'back', c: [[-220, 230, 360], [0, 70, 100]], n: 'Mỗi ngăn có một cửa sau, xi lanh kéo thẳng lên.',
    l: ['Bắt thanh 1×5 ngang qua hai thanh 1×7, rồi gắn ba xi lanh dựng đứng, cần quay xuống.', 'Gắn cửa đỏ, vàng, xanh vào đầu cần. Từ sau nhìn tới: đỏ bên trái, vàng ở giữa, xanh bên phải.', 'Đầu nối ống khí quay ra phía sau.'],
    k: 'Kéo tay từng cửa lên 25 mm: trụ phải chui lọt. Thả xuống cửa phải đóng kín.' },
  { id: 11, t: 'Khung ba ngàm', d: 'up', solo: 1, c: [[-260, 240, 330], [0, 55, 0]], n: 'Làm riêng trên bàn, chưa gắn vào robot.',
    l: ['Đặt ba thanh 2×6 thẳng hàng. Chừa hai khe 12 mm để tay gắp chui qua khi gập lên.', 'Dựng bốn thanh 1×6 đỏ hai bên khe, khoá phía trên bằng thanh 1×10. Bắt bốn thanh 1×3 chìa ra để đỡ chốt trên.', 'Gắn ba vành ôm mẫu cách nhau đúng 100 mm, bằng khoảng cách ba ô phòng xét nghiệm.', 'Mỗi vành có hai càng 1×3 trước, sau, đầu càng dán đệm cao su, kéo vào bằng dây thun.'],
    k: 'Ấn khung lên ba đĩa mẫu Ø56: đĩa bập vào và không rơi khi nhấc lên.' },
  { id: 12, t: 'Vấu ôm, xi lanh nhả, cảm biến', d: 'up', solo: 1, c: [[-240, 230, -330], [0, 45, -10]], n: 'Vấu tì vào mép phòng xét nghiệm để ba vành rơi đúng ba lỗ.',
    l: ['Bắt hai thanh 1×6 chìa ra trước ở giữa khung, đầu treo thanh 1×4 làm vấu, cách nhau 26 mm.', 'Đặt xi lanh nằm ngang phía sau thanh 2×6. Nối cần với sáu càng bằng dây hoặc thanh nhỏ để đẩy càng mở ra.', 'Gắn cảm biến quang dưới tấm giữa, mặt đọc quay xuống trong lòng vành giữa.'],
    k: 'Đẩy tay cần xi lanh: cả sáu càng mở cùng lúc, ba đĩa rơi cùng lúc.' },
  { id: 12.5, t: 'Gắn khung vào tay gắp', d: 'up', c: [[380, 330, 330], [0, 150, 60]], n: 'Khung vừa làm được treo vào đầu bốn thanh 1×12.',
    l: ['Đưa đầu bốn thanh tay gắp vào hai khe của khung. Thanh đỏ vào chốt dưới, thanh xám vào chốt trên.', 'Đẩy bốn trục qua và chặn bằng vòng chặn ở mặt ngoài.', 'Chừa một vòng dây cáp và ống khí dài khoảng 20 cm dọc tay để tay nâng hạ không giật dây.'],
    k: 'Hạ hết tay: ba vành chạm mặt bàn cùng lúc. Gập hết: khung nằm gọn trên thân, không chạm Brain.' },
  { id: 13, t: 'Băng đạn bộ y tế', d: 'left', c: [[-420, 260, -190], [-40, 130, 0]], n: 'Hai cột, mỗi cột xếp chồng 5 khối 25 × 25 × 20 mm.',
    l: ['Kê thanh 1×9 cao hơn sàn bằng hai cọc nối. Phía dưới phải trống cho xi lanh kẹp.', 'Cắt nhựa trong làm hộp hai cột, mỗi cột lòng 25,5 × 26 mm. Vách trong hở 22 mm ở đáy cho mặt đẩy chui vào.', 'Giữ hộp bằng hai thanh 1×10 đứng.'],
    k: 'Thả 10 khối vào: khối rơi xuống đáy bằng trọng lượng của nó, không kẹt.' },
  { id: 14, t: 'Xi lanh đẩy và cửa hông', d: 'left', c: [[-430, 250, -150], [-50, 120, 0]], n: 'Mỗi lần xi lanh duỗi ra thì đẩy đúng một cặp khối dưới cùng.',
    l: ['Đặt xi lanh nằm ngang sau băng đạn, kê bằng cọc nối, cần quay về phía băng đạn.', 'Gắn mặt đẩy vào đầu cần. Mui phẳng phía sau mặt đẩy giữ cho chồng khối không rơi xuống khi đang đẩy.', 'Gắn cửa hông bằng bản lề ở mép dưới. Cửa ngả ra thành máng trượt.'],
    k: 'Đẩy rồi kéo tay năm lần. Mỗi lần ra đúng 2 khối, và cặp kế tiếp phải rơi xuống hẳn khi rụt về.' },
  { id: 15, t: 'Kẹp hai thanh chắn', d: 'side', c: [[-430, 230, 220], [0, 65, 0]], n: 'Mỗi bên hai xi lanh kéo càng vào, ép thanh chắn lên hai cọc tì.',
    l: ['Đặt bốn xi lanh nằm ngang trên khung hông, cần quay ra ngoài.', 'Gắn càng chữ L vào đầu cần, mặt trong dán đệm cao su.', 'Bắt hai cọc tì mỗi bên: một ở giữa, một ở cuối thanh ngang sau.'],
    k: 'Kẹp thử thanh 60 × 20 mm: thanh đứng thẳng, đáy cách mặt sân khoảng 12 mm.' },
  { id: 16, t: 'Bơm, bình khí và van', d: 'up', c: [[330, 330, -300], [0, 100, 0]], n: 'Bình ở góc trước phải, bơm ở góc sau phải, hai van chồng ở góc trước trái, một van ở giữa.',
    l: ['Đặt bình khí đứng trên thanh 1×11.', 'Bắt bơm vào mặt ngoài trụ đỡ tay gắp bên phải.', 'Chồng hai van trên thanh ngang trước, chừa 2 bước lỗ ở giữa để cắm ống, van thứ ba kê lên sàn bằng cọc nối. Đầu cắm ống quay lên.'],
    k: 'Hạ và gập tay gắp một lần nữa: khung không chạm bình khí hay van.' },
  { id: 17, t: 'Ống khí', d: 'none', c: [[-330, 380, 330], [0, 110, 20]], n: 'Hình vẽ một ống cho mỗi xi lanh. Thực tế mỗi xi lanh cần hai ống: đẩy ra và kéo vào.',
    l: ['Nối bơm → bình khí → ba van, chia nhánh bằng đầu nối chữ T.', 'Nối van với xi lanh theo bảng trong mục Đấu dây.', 'Buộc ống dọc thân, tránh bánh răng và đường tay gắp đi qua.'],
    k: 'Bật bơm đến khi đủ áp rồi tắt. Nghe tiếng xì để tìm chỗ hở. Không bơm quá mức áp VEX ghi trên bình.' },
  { id: 18, t: 'Brain', d: 'up', c: [[330, 330, -260], [20, 105, 0]], n: 'Brain đặt dọc thân, 12 cổng quay ra hai bên.',
    l: ['Kê Brain bằng bốn cọc nối, cao hơn xi lanh kẹp.', 'Màn hình ngửa lên. Cổng 1–6 quay sang phải, cổng 7–12 quay sang trái, cổng 1 và 7 ở phía trước.', 'Chừa chỗ rút pin mà không phải tháo máy.'],
    k: 'Brain không rung khi lắc robot, vì cảm biến quán tính nằm trong Brain.' },
  { id: 19, t: 'Mười hai dây cáp', d: 'none', c: [[300, 420, -260], [10, 100, 0]], n: 'Đúng 12 thiết bị cho 12 cổng.',
    l: ['Cắm theo bảng cổng trong mục Đấu dây.', 'Dán số cổng lên cả hai đầu mỗi dây.', 'Chừa dây dư cho hai thiết bị trên tay gắp: motor và cảm biến tìm mẫu.'],
    k: 'Mở mục Devices trên Brain: phải thấy đủ 7 motor, 3 van, 2 cảm biến quang.' },
  { id: 20, t: 'Nạp quân và kiểm tra', d: 'up', c: [[-420, 330, -330], [0, 90, 0]], n: 'Nạp 10 bộ y tế và hai thanh chắn, rồi chạy thử từng cơ cấu.',
    l: ['Kẹp thanh 250 mm bên trái và thanh 280 mm bên phải. Xếp 10 bộ y tế vào băng đạn.', 'Đặt robot vào khu xuất phát 480 × 280 mm. Mọi phần phải nằm trọn bên trong.', 'Chạy thử theo thứ tự: bánh xe, intake, vách phân loại, tay gắp, cửa ngăn, bộ y tế, kẹp.'],
    k: 'Chạy thẳng 1 m rồi quay đúng 4 lần 90°. Đo độ lệch để chỉnh chương trình.' }];

const DEV = { vach: 'Motor vách phân loại', van1: 'Van A', van2: 'Van B', van3: 'Van C', tay: 'Motor tay gắp', mau2: 'Cảm biến tìm mẫu (trên khung gắp)', intake: 'Motor intake', truocPhai: 'Motor bánh trước phải', mau: 'Cảm biến màu bệnh nhân', truocTrai: 'Motor bánh trước trái', sauPhai: 'Motor bánh sau phải', sauTrai: 'Motor bánh sau trái' };
const AIR = [['Van A, mạch 1', 'Cửa đỏ'], ['Van A, mạch 2', 'Cửa vàng'], ['Van B, mạch 1', 'Cửa xanh và xi lanh nhả mẫu'], ['Van B, mạch 2', 'Xi lanh đẩy bộ y tế'], ['Van C, mạch 1', 'Hai kẹp trái'], ['Van C, mạch 2', 'Hai kẹp phải']];

const S = createStage($('#view')), root = new THREE.Group(); S.scene.add(root); S.span(0, 330); S.desk.position.set(-850, 0, 0); S.scene.children.filter(o => o.position.x === 20 && o.isMesh).forEach(o => o.position.x = 0);
const none = { root, items: [], of: () => [] }, bot = new Robot(none, 'MEDI-IQ', 0xd22630, true), g = bot.g, claw = bot.claw;
g.position.set(0, 3.2, 0); g.rotation.set(0, 0, 0); g.updateMatrixWorld(true);
{ // quân nạp sẵn cho bước cuối
  const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: .6 })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.userData.step = 20; g.add(m); };
  for (let i = 0; i < 10; i++) { const [r, f, h] = bot.kitPos(i); box(24.6, 19.6, 24.6, 0xf1efe9, r, h + 10, -f); } box(20, 60, 250, 0x222426, -106, 42, -15); box(20, 60, 280, 0x222426, 106, 42, 0);
}

// ---------- gom linh kiện theo bước
const units = g.children.filter(o => o !== claw && o.userData.step), sub = claw.children.slice(), T = new THREE.Vector3();
const count = (list, by = new Map()) => { const inc = (k, n = 1) => k && by.set(k, (by.get(k) || 0) + n); list.forEach(o => o.traverse(q => { inc(q.userData.part); inc(q.userData.extra); if (q.userData.pins) inc('Chốt nối 1×1', q.userData.pins); })); return by; };
const isHidden = o => { for (; o; o = o.parent) if (!o.visible) return true; return false; };
function bake(list, pale) { // gộp thành ít lưới để vẽ nhanh
  const by = new Map(), inv = root.matrixWorld.clone().invert(), m4 = new THREE.Matrix4(), out = new THREE.Group();
  list.forEach(o => o.traverse(q => { if (!q.isMesh || isHidden(q)) return; const k = pale ? (q.material.transparent ? paleClear : paleMat) : q.material; by.has(k) || by.set(k, []); by.get(k).push(q); }));
  for (const [m, L] of by) {
    const gs = L.map(o => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld))), n = gs.reduce((s, q) => s + q.attributes.position.count, 0), G = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * s); let i = 0; for (const q of gs) { if (q.attributes[k]) a.set(q.attributes[k].array, i); i += q.attributes.position.count * s; } G.setAttribute(k, new THREE.BufferAttribute(a, s)); }
    const o = new THREE.Mesh(G, m); o.castShadow = !m.transparent; o.receiveShadow = true; out.add(o);
  }
  root.add(out); out.visible = false; return out;
}
const paleMat = new THREE.MeshStandardMaterial({ color: 0xe3e6e8, roughness: .8 }), paleClear = new THREE.MeshStandardMaterial({ color: 0xe3e6e8, roughness: .8, transparent: true, opacity: .25, depthWrite: false });
root.updateMatrixWorld(true);
STEPS.forEach(s => { s.own = s.solo ? sub.filter(o => o.userData.step === s.id) : s.id === 12.5 ? [claw] : units.filter(o => o.userData.step === s.id); s.bom = s.id === 12.5 ? new Map() : count(s.own); s.real = bake(s.own, false); s.pale = bake(s.own, true); });
const allParts = new Map(); STEPS.forEach(s => s.bom.forEach((n, k) => allParts.set(k, (allParts.get(k) || 0) + n)));

// cỡ bao của chi tiết tự làm, đo ngay trên mô hình
const dim = new Map(); STEPS.forEach(s => s.own.forEach(o => o.traverse(q => { const k = q.userData.part; if (k?.[0] !== '*' || dim.has(k) || /Ống/.test(k)) return; const c = q.clone(true); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); const v = new THREE.Box3().setFromObject(c).getSize(V3()); dim.set(k, [v.x, v.y, v.z].map(Math.round).sort((a, b) => b - a).join(' × ') + ' mm'); })));
// ảnh nhỏ của từng linh kiện
const pic = {}; {
  const W = 200, H = 160, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, 1, 5000), px = new Uint8Array(W * H * 4), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c2 = cv.getContext('2d'); sc.environment = S.scene.environment; sc.environmentIntensity = .9;
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-1, 2, 2); sc.add(sun); const lut = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.pow(i / 255, 1 / 2.2)));
  const shot = (name, o) => { if (pic[name]) return; const q = o.clone(true); q.position.set(0, 0, 0); q.visible = true; const drop = []; q.traverse(c => { if (c !== q && c.userData.part) drop.push(c); }); drop.forEach(c => c.removeFromParent()); if (/^\*?(Thanh|Trục|Cọc|Bánh răng)/.test(name)) q.rotation.set(/Trục|Cọc/.test(name) ? 0 : .3, 0, /Trục|Cọc/.test(name) ? 1.2 : 0); if (/Bánh răng/.test(name)) q.rotation.set(0, .5, 0);
    const h = new THREE.Group(); h.add(q); sc.add(h); const b = new THREE.Box3().setFromObject(h), s = b.getBoundingSphere(new THREE.Sphere()), dir = V3(-.75, .75, 1).normalize(); cam.position.copy(s.center).addScaledVector(dir, s.radius * 4.7 + 1); cam.lookAt(s.center); const old = S.renderer.toneMapping; S.renderer.setRenderTarget(rt); S.renderer.setClearColor(0, 0); S.renderer.clear(); S.renderer.render(sc, cam); S.renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); S.renderer.setRenderTarget(null); S.renderer.toneMapping = old; sc.remove(h);
    const im = c2.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4; for (let k = 0; k < 3; k++) im.data[d + k] = lut[px[a + k]]; im.data[d + 3] = px[a + 3]; } c2.putImageData(im, 0, 0); pic[name] = cv.toDataURL(); };
  STEPS.forEach(s => s.own.forEach(o => o.traverse(q => { if (q.userData.part) shot(q.userData.part, q); if (q.userData.extra && !pic[q.userData.extra]) { const m = new THREE.Mesh(new THREE.BoxGeometry(3.2, parseInt(q.userData.extra.slice(5)) * 12.7, 3.2), new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: .3, metalness: .9 })), w = new THREE.Group(); w.add(m); shot(q.userData.extra, w); } })));
  { const w = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x0077c8, roughness: .45 }); for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 6, 16), m); a.position.y = s * 3.6; w.add(a); } w.add(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 1.2, 16), m)); w.rotation.z = 1; shot('Chốt nối 1×1', w); }
}

// ---------- trạng thái
let cur = 0, tab = 'step', ghost = true, ex = 0, tw = null, fly = null; const done = new Set(); try { JSON.parse(localStorage.getItem('lap-robot') || '[]').forEach(i => done.add(i)); cur = Math.min(STEPS.length - 1, +localStorage.getItem('lap-buoc') || 0); } catch { }
const save = () => { try { localStorage.setItem('lap-robot', JSON.stringify([...done])); localStorage.setItem('lap-buoc', cur); } catch { } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, order = k => [/Motor/, /Brain|Cảm|Van|Bơm|Bình|Xi lanh/, /^Thanh/, /^Bánh|Lốp/, /^Trục|Vòng/, /Cọc|Cút|Chốt/, /Cáp/, /^\*/].findIndex(r => r.test(k));
const dirOf = (s, o) => { const p = s.solo ? o.position : o.position, sx = Math.sign(p.x || (o.children[0]?.position.x ?? 1)) || 1; return { side: [sx, 0, 0], in: [-sx * .2, 1, 0], out: [sx, .1, 0], up: [0, 1, 0], down: [0, -.35, 1], front: [0, .35, -1], back: [0, .2, 1], left: [-1, .5, 0], none: [0, 0, 0], mix: [0, p.y > 60 ? 1 : 0, p.y > 60 ? 0 : -1] }[s.d]; };
STEPS.forEach(s => s.own.forEach((o, i) => { const q = o.userData; q.home = o.position.clone(); q.dir = V3(...dirOf(s, o)); q.lag = s.own.length > 1 ? i / (s.own.length - 1) : 0; }));

function spread(k) { // k = 1: tách hết, 0: đã vào chỗ; linh kiện vào lần lượt
  ex = k; const s = STEPS[cur]; s.own.forEach(o => { const q = o.userData, a = Math.max(0, Math.min(1, k * 1.6 - (1 - q.lag) * .6)); o.position.copy(q.home).addScaledVector(q.dir, 95 * a * a * (3 - 2 * a) + (k ? 30 * k * q.lag : 0)); }); const r = $('#ex'); if (r && document.activeElement !== r) r.value = Math.round(k * 100);
}
function show() {
  const s = STEPS[cur]; units.forEach(o => o.visible = false); sub.forEach(o => o.visible = false); claw.visible = false;
  STEPS.forEach((q, i) => { const past = !!(i < cur && !s.solo && !(q.solo && cur < STEPS.findIndex(z => z.id === 12.5) + 1) && q.id !== 12.5 || s.solo && q.solo && i < cur); const pale = ghost && s.id !== 20; q.real.visible = past && !pale; q.pale.visible = past && pale; });
  if (s.solo) { claw.visible = true; s.own.forEach(o => o.visible = true); root.position.set(-claw.position.x, -claw.position.y, -claw.position.z); } else { root.position.set(0, 0, 0); s.own.forEach(o => o.visible = true); if (s.id === 12.5) sub.forEach(o => o.visible = true); }
  if (s.solo) [...STEPS].forEach(q => { q.real.position.set(0, 0, 0); });
  labels();
}
function play() { if (calm || STEPS[cur].d === 'none') { tw = null; spread(0); return; } tw = { t: 0, T: Math.min(4.2, 1.6 + STEPS[cur].own.length * .09) }; spread(1); }
function view(now) { const s = STEPS[cur], [p, t] = s.c, k = Math.max(1, 1.12 / S.camera.aspect) * (cur > 12 ? 1.42 : 1.12), b = V3(...t); if (cur > 12) b.y += 18; const a = V3(...p).sub(b).multiplyScalar(k).add(b); if (now || calm) { S.camera.position.copy(a); S.controls.target.copy(b); } else fly = { t: 0, p0: S.camera.position.clone(), t0: S.controls.target.clone(), p1: a, t1: b }; }
function go(i, now) { spread(0); cur = Math.max(0, Math.min(STEPS.length - 1, i)); show(); play(); view(now); if (tab === 'step') panel(); bar(); save(); }
function bar() { $('#count').textContent = `Bước ${cur + 1} / ${STEPS.length}`; $('#seek').max = STEPS.length - 1; $('#seek').value = cur; $('#prev').disabled = !cur; $('#next').disabled = cur === STEPS.length - 1; }

const li = ([k, n]) => `<li class="${k[0] === '*' ? 'own' : ''}"><img src="${pic[k] || ''}" alt=""><b>${n}×</b>${k.replace('*', '')}${dim.has(k) ? '<br>' + dim.get(k) : ''}</li>`, sorted = m => [...m].sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0], 'vi', { numeric: true }));
function panel() {
  const s = STEPS[cur], el = $('#body'); $('#panel').scrollTop = 0; document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === tab));
  if (tab === 'step') {
    el.innerHTML = `<h2>${cur + 1}. ${s.t}</h2><p>${s.n}</p>${s.bom.size ? `<ul class="parts">${sorted(s.bom).map(li).join('')}</ul>` : ''}<ol>${s.l.map(x => `<li>${x}</li>`).join('')}</ol><div class="check"><b>Kiểm tra trước khi đi tiếp</b>${s.k}</div><label class="done"><input type="checkbox" id="ok" ${done.has(s.id) ? 'checked' : ''}>Đã lắp xong bước này</label>${s.d === 'none' ? '' : '<div class="rng"><label for="ex">Tách rời linh kiện</label><input id="ex" type="range" min="0" max="100" value="0"></div><button class="line" id="again">Xem lại cách lắp</button>'}`;
    $('#ok').onchange = e => { e.target.checked ? done.add(s.id) : done.delete(s.id); save(); }; if ($('#ex')) { $('#ex').oninput = e => { tw = null; spread(e.target.value / 100); }; $('#again').onclick = play; }
  } else if (tab === 'parts') {
    const L = sorted(allParts), a = L.filter(x => x[0][0] !== '*'), b = L.filter(x => x[0][0] === '*');
    el.innerHTML = `<h2>Linh kiện cả robot</h2><p>Thiết kế này mới thử trong mô phỏng, chưa lắp bằng đồ thật. Nên lắp xong đế và intake để thử trước, rồi mới mua đủ phần còn lại.</p><p>Soạn đủ trước khi lắp. Chốt nối và vòng chặn nên lấy dư khoảng 20%.</p><ul class="parts">${a.map(li).join('')}</ul><h3>Chi tiết tự làm</h3><p class="soft">VEX không bán sẵn. Cắt nhựa tấm 2 mm hoặc in 3D. Luật thi cho dùng mọi loại vật liệu. Số ghi là cỡ bao ngoài, hãy đo lại trên khung thật trước khi cắt.</p><ul class="parts">${b.map(li).join('')}</ul><p class="soft">Danh sách đếm từ mô hình 3D, chưa gồm dây thun, vòng đệm và đầu nối chữ T.</p>`;
  } else {
    const rows = Object.entries(bot.wiring).sort((a, b) => a[1] - b[1]);
    el.innerHTML = `<h2>Đấu dây và ống khí</h2><h3>12 cổng của Brain</h3><table><thead><tr><th>Cổng</th><th>Thiết bị</th></tr></thead><tbody>${rows.map(([k, n]) => `<tr><td>${n}</td><td>${DEV[k]}</td></tr>`).join('')}</tbody></table><p class="soft">Giữ hướng bằng cảm biến quán tính có sẵn trong Brain.</p><h3>Khí nén</h3><p>Bơm → bình khí → ba van. Mỗi van có 2 mạch.</p><table><thead><tr><th>Mạch</th><th>Điều khiển</th></tr></thead><tbody>${AIR.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</tbody></table><p class="soft">Cửa xanh mở theo mỗi khi nhả mẫu. Vì vậy phải làm xong các mẫu rồi mới hút bệnh nhân.</p>`;
  }
}
// nhãn cổng khi đấu dây
const TG = { 19: () => Object.entries(bot.wiring).map(([, n]) => [String(n), bot.ports[n - 1][0]]) }; let tags = [];
function labels() { $('#tags').innerHTML = ''; tags = (TG[STEPS[cur].id]?.() || []).map(([t, p]) => { const e = document.createElement('span'); e.textContent = t; $('#tags').append(e); return [e, p]; }); }

document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { tab = b.dataset.t; panel(); });
$('#prev').onclick = () => { tab = 'step'; go(cur - 1); }; $('#next').onclick = () => { tab = 'step'; go(cur + 1); }; $('#seek').oninput = e => { tab = 'step'; go(+e.target.value); }; $('#home').onclick = () => view();
$('#ghost').onclick = e => { ghost = !ghost; e.target.setAttribute('aria-pressed', ghost); show(); };
addEventListener('keydown', e => { if (/INPUT/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') $('#next').click(); if (e.key === 'ArrowLeft') $('#prev').click(); });
S.controls.addEventListener('start', () => { fly = null; });
function fit() { const p = $('#panel').getBoundingClientRect(), W = innerWidth, H = S.h = W > 760 ? innerHeight : Math.round(p.top), t = $('header').getBoundingClientRect().bottom, b = W > 760 ? $('#nav').getBoundingClientRect().top : H; Object.assign(S.inset, { x: 0, y: t / H, w: W > 760 ? p.left / W : 1, h: (b - t) / H }); S.resize(); }
addEventListener('resize', () => { fit(); view(true); });
let last = 0, slow = 0, seen = 0; const ease = t => t * t * (3 - 2 * t);
function tick(t) {
  requestAnimationFrame(tick); const raw = t - last, dt = Math.min(.05, raw / 1000 || 0); last = t; if (document.hidden) return;
  if (tw) { tw.t += dt; const k = Math.min(1, tw.t / tw.T); spread(1 - k); if (k === 1) tw = null; }
  if (fly) { fly.t += dt / .9; const k = ease(Math.min(1, fly.t)); S.camera.position.lerpVectors(fly.p0, fly.p1, k); S.controls.target.lerpVectors(fly.t0, fly.t1, k); if (k >= 1) fly = null; }
  S.controls.update(); S.render(); for (const [e, p] of tags) { T.copy(p).add(g.position).project(S.camera); e.style.transform = `translate(-50%,-50%) translate(${(T.x + 1) / 2 * innerWidth}px,${(1 - T.y) / 2 * S.h}px)`; }
  if (++seen > 30 && raw < 500) { slow = slow * .95 + raw * .05; if (slow > 45 && S.level > 0 && !new URLSearchParams(location.search).has('q')) { S.setLevel(S.level - 1); slow = 0; seen = 0; } }
}
S.setLevel(+(new URLSearchParams(location.search).get('q') ?? (Math.min(innerWidth, innerHeight) < 600 ? 1 : 2))); fit(); panel(); go(cur, true); $('#loading').remove(); requestAnimationFrame(tick);
if (new URLSearchParams(location.search).has('debug')) window.lap = { STEPS, go, S, spread, allParts, bot, view, set: k => { tw = null; fly = null; spread(k); view(true); }, get cur() { return cur; } };
