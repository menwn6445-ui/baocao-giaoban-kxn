/* =========================================================================
   VIEW: CÀI ĐẶT CSDL DÙNG CHUNG, SAO LƯU / KHÔI PHỤC
   ========================================================================= */
/* Trang Cài đặt CSDL: phải nhập mật khẩu Admin CSDL (máy chủ kiểm tra MA_ADMIN), mở đến khi đóng trình duyệt */
const SETTINGS_SESSION_KEY = 'kxn_settings_admin';
const settingsUnlocked = () => sessionStorage.getItem(SETTINGS_SESSION_KEY) === '1';
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function initSettings() {
  initDichCfg();
  document.getElementById('settings-lock-form').addEventListener('submit', async e => {
    e.preventDefault();
    const inp = document.getElementById('settings-pass');
    const msg = document.getElementById('settings-lock-msg');
    msg.textContent = 'Đang kiểm tra…';
    let ok = false;
    try { ok = await verifyAdminPass(inp.value.trim()); }
    catch (err) { msg.textContent = '❌ ' + dbErrorText(err).replace(/ – bấm.*$/, ''); return; }
    if (ok) {
      sessionStorage.setItem(SETTINGS_SESSION_KEY, '1');
      inp.value = '';
      msg.textContent = '';
      renderSettingsView();
    } else {
      msg.textContent = dbUrl() ? 'Sai mật khẩu Admin' : 'Chưa kết nối CSDL – không kiểm tra được mật khẩu Admin';
      inp.select();
    }
  });
  document.getElementById('btn-settings-lock').addEventListener('click', () => {
    sessionStorage.removeItem(SETTINGS_SESSION_KEY);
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
  initPitr();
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

/* ---------- Mùa dịch theo giai đoạn (Admin) ---------- */
let dichDraft = null;   // bản đang sửa trên trang Cài đặt
function initDichCfg() {
  const card = document.getElementById('dich-cfg-card');
  card.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.pAgent !== undefined) {
      const p = dichDraft.periods[Number(el.dataset.p)];
      const set = new Set(p.agents);
      el.checked ? set.add(el.dataset.pAgent) : set.delete(el.dataset.pAgent);
      p.agents = dichDraft.agents.filter(a => set.has(a));
    } else if (el.dataset.pKey) {
      dichDraft.periods[Number(el.dataset.p)][el.dataset.pKey] = el.value;
    } else return;
    markDichDraft();
  });
  card.addEventListener('click', e => {
    const del = e.target.closest('[data-p-del]');
    if (del) { dichDraft.periods.splice(Number(del.dataset.pDel), 1); renderDichCfg(); markDichDraft(); return; }
    const da = e.target.closest('[data-agent-del]');
    if (da) {
      const a = da.dataset.agentDel;
      dichDraft.agents = dichDraft.agents.filter(x => x !== a);
      dichDraft.periods.forEach(p => { p.agents = p.agents.filter(x => x !== a); });
      renderDichCfg(); markDichDraft();
    }
  });
  const addAgent = () => {
    const inp = document.getElementById('dich-agent-new');
    const v = inp.value.trim();
    if (v && !dichDraft.agents.includes(v)) { dichDraft.agents.push(v); renderDichCfg(); markDichDraft(); }
    inp.value = '';
  };
  document.getElementById('dich-agent-add').addEventListener('click', addAgent);
  document.getElementById('dich-agent-new').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addAgent(); } });
  document.getElementById('dich-period-add').addEventListener('click', () => {
    const ym = currentDate.slice(0, 7);
    dichDraft.periods.push({ from: ym, to: ym, agents: ['Cúm A'] });
    renderDichCfg(); markDichDraft();
  });
  document.getElementById('dich-cfg-save').addEventListener('click', async () => {
    const bad = dichDraft.periods.find(p => !p.from || (p.to && p.to < p.from) || !p.agents.length);
    if (bad) { showToast('⚠ Mỗi giai đoạn cần Từ tháng ≤ Đến tháng và ít nhất 1 tác nhân'); return; }
    if (!dbUrl()) { showToast('⚠ Chưa kết nối CSDL chung'); return; }
    const ans = await askAdminPass('Lưu cấu hình mùa dịch', 'Cấu hình áp dụng cho <b>mọi máy</b>. Nhập người thực hiện và mật khẩu Admin CSDL.', '💾 Lưu cấu hình');
    if (!ans) return;
    try {
      await dbSaveDichCfg(JSON.parse(JSON.stringify(dichDraft)), ans.pass, ans.nguoi);
      dichDraft = null;
      renderDichCfg();
      showToast('✅ Đã lưu cấu hình mùa dịch cho mọi máy');
    } catch (err) { showToast(`❌ Không lưu được: ${err.message}`); }
  });
}
function markDichDraft() { document.getElementById('dich-cfg-msg').textContent = '● Có thay đổi chưa lưu'; }
function renderDichCfg() {
  if (!dichDraft) { dichDraft = JSON.parse(JSON.stringify(dichCfg())); document.getElementById('dich-cfg-msg').textContent = ''; }
  const ag = dichDraft.agents;
  document.getElementById('dich-agent-list').innerHTML = ag.map(a => `<span class="chip-agent">${escapeHtml(a)}<button data-agent-del="${escapeHtml(a)}" title="Bỏ khỏi danh sách">×</button></span>`).join('');
  const t = document.getElementById('dich-period-table');
  t.innerHTML = `<thead><tr><th>Từ tháng</th><th>Đến tháng</th>${ag.map(a => `<th>${escapeHtml(a)}</th>`).join('')}<th></th></tr></thead>
    <tbody>${dichDraft.periods.map((p, i) => `<tr>
      <td><input type="month" class="input" value="${escapeHtml(p.from || '')}" data-p="${i}" data-p-key="from" /></td>
      <td><input type="month" class="input" value="${escapeHtml(p.to || '')}" data-p="${i}" data-p-key="to" /></td>
      ${ag.map(a => `<td class="tc"><input type="checkbox" data-p="${i}" data-p-agent="${escapeHtml(a)}" ${p.agents.includes(a) ? 'checked' : ''} /></td>`).join('')}
      <td class="tc"><button class="icon-btn danger" data-p-del="${i}" title="Xóa giai đoạn">✕</button></td></tr>`).join('')
      || `<tr><td colspan="${ag.length + 3}" class="empty">Chưa có giai đoạn – mặc định chỉ có Cúm A. Bấm “+ Thêm giai đoạn”.</td></tr>`}</tbody>`;
  document.getElementById('dich-cfg-today').textContent = `Ngày ${formatDateVN(currentDate)}: ${dichDefaultsFor(currentDate).join(', ')}`;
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
    ? 'Website đã cấu hình sẵn URL và Mã truy cập CSDL chung của Khoa – mọi máy mở link là dùng được, để trống 2 ô này. Chỉ thao tác xóa / cấu hình cần mật khẩu Admin.'
    : 'Chưa cấu hình URL chung trong config.js – nhập URL trên từng máy hoặc làm bước 5 của hướng dẫn.';
  renderDichCfg();
  document.getElementById('site-url').textContent = location.origin + location.pathname;
  setDBBadge(dbUrl() ? (appConfig._dbOk ? 'ok' : 'cfg') : 'none');

  const n = Object.keys(reportsDB).filter(k => reportHasData(reportsDB[k])).length;
  const size = new Blob([localStorage.getItem(STORAGE_KEY_DB) || '']).size;
  const pending = Object.keys(dirtyTabs).filter(isDirty).length;
  document.getElementById('storage-info').textContent = `Máy này đang giữ ${n} ngày báo cáo (${(size / 1024).toFixed(1)} KB)` +
    (pending ? ` · ${pending} ngày có thay đổi chưa lưu lên CSDL.` : '.');
  renderBackupList();
  if (!document.getElementById('pitr-date').value) document.getElementById('pitr-date').value = currentDate;
  if (!document.getElementById('pitr-time').value) document.getElementById('pitr-time').value = localDTValue(new Date());
}

const TAB_LABELS = { tab1: 'I. Hành chính (tua trực)', tab2: 'II. Mẫu ngoại viện', tab3: 'III. QLCL – Kho máu', tab4: 'IV. Mùa dịch – Số lượng XN', tab5: 'IV.3 Ca bệnh đặc biệt' };
function backupSummary(b) {
  const d = b.data || {};
  if (b.tab === 'tab1') return (d.staff || []).filter(hasText).join(', ') || (d.ghiChu || '').slice(0, 60);
  if (b.tab === 'tab5') return tab5ToList(d).map(c => [c.sid, c.ten].filter(hasText).join(' ')).filter(Boolean).join('; ') || '—';
  return '';
}
function renderBackupList() {
  const box = document.getElementById('backup-list');
  if (!box) return;
  const list = readBackups();
  box.innerHTML = !list.length ? '<p class="muted small">Chưa có bản sao lưu tự động.</p>'
    : `<div class="table-wrap"><table class="table table-compact" style="width:100%"><thead><tr><th>Ngày báo cáo</th><th class="tl">Mục</th><th class="tl">Nội dung</th><th>Lưu lúc</th><th></th></tr></thead><tbody>
      ${list.map((b, i) => `<tr><td class="tc">${formatDateVN(b.date)}</td><td>${escapeHtml(TAB_LABELS[b.tab] || b.tab)}<div class="muted small">${escapeHtml(b.reason || '')}</div></td>
        <td class="small">${escapeHtml(backupSummary(b)).slice(0, 160)}</td><td class="tc small">${new Date(b.at).toLocaleString('vi-VN')}</td>
        <td class="tc"><button class="btn btn-primary btn-xs" data-restore-bk="${i}">Khôi phục</button></td></tr>`).join('')}</tbody></table></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-restore-bk]');
  if (!b) return;
  const bk = readBackups()[Number(b.dataset.restoreBk)];
  if (!bk) return;
  if (isLocked(bk.date)) { showToast(`🔒 Ngày ${formatDateVN(bk.date)} đã khóa`); return; }
  if (!confirm(`Khôi phục mục “${TAB_LABELS[bk.tab]}” của ngày ${formatDateVN(bk.date)} bằng bản lưu lúc ${new Date(bk.at).toLocaleString('vi-VN')}?\nBản hiện tại của mục này sẽ được thay (và cũng được giữ lại trong danh sách sao lưu).`)) return;
  const rep = getReport(bk.date);
  pushBackup(bk.date, bk.tab, rep[bk.tab], 'Bản trước khi khôi phục');
  reportsDB[bk.date] = normalizeReport({ ...rep, [bk.tab]: JSON.parse(JSON.stringify(bk.data)) }, bk.date);
  localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
  markDirty(bk.date, bk.tab);
  saveReport(bk.date).then(() => { renderBackupList(); renderCurrentView(); });
});

/* ---------- Lấy lại dữ liệu tại thời điểm cụ thể (Admin) ----------
   Nguồn: bản hiện tại + trang tính LichSu trên CSDL (Apps Script action=history) + bản sao lưu tự động trên máy này.
   Mỗi mục lấy bản mới nhất được lưu trước (hoặc đúng) thời điểm chọn. */
let pitrAuth = null, pitrState = null;
const pad2 = n => String(n).padStart(2, '0');
function localDTValue(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
const fmtAt = at => { const d = new Date(at); return isNaN(d) ? String(at || '—') : d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }); };
function tabSummary(tab, data) {
  if (!data || typeof data !== 'object') return 'Trống';
  if (tab === 'tab1' || tab === 'tab5') {
    const s = backupSummary({ tab, data });
    const n = tab === 'tab5' ? tab5ToList(data).length : 0;
    return (tab === 'tab5' ? `${n} ca: ` : 'Người trực: ') + (s && s !== '—' ? s : '(trống)');
  }
  let n = 0;
  const walk = v => { if (v == null || v === false || v === 0 || v === '0') return; if (typeof v === 'object') Object.values(v).forEach(walk); else if (hasText(String(v))) n++; };
  walk(data);
  return n ? `${n} ô có dữ liệu` : 'Trống';
}
function pitrVersions(date, json) {
  const by = {};
  TAB_KEYS.forEach(t => { by[t] = []; });
  (json.cur || []).filter(r => r.ngay === date && by[r.tab]).forEach(r => by[r.tab].push({ src: 'Bản hiện tại (CSDL)', at: r.at, by: r.by, data: r.data, cur: true }));
  (json.hist || []).filter(r => r.ngay === date && by[r.tab]).forEach(r => by[r.tab].push({ src: 'LichSu (CSDL)', at: r.at, until: r.replacedAt, by: r.by, data: r.data }));
  readBackups().filter(b => b.date === date && by[b.tab]).forEach(b => by[b.tab].push({ src: 'Sao lưu trên máy này', at: b.at, by: b.reason, data: b.data, local: true }));
  TAB_KEYS.forEach(t => by[t].sort((a, b) => String(b.at).localeCompare(String(a.at)) || (a.local ? 1 : -1)));
  return by;
}
function pitrPick(list, T) {
  const ok = v => new Date(v.at).getTime() <= T;
  const i = list.findIndex(v => !v.local && ok(v));
  return i >= 0 ? i : list.findIndex(ok);
}
function initPitr() {
  document.getElementById('pitr-load').addEventListener('click', loadPitr);
  const box = document.getElementById('pitr-result');
  box.addEventListener('change', e => {
    const sel = e.target.closest('[data-pitr-sel]');
    if (!sel) return;
    const t = sel.dataset.pitrSel, v = pitrState.by[t][Number(sel.value)];
    document.getElementById(`pitr-sum-${t}`).textContent = v ? tabSummary(t, v.data) : '—';
    const cb = document.querySelector(`[data-pitr-cb="${t}"]`);
    cb.checked = Boolean(v && !v.cur); cb.disabled = !v || v.cur;
  });
  box.addEventListener('click', e => { if (e.target.closest('#pitr-restore')) restorePitr(); });
}
async function loadPitr() {
  const date = document.getElementById('pitr-date').value, tv = document.getElementById('pitr-time').value;
  const msg = document.getElementById('pitr-msg'), box = document.getElementById('pitr-result');
  if (!date || !tv) { msg.textContent = '⚠ Chọn ngày báo cáo và thời điểm'; return; }
  let json = { cur: [], hist: [] }, note = '';
  if (dbUrl()) {
    if (!pitrAuth) {
      const ans = await askAdminPass('Lấy lại dữ liệu theo thời điểm', 'Xem lịch sử phiên bản trên CSDL dùng chung. Nhập người thực hiện và mật khẩu Admin CSDL.', '🔎 Xem lịch sử');
      if (!ans) return;
      pitrAuth = ans;
    }
    msg.textContent = 'Đang tải lịch sử từ CSDL…';
    try {
      json = await dbGet({ action: 'history', from: date, to: date, adminKey: pitrAuth.pass });
      if (!Array.isArray(json.hist)) {
        /* Apps Script bản cũ: chưa có lệnh history → chỉ có bản hiện tại */
        const r = (json.reports || {})[date] || {};
        json = { cur: Object.keys(r).map(t => ({ ngay: date, tab: t, data: r[t], at: (json.updated || {})[date] || '', by: '' })), hist: [] };
        note = ' ⚠ Apps Script chưa cập nhật bản mới (chưa có trang tính LichSu) – chỉ có bản hiện tại và sao lưu trên máy này.';
      }
    } catch (err) {
      if (/admin/i.test(err.message)) pitrAuth = null;
      msg.textContent = '❌ ' + err.message; return;
    }
  } else note = ' (Chưa kết nối CSDL – chỉ có sao lưu trên máy này.)';
  const T = new Date(tv).getTime();
  const by = pitrVersions(date, json);
  pitrState = { date, T, by };
  const total = TAB_KEYS.reduce((n, t) => n + by[t].length, 0);
  msg.textContent = `Ngày ${formatDateVN(date)} có ${total} phiên bản. Mặc định chọn bản đang có lúc ${fmtAt(T)}.` + note;
  box.innerHTML = `<div class="table-wrap"><table class="table table-compact" style="width:100%"><thead><tr><th class="tl">Mục</th><th class="tl">Phiên bản lúc đó</th><th class="tl">Nội dung</th><th>Khôi phục</th></tr></thead><tbody>
    ${TAB_KEYS.map(t => {
      const list = by[t], pick = pitrPick(list, T), v = list[pick];
      return `<tr><td>${escapeHtml(TAB_LABELS[t])}</td>
        <td>${list.length ? `<select class="input" data-pitr-sel="${t}">${pick < 0 ? '<option value="-1" selected>— Chưa có bản nào trước thời điểm này —</option>' : ''}${list.map((x, i) =>
          `<option value="${i}" ${i === pick ? 'selected' : ''}>${escapeHtml(fmtAt(x.at))} · ${escapeHtml(x.src)}${x.by ? ' · ' + escapeHtml(String(x.by).slice(0, 40)) : ''}</option>`).join('')}</select>` : '<span class="muted">Không có dữ liệu</span>'}</td>
        <td class="small" id="pitr-sum-${t}">${v ? escapeHtml(tabSummary(t, v.data)).slice(0, 300) : '—'}</td>
        <td class="tc"><input type="checkbox" data-pitr-cb="${t}" ${v && !v.cur ? 'checked' : ''} ${!v || v.cur ? 'disabled' : ''} /></td></tr>`;
    }).join('')}</tbody></table></div>
    <div class="btn-row" style="margin-top:10px"><button class="btn btn-primary" id="pitr-restore">⏪ Khôi phục các mục đã tích về bản đã chọn</button>
    <span class="muted small">Mục đang là bản hiện tại thì không cần khôi phục.</span></div>`;
}
async function restorePitr() {
  const st = pitrState;
  if (!st) return;
  const tabs = {};
  TAB_KEYS.forEach(t => {
    const cb = document.querySelector(`[data-pitr-cb="${t}"]`), sel = document.querySelector(`[data-pitr-sel="${t}"]`);
    const v = sel ? st.by[t][Number(sel.value)] : null;
    if (cb && cb.checked && v && !v.cur) tabs[t] = JSON.parse(JSON.stringify(v.data));
  });
  const keys = Object.keys(tabs);
  if (!keys.length) { showToast('Chưa tích mục nào để khôi phục'); return; }
  if (isLocked(st.date)) { showToast(`🔒 Ngày ${formatDateVN(st.date)} đã khóa – mở khóa trước khi khôi phục`); return; }
  if (!confirm(`Khôi phục ngày ${formatDateVN(st.date)}:\n${keys.map(t => '• ' + TAB_LABELS[t]).join('\n')}\n\nvề bản đã chọn${dbUrl() ? ' trên CSDL dùng chung (mọi máy)' : ''}? Bản hiện tại vẫn được giữ trong LichSu / sao lưu.`)) return;
  try {
    if (dbUrl()) {
      if (!pitrAuth) { const ans = await askAdminPass('Khôi phục dữ liệu', 'Nhập người thực hiện và mật khẩu Admin CSDL.', '⏪ Khôi phục'); if (!ans) return; pitrAuth = ans; }
      await dbPost({ ngay: st.date, action: 'restore', adminKey: pitrAuth.pass, tabs, nguoiLap: `Khôi phục về ${fmtAt(st.T)} – ${pitrAuth.nguoi || 'Admin CSDL'}` });
    }
  } catch (err) {
    if (err.locked) { lockedDates[st.date] = err.lock; persistLocks(); }
    if (/admin/i.test(err.message)) pitrAuth = null;
    showToast(`❌ Không khôi phục được: ${err.message}`); return;
  }
  const rep = getReport(st.date);
  keys.forEach(t => { pushBackup(st.date, t, rep[t], 'Bản trước khi khôi phục theo thời điểm'); setBase(st.date, t, JSON.stringify(tabs[t])); });
  reportsDB[st.date] = normalizeReport({ ...rep, ...tabs }, st.date);
  if (dirtyTabs[st.date]) { dirtyTabs[st.date] = dirtyTabs[st.date].filter(t => !keys.includes(t)); persistDirty(); }
  if (dbUrl()) { syncedDates.add(st.date); persistSynced(); } else keys.forEach(t => markDirty(st.date, t));
  persistBase();
  localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(reportsDB));
  updateSaveState();
  showToast(`⏪ Đã khôi phục ${keys.length} mục của ngày ${formatDateVN(st.date)} về bản lúc ${fmtAt(st.T)}`);
  renderBackupList();
  loadPitr();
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
