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
  const issue = appConfig.formIssueDate ? formatDateVN(appConfig.formIssueDate) : '...../...../20.....';
  const errOk = m.errRate === null || m.errRate <= appConfig.targetErr;
  const devOk = m.devIssues.length === 0;
  const bloodOk = m.lowBlood.length === 0;

  /* I */
  const staffRows = rep.tab1.staff.map((s, i) => ({ s, i })).filter(x => hasText(x.s) || x.i === rep.tab1.leader);
  const staffHtml = (staffRows.length ? staffRows : [{ s: '', i: 0 }]).map((x, k) =>
    `<tr><td class="c">${k + 1}</td><td>${v(x.s, dots)}</td><td class="c">${x.i === rep.tab1.leader ? '<b>Trưởng tua / Trưởng kíp</b>' : 'Thành viên'}</td></tr>`).join('');

  /* II.2 */
  const extTable = (rows, emptyText) => `
    <table class="iso-table sm">
      <thead><tr><th style="width:6%">STT</th><th style="width:17%">Đơn vị</th><th style="width:7%">Số mẫu</th><th style="width:18%">SID / Bệnh nhân</th><th style="width:12%">Khoa</th><th>Chỉ định</th><th style="width:20%">Trả KQ – Người trả – Qua</th></tr></thead>
      <tbody>${rows.length ? rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${v(r.donVi)}</td><td class="c">${num(r.soMau)}</td><td>${v(r.sid)}</td><td>${v(r.khoa)}</td><td>${v(r.chiDinh)}</td>
        <td>${e(r.traKQ)}${hasText(r.nguoiTra) ? ' – ' + e(r.nguoiTra) : ''}${hasText(r.kenh) ? ' – ' + e(r.kenh) : ''}</td></tr>`).join('')
        : `<tr><td colspan="7" class="c i">${emptyText}</td></tr>`}</tbody>
    </table>`;

  /* III thiết bị gộp theo tổ */
  const devHtml = LAB_TEAMS.map(t => {
    const list = rep.tab3.devices.filter(d => d.team === t.id);
    return list.map((d, k) => `<tr>${k === 0 ? `<td rowspan="${list.length}" class="b">${t.name}</td>` : ''}<td>${v(d.name)}</td><td class="c">${e(d.ttb)}</td><td class="c">${e(d.qc)}</td><td>${v(d.loi, 'Không')}</td></tr>`).join('');
  }).join('');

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
        <td>${e(x.label)}${hasText(x.note) ? ` <i>(${e(x.note)})</i>` : ''}${x.count ? '' : ' <i>– không cộng tổng</i>'}</td>
        ${full ? `<td class="c">${fmtNum(x.full)}</td>` : `<td class="c">${fmtNum(x.hc)}</td><td class="c">${fmtNum(x.tt)}</td><td class="c">${fmtNum(xnRowTotal(rep, x))}</td>`}
        ${ri === 0 ? `<td rowspan="${rows.length}" class="c b">${fmtNum(m.teamTotals[t.id].total)}</td>` : ''}</tr>`;
    }).join('');
  }).join('');

  /* IV.3 ca bệnh */
  const casesHtml = !rep.tab5.length
    ? `<tr><td colspan="5" class="c i">Không có ca bệnh đặc biệt trong ngày.</td></tr>`
    : rep.tab5.map((c, i) => {
        const info = LAB_TEAMS.filter(t => hasText(c[t.id])).map(t => `<b>${t.short}:</b> ${e(c[t.id])}`);
        if (c.truyenMau) info.push(`<b>Truyền máu:</b> Dự trù ${v(fmtDateTime(c.tm.duTru), '—')}; Phát ${v(fmtDateTime(c.tm.phat), '—')}; Chế phẩm: ${v(c.tm.chePham, '—')}; XN trước truyền: ${v(c.tm.truoc, '—')}; XN sau truyền: ${v(c.tm.sau, '—')}`);
        return `<tr><td class="c">${i + 1}</td><td>${v(c.sid, '—')}<br/>${v(c.ten)}</td><td>${v(c.khoa)}</td><td>${v(c.chanDoan, '—')}</td><td>${info.join('<br/>') || '—'}</td></tr>`;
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
      <div class="iso-h">I. Ca trực</div>
      <table class="iso-table">
        <thead><tr><th style="width:7%">STT</th><th>Họ tên nhân sự trực</th><th style="width:30%">Vai trò</th></tr></thead>
        <tbody>${staffHtml}</tbody>
      </table>
      <p>Ghi chú điều phối tua trực: ${v(rep.tab1.ghiChu, 'Không')}</p>
      <p>Văn bản đến / đi – Thông báo, lưu ý: ${v(rep.tab1.vanBan, 'Không')}</p>
    </div>

    <div class="iso-section">
      <div class="iso-h">II. Mẫu lỗi – Mẫu ngoại viện</div>
      <p class="iso-sub">1. Mẫu lỗi tiền phân tích</p>
      <p>Tổng mẫu nhận: <b>${fmtNum(m.tongNhan)}</b> &nbsp;·&nbsp; Lượng mẫu trả / lỗi: <b>${fmtNum(m.errTotal)}</b> (tỉ lệ ${fmtPct(m.errRate, 2)})</p>
      <ul class="iso-check">
        <li class="${errOk ? 'on' : ''}">Tỉ lệ mẫu lỗi tiền phân tích trong ngưỡng cho phép (≤ ${fmtPct(appConfig.targetErr, 2)}).</li>
        <li class="${!m.errMismatch ? 'on' : ''}">Tổng số theo lý do khớp với lượng mẫu trả / lỗi${m.errMismatch ? ` (theo lý do: ${m.reasonSum})` : ''}.</li>
      </ul>
      <table class="iso-table">
        <thead><tr><th style="width:7%">STT</th><th>Lý do mẫu lỗi</th><th style="width:15%">Số lượng</th><th style="width:18%">Tỉ lệ (%)</th></tr></thead>
        <tbody>
          ${rep.tab2.reasons.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${v(r.name, '—')}</td><td class="c">${num(r.n)}</td><td class="c">${m.tongNhan ? fmtPct((num(r.n) / m.tongNhan) * 100, 2) : '—'}</td></tr>`).join('')}
          <tr class="shade"><td></td><td>Tổng</td><td class="c">${m.reasonSum}</td><td class="c">${m.tongNhan ? fmtPct((m.reasonSum / m.tongNhan) * 100, 2) : '—'}</td></tr>
        </tbody>
      </table>
      <p>Khoa có mẫu lỗi &amp; hướng xử lý: ${v(rep.tab2.loiGhiChu, 'Không')}</p>
      <p class="iso-sub">2. Mẫu ngoại viện</p>
      <div class="iso-keep"><p><b>a) Nhận mẫu ngoài</b> (${m.extIn} mẫu)</p>
      ${extTable(rep.tab2.nhanNgoai, 'Không nhận mẫu ngoại viện.')}</div>
      <div class="iso-keep"><p><b>b) Gửi mẫu ra ngoài</b> (${m.extOut} mẫu)</p>
      ${extTable(rep.tab2.guiNgoai, 'Không gửi mẫu ra ngoài.')}</div>
    </div>

    <div class="iso-section">
      <div class="iso-h">III. Quản lý kỹ thuật – Hạ tầng – Kho</div>
      <p class="iso-sub">1. Thiết bị / Hệ thống phân tích</p>
      <ul class="iso-check"><li class="${devOk ? 'on' : ''}">Toàn bộ thiết bị hoạt động tốt, QC đạt, không có lỗi.</li></ul>
      <table class="iso-table">
        <thead><tr><th style="width:20%">Tổ</th><th style="width:28%">Thiết bị / Hệ thống</th><th style="width:15%">Tình trạng TTB</th><th style="width:10%">QC</th><th>Lỗi / Xử lý</th></tr></thead>
        <tbody>${devHtml || '<tr><td colspan="5" class="c i">Không có dữ liệu thiết bị.</td></tr>'}</tbody>
      </table>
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
        <thead><tr><th style="width:21%">Tổ chuyên môn</th><th>Phân nhóm chi tiết &amp; Nơi thực hiện</th>
          ${full ? `<th style="width:14%">${XN_24_LABEL}</th>` : `<th style="width:12%">${XN_HC_LABEL}</th><th style="width:12%">${XN_TT_LABEL}</th><th style="width:9%">Cộng nhóm</th>`}<th style="width:9%">Cộng tổ</th></tr></thead>
        <tbody>${xnHtml}
          <tr class="shade"><td colspan="2">TỔNG SẢN LƯỢNG XÉT NGHIỆM TOÀN KHOA</td>${full ? `<td class="c">${fmtNum(m.grandTotal)}</td>` : `<td class="c">${fmtNum(m.sumHC)}</td><td class="c">${fmtNum(m.sumTT)}</td><td class="c">${fmtNum(m.grandTotal)}</td>`}<td class="c">${fmtNum(m.grandTotal)}</td></tr>
        </tbody>
      </table>
      <p class="iso-sub">3. Ca bệnh đặc biệt</p>
      <table class="iso-table">
        <thead><tr><th style="width:6%">STT</th><th style="width:17%">SID – Tên BN</th><th style="width:12%">Khoa / phòng</th><th style="width:17%">Chẩn đoán</th><th>Thông tin chuyên môn các tổ</th></tr></thead>
        <tbody>${casesHtml}</tbody>
      </table>
    </div>

    <div class="iso-section">
      <div class="iso-h">V. Kiến nghị &amp; đề xuất</div>
      <table class="iso-table">
        <thead><tr><th style="width:7%">STT</th><th style="width:33%">Lĩnh vực</th><th>Nội dung kiến nghị</th></tr></thead>
        <tbody>
          <tr><td class="c">1</td><td>Chuyên môn &amp; Phối hợp lâm sàng</td><td>${v(rep.tab6.knChuyenMon, 'Không')}</td></tr>
          <tr><td class="c">2</td><td>Hóa chất – Vật tư – Kho máu</td><td>${v(rep.tab6.knVatTu, 'Không')}</td></tr>
          <tr><td class="c">3</td><td>Trang thiết bị – Bảo trì</td><td>${v(rep.tab6.knThietBi, 'Không')}</td></tr>
          <tr><td class="c">4</td><td>CNTT / HIS – LIS</td><td>${v(rep.tab6.knCNTT, 'Không')}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="iso-sign-wrap">
      <div class="iso-sign-date">Ngày ${dd} tháng ${mm} năm ${yyyy}</div>
      <div class="iso-sign-row single">
        <div class="iso-sign-col"><div class="role">Trưởng khoa</div><div class="sign-space"></div><div>........................................</div></div>
      </div>
    </div>

    <div class="iso-footer">Ghi chú: Tài liệu được kiểm soát, lưu hành nội bộ.</div>`;
}
