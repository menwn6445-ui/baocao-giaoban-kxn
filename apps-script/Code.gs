/**
 * Google Apps Script – CƠ SỞ DỮ LIỆU DÙNG CHUNG cho
 * "Báo cáo giao ban Khoa Xét nghiệm – BV Nhi Hà Nội" (BM02.QTQL.KXN.01)
 *
 * Mọi máy tính mở website đều đọc / ghi chung vào 1 Google Sheet này.
 * Hướng dẫn chi tiết: xem file HUONG-DAN-TRIEN-KHAI.md trong repo.
 *
 * Tóm tắt:
 *  1. Tạo Google Sheet mới (bằng tài khoản Google của Khoa) → Tiện ích mở rộng → Apps Script
 *     → xóa nội dung mặc định, dán toàn bộ file này.
 *  2. Sửa MA_TRUY_CAP bên dưới thành mã bí mật của Khoa (chỉ phát cho nhân viên Khoa).
 *  3. Triển khai → Tùy chọn triển khai mới → Loại: Ứng dụng web
 *       - Thực thi dưới dạng: Tôi
 *       - Người có quyền truy cập: Bất kỳ ai
 *  4. Sao chép URL dạng https://script.google.com/macros/s/.../exec
 *     → dán vào website: Cài đặt CSDL › URL Web App (+ nhập Mã truy cập).
 *
 * Trang tính "KhoaNgay": các ngày Admin CSDL đã khóa (máy chủ chặn mọi thao tác ghi / xóa ngày đó).
 * Dữ liệu lưu ở trang tính "DB_GiaoBan": mỗi dòng = 1 ngày × 1 mục (tab1..tab5),
 * nên nhiều máy nhập các mục khác nhau trong cùng ngày không ghi đè lẫn nhau.
 * Trang tính "LichSu": bản cũ của mỗi mục trước khi bị ghi (khôi phục khi cần).
 * Chống ghi đè: máy gửi mã băm bản nó dựa vào; CSDL đã đổi → từ chối, máy tự gộp rồi gửi lại.
 * Khi sửa code này, cần Triển khai → Quản lý triển khai → Chỉnh sửa → Phiên bản mới.
 */
const MA_TRUY_CAP = '10102024';     // mã truy cập của Khoa (khớp DB_KEYS trong assets/js/config.js)
const MA_ADMIN = 'doi-ma-admin';    // ← ĐỔI thành mã Admin CSDL (chỉ người được quyền KHÓA / MỞ KHÓA ngày báo cáo)
const SHEET_NAME = 'DB_GiaoBan';
const LOCK_SHEET = 'KhoaNgay';
const VALID_TABS = ['tab1', 'tab2', 'tab3', 'tab4', 'tab5'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['Ngay', 'Tab', 'DuLieu_JSON', 'CapNhatLuc', 'NguoiLap']);
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@');
  }
  return sh;
}

function getLockSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(LOCK_SHEET);
  if (!sh) {
    sh = ss.insertSheet(LOCK_SHEET);
    sh.appendRow(['Ngay', 'KhoaLuc', 'NguoiKhoa']);
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@');
  }
  return sh;
}

/* { 'YYYY-MM-DD': { at, by } } các ngày đã khóa */
function readLocks_() {
  const values = getLockSheet_().getDataRange().getValues();
  const out = {};
  for (let i = 1; i < values.length; i++) {
    const d = dateCell_(values[i][0]);
    if (DATE_RE.test(d)) out[d] = { at: values[i][1] instanceof Date ? values[i][1].toISOString() : String(values[i][1] || ''), by: String(values[i][2] || '') };
  }
  return out;
}

/* Cấu hình dùng chung (mùa dịch theo giai đoạn…) – trang tính CauHinh: Khoa | GiaTri_JSON | CapNhatLuc | NguoiSua */
function getCfgSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('CauHinh');
  if (!sh) { sh = ss.insertSheet('CauHinh'); sh.appendRow(['Khoa', 'GiaTri_JSON', 'CapNhatLuc', 'NguoiSua']); sh.setFrozenRows(1); }
  return sh;
}
function readCfg_() {
  const v = getCfgSheet_().getDataRange().getValues(), out = {};
  for (let i = 1; i < v.length; i++) { try { out[String(v[i][0])] = JSON.parse(v[i][1]); } catch (err) { /* bỏ qua */ } }
  return out;
}
function writeCfg_(key, val, nguoi) {
  const sh = getCfgSheet_(), v = sh.getDataRange().getValues();
  for (let i = v.length - 1; i >= 1; i--) if (String(v[i][0]) === key) sh.deleteRow(i + 1);
  sh.appendRow([key, JSON.stringify(val), new Date(), String(nguoi || 'Admin CSDL')]);
}

function isAdmin_(k) {
  return MA_ADMIN !== 'doi-ma-admin' && String(k || '') === MA_ADMIN;
}

/* Mã băm chuỗi – trùng khớp hashStr() trong assets/js/db.js */
function hash_(s) {
  let h = 5381;
  s = String(s || '');
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}
/* Trang tính "LichSu": mỗi lần một mục bị ghi, bản cũ được chép vào đây */
function getHistSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('LichSu');
  if (!sh) {
    sh = ss.insertSheet('LichSu');
    sh.appendRow(['Ngay', 'Tab', 'DuLieu_JSON_cu', 'CapNhatLuc_cu', 'NguoiLap_cu', 'BiThayLuc']);
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@');
  }
  return sh;
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function checkKey_(key) {
  return String(key || '') === MA_TRUY_CAP;
}

/* Ô ngày có thể bị Sheets tự đổi sang kiểu Date → chuẩn hóa về YYYY-MM-DD */
function dateCell_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(v);
}

/**
 * GET ?key=...&action=ping                     → kiểm tra kết nối
 * GET ?key=...&action=range&from=YYYY-MM-DD&to=YYYY-MM-DD
 *     → { ok, reports: { 'YYYY-MM-DD': { tab1: {...}, ... } }, updated: { 'YYYY-MM-DD': ISO } }
 */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!checkKey_(p.key)) return json_({ ok: false, error: 'Sai mã truy cập' });
  if (p.action === 'ping') return json_({ ok: true, sheet: SpreadsheetApp.getActiveSpreadsheet().getName(), admin: isAdmin_(p.adminKey) });
  if (p.action === 'history') return json_(readHistory_(p));

  const from = DATE_RE.test(p.from || '') ? p.from : (DATE_RE.test(p.ngay || '') ? p.ngay : '');
  const to = DATE_RE.test(p.to || '') ? p.to : from;
  if (!from) return json_({ ok: false, error: 'Thiếu tham số from / to' });

  const values = getSheet_().getDataRange().getValues();
  const reports = {}, updated = {};
  for (let i = 1; i < values.length; i++) {
    const d = dateCell_(values[i][0]);
    const tab = values[i][1];
    if (d < from || d > to || VALID_TABS.indexOf(tab) < 0) continue;
    try {
      (reports[d] = reports[d] || {})[tab] = JSON.parse(values[i][2]);
      const t = values[i][3] instanceof Date ? values[i][3].toISOString() : String(values[i][3] || '');
      if (!updated[d] || t > updated[d]) updated[d] = t;
    } catch (err) { /* bỏ qua dòng lỗi */ }
  }
  const allLocks = readLocks_(), locks = {};
  Object.keys(allLocks).forEach(function (d) { if (d >= from && d <= to) locks[d] = allLocks[d]; });
  return json_({ ok: true, from: from, to: to, reports: reports, updated: updated, locks: locks, cfg: readCfg_() });
}

/* Lịch sử các phiên bản của 1 khoảng ngày (chỉ Admin CSDL) – dùng cho "Khôi phục theo thời điểm":
   cur: bản hiện tại; hist: các bản cũ (at = lúc bản đó được lưu, replacedAt = lúc bị thay) */
function readHistory_(p) {
  if (!isAdmin_(p.adminKey)) return { ok: false, error: 'Không có quyền Admin CSDL – sai mật khẩu Admin' };
  const from = DATE_RE.test(p.from || '') ? p.from : '';
  const to = DATE_RE.test(p.to || '') ? p.to : from;
  if (!from) return { ok: false, error: 'Thiếu tham số from / to' };
  const iso = function (v) { return v instanceof Date ? v.toISOString() : String(v || ''); };
  const rows = function (sh, cols) {
    const v = sh.getDataRange().getValues(), out = [];
    for (let i = 1; i < v.length; i++) {
      const d = dateCell_(v[i][0]);
      if (d < from || d > to || VALID_TABS.indexOf(v[i][1]) < 0) continue;
      let data;
      try { data = JSON.parse(v[i][2]); } catch (err) { continue; }
      const r = { ngay: d, tab: v[i][1], data: data, at: iso(v[i][3]), by: String(v[i][4] || '') };
      if (cols > 5) r.replacedAt = iso(v[i][5]);
      out.push(r);
    }
    return out;
  };
  return { ok: true, from: from, to: to, cur: rows(getSheet_(), 5), hist: rows(getHistSheet_(), 6) };
}

/**
 * POST (Content-Type text/plain, body JSON):
 *   { key, ngay, tabs: { tab1: {...}, ... }, nguoiLap }  → ghi các mục được gửi
 *   { key, ngay, action: 'delete', adminKey, nguoi }   → xóa toàn bộ báo cáo của ngày (chỉ Admin CSDL)
 *   { key, ngay, action: 'restore', adminKey, tabs, nguoiLap } → khôi phục các mục về bản cũ (chỉ Admin CSDL)
 * GET ?key=...&action=history&from=&to=&adminKey=   → lịch sử phiên bản (chỉ Admin CSDL)
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (!checkKey_(body.key)) return json_({ ok: false, error: 'Sai mã truy cập' });
    if (!DATE_RE.test(body.ngay || '')) return json_({ ok: false, error: 'Sai ngày' });

    /* Lưu cấu hình dùng chung: chỉ Admin CSDL */
    if (body.action === 'setcfg') {
      if (!isAdmin_(body.adminKey)) return json_({ ok: false, error: 'Không có quyền Admin CSDL – sai mật khẩu Admin' });
      const c = body.cfg || {};
      Object.keys(c).forEach(function (k) { if (k === 'dich') writeCfg_(k, c[k], body.nguoi); });
      return json_({ ok: true, cfg: readCfg_() });
    }

    /* Khóa / mở khóa ngày: chỉ Admin CSDL */
    if (body.action === 'lock' || body.action === 'unlock') {
      if (!isAdmin_(body.adminKey)) return json_({ ok: false, error: 'Không có quyền Admin CSDL' });
      const ls = getLockSheet_();
      const lv = ls.getDataRange().getValues();
      for (let i = lv.length - 1; i >= 1; i--) if (dateCell_(lv[i][0]) === body.ngay) ls.deleteRow(i + 1);
      if (body.action === 'lock') ls.appendRow([body.ngay, new Date(), String(body.nguoi || 'Admin CSDL')]);
      return json_({ ok: true, ngay: body.ngay, locked: body.action === 'lock', lock: readLocks_()[body.ngay] || null });
    }

    /* Ngày đã khóa: chặn mọi thao tác thêm / sửa / xóa */
    const lk = readLocks_()[body.ngay];
    if (lk) return json_({ ok: false, locked: true, lock: lk, error: 'Ngày ' + body.ngay + ' đã bị khóa – không thể thêm, sửa hoặc xóa' });

    const sh = getSheet_();
    const values = sh.getDataRange().getValues();

    if (body.action === 'delete') {
      if (!isAdmin_(body.adminKey)) return json_({ ok: false, error: 'Không có quyền Admin CSDL – sai mật khẩu Admin' });
      for (let i = values.length - 1; i >= 1; i--) {
        if (dateCell_(values[i][0]) === body.ngay) sh.deleteRow(i + 1);
      }
      return json_({ ok: true, deleted: body.ngay });
    }

    if (body.action === 'restore' && !isAdmin_(body.adminKey)) return json_({ ok: false, error: 'Không có quyền Admin CSDL – sai mật khẩu Admin' });
    const tabs = body.tabs || {};
    const now = new Date();
    const saved = [];
    const findRow_ = function (tab) {
      for (let i = 1; i < values.length; i++) if (dateCell_(values[i][0]) === body.ngay && values[i][1] === tab) return i;
      return -1;
    };
    /* CHỐNG GHI ĐÈ: máy gửi kèm mã băm bản CSDL mà nó dựa vào (bases).
       CSDL đã đổi so với bản đó (máy khác vừa lưu) → từ chối, máy gửi sẽ tải lại, gộp rồi gửi lại. */
    const bases = body.action === 'restore' ? null : (body.bases || null);
    /* Trang bản cũ (không gửi mã băm) → không cho ghi, tránh ghi đè mù dữ liệu máy khác */
    if (body.action !== 'restore' && !bases) return json_({ ok: false, outdated: true, error: 'Trang đang mở là BẢN CŨ – không lưu để tránh ghi đè. Hãy mở link https://giaoban-kxn.nhihn.workers.dev và tải lại trang (kéo xuống / Ctrl+F5).' });
    if (bases) {
      const conflict = Object.keys(tabs).filter(function (tab) {
        if (!Object.prototype.hasOwnProperty.call(bases, tab)) return true;   // thiếu mã băm của mục → coi như xung đột
        const i = findRow_(tab);
        return hash_(i > 0 ? String(values[i][2]) : '') !== String(bases[tab]);
      });
      if (conflict.length) return json_({ ok: false, conflict: true, tabs: conflict, error: 'Máy khác vừa lưu cùng mục – cần gộp lại' });
    }
    const hist = getHistSheet_();
    Object.keys(tabs).forEach(function (tab) {
      if (VALID_TABS.indexOf(tab) < 0) return;
      const payload = JSON.stringify(tabs[tab]);
      if (payload.length > 49000) throw new Error('Mục ' + tab + ' quá dài (giới hạn ô Google Sheets)');
      let row = -1;
      for (let i = 1; i < values.length; i++) {
        if (dateCell_(values[i][0]) === body.ngay && values[i][1] === tab) { row = i + 1; break; }
      }
      const rec = [body.ngay, tab, payload, now, String(body.nguoiLap || '')];
      /* Lịch sử: giữ bản cũ trước khi ghi (khôi phục được khi cần) */
      if (row > 0 && String(values[row - 1][2]) !== payload) hist.appendRow([body.ngay, tab, String(values[row - 1][2]), values[row - 1][3], String(values[row - 1][4] || ''), now]);
      if (row > 0) { sh.getRange(row, 1, 1, rec.length).setValues([rec]); values[row - 1] = rec; }
      else { sh.appendRow(rec); values.push(rec); }
      saved.push(tab);
    });
    return json_({ ok: true, saved: saved, at: now.toISOString() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
