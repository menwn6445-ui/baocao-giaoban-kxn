# Báo cáo giao ban Khoa Xét nghiệm – BV Nhi Hà Nội

Website nhập liệu, trình chiếu và lưu hồ sơ **báo cáo giao ban hàng ngày** theo biểu mẫu
**BM02.QTQL.KXN.01 (v2.0)** – ban hành 20/12/2026 – hồ sơ chất lượng ISO 15189:2022.

**Link chính thức cho Khoa: https://giaobankxnbvn.netlify.app/** (dự phòng: https://menwn6445-ui.github.io/baocao-giaoban-kxn/)

Website tĩnh (HTML/CSS/JS thuần), không cần máy chủ hay cài đặt: mở `index.html` hoặc đăng lên GitHub Pages là chạy được.

## Tính năng

| Màn hình | Nội dung |
|---|---|
| **Nhập liệu** | 3 bước: **I–II** Hành chính (1. Tua trực – tích chọn Trưởng tua = Người lập, 2. Văn bản đến) – Mẫu ngoại viện (1. Nhận mẫu về, 2. Gửi mẫu đi theo 03 nhóm: Tư nhân / Viện HHTM TW / BV Hà Đông – Tên XN, số lượng, trả KQ, còn chờ tự tính) · **III–IV** Tình hình nội kiểm theo tổ (TTB → Mô tả vi phạm → Nhận định), Hạ tầng/CNTT, Kho máu – Mùa dịch, Số lượng XN theo phân nhóm (sửa tên / thêm được, 06h→06h, tự chuyển trực 24h cuối tuần) · **IV.3** Ca bệnh đặc biệt theo dõi liên tục qua các ngày (nhóm BN, nhóm XN, chỉ định – kết quả, Nuôi cấy / KSĐ theo dõi 05 ngày, kết thúc tiến trình / ca, lưu trữ và mở lại). Tự lưu nháp, nút **💾 Lưu** / Ctrl+S ghi lên CSDL chung |
| **Form In lưu ISO** | Bản A4 theo mẫu Word của Khoa, chữ ký Trưởng khoa; In / Xuất PDF |
| **Trình chiếu** | 10 slide 16:9 theo mẫu PowerPoint của Bệnh viện; link trực tiếp `#chieu-YYYYMMDD` |
| **Tổng quan** | Chỉ số trong ngày, biểu đồ XN 14 ngày theo tổ, mùa dịch, mẫu ngoại viện, kho máu, việc cần theo dõi |
| **Xem lại các ngày** | Lịch tháng + danh sách báo cáo: xem bản in, sửa, trình chiếu, trạng thái đã lưu / chưa lưu |
| **Cài đặt CSDL** | Kết nối CSDL dùng chung (URL + mã truy cập), hướng dẫn triển khai, sao lưu / khôi phục JSON |

## Cơ sở dữ liệu dùng chung

Mọi máy đọc / ghi chung một Google Sheet qua Google Apps Script ([`apps-script/Code.gs`](apps-script/Code.gs)), có mã truy cập.
Xem **[HUONG-DAN-TRIEN-KHAI.md](HUONG-DAN-TRIEN-KHAI.md)**.

- Mỗi mục (tab1..tab5) của mỗi ngày là một dòng trong trang tính `DB_GiaoBan` → nhiều máy nhập các mục khác nhau trong cùng ngày không ghi đè nhau.
- Chưa kết nối CSDL: dữ liệu chỉ lưu trong trình duyệt của máy đó (có dữ liệu mẫu 12 ngày để xem thử, không bao giờ được đẩy lên CSDL).

## Triển khai

**GitHub Pages:** repo có sẵn workflow `.github/workflows/pages.yml`. Vào *Settings › Pages › Source: GitHub Actions*; mỗi lần push lên `main`, website tự cập nhật.
> GitHub Pages với repo **riêng tư** cần gói GitHub trả phí. Với gói miễn phí, chuyển repo sang công khai hoặc chạy trên máy chủ nội bộ.

**Chạy cục bộ / mạng nội bộ:** mở trực tiếp `index.html`, hoặc:

```bash
python3 -m http.server 8080
```

## Cấu trúc

```
index.html              Khung trang và các màn hình
assets/css/app.css      Giao diện, bản in A4, trình chiếu
assets/img/             Logo bệnh viện, hình nền slide
assets/js/config.js     URL CSDL dùng chung cho mọi máy
assets/js/data.js       Mô hình dữ liệu, dữ liệu mẫu, tính chỉ số
assets/js/db.js         Lưu / tải CSDL dùng chung, trạng thái chưa lưu
assets/js/charts.js     Biểu đồ SVG
assets/js/entry.js      Nhập liệu 3 bước
assets/js/dashboard.js  Tổng quan
assets/js/iso.js        Biểu mẫu in ISO
assets/js/slides.js     Trình chiếu 10 slide
assets/js/history.js    Xem lại các ngày
assets/js/settings.js   Cài đặt CSDL, sao lưu
assets/js/main.js       Điều hướng, lưu nháp, nút Lưu
apps-script/Code.gs     Backend Google Apps Script (CSDL)
HUONG-DAN-TRIEN-KHAI.md Hướng dẫn triển khai dùng chung
```
