/* =========================================================================
   IV.3 CA BỆNH ĐẶC BIỆT – THEO DÕI TIẾN TRÌNH XÉT NGHIỆM LIÊN TỤC QUA CÁC NGÀY
   Dữ liệu ngày (tab5): { v: 2, touched, cases: [...] }
   - touched = false: ngày chưa sửa mục IV.3 → tự kế thừa các ca đang theo dõi
     của ngày gần nhất trước đó đã cập nhật (không tạo dữ liệu mới).
   - Sửa bất kỳ nội dung nào → sao chép danh sách kế thừa vào ngày đó (touched).
   Ca bệnh: { id, nhom, maBN, ten, khoa, ghiChu, status: active|closed, closedOn, xn: [...] }
   Chỉ định XN: { id, nhomXN, ngay, gio, kq, log: [{ ngay, text }], ketThuc, ketThucNgay }
   - Nhóm thường: hiển thị lần chỉ định gần nhất (ngày → giờ) mỗi nhóm; lần cũ giữ trong lịch sử.
   - Nuôi cấy vi sinh / Kháng sinh đồ: mỗi chỉ định là 1 tiến trình riêng, cập nhật diễn biến
     theo ngày; > 05 ngày cảnh báo; chỉ dừng khi bấm Kết thúc tiến trình.
   ========================================================================= */
const CASE_GROUPS = [
  { id: 'HSTC', label: 'Hồi sức tích cực (HSTC)', short: 'HSTC' },
  { id: 'CC', label: 'Cấp cứu', short: 'Cấp cứu' },
  { id: 'SS', label: 'Sơ sinh', short: 'Sơ sinh' },
  { id: 'KHAC', label: 'BN đặc biệt khác', short: 'Khác' }
];
const caseGroupShort = id => (CASE_GROUPS.find(g => g.id === id) || CASE_GROUPS[3]).short;
const XN_GROUPS = ['Huyết học', 'Đông máu', 'Truyền máu', 'Hóa sinh', 'Miễn dịch', 'Nuôi cấy vi sinh', 'Kháng sinh đồ', 'Di truyền – Sinh học phân tử', 'Xét nghiệm khác'];
const XN_TRACKED = ['Nuôi cấy vi sinh', 'Kháng sinh đồ'];
const isTrackedXN = g => XN_TRACKED.includes(g);
const CASE_FOLLOW_DAYS = 5;
const CASE_ST = {
  cho: { label: 'Chờ KQ', cls: 'st-cho' },
  theodoi: { label: 'Đang theo dõi', cls: 'st-td' },
  co: { label: 'Có KQ', cls: 'st-co' },
  qua: { label: 'Quá 05 ngày', cls: 'st-qua' },
  ket: { label: 'Đã kết thúc', cls: 'st-ket' },
  thieu: { label: 'Thiếu ngày CĐ', cls: 'st-cho' }
};
const caseUid = p => p + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
const deepCopy = o => JSON.parse(JSON.stringify(o));

function newPatientCase() {
  return { id: caseUid('BN'), nhom: 'HSTC', maBN: '', ten: '', khoa: '', ghiChu: '', status: 'active', closedOn: '', xn: [] };
}
function newCaseXN(nhomXN) {
  return { id: caseUid('XN'), nhomXN, ngay: '', gio: '', kq: '', log: [], ketThuc: false, ketThucNgay: '' };
}
function emptyTab5() { return { v: 2, touched: false, cases: [] }; }

function normCaseXN(x) {
  const n = { ...newCaseXN(XN_GROUPS.includes(x?.nhomXN) ? x.nhomXN : 'Xét nghiệm khác'), ...(x || {}) };
  n.log = Array.isArray(n.log) ? n.log.filter(l => l && l.ngay).map(l => ({ ngay: String(l.ngay), text: String(l.text ?? '') })) : [];
  n.ketThuc = Boolean(n.ketThuc);
  return n;
}
function normPatientCase(c) {
  const n = { ...newPatientCase(), ...(c || {}) };
  if (!CASE_GROUPS.some(g => g.id === n.nhom)) n.nhom = 'KHAC';
  n.status = n.status === 'closed' ? 'closed' : 'active';
  n.xn = Array.isArray(n.xn) ? n.xn.map(normCaseXN) : [];
  return n;
}
/* Ca bệnh bản cũ (mỗi ngày 1 danh sách, cột theo tổ) → ca đã kết thúc của ngày đó, xem / mở lại từ lưu trữ */
function legacyCaseToPatient(c, date, i = 0) {
  const xn = [];
  const add = (g, text) => {
    if (!hasText(text)) return;
    const x = newCaseXN(g);
    x.ngay = date;
    if (isTrackedXN(g)) { x.log = [{ ngay: date, text }]; x.ketThuc = true; x.ketThucNgay = date; } else x.kq = text;
    xn.push(x);
  };
  add('Huyết học', c.hhtm); add('Hóa sinh', c.hsmd); add('Nuôi cấy vi sinh', c.vs); add('Di truyền – Sinh học phân tử', c.shpt); add('Xét nghiệm khác', c.gpb);
  if (c.truyenMau && c.tm) {
    const t = c.tm, x = newCaseXN('Truyền máu');
    const m = String(t.duTru || '').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    x.ngay = m ? m[1] : date; x.gio = m ? m[2] : '';
    x.kq = [`Phát: ${fmtDateTime(t.phat) || '—'}`, `Chế phẩm: ${t.chePham || '—'}`, `XN trước truyền: ${t.truoc || '—'}`, `XN sau truyền: ${t.sau || '—'}`].join('; ');
    xn.push(x);
  }
  return normPatientCase({ id: c.id || `BNL${date.replace(/-/g, '')}_${i}`, nhom: c.nguon === 'CC-HSTC' ? 'HSTC' : 'KHAC', maBN: c.sid || '', ten: c.ten || '', khoa: c.khoa || '',
    ghiChu: c.chanDoan || '', status: 'closed', closedOn: date, xn, _old: c });
}
function normTab5(t, date) {
  if (Array.isArray(t)) {
    const list = t.filter(c => c && typeof c === 'object' && !c.tags);
    return { v: 2, touched: list.length > 0, cases: list.map((c, i) => legacyCaseToPatient(c, date, i)) };
  }
  if (!t || typeof t !== 'object') return emptyTab5();
  return { v: 2, touched: Boolean(t.touched), cases: (Array.isArray(t.cases) ? t.cases : []).map(normPatientCase) };
}

/* ---------- Kế thừa giữa các ngày ---------- */
function prevTouchedDate(date) {
  return Object.keys(reportsDB).filter(k => k < date && reportsDB[k]?.tab5?.touched).sort().pop() || '';
}
/* Danh sách ca hiệu lực của ngày: đã cập nhật trong ngày, hoặc kế thừa ca đang theo dõi */
function effectiveCases(date) {
  const t = reportsDB[date]?.tab5;
  if (t && t.touched) return t.cases;
  const p = prevTouchedDate(date);
  return p ? reportsDB[p].tab5.cases.filter(c => c.status !== 'closed') : [];
}
const isInherited = date => !reportsDB[date]?.tab5?.touched && effectiveCases(date).length > 0;
/* Ca hiển thị trên báo cáo ngày: đang theo dõi + ca kết thúc trong chính ngày đó */
function casesForDisplay(date) {
  return effectiveCases(date).filter(c => c.status !== 'closed' || c.closedOn === date);
}
/* Trước khi sửa: chuyển danh sách kế thừa thành dữ liệu của ngày */
function materializeCases(date) {
  const rep = getReport(date);
  if (!rep.tab5 || !rep.tab5.touched) rep.tab5 = { v: 2, touched: true, cases: deepCopy(effectiveCases(date)) };
  return rep.tab5.cases;
}

/* ---------- Tính các dòng hiển thị ---------- */
const xnKey = x => (x.ngay || '9999-99-99') + 'T' + (x.gio || '00:00');
function daysBetween(a, b) {
  if (!a || !b) return 0;
  return Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 86400000);
}
/* Dòng theo dõi của 1 ca tại ngày D: [{ x, tracked, hist: [...] }] */
function caseRows(c, D) {
  const xs = c.xn.filter(x => !x.ngay || x.ngay <= D);
  const rows = [];
  XN_GROUPS.forEach(g => {
    const list = xs.filter(x => x.nhomXN === g).sort((a, b) => xnKey(b).localeCompare(xnKey(a)));
    if (!list.length) return;
    if (isTrackedXN(g)) {
      list.slice().reverse().forEach(x => { if (!(x.ketThuc && x.ketThucNgay && x.ketThucNgay < D)) rows.push({ x, tracked: true, hist: [] }); });
    } else {
      const latest = list[0];
      if (latest.ketThuc && latest.ketThucNgay && latest.ketThucNgay < D) return;
      rows.push({ x: latest, tracked: false, hist: list.slice(1) });
    }
  });
  return rows;
}
function lastLog(x, D) { return x.log.filter(l => l.ngay <= D && hasText(l.text)).sort((a, b) => a.ngay.localeCompare(b.ngay)).pop(); }
function rowStatus(row, D) {
  const x = row.x;
  if (x.ketThuc) return 'ket';
  if (!x.ngay) return 'thieu';
  if (row.tracked) {
    if (daysBetween(x.ngay, D) > CASE_FOLLOW_DAYS) return 'qua';
    return lastLog(x, D) ? 'theodoi' : 'cho';
  }
  return hasText(x.kq) ? 'co' : 'cho';
}
function caseStatus(c, D) {
  if (c.status === 'closed') return 'ket';
  const st = caseRows(c, D).map(r => rowStatus(r, D));
  if (st.includes('qua')) return 'qua';
  if (st.includes('cho') || st.includes('thieu')) return 'cho';
  return 'theodoi';
}
const stBadge = (k, extra = '') => `<span class="st ${CASE_ST[k].cls}">${CASE_ST[k].label}${extra}</span>`;
const fmtDM = d => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '');
const fmtCD = x => (x.ngay ? `${fmtDM(x.ngay)}${x.gio ? ' – ' + x.gio : ''}` : '—');
/* Chuỗi ngày theo dõi nuôi cấy: N3/5 */
const trackDay = (x, D) => (x.ngay ? `N${daysBetween(x.ngay, D) + 1}/${CASE_FOLLOW_DAYS}` : '');

/* ---------- Lưu trữ: ca đã kết thúc (bản mới nhất mỗi ca) ---------- */
function archivedCases() {
  const latest = {};
  Object.keys(reportsDB).sort().forEach(d => {
    const t = reportsDB[d]?.tab5;
    if (t && t.touched) t.cases.forEach(c => { latest[c.id] = { c, date: d }; });
  });
  return Object.values(latest).filter(v => v.c.status === 'closed').sort((a, b) => (b.c.closedOn || b.date).localeCompare(a.c.closedOn || a.date));
}

/* =========================================================================
   GIAO DIỆN NHẬP LIỆU
   ========================================================================= */
let caseFilter = { khoa: '', xn: '', st: '' };
let caseHistOpen = new Set();     // dòng đang mở lịch sử
let archiveOpen = false, archiveQuery = '';

function initCases() {
  document.getElementById('btn-add-case').addEventListener('click', () => {
    if (isLocked(currentDate)) return;
    const list = materializeCases(currentDate);
    const c = newPatientCase();
    list.unshift(c);
    persistDB('tab5');
    renderCasesList();
    document.querySelector(`[data-c="${c.id}"][data-k="maBN"]`)?.focus();
  });
  const box = document.getElementById('cases-container');
  const findXN = (c, xid) => c.xn.find(x => x.id === xid);
  const edit = (el, fn) => {
    if (isLocked(currentDate)) return;
    const list = materializeCases(currentDate);
    const c = list.find(k => k.id === el.dataset.c);
    if (!c) return;
    fn(c, list);
    persistDB('tab5');
  };
  box.addEventListener('input', e => {
    const el = e.target;
    if (!el.dataset.c || !el.dataset.k || el.tagName === 'SELECT' || el.type === 'date' || el.type === 'time') return;
    edit(el, c => {
      if (!el.dataset.x) { c[el.dataset.k] = el.value; return; }
      const x = findXN(c, el.dataset.x);
      if (!x) return;
      if (el.dataset.k === 'log') {
        const l = x.log.find(k => k.ngay === currentDate);
        if (l) l.text = el.value; else x.log.push({ ngay: currentDate, text: el.value });
      } else x[el.dataset.k] = el.value;
    });
    if (el.dataset.k === 'kq' || el.dataset.k === 'log') refreshRowStatus(el);
  });
  box.addEventListener('change', e => {
    const el = e.target;
    if (el.matches('[data-filter]')) { caseFilter[el.dataset.filter] = el.value; renderCasesList(); return; }
    if (!el.dataset.c || !el.dataset.k) return;
    if (!(el.tagName === 'SELECT' || el.type === 'date' || el.type === 'time')) return;
    edit(el, c => {
      if (!el.dataset.x) { c[el.dataset.k] = el.value; return; }
      const x = findXN(c, el.dataset.x);
      if (x) x[el.dataset.k] = el.value;
    });
    renderCasesList();
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'archive') { archiveOpen = !archiveOpen; renderCasesList(); return; }
    if (act === 'hist') { const k = b.dataset.x; caseHistOpen.has(k) ? caseHistOpen.delete(k) : caseHistOpen.add(k); renderCasesList(); return; }
    if (act === 'clear-filter') { caseFilter = { khoa: '', xn: '', st: '' }; renderCasesList(); return; }
    if (act === 'arc-view') { const k = 'arc:' + b.dataset.c; caseHistOpen.has(k) ? caseHistOpen.delete(k) : caseHistOpen.add(k); renderCasesList(); return; }
    if (isLocked(currentDate)) return;
    if (act === 'reopen-arc') {
      const v = archivedCases().find(a => a.c.id === b.dataset.c);
      if (!v) return;
      const list = materializeCases(currentDate);
      const cur = list.find(k => k.id === v.c.id);
      if (cur) { cur.status = 'active'; cur.closedOn = ''; }
      else list.unshift({ ...deepCopy(v.c), status: 'active', closedOn: '' });
      persistDB('tab5'); renderCasesList();
      showToast(`↩ Đã mở lại theo dõi ${v.c.ten || v.c.maBN || 'người bệnh'}`);
      return;
    }
    edit(b, (c, list) => {
      const x = b.dataset.x ? findXN(c, b.dataset.x) : null;
      if (act === 'today' && x) x.ngay = currentDate;
      else if (act === 'now' && x) { x.ngay = x.ngay || currentDate; x.gio = new Date().toTimeString().slice(0, 5); }
      else if (act === 'add-xn') {
        const g = b.closest('.pc-add').querySelector('select').value;
        const nx = newCaseXN(g);
        c.xn.push(nx);
        setTimeout(() => document.querySelector(`[data-x="${nx.id}"][data-k="ngay"]`)?.focus(), 0);
      }
      else if (act === 'new-cd' && x) {
        const nx = newCaseXN(x.nhomXN);
        c.xn.push(nx);
        setTimeout(() => document.querySelector(`[data-x="${nx.id}"][data-k="ngay"]`)?.focus(), 0);
      }
      else if (act === 'end-xn' && x) { x.ketThuc = true; x.ketThucNgay = currentDate; }
      else if (act === 'reopen-xn' && x) { x.ketThuc = false; x.ketThucNgay = ''; }
      else if (act === 'del-xn' && x) {
        if (!confirm(`Xóa chỉ định ${x.nhomXN} ${fmtCD(x)}? (chỉ xóa trên báo cáo ngày này và các ngày sau)`)) return;
        c.xn = c.xn.filter(k => k !== x);
      }
      else if (act === 'end-case') {
        if (!confirm(`Kết thúc theo dõi ca ${c.ten || c.maBN || ''}? Ca được chuyển vào Lưu trữ, có thể mở lại.`)) return;
        c.status = 'closed'; c.closedOn = currentDate;
      }
      else if (act === 'reopen-case') { c.status = 'active'; c.closedOn = ''; }
      else if (act === 'del-case') {
        if (!confirm(`Xóa ca ${c.ten || c.maBN || 'này'} khỏi báo cáo ngày ${formatDateVN(currentDate)}? (Dùng "Kết thúc ca" nếu chỉ dừng theo dõi.)`)) return;
        list.splice(list.indexOf(c), 1);
      }
    });
    renderCasesList();
  });
}

/* Cập nhật nhãn trạng thái khi gõ KQ, không vẽ lại (giữ con trỏ) */
function refreshRowStatus(el) {
  const c = effectiveCases(currentDate).find(k => k.id === el.dataset.c);
  const row = c && caseRows(c, currentDate).find(r => r.x.id === el.dataset.x);
  const cell = document.querySelector(`[data-st="${el.dataset.x}"]`);
  if (row && cell) cell.innerHTML = stBadge(rowStatus(row, currentDate), row.tracked ? ` · ${trackDay(row.x, currentDate)}` : '');
}

function caseMatchesFilter(c, D) {
  if (caseFilter.khoa && c.khoa.trim() !== caseFilter.khoa) return false;
  const rows = caseRows(c, D);
  if (caseFilter.xn && !rows.some(r => r.x.nhomXN === caseFilter.xn)) return false;
  if (caseFilter.st) {
    if (caseFilter.st === 'ket') return c.status === 'closed';
    if (c.status === 'closed') return false;
    if (caseFilter.st === 'theodoi') return true;
    return rows.some(r => rowStatus(r, D) === caseFilter.st || (caseFilter.st === 'cho' && rowStatus(r, D) === 'thieu'));
  }
  return true;
}

function renderCasesList() {
  const D = currentDate;
  const box = document.getElementById('cases-container');
  const all = casesForDisplay(D);
  const inherited = isInherited(D);
  const from = inherited ? prevTouchedDate(D) : '';
  const khoaList = [...new Set(all.map(c => c.khoa.trim()).filter(Boolean))].sort();
  const shown = all.filter(c => caseMatchesFilter(c, D));
  const e = escapeHtml;
  const opt = (list, v) => list.map(([val, lab]) => `<option value="${e(val)}" ${val === v ? 'selected' : ''}>${e(lab)}</option>`).join('');
  const arc = archivedCases().filter(a => !all.some(c => c.id === a.c.id && c.status !== 'closed'));
  const q = archiveQuery.trim().toLowerCase();
  const arcShown = arc.filter(a => !q || [a.c.maBN, a.c.ten, a.c.khoa].join(' ').toLowerCase().includes(q));

  box.innerHTML = `
    <div class="pc-toolbar">
      <span class="pc-count"><b>${all.filter(c => c.status !== 'closed').length}</b> ca đang theo dõi${all.some(c => c.status === 'closed') ? ` · ${all.filter(c => c.status === 'closed').length} kết thúc hôm nay` : ''}</span>
      <select class="select sm" data-filter="khoa"><option value="">Tất cả khoa</option>${opt(khoaList.map(k => [k, k]), caseFilter.khoa)}</select>
      <select class="select sm" data-filter="xn"><option value="">Tất cả nhóm XN</option>${opt(XN_GROUPS.map(g => [g, g]), caseFilter.xn)}</select>
      <select class="select sm" data-filter="st"><option value="">Mọi trạng thái</option>${opt([['theodoi', 'Đang theo dõi'], ['cho', 'Chờ KQ'], ['co', 'Có KQ'], ['qua', 'Quá 05 ngày'], ['ket', 'Đã kết thúc']], caseFilter.st)}</select>
      ${caseFilter.khoa || caseFilter.xn || caseFilter.st ? '<button class="btn btn-ghost btn-xs" data-act="clear-filter">✕ Bỏ lọc</button>' : ''}
      <button class="btn btn-ghost btn-xs pc-arc-btn" data-act="archive">📁 Lưu trữ (${arc.length})</button>
    </div>
    ${inherited ? `<div class="pc-inherit">↪ Đang hiển thị các ca chuyển tiếp từ báo cáo ngày <b>${formatDateVN(from)}</b> – chỉ cần cập nhật nội dung mới phát sinh trong ngày.</div>` : ''}
    ${archiveOpen ? renderArchive(arcShown, arc.length) : ''}
    ${!all.length ? `<div class="empty-box"><b>Chưa có ca bệnh đang theo dõi</b><span>Bấm “+ Thêm người bệnh”.</span></div>`
      : !shown.length ? '<div class="empty-box"><b>Không có ca phù hợp bộ lọc</b></div>'
      : shown.map((c, i) => renderCaseCard(c, i, D)).join('')}`;
  if (archiveOpen) {
    const s = box.querySelector('#arc-search');
    if (s) s.addEventListener('input', () => { archiveQuery = s.value; const pos = s.selectionStart; renderCasesList(); const n = document.getElementById('arc-search'); n.focus(); n.setSelectionRange(pos, pos); });
  }
  if (typeof applyLockState === 'function') applyLockState();
}

function renderArchive(list, total) {
  const e = escapeHtml;
  return `<div class="pc-archive">
    <div class="pc-arc-head"><b>📁 Lưu trữ ca đã kết thúc</b> <span class="muted small">(${total} ca – trong dữ liệu đã tải)</span>
      <input class="input sm" id="arc-search" placeholder="Tìm mã BN, họ tên, khoa…" value="${e(archiveQuery)}" /></div>
    ${list.length ? `<table class="table table-compact pc-arc-table"><thead><tr><th class="tl">Nhóm</th><th class="tl">Mã BN</th><th class="tl">Họ tên</th><th class="tl">Khoa</th><th>Kết thúc</th><th></th></tr></thead><tbody>
      ${list.map(a => `<tr><td>${e(caseGroupShort(a.c.nhom))}</td><td>${e(a.c.maBN || '—')}</td><td><b>${e(a.c.ten || '—')}</b></td><td>${e(a.c.khoa || '—')}</td><td class="tc">${formatDateVN(a.c.closedOn || a.date)}</td>
        <td class="tc nowrap"><button class="btn btn-ghost btn-xs" data-act="arc-view" data-c="${a.c.id}">Xem</button> <button class="btn btn-primary btn-xs" data-act="reopen-arc" data-c="${a.c.id}" data-lock-dis>↩ Mở lại</button></td></tr>
        ${caseHistOpen.has('arc:' + a.c.id) ? `<tr class="pc-hist"><td colspan="6">${caseHistoryTable(a.c)}</td></tr>` : ''}`).join('')}</tbody></table>`
      : '<p class="muted small">Không có ca phù hợp.</p>'}
  </div>`;
}
/* Toàn bộ lịch sử chỉ định của 1 ca (tra cứu) */
function caseHistoryTable(c) {
  const e = escapeHtml;
  const xs = c.xn.slice().sort((a, b) => xnKey(a).localeCompare(xnKey(b)));
  if (!xs.length) return '<span class="muted small">Chưa có chỉ định.</span>';
  return `<table class="pc-sub"><tr><th>Nhóm XN</th><th>Ngày, giờ CĐ</th><th>Kết quả / Diễn biến</th></tr>${xs.map(x => `<tr><td>${e(x.nhomXN)}</td><td class="nowrap">${fmtCD(x)}${x.ketThuc ? `<br/><small>KT ${fmtDM(x.ketThucNgay)}</small>` : ''}</td>
    <td>${isTrackedXN(x.nhomXN) ? x.log.map(l => `<div><b>${fmtDM(l.ngay)}:</b> ${e(l.text)}</div>`).join('') || '—' : e(x.kq || '—')}</td></tr>`).join('')}</table>`;
}

function renderCaseCard(c, i, D) {
  const e = escapeHtml;
  const rows = caseRows(c, D);
  const closed = c.status === 'closed';
  const id = c.id;
  const inp = (k, ph, cls = '') => `<input class="input ${cls}" value="${e(c[k])}" data-c="${id}" data-k="${k}" placeholder="${ph}" ${closed ? 'disabled' : ''} />`;
  const st = caseStatus(c, D);
  return `<div class="pc-card ${closed ? 'is-closed' : ''} pc-${st}">
    <div class="pc-head">
      <span class="pc-no">${i + 1}</span>
      <select class="select sm pc-nhom" data-c="${id}" data-k="nhom" ${closed ? 'disabled' : ''}>${CASE_GROUPS.map(g => `<option value="${g.id}" ${g.id === c.nhom ? 'selected' : ''}>${g.label}</option>`).join('')}</select>
      ${inp('maBN', 'Mã BN', 'pc-ma strong')}${inp('ten', 'Họ tên người bệnh', 'pc-ten strong')}${inp('khoa', 'Khoa', 'pc-khoa')}
      ${stBadge(st)}
      <span class="pc-acts">${closed
        ? `<button class="btn btn-ghost btn-xs" data-act="reopen-case" data-c="${id}">↩ Mở lại</button>`
        : `<button class="btn btn-ghost btn-xs" data-act="end-case" data-c="${id}" title="Kết thúc theo dõi toàn bộ ca">■ Kết thúc ca</button>`}
        <button class="icon-btn danger" data-act="del-case" data-c="${id}" title="Xóa ca khỏi báo cáo ngày này">✕</button></span>
    </div>
    ${inp('ghiChu', 'Ghi chú: chẩn đoán, diễn biến lâm sàng…', 'pc-note')}
    <div class="table-wrap"><table class="table table-compact pc-table">
      <thead><tr><th class="tl">Nhóm XN</th><th class="tl">Ngày, giờ chỉ định</th><th class="tl">Kết quả / Diễn biến</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
      <tbody>${rows.length ? rows.map(r => renderXNRow(c, r, D, closed)).join('') : `<tr><td colspan="5" class="empty sm">Chưa có chỉ định – chọn nhóm XN bên dưới để thêm.</td></tr>`}</tbody>
    </table></div>
    ${closed ? '' : `<div class="pc-add"><select class="select sm">${XN_GROUPS.map(g => `<option>${g}</option>`).join('')}</select>
      <button class="btn btn-ghost btn-xs" data-act="add-xn" data-c="${id}">+ Thêm XN</button>
      <span class="muted small">Nuôi cấy vi sinh / Kháng sinh đồ: mỗi chỉ định là 1 tiến trình riêng, theo dõi ${CASE_FOLLOW_DAYS} ngày.</span></div>`}
  </div>`;
}

function renderXNRow(c, r, D, closed) {
  const e = escapeHtml;
  const x = r.x, id = c.id, dis = closed ? 'disabled' : '';
  const st = rowStatus(r, D);
  const old = x.ngay && x.ngay < D;
  const dateCell = `<div class="pc-dt">
      <input type="date" class="cell-input ${x.ngay ? '' : 'req'}" value="${e(x.ngay)}" data-c="${id}" data-x="${x.id}" data-k="ngay" ${dis} ${r.tracked && x.ngay && x.ngay < D ? 'title="Giữ ngày chỉ định ban đầu"' : ''} />
      <input type="time" class="cell-input" value="${e(x.gio)}" data-c="${id}" data-x="${x.id}" data-k="gio" ${dis} />
      ${!x.ngay && !closed ? `<button class="btn btn-ghost btn-xs" data-act="today" data-c="${id}" data-x="${x.id}" title="Ngày báo cáo">Hôm nay</button>` : ''}
    </div>`;
  let kqCell;
  if (r.tracked) {
    const prev = x.log.filter(l => l.ngay < D && hasText(l.text)).sort((a, b) => a.ngay.localeCompare(b.ngay));
    const today = x.log.find(l => l.ngay === D);
    kqCell = `${prev.map(l => `<div class="pc-log"><b>${fmtDM(l.ngay)}:</b> ${e(l.text)}</div>`).join('')}
      ${x.ketThuc && x.ketThucNgay < D ? '' : `<textarea class="cell-input" rows="1" data-c="${id}" data-x="${x.id}" data-k="log" placeholder="Diễn biến ngày ${fmtDM(D)}…" ${dis || (x.ketThuc ? 'disabled' : '')}>${e(today?.text || '')}</textarea>`}`;
  } else {
    kqCell = `<textarea class="cell-input" rows="1" data-c="${id}" data-x="${x.id}" data-k="kq" placeholder="Kết quả" ${dis}>${e(x.kq)}</textarea>${old ? `<div class="pc-old">${hasText(x.kq) ? `KQ gần nhất (CĐ ${fmtDM(x.ngay)}), chưa có chỉ định mới` : `CĐ ngày ${fmtDM(x.ngay)} – chưa có KQ`}</div>` : ''}`;
  }
  const histKey = x.id;
  const acts = closed ? '' : r.tracked
    ? (x.ketThuc ? `<button class="btn btn-ghost btn-xs" data-act="reopen-xn" data-c="${id}" data-x="${x.id}">↩ Mở lại</button>`
      : `<button class="btn btn-ghost btn-xs" data-act="end-xn" data-c="${id}" data-x="${x.id}" title="Kết thúc tiến trình">■ Kết thúc</button>`)
    : `<button class="btn btn-ghost btn-xs" data-act="new-cd" data-c="${id}" data-x="${x.id}" title="Chỉ định mới (giữ lịch sử)">+ CĐ mới</button>
       ${x.ketThuc ? `<button class="btn btn-ghost btn-xs" data-act="reopen-xn" data-c="${id}" data-x="${x.id}">↩</button>` : `<button class="btn btn-ghost btn-xs" data-act="end-xn" data-c="${id}" data-x="${x.id}" title="Dừng theo dõi nhóm XN này">■</button>`}`;
  const histBtn = r.hist.length ? `<button class="btn btn-ghost btn-xs" data-act="hist" data-x="${histKey}" title="Lịch sử chỉ định">🕘 ${r.hist.length}</button>` : '';
  return `<tr class="pc-row ${CASE_ST[st].cls}-row">
    <td class="pc-g"><b>${e(x.nhomXN)}</b></td>
    <td>${dateCell}</td>
    <td class="pc-kq">${kqCell}</td>
    <td class="tc" data-st="${x.id}">${stBadge(st, r.tracked ? ` · ${trackDay(x, D)}` : '')}</td>
    <td class="tc nowrap">${acts}${histBtn}${closed ? '' : `<button class="icon-btn danger" data-act="del-xn" data-c="${id}" data-x="${x.id}" title="Xóa chỉ định">✕</button>`}</td>
  </tr>${caseHistOpen.has(histKey) && r.hist.length ? `<tr class="pc-hist"><td colspan="5"><table class="pc-sub"><tr><th>Lần trước</th><th>Kết quả</th></tr>${r.hist.map(h => `<tr><td class="nowrap">${fmtCD(h)}</td><td>${e(h.kq || '—')}</td></tr>`).join('')}</table></td></tr>` : ''}`;
}

/* =========================================================================
   BẢN IN & TRÌNH CHIẾU
   ========================================================================= */
/* Bảng in IV.3 (Times New Roman theo khung in) */
function casesPrintHtml(D) {
  const e = escapeHtml;
  const cs = casesForDisplay(D);
  if (!cs.length) return `<table class="iso-table sm"><tbody><tr><td class="c i">Không có ca bệnh đặc biệt đang theo dõi.</td></tr></tbody></table>`;
  return `<table class="iso-table sm cases-print">
    <thead><tr><th style="width:5%">STT</th><th style="width:20%">Người bệnh</th><th style="width:15%">Nhóm XN</th><th style="width:13%">Ngày, giờ CĐ</th><th>Kết quả / Diễn biến</th><th style="width:12%">Trạng thái</th></tr></thead>
    <tbody>${cs.map((c, i) => {
      const rows = caseRows(c, D);
      const n = Math.max(1, rows.length);
      const who = `<b>${e(c.ten || '—')}</b><br/>Mã BN: ${e(c.maBN || '—')}<br/>${e(c.khoa || '')}<br/><i>${e(caseGroupShort(c.nhom))}${c.status === 'closed' ? ' – kết thúc ca' : ''}</i>${hasText(c.ghiChu) ? `<br/>${e(c.ghiChu)}` : ''}`;
      const cells = r => {
        const x = r.x, st = rowStatus(r, D);
        const kq = r.tracked ? (x.log.filter(l => l.ngay <= D && hasText(l.text)).sort((a, b) => a.ngay.localeCompare(b.ngay)).map(l => `${fmtDM(l.ngay)}: ${e(l.text)}`).join('<br/>') || '—')
          : `${e(x.kq || '—')}${x.ngay && x.ngay < D ? ' <i>(chưa làm lại)</i>' : ''}`;
        return `<td>${e(x.nhomXN)}</td><td class="c">${fmtCD(x)}${r.tracked ? `<br/>${trackDay(x, D)}` : ''}</td><td>${kq}</td><td class="c">${CASE_ST[st].label}</td>`;
      };
      if (!rows.length) return `<tr><td class="c">${i + 1}</td><td>${who}</td><td colspan="4" class="i">Chưa có chỉ định</td></tr>`;
      return rows.map((r, k) => `<tr>${k === 0 ? `<td class="c" rowspan="${n}">${i + 1}</td><td rowspan="${n}">${who}</td>` : ''}${cells(r)}</tr>`).join('');
    }).join('')}</tbody></table>`;
}
/* Nội dung 1 slide ca bệnh (chia trang tự động bởi paginateSlide) */
function caseSlideHtml(c, n, total, D, filterHtml) {
  const e = escapeHtml;
  const rows = caseRows(c, D);
  const st = caseStatus(c, D);
  return `<div class="hn-title cs-title"><h2><small>08 · IV.3 CA BỆNH ĐẶC BIỆT · ${e(caseGroupShort(c.nhom).toUpperCase())} · CA ${n}/${total}</small>${e(c.ten || 'Chưa ghi tên')}<span class="cs-sid"> · ${e(c.maBN || '—')}</span></h2><div class="hn-right">${filterHtml}</div></div>
    <div class="hn-body">
      <div class="cs-info">Khoa: <b>${e(c.khoa || '—')}</b>${hasText(c.ghiChu) ? ` &nbsp;·&nbsp; ${e(c.ghiChu)}` : ''} <span class="st ${CASE_ST[st].cls}">${CASE_ST[st].label}</span></div>
      <div class="hn-card flush"><table class="hn-table compact cs-table">
        <thead><tr><th style="width:19%">Nhóm XN</th><th style="width:15%">Ngày, giờ CĐ</th><th>Kết quả / Diễn biến</th><th class="c" style="width:15%">Trạng thái</th></tr></thead>
        <tbody>${rows.length ? rows.map(r => {
          const x = r.x, s = rowStatus(r, D);
          const kq = r.tracked
            ? (x.log.filter(l => l.ngay <= D && hasText(l.text)).sort((a, b) => a.ngay.localeCompare(b.ngay)).map(l => `<div><b>${fmtDM(l.ngay)}:</b> ${e(l.text)}</div>`).join('') || '<span class="cs-muted">Chờ kết quả</span>')
            : (hasText(x.kq) ? e(x.kq) : '<span class="cs-muted">Chờ kết quả</span>') + (x.ngay && x.ngay < D ? ' <span class="cs-muted">(chưa làm lại)</span>' : '');
          return `<tr><td class="b">${e(x.nhomXN)}</td><td class="c">${fmtCD(x)}${r.tracked ? `<div class="sm">${trackDay(x, D)}</div>` : ''}</td><td>${kq}</td><td class="c"><span class="st ${CASE_ST[s].cls}">${CASE_ST[s].label}</span></td></tr>`;
        }).join('') : '<tr><td colspan="4" class="c">Chưa có chỉ định</td></tr>'}</tbody>
      </table></div>
    </div>`;
}
