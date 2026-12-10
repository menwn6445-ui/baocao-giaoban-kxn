/* =========================================================================
   VIEW: CÀI ĐẶT CSDL DÙNG CHUNG, SAO LƯU / KHÔI PHỤC
   ========================================================================= */
/* Khóa trang Cài đặt bằng mật khẩu quản trị (chỉ lưu mã băm SHA-256, mở khóa đến khi đóng trình duyệt) */
const SETTINGS_PASS_SHA256 = 'd8644245b8594901a02cd6b723a1a343997386bb3c98ab3c2f33c464f2f372d9';
const settingsUnlocked = () => true;  // Cài đặt mở cho mọi máy; chỉ thao tác xóa cần mật khẩu Admin
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function initSettings() {
  document.getElementById('settings-lock-form').addEventListener('submit', async e => {
    e.preventDefault();
    const inp = document.getElementById('settings-pass');
    if (await sha256Hex(inp.value.trim()) === SETTINGS_PASS_SHA256) {
      sessionStorage.setItem('kxn_settings_unlocked', SETTINGS_PASS_SHA256);
      inp.value = '';
      document.getElementById('settings-lock-msg').textContent = '';
      renderSettingsView();
    } else {
      document.getElementById('settings-lock-msg').textContent = 'Sai mật khẩu';
      inp.select();
    }
  });
  document.getElementById('btn-settings-lock').addEventListener('click', () => {
    sessionStorage.removeItem('kxn_settings_unlocked');
    renderSettingsView();
  });
  document.getElementById('btn-save-url').addEventListener('click', saveSettings);
  document.getElementById('btn-pull-sheet').addEventListener('click', async () => {
    if (!dbUrl()) { showToast('⚠️ Chưa nhập URL Web App của CSDL'); return; }
    loadedMonths.clear();
    const months = [...new Set([prevMonth(currentDate.slice(0, 7)), currentDate.slice(0, 7), ...(historyMonth ? [historyMonth] : [])])];
    await fetchMonths(months, { force: true, quiet: false });
    renderCurrentView();
  });
  document.getElementById('btn-push-all').addEventListener('click', async () => {
    if (!dbUrl()) { showToast('⚠️ Chưa kết nối CSDL'); return; }
    const n = Object.keys(reportsDB).filter(d => reportHasData(reportsDB[d])).length;
    if (!confirm(`Đẩy ${n} ngày báo cáo trên máy này lên CSDL dùng chung?\nNgày trùng trên CSDL sẽ bị GHI ĐÈ bằng dữ liệu của máy này.`)) return;
    try {
      const ok = await pushAllToDB();
      showToast(`✅ Đã đẩy ${ok} ngày báo cáo lên CSDL`);
    } catch (err) {
      updateSaveState(true);
      showToast(`❌ Lỗi khi đẩy dữ liệu: ${err.message}`);
    }
  });
  document.getElementById('btn-backup').addEventListener('click', downloadBackup);
  document.getElementById('file-restore').addEventListener('change', restoreBackup);
  document.getElementById('btn-clear-day').addEventListener('click', async () => {
    if (isLocked(currentDate)) { showToast(`🔒 Ngày ${formatDateVN(currentDate)} đã khóa – không thể xóa`); return; }
    const shared = Boolean(dbUrl());
    const ans = await askAdminPass(`Xóa báo cáo ngày ${formatDateVN(currentDate)}`,
      `Xóa toàn bộ báo cáo ngày <b>${formatDateVN(currentDate)}</b>${shared ? ' trên <b>CSDL dùng chung (mọi máy)</b>' : ''}. Không thể hoàn tác. Nhập mật khẩu Admin CSDL để xác nhận.`);
    if (!ans) return;
    const r = await deleteDays([currentDate], ans.pass, ans.nguoi);
    renderSettingsView();
    if (r.fail.length) showToast(`❌ Không xóa được: ${r.fail[0].msg}`);
    else showToast(`🗑 Đã xóa báo cáo ngày ${formatDateVN(currentDate)}`);
  });
  document.getElementById('btn-clear-all').addEventListener('click', async () => {
    const ans = await askAdminPass('Xóa dữ liệu trên máy này', 'Xóa toàn bộ dữ liệu báo cáo lưu trên <b>máy này</b> (không xóa CSDL dùng chung). Thay đổi chưa lưu lên CSDL sẽ mất. Nhập mật khẩu Admin để xác nhận.');
    if (!ans) return;
    reportsDB = {};
    dirtyTabs = {}; persistDirty();
    loadedMonths.clear();
    persistDB();
    renderSettingsView();
    syncAround(currentDate);
    showToast('🗑 Đã xóa dữ liệu trên máy này');
  });
}

function renderSettingsView() {
  const open = settingsUnlocked();
  document.getElementById('settings-lock').hidden = open;
  document.getElementById('settings-body').hidden = !open;
  if (!open) { setTimeout(() => document.getElementById('settings-pass').focus(), 50); return; }
  document.getElementById('cfg-gsheet-url').value = appConfig.gsheetUrl || '';
  document.getElementById('cfg-gsheet-url').placeholder = SHARED_CONFIG.DB_URL || 'https://script.google.com/macros/s/AKfycb.../exec';
  document.getElementById('cfg-db-key').value = appConfig.dbKey || '';
  document.getElementById('cfg-db-admin').value = appConfig.dbAdminKey || '';
  document.getElementById('db-url-note').textContent = SHARED_CONFIG.DB_URL
    ? 'Website đã cấu hình sẵn URL CSDL chung (để trống ô URL). Mỗi máy nhập Mã truy cập của Khoa 1 lần. Chỉ thao tác xóa cần mật khẩu Admin.'
    : 'Chưa cấu hình URL chung trong config.js – nhập URL trên từng máy hoặc làm bước 5 của hướng dẫn.';
  document.getElementById('site-url').textContent = location.origin + location.pathname;
  setDBBadge(dbUrl() ? (appConfig._dbOk ? 'ok' : 'cfg') : 'none');

  const n = Object.keys(reportsDB).filter(k => reportHasData(reportsDB[k])).length;
  const size = new Blob([localStorage.getItem(STORAGE_KEY_DB) || '']).size;
  const pending = Object.keys(dirtyTabs).filter(isDirty).length;
  document.getElementById('storage-info').textContent = `Máy này đang giữ ${n} ngày báo cáo (${(size / 1024).toFixed(1)} KB)` +
    (pending ? ` · ${pending} ngày có thay đổi chưa lưu lên CSDL.` : '.');
}

function setDBBadge(state, text) {
  const badge = document.getElementById('gsheet-status-badge');
  const map = { ok: ['● Đã kết nối CSDL chung', 'badge ok'], cfg: ['Đã nhập URL – chưa kiểm tra', 'badge'], none: ['Chưa kết nối – chỉ lưu trên máy', 'badge'], err: ['✕ Lỗi kết nối', 'badge bad'] };
  badge.textContent = text || map[state][0];
  badge.className = map[state][1];
}

async function saveSettings() {
  const url = document.getElementById('cfg-gsheet-url').value.trim();
  if (url && !/^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/.+\/exec$/.test(url)) {
    showToast('⚠️ URL Web App không đúng dạng https://script.google.com/macros/s/.../exec');
    return;
  }
  appConfig.gsheetUrl = url;
  appConfig.dbKey = document.getElementById('cfg-db-key').value.trim();
  appConfig.dbAdminKey = document.getElementById('cfg-db-admin').value.trim();
  appConfig._isAdmin = false;
  appConfig._dbOk = false;
  saveConfig();
  if (!dbUrl()) { renderSettingsView(); showToast('✅ Đã lưu – dữ liệu chỉ lưu trên máy này'); return; }
  setDBBadge('cfg', 'Đang kiểm tra…');
  try {
    const name = await dbPing();
    appConfig._dbOk = true;
    saveConfig();
    renderSettingsView();
    showToast(`✅ Đã kết nối CSDL “${name}”${appConfig.dbAdminKey ? (appConfig._isAdmin ? ' – quyền Admin CSDL ✓' : ' – Mã Admin CSDL KHÔNG đúng') : ''}`);
    loadedMonths.clear();
    await syncAround(currentDate, { force: true });
  } catch (err) {
    setDBBadge('err', `✕ ${err.message}`);
    showToast(`❌ Không kết nối được: ${err.message}`);
  }
}

/* ---------- Tải file ---------- */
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

/* ---------- Backup / Restore ---------- */
function downloadBackup() {
  const payload = { app: 'giaoban-kxn', form: FORM_CODE, version: FORM_VERSION, exportedAt: new Date().toISOString(), reports: reportsDB };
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
      if (!confirm(`File có ${keys.length} ngày báo cáo.\n\nOK = GỘP vào dữ liệu trên máy (ghi đè ngày trùng). Sau đó bấm Lưu từng ngày hoặc “Đẩy toàn bộ” để ghi lên CSDL.\nHủy = không làm gì`)) return;
      keys.forEach(k => {
        reportsDB[k] = normalizeReport(reports[k], k);
        TAB_KEYS.forEach(t => markDirty(k, t));
      });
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
