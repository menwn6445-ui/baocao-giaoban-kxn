/* =========================================================================
   VIEW: TỔNG QUAN (DASHBOARD)
   ========================================================================= */
function lastNDates(n, end) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(shiftDate(end, -i));
  return out;
}

function deltaHtml(cur, prev, { betterHigh = true, unit = '', digits = 0 } = {}) {
  if (prev === null || prev === undefined || cur === null || cur === undefined) return '<span class="delta flat">—</span>';
  const d = cur - prev;
  if (Math.abs(d) < Math.pow(10, -digits) / 2) return '<span class="delta flat">= hôm trước</span>';
  const good = betterHigh ? d > 0 : d < 0;
  const sign = d > 0 ? '▲' : '▼';
  return `<span class="delta ${good ? 'up' : 'down'}">${sign} ${Math.abs(d).toFixed(digits).replace('.', ',')}${unit} so với hôm trước</span>`;
}

function renderDashboard() {
  const rep = getCurrentReport();
  const has = reportHasData(rep);
  const m = computeMetrics(rep);
  const prevISO = shiftDate(currentDate, -1);
  const prevRep = reportsDB[prevISO];
  const pm = has && reportHasData(prevRep) ? computeMetrics(prevRep) : null;

  /* ---- Alerts ---- */
  const alerts = [];
  if (!has) {
    const latest = Object.keys(reportsDB).filter(k => reportHasData(reportsDB[k])).sort().pop();
    alerts.push(`<div class="alert info"><div><b>Chưa có báo cáo ngày ${formatDateVN(currentDate)}.</b>
      Bắt đầu nhập để xem chỉ số trong ngày.${latest && latest !== currentDate ? ` Báo cáo gần nhất: <a href="#" data-goto="dashboard" data-date="${latest}">${formatDateVN(latest)}</a>.` : ''}</div>
      <button class="btn btn-primary btn-sm" data-goto="entry" data-tab="1">Nhập báo cáo →</button></div>`);
  } else {
    if (m.tatRate !== null && m.tatRate < appConfig.targetTat) alerts.push(`<div class="alert warn">⚠️ Tỉ lệ đạt TAT <b>${fmtPct(m.tatRate)}</b> thấp hơn mục tiêu ${fmtPct(appConfig.targetTat)}.</div>`);
    if (m.errRate > appConfig.targetErr) alerts.push(`<div class="alert warn">⚠️ Tỉ lệ mẫu lỗi <b>${fmtPct(m.errRate, 2)}</b> vượt ngưỡng ${fmtPct(appConfig.targetErr, 2)}.</div>`);
    if (m.devIssues.length) alerts.push(`<div class="alert warn">🛠 ${m.devIssues.length} thiết bị cần lưu ý: ${m.devIssues.map(d => `<b>${escapeHtml(d.name)}</b> (${escapeHtml(d.status)}, IQC ${escapeHtml(d.iqc)})`).join('; ')}.</div>`);
    if (m.lowBlood.length) alerts.push(`<div class="alert danger">🩸 Tồn kho thấp: ${m.lowBlood.map(b => `<b>${b.short}</b> (${bloodEnd(rep.tab6.items[b.id])})`).join(', ')}.</div>`);
  }
  document.getElementById('dash-alerts').innerHTML = alerts.join('');

  /* ---- KPI cards ---- */
  const flags = tabFillFlags(rep);
  const filled = flags.filter(Boolean).length;
  const kpi = (tone, label, value, sub, extra = '') => `
    <div class="kpi tone-${tone}">
      <div class="kpi-label">${label}</div>
      <div class="kpi-value">${value}</div>
      <div class="kpi-sub">${sub}</div>${extra}
    </div>`;
  document.getElementById('dash-kpis').innerHTML = [
    kpi('teal', 'Tổng số xét nghiệm', fmtNum(m.grandTotal),
      deltaHtml(m.grandTotal, pm?.grandTotal, { betterHigh: true })),
    kpi(m.tatRate !== null && m.tatRate < appConfig.targetTat ? 'amber' : 'sky', 'Tỉ lệ đạt TAT', fmtPct(m.tatRate),
      `Quá hạn: <b>${fmtNum(m.tatQua)}</b> · ${deltaHtml(m.tatRate, pm?.tatRate, { betterHigh: true, unit: '%', digits: 1 })}`),
    kpi(m.errRate > appConfig.targetErr ? 'rose' : 'slate', 'Mẫu lỗi tiền phân tích', `${m.errTotal} <small>(${fmtPct(m.errRate, 2)})</small>`,
      deltaHtml(m.errTotal, pm?.errTotal, { betterHigh: false })),
    kpi('violet', 'Ca báo động / Truyền máu', `${m.countBD} <small>/</small> ${m.countTM}`,
      `Bàn giao chưa xong: <b class="${m.countBGPending ? 'text-amber' : ''}">${m.countBGPending}</b> · Gửi ngoại viện: <b>${m.extTotal}</b>`),
    kpi('progress', 'Tiến độ nhập báo cáo', `${filled}<small>/7 mục</small>`,
      `<div class="progress"><i style="width:${(filled / 7) * 100}%"></i></div>`,
      `<button class="kpi-link" data-goto="entry" data-tab="${(flags.findIndex(f => !f) + 1) || 1}">${filled === 7 ? 'Xem lại' : 'Nhập tiếp'} →</button>`)
  ].join('');

  /* ---- Trend data (14 days) ---- */
  const dates = lastNDates(14, currentDate);
  const metrics = dates.map(d => (reportHasData(reportsDB[d]) ? computeMetrics(reportsDB[d]) : null));
  const labels = dates.map(d => d.slice(8, 10) + '/' + d.slice(5, 7));
  const tipTitle = i => `${weekdayVN(dates[i])}, ${formatDateVN(dates[i])}`;
  const hi = dates.length - 1;

  document.getElementById('trend-legend').innerHTML = DEPARTMENTS.map(d => `<span><i style="background:${d.color}"></i>${d.short}</span>`).join('');
  Charts.bars(document.getElementById('chart-volume'), {
    labels, highlightIndex: hi, height: 270, tipTitle,
    series: DEPARTMENTS.map(d => ({ name: d.name, color: d.color, values: metrics.map(mm => mm ? mm.deptTotals[d.id].total : 0) })),
    valueFmt: v => Math.round(v).toLocaleString('vi-VN'),
    onClick: i => setDate(dates[i])
  });

  document.getElementById('tat-target-sub').textContent = `Mục tiêu ≥ ${fmtPct(appConfig.targetTat)}`;
  const tatVals = metrics.map(mm => mm ? mm.tatRate : null);
  const tatPresent = tatVals.filter(v => v !== null);
  Charts.line(document.getElementById('chart-tat'), {
    labels, values: tatVals, color: '#0284c7', name: 'Đạt TAT', tipTitle,
    target: appConfig.targetTat, targetLabel: `Mục tiêu ${fmtPct(appConfig.targetTat, 0)}`, betterHigh: true,
    min: Math.floor(Math.min(appConfig.targetTat - 2, ...tatPresent)), max: 100,
    valueFmt: v => fmtPct(v), highlightIndex: hi
  });

  document.getElementById('err-target-sub').textContent = `Ngưỡng ≤ ${fmtPct(appConfig.targetErr, 2)}`;
  Charts.line(document.getElementById('chart-err'), {
    labels, values: metrics.map(mm => mm ? mm.errRate : null), color: '#e11d48', name: 'Mẫu lỗi', tipTitle,
    target: appConfig.targetErr, targetLabel: `Ngưỡng ${fmtPct(appConfig.targetErr, 2)}`, betterHigh: false,
    min: 0, autoMax: true, valueFmt: v => fmtPct(v, 2), highlightIndex: hi
  });

  /* ---- Donut ---- */
  document.getElementById('donut-sub').textContent = `Ngày ${formatDateVN(currentDate)}`;
  Charts.donut(document.getElementById('chart-donut'),
    DEPARTMENTS.map(d => ({ name: d.short, color: d.color, value: m.deptTotals[d.id].total })),
    fmtNum(m.grandTotal), 'xét nghiệm');

  /* ---- Shifts ---- */
  const shifts = [[appConfig.ca1Name, appConfig.ca1Time, m.sumC1], [appConfig.ca2Name, appConfig.ca2Time, m.sumC2], [appConfig.ca3Name, appConfig.ca3Time, m.sumC3]];
  const maxShift = Math.max(...shifts.map(s => s[2]), 1);
  document.getElementById('dash-shifts').innerHTML = shifts.map(([n, t, v]) => `
    <div class="hbar">
      <div class="hbar-top"><span><b>${escapeHtml(n)}</b> <em>${escapeHtml(t)}</em></span><b>${fmtNum(v)}</b></div>
      <div class="hbar-track"><i style="width:${(v / maxShift) * 100}%"></i></div>
      <div class="hbar-foot">${m.grandTotal ? fmtPct((v / m.grandTotal) * 100) : '0%'} tổng ngày</div>
    </div>`).join('') +
    `<div class="mini-stats"><div><span>Mẫu gửi ngoại viện</span><b>${m.extTotal}</b></div><div><span>Ca Cấy+ / TDM</span><b>${m.countCay} / ${m.countTDM}</b></div></div>`;

  /* ---- Blood ---- */
  const bloodMax = Math.max(...BLOOD_GROUPS.map(b => bloodEnd(rep.tab6.items[b.id])), 1);
  document.getElementById('dash-blood').innerHTML = `<div class="blood-list">` + BLOOD_GROUPS.map(b => {
    const it = rep.tab6.items[b.id];
    const end = bloodEnd(it);
    const low = end <= appConfig.lowBlood && (num(it.dau) + num(it.nhap) + num(it.xuat) > 0);
    return `<div class="blood-row ${low ? 'low' : ''}">
      <span class="blood-name">${b.short}</span>
      <div class="hbar-track"><i style="width:${Math.max(0, end / bloodMax) * 100}%"></i></div>
      <b>${end}</b>
      <em>+${num(it.nhap)} / −${num(it.xuat)}</em>
    </div>`;
  }).join('') + `</div>`;

  /* ---- Todo ---- */
  const todo = [];
  m.cases.filter(c => c.tags?.bg && c.bgInfo?.trangThai !== 'Đã xong').forEach(c => {
    todo.push(`<li><span class="tag tag-bg on">[BG]</span><div><b>${escapeHtml(c.sid || 'Chưa ghi mã BN')}</b><small>Hạn: ${escapeHtml(c.bgInfo?.han || '—')} · Nhận: ${escapeHtml(c.bgInfo?.nguoiNhan || '—')}</small></div></li>`);
  });
  m.devIssues.forEach(d => {
    todo.push(`<li><span class="tag tag-kt on">TTB</span><div><b>${escapeHtml(d.name)}</b><small>${escapeHtml(d.status)} · IQC ${escapeHtml(d.iqc)}${d.note ? ' – ' + escapeHtml(d.note) : ''}</small></div></li>`);
  });
  const kn = [['Chuyên môn', rep.tab7.knChuyenMon], ['Vật tư', rep.tab7.knVatTu], ['Thiết bị', rep.tab7.knThietBi], ['CNTT', rep.tab7.knCNTT]]
    .filter(([, v]) => v && !/^\s*không\s*\.?\s*$/i.test(v));
  kn.forEach(([k, v]) => todo.push(`<li><span class="tag tag-tdm on">KN</span><div><b>Kiến nghị ${k}</b><small>${escapeHtml(v)}</small></div></li>`));
  document.getElementById('dash-todo').innerHTML = todo.length
    ? `<ul class="todo">${todo.join('')}</ul>`
    : `<div class="empty-box"><b>Không có việc tồn đọng</b><span>Không có ca bàn giao, sự cố thiết bị hay kiến nghị.</span></div>`;
}

window.addEventListener('resize', () => {
  clearTimeout(window._dashResize);
  window._dashResize = setTimeout(() => { if (currentView === 'dashboard') renderDashboard(); }, 200);
});
