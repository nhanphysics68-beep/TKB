# Xếp Thời Khóa Biểu — web tĩnh

Ứng dụng chạy hoàn toàn trong trình duyệt. Không cần server, không cần cài đặt.
Dữ liệu lưu trong `localStorage` của trình duyệt; chia sẻ bằng nút **Xuất/Nhập dữ liệu** (file JSON).

## Cấu trúc thư mục

```
WEB/
├── index.html          Khung trang: thanh trên, cột trái các bước, vùng nội dung
├── css/style.css       Toàn bộ giao diện
└── js/
    ├── store.js        Mô hình dữ liệu + lưu/đọc localStorage + xuất/nhập JSON
    ├── ui.js           Hàm dựng giao diện dùng chung (bảng, ô nhập, thông báo)
    ├── steps.js        Nội dung Bước 1 → Bước 7
    ├── solver.js       Thuật toán xếp lịch + kiểm tra dữ liệu
    ├── result.js       Xem kết quả, sửa tay, xuất CSV/HTML/PDF
    └── app.js          Điều hướng, gắn sự kiện các nút, khởi động
```

## Quy trình sử dụng

| Bước | Việc cần làm |
|---|---|
| 1 | Cấu hình chung: tên trường, năm học, số ngày/tuần, số tiết/buổi |
| 2 | Danh sách môn học (có nút *Nạp môn mẫu THCS*) |
| 3 | Danh sách tổ chuyên môn |
| 4 | Danh sách giáo viên (có nút nhập nhanh nhiều dòng) |
| 4.1 | Tiết bận của giáo viên — bấm ô để bật/tắt |
| 5 | Danh sách khối + Khung chương trình (số tiết mỗi môn/tuần) |
| 6 | Danh sách lớp, gán lớp vào khối |
| 7 | Phân công giảng dạy: GV — Môn — Lớp — Số tiết |
| → | **Kiểm tra dữ liệu** → **Xếp thời khóa biểu** → **Xem kết quả** |

## Các ràng buộc thuật toán xử lý

- Một lớp không học 2 môn cùng lúc (đảm bảo tuyệt đối do cách khởi tạo)
- Một giáo viên không dạy 2 lớp cùng lúc
- Không xếp vào tiết giáo viên đã đánh dấu Bận
- Số tiết liên tiếp tối đa của mỗi môn
- Số tiết tối đa của mỗi môn trong một ngày
- Môn ghim cố định (Chào cờ, Sinh hoạt lớp) — ô `Ghim cố định`, ví dụ `1-1`
- Hạn chế tiết trống xen giữa buổi học (ưu tiên mềm)

## Đưa lên mạng

### Netlify (nhanh nhất)
1. Vào https://app.netlify.com → **Add new site** → **Deploy manually**
2. Kéo thả nguyên thư mục `WEB` vào ô thả file
3. Netlify trả về địa chỉ dạng `https://ten-ngau-nhien.netlify.app`

### GitHub Pages
```bash
git init
git add .
git commit -m "Trang xep thoi khoa bieu"
git branch -M main
git remote add origin https://github.com/<tên-tài-khoản>/<tên-repo>.git
git push -u origin main
```
Sau đó vào repo → **Settings** → **Pages** → Source: `Deploy from a branch`,
Branch: `main` / `(root)` → **Save**. Chờ 1–2 phút.

## Lưu ý

- Dữ liệu nằm trong trình duyệt của từng máy. Đổi máy hoặc xóa cache là mất.
  **Hãy bấm Xuất dữ liệu để lưu file JSON dự phòng sau mỗi lần nhập nhiều.**
- Mở bằng `file://` một số trình duyệt chặn `localStorage`. Nếu gặp lỗi, hãy chạy qua
  một máy chủ tĩnh hoặc đưa lên Netlify.
"# TKB" 
"# TKB" 
