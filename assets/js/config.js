/* =========================================================================
   CẤU HÌNH CHUNG CHO MỌI MÁY
   Mọi máy mở website là tự kết nối CSDL dùng chung, không cần cài đặt.
   - DB_URL : URL Web App Google Apps Script
   - DB_KEYS: mã truy cập của Khoa (khớp MA_TRUY_CAP trong Code.gs) – theo yêu cầu
              của Khoa, mọi máy mở link là dùng được, không cần nhập mã.
   Mật khẩu Admin (xóa / khóa ngày) KHÔNG để ở đây – máy chủ kiểm tra MA_ADMIN.
   ========================================================================= */
const SHARED_CONFIG = {
  DB_URL: 'https://script.google.com/macros/s/AKfycbxA_iHIGvun4QcjjN9EtYJsPSgOcR4rons5DPdlEoH3aoBk8Mky8kRBReoVNtFLIYZj/exec',
  DB_KEYS: ['10102024', '10102024 Khoa', '10102024Khoa']   // mã truy cập của Khoa (thử lần lượt)
};
