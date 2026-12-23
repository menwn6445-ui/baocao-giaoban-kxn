/* =========================================================================
   APP SHELL: STATE, NAVIGATION, PERSISTENCE, GOOGLE SHEETS SYNC
   ========================================================================= */
let currentDate = todayISO();
let currentView = 'entry';
let currentTab = 1;

const VIEW_META = {
  dashboard: { title: 'Tổng quan', sub: 'Chỉ số chính trong ngày và xu hướng 14 ngày' },
  entry: { title: 'Nhập báo cáo giao ban', sub: 'Biểu mẫu BM02.QTQL.KXN.01 – tự động lưu lên CSDL chung khi nhập' },
  iso: { title: 'Biểu mẫu in lưu hồ sơ ISO', sub: 'Khổ A4 – in hoặc xuất PDF' },
  history: { title: 'Xem lại dữ liệu các ngày', sub: 'Lịch tháng, danh sách báo cáo đã lưu' },
  settings: { title: 'Cài đặt cơ sở dữ liệu', sub: 'CSDL dùng chung nhiều máy, sao lưu' }
};

function getCurrentReport() { return getReport(currentDate); }

/* ---------- Persistence ---------- */
/* Mỗi lần sửa: lưu nháp trên máy + đánh dấu mục chưa lưu. Bấm 💾 Lưu để ghi lên CSDL chung (db.js). */
function persistDB(changedTabKey = null) {
  if (changedTabKey && isLocked(currentDate)) {
    /* Ngày đã khóa: không ghi nhận thay đổi, nạp lại dữ liệu đã lưu */
    showToast(`🔒 Ngày ${formatDateVN(currentDate)} đã khóa – không thể sửa`);
    fetchMonths([currentDate.slice(0, 7)], { force: true }).then(() => renderCurrentView());
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
    if (changedTabKey) markDirty(currentDate, changedTabKey);
    updateSaveState();
    updateTabDots();
  } catch (e) {
    console.error('Lỗi lưu dữ liệu:', e);
    setSaveStatus('Lỗi lưu!', true);
    showToast('❌ Không lưu được dữ liệu (bộ nhớ trình duyệt đầy?)');
  }
}

/* kind: false = bình thường, true = lỗi (đỏ), 'warn' = chưa lưu (cam) */
function setSaveStatus(text, kind = false) {
  const el = document.getElementById('save-status');
  document.getElementById('save-status-text').textContent = text;
  el.classList.toggle('error', kind === true);
  el.classList.toggle('warn', kind === 'warn');
}

/* ---------- Navigation ---------- */
function switchView(view, { updateHash = true } = {}) {
  if (view === 'slides') { openSlides(); return; }
  currentView = view;
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
  document.querySelectorAll('.mode-btn').forEach(n => n.classList.toggle('active', n.dataset.view === view));
  document.title = `${VIEW_META[view].title} – Giao ban Khoa Xét nghiệm – BV Nhi Hà Nội`;
  if (updateHash) history.replaceState(null, '', `#${view}`);
  renderCurrentView();
  updateSaveState();
  window.scrollTo({ top: 0 });
}

function renderCurrentView() {
  updateDateHeader();
  updateTabDots();
  switch (currentView) {
    case 'dashboard': renderDashboard(); break;
    case 'entry': renderAllEntryViews(); break;
    case 'iso': renderISOForm(); applyLockState(); break;
    case 'history': renderHistory(); break;
    case 'settings': renderSettingsView(); break;
  }
}

function setDate(iso) {
  if (!iso) return;
  currentDate = iso;
  freshenReport(iso);
  document.getElementById('report-date').value = iso;
  if (slidesOpen) { updateSlideHash(); renderSlide(); }
  renderCurrentView();
  syncAround(iso).then(ch => { if (ch && slidesOpen) renderSlide(); });
}

function updateDateHeader() {
  document.getElementById('report-date').value = currentDate;
  const isToday = currentDate === todayISO();
  document.getElementById('date-weekday').textContent = isToday ? 'Hôm nay' : weekdayVN(currentDate);
}

function routeFromHash() {
  const hash = window.location.hash;
  const m = hash.match(/^#chieu-(\d{4})(\d{2})(\d{2})$/);
  if (m) {
    currentDate = `${m[1]}-${m[2]}-${m[3]}`;
    switchView('entry', { updateHash: false });
    openSlides();
    return;
  }
  const v = hash.replace('#', '');
  switchView(VIEW_META[v] ? v : 'entry', { updateHash: false });
}

/* ---------- Toast ---------- */
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}

/* ---------- Init ---------- */
/* Tắt gợi ý tự điền của trình duyệt ở mọi ô nhập liệu (tránh điền nhầm URL, mã…) */
document.addEventListener('focusin', e => {
  const el = e.target;
  if (el.matches && el.matches('input:not([type=password]), textarea') && !el.closest('#view-settings') && el.getAttribute('autocomplete') !== 'off') el.setAttribute('autocomplete', 'off');
}, true);

window.addEventListener('DOMContentLoaded', () => {
  loadAppState();
  loadDirty();
  Object.keys(reportsDB).forEach(freshenReport);

  document.querySelectorAll('.mode-btn').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-goto]');
    if (g) {
      e.preventDefault();
      if (g.dataset.tab) currentTab = Number(g.dataset.tab);
      if (g.dataset.date) currentDate = g.dataset.date;
      switchView(g.dataset.goto);
    }
  });

  const dateInput = document.getElementById('report-date');
  dateInput.addEventListener('change', e => setDate(e.target.value));
  document.getElementById('date-prev').addEventListener('click', () => setDate(shiftDate(currentDate, -1)));
  document.getElementById('date-next').addEventListener('click', () => setDate(shiftDate(currentDate, 1)));
  document.getElementById('date-today').addEventListener('click', () => setDate(todayISO()));

  /* Mỗi phần khởi động độc lập: 1 phần lỗi không làm mất các mục khác */
  [initEntry, initSlides, initHistory, initSettings].forEach(fn => { try { fn(); } catch (err) { console.error(err); window.dispatchEvent(new ErrorEvent('error', { message: err.message, filename: location.href.split('#')[0] + 'assets/js/main.js' })); } });

  const save = () => saveReport(currentDate).then(() => { if (currentView === 'history') renderHistory(false); });
  document.getElementById('btn-save').addEventListener('click', save);
  document.getElementById('btn-save-2').addEventListener('click', save);
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
  });

  document.getElementById('save-status').addEventListener('click', () => {
    if (document.getElementById('save-status').classList.contains('error')) switchView('settings');
  });

  try { routeFromHash(); } catch (err) { console.error(err); window.dispatchEvent(new ErrorEvent('error', { message: err.message, filename: location.href.split('#')[0] + 'assets/js/main.js' })); }
  syncAround(currentDate).then(ch => {
    if (ch && slidesOpen) renderSlide();
    /* Lần trước đóng trang khi còn mục chưa gửi được → gộp với CSDL rồi gửi lại ngay */
    if (dbUrl()) Object.keys(dirtyTabs).filter(d => isDirty(d) && !isLocked(d)).forEach(d => scheduleAutoSave(d));
  });
});

/* Đang mở form: 30 giây kiểm tra 1 lần (ngày vừa bị khóa, số liệu máy khác vừa lưu) */
setInterval(() => {
  if (dbUrl() && document.visibilityState === 'visible' && currentView === 'entry') syncAround(currentDate, { force: true });
}, 30000);

/* Quay lại cửa sổ → cập nhật dữ liệu mới các máy khác đã lưu */
document.addEventListener('visibilitychange', () => {
  if (!dbUrl()) return;
  if (document.visibilityState === 'visible') {
    syncAround(currentDate, { force: true });
    Object.keys(dirtyTabs).filter(d => isDirty(d) && !isLocked(d)).forEach(d => scheduleAutoSave(d));
  } else if (anyDirty()) {
    /* Chuyển sang ứng dụng khác (Zalo…) / khóa màn hình → lưu ngay, không đợi */
    Object.keys(dirtyTabs).filter(d => isDirty(d) && !isLocked(d)).forEach(d => autoSaveDates.add(d));
    clearTimeout(autoSaveTimer); runAutoSave();
  }
});
window.addEventListener('beforeunload', e => {
  if (dbUrl() && anyDirty()) { e.preventDefault(); e.returnValue = ''; }
});

/* In bằng Ctrl+P ở bất kỳ màn hình nào → luôn in biểu mẫu ISO của ngày đang chọn */
window.addEventListener('beforeprint', () => renderISOForm());
window.addEventListener('hashchange', () => { if (!slidesOpen || !location.hash.startsWith('#chieu-')) routeFromHash(); });
