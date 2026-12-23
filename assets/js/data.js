/* =========================================================================
   DATA MODEL, SAMPLE DATA & STORAGE ENGINE
   BM02.QTQL.KXN.01 – Báo cáo giao ban Khoa Xét nghiệm – BV Nhi Hà Nội
   Cấu trúc 5 mục nhập:
     tab1  I.   Hành chính (1. Tua trực, 2. Văn bản đến)
     tab2  II.  Mẫu ngoại viện (Nhận mẫu về / Gửi mẫu đi)
     tab3  III. Báo cáo nhanh tình hình QLCL (Nội kiểm IQC, Hạ tầng, Kho máu)
     tab4  IV.  Báo cáo số liệu XN (1. Mùa dịch, 2. Số lượng XN)
     tab5  IV.3 Ca bệnh đặc biệt
   ========================================================================= */
const STORAGE_KEY_DB = 'kxn_hnh_giaoban_v3_db';
const STORAGE_KEY_CFG = 'kxn_hnh_giaoban_v22_cfg';

const FORM_CODE = 'BM02.QTQL.KXN.01';
const FORM_VERSION = 'v2.0';
const FORM_ISSUE_DATE = '2026-12-20';   // ngày ban hành biểu mẫu
const TAB_COUNT = 5;
const TAB_KEYS = ['tab1', 'tab2', 'tab3', 'tab4', 'tab5'];
/* Các bước nhập trên giao diện: gộp I–II, III–IV */
const STEPS = [
  { label: 'I – II. Hành chính – Mẫu ngoại viện', tabs: [1, 2] },
  { label: 'III – IV. QLCL – Số liệu XN', tabs: [3, 4] },
  { label: 'IV.3 Ca bệnh đặc biệt', tabs: [5] }
];
const STEP_COUNT = STEPS.length;
const stepOfTab = t => STEPS.findIndex(s => s.tabs.includes(t)) + 1;

/* Các tổ chuyên môn – dùng chung cho thiết bị, số lượng XN, ca bệnh đặc biệt */
const LAB_TEAMS = [
  { id: 'hhtm', name: 'Huyết học – Truyền máu', short: 'HH – TM', color: '#be123c' },
  { id: 'hsmd', name: 'Hóa sinh – Miễn dịch', short: 'HS – MD', color: '#0B78B8' },
  { id: 'vs', name: 'Vi sinh', short: 'Vi sinh', color: '#7c3aed' },
  { id: 'shpt', name: 'Đơn nguyên Di truyền – SHPT', short: 'ĐN DT – SHPT', color: '#d97706' },
  { id: 'gpb', name: 'Giải phẫu bệnh', short: 'GPB', color: '#21B4C0' }
];

/* Hướng dẫn xuất số liệu từ LIS cho từng tổ (hiện trên form nhập, không in) */
const LIS_GUIDE_SOLUU = 'LIS: Thống kê → tab Xuất báo cáo linh hoạt → Thống kê kết quả → NHN Sổ lưu → Lọc theo nhóm xét nghiệm';
const LIS_GUIDE_TONGHOP = 'LIS: Thống kê → tab Xuất báo cáo linh hoạt → Thống kê tổng hợp → NHN Thống kê số lượng xét nghiệm đã nhận mẫu → Chọn nhóm Xét nghiệm (VSĐB) + Tích chọn nhóm Thống kê gồm cả VSĐB';
const LIS_GUIDE = {
  hhtm: [LIS_GUIDE_SOLUU, '+ Huyết học: Huyết học + Huyết đồ', '+ Đông máu', '+ Truyền máu'],
  hsmd: [LIS_GUIDE_SOLUU, '+ Sinh hóa: Sinh hóa máu + Khí máu', '+ Miễn dịch: Miễn dịch + Miễn dịch 2', '+ Sinh hóa dịch', '+ Sinh hóa nước tiểu'],
  vs: [LIS_GUIDE_TONGHOP],
  shpt: [LIS_GUIDE_TONGHOP],
  gpb: [LIS_GUIDE_TONGHOP]
};
const TEAM_BY_ID = Object.fromEntries(LAB_TEAMS.map(t => [t.id, t]));

/* IV.2 – Phân nhóm mặc định (thêm / đổi tên / xóa được trên form; ngày mới kế thừa danh sách của ngày gần nhất).
   count:false = chỉ theo dõi, không cộng vào tổng xét nghiệm (VD: số lam / block GPB) */
const DEFAULT_XN_ROWS = [
  { id: 'hh_hh', team: 'hhtm', label: 'Huyết học' },
  { id: 'hh_dm', team: 'hhtm', label: 'Đông máu' },
  { id: 'hh_tm', team: 'hhtm', label: 'Truyền máu' },
  { id: 'hs_mau', team: 'hsmd', label: 'Hóa sinh máu' },
  { id: 'hs_dich', team: 'hsmd', label: 'Hóa sinh dịch' },
  { id: 'hs_nt', team: 'hsmd', label: 'Hóa sinh nước tiểu' },
  { id: 'hs_md', team: 'hsmd', label: 'Miễn dịch' },
  { id: 'vs_nc', team: 'vs', label: 'Vi sinh nuôi cấy' },
  { id: 'vs_ksd', team: 'vs', label: 'Vi sinh kháng sinh đồ' },
  { id: 'vs_test', team: 'vs', label: 'Vi sinh (test, nhuộm soi)' },
  { id: 'dt_poct', team: 'shpt', label: 'Panel POCT' },
  { id: 'dt_10h', team: 'shpt', label: 'Mẻ 10h' },
  { id: 'dt_8h', team: 'shpt', label: 'Mẻ 8h' },
  { id: 'gp_ca', team: 'gpb', label: 'Số chỉ định' },
  { id: 'gp_lam', team: 'gpb', label: 'Số lam', count: false },
  { id: 'gp_block', team: 'gpb', label: 'Số block', count: false }
];
function newXNRow(team, label = '', count = true, id) {
  return { id: id || 'xn_' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), team, label, count, hc: 0, tt: 0, full: 0, note: '' };
}
function defaultXNRows() { return DEFAULT_XN_ROWS.map(r => newXNRow(r.team, r.label, r.count !== false, r.id)); }
const teamRows = (rep, teamId) => rep.tab4.rows.filter(r => r.team === teamId);
const XN_HC_LABEL = 'Hành chính (06h–16h30)';
const XN_TT_LABEL = 'Tua trực (16h30–06h)';
const XN_24_LABEL = 'Trực 24h (06h–06h)';

/* IV.1 – Mùa dịch: danh mục mặc định (sửa / thêm được trên form) */
const DEFAULT_DICH = ['Cúm A'];
/* Danh sách tác nhân để Admin tick chọn theo giai đoạn */
const DICH_AGENT_LIST = ['Cúm A', 'Cúm B', 'RSV', 'Rota'];
/* Cấu hình mùa dịch (tải từ CSDL chung): { agents: [...], periods: [{ from:'YYYY-MM', to:'YYYY-MM', agents:[...] }] } */
function dichCfg() {
  const c = appConfig.dichCfg && typeof appConfig.dichCfg === 'object' ? appConfig.dichCfg : {};
  return { agents: Array.isArray(c.agents) && c.agents.length ? c.agents : DICH_AGENT_LIST.slice(), periods: Array.isArray(c.periods) ? c.periods : [] };
}
/* Tác nhân mặc định của 1 ngày: giai đoạn chứa tháng đó (giai đoạn thêm sau được ưu tiên) */
function dichDefaultsFor(dateStr) {
  const ym = String(dateStr || '').slice(0, 7);
  const hit = dichCfg().periods.filter(p => p && p.from && p.from <= ym && (!p.to || ym <= p.to) && Array.isArray(p.agents) && p.agents.length).pop();
  return hit ? hit.agents.slice() : DEFAULT_DICH.slice();
}
/* Mục mùa dịch chưa nhập số nào → hiển thị theo tác nhân mặc định của giai đoạn */
function applyDichDefaults(rep, dateStr) {
  const d = rep.tab4.dich;
  if (d.some(x => num(x.duong) || num(x.am))) return false;
  const want = dichDefaultsFor(dateStr);
  if (d.length === want.length && d.every((x, i) => x.name === want[i])) return false;
  rep.tab4.dich = want.map(name => ({ name, duong: 0, am: 0 }));
  return true;
}

/* II.1 – Lý do mẫu lỗi mặc định */
const DEFAULT_ERR_REASONS = ['Vỡ hồng cầu', 'Mẫu đông', 'Sai chống đông'];

/* II.2 – Đơn vị ngoại viện gợi ý */
const EXT_IN_UNITS = ['BV Bỏng Quốc gia', 'BV Hữu nghị Việt Nam – Cuba'];
const EXT_OUT_UNITS = ['Labhouse', 'Viện Huyết học – Truyền máu TW'];
/* II.2 Gửi mẫu đi: 3 nhóm nơi gửi, mỗi dòng = 1 tên XN + số lượng + trả KQ */
const GUI_GROUPS = [
  { id: 'tuNhan', label: 'Gửi tư nhân', short: 'Tư nhân' },
  { id: 'hhtm', label: 'Gửi Viện Huyết học – Truyền máu TW', short: 'Viện HHTM' },
  { id: 'haDong', label: 'Gửi BV Hà Đông', short: 'BV Hà Đông' }
];
const emptyGuiNhom = () => Object.fromEntries(GUI_GROUPS.map(g => [g.id, []]));
function newGuiRow(ten = '') { return { id: 'G' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), ten, sl: 1, daTra: 0, ghiChu: '' }; }
const guiCho = r => Math.max(0, num(r.sl) - Math.min(num(r.daTra), num(r.sl)));
/* Dòng 'Gửi mẫu đi' bản cũ (đơn vị, SID, chỉ định…) → nhóm mới */
function legacyGuiToNhom(rows) {
  const g = emptyGuiNhom();
  rows.forEach(r => {
    const dv = String(r.donVi || '');
    const key = /huyết học|hhtm|truyền máu/i.test(dv) ? 'hhtm' : /hà đông/i.test(dv) ? 'haDong' : 'tuNhan';
    g[key].push({ ...newGuiRow(r.chiDinh || ''), id: r.id || newGuiRow().id, sl: 1, daTra: r.traKQ === 'Đã trả' ? 1 : 0,
      ghiChu: [key === 'tuNhan' ? dv : '', r.sid, r.ten, r.nguoiTra].filter(hasText).join(' – ') });
  });
  return g;
}
const EXT_CHANNELS = ['Zalo', 'Điện thoại', 'Phần mềm LIS', 'Bản giấy'];

/* III – Tình hình nội kiểm: trạng thái thiết bị, nhận định vi phạm QC */
const DEV_STATUS = ['Hoạt động tốt', 'Bảo trì / Hiệu chuẩn', 'Hỏng / Tạm dừng'];
const QC_NHAN_DINH = ['Lỗi ngẫu nhiên', 'Lỗi hệ thống'];
function newDevice(team, name, id) {
  return { id: id || 'dev_' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), team, name, ttb: 'Hoạt động tốt', qcLuot: 0, viPham: 0, moTa: '', nhanDinh: '' };
}

/* III – Kho máu */
const BLOOD_PRODUCTS = [
  { id: 'KHC', name: 'Khối hồng cầu', short: 'KHC' },
  { id: 'HTTDL', name: 'Huyết tương tươi đông lạnh', short: 'HTTĐL' },
  { id: 'TUA', name: 'Tủa lạnh', short: 'Tủa' }
];
const BLOOD_ABO = ['A+', 'B+', 'AB+', 'O+'];
const BLOOD_VOLUMES = [100, 200, 250, 350];
const bloodKey = (p, g) => `${p}_${g.replace('+', 'pos')}`;

/* Ngưỡng cảnh báo (chỉnh trong Cài đặt) */
const DEFAULT_CONFIG = {
  gsheetUrl: '',       // URL Web App CSDL dùng chung (Google Apps Script)
  dbKey: '',           // Mã truy cập CSDL dùng chung
  targetErr: 0.5,      // % mẫu lỗi tối đa
  lowBlood: 1,         // Tổng túi KHC của 1 nhóm máu ≤ ngưỡng → cảnh báo
  formIssueDate: ''    // Ngày ban hành biểu mẫu (in trên khung tên)
};

let appConfig = { ...DEFAULT_CONFIG };
let reportsDB = {};

/* ---------- Date helpers (local time) ---------- */
function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function todayISO() { return toISODate(new Date()); }
function shiftDate(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}
function formatDateVN(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
function weekdayVN(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][new Date(y, m - 1, d).getDay()];
}
/* Kỳ thống kê 06h hôm trước → 06h ngày báo cáo. Nếu hôm trước là T7/CN → trực 24h, không chia ca */
function isWeekendPeriod(iso) {
  return ['Thứ Bảy', 'Chủ nhật'].includes(weekdayVN(shiftDate(iso, -1)));
}
function is24h(rep) {
  const m = rep.tab4.mode24h;
  return m === true || m === false ? m : isWeekendPeriod(rep.date);
}

/* ---------- Empty day ---------- */
function emptyBlood() {
  const b = {};
  BLOOD_PRODUCTS.forEach(p => BLOOD_ABO.forEach(g => {
    const row = {};
    BLOOD_VOLUMES.forEach(v => { row[v] = 0; });
    b[bloodKey(p.id, g)] = row;
  }));
  return b;
}
function defaultDevices() {
  return [
    newDevice('hhtm', 'Sysmex XN-1000', 'hh_xn1000'),
    newDevice('hhtm', 'Nihon Kohden Celltac G (MEK-9100)', 'hh_celltac'),
    newDevice('hhtm', 'Werfen ACL TOP 550 CTS (máy đông máu)', 'hh_acltop'),
    newDevice('hsmd', 'Beckman Coulter DxC 700 AU', 'hs_dxc'),
    newDevice('hsmd', 'Roche cobas e 801 (mô-đun của cobas pro)', 'hs_e801'),
    newDevice('hsmd', 'Analyticon Urilyzer 500 Pro', 'hs_urilyzer'),
    newDevice('vs', 'bioMérieux VITEK 2', 'vs_vitek'),
    newDevice('vs', 'bioMérieux BACT/ALERT', 'vs_bact'),
    newDevice('shpt', 'Bio-Rad CFX96', 'dt_cfx96'),
    newDevice('shpt', 'Applied Biosystems QuantStudio', 'dt_quant')
  ];
}
function emptyExtRow(unit = '') {
  return { id: 'EX' + Date.now() + Math.floor(Math.random() * 1000), donVi: unit, soMau: 1, sid: '', ten: '', chanDoan: '', khoa: '', chiDinh: '', traKQ: 'Chưa trả', nguoiTra: '', kenh: 'Zalo' };
}
/* Khoa của ca bệnh đặc biệt – thứ tự ưu tiên: HSTC-CC → Khoa Sơ sinh → Khoa khác (tự nhập) */
const CASE_KHOA = ['HSTC-CC', 'Khoa Sơ sinh'];
function khoaRank(k) {
  const s = String(k || '').trim().toLowerCase();
  if (!s) return 3;
  if (/hstc|hồi sức tích cực|cấp cứu|(^|[^a-z])cc([^a-z]|$)/.test(s)) return 0;
  if (/sơ sinh|so sinh/.test(s)) return 1;
  return 2;
}
/* Sắp ca theo khoa (giữ nguyên thứ tự nhập trong cùng một nhóm) */
function sortCasesByKhoa(list) {
  return (list || []).map((c, i) => [c, i]).sort((a, b) => khoaRank(a[0] && a[0].khoa) - khoaRank(b[0] && b[0].khoa) || a[1] - b[1]).map(x => x[0]);
}
function emptyCase() {
  const c = { id: 'CASE-' + Date.now() + Math.floor(Math.random() * 1000), nguon: '', sid: '', ten: '', ngaySinh: '', khoa: '', chanDoan: '', truyenMau: false, tm: emptyTM(), nc: [], xnTen: {}, ngungTD: false };
  LAB_TEAMS.forEach(t => { c[t.id] = ''; });
  return c;
}
/* IV.3 – Vi sinh: Nuôi cấy / KSĐ theo dõi tiến trình qua các ngày
   { id, loai: 'NC'|'KSD', mau, ngay, tt: { 'YYYY-MM-DD': tiến trình }, kq, daTra, traNgay }
   Tự chuyển sang ngày sau (nút Chuyển ca) tới khi có KQ hoặc bấm Đã trả; theo dõi 05 ngày */
const NC_TYPES = { NC: 'Nuôi cấy', KSD: 'KSĐ' };
const NC_DAYS = 5;
function newNC(loai, date) { return { id: 'NC' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), loai, mau: '', ngay: date || '', tt: {}, kq: '', daTra: false, traNgay: '' }; }
function normNC(x) {
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const n = { ...newNC('NC'), ...(isObj(x) ? x : {}) };
  n.loai = NC_TYPES[n.loai] ? n.loai : 'NC';
  n.tt = isObj(n.tt) ? n.tt : {};
  n.daTra = Boolean(n.daTra);
  return n;
}
const ncDay = (x, D) => (x.ngay ? Math.round((new Date(D + 'T00:00') - new Date(x.ngay + 'T00:00')) / 86400000) + 1 : 0);
const ncPending = x => !x.daTra && !hasText(x.kq);
function ncStatus(x, D) {
  if (x.daTra) return { cls: 'tra', label: 'Đã trả' };
  if (hasText(x.kq)) return { cls: 'co', label: 'Có KQ' };
  const d = ncDay(x, D);
  if (d > NC_DAYS) return { cls: 'qua', label: `Quá ${String(NC_DAYS).padStart(2, '0')} ngày (N${d})` };
  return { cls: 'td', label: d > 0 ? `N${d}/${NC_DAYS}` : 'Chưa ghi ngày' };
}
const ncTitle = x => `${NC_TYPES[x.loai]}${hasText(x.mau) ? ' ' + String(x.mau).trim() : ''}${x.ngay ? ` (${x.loai === 'NC' ? 'cấy' : 'làm'} ${formatDateVN(x.ngay).slice(0, 5)})` : ''}`;
/* Nội dung tua trực báo cáo trong ngày D */
function ncTodayText(x, D) {
  return [hasText(x.tt[D]) ? String(x.tt[D]).trim() : '',
    hasText(x.kq) ? `KQ: ${String(x.kq).trim()}` : '', x.daTra ? 'Đã trả KQ' : ''].filter(Boolean).join('; ');
}
/* Tiến trình các ngày trước D */
const ncLog = (x, D) => Object.keys(x.tt).filter(d => d < D && hasText(x.tt[d])).sort().map(d => ({ d, text: String(x.tt[d]).trim() }));

/* IV.3 – Mỗi tên XN 1 hàng (dưới hàng của tổ) để ghi giá trị:
   xnTen: { hhtm: [{ id, ten: 'Hb', kq: '75 g/L' }, ...], ... } (bản trước lưu mảng tên → tự chuyển) */
const newXnItem = ten => ({ id: 'XN' + Date.now().toString(36) + Math.floor(Math.random() * 1e5), ten: String(ten || '').trim(), kq: '' });
function normXnTen(x) {
  const out = {};
  if (!x || typeof x !== 'object' || Array.isArray(x)) return out;
  LAB_TEAMS.forEach(t => {
    const a = (Array.isArray(x[t.id]) ? x[t.id] : []).map(v => (v && typeof v === 'object')
      ? { ...newXnItem(v.ten), ...v, ten: String(v.ten || '').trim(), kq: String(v.kq ?? '') }
      : { ...newXnItem(v), id: 'XN-' + String(v || '').trim().toLowerCase() }).filter(v => v.ten);
    if (a.length) out[t.id] = a;
  });
  return out;
}
const caseXn = (c, team) => (c && c.xnTen && Array.isArray(c.xnTen[team]) ? c.xnTen[team] : []);
const xnKey = (team, ten) => `xn:${team}:${String(ten || '').trim().toLowerCase()}`;
/* Gợi ý tên XN đã từng dùng (theo tổ) */
function xnNameHistory(team) {
  const seen = new Map();
  Object.values(reportsDB).forEach(r => (r?.tab5 || []).forEach(c => caseXn(c, team).forEach(x => { const n = typeof x === 'object' ? x.ten : x; const k = String(n || '').toLowerCase(); if (k && !seen.has(k)) seen.set(k, n); })));
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'vi'));
}
/* Sao chép 1 ca sang ngày khác: giữ hành chính + tên XN + Nuôi cấy/KSĐ còn theo dõi; nội dung báo cáo các tổ để trống */
function copyCaseForDay(c, pend) {
  return { ...emptyCase(), nguon: c.nguon, sid: c.sid, ten: c.ten, ngaySinh: c.ngaySinh || '', khoa: c.khoa, chanDoan: c.chanDoan,
    xnTen: Object.fromEntries(Object.entries(normXnTen(c.xnTen)).map(([k, a]) => [k, a.map(x => newXnItem(x.ten))])), nc: JSON.parse(JSON.stringify(pend || (c.nc || []).filter(ncPending))) };
}
/* Danh sách ca của ngày gần nhất trước đó để sao chép: { pd, list: [{ c, pend, exists, stop }] } */
function copyCandidates(date) {
  const pd = prevCaseDay(date);
  const today = reportsDB[date]?.tab5 || [];
  return { pd, list: !pd ? [] : reportsDB[pd].tab5.filter(c => caseKey(c)).map(c => ({
    c, pend: (c.nc || []).filter(ncPending), exists: today.some(x => caseKey(x) === caseKey(c)), stop: Boolean(c.ngungTD) })) };
}

/* IV.3 – KQ của ngày gần nhất: tìm ca cùng SID (không có SID thì cùng tên) ở các báo cáo trước */
const caseKey = c => (String(c.sid || '').trim() || String(c.ten || '').trim()).toLowerCase();
function tmSummary(c) {
  if (!c || !c.truyenMau) return '';
  const t = c.tm || {};
  return [['Dự trù', fmtDateTime(t.duTru)], ['Phát', fmtDateTime(t.phat)], ['Chế phẩm', t.chePham], ['XN trước', t.truoc], ['XN sau', t.sau]]
    .filter(([, v]) => hasText(v)).map(([k, v]) => `${k}: ${v}`).join('; ') || 'Có truyền máu';
}
/* → { hhtm: { date, text }, ..., tm: { date, text } } (mỗi tổ lấy ngày gần nhất có nội dung) */
function casePrevResults(date, c) {
  const key = caseKey(c), out = {};
  if (!key) return out;
  const xk = [];
  LAB_TEAMS.forEach(t => caseXn(c, t.id).forEach(x => xk.push(xnKey(t.id, x.ten))));
  const keys = [...LAB_TEAMS.map(t => t.id), 'tm', ...xk];
  const days = Object.keys(reportsDB).filter(d => d < date).sort().reverse();
  for (const d of days) {
    const prev = (reportsDB[d]?.tab5 || []).find(x => x && caseKey(x) === key);
    if (!prev) continue;
    const pxn = {};
    LAB_TEAMS.forEach(t => caseXn(prev, t.id).forEach(x => { if (x && typeof x === 'object') pxn[xnKey(t.id, x.ten)] = x.kq; }));
    keys.forEach(k => {
      if (out[k]) return;
      const text = k === 'tm' ? tmSummary(prev) : k.startsWith('xn:') ? String(pxn[k] || '').trim() : String(prev[k] || '').trim();
      if (hasText(text)) out[k] = { date: d, text };
    });
    if (keys.every(k => out[k])) break;
  }
  return out;
}
/* Các dòng theo tổ của 1 ca (Truyền máu ngay sau HH – TM): [{ id, label, cur }] */
function caseTeamRows(c) {
  const out = [];
  LAB_TEAMS.forEach(t => {
    out.push({ id: t.id, label: t.short, cur: String(c[t.id] || '').trim() });
    caseXn(c, t.id).forEach(x => out.push({ id: xnKey(t.id, x.ten), xnItem: x, team: t.id, label: x.ten, cur: String(x.kq || '').trim() }));
    if (t.id === 'hhtm') out.push({ id: 'tm', label: '+ Truyền máu', cur: tmSummary(c) });
    if (t.id === 'vs') (c.nc || []).forEach(x => out.push({ id: 'nc:' + x.id, nc: x, label: '+ ' + NC_TYPES[x.loai], cur: '' }));
  });
  return out;
}
/* Chuyển ca từ ngày gần nhất trước đó: ca chưa có + Nuôi cấy / KSĐ còn đang theo dõi */
function carryPlan(date) {
  const pd = prevCaseDay(date);
  const today = reportsDB[date]?.tab5 || [];
  const plan = { pd, add: [], nc: [] };
  if (!pd) return plan;
  reportsDB[pd].tab5.forEach(c => {
    if (!caseKey(c) || c.ngungTD) return;   // ca đã bấm “Ngừng theo dõi” → không chuyển sang ngày sau
    const pend = (c.nc || []).filter(ncPending);
    const cur = today.find(x => caseKey(x) === caseKey(c));
    if (!cur) plan.add.push({ c, pend });
    else pend.filter(x => !(cur.nc || []).some(y => y.id === x.id)).forEach(x => plan.nc.push({ cur, x }));
  });
  return plan;
}
/* Ngày gần nhất trước đó có ca bệnh đặc biệt */
/* (bỏ qua ngày chỉ có ca trống – chưa ghi SID / tên) */
const prevCaseDay = date => Object.keys(reportsDB).filter(d => d < date && (reportsDB[d]?.tab5 || []).some(c => c && caseKey(c))).sort().pop() || '';

/* Nhãn nguồn ca bệnh đặc biệt (lọc trên slide trình chiếu) */
const CASE_SOURCES = [
  { id: 'CC-HSTC', label: '[CC-HSTC]', desc: 'Ca theo dõi từ giao ban sáng Cấp cứu – HSTC', color: '#be123c' },
  { id: 'Phát sinh', label: '[Phát sinh]', desc: 'Ca mới phát sinh trong ngày tại các bộ phận xét nghiệm', color: '#0B78B8' }
];
const caseSourceLabel = id => (CASE_SOURCES.find(s => s.id === id) || {}).label || '';
/* Thiết bị bỏ trống (chưa đặt tên, chưa nhập gì) */
/* Máy có vi phạm nội kiểm = có ghi Mô tả vi phạm (khác 'Không') */
const devHasVP = d => !isNone(d.moTa);
const devUsed = d => num(d.qcLuot) || num(d.viPham) || hasText(d.moTa) || hasText(d.nhanDinh) || d.ttb !== 'Hoạt động tốt';
const isBlankDevice = d => !hasText(d.name) && !devUsed(d);

function emptyTM() { return { duTru: '', phat: '', chePham: '', truoc: '', sau: '' }; }
const TM_FIELDS = [
  ['duTru', 'Thời gian dự trù máu', 'datetime-local'],
  ['phat', 'Thời gian phát', 'datetime-local'],
  ['chePham', 'Chế phẩm truyền', 'text', 'VD: KHC 250 ml B+ (01 túi)'],
  ['truoc', 'XN trước truyền', 'text', 'VD: Hgb 62 g/L'],
  ['sau', 'XN sau truyền', 'text', 'VD: Hgb 89 g/L']
];
/* '2026-12-09T14:30' → '14:30 09/12/2026' */
function fmtDateTime(v) {
  const s = String(v || '');
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})?/);
  if (m) return `${m[4] ? m[4] + ' ' : ''}${m[3]}/${m[2]}/${m[1]}`;
  return s.replace(/^T(?=\d{2}:\d{2})/, '');
}

function createEmptyDayReport(dateStr) {
  return {
    date: dateStr,
    tab1: { staff: ['', '', '', ''], leader: 0, ghiChu: '', vanBan: '' },
    tab2: {
      tongNhan: 0, tongLoi: 0,
      reasons: DEFAULT_ERR_REASONS.map(name => ({ name, n: 0 })),
      loiGhiChu: '',
      nhanNgoai: [], guiNgoai: [], guiNhom: emptyGuiNhom()
    },
    tab3: { devices: defaultDevices(), haTang: '', blood: emptyBlood(), duTruMau: '', hoaChat: '' },
    tab4: { dich: dichDefaultsFor(dateStr).map(name => ({ name, duong: 0, am: 0 })), mode24h: null, rows: defaultXNRows() },
    tab5: []
  };
}

/* Số mẫu tự cộng theo mã BN (SID): mỗi dòng = 1 mẫu; các dòng cùng SID cộng lại */
const sidKey = s => String(s || '').trim().toUpperCase().replace(/\s+/g, '');
function extRecount(rows) {
  const cnt = {};
  rows.forEach(r => { const k = sidKey(r.sid); if (k) cnt[k] = (cnt[k] || 0) + 1; });
  rows.forEach(r => { const k = sidKey(r.sid); r.soMau = k ? cnt[k] : 1; });
  return rows;
}
const extPatients = rows => { const k = rows.map(r => sidKey(r.sid)); return new Set(k.filter(Boolean)).size + k.filter(x => !x).length; };

/* Mẫu ngoại viện: bản cũ ghi 'SID / Tên BN' chung 1 ô → tách SID, Họ tên */
function normExt(r) {
  const n = { ...emptyExtRow(), ...r };
  if (!hasText(n.ten) && /\s\/\s/.test(n.sid || '')) {
    const [a, ...b] = n.sid.split(/\s\/\s/);
    n.sid = a.trim(); n.ten = b.join(' / ').replace(/^BN\.?\s*/i, '').trim();
  }
  return n;
}

/* Bảo đảm báo cáo cũ / tải từ Sheet có đủ trường đúng kiểu */
/* IV.3: dữ liệu lưu thử theo dạng 'theo dõi liên tục' (v2, ngày 16/12/2026) → chuyển về dạng ca bệnh cũ */
function tab5ToList(t) {
  if (Array.isArray(t)) return t;
  if (!t || typeof t !== 'object' || !Array.isArray(t.cases) || !t.touched) return [];
  const map = { 'Huyết học': 'hhtm', 'Đông máu': 'hhtm', 'Truyền máu': 'hhtm', 'Hóa sinh': 'hsmd', 'Miễn dịch': 'hsmd',
    'Nuôi cấy vi sinh': 'vs', 'Kháng sinh đồ': 'vs', 'Di truyền – Sinh học phân tử': 'shpt', 'Xét nghiệm khác': 'gpb' };
  const dm = d => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : '');
  return t.cases.map(c => {
    if (c && c._old) return c._old;
    const o = { id: c.id, sid: c.maBN || '', ten: c.ten || '', khoa: c.khoa || '', chanDoan: c.ghiChu || '', nguon: ['HSTC', 'CC'].includes(c.nhom) ? 'CC-HSTC' : '' };
    (c.xn || []).forEach(x => {
      const k = map[x.nhomXN] || 'gpb';
      const head = [x.nhomXN, [dm(x.ngay), x.gio].filter(Boolean).join(' ')].filter(Boolean).join(' ');
      const body = (x.log && x.log.length) ? x.log.map(l => `${dm(l.ngay)}: ${l.text}`).join('; ') : (x.kq || '');
      o[k] = [o[k], `${head}: ${body}`].filter(Boolean).join('\n');
    });
    return o;
  });
}
function normalizeReport(rep, dateStr) {
  const base = createEmptyDayReport(dateStr);
  if (!rep || typeof rep !== 'object') return base;
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const arr = (x, fb) => (Array.isArray(x) ? x : fb);
  const out = { date: dateStr };
  if (rep.sample) out.sample = true;

  const t1 = obj(rep.tab1);
  out.tab1 = { ...base.tab1, ...t1, staff: arr(t1.staff, base.tab1.staff).map(s => cleanAutofill(String(s ?? ''))) };
  while (out.tab1.staff.length < 4) out.tab1.staff.push('');
  out.tab1.leader = Math.min(Math.max(0, num(out.tab1.leader)), out.tab1.staff.length - 1);

  const t2 = obj(rep.tab2);
  out.tab2 = {
    ...base.tab2, ...t2,
    reasons: arr(t2.reasons, base.tab2.reasons),
    nhanNgoai: extRecount(arr(t2.nhanNgoai, []).map(normExt)), guiNgoai: extRecount(arr(t2.guiNgoai, []).map(normExt))
  };
  /* Gửi mẫu đi theo nhóm; dữ liệu bản cũ chuyển sang nhóm, bản gốc giữ ở guiNgoaiCu */
  if (obj(t2.guiNhom) && Object.keys(obj(t2.guiNhom)).length) {
    const g = obj(t2.guiNhom);
    out.tab2.guiNhom = Object.fromEntries(GUI_GROUPS.map(x => [x.id, arr(g[x.id], []).map(r => ({ ...newGuiRow(), ...r, sl: num(r.sl), daTra: num(r.daTra) }))]));
  } else {
    out.tab2.guiNhom = legacyGuiToNhom(out.tab2.guiNgoai);
    if (out.tab2.guiNgoai.length) out.tab2.guiNgoaiCu = out.tab2.guiNgoai;
    out.tab2.guiNgoai = [];
  }

  const t3 = obj(rep.tab3);
  let devices = arr(t3.devices, base.tab3.devices).map(d => {
    const n = { ...newDevice(d.team, d.name, d.id), ...d };
    if (n.moTa === '' && hasText(d.loi) && !isNone(d.loi)) n.moTa = d.loi;  // dữ liệu bản trước
    delete n.qc; delete n.loi;
    return n;
  });
  /* Danh mục máy bản cũ (dev1..dev7): bỏ máy cũ chưa nhập gì, bổ sung danh mục máy IQC mới */
  if (devices.some(d => /^dev\d$/.test(d.id))) {
    const used = devUsed;
    const MAP = { dev1: 'hs_dxc', dev2: 'hs_e801', dev4: 'hh_acltop', dev5: 'vs_bact' };  // máy cũ → máy tương ứng
    const carry = {};
    devices = devices.filter(d => {
      if (!/^dev\d$/.test(d.id)) return true;
      if (!used(d)) return false;
      if (MAP[d.id]) { carry[MAP[d.id]] = d; return false; }
      return true;
    });
    defaultDevices().forEach(nd => {
      if (devices.some(d => d.id === nd.id)) return;
      const o = carry[nd.id];
      devices.push(o ? { ...nd, ttb: o.ttb, qcLuot: o.qcLuot, viPham: o.viPham, moTa: o.moTa, nhanDinh: o.nhanDinh } : nd);
    });
  }
  devices = devices.filter(d => !isBlankDevice(d));  // bỏ dòng máy trống
  out.tab3 = { ...base.tab3, ...t3, devices, blood: emptyBlood() };
  Object.keys(out.tab3.blood).forEach(k => { out.tab3.blood[k] = { ...out.tab3.blood[k], ...obj(obj(t3.blood)[k]) }; });

  const t4 = obj(rep.tab4);
  out.tab4 = { ...base.tab4, ...t4, dich: arr(t4.dich, base.tab4.dich) };
  applyDichDefaults(out, dateStr);
  delete out.tab4.xn;
  if (Array.isArray(t4.rows)) {
    out.tab4.rows = t4.rows.filter(r => r && TEAM_BY_ID[r.team]).map(r => ({ ...newXNRow(r.team), ...r, count: r.count !== false }));
    /* Bản trước: 1 dòng 'Số lam / Block' → tách 'Số lam', 'Số block' */
    out.tab4.rows.forEach(r => { if (r.id === 'gp_ca' && r.label === 'Số ca bệnh') r.label = 'Số chỉ định'; });
    const lam = out.tab4.rows.findIndex(r => r.id === 'gp_lam' && /block/i.test(r.label));
    if (lam >= 0) {
      out.tab4.rows[lam].label = 'Số lam';
      if (!out.tab4.rows.some(r => r.id === 'gp_block')) out.tab4.rows.splice(lam + 1, 0, newXNRow('gpb', 'Số block', false, 'gp_block'));
    }
  } else if (t4.xn && typeof t4.xn === 'object') {
    /* Chuyển dữ liệu bản trước (phân nhóm cố định) sang danh sách phân nhóm mới */
    const LEGACY = { hh1: ['hhtm', 'Huyết học / Huyết đồ / Đông máu / Truyền máu'], hs1: ['hsmd', 'Hóa sinh máu + Khí máu + Nước tiểu + Miễn dịch'], hs2: ['hsmd', 'Hóa sinh – Miễn dịch khác'], vs1: ['vs', 'Vi sinh nuôi cấy'], vs2: ['vs', 'Vi sinh thường quy (test nhanh, nhuộm soi)'], dt1: ['shpt', 'XN Di truyền – SHPT'], gp1: ['gpb', 'Mô bệnh học / Tế bào học'] };
    out.tab4.rows = Object.entries(LEGACY).map(([id, [team, label]]) => ({ ...newXNRow(team, label, true, id), ...obj(t4.xn[id]) }));
  }

  out.tab5 = tab5ToList(rep.tab5).filter(c => c && typeof c === 'object' && !c.tags)
    .map(c => ({ ...emptyCase(), ...c, tm: { ...emptyTM(), ...obj(c.tm) }, truyenMau: Boolean(c.truyenMau), nc: arr(c.nc, []).map(normNC), xnTen: normXnTen(c.xnTen), ngungTD: Boolean(c.ngungTD) }));
  return out;
}

/* ---------- Sample data ---------- */
function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const SAMPLE_CREW = [
  ['ThS.BS Nguyễn Hoàng Nam', 'CN. Lê Thu Hà', 'CN. Vũ Đức Mạnh', 'KTV. Đỗ Minh Tuấn'],
  ['ThS.BS Trần Minh Quân', 'CN. Phạm Thị Lan', 'CN. Hoàng Văn Sơn', 'KTV. Ngô Thị Mai'],
  ['BSCKI Lê Thị Hương', 'CN. Bùi Quang Huy', 'CN. Đặng Thu Trang', 'KTV. Phan Văn Long']
];
/* Dữ liệu mẫu (minh họa khi chưa có CSDL) – không đưa lên CSDL chung */
function isSampleReport(rep) {
  if (!rep) return false;
  if (rep.sample) return true;
  const st = (rep.tab1?.staff || []).join('|');
  return SAMPLE_CREW.some(c => c.join('|') === st);
}

function seedInitialData(anchorDate) {
  const endDate = shiftDate(anchorDate, -1);
  const crew = SAMPLE_CREW;
  const baseXN = { hh_hh: [250, 50], hh_dm: [60, 10], hh_tm: [11, 2], hs_mau: [360, 70], hs_dich: [8, 2], hs_nt: [22, 5], hs_md: [8, 1], vs_nc: [35, 14], vs_ksd: [12, 4], vs_test: [292, 132], dt_poct: [9, 0], dt_10h: [6, 0], dt_8h: [0, 12], gp_ca: [7, 3], gp_lam: [21, 9], gp_block: [9, 4] };
  for (let i = 11; i >= 0; i--) {
    const ds = shiftDate(endDate, -i);
    const rnd = seededRandom(Number(ds.replaceAll('-', '')));
    const rep = createEmptyDayReport(ds);
    const wk = isWeekendPeriod(ds);
    const f = (b, k = 1) => Math.round(b * k * (0.85 + rnd() * 0.3));
    rep.tab1.staff = [...crew[i % 3]];
    rep.tab4.rows.forEach(r => {
      const [hc, tt] = baseXN[r.id];
      Object.assign(r, wk ? { full: f(hc + tt, 0.62) } : { hc: f(hc), tt: f(tt) });
    });
    const total = rep.tab4.rows.reduce((s, r) => s + (r.count ? xnRowTotal(rep, r) : 0), 0);
    rep.tab2.tongNhan = Math.round(total * 0.72);
    const reasons = [Math.floor(rnd() * 4), Math.floor(rnd() * 3), Math.floor(rnd() * 2)];
    rep.tab2.reasons.forEach((r, k) => { r.n = reasons[k]; });
    rep.tab2.tongLoi = reasons.reduce((a, b) => a + b, 0);
    rep.tab4.dich.forEach((d, k) => {
      const tested = [40, 40, 30, 20, 25, 6, 8, 5, 12][k] || 5;
      d.duong = Math.floor(rnd() * tested * [0.25, 0.08, 0.3, 0.15, 0.03, 0.1, 0.2, 0.1, 0.2][k]);
      d.am = f(tested) - d.duong;
    });
    Object.values(rep.tab3.blood).forEach(row => { row[100] = Math.floor(rnd() * 4); row[250] = Math.floor(rnd() * 3); });
    rep.tab3.devices.forEach(d => { d.qcLuot = 2 + Math.floor(rnd() * 12); });
    rep.sample = true;
    reportsDB[ds] = rep;
  }

  /* Ngày endDate: báo cáo mẫu đầy đủ theo số liệu thực tế khoa cung cấp */
  const day = reportsDB[endDate];
  day.tab1 = {
    staff: ['ThS.BS Nguyễn Hoàng Nam', 'CN. Lê Thu Hà', 'CN. Vũ Đức Mạnh', 'KTV. Đỗ Minh Tuấn'],
    leader: 0,
    ghiChu: 'Tua trực đủ quân số, phối hợp tốt với Khoa Cấp cứu và Hồi sức tích cực.',
    vanBan: 'CV số 125/BVNHN-KHTH về việc tăng cường giám sát bệnh Sởi – đã phổ biến toàn khoa.'
  };
  day.tab2 = {
    tongNhan: 1020, tongLoi: 6,
    reasons: [{ name: 'Vỡ hồng cầu', n: 3 }, { name: 'Mẫu đông', n: 2 }, { name: 'Sai chống đông', n: 1 }],
    loiGhiChu: 'Khoa Nhi tổng hợp (2 vỡ HC), Hồi sức sơ sinh (2 mẫu đông) – đã báo điều dưỡng lấy lại mẫu.',
    nhanNgoai: [
      { id: 'EX1', donVi: 'BV Bỏng Quốc gia', soMau: 1, sid: '24120518', ten: 'Lê Minh H.', chanDoan: '', khoa: 'Hồi sức bỏng', chiDinh: 'Vancomycin (nồng độ đáy)', traKQ: 'Đã trả', nguoiTra: 'CN. Lê Thu Hà', kenh: 'Zalo' },
      { id: 'EX2', donVi: 'BV Hữu nghị Việt Nam – Cuba', soMau: 2, sid: '24120533', ten: 'Trần Gia B.', chanDoan: '', khoa: 'Tai mũi họng', chiDinh: 'Cấy mủ tai + Kháng sinh đồ', traKQ: 'Chưa trả', nguoiTra: '', kenh: 'Điện thoại' }
    ],
    guiNgoai: [
      { id: 'EX3', donVi: 'Labhouse', soMau: 1, sid: '24120547', ten: 'Phạm Ngọc A.', chanDoan: '', khoa: 'Thần kinh', chiDinh: 'PCR Mumps dịch não tủy', traKQ: 'Đã trả', nguoiTra: 'CN. Vũ Đức Mạnh', kenh: 'Phần mềm LIS' },
      { id: 'EX4', donVi: 'Viện Huyết học – Truyền máu TW', soMau: 1, sid: '24120552', ten: 'Đỗ Thảo V.', chanDoan: '', khoa: 'Huyết học', chiDinh: 'Định nhóm máu khó, sàng lọc kháng thể bất thường', traKQ: 'Chưa trả', nguoiTra: '', kenh: 'Điện thoại' }
    ]
  };
  const bl = emptyBlood();
  const set = (p, g, vals) => { BLOOD_VOLUMES.forEach((v, k) => { bl[bloodKey(p, g)][v] = vals[k]; }); };
  set('KHC', 'A+', [2, 0, 3, 0]); set('KHC', 'B+', [1, 0, 0, 1]); set('KHC', 'AB+', [0, 0, 1, 0]); set('KHC', 'O+', [2, 0, 1, 0]);
  set('HTTDL', 'A+', [2, 0, 2, 0]); set('HTTDL', 'B+', [4, 1, 0, 0]); set('HTTDL', 'AB+', [0, 1, 0, 0]); set('HTTDL', 'O+', [3, 2, 0, 0]);
  set('TUA', 'A+', [2, 0, 0, 0]); set('TUA', 'B+', [1, 0, 0, 0]); set('TUA', 'AB+', [1, 0, 0, 0]); set('TUA', 'O+', [1, 0, 0, 0]);
  day.tab3 = {
    devices: defaultDevices(),
    haTang: 'Mạng LIS gián đoạn 15 phút lúc 02h10, đã báo Phòng CNTT xử lý. Điều hòa phòng Vi sinh hoạt động bình thường.',
    blood: bl,
    duTruMau: 'Dự trù lĩnh bổ sung kho máu: 02 túi KHC B+ (250 ml) cho BN SID 24120561 (Khoa Huyết học).',
    hoaChat: 'Hóa chất/vật tư sắp hết hoặc cận hạn: Không.'
  };
  const QC = { hh_xn1000: [6, 0], hh_celltac: [4, 0], hh_acltop: [8, 0], hs_dxc: [14, 1, 'AST 1-3s level 1', 'Lỗi ngẫu nhiên'], hs_e801: [10, 0], hs_urilyzer: [2, 0], vs_vitek: [2, 0], vs_bact: [2, 0], dt_cfx96: [4, 0], dt_quant: [2, 0] };
  day.tab3.devices.forEach(d => { const [qcLuot, viPham, moTa = '', nhanDinh = ''] = QC[d.id]; Object.assign(d, { qcLuot, viPham, moTa, nhanDinh }); });
  const XN = { hh_hh: [252, 49], hh_dm: [58, 11], hh_tm: [11, 2], hs_mau: [362, 70], hs_dich: [9, 2], hs_nt: [21, 5], hs_md: [6, 1], vs_nc: [35, 14], vs_ksd: [12, 4], vs_test: [292, 132], dt_poct: [9, 0], dt_10h: [6, 0], dt_8h: [0, 12], gp_ca: [7, 3], gp_lam: [24, 8], gp_block: [10, 3] };
  day.tab4.rows.forEach(r => { [r.hc, r.tt] = XN[r.id]; });
  day.tab4.mode24h = false;
  day.tab4.dich = [
    { name: 'Cúm A', duong: 9, am: 31 }, { name: 'Cúm B', duong: 2, am: 38 }, { name: 'RSV', duong: 7, am: 21 },
    { name: 'Adenovirus', duong: 3, am: 17 }, { name: 'SARS-CoV-2', duong: 0, am: 24 }, { name: 'Sởi (IgM / PCR)', duong: 1, am: 5 },
    { name: 'EV71 – Tay chân miệng', duong: 2, am: 6 }, { name: 'Sốt xuất huyết (NS1)', duong: 0, am: 4 }, { name: 'Mycoplasma pneumoniae', duong: 3, am: 9 }
  ];
  day.tab5 = [
    { id: 'CASE-1', sid: '24120561', ten: 'Nguyễn Minh K.', khoa: 'Huyết học', chanDoan: 'Lơ xê mi cấp dòng lympho – thiếu máu nặng', hhtm: 'Thiếu máu nặng, chỉ định truyền KHC', hsmd: '', vs: '', shpt: '', gpb: '',
      truyenMau: true, tm: { duTru: `${shiftDate(endDate, -1)}T21:40`, phat: `${shiftDate(endDate, -1)}T22:15`, chePham: 'KHC 250 ml B+ (01 túi)', truoc: 'Hgb 62 g/L', sau: 'Hgb 89 g/L' } },
    { id: 'CASE-2', sid: '24120547', ten: 'Phạm Ngọc A.', khoa: 'Thần kinh', chanDoan: 'Viêm màng não – theo dõi do virus quai bị', hhtm: '', hsmd: 'CK tăng cao > 3000 U/L → xử trí pha loãng bằng nước cất 1/10: 28.000 U/L', vs: 'Cấy DNT: âm tính sau 48h', shpt: 'PCR viêm màng não: Mumps DƯƠNG TÍNH', gpb: '', truyenMau: false, tm: emptyTM() }
  ];
}

/* ---------- Storage ---------- */
function loadAppState() {
  try {
    const savedCfg = localStorage.getItem(STORAGE_KEY_CFG);
    if (savedCfg) appConfig = { ...DEFAULT_CONFIG, ...JSON.parse(savedCfg) };
    if (appConfig.lowBlood === 2 && !appConfig._v3) appConfig.lowBlood = DEFAULT_CONFIG.lowBlood;
    appConfig._v3 = true;
    /* Đổi URL CSDL chung trong config.js → bỏ URL / mã cũ trên máy, giữ nguyên dữ liệu trên máy */
    const shared = typeof SHARED_CONFIG !== 'undefined' ? SHARED_CONFIG.DB_URL || '' : '';
    if (shared && appConfig._sharedUrl !== shared) {
      if (appConfig._sharedUrl !== undefined || appConfig.gsheetUrl) {
        localStorage.removeItem('kxn_hnh_giaoban_v3_synced');
        localStorage.removeItem('kxn_hnh_giaoban_v3_locks');
      }
      Object.assign(appConfig, { gsheetUrl: '', dbKey: '', _autoKey: '', _dbOk: false, _isAdmin: false, _sharedUrl: shared });
      localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));
    }
    const savedDB = localStorage.getItem(STORAGE_KEY_DB);
    if (savedDB) {
      reportsDB = JSON.parse(savedDB) || {};
    } else if (dbUrl()) {
      reportsDB = {};   // dùng CSDL chung → không tạo dữ liệu mẫu
    } else {
      seedInitialData(todayISO());
      localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
    }
  } catch (e) {
    console.error('Lỗi đọc dữ liệu lưu trữ:', e);
    reportsDB = {};
    seedInitialData(todayISO());
  }
  Object.keys(reportsDB).forEach(k => { reportsDB[k] = normalizeReport(reportsDB[k], k); });
}

/* URL CSDL dùng chung: cài đặt trên máy này, nếu không có thì lấy từ config.js */
/* Mã truy cập đang dùng: mã nhập tay ở Cài đặt > mã mặc định đã dò đúng > mã mặc định đầu tiên */
const sharedKeys = () => (typeof SHARED_CONFIG !== 'undefined' && Array.isArray(SHARED_CONFIG.DB_KEYS) ? SHARED_CONFIG.DB_KEYS : []);
function dbKey() { return (appConfig.dbKey || appConfig._autoKey || sharedKeys()[0] || '').trim(); }
function dbUrl() {
  return (appConfig.gsheetUrl || (typeof SHARED_CONFIG !== 'undefined' ? SHARED_CONFIG.DB_URL : '') || '').trim();
}

function saveConfig() {
  localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));
}

function getReport(dateStr) {
  if (!reportsDB[dateStr]) reportsDB[dateStr] = createEmptyDayReport(dateStr);
  return reportsDB[dateStr];
}

/* Gọi khi MỞ một ngày: ngày còn trống, chưa sửa → làm mới theo danh mục mặc định
   (thiết bị IQC, phân nhóm XN). Báo cáo đã có dữ liệu hoặc đang sửa giữ nguyên. */
function freshenReport(dateStr) {
  const rep = reportsDB[dateStr];
  if (rep && !reportHasData(rep) && !(typeof isDirty === 'function' && isDirty(dateStr))) {
    reportsDB[dateStr] = createEmptyDayReport(dateStr);
  } else if (rep && !(typeof isDirty === 'function' && isDirty(dateStr))) {
    applyDichDefaults(rep, dateStr);
  }
}

function reportHasData(rep) {
  if (!rep) return false;
  return tabFillFlags(rep).some(Boolean);
}

/* ---------- Metrics ---------- */
function num(v) { return Number(v) || 0; }
const hasText = v => String(v || '').trim().length > 0;
/* Trình duyệt tự điền nhầm đường link (URL Web App…) vào ô chữ → bỏ */
const cleanAutofill = v => (/^\s*https?:\/\/\S+\s*$/i.test(v) ? '' : v);
const isNone = v => !hasText(v) || /^\s*không\s*\.?\s*$/i.test(v);

function leaderName(rep) { return rep.tab1.staff[rep.tab1.leader] || rep.tab1.staff.find(hasText) || ''; }

function xnRowTotal(rep, r) {
  return is24h(rep) ? num(r.full) : num(r.hc) + num(r.tt);
}

function bloodRow(rep, p, g) {
  const row = rep.tab3.blood[bloodKey(p, g)] || {};
  let tui = 0, ml = 0;
  BLOOD_VOLUMES.forEach(v => { tui += num(row[v]); ml += num(row[v]) * v; });
  return { row, tui, ml };
}

function computeMetrics(rep) {
  /* IV.2 số lượng XN */
  const full = is24h(rep);
  const teamTotals = {};
  LAB_TEAMS.forEach(t => { teamTotals[t.id] = { hc: 0, tt: 0, total: 0, pct: 0 }; });
  let sumHC = 0, sumTT = 0, grandTotal = 0;
  rep.tab4.rows.forEach(x => {
    if (!x.count || !teamTotals[x.team]) return;
    const tt = teamTotals[x.team];
    if (full) { tt.total += num(x.full); grandTotal += num(x.full); }
    else {
      tt.hc += num(x.hc); tt.tt += num(x.tt); tt.total += num(x.hc) + num(x.tt);
      sumHC += num(x.hc); sumTT += num(x.tt); grandTotal += num(x.hc) + num(x.tt);
    }
  });
  LAB_TEAMS.forEach(t => { teamTotals[t.id].pct = grandTotal ? (teamTotals[t.id].total / grandTotal) * 100 : 0; });

  /* II.1 mẫu lỗi */
  const t2 = rep.tab2;
  const tongNhan = num(t2.tongNhan), errTotal = num(t2.tongLoi);
  const reasonSum = t2.reasons.reduce((s, r) => s + num(r.n), 0);
  const errRate = tongNhan > 0 ? (errTotal / tongNhan) * 100 : null;
  const errMismatch = errTotal !== reasonSum;

  /* II.2 ngoại viện */
  const extIn = t2.nhanNgoai.length;   // mỗi dòng = 1 mẫu
  const extInBN = extPatients(t2.nhanNgoai);
  const guiRows = GUI_GROUPS.flatMap(g => (t2.guiNhom?.[g.id] || []).map(r => ({ ...r, nhom: g })));
  const guiTotals = Object.fromEntries(GUI_GROUPS.map(g => { const rs = t2.guiNhom?.[g.id] || []; const sl = rs.reduce((a, r) => a + num(r.sl), 0), cho = rs.reduce((a, r) => a + guiCho(r), 0); return [g.id, { sl, cho, tra: sl - cho }]; }));
  const extOut = guiRows.reduce((a, r) => a + num(r.sl), 0);
  const extOutCho = guiRows.reduce((a, r) => a + guiCho(r), 0);
  const extPending = [
    ...t2.nhanNgoai.map(r => ({ ...r, dir: 'Nhận' })).filter(r => r.traKQ !== 'Đã trả' && (hasText(r.sid) || hasText(r.ten) || hasText(r.chiDinh))),
    ...guiRows.filter(r => guiCho(r) > 0).map(r => ({ dir: 'Gửi', donVi: r.nhom.short, chiDinh: r.ten, sid: '', ten: `còn chờ ${guiCho(r)}/${num(r.sl)}${hasText(r.ghiChu) ? ' – ' + r.ghiChu : ''}` }))
  ];

  /* III thiết bị */
  const devices = rep.tab3.devices;
  const devIssues = devices.filter(d => d.ttb !== 'Hoạt động tốt' || devHasVP(d));
  const qcViPham = devices.filter(devHasVP).length;   // số máy có vi phạm nội kiểm

  /* III kho máu */
  const byProduct = {};
  const volTotals = {};
  BLOOD_VOLUMES.forEach(v => { volTotals[v] = 0; });
  let totalTui = 0, totalMl = 0;
  BLOOD_PRODUCTS.forEach(p => {
    byProduct[p.id] = { tui: 0, ml: 0 };
    BLOOD_ABO.forEach(g => {
      const b = bloodRow(rep, p.id, g);
      byProduct[p.id].tui += b.tui; byProduct[p.id].ml += b.ml;
      BLOOD_VOLUMES.forEach(v => { volTotals[v] += num(b.row[v]); });
      totalTui += b.tui; totalMl += b.ml;
    });
  });
  const lowBlood = totalTui > 0 ? BLOOD_ABO.filter(g => bloodRow(rep, 'KHC', g).tui <= appConfig.lowBlood) : [];

  /* IV.1 mùa dịch */
  const dichPos = rep.tab4.dich.reduce((s, d) => s + num(d.duong), 0);
  const dichTested = rep.tab4.dich.reduce((s, d) => s + num(d.duong) + num(d.am), 0);

  return {
    full, teamTotals, sumHC, sumTT, grandTotal,
    tongNhan, errTotal, reasonSum, errRate, errMismatch,
    extIn, extOut, extInBN, extOutCho, guiTotals, extPending,
    devices, devIssues, qcViPham,
    byProduct, volTotals, totalTui, totalMl, lowBlood,
    dichPos, dichTested,
    cases: rep.tab5
  };
}

/* Mục có nội dung thật hay không (dùng để KHÔNG BAO GIỜ ghi đè bản trống lên dữ liệu đã có trên CSDL) */
function tabHasContent(t, data, date) {
  if (!data) return false;
  if (t === 'tab5') {
    const list = tab5ToList(data);
    return list.some(c => c && (['sid', 'ten', 'khoa', 'chanDoan', 'ngaySinh', ...LAB_TEAMS.map(x => x.id)].some(k => hasText(c[k])) || c.truyenMau || (c.nc || []).length));
  }
  let rep;
  try { rep = normalizeReport({ [t]: data }, date || currentDate); } catch (e) { return true; }
  const f = tabFillFlags(rep), t2 = rep.tab2;
  if (t === 'tab1') return f[0];
  if (t === 'tab2') return f[1] || num(t2.tongNhan) > 0 || num(t2.tongLoi) > 0 || t2.reasons.some(r => num(r.n) > 0) || hasText(t2.loiGhiChu);
  if (t === 'tab3') return f[2] || hasText(rep.tab3.hoaChat);
  if (t === 'tab4') return f[3];
  return true;
}
/* Sao lưu tự động trên máy: bản cũ của 1 mục trước khi bị thay bằng bản khác (tối đa 80 bản) */
const STORAGE_KEY_BACKUP = 'kxn_hnh_giaoban_v3_backup';
function readBackups() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY_BACKUP) || '[]') || []; } catch (e) { return []; } }
function pushBackup(date, tab, data, reason) {
  if (!tabHasContent(tab, data, date)) return;
  const list = readBackups();
  const js = JSON.stringify(data);
  if (list.some(b => b.date === date && b.tab === tab && JSON.stringify(b.data) === js)) return;
  list.unshift({ date, tab, at: new Date().toISOString(), reason, data: JSON.parse(js) });
  while (list.length > 80) list.pop();
  try { localStorage.setItem(STORAGE_KEY_BACKUP, JSON.stringify(list)); }
  catch (e) { list.splice(40); try { localStorage.setItem(STORAGE_KEY_BACKUP, JSON.stringify(list)); } catch (e2) { /* bộ nhớ đầy */ } }
}

function tabFillFlags(rep) {
  const m = computeMetrics(rep);
  return [
    rep.tab1.staff.some(hasText) || hasText(rep.tab1.ghiChu) || hasText(rep.tab1.vanBan),
    m.extIn + m.extOut > 0,
    rep.tab3.devices.some(d => hasText(d.moTa) || hasText(d.nhanDinh) || d.ttb !== 'Hoạt động tốt') || hasText(rep.tab3.haTang) || m.totalTui > 0 || hasText(rep.tab3.duTruMau),
    m.grandTotal > 0 || m.dichTested > 0,
    rep.tab5.length > 0
  ];
}

/* Bước nhập (I–II, III–IV, IV.3) đã có dữ liệu */
function stepFillFlags(rep) {
  const f = tabFillFlags(rep);
  return STEPS.map(s => s.tabs.some(t => f[t - 1]));
}

/* ---------- Utilities ---------- */
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
function csvEscape(str) {
  return `"${String(str ?? '').replace(/"/g, '""')}"`;
}
function fmtNum(n) { return Number(n || 0).toLocaleString('vi-VN'); }
function fmtPct(n, d = 1) { return n === null || n === undefined || isNaN(n) ? '—' : `${n.toFixed(d).replace('.', ',')}%`; }
