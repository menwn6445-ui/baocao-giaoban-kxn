/**
 * Google Apps Script – Backend đồng bộ nhiều máy trạm cho
 * "Báo cáo giao ban Khoa Xét nghiệm – BV Nhi Hà Nội" (BM02.QTQL.KXN.01 v2.2)
 *
 * Cách triển khai:
 *  1. Tạo Google Sheet mới → Tiện ích mở rộng → Apps Script → dán toàn bộ file này.
 *  2. Triển khai → Tùy chọn triển khai mới → Loại: Ứng dụng web
 *       - Thực thi dưới dạng: Tôi
 *       - Người có quyền truy cập: Bất kỳ ai trong tổ chức (khuyến nghị) hoặc Bất kỳ ai
 *  3. Sao chép URL dạng https://script.google.com/macros/s/.../exec
 *     → dán vào mục Cài đặt › Đồng bộ Google Sheets trên website.
 *
 * Dữ liệu lưu ở trang tính "DB_GiaoBan": mỗi dòng = 1 ngày × 1 mục (tab1..tab6),
 * nên nhiều máy nhập các mục khác nhau cùng ngày không ghi đè lẫn nhau.
 */
const SHEET_NAME = 'DB_GiaoBan';
const VALID_TABS = ['tab1', 'tab2', 'tab3', 'tab4', 'tab5', 'tab6', 'tab7'];

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['Ngay', 'Tab', 'DuLieu_JSON', 'CapNhatLuc']);
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@');
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** GET ?ngay=YYYY-MM-DD → { ok, data: { tab1: {...}, ... } } */
function doGet(e) {
  const ngay = (e && e.parameter && e.parameter.ngay) || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return json_({ ok: false, error: 'Thiếu hoặc sai tham số ngay' });
  const values = getSheet_().getDataRange().getValues();
  const data = {};
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]) === ngay && VALID_TABS.indexOf(values[i][1]) >= 0) {
      try { data[values[i][1]] = JSON.parse(values[i][2]); } catch (err) { /* bỏ qua dòng lỗi */ }
    }
  }
  return json_({ ok: true, ngay: ngay, data: data });
}

/** POST body (text/plain JSON): { ngay, tab, data } → ghi đè đúng 1 dòng (ngày × mục) */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.ngay) || VALID_TABS.indexOf(body.tab) < 0) {
      return json_({ ok: false, error: 'Dữ liệu không hợp lệ' });
    }
    const sh = getSheet_();
    const values = sh.getDataRange().getValues();
    const payload = JSON.stringify(body.data);
    const now = new Date();
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]) === body.ngay && values[i][1] === body.tab) {
        sh.getRange(i + 1, 3, 1, 2).setValues([[payload, now]]);
        return json_({ ok: true, updated: true });
      }
    }
    sh.appendRow([body.ngay, body.tab, payload, now]);
    return json_({ ok: true, created: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
