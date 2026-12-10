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

const DICH_COLORS = ['#e11d48', '#0B78B8', '#21B4C0', '#7c3aed', '#d97706', '#be185d', '#15803d', '#64748b', '#0891b2'];

function renderDashboard() {
  const rep = getCurrentReport();
  const has = reportHasData(rep);
  const m = computeMetrics(rep);
  const prevRep = reportsDB[shiftDate(currentDate, -1)];
  const pm = has && reportHasData(prevRep) ? computeMetrics(prevRep) : null;
  const e = escapeHtml;

  /* ---- Alerts ---- */
  const alerts = [];
  if (!has) {
    const latest = Object.keys(reportsDB).filter(k => reportHasData(reportsDB[k])).sort().pop();
    alerts.push(`<div class="alert info"><div><b>Chưa có báo cáo ngày ${formatDateVN(currentDate)}.</b>
      Bắt đầu nhập để xem chỉ số trong ngày.${latest && latest !== currentDate ? ` Báo cáo gần nhất: <a href="#" data-goto="dashboard" data-date="${latest}">${formatDateVN(latest)}</a>.` : ''}</div>
      <button class="btn btn-primary btn-sm" data-goto="entry" data-tab="1">Nhập báo cáo →</button></div>`);
  } else {
    if (m.errRate !== null && m.errRate > appConfig.targetErr) alerts.push(`<div class="alert warn">⚠️ Tỉ lệ mẫu lỗi <b>${fmtPct(m.errRate, 2)}</b> vượt ngưỡng ${fmtPct(appConfig.targetErr, 2)}.</div>`);
    if (m.errMismatch) alerts.push(`<div class="alert warn">⚠️ Tổng mẫu lỗi theo lý do (<b>${m.reasonSum}</b>) chưa bằng lượng mẫu trả/lỗi (<b>${m.errTotal}</b>).</div>`);
    if (m.devIssues.length) alerts.push(`<div class="alert warn">🛠 ${m.devIssues.length} thiết bị cần lưu ý: ${m.devIssues.map(d => `<b>${e(d.name)}</b> (${e(d.ttb)}, QC ${e(d.qc)})`).join('; ')}.</div>`);
    if (m.lowBlood.length) alerts.push(`<div class="alert danger">🩸 Khối hồng cầu tồn thấp: ${m.lowBlood.map(g => `<b>${g}</b> (${bloodRow(rep, 'KHC', g).tui} túi)`).join(', ')}.</div>`);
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
      `${m.full ? 'Trực 24h' : `HC ${fmtNum(m.sumHC)} · TT ${fmtNum(m.sumTT)}`} · ${deltaHtml(m.grandTotal, pm?.grandTotal)}`),
    kpi(m.errRate !== null && m.errRate > appConfig.targetErr ? 'rose' : 'slate', 'Mẫu lỗi tiền phân tích',
      `${m.errTotal} <small>(${fmtPct(m.errRate, 2)})</small>`, `Trên ${fmtNum(m.tongNhan)} mẫu nhận · ${deltaHtml(m.errTotal, pm?.errTotal, { betterHigh: false })}`),
    kpi(m.extPending.length ? 'amber' : 'sky', 'Mẫu ngoại viện', `${m.extIn} <small>nhận</small> / ${m.extOut} <small>gửi</small>`,
      `Chưa trả KQ: <b class="${m.extPending.length ? 'text-amber' : ''}">${m.extPending.length}</b>`),
    kpi(m.lowBlood.length ? 'rose' : 'violet', 'Tổng kho máu', `${m.totalTui} <small>túi</small>`,
      `${fmtNum(m.totalMl)} ml · Ca dương tính mùa dịch: <b>${m.dichPos}</b>`),
    kpi('progress', 'Tiến độ nhập báo cáo', `${filled}<small>/${TAB_COUNT} mục</small>`,
      `<div class="progress"><i style="width:${(filled / TAB_COUNT) * 100}%"></i></div>`,
      `<button class="kpi-link" data-goto="entry" data-tab="${(flags.findIndex(f => !f) + 1) || 1}">${filled === TAB_COUNT ? 'Xem lại' : 'Nhập tiếp'} →</button>`)
  ].join('');

  /* ---- Trend data (14 days) ---- */
  const dates = lastNDates(14, currentDate);
  const reps = dates.map(d => (reportHasData(reportsDB[d]) ? reportsDB[d] : null));
  const metrics = reps.map(r => (r ? computeMetrics(r) : null));
  const labels = dates.map(d => d.slice(8, 10) + '/' + d.slice(5, 7));
  const tipTitle = i => `${weekdayVN(dates[i])}, ${formatDateVN(dates[i])}`;
  const hi = dates.length - 1;

  document.getElementById('trend-legend').innerHTML = LAB_TEAMS.map(t => `<span><i style="background:${t.color}"></i>${t.short}</span>`).join('');
  Charts.bars(document.getElementById('chart-volume'), {
    labels, highlightIndex: hi, height: 270, tipTitle,
    series: LAB_TEAMS.map(t => ({ name: t.name, color: t.color, values: metrics.map(mm => mm ? mm.teamTotals[t.id].total : 0) })),
    valueFmt: v => Math.round(v).toLocaleString('vi-VN'),
    onClick: i => setDate(dates[i])
  });

  /* Ca dương tính mùa dịch – xếp chồng theo tác nhân */
  const names = [];
  reps.forEach(r => r && r.tab4.dich.forEach(d => { if (hasText(d.name) && !names.includes(d.name)) names.push(d.name); }));
  Charts.bars(document.getElementById('chart-dich'), {
    labels, highlightIndex: hi, height: 210, tipTitle,
    series: names.map((n, i) => ({ name: n, color: DICH_COLORS[i % DICH_COLORS.length], values: reps.map(r => r ? num(r.tab4.dich.find(d => d.name === n)?.duong) : 0) })),
    valueFmt: v => Math.round(v).toLocaleString('vi-VN'),
    onClick: i => setDate(dates[i])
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
    LAB_TEAMS.map(t => ({ name: t.short, color: t.color, value: m.teamTotals[t.id].total })),
    fmtNum(m.grandTotal), 'xét nghiệm');

  /* ---- HC / TT ---- */
  const shifts = m.full ? [[XN_24_LABEL, '', m.grandTotal]] : [['Hành chính', '06h – 16h30', m.sumHC], ['Tua trực', '16h30 – 06h', m.sumTT]];
  const maxShift = Math.max(...shifts.map(s => s[2]), 1);
  document.getElementById('dash-shifts').innerHTML = shifts.map(([n, t, val]) => `
    <div class="hbar">
      <div class="hbar-top"><span><b>${e(n)}</b> <em>${e(t)}</em></span><b>${fmtNum(val)}</b></div>
      <div class="hbar-track"><i style="width:${(val / maxShift) * 100}%"></i></div>
      <div class="hbar-foot">${m.grandTotal ? fmtPct((val / m.grandTotal) * 100) : '0%'} tổng ngày</div>
    </div>`).join('') +
    `<div class="mini-stats"><div><span>Mẫu ngoại viện nhận / gửi</span><b>${m.extIn} / ${m.extOut}</b></div><div><span>Ca bệnh đặc biệt</span><b>${m.cases.length}</b></div></div>`;

  /* ---- Blood ---- */
  const bmax = Math.max(1, ...BLOOD_PRODUCTS.flatMap(p => BLOOD_ABO.map(g => bloodRow(rep, p.id, g).tui)));
  document.getElementById('dash-blood').innerHTML = BLOOD_PRODUCTS.map(p => `
    <div class="blood-prod"><b>${p.short}</b><span>${m.byProduct[p.id].tui} túi · ${fmtNum(m.byProduct[p.id].ml)} ml</span></div>
    <div class="blood-list">${BLOOD_ABO.map(g => {
      const b = bloodRow(rep, p.id, g);
      const low = p.id === 'KHC' && m.lowBlood.includes(g);
      return `<div class="blood-row ${low ? 'low' : ''}"><span class="blood-name">${g}</span>
        <div class="hbar-track"><i style="width:${(b.tui / bmax) * 100}%"></i></div><b>${b.tui}</b><em>${fmtNum(b.ml)} ml</em></div>`;
    }).join('')}</div>`).join('');

  /* ---- Todo ---- */
  const todo = [];
  m.devIssues.forEach(d => {
    todo.push(`<li><span class="tag tag-kt on">TTB</span><div><b>${e(d.name)}</b><small>${e(d.ttb)} · QC ${e(d.qc)}${hasText(d.loi) ? ' – ' + e(d.loi) : ''}</small></div></li>`);
  });
  m.extPending.forEach(r => {
    todo.push(`<li><span class="tag tag-bg on">${r.dir}</span><div><b>${e(r.donVi || 'Ngoại viện')} – ${e(r.chiDinh || '')}</b><small>${e(r.sid)} · chưa trả KQ</small></div></li>`);
  });
  if (hasText(rep.tab3.duTruMau) && !isNone(rep.tab3.duTruMau)) todo.push(`<li><span class="tag tag-bd on">Máu</span><div><b>Dự trù lĩnh bổ sung</b><small>${e(rep.tab3.duTruMau)}</small></div></li>`);
  [['Chuyên môn', rep.tab6.knChuyenMon], ['Vật tư', rep.tab6.knVatTu], ['Thiết bị', rep.tab6.knThietBi], ['CNTT', rep.tab6.knCNTT]]
    .filter(([, val]) => !isNone(val))
    .forEach(([k, val]) => todo.push(`<li><span class="tag tag-tdm on">KN</span><div><b>Kiến nghị ${k}</b><small>${e(val)}</small></div></li>`));
  document.getElementById('dash-todo').innerHTML = todo.length
    ? `<ul class="todo">${todo.join('')}</ul>`
    : `<div class="empty-box"><b>Không có việc tồn đọng</b><span>Không có sự cố thiết bị, mẫu chưa trả hay kiến nghị.</span></div>`;
}

window.addEventListener('resize', () => {
  clearTimeout(window._dashResize);
  window._dashResize = setTimeout(() => { if (currentView === 'dashboard') renderDashboard(); }, 200);
});
