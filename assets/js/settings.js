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
  /* Không xuất tên / SID người bệnh – chỉ số liệu tổng hợp */
  const headers = [
    'Ngay', 'Truong_Tua', 'Truc_24h',
    ...LAB_TEAMS.map(t => `XN_${t.id.toUpperCase()}`),
    'XN_Hanh_Chinh', 'XN_Tua_Truc', 'Tong_XN',
    'Tong_Mau_Nhan', 'Tong_Mau_Loi', 'Ti_Le_Mau_Loi_Pct', ...DEFAULT_ERR_REASONS.map((r, i) => `Loi_${i + 1}_${r.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/\s+/g, '_')}`), 'Loi_Ly_Do_Khac',
    'Nhan_Ngoai_Vien', 'Gui_Ngoai_Vien', 'Ngoai_Vien_Chua_Tra',
    'TB_Can_Luu_Y', 'QC_So_Luot', 'QC_Vi_Pham',
    ...BLOOD_PRODUCTS.map(p => `Kho_${p.id}_Tui`), 'Kho_Tong_Tui', 'Kho_Tong_ml',
    'Dich_Duong_Tinh', 'Dich_Tong_XN', 'So_Ca_Dac_Biet'
  ];
  const rows = dates.map(d => {
    const rep = reportsDB[d];
    const m = computeMetrics(rep);
    const known = DEFAULT_ERR_REASONS.map(n => num(rep.tab2.reasons.find(r => r.name === n)?.n));
    const other = m.reasonSum - known.reduce((a, b) => a + b, 0);
    return [
      d, csvEscape(leaderName(rep)), m.full ? 1 : 0,
      ...LAB_TEAMS.map(t => m.teamTotals[t.id].total),
      m.sumHC, m.sumTT, m.grandTotal,
      m.tongNhan, m.errTotal, m.errRate === null ? '' : m.errRate.toFixed(2), ...known, other,
      m.extIn, m.extOut, m.extPending.length,
      m.devIssues.length, m.qcLuot, m.qcViPham,
      ...BLOOD_PRODUCTS.map(p => m.byProduct[p.id].tui), m.totalTui, m.totalMl,
      m.dichPos, m.dichTested, m.cases.length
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
