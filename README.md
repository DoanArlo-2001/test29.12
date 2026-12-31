# Sa bàn 3D Khẩn cấp Y tế

Mô phỏng 3D sân thi đấu **Robotics for Good Youth Challenge 2026–2027 (Health Emergencies)**, dựng theo kích thước trong rulebook V11. Đây là bản mô phỏng không chính thức.

## Chạy

Trang tĩnh, không cần cài hay build. Vì dùng ES module nên phải mở qua máy chủ web:

```bash
python3 -m http.server 8000
```

rồi mở `http://localhost:8000`.

## Học đề

`hoc-de.html` chỉ có một sân, dành cho học sinh tìm hiểu đề: 5 bài học (các khu, mẫu, thanh chắn, bộ y tế, bệnh nhân), làm cả đề, lái robot hoặc xem robot tự chạy. Kéo quân, hoặc bấm quân rồi bấm nơi muốn đặt; điểm và lời giải thích hiện ngay. Mã ở `js/hoc-de.js`, dùng chung `rules.js`, `field.js`, `robot.js`, `world.js`.

## Bàn thử cảm biến

`cam-bien.html` mô phỏng 6 thiết bị thế hệ 2: công tắc va chạm, LED cảm ứng, quang học, khoảng cách, thị giác AI và quán tính trong Brain. Tầm đo và sai số lấy từ VEX Knowledge Base, tên lệnh Python đối chiếu với `api.vex.com/iq2/llms.txt`. Đây không phải trang chính thức của VEX.

## Hướng dẫn lắp

`lap-rap.html` dạy lắp robot theo 22 bước bằng chính mô hình 3D của sa bàn: linh kiện mới bay vào chỗ, có danh sách linh kiện, chi tiết tự làm, bảng cổng và mạch khí. Thiết kế chưa được lắp thử bằng đồ thật.

## Ba chế độ của sa bàn

- **Tự chạy**: hai robot VEX IQ giống nhau tự làm trọn bài trong 2 phút, mỗi robot có sai số ngẫu nhiên riêng.
- **Tự lái**: WASD hoặc phím mũi tên để lái, mũi robot tự hút và phân loại bệnh nhân, Space để hạ tay gắp mẫu, phím 1–7 để thả. Điện thoại có cần lái.
- **Xếp tay**: kéo quân bằng chuột hoặc ngón tay và xem điểm thay đổi. R hoặc chạm đúp để xoay thanh chắn, Ctrl+Z để hoàn tác.

Junior dùng vị trí cố định. Senior xáo ngẫu nhiên mẫu và bệnh nhân, hai sân giống nhau, và có điểm trừ.

## Robot VEX IQ

Xuất phát với đủ 10 bộ y tế và 2 thanh chắn trên robot, nằm trọn trong khu 480 × 280 mm. Chọn góc nhìn "Cơ cấu robot" để xem từng phần, "Nhìn xuyên" để thấy vách phân loại.

| Cơ cấu | Truyền động |
|---|---|
| Đế 4 bánh | 4 động cơ |
| Intake hai trục | 1 động cơ |
| Vách phân loại vào 3 ngăn, theo cảm biến màu | 1 động cơ |
| Tay gắp mang khung 3 ngàm, ôm phòng xét nghiệm | 1 động cơ + khí nén nhả mẫu |
| Đẩy 10 bộ y tế theo cặp | 1 xi lanh khí nén |
| Kẹp 2 thanh chắn, cửa 3 ngăn | khí nén, 3 van (6 mạch) |

Thêm 2 cảm biến quang là đủ 12/12 cổng của một Brain.

Mọi thông số nằm ở `SPEC` trong `js/robot.js`. Tốc độ motor, chu vi bánh và tầm cảm biến lấy từ VEX Knowledge Base. Tốc độ khi có tải, sai số góc và quãng đường, tỉ lệ đọc nhầm, hút trượt và gắp hụt là **giả định**, cần đo trên robot thật rồi sửa lại. Nút "Thử 100 trận" chạy lại với các số đó.

## Mã nguồn

- `js/rules.js`: kích thước sân, vùng, luật tính điểm
- `js/field.js`: sân và quân
- `js/robot.js`: robot VEX IQ, thông số, chương trình tự động (`plan`)
- `js/vexparts.js`: linh kiện VEX IQ (thanh dầm, bánh răng, bánh xe, motor, khí nén) dựng theo số đo VEX công bố
- `cam-bien.html`, `cam-bien.css`, `js/cam-bien/`: trang bàn thử cảm biến; `devices.js` cũng dùng cho robot
- `lap-rap.html`, `lap-rap.css`, `js/lap-rap.js`: hướng dẫn lắp; số bước của từng linh kiện gắn trong `build()` của `js/robot.js`
- `js/world.js`, `js/textures.js`: ánh sáng, bàn, vật liệu, hậu kỳ
- `js/main.js`: trận đấu, giao diện, góc máy
- `vendor/three`: three.js r180 (giấy phép MIT)

## Bàn học VEX IQ (`ban-hoc.html`)

Bàn 3D để học thiết bị điện tử và bộ khí nén VEX IQ thế hệ 2, gồm 24 bài từ dễ đến khó và một bàn tự do.

- Công cụ: quan sát, cắm dây vào 12 cổng, nối ống khí, điều khiển tay, đồ thị, sơ đồ khí.
- Lập trình bằng khối lệnh hoặc Python. Khối và mã là hai cách nhìn của cùng một chương trình.
- `js/ban-hoc/py.js` trình chạy Python thu nhỏ; `sim.js` mô phỏng thiết bị và lệnh VEX; `lessons.js` nội dung bài; `blocks.js` khối lệnh; `bench.js` mô hình 3D; `app.js` giao diện.
- Mở thẳng một bài bằng `#mã-bài`, ví dụ `ban-hoc.html#noiong`.
- Lưu lượng bơm, thể tích xi lanh và áp suất tối thiểu là giả định, nên áp suất chỉ hiện theo phần trăm.
