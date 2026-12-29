# Sa bàn 3D Khẩn cấp Y tế

Mô phỏng 3D sân thi đấu **Robotics for Good Youth Challenge 2026–2027 (Health Emergencies)**, dựng theo kích thước trong rulebook V11. Đây là bản mô phỏng không chính thức.

## Chạy

Trang tĩnh, không cần cài hay build. Vì dùng ES module nên phải mở qua máy chủ web:

```bash
python3 -m http.server 8000
```

rồi mở `http://localhost:8000`.

## Ba chế độ

- **Tự chạy**: hai robot VEX IQ giống nhau chạy hai phương án. Đội A làm đủ, đội B bỏ nhiệm vụ mẫu.
- **Tự lái**: WASD hoặc phím mũi tên để lái, mũi robot tự hút bệnh nhân, Space để gắp mẫu bằng tay sau, phím 1–7 để thả. Điện thoại có cần lái.
- **Xếp tay**: kéo quân bằng chuột hoặc ngón tay và xem điểm thay đổi. R hoặc chạm đúp để xoay thanh chắn, Ctrl+Z để hoàn tác.

Junior dùng vị trí cố định. Senior xáo ngẫu nhiên mẫu và bệnh nhân, hai sân giống nhau, và có điểm trừ.

## Robot VEX IQ

1 Brain, 6 motor, 2 van solenoid, 3 cảm biến quang, 1 cảm biến khoảng cách (12/12 cổng). Mâm xoay 12 ngăn phân loại bệnh nhân theo màu.

Mọi thông số nằm ở `SPEC` trong `js/robot.js`. Tốc độ motor, chu vi bánh và tầm cảm biến lấy từ VEX Knowledge Base. Tốc độ khi có tải, sai số góc và quãng đường, tỉ lệ đọc nhầm, hút trượt và gắp hụt là **giả định**, cần đo trên robot thật rồi sửa lại. Nút "Thử 100 trận" chạy lại với các số đó.

## Mã nguồn

- `js/rules.js`: kích thước sân, vùng, luật tính điểm
- `js/field.js`: sân và quân
- `js/robot.js`: robot VEX IQ, thông số, chương trình tự động (`plan`)
- `js/vexparts.js`: linh kiện VEX IQ
- `js/world.js`, `js/textures.js`: ánh sáng, bàn, vật liệu, hậu kỳ
- `js/main.js`: trận đấu, giao diện, góc máy
- `vendor/three`: three.js r180 (giấy phép MIT)
