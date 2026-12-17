# Hướng dẫn triển khai – dùng chung trên mọi máy tính

Mục tiêu: mọi máy tính của Khoa mở cùng một địa chỉ website, cùng đọc / ghi **một cơ sở dữ liệu chung**.

| Thành phần | Dùng gì | Chi phí |
|---|---|---|
| Website | **Link chính thức: https://giaoban-kxn.menwn2411.workers.dev/** (Cloudflare Workers, nối GitHub – tự cập nhật mỗi lần đẩy mã lên main). Dự phòng: GitHub Pages https://menwn6445-ui.github.io/baocao-giaoban-kxn/. Netlify cũ ngừng cập nhật từ 16/12/2026 | Miễn phí |
| Cơ sở dữ liệu | 1 Google Sheet + Google Apps Script (file [`apps-script/Code.gs`](apps-script/Code.gs)) | Miễn phí |

Người quản trị làm 1 lần (khoảng 10 phút). Các máy khác chỉ cần nhập mã truy cập.

---

## Bước 1. Tạo cơ sở dữ liệu (Google Sheet)

1. Đăng nhập **tài khoản Google của Khoa**. Nên dùng một tài khoản chung của Khoa, không dùng tài khoản cá nhân.
2. Vào https://sheets.new để tạo Google Sheet mới, đặt tên **“CSDL Giao ban KXN”**.
3. Menu **Tiện ích mở rộng › Apps Script**.
4. Xóa toàn bộ nội dung mặc định, rồi dán toàn bộ file [`apps-script/Code.gs`](apps-script/Code.gs).
5. Sửa 2 dòng sau:
   ```js
   const MA_TRUY_CAP = 'doi-ma-nay';    // mã cho nhân viên nhập liệu
   const MA_ADMIN = 'doi-ma-admin';     // mã Admin CSDL (khóa / mở khóa ngày)
   ```
6. Bấm 💾 **Lưu dự án**.

## Bước 2. Triển khai Web App

1. Bấm **Triển khai › Tùy chọn triển khai mới**.
2. Bấm ⚙ cạnh “Chọn loại”, chọn **Ứng dụng web**.
   - **Thực thi dưới dạng:** Tôi
   - **Người có quyền truy cập:** Bất kỳ ai

   Website chạy trên trình duyệt nên cần quyền “Bất kỳ ai”. Dữ liệu vẫn được bảo vệ bằng **Mã truy cập**.
3. Bấm **Triển khai** và cấp quyền cho tài khoản Khoa: Xem lại quyền › chọn tài khoản › Nâng cao › Đi tới… › Cho phép.
4. Sao chép **URL ứng dụng web**. URL có dạng `https://script.google.com/macros/s/AKfycb…/exec`.

## Bước 3. Cho mọi máy tự kết nối

Chọn **một** trong hai cách:

- **Cách A – khuyến nghị (cấu hình 1 lần cho tất cả):**
  1. Trên GitHub mở file [`assets/js/config.js`](assets/js/config.js) và bấm ✏️.
  2. Dán URL vào:
     ```js
     DB_URL: 'https://script.google.com/macros/s/AKfycb…/exec'
     ```
  3. Bấm **Commit changes**. Sau khoảng 1–2 phút website tự cập nhật trên mọi máy.
- **Cách B:** trên từng máy, vào **Cài đặt CSDL** và dán URL vào ô “URL Web App”.

> ⚠️ **Không** ghi mã truy cập vào `config.js`, vì repo này công khai.

## Bước 4. Trên mỗi máy tính

1. Mở website bằng Chrome hoặc Edge.
   - Nên tạo lối tắt trên màn hình: Chrome › ⋮ › *Truyền, lưu và chia sẻ › Tạo lối tắt*.
2. Vào **⚙️ Cài đặt CSDL**, nhập **mật khẩu quản trị** để mở khóa, nhập **Mã truy cập**, bấm **Lưu & kiểm tra kết nối**.
3. Thấy **“● Đã kết nối CSDL chung”** là xong.

Nếu trước đây đã nhập số liệu thật trên một máy (chưa có CSDL): tại máy đó bấm **⬆ Đẩy toàn bộ dữ liệu máy này lên CSDL**. Dữ liệu mẫu không bị đẩy lên.

---

## Cách dùng hằng ngày

- Nhập liệu theo 3 bước:
  - **I–II.** Hành chính – Mẫu ngoại viện
  - **III–IV.** Kỹ thuật – Số liệu XN
  - **IV.3** Ca bệnh đặc biệt
- Website **tự động lưu lên CSDL chung** khoảng 2 giây sau khi ngừng gõ, không cần bấm Lưu. Ô trạng thái:
  - màu cam “Đang chờ tự lưu…” khi đang có thay đổi;
  - màu xanh “Đã tự lưu CSDL chung ✓ hh:mm” khi đã lưu xong.
  - Nút **💾 Lưu** / Ctrl+S vẫn dùng được để lưu ngay.
- Mất mạng: thay đổi giữ trên máy, cứ 15 giây tự thử lưu lại. Đang mở form thì cứ 30 giây tự tải số liệu máy khác vừa nhập.
- Nhiều máy có thể nhập **các bước khác nhau trong cùng ngày**. Mỗi mục lưu riêng nên không ghi đè lên nhau. Khi bấm Lưu, website lấy bản mới nhất trên CSDL trước rồi chỉ gửi các mục máy đó đã sửa.
- **Xem lại các ngày:** lịch tháng và danh sách báo cáo. Mỗi ngày có nút 📄 Xem (bản in), ✏️ Sửa, ▶ Trình chiếu. Ngày chưa lưu có nút “● Chưa lưu – Lưu”.
- Khi quay lại cửa sổ trình duyệt, website tự tải số liệu mới các máy khác vừa lưu. Có thể bấm **↻ Tải lại dữ liệu từ CSDL** trong Cài đặt CSDL.

## Khóa ngày báo cáo (Admin CSDL)

- Trong Apps Script có 2 mã:
  - `MA_TRUY_CAP`: nhân viên nhập liệu.
  - `MA_ADMIN`: **chỉ người được quyền khóa ngày và xóa ngày**.
- Máy của Admin: vào **Cài đặt CSDL**, nhập thêm **Mã Admin CSDL**, bấm **Lưu & kiểm tra kết nối**. Thông báo phải có chữ “quyền Admin CSDL ✓”.
- Admin khóa / mở khóa bằng một trong hai cách:
  - nút **🔒 Khóa ngày này** ở đầu trang Nhập liệu;
  - nút 🔒 / 🔓 trong danh sách **Xem lại các ngày**.
- Ngày đã khóa:
  - mọi máy vẫn xem được báo cáo (Nhập liệu, Form in, Trình chiếu), có biểu tượng **🔒 Đã khóa**;
  - không ai thêm, sửa hay xóa được ngày đó.
  - Việc chặn thực hiện **ngay trên máy chủ**, nên form đã mở từ trước khi khóa bấm Lưu cũng bị từ chối. Thay đổi chưa lưu của ngày đó sẽ không được ghi.
- Danh sách ngày đã khóa nằm ở trang tính `KhoaNgay` trong Google Sheet.

## Cấu hình sẵn cho mọi máy

- `assets/js/config.js` có sẵn URL Web App và Mã truy cập của Khoa. Mọi máy chỉ cần mở link là nhập và lưu được dữ liệu, không cần vào Cài đặt.
- Trong `Code.gs`: `MA_TRUY_CAP = '10102024'` (đã điền sẵn); tự sửa `MA_ADMIN` thành mật khẩu Admin (mật khẩu xóa dữ liệu, khóa ngày, lưu cấu hình mùa dịch). Không ghi mật khẩu Admin vào repo.
- Lưu ý: repo công khai nên ai có link website đều đọc / ghi được CSDL (Khoa đã chấp nhận). Chỉ phát link trong nội bộ.

## Mùa dịch theo giai đoạn (Admin)

- Cài đặt CSDL › **Mùa dịch theo giai đoạn**: thêm giai đoạn (Từ tháng – Đến tháng), tick tác nhân (Cúm A, Cúm B, RSV, Rota…, thêm tác nhân khác được).
- Bấm **Lưu cấu hình** và nhập mật khẩu Admin. Cấu hình lưu ở trang tính `CauHinh`, áp dụng cho mọi máy.
- Ngày trong giai đoạn hiển thị mặc định các tác nhân đã chọn; ngày đã nhập số mùa dịch giữ nguyên. Ngoài các giai đoạn: chỉ Cúm A.

## Xóa dữ liệu ngày (Admin CSDL)

- Vào **Xem lại các ngày**, tick ô ☐ đầu dòng các ngày cần xóa (ô đầu bảng = chọn cả tháng), bấm **🗑 Xóa các ngày đã chọn**.
- Nhập **người thực hiện** và **mật khẩu Admin CSDL** (chính là `MA_ADMIN` trong Apps Script). Sai mật khẩu thì không xóa.
- Máy chủ kiểm tra lại mật khẩu Admin ở từng lệnh xóa. Ngày đã khóa 🔒 không xóa được (mở khóa trước).
- Nút **Xóa báo cáo ngày đang chọn** trong Cài đặt cũng yêu cầu mật khẩu Admin.
- Cần dán lại `Code.gs` bản mới và triển khai **Phiên bản mới** thì chức năng này mới có hiệu lực (xem dưới).

## Gửi mẫu đi theo nhóm (II.2)

- 03 nhóm: **Gửi tư nhân**, **Gửi Viện HHTM TW**, **Gửi BV Hà Đông**. Mỗi dòng: Tên XN – Số lượng – Đã trả KQ (Còn chờ tự tính) – Ghi chú.
- Tên XN đã dùng trước đây hiện sẵn trong danh sách gợi ý và thành nút “+ tên XN” để thêm nhanh; nút **✓ đủ** điền số đã trả = số lượng.
- Tổng theo nhóm và tổng toàn mục tự cộng; dòng còn chờ KQ đưa vào việc cần theo dõi ở Tổng quan.
- Dữ liệu “Gửi mẫu đi” bản cũ được tự chuyển sang nhóm (bản gốc vẫn giữ trong dữ liệu).

## Ca bệnh đặc biệt (IV.3)

- Mỗi ca: Khoa – SID – Tên – Chẩn đoán; bảng theo tổ (HH – TM, + Truyền máu, HS – MD, Vi sinh, ĐN DT – SHPT, GPB) gồm 2 cột: **KQ của ngày gần nhất** | **Ca tua trực báo cáo**.
- Cột “KQ của ngày gần nhất” tự lấy theo SID (không có SID thì theo tên) từ báo cáo trước gần nhất có nội dung của tổ đó, ghi kèm ngày; chỉ để xem, không sửa.
- Ngày mới: nút “↪ Chuyển sang hôm nay” thêm các ca của ngày trước (Khoa, SID, Tên, Chẩn đoán; kết quả để tua trực nhập mới) và các mẫu Nuôi cấy / KSĐ còn đang theo dõi.
- Vi sinh: nút **+ Nuôi cấy** / **+ KSĐ** – ghi mẫu (VD: NTA) và ngày cấy; mỗi ngày ghi tiến trình (N1/5 … N5/5, quá 05 ngày cảnh báo đỏ). Mẫu tự chuyển sang ngày sau tới khi nhập KQ (tên vi khuẩn / KQ KSĐ) hoặc bấm **Đã trả**. Ô tiến trình viền vàng khi hôm nay chưa ghi.
- Bản in chỉ in phần “Ca tua trực báo cáo”; cột “KQ của ngày gần nhất” chỉ hiện trên màn hình nhập và trình chiếu.

## Font chữ

- Ứng dụng và trình chiếu: **Aptos Narrow** (nội dung), **Aptos Display** (tiêu đề). Bản in ISO: **Times New Roman**.
- Aptos có sẵn trên Windows 11 / Microsoft 365. Máy chưa có Aptos sẽ tự dùng Segoe UI / Arial thay thế.

## Chống ghi đè dữ liệu khi nhiều máy cùng nhập

- **Trên trang (tự động):** trước khi lưu, trang tải bản mới nhất trên CSDL. Nếu máy khác vừa lưu cùng ngày, trang **gộp** hai bản (ca bệnh, mẫu nuôi cấy gộp theo từng ca; người trực theo từng ô; số liệu theo từng ô) rồi mới lưu. Máy đang trống không bao giờ ghi đè lên dữ liệu đã có.
- **Trên Apps Script (cần cập nhật 1 lần):** dán lại toàn bộ `apps-script/Code.gs` mới → giữ nguyên dòng `MA_TRUY_CAP`, `MA_ADMIN` của Khoa → **Triển khai → Quản lý triển khai → ✏ Chỉnh sửa → Phiên bản: Phiên bản mới → Triển khai** (giữ nguyên URL). Sau khi cập nhật:
  - máy chủ từ chối bản lưu dựa trên phiên bản cũ (máy đó tự tải lại, gộp, gửi lại);
  - mỗi lần một mục bị ghi, bản cũ được chép vào trang tính **LichSu** (Ngày, Tab, dữ liệu cũ, thời điểm) để khôi phục khi cần.
- **Sao lưu trên máy:** Cài đặt CSDL → *Bản sao lưu tự động trên máy này* → Khôi phục.

## Bảo mật và lưu trữ

- Báo cáo có **tên / SID người bệnh**, vì vậy:
  - chỉ phát mã truy cập cho nhân viên Khoa;
  - **không chia sẻ** Google Sheet cho người ngoài.
- **Đổi mã truy cập** (khi có nhân sự nghỉ, lộ mã…):
  1. Sửa `MA_TRUY_CAP` trong Apps Script.
  2. Vào **Triển khai › Quản lý triển khai › ✏️ Chỉnh sửa › Phiên bản: Phiên bản mới › Triển khai**. URL giữ nguyên.
  3. Nhập mã mới trên các máy.
- **Lịch sử dữ liệu:**
  - Google Sheet tự lưu lịch sử phiên bản (*Tệp › Nhật ký phiên bản*).
  - Trang tính `DB_GiaoBan` có cột thời gian cập nhật và người lập.
- **Khi sửa file `Code.gs`:** phải tạo **Phiên bản mới** như bước đổi mã ở trên thì mới có hiệu lực.

## Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| “Sai mã truy cập” | Kiểm tra mã nhập trên máy có trùng `MA_TRUY_CAP` không (phân biệt hoa/thường) |
| “Không kết nối được CSDL” | Kiểm tra Internet. Kiểm tra URL có đuôi `/exec`. Kiểm tra quyền truy cập Web App là “Bất kỳ ai” |
| Sửa Code.gs nhưng không có tác dụng | Chưa triển khai **Phiên bản mới** |
| Mất mạng khi đang nhập | Dữ liệu vẫn giữ nháp trên máy. Có mạng lại thì bấm 💾 Lưu |
| Muốn website chạy trong mạng nội bộ (không qua GitHub) | Chép toàn bộ thư mục lên máy chủ web nội bộ (IIS / nginx / `python3 -m http.server`). CSDL Google Sheet vẫn dùng như trên (máy cần ra được Internet tới `script.google.com`) |

## Lấy lại dữ liệu tại thời điểm cụ thể (Admin)

Cài đặt CSDL (nhập mật khẩu Admin) → mục **4. Lấy lại dữ liệu tại thời điểm cụ thể**:

1. Chọn **Ngày báo cáo** và **Thời điểm** (ví dụ 17/12 lúc 07:30 – trước khi dữ liệu bị mất).
2. Bấm **Xem dữ liệu tại thời điểm này** → nhập người thực hiện + mật khẩu Admin.
3. Bảng hiện từng mục (I. Hành chính, II…, IV.3 Ca bệnh) với bản đang có lúc đó; có thể chọn bản khác trong danh sách.
4. Tích các mục cần lấy lại → **Khôi phục**. Bản đang có vẫn được chép vào LichSu, khôi phục nhầm thì làm lại được.

Nguồn dữ liệu: trang tính **LichSu** (cần Code.gs bản mới – lệnh `history` / `restore`, chỉ Admin) và bản sao lưu tự động trên máy đang dùng.
Lịch sử bắt đầu ghi từ khi cập nhật Code.gs; dữ liệu trước đó lấy từ Lịch sử phiên bản của Google Sheets.

## IV.3 – Tên XN, sao chép ca hôm trước, ngừng theo dõi

- Cột **Tổ / Tên XN**: gõ tên XN vào ô “+ Tên XN” dưới tên tổ rồi Enter (nhiều tên cách nhau dấu phẩy) → **mỗi XN thành 1 hàng** dưới tổ: cột “KQ của ngày gần nhất” tự hiện giá trị XN đó của ngày trước (theo SID + tên XN), cột “Ca tua trực báo cáo” ghi giá trị hôm nay. Bấm ✕ để bỏ hàng XN. Sao chép sang ngày sau giữ tên XN, giá trị để trống.
- **📋 Sao chép ca bệnh hôm trước**: chọn các ca của ngày gần nhất cần theo dõi tiếp (sao chép hành chính, tên XN, Nuôi cấy/KSĐ còn theo dõi).
- **⏹ Ngừng theo dõi**: ca vẫn có trong báo cáo hôm nay nhưng không tự chuyển / không được chọn sẵn khi sao chép sang ngày sau. **✕** xóa ca khỏi ngày đang nhập.

## Khóa ngày báo cáo (không cho sửa / xóa)

Trang Nhập liệu → khung trên cùng → **🔒 Khóa ngày này (Admin)** → nhập người khóa + mật khẩu Admin CSDL.
Sau khi khóa: mọi máy thấy ô nhập **xám**, ẩn nút thêm / xóa, nút Lưu bị tắt; máy chủ cũng chặn mọi lệnh ghi / xóa ngày đó.
Mở lại: **🔓 Mở khóa (Admin)**. Có thể khóa / mở từng ngày ở trang **Xem lại các ngày** (nút 🔒 / 🔓 cuối mỗi dòng).
