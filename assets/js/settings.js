/* =========================================================================
   VIEW: CÀI ĐẶT, CSV POWER BI, SAO LƯU / KHÔI PHỤC
   ========================================================================= */
function initSettings() {
  document.getElementById('btn-save-cfg').addEventListener('click', saveSettings);
  document.getElementById('btn-save-url').addEventListener('click', saveSettings);
  document.getElementById('btn-pull-sheet').addEventListener('click', pullFromGoogleSheets);
  document.getElementById('btn-copy-csv').addEventListener('click', copyMonthlyCSV);
  document.getElementById('btn-dl-csv').addEventListener('click', downloadMonthlyCSV);
  document.getElementById('btn-backup').addEventListener('click', downloadBackup);
  document.getElementById('file-restore').addEventListener('change', restoreBackup);
  document.getElementById('btn-clear-day').addEventListener('click', () => {
    if (!confirm(`Xóa toàn bộ báo cáo ngày ${formatDateVN(currentDate)}? Không thể hoàn tác.`)) return;
    delete reportsDB[currentDate];
    persistDB();
    renderSettingsView();
    showToast(`🗑 Đã xóa báo cáo ngày ${formatDateVN(currentDate)}`);
  });
  document.getElementById('btn-clear-all').addEventListener('click', () => {
    if (!confirm('Xóa TOÀN BỘ dữ liệu báo cáo trên máy này? Hãy tải bản sao lưu trước. Không thể hoàn tác.')) return;
    if (prompt('Gõ XOA để xác nhận') !== 'XOA') return;
    reportsDB = {};
    persistDB();
    renderSettingsView();
    showToast('🗑 Đã xóa toàn bộ dữ liệu');
  });
}

function renderSettingsView() {
  [1, 2, 3].forEach(i => {
    document.getElementById(`cfg-ca${i}-name`).value = appConfig[`ca${i}Name`];
    document.getElementById(`cfg-ca${i}-time`).value = appConfig[`ca${i}Time`];
  });
  document.getElementById('cfg-target-tat').value = appConfig.targetTat;
  document.getElementById('cfg-target-err').value = appConfig.targetErr;
  document.getElementById('cfg-low-blood').value = appConfig.lowBlood;
  document.getElementById('cfg-issue-date').value = appConfig.formIssueDate || '';
  document.getElementById('cfg-gsheet-url').value = appConfig.gsheetUrl || '';

  const badge = document.getElementById('gsheet-status-badge');
  badge.textContent = appConfig.gsheetUrl ? '● Đã cấu hình đồng bộ' : 'Chưa cấu hình';
  badge.className = `badge ${appConfig.gsheetUrl ? 'ok' : ''}`;

  document.getElementById('csv-preview-box').value = generateMonthlyCSV();

  const n = Object.keys(reportsDB).filter(k => reportHasData(reportsDB[k])).length;
  const size = new Blob([localStorage.getItem(STORAGE_KEY_DB) || '']).size;
  document.getElementById('storage-info').textContent = `Đang lưu ${n} ngày báo cáo · dung lượng ${(size / 1024).toFixed(1)} KB trong trình duyệt.`;
}

function saveSettings() {
  [1, 2, 3].forEach(i => {
    appConfig[`ca${i}Name`] = document.getElementById(`cfg-ca${i}-name`).value.trim() || DEFAULT_CONFIG[`ca${i}Name`];
    appConfig[`ca${i}Time`] = document.getElementById(`cfg-ca${i}-time`).value.trim() || DEFAULT_CONFIG[`ca${i}Time`];
  });
  appConfig.targetTat = Number(document.getElementById('cfg-target-tat').value) || DEFAULT_CONFIG.targetTat;
  appConfig.targetErr = Number(document.getElementById('cfg-target-err').value) || DEFAULT_CONFIG.targetErr;
  const lb = document.getElementById('cfg-low-blood').value;
  appConfig.lowBlood = lb === '' ? DEFAULT_CONFIG.lowBlood : Number(lb);
  appConfig.formIssueDate = document.getElementById('cfg-issue-date').value;
  const url = document.getElementById('cfg-gsheet-url').value.trim();
  if (url && !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(url)) {
    showToast('⚠️ URL Web App không đúng dạng https://script.google.com/macros/s/.../exec');
    return;
  }
  appConfig.gsheetUrl = url;
  saveConfig();
  renderSettingsView();
  showToast('✅ Đã lưu cài đặt');
}

/* ---------- CSV ---------- */
function generateMonthlyCSV() {
  const monthPrefix = currentDate.slice(0, 7);
  const dates = Object.keys(reportsDB).filter(d => d.startsWith(monthPrefix) && reportHasData(reportsDB[d])).sort();
  const headers = [
    'Ngay', 'Truong_Tua', 'XN_HoaSinh', 'XN_HuyetHoc', 'XN_DongMau', 'XN_ViSinh', 'XN_SHPT',
    'Tong_XN_Ca1', 'Tong_XN_Ca2', 'Tong_XN_Ca3', 'Tong_XN_Ngay',
    'Mau_Loi_Dong', 'Mau_Loi_VoHC', 'Mau_Loi_ThieuV', 'Mau_Loi_SaiTT', 'Tong_Mau_Loi', 'Ti_Le_Mau_Loi_Pct',
    'TAT_Dat', 'TAT_Qua', 'Ti_Le_Dat_TAT_Pct', 'Gui_Ngoai_Vien',
    'So_Ca_Bao_Dong', 'So_Ca_Cay_Duong', 'So_Ca_TDM', 'So_Ca_Truyen_Mau', 'So_Ca_Ban_Giao_Chua_Xong',
    'Ton_Cuoi_KHC_O_Pos', 'Ton_Cuoi_KHC_A_Pos', 'Ton_Cuoi_KHC_B_Pos', 'Ton_Cuoi_KHC_AB_Pos',
    'Ton_Cuoi_Rh_Neg', 'Ton_Cuoi_FFP', 'Ton_Cuoi_TieuCau', 'TB_Su_Co_Hoac_IQC_Khong_Dat'
  ];
  const rows = dates.map(d => {
    const rep = reportsDB[d];
    const m = computeMetrics(rep);
    const end = id => bloodEnd(rep.tab6.items[id]);
    return [
      d, csvEscape(rep.tab1.truongTua),
      ...DEPARTMENTS.map(dp => m.deptTotals[dp.id].total),
      m.sumC1, m.sumC2, m.sumC3, m.grandTotal,
      num(rep.tab3.loiDong), num(rep.tab3.loiVoHC), num(rep.tab3.loiThieuTheTich), num(rep.tab3.loiSaiThongTin),
      m.errTotal, m.errRate.toFixed(2),
      m.tatDat, m.tatQua, m.tatRate === null ? '' : m.tatRate.toFixed(2), m.extTotal,
      m.countBD, m.countCay, m.countTDM, m.countTM, m.countBGPending,
      end('O_pos'), end('A_pos'), end('B_pos'), end('AB_pos'), end('Rh_neg'), end('FFP'), end('PLT'),
      m.devIssues.length
    ].join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

async function copyMonthlyCSV() {
  const text = generateMonthlyCSV();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const box = document.getElementById('csv-preview-box');
    box.select();
    document.execCommand('copy');
  }
  showToast('📋 Đã sao chép CSV cả tháng (sẵn sàng dán vào Power BI / Excel)');
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function downloadMonthlyCSV() {
  const month = currentDate.slice(0, 7);
  const name = `BaoCao_GiaoBan_KXN_${month}_PowerBI.csv`;
  downloadFile('﻿' + generateMonthlyCSV(), name, 'text/csv;charset=utf-8;');
  showToast(`⬇ Đã tải ${name}`);
}

/* ---------- Backup / Restore ---------- */
function downloadBackup() {
  const payload = { app: 'giaoban-kxn', form: FORM_CODE, version: FORM_VERSION, exportedAt: new Date().toISOString(), config: appConfig, reports: reportsDB };
  downloadFile(JSON.stringify(payload, null, 2), `SaoLuu_GiaoBan_KXN_${todayISO()}.json`, 'application/json');
  showToast('⬇ Đã tải bản sao lưu');
}

function restoreBackup(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      const reports = data.reports || data;
      const keys = Object.keys(reports).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k));
      if (!keys.length) throw new Error('Không tìm thấy dữ liệu ngày hợp lệ');
      const mode = confirm(`File có ${keys.length} ngày báo cáo.\n\nOK = GỘP vào dữ liệu hiện có (ghi đè ngày trùng)\nHủy = không làm gì`);
      if (!mode) return;
      keys.forEach(k => { reportsDB[k] = normalizeReport(reports[k], k); });
      if (data.config) { appConfig = { ...DEFAULT_CONFIG, ...data.config }; saveConfig(); }
      persistDB();
      renderSettingsView();
      showToast(`✅ Đã khôi phục ${keys.length} ngày báo cáo`);
    } catch (err) {
      showToast(`❌ File sao lưu không hợp lệ: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  };
  reader.readAsText(file);
}
