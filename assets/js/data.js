/* =========================================================================
   DATA MODEL, SAMPLE DATA & STORAGE ENGINE
   BM02.QTQL.KXN.01 v2.2 – Báo cáo giao ban Khoa Xét nghiệm
   ========================================================================= */
const STORAGE_KEY_DB = 'kxn_hnh_giaoban_v22_db';
const STORAGE_KEY_CFG = 'kxn_hnh_giaoban_v22_cfg';

const FORM_CODE = 'BM02.QTQL.KXN.01';
const FORM_VERSION = 'v2.2';

const DEPARTMENTS = [
  { id: 'hoaSinh', name: 'Hóa sinh – Miễn dịch', short: 'Hóa sinh', color: '#0f766e' },
  { id: 'huyetHoc', name: 'Huyết học tế bào', short: 'Huyết học', color: '#0284c7' },
  { id: 'dongMau', name: 'Đông máu – Truyền máu', short: 'Đông máu', color: '#be123c' },
  { id: 'viSinh', name: 'Vi sinh lâm sàng', short: 'Vi sinh', color: '#7c3aed' },
  { id: 'shpt', name: 'Sinh học phân tử (PCR)', short: 'SHPT', color: '#d97706' }
];

const BLOOD_GROUPS = [
  { id: 'O_pos', name: 'Khối hồng cầu O Rh(+)', short: 'KHC O+' },
  { id: 'A_pos', name: 'Khối hồng cầu A Rh(+)', short: 'KHC A+' },
  { id: 'B_pos', name: 'Khối hồng cầu B Rh(+)', short: 'KHC B+' },
  { id: 'AB_pos', name: 'Khối hồng cầu AB Rh(+)', short: 'KHC AB+' },
  { id: 'Rh_neg', name: 'Khối hồng cầu nhóm hiếm Rh(-)', short: 'Rh(-)' },
  { id: 'FFP', name: 'Huyết tương tươi đông lạnh (FFP)', short: 'FFP' },
  { id: 'PLT', name: 'Khối tiểu cầu gạn tách / Pool', short: 'Tiểu cầu' }
];

const CASE_TAGS = [
  { key: 'bd', label: '[BĐ] Báo động', short: '[BĐ]', cls: 'tag-bd' },
  { key: 'cayDuong', label: 'Cấy+', short: 'Cấy+', cls: 'tag-cay' },
  { key: 'tdm', label: 'TDM', short: 'TDM', cls: 'tag-tdm' },
  { key: 'xuLyKT', label: '[Xử lý KT]', short: '[Xử lý KT]', cls: 'tag-kt' },
  { key: 'tm', label: '[TM] Truyền máu', short: '[TM]', cls: 'tag-tm' },
  { key: 'bg', label: '[BG] Bàn giao', short: '[BG]', cls: 'tag-bg' }
];

/* Ngưỡng cảnh báo chất lượng (có thể chỉnh trong Cài đặt) */
const DEFAULT_CONFIG = {
  ca1Name: 'Ca Sáng',
  ca1Time: '07:30 – 13:30',
  ca2Name: 'Ca Chiều',
  ca2Time: '13:30 – 19:30',
  ca3Name: 'Ca Đêm',
  ca3Time: '19:30 – 07:30 hôm sau',
  gsheetUrl: '',
  targetTat: 95,       // % đạt TAT tối thiểu
  targetErr: 0.5,      // % mẫu lỗi tối đa
  lowBlood: 2,         // Tồn cuối ≤ ngưỡng → cảnh báo
  formIssueDate: ''    // Ngày ban hành biểu mẫu (in trên khung tên)
};

let appConfig = { ...DEFAULT_CONFIG };
let reportsDB = {};

/* ---------- Date helpers (local time, không dùng toISOString để tránh lệch múi giờ) ---------- */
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

/* ---------- Empty day ---------- */
function createEmptyDayReport(dateStr) {
  const prod = {};
  DEPARTMENTS.forEach(d => { prod[d.id] = { c1: 0, c2: 0, c3: 0 }; });
  const blood = {};
  BLOOD_GROUPS.forEach(b => { blood[b.id] = { dau: 0, nhap: 0, xuat: 0, note: '' }; });

  return {
    date: dateStr,
    tab1: { truongTua: '', hoaSinh: '', huyetHoc: '', viSinh: '', nhanMau: '', quanSo: '', ghiChu: '' },
    tab2: prod,
    tab3: {
      loiDong: 0, loiVoHC: 0, loiThieuTheTich: 0, loiSaiThongTin: 0, loiGhiChu: '',
      tatDat: 0, tatQua: 0, tatLyDo: '',
      guiVietNamCuba: 0, guiVienHuyetHoc: 0, guiLabhouse: 0, guiHaDong: 0, guiGhiChu: ''
    },
    tab4: {
      devices: [
        { id: 'dev1', name: 'Hệ thống Hóa sinh DxC 700 AU', dept: 'Hóa sinh', status: 'Hoạt động tốt', iqc: 'Đạt', note: '' },
        { id: 'dev2', name: 'Máy Huyết học Celltac G / MEK-9100', dept: 'Huyết học', status: 'Hoạt động tốt', iqc: 'Đạt', note: '' },
        { id: 'dev3', name: 'Hệ thống Cấy máu tự động BAcT/ALERT 3D', dept: 'Vi sinh', status: 'Hoạt động tốt', iqc: 'Đạt', note: '' },
        { id: 'dev4', name: 'Máy Đông máu tự động ACL TOP 350', dept: 'Đông máu', status: 'Hoạt động tốt', iqc: 'Đạt', note: '' }
      ],
      hoaChat: '',
      vatTuNhietDo: ''
    },
    tab5: [],
    tab6: { items: blood, ghiChuKhoMau: '' },
    tab7: { knChuyenMon: '', knVatTu: '', knThietBi: '', knCNTT: '' }
  };
}

/* Bảo đảm báo cáo cũ / tải từ Sheet có đủ trường */
function normalizeReport(rep, dateStr) {
  const base = createEmptyDayReport(dateStr);
  if (!rep || typeof rep !== 'object') return base;
  const out = { ...base, ...rep, date: dateStr };
  out.tab1 = { ...base.tab1, ...(rep.tab1 || {}) };
  out.tab2 = { ...base.tab2 };
  DEPARTMENTS.forEach(d => { out.tab2[d.id] = { ...base.tab2[d.id], ...((rep.tab2 || {})[d.id] || {}) }; });
  out.tab3 = { ...base.tab3, ...(rep.tab3 || {}) };
  out.tab4 = { ...base.tab4, ...(rep.tab4 || {}) };
  if (!Array.isArray(out.tab4.devices)) out.tab4.devices = base.tab4.devices;
  out.tab5 = Array.isArray(rep.tab5) ? rep.tab5 : [];
  out.tab6 = { ...base.tab6, ...(rep.tab6 || {}) };
  out.tab6.items = { ...base.tab6.items };
  BLOOD_GROUPS.forEach(b => { out.tab6.items[b.id] = { ...base.tab6.items[b.id], ...(((rep.tab6 || {}).items || {})[b.id] || {}) }; });
  out.tab7 = { ...base.tab7, ...(rep.tab7 || {}) };
  return out;
}

/* ---------- Sample data ---------- */
function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function seedInitialData(anchorDate) {
  // 12 ngày dữ liệu mẫu kết thúc ở ngày trước anchorDate
  const endDate = shiftDate(anchorDate, -1);
  const staff = ['ThS.BS Nguyễn Hoàng Nam', 'ThS.BS Trần Minh Quân', 'BSCKI Lê Thị Hương', 'CN. Vũ Đức Mạnh'];
  for (let i = 11; i >= 0; i--) {
    const ds = shiftDate(endDate, -i);
    const rnd = seededRandom(Number(ds.replaceAll('-', '')));
    const rep = createEmptyDayReport(ds);
    const weekendFactor = ['Thứ Bảy', 'Chủ nhật'].includes(weekdayVN(ds)) ? 0.62 : 1;
    const f = (base) => Math.round(base * weekendFactor * (0.85 + rnd() * 0.3));
    rep.tab1 = {
      truongTua: staff[i % staff.length],
      hoaSinh: 'CN. Lê Thu Hà', huyetHoc: 'CN. Vũ Đức Mạnh', viSinh: 'CN. Phạm Thị Lan', nhanMau: 'KTV. Đỗ Minh Tuấn',
      quanSo: 'Đủ 5/5 vị trí trực theo lịch phân công', ghiChu: ''
    };
    rep.tab2 = {
      hoaSinh: { c1: f(330), c2: f(205), c3: f(100) },
      huyetHoc: { c1: f(255), c2: f(165), c3: f(88) },
      dongMau: { c1: f(70), c2: f(44), c3: f(24) },
      viSinh: { c1: f(95), c2: f(50), c3: f(20) },
      shpt: { c1: f(40), c2: f(22), c3: f(7) }
    };
    const total = Object.values(rep.tab2).reduce((s, r) => s + r.c1 + r.c2 + r.c3, 0);
    rep.tab3.loiDong = Math.floor(rnd() * 4);
    rep.tab3.loiVoHC = Math.floor(rnd() * 5);
    rep.tab3.loiThieuTheTich = Math.floor(rnd() * 3);
    rep.tab3.loiSaiThongTin = Math.floor(rnd() * 2);
    rep.tab3.tatQua = Math.round(total * (0.012 + rnd() * 0.04));
    rep.tab3.tatDat = total - rep.tab3.tatQua;
    rep.tab3.guiVietNamCuba = Math.floor(rnd() * 4);
    rep.tab3.guiVienHuyetHoc = Math.floor(rnd() * 3);
    rep.tab3.guiLabhouse = Math.floor(rnd() * 5);
    rep.tab3.guiHaDong = Math.floor(rnd() * 2);
    rep.tab4.devices.forEach(d => { d.note = 'IQC đầu ca đạt'; });
    const stock = { O_pos: 18, A_pos: 12, B_pos: 14, AB_pos: 5, Rh_neg: 2, FFP: 20, PLT: 4 };
    BLOOD_GROUPS.forEach(b => {
      const dau = Math.max(0, stock[b.id] + Math.round((rnd() - 0.5) * 6));
      const xuat = Math.min(dau, Math.floor(rnd() * 5));
      rep.tab6.items[b.id] = { dau, nhap: Math.floor(rnd() * 5), xuat, note: '' };
    });
    rep.tab7 = { knChuyenMon: 'Không', knVatTu: 'Không', knThietBi: 'Không', knCNTT: 'Không' };
    reportsDB[ds] = rep;
  }

  // Ngày hôm qua của endDate: 1 ca bàn giao chưa xong
  const dPrev = shiftDate(endDate, -1);
  reportsDB[dPrev].tab5 = [{
    id: 'CASE-S-01',
    sid: 'BN-0419 (Khoa Hồi sức tích cực)',
    summary: 'Bệnh nhi 14 tháng tuổi sốc nhiễm khuẩn, cấy máu chai hiếu khí dương tính sơ bộ cầu khuẩn Gram (+), đang chờ định danh & kháng sinh đồ tự động.',
    tags: { bd: true, cayDuong: true, tdm: false, xuLyKT: false, tm: false, bg: true },
    tmInfo: { chePham: '', nhomMau: '', theTich: '', soTui: '' },
    bgInfo: { trangThai: 'Chưa xong', han: `14:00 ngày ${formatDateVN(endDate)}`, nguoiNhan: 'CN. Phạm Thị Lan (Tổ Vi sinh)' }
  }];

  // Ngày endDate: báo cáo mẫu đầy đủ
  const day = reportsDB[endDate];
  day.tab1 = {
    truongTua: 'ThS.BS Nguyễn Hoàng Nam', hoaSinh: 'CN. Lê Thu Hà', huyetHoc: 'CN. Vũ Đức Mạnh',
    viSinh: 'CN. Phạm Thị Lan', nhanMau: 'KTV. Đỗ Minh Tuấn', quanSo: 'Đủ 5/5 vị trí trực theo lịch phân công',
    ghiChu: 'Tua trực phối hợp nhịp nhàng giữa các bộ phận, xử lý kịp thời các mẫu cấp cứu từ Khoa Cấp cứu & Hồi sức tích cực.'
  };
  day.tab2 = {
    hoaSinh: { c1: 342, c2: 215, c3: 108 }, huyetHoc: { c1: 268, c2: 174, c3: 92 },
    dongMau: { c1: 74, c2: 46, c3: 25 }, viSinh: { c1: 98, c2: 52, c3: 21 }, shpt: { c1: 42, c2: 24, c3: 8 }
  };
  day.tab3 = {
    loiDong: 2, loiVoHC: 3, loiThieuTheTich: 1, loiSaiThongTin: 0,
    loiGhiChu: 'Khoa Nhi tổng hợp (2 mẫu vỡ HC), Hồi sức sơ sinh (2 mẫu đông), Cấp cứu (1 thiếu thể tích) – Đã liên hệ điều dưỡng lấy lại mẫu.',
    tatDat: 1554, tatQua: 35,
    tatLyDo: '21 mẫu đông máu & hóa sinh cần pha loãng/chạy lại kiểm tra ngưỡng báo động; 14 mẫu vi sinh hội chẩn kết quả.',
    guiVietNamCuba: 3, guiVienHuyetHoc: 2, guiLabhouse: 4, guiHaDong: 1,
    guiGhiChu: 'Định danh nhóm máu khó & sàng lọc kháng thể bất thường (2), Tủy đồ/Huyết tủy đồ (3), XN chuyên sâu chuyển hóa (5).'
  };
  day.tab4 = {
    devices: [
      { id: 'dev1', name: 'Hệ thống Hóa sinh tự động DxC 700 AU', dept: 'Hóa sinh', status: 'Hoạt động tốt', iqc: 'Đạt', note: 'Chạy IQC 2 mức đầu giờ sáng đạt chuẩn' },
      { id: 'dev2', name: 'Máy phân tích Huyết học Celltac G / MEK-9100', dept: 'Huyết học', status: 'Hoạt động tốt', iqc: 'Đạt', note: 'Bảo dưỡng rửa buồng đếm cuối ca đêm' },
      { id: 'dev3', name: 'Hệ thống Cấy máu tự động BAcT/ALERT 3D', dept: 'Vi sinh', status: 'Hoạt động tốt', iqc: 'Đạt', note: 'Theo dõi 18 chai cấy máu đang ủ' },
      { id: 'dev4', name: 'Máy Đông máu tự động ACL TOP 350', dept: 'Đông máu', status: 'Bảo trì / Hiệu chuẩn', iqc: 'Cảnh báo', note: 'QC mức 2 lệch +2.1 SD (quy tắc 1-2s), đã hiệu chuẩn lại đạt' }
    ],
    hoaChat: 'Hóa chất Hóa sinh, Huyết học, Đông máu đủ dùng cho 10 ngày tới. Thuốc thử Khí máu còn 45 test (đã dự trù kho dược).',
    vatTuNhietDo: 'Nhiệt độ tủ bảo quản hóa chất 2–8°C: 4.5°C; Tủ âm sâu -20°C: -21.0°C; Nhiệt độ phòng XN: 22.5°C, độ ẩm 58%.'
  };
  day.tab5 = [
    {
      id: 'CASE-S-02', sid: 'BN-1082 (Khoa Hồi sức tích cực)',
      summary: 'Bệnh nhi 8 tháng tuổi, Kali máu 6.8 mmol/L (giá trị báo động), đã kiểm tra loại trừ vỡ hồng cầu, gọi điện báo trực tiếp BS điều trị lúc 09:15.',
      tags: { bd: true, cayDuong: false, tdm: false, xuLyKT: true, tm: false, bg: false },
      tmInfo: { chePham: '', nhomMau: '', theTich: '', soTui: '' }, bgInfo: { trangThai: 'Đã xong', han: '', nguoiNhan: '' }
    },
    {
      id: 'CASE-S-03', sid: 'BN-1145 (Khoa Huyết học – Ung bướu)',
      summary: 'Bệnh nhi 4 tuổi giảm 3 dòng tế bào máu ngoại vi (Hb 58 g/L, Tiểu cầu 18 G/L), chỉ định truyền chế phẩm máu cấp cứu.',
      tags: { bd: true, cayDuong: false, tdm: false, xuLyKT: false, tm: true, bg: false },
      tmInfo: { chePham: 'Khối hồng cầu lọc bạch cầu + Khối tiểu cầu gạn tách', nhomMau: 'O Rh(+)', theTich: '250 ml KHC + 150 ml TC', soTui: '02 túi' },
      bgInfo: { trangThai: 'Đã xong', han: '', nguoiNhan: '' }
    },
    {
      id: 'CASE-S-04', sid: 'BN-1204 (Khoa Sơ sinh)',
      summary: 'Theo dõi nồng độ thuốc Vancomycin đáy (TDM) trước liều thứ 4; mẫu lấy lúc 06:30 sáng nay đang chạy phân tích miễn dịch.',
      tags: { bd: false, cayDuong: false, tdm: true, xuLyKT: false, tm: false, bg: true },
      tmInfo: { chePham: '', nhomMau: '', theTich: '', soTui: '' },
      bgInfo: { trangThai: 'Chưa xong', han: `10:30 ngày ${formatDateVN(anchorDate)}`, nguoiNhan: 'CN. Lê Thu Hà (Tổ Hóa sinh)' }
    }
  ];
  day.tab6 = {
    items: {
      O_pos: { dau: 18, nhap: 6, xuat: 4, note: 'Hạn dùng xa (>25 ngày)' },
      A_pos: { dau: 12, nhap: 4, xuat: 2, note: 'Ổn định' },
      B_pos: { dau: 14, nhap: 2, xuat: 3, note: 'Ổn định' },
      AB_pos: { dau: 5, nhap: 0, xuat: 1, note: 'Dự trù thêm 2 ĐV' },
      Rh_neg: { dau: 2, nhap: 0, xuat: 0, note: 'Nhóm hiếm bảo quản riêng' },
      FFP: { dau: 20, nhap: 5, xuat: 3, note: 'Tủ -30°C đạt chuẩn' },
      PLT: { dau: 4, nhap: 3, xuat: 2, note: 'Máy lắc tiểu cầu 22°C' }
    },
    ghiChuKhoMau: 'Kho máu đảm bảo an toàn phục vụ cấp cứu và phẫu thuật trong 24h tới. Sinh phẩm định nhóm ABO/Rh và gelcard Coombs đủ cơ số.'
  };
  day.tab7 = {
    knChuyenMon: 'Đề nghị các khoa lâm sàng lưu ý lắc nhẹ ống chống đông EDTA ngay sau lấy máu nhi để giảm tỉ lệ mẫu đông.',
    knVatTu: 'Bổ sung sớm lô thuốc thử Khí máu động mạch theo phiếu dự trù tuần.',
    knThietBi: 'Không',
    knCNTT: 'Đề nghị phòng CNTT kiểm tra cảnh báo âm thanh khi có kết quả giá trị báo động trên phần mềm LIS.'
  };
}

/* ---------- Storage ---------- */
function loadAppState() {
  try {
    const savedCfg = localStorage.getItem(STORAGE_KEY_CFG);
    if (savedCfg) appConfig = { ...DEFAULT_CONFIG, ...JSON.parse(savedCfg) };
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

/* Báo cáo có dữ liệu thật hay chỉ là khung trống */
function reportHasData(rep) {
  if (!rep) return false;
  return tabFillFlags(rep).some(Boolean);
}

/* ---------- Metrics ---------- */
function num(v) { return Number(v) || 0; }

function bloodEnd(it) { return num(it?.dau) + num(it?.nhap) - num(it?.xuat); }

function computeMetrics(rep) {
  let sumC1 = 0, sumC2 = 0, sumC3 = 0;
  const deptTotals = {};
  DEPARTMENTS.forEach(d => {
    const row = rep.tab2[d.id] || {};
    const c1 = num(row.c1), c2 = num(row.c2), c3 = num(row.c3);
    deptTotals[d.id] = { c1, c2, c3, total: c1 + c2 + c3, pct: 0 };
    sumC1 += c1; sumC2 += c2; sumC3 += c3;
  });
  const grandTotal = sumC1 + sumC2 + sumC3;
  DEPARTMENTS.forEach(d => {
    deptTotals[d.id].pct = grandTotal > 0 ? (deptTotals[d.id].total / grandTotal) * 100 : 0;
  });

  const t3 = rep.tab3;
  const errTotal = num(t3.loiDong) + num(t3.loiVoHC) + num(t3.loiThieuTheTich) + num(t3.loiSaiThongTin);
  const errRate = grandTotal > 0 ? (errTotal / grandTotal) * 100 : 0;

  const tatDat = num(t3.tatDat), tatQua = num(t3.tatQua);
  const tatTotal = tatDat + tatQua;
  const tatRate = tatTotal > 0 ? (tatDat / tatTotal) * 100 : null;

  const extTotal = num(t3.guiVietNamCuba) + num(t3.guiVienHuyetHoc) + num(t3.guiLabhouse) + num(t3.guiHaDong);

  const cases = rep.tab5 || [];
  const cnt = k => cases.filter(c => c.tags?.[k]).length;
  const countBGPending = cases.filter(c => c.tags?.bg && c.bgInfo?.trangThai !== 'Đã xong').length;

  const devices = rep.tab4.devices || [];
  const devIssues = devices.filter(d => d.status !== 'Hoạt động tốt' || d.iqc !== 'Đạt');

  const lowBlood = BLOOD_GROUPS.filter(b => {
    const it = rep.tab6.items[b.id];
    return (num(it?.dau) + num(it?.nhap) + num(it?.xuat) > 0) && bloodEnd(it) <= appConfig.lowBlood;
  });

  return {
    deptTotals, sumC1, sumC2, sumC3, grandTotal,
    errTotal, errRate, tatDat, tatQua, tatTotal, tatRate, extTotal,
    cases,
    countBD: cnt('bd'), countCay: cnt('cayDuong'), countTDM: cnt('tdm'),
    countKT: cnt('xuLyKT'), countTM: cnt('tm'), countBG: cnt('bg'), countBGPending,
    devices, devIssues, lowBlood
  };
}

function tabFillFlags(rep) {
  const m = computeMetrics(rep);
  const txt = v => String(v || '').trim().length > 0;
  return [
    Object.values(rep.tab1).some(txt),
    m.grandTotal > 0,
    m.errTotal > 0 || m.tatTotal > 0 || m.extTotal > 0 || txt(rep.tab3.loiGhiChu),
    rep.tab4.devices.some(d => txt(d.note)) || txt(rep.tab4.hoaChat) || txt(rep.tab4.vatTuNhietDo),
    rep.tab5.length > 0,
    Object.values(rep.tab6.items).some(i => num(i.dau) + num(i.nhap) + num(i.xuat) > 0),
    Object.values(rep.tab7).some(txt)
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
function fmtPct(n, d = 1) { return n === null || n === undefined ? '—' : `${n.toFixed(d).replace('.', ',')}%`; }
