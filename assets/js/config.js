/* =========================================================================
   CẤU HÌNH CHUNG CHO MỌI MÁY
   Mọi máy mở website là tự kết nối CSDL dùng chung, không cần cài đặt.
   - DB_URL : URL Web App Google Apps Script
   - DB_KEYS: (để trống) mã truy cập nhập trên từng máy.
   Mật khẩu Admin (xóa / khóa ngày) KHÔNG để ở đây – máy chủ kiểm tra MA_ADMIN.
   ========================================================================= */
const SHARED_CONFIG = {
  DB_URL: 'https://script.google.com/macros/s/AKfycbxA_iHIGvun4QcjjN9EtYJsPSgOcR4rons5DPdlEoH3aoBk8Mky8kRBReoVNtFLIYZj/exec',
  DB_KEYS: []   // mã truy cập KHÔNG ghi vào repo công khai – nhập 1 lần ở Cài đặt CSDL
};
