/* =========================================================================
   APP SHELL: STATE, NAVIGATION, PERSISTENCE, GOOGLE SHEETS SYNC
   ========================================================================= */
let currentDate = todayISO();
let currentView = 'dashboard';
let currentTab = 1;
let gsheetDebounceTimers = {};

const VIEW_META = {
  dashboard: { title: 'Tổng quan', sub: 'Chỉ số chính trong ngày và xu hướng 14 ngày' },
  entry: { title: 'Nhập báo cáo giao ban', sub: '7 mục theo biểu mẫu BM02.QTQL.KXN.01 – tự động lưu' },
  iso: { title: 'Biểu mẫu in lưu hồ sơ ISO', sub: 'Khổ A4 – in hoặc xuất PDF' },
  history: { title: 'Lịch sử báo cáo', sub: 'Tra cứu theo tháng và tổng hợp chỉ số' },
  settings: { title: 'Cài đặt & Xuất dữ liệu', sub: 'Ca trực, ngưỡng, Google Sheets, CSV Power BI, sao lưu' }
};

function getCurrentReport() { return getReport(currentDate); }

/* ---------- Persistence ---------- */
function persistDB(changedTabKey = null) {
  try {
    localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
    const now = new Date();
    setSaveStatus(`Đã lưu ${now.toLocaleTimeString('vi-VN', { hour12: false })}`);
    updateTabDots();
    if (appConfig.gsheetUrl && changedTabKey) syncTabToGoogleSheets(currentDate, changedTabKey);
  } catch (e) {
    console.error('Lỗi lưu dữ liệu:', e);
    setSaveStatus('Lỗi lưu!', true);
    showToast('❌ Không lưu được dữ liệu (bộ nhớ trình duyệt đầy?)');
  }
}

function setSaveStatus(text, isError = false) {
  const el = document.getElementById('save-status');
  document.getElementById('save-status-text').textContent = text;
  el.classList.toggle('error', isError);
}

/* ---------- Google Sheets sync (DB_GiaoBan) ---------- */
function syncTabToGoogleSheets(dateStr, tabKey) {
  if (!appConfig.gsheetUrl) return;
  const timerKey = `${dateStr}:${tabKey}`;
  clearTimeout(gsheetDebounceTimers[timerKey]);
  gsheetDebounceTimers[timerKey] = setTimeout(() => {
    const rep = reportsDB[dateStr];
    if (!rep || !rep[tabKey]) return;
    setSaveStatus('Đang đồng bộ Sheet…');
    fetch(appConfig.gsheetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ngay: dateStr, tab: tabKey, data: rep[tabKey] })
    })
      .then(r => r.json())
      .then(() => setSaveStatus('Đã đồng bộ Sheet ✓'))
      .catch(err => {
        console.warn('Không thể đồng bộ Google Sheets:', err);
        setSaveStatus('Lưu máy – lỗi đồng bộ Sheet', true);
      });
  }, 1200);
}

async function pullFromGoogleSheets() {
  if (!appConfig.gsheetUrl) { showToast('⚠️ Chưa nhập URL Web App của Google Sheets'); return; }
  try {
    showToast('⏳ Đang tải dữ liệu từ Google Sheets...');
    const res = await fetch(`${appConfig.gsheetUrl}?ngay=${encodeURIComponent(currentDate)}`);
    const json = await res.json();
    if (json && json.data && Object.keys(json.data).length) {
      const rep = getCurrentReport();
      ['tab1', 'tab2', 'tab3', 'tab4', 'tab5', 'tab6', 'tab7'].forEach(k => { if (json.data[k]) rep[k] = json.data[k]; });
      reportsDB[currentDate] = normalizeReport(rep, currentDate);
      persistDB();
      renderCurrentView();
      showToast(`✅ Đã cập nhật số liệu ngày ${formatDateVN(currentDate)} từ Google Sheets`);
    } else {
      showToast(`ℹ️ Sheet chưa có dữ liệu ngày ${formatDateVN(currentDate)}`);
    }
  } catch (e) {
    showToast('❌ Lỗi kết nối Google Sheets. Kiểm tra lại URL Web App.');
  }
}

/* ---------- Navigation ---------- */
function switchView(view, { updateHash = true } = {}) {
  if (view === 'slides') { openSlides(); return; }
  currentView = view;
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === view));
  const meta = VIEW_META[view];
  document.getElementById('page-title').textContent = meta.title;
  document.getElementById('page-sub').textContent = meta.sub;
  document.body.classList.remove('nav-open');
  if (updateHash) history.replaceState(null, '', `#${view}`);
  renderCurrentView();
  window.scrollTo({ top: 0 });
}

function renderCurrentView() {
  updateDateHeader();
  updateTabDots();
  switch (currentView) {
    case 'dashboard': renderDashboard(); break;
    case 'entry': renderAllEntryViews(); break;
    case 'iso': renderISOForm(); break;
    case 'history': renderHistory(); break;
    case 'settings': renderSettingsView(); break;
  }
}

function setDate(iso) {
  if (!iso) return;
  currentDate = iso;
  document.getElementById('report-date').value = iso;
  if (slidesOpen) { updateSlideHash(); renderSlide(); }
  renderCurrentView();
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
    switchView('dashboard', { updateHash: false });
    openSlides();
    return;
  }
  const v = hash.replace('#', '');
  switchView(VIEW_META[v] ? v : 'dashboard', { updateHash: false });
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
window.addEventListener('DOMContentLoaded', () => {
  loadAppState();

  document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-goto]');
    if (g) {
      e.preventDefault();
      if (g.dataset.tab) currentTab = Number(g.dataset.tab);
      if (g.dataset.date) currentDate = g.dataset.date;
      switchView(g.dataset.goto);
    }
  });
  document.getElementById('menu-btn').addEventListener('click', () => document.body.classList.toggle('nav-open'));

  const dateInput = document.getElementById('report-date');
  dateInput.addEventListener('change', e => setDate(e.target.value));
  document.getElementById('date-prev').addEventListener('click', () => setDate(shiftDate(currentDate, -1)));
  document.getElementById('date-next').addEventListener('click', () => setDate(shiftDate(currentDate, 1)));
  document.getElementById('date-today').addEventListener('click', () => setDate(todayISO()));

  initEntry();
  initSlides();
  initHistory();
  initSettings();

  routeFromHash();
});

/* In bằng Ctrl+P ở bất kỳ màn hình nào → luôn in biểu mẫu ISO của ngày đang chọn */
window.addEventListener('beforeprint', () => renderISOForm());
window.addEventListener('hashchange', () => { if (!slidesOpen || !location.hash.startsWith('#chieu-')) routeFromHash(); });
