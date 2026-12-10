/* =========================================================================
   VIEW: LỊCH SỬ BÁO CÁO (LỊCH THÁNG + TỔNG HỢP)
   ========================================================================= */
let historyMonth = null; // 'YYYY-MM'

function initHistory() {
  document.getElementById('month-prev').addEventListener('click', () => moveMonth(-1));
  document.getElementById('month-next').addEventListener('click', () => moveMonth(1));
  document.getElementById('calendar').addEventListener('click', e => {
    const c = e.target.closest('[data-day]');
    if (!c) return;
    currentDate = c.dataset.day;
    switchView(reportHasData(reportsDB[currentDate]) ? 'dashboard' : 'entry');
  });
}

function moveMonth(delta) {
  const [y, m] = historyMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  historyMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  renderHistory(false);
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
    const flags = has ? tabFillFlags(rep) : Array(TAB_COUNT).fill(false);
    const m = has ? computeMetrics(rep) : null;
    const cls = [iso === currentDate ? 'sel' : '', iso === today ? 'today' : '', has ? 'has' : '', iso > today ? 'future' : ''].join(' ');
    html += `<button class="cal-cell ${cls}" data-day="${iso}">
      <div class="cal-top"><span class="cal-d">${d}</span>${has && flags.every(Boolean) ? '<span class="cal-ok">✓</span>' : ''}</div>
      ${has ? `<div class="cal-num">${fmtNum(m.grandTotal)}<small> XN</small></div>
        <div class="cal-meta">Lỗi ${fmtPct(m.errRate, 2)}</div>` : `<div class="cal-empty">${iso > today ? '' : 'Chưa nhập'}</div>`}
      <div class="cal-dots">${flags.map(f => `<i class="${f ? 'on' : ''}"></i>`).join('')}</div>
    </button>`;
  }
  document.getElementById('calendar').innerHTML = html;

  /* ---- Monthly summary ---- */
  const days = Object.keys(reportsDB).filter(k => k.startsWith(historyMonth) && reportHasData(reportsDB[k])).sort();
  const ms = days.map(k => ({ d: k, m: computeMetrics(reportsDB[k]) }));
  const sum = f => ms.reduce((s, x) => s + f(x.m), 0);
  const total = sum(x => x.grandTotal);
  const err = sum(x => x.errTotal), nhan = sum(x => x.tongNhan);
  document.getElementById('month-summary-sub').textContent = `${days.length} ngày có báo cáo trong tháng ${String(mo).padStart(2, '0')}/${y}`;
  const k = (l, v, s = '') => `<div class="kpi tone-slate"><div class="kpi-label">${l}</div><div class="kpi-value">${v}</div><div class="kpi-sub">${s}</div></div>`;
  document.getElementById('month-summary').innerHTML = [
    k('Tổng xét nghiệm tháng', fmtNum(total), days.length ? `TB ${fmtNum(Math.round(total / days.length))} / ngày` : ''),
    k('Mẫu lỗi tiền phân tích', fmtNum(err), `${fmtPct(nhan ? (err / nhan) * 100 : null, 2)} / ${fmtNum(nhan)} mẫu nhận`),
    k('Mẫu ngoại viện nhận / gửi', `${fmtNum(sum(x => x.extIn))} / ${fmtNum(sum(x => x.extOut))}`, 'mẫu trong tháng'),
    k('Ca bệnh đặc biệt', fmtNum(sum(x => x.cases.length)), `Ca dương tính mùa dịch: ${fmtNum(sum(x => x.dichPos))}`)
  ].join('');

  const table = document.getElementById('month-table');
  if (!ms.length) { table.innerHTML = `<tbody><tr><td class="empty">Chưa có báo cáo trong tháng này.</td></tr></tbody>`; return; }
  table.innerHTML = `
    <thead><tr><th class="tl">Ngày</th><th class="tl">Trưởng tua</th>${LAB_TEAMS.map(t => `<th>${t.short}</th>`).join('')}<th class="hl">Tổng</th><th>Mẫu lỗi</th><th>Ngoại viện</th><th>Dịch (+)</th><th>Hoàn thành</th></tr></thead>
    <tbody>${ms.map(({ d, m }) => {
      const f = tabFillFlags(reportsDB[d]).filter(Boolean).length;
      return `<tr class="click" data-goto="dashboard" data-date="${d}">
        <td><b>${formatDateVN(d)}</b><small class="muted"> ${weekdayVN(d)}</small></td>
        <td>${escapeHtml(leaderName(reportsDB[d]) || '—')}</td>
        ${LAB_TEAMS.map(t => `<td class="tc">${fmtNum(m.teamTotals[t.id].total)}</td>`).join('')}
        <td class="tc hl strong">${fmtNum(m.grandTotal)}</td>
        <td class="tc ${m.errRate !== null && m.errRate > appConfig.targetErr ? 'text-rose' : ''}">${m.errTotal} <small class="muted">(${fmtPct(m.errRate, 2)})</small></td>
        <td class="tc">${m.extIn}/${m.extOut}</td>
        <td class="tc">${m.dichPos}</td>
        <td class="tc"><span class="badge ${f === TAB_COUNT ? 'ok' : ''}">${f}/${TAB_COUNT}</span></td>
      </tr>`;
    }).join('')}</tbody>`;
}
