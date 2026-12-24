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

/* ---------- Chống ghi đè khi nhiều máy cùng sửa ----------
   base[ngày][mục] = bản CSDL (chuỗi JSON) mà máy này dựa vào để sửa.
   Lưu: CSDL đã khác base (máy khác vừa lưu) → GỘP 3 chiều (base / máy này / CSDL) rồi mới gửi;
   gửi kèm mã băm base để Apps Script (bản mới) từ chối nếu CSDL lại vừa đổi. */
const STORAGE_KEY_BASE = 'kxn_hnh_giaoban_v3_base';
let syncBase = {};
try { syncBase = JSON.parse(localStorage.getItem(STORAGE_KEY_BASE) || '{}') || {}; } catch (e) { syncBase = {}; }
function setBase(d, t, str) { (syncBase[d] || (syncBase[d] = {}))[t] = str; }
function persistBase() { try { localStorage.setItem(STORAGE_KEY_BASE, JSON.stringify(syncBase)); } catch (e) { /* bộ nhớ đầy */ } }
const getBase = (d, t) => (syncBase[d] && t in syncBase[d] ? syncBase[d][t] : undefined);
function hashStr(s) { let h = 5381; s = String(s || ''); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(16); }

const jeq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObjX = v => v && typeof v === 'object' && !Array.isArray(v);
const blankVal = v => v === '' || v === 0 || v === null || v === undefined || v === false;
const hasIds = a => a.length > 0 && a.every(x => isObjX(x) && x.id !== undefined && x.id !== '');
/* Gộp 3 chiều: b = bản gốc, l = máy này, s = CSDL */
function merge3(b, l, s) {
  if (jeq(l, s)) return l;
  if (jeq(l, b)) return s;
  if (jeq(s, b)) return l;
  if (Array.isArray(l) && Array.isArray(s)) {
    const ba = Array.isArray(b) ? b : [];
    if (hasIds(l.concat(s))) {
      const bm = new Map(ba.filter(isObjX).map(x => [x.id, x])), sm = new Map(s.map(x => [x.id, x])), lm = new Map(l.map(x => [x.id, x]));
      const out = [];
      l.forEach(x => {
        if (sm.has(x.id)) out.push(merge3(bm.get(x.id) || {}, x, sm.get(x.id)));
        else if (!bm.has(x.id) || !jeq(bm.get(x.id), x)) out.push(x);          // mới trên máy, hoặc CSDL xóa nhưng máy này vừa sửa → giữ
      });
      s.forEach(x => {
        if (lm.has(x.id)) return;
        if (!bm.has(x.id) || !jeq(bm.get(x.id), x)) out.push(x);              // máy khác thêm mới / vừa sửa → giữ
      });
      return out;
    }
    const n = Math.max(l.length, s.length), out = [], lost = [];
    for (let i = 0; i < n; i++) {
      if (i >= l.length) { if (i >= ba.length || !jeq(ba[i], s[i])) out.push(s[i]); continue; }
      if (i >= s.length) { if (i >= ba.length || !jeq(ba[i], l[i])) out.push(l[i]); continue; }
      const v = merge3(ba[i], l[i], s[i]);
      /* 2 máy cùng điền 1 ô danh sách chữ (VD: nhân sự trực) → giữ cả hai, không để mất tên của máy kia */
      if (typeof s[i] === 'string' && !blankVal(s[i]) && !jeq(s[i], ba[i]) && !jeq(v, s[i])) lost.push(s[i]);
      out.push(v);
    }
    lost.filter(x => !out.some(y => typeof y === 'string' && y.trim() === x.trim())).forEach(x => {
      const k = out.findIndex(y => typeof y === 'string' && blankVal(y));
      if (k >= 0) out[k] = x; else out.push(x);
    });
    return out;
  }
  if (isObjX(l) && isObjX(s)) {
    const bo = isObjX(b) ? b : {}, out = {};
    new Set([...Object.keys(s), ...Object.keys(l)]).forEach(k => {
      out[k] = !(k in l) ? s[k] : !(k in s) ? l[k] : merge3(bo[k], l[k], s[k]);
    });
    return out;
  }
  return blankVal(l) && !blankVal(s) ? s : l;   // cùng sửa 1 ô: ưu tiên máy này, trừ khi máy này để trống
}
function normTab(t, data, date) {
  if (data === undefined || data === null || data === '') return createEmptyDayReport(date)[t];
  return normalizeReport({ [t]: data }, date)[t];
}
/* Gộp mục t: trả về bản gộp (đã chuẩn hóa) */
function mergeTab(t, date, local, srvData) {
  const bStr = getBase(date, t);
  const b = normTab(t, bStr ? JSON.parse(bStr) : undefined, date);
  return normTab(t, merge3(b, normTab(t, local, date), normTab(t, srvData, date)), date);
}
/* Ngày chỉ có trên máy này, chưa từng lưu lên CSDL */
const isLocalOnly = d => Boolean(dbUrl()) && !syncedDates.has(d) && reportHasData(reportsDB[d]) && !isSampleReport(reportsDB[d]);

/* ---------- Khóa ngày (Admin CSDL) ---------- */
const STORAGE_KEY_LOCKS = 'kxn_hnh_giaoban_v3_locks';
let lockedDates = {};           // { 'YYYY-MM-DD': { at, by } } – theo CSDL
const isLocked = d => Boolean(dbUrl() && lockedDates[d]);
const isDbAdmin = () => Boolean(dbUrl() && appConfig.dbAdminKey && appConfig._isAdmin);
function persistLocks() { localStorage.setItem(STORAGE_KEY_LOCKS, JSON.stringify(lockedDates)); }
function lockText(d) {
  const l = lockedDates[d];
  if (!l) return '';
  const t = l.at ? new Date(l.at) : null;
  return `Đã khóa${l.by ? ' bởi ' + l.by : ''}${t && !isNaN(t) ? ' lúc ' + t.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + t.toLocaleDateString('vi-VN') : ''}`;
}
/* Cập nhật danh sách khóa trong khoảng ngày; ngày vừa bị khóa → hủy thay đổi chưa lưu của ngày đó */
function applyLocks(from, to, locks) {
  if (!locks) return [];
  const newly = [];
  Object.keys(lockedDates).forEach(d => { if (d >= from && d <= to && !locks[d]) delete lockedDates[d]; });
  Object.entries(locks).forEach(([d, l]) => {
    if (!lockedDates[d]) newly.push(d);
    lockedDates[d] = l;
    if (isDirty(d)) { delete dirtyTabs[d]; persistDirty(); }
  });
  persistLocks();
  return newly;
}

function loadDirty() {
  loadSynced();
  try { lockedDates = JSON.parse(localStorage.getItem(STORAGE_KEY_LOCKS) || '{}') || {}; } catch { lockedDates = {}; }
  try { dirtyTabs = JSON.parse(localStorage.getItem(STORAGE_KEY_DIRTY) || '{}') || {}; } catch { dirtyTabs = {}; }
}
function persistDirty() { localStorage.setItem(STORAGE_KEY_DIRTY, JSON.stringify(dirtyTabs)); }
function markDirty(date, tab) {
  const l = dirtyTabs[date] || (dirtyTabs[date] = []);
  if (!l.includes(tab)) l.push(tab);
  persistDirty();
  if (dbUrl()) scheduleAutoSave(date);
  else { delete dirtyTabs[date]; persistDirty(); }   // chưa có CSDL: lưu trên máy là xong
}
const isDirty = date => (dirtyTabs[date] || []).length > 0;
const anyDirty = () => Object.keys(dirtyTabs).some(isDirty);

async function dbGet(params) {
  const get = async key => {
    const q = new URLSearchParams({ ...params, key });
    const res = await fetch(`${dbUrl()}?${q}`, { redirect: 'follow' });
    return res.json();
  };
  let json = await get(dbKey());
  /* Chưa nhập mã riêng → thử lần lượt các mã mặc định của Khoa */
  if (!json.ok && /mã truy cập/i.test(json.error || '') && !appConfig.dbKey) {
    for (const k of sharedKeys()) {
      if (k === dbKey()) continue;
      const j = await get(k);
      if (j.ok || !/mã truy cập/i.test(j.error || '')) { appConfig._autoKey = k; saveConfig(); json = j; break; }
    }
  }
  if (!json.ok) throw new Error(json.error || 'Lỗi CSDL');
  return json;
}
async function dbPost(body) {
  const res = await fetch(dbUrl(), {
    method: 'POST', redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...body, key: dbKey() })
  });
  const json = await res.json();
  if (!json.ok) throw Object.assign(new Error(json.error || 'Lỗi CSDL'), { locked: json.locked, lock: json.lock, conflict: json.conflict });
  return json;
}

/* Máy chủ báo ngày đã khóa → ghi nhận, hủy thay đổi chưa lưu, tải lại bản trên CSDL */
async function handleLockedDay(date, lock) {
  lockedDates[date] = lock || { at: '', by: '' };
  persistLocks();
  const lost = isDirty(date);
  delete dirtyTabs[date]; persistDirty();
  await fetchMonths([date.slice(0, 7)], { force: true });
  if (date === currentDate) renderCurrentView();
  updateSaveState();
  showToast(`🔒 Ngày ${formatDateVN(date)} đã bị Admin CSDL khóa – không thể thêm / sửa / xóa.${lost ? ' Thay đổi chưa lưu không được ghi.' : ''}`);
}

async function setDayLock(date, lock, pass, nguoi) {
  const json = await dbPost({ ngay: date, action: lock ? 'lock' : 'unlock', adminKey: pass || appConfig.dbAdminKey || '', nguoi: nguoi || 'Admin CSDL' });
  if (json.locked) lockedDates[date] = json.lock || { at: new Date().toISOString(), by: nguoi || 'Admin CSDL' };
  else delete lockedDates[date];
  persistLocks();
  if (json.locked && isDirty(date)) { delete dirtyTabs[date]; persistDirty(); }
  return json.locked;
}

/* ---------- Lưu ---------- */
/* ---------- Tự động lưu: 2 giây sau lần gõ cuối → ghi lên CSDL chung ---------- */
let autoSaveTimer = null, autoSaveDates = new Set();
function scheduleAutoSave(date) {
  autoSaveDates.add(date);
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(runAutoSave, 2000);
}
async function runAutoSave() {
  if (dbBusy) { autoSaveTimer = setTimeout(runAutoSave, 1500); return; }
  for (const d of [...autoSaveDates]) {
    autoSaveDates.delete(d);
    if (isDirty(d) || isLocalOnly(d)) {
      const ok = await saveReport(d, { silent: true });
      if (!ok && !isLocked(d)) { autoSaveDates.add(d); autoSaveTimer = setTimeout(runAutoSave, 15000); return; }  // mất mạng → thử lại sau 15 giây
    }
  }
}
/* Đóng / tải lại trang khi còn thay đổi chưa kịp gửi → gửi ngay (sendBeacon) */
window.addEventListener('pagehide', () => {
  if (!dbUrl() || !navigator.sendBeacon) return;
  Object.keys(dirtyTabs).filter(d => isDirty(d) && !isLocked(d)).forEach(d => {
    const rep = reportsDB[d];
    if (!rep) return;
    const tabs = {};
    dirtyTabs[d].forEach(t => { if (tabHasContent(t, rep[t], d)) tabs[t] = rep[t]; });   // không gửi mục trống
    if (!Object.keys(tabs).length) return;
    const bases = {};
    Object.keys(tabs).forEach(t => { const b = getBase(d, t); bases[t] = hashStr(b === undefined ? '' : b); });   // luôn kèm mã băm: CSDL đã đổi → máy chủ từ chối, lần mở sau sẽ gộp rồi lưu
    navigator.sendBeacon(dbUrl(), new Blob([JSON.stringify({ key: dbKey(), ngay: d, tabs, bases, nguoiLap: leaderName(rep) })], { type: 'text/plain;charset=utf-8' }));
  });
});

async function saveReport(date = currentDate, { silent = false } = {}) {
  const toast = msg => { if (!silent) showToast(msg); };
  if (!dbUrl()) {
    delete dirtyTabs[date]; persistDirty();
    updateSaveState();
    toast(`✅ Đã lưu báo cáo ngày ${formatDateVN(date)} trên máy này. Chưa kết nối CSDL dùng chung (Cài đặt CSDL).`);
    return true;
  }
  if (isLocked(date)) { toast(`🔒 Ngày ${formatDateVN(date)} đã khóa – không thể lưu thay đổi`); return false; }
  if (dbBusy) return false;
  dbBusy = true;
  setSaveStatus('Đang lưu lên CSDL…');
  try {
    /* Lấy bản mới nhất của ngày trên CSDL trước: chỉ gửi mục đã sửa + mục CSDL chưa có
       (không ghi đè mục máy khác vừa lưu) */
    const pre = await dbGet({ action: 'range', from: date, to: date });
    if (pre.locks && pre.locks[date]) { dbBusy = false; await handleLockedDay(date, pre.locks[date]); return false; }
    const srvAll = pre.reports || {};
    const srv = srvAll[date] || {};
    const wasSynced = syncedDates.has(date);
    const merged = mergeRange(date, date, srvAll);
    if (merged) localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
    const rep = getReport(date);
    const tabs = [...new Set([...(dirtyTabs[date] || []), ...(!wasSynced && reportHasData(rep) ? TAB_KEYS.filter(t => !srv[t]) : [])])];
    if (!tabs.length) { updateSaveState(); toast(`ℹ️ Báo cáo ngày ${formatDateVN(date)} không có thay đổi mới`); return true; }
    /* CHỐNG GHI ĐÈ: mục trên máy đang TRỐNG mà CSDL đã có nội dung → không gửi, giữ bản CSDL */
    const kept = tabs.filter(t => !tabHasContent(t, rep[t], date) && tabHasContent(t, srv[t], date));
    if (kept.length) {
      kept.forEach(t => { pushBackup(date, t, rep[t], 'Bản trống bị chặn'); rep[t] = normalizeReport({ ...rep, [t]: srv[t] }, date)[t]; });
      dirtyTabs[date] = (dirtyTabs[date] || []).filter(t => !kept.includes(t));
      if (!dirtyTabs[date].length) delete dirtyTabs[date];
      persistDirty();
      localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
      if (date === currentDate) renderCurrentView();
      showToast(`🛡 Máy này đang trống ở mục đã có dữ liệu trên CSDL → giữ nguyên dữ liệu CSDL, không ghi đè.`);
      tabs.splice(0, tabs.length, ...tabs.filter(t => !kept.includes(t)));
      if (!tabs.length) { updateSaveState(); return true; }
    }
    /* Máy khác vừa lưu mục này (CSDL ≠ bản gốc máy này dựa vào) → gộp rồi mới gửi */
    let curSrv = srv, mergedTabs = [], json;
    for (let attempt = 0; attempt < 3; attempt++) {
      tabs.forEach(t => {
        const sStr = curSrv[t] ? JSON.stringify(curSrv[t]) : '';
        const bStr = getBase(date, t);
        if (!curSrv[t] || sStr === bStr || jeq(normTab(t, curSrv[t], date), rep[t])) return;
        pushBackup(date, t, curSrv[t], 'Bản CSDL trước khi gộp');
        pushBackup(date, t, rep[t], 'Bản trên máy trước khi gộp');
        rep[t] = mergeTab(t, date, rep[t], curSrv[t]);
        setBase(date, t, sStr);
        if (!mergedTabs.includes(t)) mergedTabs.push(t);
      });
      var payload = {}, snap = {}, bases = {};
      tabs.forEach(t => { payload[t] = rep[t]; snap[t] = JSON.stringify(rep[t]); bases[t] = hashStr(curSrv[t] ? JSON.stringify(curSrv[t]) : ''); });
      try { json = await dbPost({ ngay: date, tabs: payload, bases, nguoiLap: leaderName(rep) }); break; }   // luôn kèm mã băm – không bao giờ ghi đè mù
      catch (err) {
        if (!err.conflict || attempt === 2) { if (err.conflict) err.message = 'Nhiều máy đang lưu cùng lúc – sẽ tự gộp và thử lại'; throw err; }
        const again = await dbGet({ action: 'range', from: date, to: date });   // CSDL vừa đổi giữa chừng → tải lại, gộp lại
        curSrv = (again.reports || {})[date] || {};
      }
    }
    tabs.forEach(t => setBase(date, t, snap[t]));   // bản gốc = đúng bản ĐÃ GỬI (không lấy bản đang gõ tiếp, tránh lần lưu sau xóa nhầm chữ vừa gõ)
    persistBase();
    localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
    if (mergedTabs.length) { showToast('🔀 Máy khác vừa lưu cùng ngày – đã GỘP hai bản, không mất dữ liệu của ai.'); if (date === currentDate) renderWhenIdle(); }
    /* mục bị sửa tiếp trong lúc đang gửi → vẫn giữ trạng thái chưa lưu */
    const still = (dirtyTabs[date] || []).filter(t => !tabs.includes(t) || JSON.stringify(rep[t]) !== snap[t]);
    if (still.length) dirtyTabs[date] = still; else delete dirtyTabs[date];
    persistDirty();
    if (rep.sample) delete rep.sample;
    syncedDates.add(date); persistSynced();
    updateSaveState();
    if (merged && date === currentDate) renderWhenIdle();
    toast(`✅ Đã lưu báo cáo ngày ${formatDateVN(date)} lên CSDL dùng chung`);
    if (silent && date === currentDate && !isDirty(date)) setSaveStatus(`Đã tự lưu CSDL chung ✓ ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`);
    return true;
  } catch (err) {
    console.warn(err);
    if (err.locked) { dbBusy = false; await handleLockedDay(date, err.lock); return false; }
    updateSaveState(true);
    toast(`❌ Chưa lưu được lên CSDL: ${err.message}. Dữ liệu vẫn giữ trên máy, bấm Lưu lại khi có mạng.`);
    if (silent) updateSaveState(true, `⚠ Chưa tự lưu được (${dbErrorText(err).replace(/^⚠\s*/, '')}) – sẽ thử lại`);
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
    TAB_KEYS.forEach(t => {
      if (dirty.includes(t)) return;
      setBase(d, t, tabs[t] ? JSON.stringify(tabs[t]) : '');
      if (!tabs[t]) return;
      if (local[t] && JSON.stringify(local[t]) !== JSON.stringify(tabs[t])) pushBackup(d, t, local[t], 'Bản trên máy trước khi nhận bản CSDL');
      local[t] = tabs[t];
    });
    const next = normalizeReport(local, d);
    if (JSON.stringify(next) !== JSON.stringify(reportsDB[d])) { reportsDB[d] = next; changed = true; }
  });
  persistBase();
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
    if (json.cfg && typeof json.cfg === 'object') setDichCfg(json.cfg.dich);
    const newly = applyLocks(from, to, json.locks);
    const changed = mergeRange(from, to, json.reports || {}) || newly.length > 0;
    if (newly.includes(currentDate) && currentView === 'entry') showToast(`🔒 Ngày ${formatDateVN(currentDate)} vừa được Admin CSDL khóa – chỉ xem`);
    if (changed) localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
    updateSaveState();
    if (!quiet) showToast(`✅ Đã tải dữ liệu ${Object.keys(json.reports || {}).length} ngày từ CSDL dùng chung`);
    return changed;
  } catch (err) {
    console.warn(err);
    updateSaveState(true, dbErrorText(err));
    if (!quiet) showToast(`❌ Không kết nối được CSDL: ${err.message}`);
    return false;
  }
}

/* Tải tháng của ngày đang xem (+ tháng trước, cho biểu đồ 14 ngày) rồi vẽ lại nếu có thay đổi */
async function syncAround(date = currentDate, opts = {}) {
  const ym = date.slice(0, 7);
  const changed = await fetchMonths([prevMonth(ym), ym], opts);
  if (changed) renderWhenIdle();
  return changed;
}

/* Lý do lỗi CSDL dễ hiểu cho người dùng (hiện trên ô trạng thái, bấm vào để mở Cài đặt CSDL) */
function dbErrorText(err) {
  const m = String(err && err.message || '');
  if (!dbKey()) return '⚠ Chưa nhập mã truy cập – bấm để cài đặt';
  if (/mã truy cập/i.test(m)) return '⚠ Sai mã truy cập – bấm để sửa';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return '⚠ Không kết nối được CSDL (mạng / quyền Web App)';
  if (/JSON|Unexpected token/i.test(m)) return '⚠ CSDL trả lỗi – kiểm tra lại triển khai Apps Script';
  return '⚠ Lỗi CSDL: ' + m.slice(0, 60);
}

async function dbPing() {
  const json = await dbGet({ action: 'ping', adminKey: appConfig.dbAdminKey || '' });
  appConfig._isAdmin = Boolean(json.admin);
  saveConfig();
  return json.sheet;
}

/* Cấu hình mùa dịch dùng chung: nhận từ CSDL → áp cho các ngày chưa nhập số mùa dịch */
function setDichCfg(c) {
  if (!c || typeof c !== 'object') return;
  if (JSON.stringify(c) === JSON.stringify(appConfig.dichCfg || null)) return;
  appConfig.dichCfg = c; saveConfig();
  Object.keys(reportsDB).forEach(d => { if (!isDirty(d)) applyDichDefaults(reportsDB[d], d); });
  localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
  if (typeof currentView !== 'undefined' && ['entry', 'iso', 'settings'].includes(currentView)) renderCurrentView();
}
async function dbSaveDichCfg(cfg, adminKey, nguoi) {
  const json = await dbPost({ ngay: todayISO(), action: 'setcfg', adminKey, nguoi, cfg: { dich: cfg } });
  setDichCfg(cfg);
  return json;
}

/* Xóa 1 ngày trên CSDL – máy chủ kiểm tra mã Admin CSDL */
async function dbDeleteDay(date, adminKey, nguoi = '') {
  if (!dbUrl()) return;
  await dbPost({ ngay: date, action: 'delete', adminKey: adminKey ?? appConfig.dbAdminKey ?? '', nguoi });
}

/* Kiểm tra mật khẩu Admin: có CSDL → hỏi máy chủ; chưa có CSDL → so với mật khẩu Cài đặt */
async function verifyAdminPass(pass) {
  if (!pass) return false;
  if (dbUrl()) {
    const json = await dbGet({ action: 'ping', adminKey: pass });
    return Boolean(json.admin);
  }
  return false;  // chưa kết nối CSDL → không xác thực được Admin
}

/* Xóa hẳn các ngày (CSDL + máy này). Trả về { ok:[], fail:[{d,msg}] } */
async function deleteDays(dates, pass, nguoi) {
  const res = { ok: [], fail: [] };
  for (const d of dates) {
    if (isLocked(d)) { res.fail.push({ d, msg: 'đã khóa' }); continue; }
    try { if (dbUrl()) await dbDeleteDay(d, pass, nguoi); }
    catch (err) {
      if (err.locked) { lockedDates[d] = err.lock; persistLocks(); }
      res.fail.push({ d, msg: err.message }); continue;
    }
    delete reportsDB[d];
    delete dirtyTabs[d];
    syncedDates.delete(d);
    res.ok.push(d);
  }
  persistDirty(); persistSynced();
  persistDB();
  updateSaveState();
  return res;
}

/* Hộp thoại nhập người xóa + mật khẩu Admin. Trả về {nguoi, pass} hoặc null */
function askAdminPass(title, message, okLabel = '🗑 Xác nhận xóa') {
  return new Promise(resolve => {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<form class="modal-box" autocomplete="off">
      <h3>${escapeHtml(title)}</h3><p>${message}</p>
      <input name="nguoi" placeholder="Người thực hiện (họ tên)" autocomplete="off" required />
      <input name="pass" type="password" placeholder="Mật khẩu Admin CSDL" autocomplete="new-password" required />
      <div class="modal-err"></div>
      <div class="modal-act"><button type="button" class="btn btn-ghost btn-sm" data-x>Hủy</button>
        <button type="submit" class="btn ${okLabel.startsWith('🗑') ? 'btn-danger' : 'btn-primary'} btn-sm">${okLabel}</button></div></form>`;
    document.body.appendChild(back);
    const f = back.querySelector('form');
    const err = back.querySelector('.modal-err');
    const close = v => { back.remove(); resolve(v); };
    f.nguoi.focus();
    back.querySelector('[data-x]').onclick = () => close(null);
    back.addEventListener('keydown', e => { if (e.key === 'Escape') close(null); });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const nguoi = f.nguoi.value.trim(), pass = f.pass.value;
      err.textContent = 'Đang kiểm tra…';
      try {
        if (!(await verifyAdminPass(pass))) { err.textContent = '❌ Sai mật khẩu Admin'; f.pass.select(); return; }
      } catch (ex) { err.textContent = '❌ ' + dbErrorText(ex); return; }
      close({ nguoi, pass });
    });
  });
}

/* Đẩy toàn bộ dữ liệu trên máy này lên CSDL (dùng khi chuyển từ bản cũ sang CSDL chung) */
async function pushAllToDB() {
  const dates = Object.keys(reportsDB).filter(d => reportHasData(reportsDB[d]) && !isSampleReport(reportsDB[d])).sort();
  let ok = 0;
  for (const d of dates) {
    if (isLocked(d)) continue;
    setSaveStatus(`Đang đẩy ${ok + 1}/${dates.length}…`);
    const rep = reportsDB[d];
    const tabs = {};
    TAB_KEYS.forEach(t => { tabs[t] = rep[t]; });
    try { await dbPost({ ngay: d, tabs, nguoiLap: leaderName(rep) }); }
    catch (err) { if (err.locked) { lockedDates[d] = err.lock; persistLocks(); continue; } throw err; }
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
  const locked = isLocked(currentDate);
  btn.disabled = locked;
  document.getElementById('btn-save-2').disabled = locked;
  if (typeof applyLockState === 'function') applyLockState();
  if (locked && !isError) { setSaveStatus('🔒 Ngày đã khóa – chỉ xem', 'warn'); return; }
  if (isError) { setSaveStatus(msg || 'Chưa lưu lên CSDL!', true); return; }
  if (dirty) setSaveStatus(dbUrl() ? 'Đang chờ tự lưu…' : 'Đã lưu trên máy', dbUrl() ? 'warn' : false);
  else setSaveStatus(dbUrl() ? 'Đã lưu CSDL chung ✓' : 'Đã lưu trên máy');
}

/* Vẽ lại trang do dữ liệu nền (tự lưu / máy khác) → KHÔNG vẽ lại khi người dùng đang nhập trên form
   (đang ở trong ô nhập, hoặc vừa gõ trong 8 giây) – đợi rảnh rồi mới vẽ, tránh mất chữ đang gõ dở */
let lastEntryInput = 0, idleRenderTimer = null;
document.addEventListener('input', e => { if (e.target.closest && e.target.closest('#view-entry')) lastEntryInput = Date.now(); }, true);
function entryBusy() {
  if (typeof currentView === 'undefined' || currentView !== 'entry' || isLocked(currentDate)) return false;
  const a = document.activeElement;
  const inForm = a && a !== document.body && document.getElementById('view-entry')?.contains(a) && a.matches('input, textarea, select');
  return inForm || Date.now() - lastEntryInput < 8000;
}
function renderWhenIdle() {
  clearTimeout(idleRenderTimer);
  if (!entryBusy()) { renderCurrentView(); return; }
  idleRenderTimer = setTimeout(renderWhenIdle, 3000);
}
