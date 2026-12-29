# Sa bàn 3D Khẩn cấp Y tế

Mô phỏng 3D sân thi đấu **Robotics for Good Youth Challenge 2026–2027 (Health Emergencies)**, dựng theo kích thước trong rulebook V11. Đây là bản mô phỏng không chính thức.

## Chạy

Trang tĩnh, không cần cài hay build. Vì dùng ES module nên phải mở qua máy chủ web:

```bash
python3 -m http.server 8000
```

rồi mở `http://localhost:8000`.

## Ba chế độ

- **Tự chạy**: hai robot tự làm cả hai nhiệm vụ trong 2 phút.
- **Tự lái**: WASD hoặc phím mũi tên để lái, Space để gắp, phím 1–7 để thả. Điện thoại có cần lái.
- **Xếp tay**: kéo quân bằng chuột hoặc ngón tay và xem điểm thay đổi. R hoặc chạm đúp để xoay thanh chắn, Ctrl+Z để hoàn tác.

Junior dùng vị trí cố định. Senior xáo ngẫu nhiên mẫu và bệnh nhân, hai sân giống nhau, và có điểm trừ.

## Mã nguồn

- `js/rules.js`: kích thước sân, vùng, luật tính điểm
- `js/field.js`: sân và quân
- `js/robot.js`: robot, tay gắp, chương trình tự động (`plan`)
- `js/world.js`, `js/textures.js`: ánh sáng, bàn, vật liệu, hậu kỳ
- `js/main.js`: trận đấu, giao diện, góc máy
- `vendor/three`: three.js r180 (giấy phép MIT)
