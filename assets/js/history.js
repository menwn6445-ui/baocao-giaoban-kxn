/* =========================================================================
   VIEW: XEM LẠI DỮ LIỆU CÁC NGÀY (LỊCH THÁNG + DANH SÁCH BÁO CÁO)
   ========================================================================= */
let historyMonth = null; // 'YYYY-MM'
const histSelected = new Set();  // các ngày được tick để xóa

function initHistory() {
  document.getElementById('month-prev').addEventListener('click', () => moveMonth(-1));
  document.getElementById('month-next').addEventListener('click', () => moveMonth(1));
  document.getElementById('calendar').addEventListener('click', e => {
    const c = e.target.closest('[data-day]');
    if (!c) return;
    currentDate = c.dataset.day;
    switchView(reportHasData(reportsDB[currentDate]) ? 'iso' : 'entry');
    syncAround(currentDate);
  });
  document.getElementById('month-table').addEventListener('change', e => {
    const ck = e.target;
    if (ck.matches('[data-sel-all]')) {
      document.querySelectorAll('#month-table [data-sel]:not(:disabled)').forEach(x => { x.checked = ck.checked; ck.checked ? histSelected.add(x.dataset.sel) : histSelected.delete(x.dataset.sel); });
    } else if (ck.dataset.sel) {
      ck.checked ? histSelected.add(ck.dataset.sel) : histSelected.delete(ck.dataset.sel);
    } else return;
    updateHistBulk();
  });
  document.getElementById('btn-del-days').addEventListener('click', deleteSelectedDays);
  document.getElementById('month-table').addEventListener('click', e => {
    if (e.target.closest('input[type="checkbox"], td.ck')) { e.stopPropagation(); return; }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    e.stopPropagation();
    currentDate = b.dataset.date;
    if (b.dataset.act === 'slides') { switchView('entry'); openSlides(); return; }
    if (b.dataset.act === 'save') { saveReport(currentDate).then(() => renderHistory(false)); return; }
    switchView(b.dataset.act);
  });
}

function updateHistBulk() {
  [...histSelected].forEach(d => { if (!d.startsWith(historyMonth) || !reportsDB[d] || isLocked(d)) histSelected.delete(d); });
  const n = histSelected.size;
  document.getElementById('btn-del-days').disabled = !n;
  document.getElementById('hist-sel-info').innerHTML = n
    ? `Đã chọn <b>${n}</b> ngày: ${[...histSelected].sort().map(formatDateVN).join(', ')}`
    : 'Tick ô ☐ đầu dòng để chọn ngày cần xóa (ngày đã khóa 🔒 không xóa được).';
  const all = document.querySelector('#month-table [data-sel-all]');
  if (all) {
    const boxes = [...document.querySelectorAll('#month-table [data-sel]:not(:disabled)')];
    all.checked = boxes.length > 0 && boxes.every(x => x.checked);
  }
}

async function deleteSelectedDays() {
  const dates = [...histSelected].sort();
  if (!dates.length) return;
  const shared = Boolean(dbUrl());
  const ans = await askAdminPass(`Xóa ${dates.length} ngày báo cáo`,
    `Xóa <b>toàn bộ dữ liệu</b> của: <b>${dates.map(formatDateVN).join(', ')}</b>${shared ? ' trên <b>CSDL dùng chung (mọi máy)</b>' : ' trên máy này'}. Không thể hoàn tác.<br/>Nhập người thực hiện và <b>mật khẩu Admin CSDL</b> để xác nhận.`);
  if (!ans) return;
  setSaveStatus('Đang xóa…');
  const r = await deleteDays(dates, ans.pass, ans.nguoi);
  r.ok.forEach(d => histSelected.delete(d));
  renderHistory(false);
  if (r.fail.length) showToast(`⚠ Đã xóa ${r.ok.length} ngày; không xóa được: ${r.fail.map(x => `${formatDateVN(x.d)} (${x.msg})`).join('; ')}`);
  else showToast(`🗑 Đã xóa ${r.ok.length} ngày (người xóa: ${ans.nguoi})`);
}

function moveMonth(delta) {
  const [y, m] = historyMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  historyMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  renderHistory(false);
  fetchMonths([historyMonth]).then(ch => { if (ch && currentView === 'history') renderHistory(false); });
}

function renderHistory(resetMonth = true) {
  if (resetMonth || !historyMonth) historyMonth = currentDate.slice(0, 7);
  const [y, mo] = historyMonth.split('-').map(Number);
  document.getElementById('month-label').textContent = `Tháng ${String(mo).padStart(2, '0')}/${y}`;

  const first = new Date(y, mo - 1, 1);
  const daysInMonth = new Date(y, mo, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday first
  const today = todayISO();

  let html = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => `<div class="cal-dow">${d}</div>`).join('');
  for (let i = 0; i < lead; i++) html += `<div class="cal-cell blank"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${historyMonth}-${String(d).padStart(2, '0')}`;
    const rep = reportsDB[iso];
    const has = reportHasData(rep);
    const flags = has ? stepFillFlags(rep) : Array(STEP_COUNT).fill(false);
    const m = has ? computeMetrics(rep) : null;
    const cls = [iso === currentDate ? 'sel' : '', iso === today ? 'today' : '', has ? 'has' : '', iso > today ? 'future' : ''].join(' ');
    html += `<button class="cal-cell ${cls}" data-day="${iso}">
      <div class="cal-top"><span class="cal-d">${d}${isLocked(iso) ? ' 🔒' : ''}</span>${has && flags.every(Boolean) ? '<span class="cal-ok">✓</span>' : ''}</div>
      ${has ? `<div class="cal-num">${fmtNum(m.grandTotal)}<small> XN</small></div>
        <div class="cal-meta">${isDirty(iso) ? '<span class="text-amber">● chưa lưu</span>' : `${m.cases.length} ca ĐB`}</div>` : `<div class="cal-empty">${iso > today ? '' : 'Chưa nhập'}</div>`}
      <div class="cal-dots">${flags.map(f => `<i class="${f ? 'on' : ''}"></i>`).join('')}</div>
    </button>`;
  }
  document.getElementById('calendar').innerHTML = html;

  /* ---- Monthly summary ---- */
  const days = Object.keys(reportsDB).filter(k => k.startsWith(historyMonth) && reportHasData(reportsDB[k])).sort();
  const ms = days.map(k => ({ d: k, m: computeMetrics(reportsDB[k]) }));
  const sum = f => ms.reduce((s, x) => s + f(x.m), 0);
  const total = sum(x => x.grandTotal);
  document.getElementById('month-summary-sub').textContent = `${days.length} ngày có báo cáo trong tháng ${String(mo).padStart(2, '0')}/${y}`;
  const k = (l, v, s = '') => `<div class="kpi tone-slate"><div class="kpi-label">${l}</div><div class="kpi-value">${v}</div><div class="kpi-sub">${s}</div></div>`;
  document.getElementById('month-summary').innerHTML = [
    k('Tổng xét nghiệm tháng', fmtNum(total), days.length ? `TB ${fmtNum(Math.round(total / days.length))} / ngày` : ''),
    k('Nội kiểm', `${fmtNum(sum(x => x.qcLuot))} lượt QC`, `${fmtNum(sum(x => x.qcViPham))} lượt vi phạm`),
    k('Mẫu ngoại viện nhận / gửi', `${fmtNum(sum(x => x.extIn))} / ${fmtNum(sum(x => x.extOut))}`, 'mẫu trong tháng'),
    k('Ca bệnh đặc biệt', fmtNum(sum(x => x.cases.length)), `Ca dương tính mùa dịch: ${fmtNum(sum(x => x.dichPos))}`)
  ].join('');

  const table = document.getElementById('month-table');
  if (!ms.length) { table.innerHTML = `<tbody><tr><td class="empty">Chưa có báo cáo trong tháng này.</td></tr></tbody>`; updateHistBulk(); return; }
  table.innerHTML = `
    <thead><tr><th class="ck"><input type="checkbox" data-sel-all title="Chọn tất cả" /></th><th class="tl">Ngày</th><th class="tl">Trưởng tua</th>${LAB_TEAMS.map(t => `<th>${t.short}</th>`).join('')}<th class="hl">Tổng XN</th><th>Ngoại viện<br/><small>nhận/gửi</small></th><th>QC<br/><small>lượt/vi phạm</small></th><th>Ca ĐB</th><th>Đã nhập</th><th>Trạng thái</th><th class="tl">Xem lại</th></tr></thead>
    <tbody>${ms.map(({ d, m }) => {
      const f = stepFillFlags(reportsDB[d]).filter(Boolean).length;
      const dirty = isDirty(d);
      return `<tr class="click ${d === currentDate ? 'sel' : ''}" data-goto="iso" data-date="${d}">
        <td class="ck"><input type="checkbox" data-sel="${d}" ${histSelected.has(d) ? 'checked' : ''} ${isLocked(d) ? 'disabled title="Ngày đã khóa"' : ''} /></td>
        <td><b>${formatDateVN(d)}</b><small class="muted"> ${weekdayVN(d)}</small></td>
        <td>${escapeHtml(leaderName(reportsDB[d]) || '—')}</td>
        ${LAB_TEAMS.map(t => `<td class="tc">${fmtNum(m.teamTotals[t.id].total)}</td>`).join('')}
        <td class="tc hl strong">${fmtNum(m.grandTotal)}</td>
        <td class="tc">${m.extIn}/${m.extOut}</td>
        <td class="tc ${m.qcViPham ? 'text-rose' : ''}">${m.qcLuot}/${m.qcViPham}</td>
        <td class="tc">${m.cases.length}</td>
        <td class="tc"><span class="badge ${f === STEP_COUNT ? 'ok' : ''}">${f}/${STEP_COUNT}</span></td>
        <td class="tc">${isLocked(d) ? `<span class="badge bad" title="${escapeHtml(lockText(d))}">🔒 Đã khóa</span>`
          : isSampleReport(reportsDB[d]) && !syncedDates.has(d) ? '<span class="badge">Dữ liệu mẫu</span>'
          : dirty || isLocalOnly(d) ? `<button class="btn btn-xs btn-amber" data-act="save" data-date="${d}" title="Lưu lên CSDL">● ${dirty ? 'Chưa lưu' : 'Chỉ trên máy'} – Lưu</button>`
          : `<span class="badge ok">${dbUrl() ? 'Đã lưu CSDL' : 'Trên máy'}</span>`}</td>
        <td><div class="btn-row nowrap">
          <button class="btn btn-ghost btn-xs" data-act="iso" data-date="${d}" title="Xem bản in">📄 Xem</button>
          <button class="btn btn-ghost btn-xs" data-act="entry" data-date="${d}" title="Sửa số liệu">✏️ Sửa</button>
          <button class="btn btn-ghost btn-xs" data-act="slides" data-date="${d}" title="Trình chiếu">▶</button>
          ${isDbAdmin() ? `<button class="btn btn-ghost btn-xs" data-lock-day="${isLocked(d) ? 0 : 1}" data-date="${d}" title="${isLocked(d) ? 'Mở khóa' : 'Khóa ngày'}">${isLocked(d) ? '🔓' : '🔒'}</button>` : ''}
        </div></td>
      </tr>`;
    }).join('')}</tbody>`;
  updateHistBulk();
}
