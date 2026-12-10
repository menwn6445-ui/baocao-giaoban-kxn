# Báo cáo giao ban Khoa Xét nghiệm – BV Nhi Hà Nội

Website nhập liệu, trình chiếu và lưu hồ sơ **báo cáo giao ban hàng ngày** theo biểu mẫu
**BM02.QTQL.KXN.01 (v2.2)** – hồ sơ chất lượng ISO 15189:2022.

Website tĩnh (HTML/CSS/JS thuần), không cần máy chủ hay cài đặt: mở `index.html` hoặc đăng lên GitHub Pages là chạy được.

## Tính năng

| Màn hình | Nội dung |
|---|---|
| **Tổng quan** | 5 chỉ số trong ngày (so với hôm trước), cảnh báo mẫu lỗi / thiết bị / kho máu, biểu đồ số lượng XN 14 ngày theo tổ, ca dương tính mùa dịch, tỉ lệ mẫu lỗi so với ngưỡng, cơ cấu theo tổ, hành chính / tua trực, kho máu, việc cần theo dõi |
| **Nhập báo cáo** | 5 mục: I. Hành chính – 1. Tua trực (tích chọn Trưởng tua = Người lập), 2. Văn bản đến · II. Mẫu lỗi tiền phân tích (theo lý do, kiểm tra tổng khớp) – Mẫu ngoại viện (Nhận mẫu về / Gửi mẫu đi, từng mẫu) · III. Tình hình nội kiểm theo tổ (Tình trạng TTB → Số lượt QC → Lượt vi phạm → Mô tả vi phạm → Nhận định, gồm cả Giải phẫu bệnh), Hạ tầng/CNTT, Kho máu theo thể tích túi · IV. Mùa dịch (dương/âm) – Số lượng XN theo tổ 06h→06h (tự chuyển trực 24h cuối tuần) · IV.3 Ca bệnh đặc biệt (chẩn đoán, cột cho từng tổ, chi tiết truyền máu) |
| **Form In lưu ISO** | Bản A4 theo mẫu biểu mẫu Word của Khoa: khung tên 3 cột (logo · Bệnh viện – Khoa / tên biểu mẫu · Mã tài liệu, Phiên bản, Ngày ban hành), Times New Roman, bảng có cột STT, ô kiểm □/☑, chữ ký Trưởng khoa – KTY trưởng khoa – Người lập, chân trang “Tài liệu được kiểm soát, lưu hành nội bộ”. In / Xuất PDF (Ctrl+P ở mọi màn hình đều in biểu mẫu này) |
| **Trình chiếu** | 11 slide 16:9 theo mẫu PowerPoint của Bệnh viện (bìa, 9 slide nội dung có logo và chân trang của viện, slide cảm ơn), màu chủ đạo #0B78B8 / #21B4C0. Phím ←/→, F toàn màn hình, bấm hoặc vuốt để chuyển; link trực tiếp `#chieu-YYYYMMDD` |
| **Lịch sử** | Lịch tháng có mức độ hoàn thành 5 mục từng ngày, bảng tổng hợp chỉ số tháng |
| **Cài đặt** | Ngưỡng cảnh báo (mẫu lỗi, kho máu KHC), ngày ban hành biểu mẫu, đồng bộ Google Sheets, xuất CSV Power BI (không chứa tên/SID người bệnh), sao lưu / khôi phục JSON |

## Lưu trữ dữ liệu và bảo mật

- Dữ liệu lưu trong **trình duyệt của từng máy** (localStorage). Nên **tải bản sao lưu JSON** định kỳ (Cài đặt › Sao lưu).
- Mục V chỉ nhập **mã BN / SID ẩn danh**, không ghi họ tên người bệnh. File CSV xuất cho Power BI không chứa thông tin định danh.
- Lần đầu mở, website tạo **dữ liệu mẫu 12 ngày** để xem thử. Xóa trong Cài đặt › “Xóa toàn bộ dữ liệu” trước khi dùng thật.

## Dùng chung nhiều máy trạm (Google Sheets)

1. Tạo Google Sheet → *Tiện ích mở rộng › Apps Script* → dán nội dung [`apps-script/Code.gs`](apps-script/Code.gs).
2. *Triển khai › Tùy chọn triển khai mới › Ứng dụng web*: thực thi dưới dạng **Tôi**, quyền truy cập **Bất kỳ ai trong tổ chức** (khuyến nghị).
3. Dán URL `https://script.google.com/macros/s/.../exec` vào *Cài đặt › Đồng bộ Google Sheets*.

Mỗi mục của mỗi ngày được lưu thành một dòng riêng trong trang tính `DB_GiaoBan`, nên nhiều máy nhập các mục khác nhau trong cùng một ngày không ghi đè lên nhau. Bấm “↻ Tải số từ Sheet về” để lấy số mới nhất.

## Triển khai

**GitHub Pages:** repo có sẵn workflow `.github/workflows/pages.yml`. Vào *Settings › Pages › Source: GitHub Actions*; mỗi lần push lên `main`, website tự cập nhật.
> GitHub Pages với repo **riêng tư** cần gói GitHub trả phí. Với gói miễn phí, chuyển repo sang công khai hoặc chạy trên máy chủ nội bộ.

**Chạy cục bộ / mạng nội bộ:** mở trực tiếp `index.html`, hoặc:

```bash
python3 -m http.server 8080
```

## Cấu trúc

```
index.html              Khung trang và 6 màn hình
assets/css/app.css      Giao diện, bản in A4, trình chiếu
assets/img/             Logo bệnh viện, hình nền slide (từ mẫu PowerPoint của viện)
assets/js/data.js       Mô hình dữ liệu, dữ liệu mẫu, tính chỉ số, lưu trữ
assets/js/charts.js     Biểu đồ SVG (không dùng thư viện ngoài)
assets/js/entry.js      Nhập liệu 5 mục
assets/js/dashboard.js  Tổng quan
assets/js/iso.js        Biểu mẫu in ISO
assets/js/slides.js     Trình chiếu 11 slide
assets/js/history.js    Lịch sử theo tháng
assets/js/settings.js   Cài đặt, CSV Power BI, sao lưu
assets/js/main.js       Điều hướng, tự lưu, đồng bộ Google Sheets
apps-script/Code.gs     Backend Google Apps Script
```

Dữ liệu dùng chung khóa localStorage `kxn_hnh_giaoban_v22_db` với bản HTML 1 file v2.2, nên số liệu đã nhập trên cùng trình duyệt và cùng địa chỉ trang vẫn đọc được.
