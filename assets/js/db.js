/* =========================================================================
   CƠ SỞ DỮ LIỆU DÙNG CHUNG (Google Apps Script + Google Sheets)
   - Nhập liệu tự lưu NHÁP trên máy (localStorage).
   - Bấm 💾 Lưu (hoặc Ctrl+S) → gửi các mục đã sửa của ngày lên CSDL chung.
   - Mở ngày / tháng → tải dữ liệu từ CSDL chung về (mục đang sửa dở không bị ghi đè).
   ========================================================================= */
const STORAGE_KEY_DIRTY = 'kxn_hnh_giaoban_v3_dirty';
let dirtyTabs = {};             // { 'YYYY-MM-DD': ['tab1', ...] } – mục đã sửa, chưa lưu
let loadedMonths = new Set();   // tháng đã tải từ CSDL trong phiên này
let dbBusy = false;
const STORAGE_KEY_SYNCED = 'kxn_hnh_giaoban_v3_synced';
let syncedDates = new Set();    // ngày đã có trên CSDL chung (đã tải về hoặc đã lưu lên)
function loadSynced() { try { syncedDates = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY_SYNCED) || '[]')); } catch { syncedDates = new Set(); } }
function persistSynced() { localStorage.setItem(STORAGE_KEY_SYNCED, JSON.stringify([...syncedDates])); }
/* Ngày chỉ có trên máy này, chưa từng lưu lên CSDL */
const isLocalOnly = d => Boolean(dbUrl()) && !syncedDates.has(d) && reportHasData(reportsDB[d]) && !isSampleReport(reportsDB[d]);

function loadDirty() {
  loadSynced();
  try { dirtyTabs = JSON.parse(localStorage.getItem(STORAGE_KEY_DIRTY) || '{}') || {}; } catch { dirtyTabs = {}; }
}
function persistDirty() { localStorage.setItem(STORAGE_KEY_DIRTY, JSON.stringify(dirtyTabs)); }
function markDirty(date, tab) {
  const l = dirtyTabs[date] || (dirtyTabs[date] = []);
  if (!l.includes(tab)) l.push(tab);
  persistDirty();
}
const isDirty = date => (dirtyTabs[date] || []).length > 0;
const anyDirty = () => Object.keys(dirtyTabs).some(isDirty);

async function dbGet(params) {
  const q = new URLSearchParams({ ...params, key: appConfig.dbKey || '' });
  const res = await fetch(`${dbUrl()}?${q}`, { redirect: 'follow' });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Lỗi CSDL');
  return json;
}
async function dbPost(body) {
  const res = await fetch(dbUrl(), {
    method: 'POST', redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...body, key: appConfig.dbKey || '' })
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Lỗi CSDL');
  return json;
}

/* ---------- Lưu ---------- */
async function saveReport(date = currentDate) {
  if (!dbUrl()) {
    delete dirtyTabs[date]; persistDirty();
    updateSaveState();
    showToast(`✅ Đã lưu báo cáo ngày ${formatDateVN(date)} trên máy này. Chưa kết nối CSDL dùng chung (Cài đặt CSDL).`);
    return true;
  }
  if (dbBusy) return false;
  dbBusy = true;
  setSaveStatus('Đang lưu lên CSDL…');
  try {
    /* Lấy bản mới nhất của ngày trên CSDL trước: chỉ gửi mục đã sửa + mục CSDL chưa có
       (không ghi đè mục máy khác vừa lưu) */
    const srvAll = (await dbGet({ action: 'range', from: date, to: date })).reports || {};
    const srv = srvAll[date] || {};
    const wasSynced = syncedDates.has(date);
    const merged = mergeRange(date, date, srvAll);
    if (merged) localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
    const rep = getReport(date);
    const tabs = [...new Set([...(dirtyTabs[date] || []), ...(!wasSynced && reportHasData(rep) ? TAB_KEYS.filter(t => !srv[t]) : [])])];
    if (!tabs.length) { updateSaveState(); showToast(`ℹ️ Báo cáo ngày ${formatDateVN(date)} không có thay đổi mới`); return true; }
    const payload = {}, snap = {};
    tabs.forEach(t => { payload[t] = rep[t]; snap[t] = JSON.stringify(rep[t]); });
    await dbPost({ ngay: date, tabs: payload, nguoiLap: leaderName(rep) });
    /* mục bị sửa tiếp trong lúc đang gửi → vẫn giữ trạng thái chưa lưu */
    const still = (dirtyTabs[date] || []).filter(t => !tabs.includes(t) || JSON.stringify(rep[t]) !== snap[t]);
    if (still.length) dirtyTabs[date] = still; else delete dirtyTabs[date];
    persistDirty();
    if (rep.sample) delete rep.sample;
    syncedDates.add(date); persistSynced();
    updateSaveState();
    if (merged && date === currentDate) renderCurrentView();
    showToast(`✅ Đã lưu báo cáo ngày ${formatDateVN(date)} lên CSDL dùng chung`);
    return true;
  } catch (err) {
    console.warn(err);
    updateSaveState(true);
    showToast(`❌ Chưa lưu được lên CSDL: ${err.message}. Dữ liệu vẫn giữ trên máy, bấm Lưu lại khi có mạng.`);
    return false;
  } finally {
    dbBusy = false;
  }
}

/* ---------- Tải ---------- */
function monthRange(ym) {
  const [y, m] = ym.split('-').map(Number);
  return [`${ym}-01`, `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`];
}
function prevMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/* Ghép dữ liệu CSDL vào máy:
   - mục đang sửa dở (chưa lưu) giữ nguyên;
   - ngày từng có trên CSDL nhưng nay không còn (máy khác đã xóa) và dữ liệu mẫu → bỏ khỏi máy;
   - ngày chỉ nhập trên máy này, chưa từng lưu lên CSDL → giữ lại để người dùng bấm Lưu. */
function mergeRange(from, to, reports) {
  let changed = false;
  Object.keys(reportsDB).forEach(d => {
    if (d < from || d > to || reports[d] || isDirty(d)) return;
    if (syncedDates.has(d) || isSampleReport(reportsDB[d]) || !reportHasData(reportsDB[d])) {
      delete reportsDB[d]; syncedDates.delete(d); changed = true;
    }
  });
  Object.keys(reports).forEach(d => syncedDates.add(d));
  persistSynced();
  Object.entries(reports).forEach(([d, tabs]) => {
    const local = reportsDB[d] ? JSON.parse(JSON.stringify(reportsDB[d])) : {};
    const dirty = dirtyTabs[d] || [];
    TAB_KEYS.forEach(t => { if (tabs[t] && !dirty.includes(t)) local[t] = tabs[t]; });
    const next = normalizeReport(local, d);
    if (JSON.stringify(next) !== JSON.stringify(reportsDB[d])) { reportsDB[d] = next; changed = true; }
  });
  return changed;
}

async function fetchMonths(months, { force = false, quiet = true } = {}) {
  if (!dbUrl()) return false;
  const todo = [...new Set(months)].filter(ym => force || !loadedMonths.has(ym)).sort();
  if (!todo.length) return false;
  const from = monthRange(todo[0])[0], to = monthRange(todo[todo.length - 1])[1];
  try {
    setSaveStatus('Đang tải từ CSDL…');
    const json = await dbGet({ action: 'range', from, to });
    todo.forEach(ym => loadedMonths.add(ym));
    const changed = mergeRange(from, to, json.reports || {});
    if (changed) localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
    updateSaveState();
    if (!quiet) showToast(`✅ Đã tải dữ liệu ${Object.keys(json.reports || {}).length} ngày từ CSDL dùng chung`);
    return changed;
  } catch (err) {
    console.warn(err);
    updateSaveState(true, 'Không tải được CSDL – đang dùng dữ liệu trên máy');
    if (!quiet) showToast(`❌ Không kết nối được CSDL: ${err.message}`);
    return false;
  }
}

/* Tải tháng của ngày đang xem (+ tháng trước, cho biểu đồ 14 ngày) rồi vẽ lại nếu có thay đổi */
async function syncAround(date = currentDate, opts = {}) {
  const ym = date.slice(0, 7);
  const changed = await fetchMonths([prevMonth(ym), ym], opts);
  const typing = currentView === 'entry' && document.activeElement && document.getElementById('view-entry').contains(document.activeElement) && document.activeElement.matches('input, textarea, select');
  if (changed && !typing) renderCurrentView();
  return changed;
}

async function dbPing() {
  const json = await dbGet({ action: 'ping' });
  return json.sheet;
}

async function dbDeleteDay(date) {
  if (!dbUrl()) return;
  await dbPost({ ngay: date, action: 'delete' });
}

/* Đẩy toàn bộ dữ liệu trên máy này lên CSDL (dùng khi chuyển từ bản cũ sang CSDL chung) */
async function pushAllToDB() {
  const dates = Object.keys(reportsDB).filter(d => reportHasData(reportsDB[d]) && !isSampleReport(reportsDB[d])).sort();
  let ok = 0;
  for (const d of dates) {
    setSaveStatus(`Đang đẩy ${ok + 1}/${dates.length}…`);
    const rep = reportsDB[d];
    const tabs = {};
    TAB_KEYS.forEach(t => { tabs[t] = rep[t]; });
    await dbPost({ ngay: d, tabs, nguoiLap: leaderName(rep) });
    delete dirtyTabs[d];
    syncedDates.add(d);
    ok++;
  }
  persistDirty(); persistSynced();
  updateSaveState();
  return ok;
}

/* ---------- Trạng thái trên thanh tiêu đề ---------- */
function updateSaveState(isError = false, msg = '') {
  const dirty = isDirty(currentDate) || isLocalOnly(currentDate);
  const btn = document.getElementById('btn-save');
  btn.classList.toggle('pending', dirty);
  if (isError) { setSaveStatus(msg || 'Chưa lưu lên CSDL!', true); return; }
  if (dirty) setSaveStatus(dbUrl() ? 'Có thay đổi chưa lưu' : 'Nháp trên máy – bấm Lưu', 'warn');
  else setSaveStatus(dbUrl() ? 'Đã lưu CSDL chung ✓' : 'Đã lưu trên máy');
}
