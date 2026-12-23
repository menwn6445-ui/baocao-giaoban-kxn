/* =========================================================================
   VIEW: BIỂU MẪU IN (A4) – bố cục theo mẫu biểu mẫu Word của Khoa
   (khung tên 3 cột: logo | Bệnh viện – Khoa / Tên biểu mẫu | Mã tài liệu)
   ========================================================================= */
function renderISOForm() {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  const [yyyy, mm, dd] = currentDate.split('-');
  const e = escapeHtml;
  const v = (x, fallback = '') => e(hasText(x) ? x : fallback);
  const dots = '..............................';
  const issue = formatDateVN(appConfig.formIssueDate || FORM_ISSUE_DATE);
  const devOk = m.devIssues.length === 0;
  const bloodOk = m.lowBlood.length === 0;

  /* I */
  const staffRows = rep.tab1.staff.map((s, i) => ({ s, i })).filter(x => hasText(x.s) || x.i === rep.tab1.leader);
  const staffHtml = (staffRows.length ? staffRows : [{ s: '', i: 0 }]).map((x, k) =>
    `<tr><td class="c">${k + 1}</td><td>${v(x.s, dots)}</td><td class="c">${x.i === rep.tab1.leader ? '<b>Trưởng tua / Trưởng kíp</b>' : 'Thành viên'}</td></tr>`).join('');

  /* II.2 */
  const extTable = (rows, emptyText) => `
    <table class="iso-table sm">
      <thead><tr><th style="width:6%">STT</th><th style="width:14%">Đơn vị</th><th style="width:7%">Số mẫu</th><th style="width:18%">SID – Họ tên BN</th><th style="width:13%">Chẩn đoán</th><th style="width:11%">Khoa</th><th>Chỉ định</th><th style="width:16%">Trả KQ – Người trả – Qua</th></tr></thead>
      <tbody>${rows.length ? rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${v(r.donVi)}</td><td class="c">${sidKey(r.sid) && rows.slice(0, i).some(x => sidKey(x.sid) === sidKey(r.sid)) ? '〃' : num(r.soMau)}</td><td>${v(r.sid)}${hasText(r.ten) ? ' – ' + e(r.ten) : ''}</td><td>${v(r.chanDoan)}</td><td>${v(r.khoa)}</td><td>${v(r.chiDinh)}</td>
        <td>${e(r.traKQ)}${hasText(r.nguoiTra) ? ' – ' + e(r.nguoiTra) : ''}${hasText(r.kenh) ? ' – ' + e(r.kenh) : ''}</td></tr>`).join('')
        : `<tr><td colspan="8" class="c i">${emptyText}</td></tr>`}</tbody>
    </table>`;

  /* III thiết bị gộp theo tổ */
  /* Bản in chỉ liệt kê máy có vi phạm / lỗi (slide vẫn trình toàn bộ TTB) */
  const devFlag = d => devHasVP(d) || m.devIssues.includes(d);
  const devHtml = LAB_TEAMS.map(t => {
    const list = rep.tab3.devices.filter(d => d.team === t.id && !isBlankDevice(d) && devFlag(d));
    return list.map((d, k) => `<tr>${k === 0 ? `<td rowspan="${list.length}" class="b">${t.name}</td>` : ''}<td>${v(d.name)}</td><td class="c">${e(d.ttb)}</td><td class="${devHasVP(d) ? 'b' : ''}">${isNone(d.moTa) ? 'Không' : e(d.moTa)}</td><td>${v(d.nhanDinh)}</td></tr>`).join('');
  }).join('');

  const devBad = !!devHtml;

  /* III kho máu */
  const bloodHtml = BLOOD_PRODUCTS.map(p => BLOOD_ABO.map((g, gi) => {
    const b = bloodRow(rep, p.id, g);
    return `<tr>${gi === 0 ? `<td rowspan="${BLOOD_ABO.length}" class="c b">${p.short}</td>` : ''}<td class="c">${g}</td>${BLOOD_VOLUMES.map(vv => `<td class="c">${num(b.row[vv]) || ''}</td>`).join('')}<td class="c b">${b.tui}</td><td class="c">${fmtNum(b.ml)}</td></tr>`;
  }).join('')).join('');

  /* IV.2 số lượng XN */
  const full = m.full;
  const xnHtml = LAB_TEAMS.map((t, ti) => {
    const rows = teamRows(rep, t.id);
    if (!rows.length) return `<tr><td class="b">${ti + 1}. ${t.name}</td><td class="i">—</td>${full ? '<td></td>' : '<td></td><td></td><td></td>'}<td class="c b">0</td></tr>`;
    return rows.map((x, ri) => {
      return `<tr>${ri === 0 ? `<td rowspan="${rows.length}" class="b">${ti + 1}. ${t.name}</td>` : ''}
        ${x.count ? `<td>${e(x.label)}</td>` : `<td class="xn-child">+ ${e(x.label)} <i>(chỉ hiển thị)</i></td>`}
        ${full ? `<td class="c">${fmtNum(x.full)}</td>` : `<td class="c">${fmtNum(x.hc)}</td><td class="c">${fmtNum(x.tt)}</td><td class="c">${x.count ? fmtNum(xnRowTotal(rep, x)) : ''}</td>`}
        ${ri === 0 ? `<td rowspan="${rows.length}" class="c b">${fmtNum(m.teamTotals[t.id].total)}</td>` : ''}</tr>`;
    }).join('');
  }).join('');

  /* IV.3 ca bệnh: Tổ | Ca tua trực báo cáo (bản in không in KQ ngày gần nhất) */
  const casesHtml = !rep.tab5.length
    ? `<tr><td colspan="2" class="c i">Không có ca bệnh đặc biệt trong ngày.</td></tr>`
    : sortCasesByKhoa(rep.tab5).map((c, i) => {
        const br = t => e(t).replace(/\n/g, '<br/>');
        const rows = caseTeamRows(c).map(r => {
          if (r.nc) {
            const x = r.nc;
            if (x.daTra && x.traNgay && x.traNgay < currentDate) return '';
            const st = ncStatus(x, currentDate);
            return `<tr><td class="b">${e(r.label)}</td><td>${e(ncTitle(x).replace(NC_TYPES[x.loai], '').trim() || '—')} – <i>${e(st.label)}</i>${ncTodayText(x, currentDate) ? ': ' + br(ncTodayText(x, currentDate)) : ''}</td></tr>`;
          }
          if (r.xnItem) return hasText(r.cur) ? `<tr><td style="padding-left:12pt">${e(r.label)}</td><td>${br(r.cur)}</td></tr>` : '';
          const anyXn = r.id !== 'tm' && caseXn(c, r.id).some(x => hasText(x.kq));
          return hasText(r.cur) || anyXn ? `<tr><td class="b">${e(r.label)}</td><td>${hasText(r.cur) ? br(r.cur) : ''}</td></tr>` : '';
        }).join('');
        return `<tr class="shade"><td colspan="2"><b>${i + 1}. ${c.nguon ? `${e(caseSourceLabel(c.nguon))} ` : ''}Khoa: ${v(c.khoa, '—')} – SID: ${v(c.sid, '—')} – ${v(c.ten, '—')}${c.ngaySinh ? ` (NS: ${formatDateVN(c.ngaySinh)})` : ''}</b> – Chẩn đoán: ${v(c.chanDoan, '—')}${c.ngungTD ? ' – <i>Ngừng theo dõi</i>' : ''}</td></tr>`
          + (rows || '<tr><td colspan="2" class="c i">Chưa có thông tin các tổ</td></tr>');
      }).join('');

  const dichRows = rep.tab4.dich.filter(d => hasText(d.name));

  document.getElementById('iso-print-content').innerHTML = `
    <table class="iso-head">
      <tr>
        <td class="logo-cell" rowspan="2"><img src="assets/img/logo-round.jpg" alt="Logo BV Nhi Hà Nội" /></td>
        <td class="org">BỆNH VIỆN NHI HÀ NỘI<br/>KHOA XÉT NGHIỆM</td>
        <td class="meta" rowspan="2">
          Mã tài liệu:<br/>${FORM_CODE}<br/>
          Phiên bản: ${FORM_VERSION.replace(/^v/, '')}<br/>
          Ngày ban hành: ${issue}
        </td>
      </tr>
      <tr><td class="title">BÁO CÁO GIAO BAN<br/>HÀNG NGÀY</td></tr>
    </table>

    <div class="iso-lines">
      <p>Ngày giao ban: <b>${dd}/${mm}/${yyyy}</b> (${weekdayVN(currentDate)}) &nbsp;–&nbsp; Thời gian thống kê: 06h00 ngày ${formatDateVN(shiftDate(currentDate, -1))} đến 06h00 ngày ${dd}/${mm}/${yyyy}${full ? ' (trực 24h)' : ''}.</p>
    </div>

    <div class="iso-section">
      <div class="iso-h">I. Hành chính</div>
      <p class="iso-sub">1. Tua trực</p>
      <table class="iso-table">
        <thead><tr><th style="width:7%">STT</th><th>Họ tên nhân sự trực</th><th style="width:30%">Vai trò</th></tr></thead>
        <tbody>${staffHtml}</tbody>
      </table>
      <p>Ghi chú điều phối tua trực: ${v(rep.tab1.ghiChu, 'Không')}</p>
      <p class="iso-sub">2. Văn bản đến</p>
      <p>${v(rep.tab1.vanBan, 'Không')}</p>
    </div>

    <div class="iso-section">
      <div class="iso-h">II. Mẫu ngoại viện</div>
      <div class="iso-keep"><p class="iso-sub">1. Nhận mẫu về <span style="font-weight:400"> (${m.extIn} mẫu / ${m.extInBN} bệnh nhân)</span></p>
      ${extTable(rep.tab2.nhanNgoai, 'Không nhận mẫu về.')}</div>
      <div class="iso-keep"><p class="iso-sub">2. Gửi mẫu đi <span style="font-weight:400"> (${m.extOut} mẫu; đã trả ${m.extOut - m.extOutCho}; còn chờ ${m.extOutCho})</span></p>
      ${guiPrintTable(rep, m)}</div>
    </div>

    <div class="iso-section">
      <div class="iso-h">III. Báo cáo nhanh tình hình QLCL</div>
      <div class="iso-keep"><p class="iso-sub">1. Tình hình nội kiểm</p>
      ${devBad ? `<ul class="iso-check"><li>${m.qcViPham} máy có vi phạm nội kiểm; ${m.devIssues.length} thiết bị cần lưu ý.</li></ul>
      <table class="iso-table sm">
        <thead><tr><th style="width:15%">Tổ</th><th style="width:27%">Thiết bị / Hệ thống</th><th style="width:13%">Tình trạng TTB</th><th>Mô tả vi phạm</th><th style="width:18%">Nhận định</th></tr></thead>
        <tbody>${devHtml}</tbody>
      </table>` : '<ul class="iso-check"><li class="on">Toàn bộ thiết bị hoạt động tốt, không có vi phạm nội kiểm.</li></ul>'}</div>
      <p class="iso-sub">2. Hạ tầng / CNTT</p>
      <p>${v(rep.tab3.haTang, 'Không')}</p>
      <p class="iso-sub">3. Kho máu</p>
      <ul class="iso-check"><li class="${bloodOk ? 'on' : ''}">Cơ số khối hồng cầu các nhóm đảm bảo (không nhóm nào ≤ ${appConfig.lowBlood} túi)${bloodOk ? '' : `: thấp ${m.lowBlood.join(', ')}`}.</li></ul>
      <table class="iso-table">
        <thead><tr><th style="width:12%">Chế phẩm</th><th style="width:10%">Nhóm</th>${BLOOD_VOLUMES.map(vv => `<th>${vv} ml</th>`).join('')}<th>Tổng túi</th><th>Tổng ml</th></tr></thead>
        <tbody>${bloodHtml}
          <tr class="shade"><td colspan="2">TỔNG KHO MÁU</td>${BLOOD_VOLUMES.map(vv => `<td class="c">${m.volTotals[vv]}</td>`).join('')}<td class="c">${m.totalTui}</td><td class="c">${fmtNum(m.totalMl)}</td></tr>
        </tbody>
      </table>
      <p><b>Cảnh báo Hóa chất – Sinh phẩm &amp; Dự trù lĩnh bổ sung:</b></p>
      <p>• Dự trù lĩnh bổ sung kho máu: ${v(rep.tab3.duTruMau, 'Không')}</p>
      <p>• Hóa chất / vật tư sắp hết hoặc cận hạn: ${v(rep.tab3.hoaChat, 'Không')}</p>
    </div>

    <div class="iso-section">
      <div class="iso-h">IV. Báo cáo số liệu xét nghiệm</div>
      <p class="iso-sub">1. Mùa dịch</p>
      <table class="iso-table">
        <thead><tr><th style="width:7%">STT</th><th>Tác nhân / Xét nghiệm</th><th style="width:13%">Dương tính</th><th style="width:13%">Âm tính</th><th style="width:11%">Tổng</th><th style="width:13%">Tỉ lệ dương</th></tr></thead>
        <tbody>
          ${dichRows.length ? dichRows.map((d, i) => { const t = num(d.duong) + num(d.am); return `<tr><td class="c">${i + 1}</td><td>${e(d.name)}</td><td class="c b">${num(d.duong)}</td><td class="c">${num(d.am)}</td><td class="c">${t}</td><td class="c">${t ? fmtPct((num(d.duong) / t) * 100) : '—'}</td></tr>`; }).join('')
            : '<tr><td colspan="6" class="c i">Không có số liệu.</td></tr>'}
          <tr class="shade"><td></td><td>Tổng</td><td class="c">${m.dichPos}</td><td class="c">${m.dichTested - m.dichPos}</td><td class="c">${m.dichTested}</td><td class="c">${m.dichTested ? fmtPct((m.dichPos / m.dichTested) * 100) : '—'}</td></tr>
        </tbody>
      </table>
      <p class="iso-sub">2. Số lượng xét nghiệm (06h hôm trước → 06h hôm sau${full ? ' – trực 24h' : ''})</p>
      <table class="iso-table sm">
        <thead><tr><th style="width:21%">Tổ chuyên môn</th><th>Phân nhóm</th>
          ${full ? `<th style="width:14%">${XN_24_LABEL}</th>` : `<th style="width:12%">${XN_HC_LABEL}</th><th style="width:12%">${XN_TT_LABEL}</th><th style="width:9%">Cộng nhóm</th>`}<th style="width:9%">Cộng tổ</th></tr></thead>
        <tbody>${xnHtml}
          <tr class="shade"><td colspan="2">TỔNG SẢN LƯỢNG XÉT NGHIỆM TOÀN KHOA</td>${full ? `<td class="c">${fmtNum(m.grandTotal)}</td>` : `<td class="c">${fmtNum(m.sumHC)}</td><td class="c">${fmtNum(m.sumTT)}</td><td class="c">${fmtNum(m.grandTotal)}</td>`}<td class="c">${fmtNum(m.grandTotal)}</td></tr>
        </tbody>
      </table>
      <p class="iso-sub">3. Ca bệnh đặc biệt</p>
      ${rep.tab5.some(c => c.nguon) ? `<p style="margin:0 0 3pt;font-size:9.5pt;font-style:italic">${CASE_SOURCES.map(x => `<b>${x.label}</b>: ${x.desc}`).join('; ')}.</p>` : ''}
      <table class="iso-table">
        <thead><tr><th style="width:18%">Tổ</th><th>Ca tua trực báo cáo</th></tr></thead>
        <tbody>${casesHtml}</tbody>
      </table>
    </div>

    <div class="iso-sign-wrap">
      <div class="iso-sign-date">Ngày ${dd} tháng ${mm} năm ${yyyy}</div>
      <div class="iso-sign-row single">
        <div class="iso-sign-col"><div class="role">Trưởng khoa</div><div class="sign-space"></div><div class="b">BS. Trịnh Thị Thu Hiền</div></div>
      </div>
    </div>

    <div class="iso-footer">Ghi chú: Tài liệu được kiểm soát, lưu hành nội bộ.</div>`;
}

/* II.2 Gửi mẫu đi – bảng theo 3 nhóm, có cộng nhóm và tổng */
function guiPrintTable(rep, m) {
  const e = escapeHtml;
  const g = rep.tab2.guiNhom || {};
  if (!m.extOut && !GUI_GROUPS.some(G => (g[G.id] || []).length)) return '<p><i>Không gửi mẫu đi.</i></p>';
  const body = GUI_GROUPS.map(G => {
    const rows = g[G.id] || [];
    const t = m.guiTotals[G.id];
    if (!rows.length) return `<tr><td class="b">${e(G.label)}</td><td colspan="5" class="i">Không gửi</td></tr>`;
    return rows.map((r, i) => `<tr>${i === 0 ? `<td rowspan="${rows.length + 1}" class="b">${e(G.label)}</td>` : ''}<td>${e(r.ten || '—')}</td><td class="c">${num(r.sl)}</td><td class="c">${Math.min(num(r.daTra), num(r.sl))}</td><td class="c">${guiCho(r) || ''}</td><td>${e(r.ghiChu || '')}</td></tr>`).join('')
      + `<tr class="shade"><td class="i">Cộng nhóm</td><td class="c">${t.sl}</td><td class="c">${t.tra}</td><td class="c">${t.cho || ''}</td><td></td></tr>`;
  }).join('');
  return `<table class="iso-table sm">
    <thead><tr><th style="width:22%">Nơi gửi</th><th>Tên xét nghiệm</th><th style="width:9%">Số lượng</th><th style="width:9%">Đã trả</th><th style="width:9%">Còn chờ</th><th style="width:22%">Ghi chú</th></tr></thead>
    <tbody>${body}<tr class="shade"><td colspan="2" class="b">TỔNG GỬI MẪU ĐI</td><td class="c b">${m.extOut}</td><td class="c b">${m.extOut - m.extOutCho}</td><td class="c b">${m.extOutCho || ''}</td><td></td></tr></tbody></table>`;
}

/* In: nhắc in hai mặt trước khi mở hộp thoại in */
function printISO() {
  if (!confirm('⚠ NHỚ CHỌN IN HAI MẶT\n\nTrong hộp thoại in: chọn "In hai mặt" (Two-sided / Duplex – lật theo cạnh dài).\n\nBấm OK để mở hộp thoại in.')) return;
  window.print();
}
