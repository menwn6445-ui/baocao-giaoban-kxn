/* =========================================================================
   DATA MODEL, SAMPLE DATA & STORAGE ENGINE
   BM02.QTQL.KXN.01 – Báo cáo giao ban Khoa Xét nghiệm – BV Nhi Hà Nội
   Cấu trúc 6 mục nhập:
     tab1  I.   Ca trực
     tab2  II.  Mẫu lỗi tiền phân tích – Mẫu ngoại viện
     tab3  III. Quản lý kỹ thuật – Hạ tầng – Kho
     tab4  IV.  Báo cáo số liệu XN (1. Mùa dịch, 2. Số lượng XN)
     tab5  IV.3 Ca bệnh đặc biệt
     tab6  V.   Kiến nghị & đề xuất
   ========================================================================= */
const STORAGE_KEY_DB = 'kxn_hnh_giaoban_v3_db';
const STORAGE_KEY_CFG = 'kxn_hnh_giaoban_v22_cfg';

const FORM_CODE = 'BM02.QTQL.KXN.01';
const FORM_VERSION = 'v2.2';
const TAB_COUNT = 6;
const TAB_KEYS = ['tab1', 'tab2', 'tab3', 'tab4', 'tab5', 'tab6'];

/* Các tổ chuyên môn – dùng chung cho thiết bị, số lượng XN, ca bệnh đặc biệt */
const LAB_TEAMS = [
  { id: 'hhtm', name: 'Huyết học – Đông máu – Truyền máu', short: 'HH – TM', color: '#be123c' },
  { id: 'hsmd', name: 'Hóa sinh – Miễn dịch', short: 'HS – MD', color: '#0B78B8' },
  { id: 'vs', name: 'Vi sinh', short: 'Vi sinh', color: '#7c3aed' },
  { id: 'shpt', name: 'Di truyền – SHPT', short: 'DT – SHPT', color: '#d97706' },
  { id: 'gpb', name: 'Giải phẫu bệnh', short: 'GPB', color: '#21B4C0' }
];
const TEAM_BY_ID = Object.fromEntries(LAB_TEAMS.map(t => [t.id, t]));

/* IV.2 – Phân nhóm chi tiết số lượng XN */
const XN_ROWS = [
  { id: 'hh1', team: 'hhtm', label: 'Huyết học / Huyết đồ / Đông máu / Truyền máu' },
  { id: 'hs1', team: 'hsmd', label: 'Hóa sinh máu + Khí máu + Nước tiểu + Miễn dịch' },
  { id: 'hs2', team: 'hsmd', label: 'Hóa sinh – Miễn dịch khác' },
  { id: 'vs1', team: 'vs', label: 'Vi sinh nuôi cấy (Test nhanh)' },
  { id: 'vs2', team: 'vs', label: 'Vi sinh thường quy (Test nhanh, nhuộm soi – Tại viện)' },
  { id: 'dt1', team: 'shpt', label: 'XN Di truyền – SHPT' },
  { id: 'gp1', team: 'gpb', label: 'Mô bệnh học / Tế bào học (Tại viện)' }
];
const XN_HC_LABEL = 'Hành chính (06h–16h30)';
const XN_TT_LABEL = 'Tua trực (16h30–06h)';
const XN_24_LABEL = 'Trực 24h (06h–06h)';

/* IV.1 – Mùa dịch: danh mục mặc định (sửa / thêm được trên form) */
const DEFAULT_DICH = ['Cúm A', 'Cúm B', 'RSV', 'Adenovirus', 'SARS-CoV-2', 'Sởi (IgM / PCR)', 'EV71 – Tay chân miệng', 'Sốt xuất huyết (NS1)', 'Mycoplasma pneumoniae'];

/* II.1 – Lý do mẫu lỗi mặc định */
const DEFAULT_ERR_REASONS = ['Vỡ hồng cầu', 'Mẫu đông', 'Sai chống đông'];

/* II.2 – Đơn vị ngoại viện gợi ý */
const EXT_IN_UNITS = ['BV Bỏng Quốc gia', 'BV Hữu nghị Việt Nam – Cuba'];
const EXT_OUT_UNITS = ['Labhouse', 'Viện Huyết học – Truyền máu TW'];
const EXT_CHANNELS = ['Zalo', 'Điện thoại', 'Phần mềm LIS', 'Bản giấy'];

/* III – Thiết bị: trạng thái và QC */
const DEV_STATUS = ['Hoạt động tốt', 'Bảo trì / Hiệu chuẩn', 'Hỏng / Tạm dừng'];
const DEV_QC = ['Đạt', 'Cảnh báo', 'Không đạt', 'Chưa chạy'];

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
  gsheetUrl: '',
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
    { id: 'dev1', team: 'hsmd', name: 'Hệ thống Hóa sinh DxC 700 AU', ttb: 'Hoạt động tốt', qc: 'Đạt', loi: '' },
    { id: 'dev2', team: 'hsmd', name: 'Hệ thống Miễn dịch', ttb: 'Hoạt động tốt', qc: 'Đạt', loi: '' },
    { id: 'dev3', team: 'hhtm', name: 'Máy Huyết học tế bào', ttb: 'Hoạt động tốt', qc: 'Đạt', loi: '' },
    { id: 'dev4', team: 'hhtm', name: 'Máy Đông máu tự động', ttb: 'Hoạt động tốt', qc: 'Đạt', loi: '' },
    { id: 'dev5', team: 'vs', name: 'Hệ thống Cấy máu tự động', ttb: 'Hoạt động tốt', qc: 'Đạt', loi: '' },
    { id: 'dev6', team: 'shpt', name: 'Hệ thống Real-time PCR', ttb: 'Hoạt động tốt', qc: 'Đạt', loi: '' }
  ];
}
function emptyExtRow(unit = '') {
  return { id: 'EX' + Date.now() + Math.floor(Math.random() * 1000), donVi: unit, soMau: 1, sid: '', khoa: '', chiDinh: '', traKQ: 'Chưa trả', nguoiTra: '', kenh: 'Zalo' };
}
function emptyCase() {
  const c = { id: 'CASE-' + Date.now() + Math.floor(Math.random() * 1000), sid: '', ten: '', khoa: '' };
  LAB_TEAMS.forEach(t => { c[t.id] = ''; });
  return c;
}

function createEmptyDayReport(dateStr) {
  const xn = {};
  XN_ROWS.forEach(r => { xn[r.id] = { hc: 0, tt: 0, full: 0, note: '' }; });
  return {
    date: dateStr,
    tab1: { staff: ['', '', '', ''], leader: 0, ghiChu: '', vanBan: '' },
    tab2: {
      tongNhan: 0, tongLoi: 0,
      reasons: DEFAULT_ERR_REASONS.map(name => ({ name, n: 0 })),
      loiGhiChu: '',
      nhanNgoai: [], guiNgoai: []
    },
    tab3: { devices: defaultDevices(), haTang: '', blood: emptyBlood(), duTruMau: '', hoaChat: '' },
    tab4: { dich: DEFAULT_DICH.map(name => ({ name, duong: 0, am: 0 })), mode24h: null, xn },
    tab5: [],
    tab6: { knChuyenMon: '', knVatTu: '', knThietBi: '', knCNTT: '' }
  };
}

/* Bảo đảm báo cáo cũ / tải từ Sheet có đủ trường đúng kiểu */
function normalizeReport(rep, dateStr) {
  const base = createEmptyDayReport(dateStr);
  if (!rep || typeof rep !== 'object') return base;
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const arr = (x, fb) => (Array.isArray(x) ? x : fb);
  const out = { date: dateStr };

  const t1 = obj(rep.tab1);
  out.tab1 = { ...base.tab1, ...t1, staff: arr(t1.staff, base.tab1.staff).map(s => String(s ?? '')) };
  while (out.tab1.staff.length < 4) out.tab1.staff.push('');
  out.tab1.leader = Math.min(Math.max(0, num(out.tab1.leader)), out.tab1.staff.length - 1);

  const t2 = obj(rep.tab2);
  out.tab2 = {
    ...base.tab2, ...t2,
    reasons: arr(t2.reasons, base.tab2.reasons),
    nhanNgoai: arr(t2.nhanNgoai, []), guiNgoai: arr(t2.guiNgoai, [])
  };

  const t3 = obj(rep.tab3);
  out.tab3 = { ...base.tab3, ...t3, devices: arr(t3.devices, base.tab3.devices), blood: emptyBlood() };
  Object.keys(out.tab3.blood).forEach(k => { out.tab3.blood[k] = { ...out.tab3.blood[k], ...obj(obj(t3.blood)[k]) }; });

  const t4 = obj(rep.tab4);
  out.tab4 = { ...base.tab4, ...t4, dich: arr(t4.dich, base.tab4.dich), xn: { ...base.tab4.xn } };
  XN_ROWS.forEach(r => { out.tab4.xn[r.id] = { ...base.tab4.xn[r.id], ...obj(obj(t4.xn)[r.id]) }; });

  out.tab5 = arr(rep.tab5, []).filter(c => c && typeof c === 'object' && !c.tags);
  out.tab6 = { ...base.tab6, ...obj(rep.tab6) };
  return out;
}

/* ---------- Sample data ---------- */
function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function seedInitialData(anchorDate) {
  const endDate = shiftDate(anchorDate, -1);
  const crew = [
    ['ThS.BS Nguyễn Hoàng Nam', 'CN. Lê Thu Hà', 'CN. Vũ Đức Mạnh', 'KTV. Đỗ Minh Tuấn'],
    ['ThS.BS Trần Minh Quân', 'CN. Phạm Thị Lan', 'CN. Hoàng Văn Sơn', 'KTV. Ngô Thị Mai'],
    ['BSCKI Lê Thị Hương', 'CN. Bùi Quang Huy', 'CN. Đặng Thu Trang', 'KTV. Phan Văn Long']
  ];
  const baseXN = { hh1: [321, 62], hs1: [395, 78], hs2: [3, 0], vs1: [35, 14], vs2: [304, 136], dt1: [15, 12], gp1: [7, 3] };
  for (let i = 11; i >= 0; i--) {
    const ds = shiftDate(endDate, -i);
    const rnd = seededRandom(Number(ds.replaceAll('-', '')));
    const rep = createEmptyDayReport(ds);
    const wk = isWeekendPeriod(ds);
    const f = (b, k = 1) => Math.round(b * k * (0.85 + rnd() * 0.3));
    rep.tab1.staff = [...crew[i % 3]];
    XN_ROWS.forEach(r => {
      const [hc, tt] = baseXN[r.id];
      rep.tab4.xn[r.id] = wk ? { hc: 0, tt: 0, full: f(hc + tt, 0.62), note: '' } : { hc: f(hc), tt: f(tt), full: 0, note: '' };
    });
    const total = XN_ROWS.reduce((s, r) => s + xnRowTotal(rep, r.id), 0);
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
    rep.tab6 = { knChuyenMon: 'Không', knVatTu: 'Không', knThietBi: 'Không', knCNTT: 'Không' };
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
      { id: 'EX1', donVi: 'BV Bỏng Quốc gia', soMau: 1, sid: '24120518 / BN Lê Minh H.', khoa: 'Hồi sức bỏng', chiDinh: 'Vancomycin (nồng độ đáy)', traKQ: 'Đã trả', nguoiTra: 'CN. Lê Thu Hà', kenh: 'Zalo' },
      { id: 'EX2', donVi: 'BV Hữu nghị Việt Nam – Cuba', soMau: 2, sid: '24120533 / BN Trần Gia B.', khoa: 'Tai mũi họng', chiDinh: 'Cấy mủ tai + Kháng sinh đồ', traKQ: 'Chưa trả', nguoiTra: '', kenh: 'Điện thoại' }
    ],
    guiNgoai: [
      { id: 'EX3', donVi: 'Labhouse', soMau: 1, sid: '24120547 / BN Phạm Ngọc A.', khoa: 'Thần kinh', chiDinh: 'PCR Mumps dịch não tủy', traKQ: 'Đã trả', nguoiTra: 'CN. Vũ Đức Mạnh', kenh: 'Phần mềm LIS' },
      { id: 'EX4', donVi: 'Viện Huyết học – Truyền máu TW', soMau: 1, sid: '24120552 / BN Đỗ Thảo V.', khoa: 'Huyết học', chiDinh: 'Định nhóm máu khó, sàng lọc kháng thể bất thường', traKQ: 'Chưa trả', nguoiTra: '', kenh: 'Điện thoại' }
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
  day.tab3.devices[0].loi = '';
  day.tab3.devices[3] = { ...day.tab3.devices[3], qc: 'Cảnh báo', loi: 'QC mức 2 PT lệch +2.1SD (1-2s) – đã hiệu chuẩn lại, chạy QC đạt' };
  const XN = { hh1: [321, 62, 'Tại viện'], hs1: [395, 78, 'Tại viện'], hs2: [3, 0, ''], vs1: [35, 14, ''], vs2: [304, 136, 'Tại viện'], dt1: [15, 12, 'Tại viện: 26 | Gửi Labhouse PCR: 1'], gp1: [7, 3, 'Tại viện'] };
  Object.entries(XN).forEach(([id, [hc, tt, note]]) => { day.tab4.xn[id] = { hc, tt, full: 0, note }; });
  day.tab4.mode24h = false;
  day.tab4.dich = [
    { name: 'Cúm A', duong: 9, am: 31 }, { name: 'Cúm B', duong: 2, am: 38 }, { name: 'RSV', duong: 7, am: 21 },
    { name: 'Adenovirus', duong: 3, am: 17 }, { name: 'SARS-CoV-2', duong: 0, am: 24 }, { name: 'Sởi (IgM / PCR)', duong: 1, am: 5 },
    { name: 'EV71 – Tay chân miệng', duong: 2, am: 6 }, { name: 'Sốt xuất huyết (NS1)', duong: 0, am: 4 }, { name: 'Mycoplasma pneumoniae', duong: 3, am: 9 }
  ];
  day.tab5 = [
    { id: 'CASE-1', sid: '24120561', ten: 'Nguyễn Minh K.', khoa: 'Huyết học', hhtm: 'Truyền KHC 250 ml B+. Hgb trước truyền 62 g/L → sau truyền 89 g/L', hsmd: '', vs: '', shpt: '', gpb: '' },
    { id: 'CASE-2', sid: '24120547', ten: 'Phạm Ngọc A.', khoa: 'Thần kinh', hhtm: '', hsmd: 'CK tăng cao > 3000 U/L → xử trí pha loãng bằng nước cất 1/10: 28.000 U/L', vs: 'Cấy DNT: âm tính sau 48h', shpt: 'PCR viêm màng não: Mumps DƯƠNG TÍNH', gpb: '' }
  ];
  day.tab6 = {
    knChuyenMon: 'Đề nghị các khoa lâm sàng lắc nhẹ ống chống đông ngay sau lấy máu để giảm mẫu đông.',
    knVatTu: 'Bổ sung sớm 02 túi KHC B+ theo phiếu dự trù.',
    knThietBi: 'Không',
    knCNTT: 'Đề nghị Phòng CNTT kiểm tra đường truyền LIS ban đêm.'
  };
}

/* ---------- Storage ---------- */
function loadAppState() {
  try {
    const savedCfg = localStorage.getItem(STORAGE_KEY_CFG);
    if (savedCfg) appConfig = { ...DEFAULT_CONFIG, ...JSON.parse(savedCfg) };
    if (appConfig.lowBlood === 2 && !appConfig._v3) appConfig.lowBlood = DEFAULT_CONFIG.lowBlood;
    appConfig._v3 = true;
    const savedDB = localStorage.getItem(STORAGE_KEY_DB);
    if (savedDB) {
      reportsDB = JSON.parse(savedDB) || {};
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

function saveConfig() {
  localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));
}

function getReport(dateStr) {
  if (!reportsDB[dateStr]) reportsDB[dateStr] = createEmptyDayReport(dateStr);
  return reportsDB[dateStr];
}

function reportHasData(rep) {
  if (!rep) return false;
  return tabFillFlags(rep).some(Boolean);
}

/* ---------- Metrics ---------- */
function num(v) { return Number(v) || 0; }
const hasText = v => String(v || '').trim().length > 0;
const isNone = v => !hasText(v) || /^\s*không\s*\.?\s*$/i.test(v);

function leaderName(rep) { return rep.tab1.staff[rep.tab1.leader] || rep.tab1.staff.find(hasText) || ''; }

function xnRowTotal(rep, id) {
  const r = rep.tab4.xn[id] || {};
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
  XN_ROWS.forEach(r => {
    const x = rep.tab4.xn[r.id];
    const tt = teamTotals[r.team];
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
  const sumSamples = rows => rows.reduce((s, r) => s + num(r.soMau), 0);
  const extIn = sumSamples(t2.nhanNgoai), extOut = sumSamples(t2.guiNgoai);
  const extPending = [...t2.nhanNgoai.map(r => ({ ...r, dir: 'Nhận' })), ...t2.guiNgoai.map(r => ({ ...r, dir: 'Gửi' }))]
    .filter(r => r.traKQ !== 'Đã trả' && (hasText(r.sid) || hasText(r.chiDinh)));

  /* III thiết bị */
  const devices = rep.tab3.devices;
  const devIssues = devices.filter(d => d.ttb !== 'Hoạt động tốt' || d.qc !== 'Đạt' || !isNone(d.loi));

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
    extIn, extOut, extPending,
    devices, devIssues,
    byProduct, volTotals, totalTui, totalMl, lowBlood,
    dichPos, dichTested,
    cases: rep.tab5
  };
}

function tabFillFlags(rep) {
  const m = computeMetrics(rep);
  return [
    rep.tab1.staff.some(hasText) || hasText(rep.tab1.ghiChu) || hasText(rep.tab1.vanBan),
    m.tongNhan > 0 || m.errTotal > 0 || m.extIn + m.extOut > 0,
    rep.tab3.devices.some(d => hasText(d.loi)) || hasText(rep.tab3.haTang) || m.totalTui > 0 || hasText(rep.tab3.duTruMau),
    m.grandTotal > 0 || m.dichTested > 0,
    rep.tab5.length > 0,
    Object.values(rep.tab6).some(hasText)
  ];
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
