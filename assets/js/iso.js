/* =========================================================================
   VIEW: BIỂU MẪU IN (A4) – bố cục theo mẫu biểu mẫu Word của Khoa
   (khung tên 3 cột: logo | Bệnh viện – Khoa / Tên biểu mẫu | Mã tài liệu)
   ========================================================================= */
function renderISOForm() {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  const [yyyy, mm, dd] = currentDate.split('-');
  const e = escapeHtml;
  const v = (x, fallback = '') => e(x || fallback);
  const dots = '..............................';
  const issue = appConfig.formIssueDate ? formatDateVN(appConfig.formIssueDate) : '...../...../20.....';

  const casesRows = !rep.tab5.length
    ? `<tr><td colspan="4" class="c i">Không có ca bệnh đặc biệt / truyền máu / bàn giao trong ngày.</td></tr>`
    : rep.tab5.map((c, i) => {
        const labels = CASE_TAGS.filter(t => c.tags?.[t.key]).map(t => t.short);
        let extra = '';
        if (c.tags?.tm) extra += `<br/><b>• Truyền máu:</b> ${v(c.tmInfo?.chePham)} | Nhóm: ${v(c.tmInfo?.nhomMau)} | V: ${v(c.tmInfo?.theTich)} (${v(c.tmInfo?.soTui)})`;
        if (c.tags?.bg) extra += `<br/><b>• Bàn giao (${v(c.bgInfo?.trangThai, 'Chưa xong')}):</b> Hạn ${v(c.bgInfo?.han)} – Người nhận: ${v(c.bgInfo?.nguoiNhan)}`;
        return `<tr><td class="c">${i + 1}</td><td>${v(c.sid, '—')}</td><td class="c">${labels.join(', ') || '—'}</td><td>${v(c.summary)}${extra}</td></tr>`;
      }).join('');

  const devOk = m.devIssues.length === 0;
  const tatOk = m.tatRate === null || m.tatRate >= appConfig.targetTat;
  const errOk = m.errRate <= appConfig.targetErr;
  const bloodOk = m.lowBlood.length === 0;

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
      <p>Ngày giao ban: <b>${dd}/${mm}/${yyyy}</b> (${weekdayVN(currentDate)}) &nbsp;–&nbsp; Tua trực: ${e(appConfig.ca1Name)} ${e(appConfig.ca1Time)}; ${e(appConfig.ca2Name)} ${e(appConfig.ca2Time)}; ${e(appConfig.ca3Name)} ${e(appConfig.ca3Time)}.</p>
    </div>

    <div class="iso-section">
      <div class="iso-h">I. Thành phần kíp trực</div>
      <table class="iso-table">
        <tr><td style="width:40%">Trưởng tua trực</td><td>${v(rep.tab1.truongTua, dots)}</td></tr>
        <tr><td>Hóa sinh – Miễn dịch</td><td>${v(rep.tab1.hoaSinh, dots)}</td></tr>
        <tr><td>Huyết học – Đông máu – Truyền máu</td><td>${v(rep.tab1.huyetHoc, dots)}</td></tr>
        <tr><td>Vi sinh – Sinh học phân tử</td><td>${v(rep.tab1.viSinh, dots)}</td></tr>
        <tr><td>Nhận mẫu – Tiền phân tích – Trả KQ</td><td>${v(rep.tab1.nhanMau, dots)}</td></tr>
        <tr><td>Tình hình quân số</td><td>${v(rep.tab1.quanSo, dots)}</td></tr>
        <tr><td>Ghi chú điều phối</td><td>${v(rep.tab1.ghiChu, 'Không')}</td></tr>
      </table>
    </div>

    <div class="iso-section">
      <div class="iso-h">II. Sản lượng xét nghiệm theo ca</div>
      <table class="iso-table">
        <thead><tr>
          <th style="width:7%">STT</th><th style="width:33%">Bộ phận chuyên môn</th>
          <th>${e(appConfig.ca1Name)}</th><th>${e(appConfig.ca2Name)}</th><th>${e(appConfig.ca3Name)}</th>
          <th>Tổng ngày</th><th>Tỉ lệ (%)</th>
        </tr></thead>
        <tbody>
          ${DEPARTMENTS.map((d, i) => {
            const dt = m.deptTotals[d.id];
            return `<tr><td class="c">${i + 1}</td><td>${d.name}</td><td class="c">${dt.c1}</td><td class="c">${dt.c2}</td><td class="c">${dt.c3}</td><td class="c b">${dt.total}</td><td class="c">${fmtPct(dt.pct)}</td></tr>`;
          }).join('')}
          <tr class="shade"><td></td><td>Tổng cộng toàn khoa</td><td class="c">${m.sumC1}</td><td class="c">${m.sumC2}</td><td class="c">${m.sumC3}</td><td class="c">${m.grandTotal}</td><td class="c">100%</td></tr>
        </tbody>
      </table>
    </div>

    <div class="iso-section">
      <div class="iso-h">III. Chất lượng tiền phân tích – TAT – Gửi mẫu ngoại viện</div>
      <ul class="iso-check">
        <li class="${errOk ? 'on' : ''}">Tỉ lệ mẫu lỗi tiền phân tích trong ngưỡng cho phép (≤ ${fmtPct(appConfig.targetErr, 2)}): <b>${m.errTotal} mẫu – ${fmtPct(m.errRate, 2)}</b></li>
        <li class="${tatOk ? 'on' : ''}">Tỉ lệ trả kết quả đạt TAT đạt mục tiêu (≥ ${fmtPct(appConfig.targetTat)}): <b>${fmtPct(m.tatRate)}</b> (đạt ${m.tatDat}, quá hạn ${m.tatQua})</li>
      </ul>
      <table class="iso-table">
        <thead><tr><th style="width:7%">STT</th><th style="width:45%">Nội dung</th><th style="width:12%">Số lượng</th><th>Ghi chú</th></tr></thead>
        <tbody>
          <tr><td class="c">1</td><td>Mẫu đông (Huyết học/Đông máu)</td><td class="c">${num(rep.tab3.loiDong)}</td><td rowspan="4">${v(rep.tab3.loiGhiChu)}</td></tr>
          <tr><td class="c">2</td><td>Vỡ hồng cầu (Hóa sinh/Điện giải)</td><td class="c">${num(rep.tab3.loiVoHC)}</td></tr>
          <tr><td class="c">3</td><td>Thiếu thể tích / Sai tỉ lệ chống đông</td><td class="c">${num(rep.tab3.loiThieuTheTich)}</td></tr>
          <tr><td class="c">4</td><td>Sai thông tin / Nhầm ống / Khác</td><td class="c">${num(rep.tab3.loiSaiThongTin)}</td></tr>
          <tr><td class="c">5</td><td>Mẫu quá hạn TAT</td><td class="c">${m.tatQua}</td><td>${v(rep.tab3.tatLyDo)}</td></tr>
          <tr><td class="c">6</td><td>Gửi BV Hữu nghị Việt Nam – Cuba</td><td class="c">${num(rep.tab3.guiVietNamCuba)}</td><td rowspan="4">${v(rep.tab3.guiGhiChu)}</td></tr>
          <tr><td class="c">7</td><td>Gửi Viện Huyết học – Truyền máu TW</td><td class="c">${num(rep.tab3.guiVienHuyetHoc)}</td></tr>
          <tr><td class="c">8</td><td>Gửi Trung tâm XN Labhouse</td><td class="c">${num(rep.tab3.guiLabhouse)}</td></tr>
          <tr><td class="c">9</td><td>Gửi BVĐK Hà Đông / Đơn vị khác</td><td class="c">${num(rep.tab3.guiHaDong)}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="iso-section">
      <div class="iso-h">IV. Trang thiết bị – Nội kiểm (IQC) – Hóa chất</div>
      <ul class="iso-check">
        <li class="${devOk ? 'on' : ''}">Toàn bộ thiết bị hoạt động tốt, IQC đạt trước khi chạy mẫu.</li>
      </ul>
      <table class="iso-table">
        <thead><tr><th style="width:7%">STT</th><th style="width:32%">Thiết bị phân tích</th><th style="width:13%">Bộ phận</th><th style="width:16%">Tình trạng</th><th style="width:10%">IQC</th><th>Ghi chú</th></tr></thead>
        <tbody>
          ${rep.tab4.devices.map((d, i) => `<tr><td class="c">${i + 1}</td><td>${v(d.name)}</td><td class="c">${v(d.dept)}</td><td class="c">${v(d.status)}</td><td class="c">${v(d.iqc)}</td><td>${v(d.note)}</td></tr>`).join('')}
        </tbody>
      </table>
      <p>Hóa chất – Thuốc thử: ${v(rep.tab4.hoaChat, dots)}</p>
      <p>Vật tư – Nhiệt độ bảo quản: ${v(rep.tab4.vatTuNhietDo, dots)}</p>
    </div>

    <div class="iso-section">
      <div class="iso-h">V. Ca bệnh trọng điểm – Truyền máu [TM] – Bàn giao [BG]</div>
      <table class="iso-table">
        <thead><tr><th style="width:7%">STT</th><th style="width:25%">Mã BN / SID – Khoa</th><th style="width:16%">Phân loại</th><th>Tóm tắt chuyên môn / Truyền máu / Bàn giao</th></tr></thead>
        <tbody>${casesRows}</tbody>
      </table>
    </div>

    <div class="iso-section">
      <div class="iso-h">VI. Kho máu – Chế phẩm máu (Đơn vị: Túi/ĐV)</div>
      <ul class="iso-check">
        <li class="${bloodOk ? 'on' : ''}">Cơ số máu, chế phẩm đảm bảo phục vụ cấp cứu (không có nhóm tồn ≤ ${appConfig.lowBlood} đơn vị).</li>
      </ul>
      <table class="iso-table">
        <thead><tr><th style="width:7%">STT</th><th style="width:35%">Loại chế phẩm / Nhóm máu</th><th>Tồn đầu</th><th>Nhập</th><th>Xuất</th><th>Tồn cuối</th><th style="width:22%">Ghi chú</th></tr></thead>
        <tbody>
          ${BLOOD_GROUPS.map((b, i) => {
            const it = rep.tab6.items[b.id];
            return `<tr><td class="c">${i + 1}</td><td>${b.name}</td><td class="c">${num(it.dau)}</td><td class="c">${num(it.nhap)}</td><td class="c">${num(it.xuat)}</td><td class="c b">${bloodEnd(it)}</td><td>${v(it.note)}</td></tr>`;
          }).join('')}
        </tbody>
      </table>
      <p>Ghi chú kho máu: ${v(rep.tab6.ghiChuKhoMau, 'Không')}</p>
    </div>

    <div class="iso-section">
      <div class="iso-h">VII. Kiến nghị &amp; đề xuất</div>
      <table class="iso-table">
        <thead><tr><th style="width:7%">STT</th><th style="width:33%">Lĩnh vực</th><th>Nội dung kiến nghị</th></tr></thead>
        <tbody>
          <tr><td class="c">1</td><td>Chuyên môn &amp; Phối hợp lâm sàng</td><td>${v(rep.tab7.knChuyenMon, 'Không')}</td></tr>
          <tr><td class="c">2</td><td>Hóa chất – Vật tư – Kho máu</td><td>${v(rep.tab7.knVatTu, 'Không')}</td></tr>
          <tr><td class="c">3</td><td>Trang thiết bị – Bảo trì</td><td>${v(rep.tab7.knThietBi, 'Không')}</td></tr>
          <tr><td class="c">4</td><td>CNTT / HIS – LIS</td><td>${v(rep.tab7.knCNTT, 'Không')}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="iso-sign-wrap">
      <div class="iso-sign-date">Ngày ${dd} tháng ${mm} năm ${yyyy}</div>
      <div class="iso-sign-row">
        <div class="iso-sign-col"><div class="role">Trưởng khoa</div><div class="sign-space"></div><div>........................................</div></div>
        <div class="iso-sign-col"><div class="role">Kỹ thuật y trưởng khoa</div><div class="sign-space"></div><div>........................................</div></div>
        <div class="iso-sign-col"><div class="role">Người lập</div><div class="sign-space"></div><div class="b">${rep.tab1.truongTua ? e(rep.tab1.truongTua) : '........................................'}</div></div>
      </div>
    </div>

    <div class="iso-footer">Ghi chú: Tài liệu được kiểm soát, lưu hành nội bộ.</div>`;
}
