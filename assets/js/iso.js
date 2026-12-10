/* =========================================================================
   VIEW: BIỂU MẪU IN ISO 15189:2022 (A4)
   ========================================================================= */
function renderISOForm() {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  const [yyyy, mm, dd] = currentDate.split('-');
  const e = escapeHtml;
  const dots = '....................';

  const casesHtml = !rep.tab5.length
    ? `<tr><td colspan="4" class="c i">Không có ca bệnh đặc biệt / truyền máu / bàn giao trong ngày.</td></tr>`
    : rep.tab5.map((c, i) => {
        const labels = CASE_TAGS.filter(t => c.tags?.[t.key]).map(t => t.short);
        let extra = '';
        if (c.tags?.tm) extra += `<br/><b>• Truyền máu:</b> ${e(c.tmInfo?.chePham)} | Nhóm: ${e(c.tmInfo?.nhomMau)} | V: ${e(c.tmInfo?.theTich)} (${e(c.tmInfo?.soTui)})`;
        if (c.tags?.bg) extra += `<br/><b>• Bàn giao (${e(c.bgInfo?.trangThai || 'Chưa xong')}):</b> Hạn ${e(c.bgInfo?.han)} – Người nhận: ${e(c.bgInfo?.nguoiNhan)}`;
        return `<tr><td class="c">${i + 1}</td><td><b>${e(c.sid || '—')}</b></td><td class="c b">${labels.join(', ') || '—'}</td><td>${e(c.summary)}${extra}</td></tr>`;
      }).join('');

  document.getElementById('iso-print-content').innerHTML = `
    <table class="iso-head">
      <tr>
        <td style="width:36%" class="c">
          <div class="b">SỞ Y TẾ HÀ NỘI</div>
          <div class="b u">BỆNH VIỆN NHI HÀ NỘI</div>
          <div class="b">KHOA XÉT NGHIỆM</div>
        </td>
        <td style="width:39%" class="c">
          <div class="b" style="font-size:13pt">BÁO CÁO GIAO BAN HÀNG NGÀY</div>
          <div class="i">Ngày ${dd} tháng ${mm} năm ${yyyy}</div>
        </td>
        <td style="width:25%" class="iso-code">
          <div><b>Mã hiệu:</b> ${FORM_CODE}</div>
          <div><b>Phiên bản:</b> ${FORM_VERSION}</div>
          <div><b>Tiêu chuẩn:</b> ISO 15189:2022</div>
        </td>
      </tr>
    </table>

    <div class="iso-section">
      <div class="iso-h">I. THÀNH PHẦN KÍP TRỰC</div>
      <table class="iso-table">
        <tr>
          <td style="width:34%"><b>Trưởng tua trực:</b> ${e(rep.tab1.truongTua || dots)}</td>
          <td style="width:33%"><b>Hóa sinh – MD:</b> ${e(rep.tab1.hoaSinh || dots)}</td>
          <td style="width:33%"><b>Huyết học – ĐM:</b> ${e(rep.tab1.huyetHoc || dots)}</td>
        </tr>
        <tr>
          <td><b>Vi sinh – SHPT:</b> ${e(rep.tab1.viSinh || dots)}</td>
          <td><b>Nhận mẫu – Trả KQ:</b> ${e(rep.tab1.nhanMau || dots)}</td>
          <td><b>Quân số:</b> ${e(rep.tab1.quanSo || dots)}</td>
        </tr>
        <tr><td colspan="3"><b>Ghi chú điều phối:</b> ${e(rep.tab1.ghiChu || 'Không')}</td></tr>
      </table>
    </div>

    <div class="iso-section">
      <div class="iso-h">II. SẢN LƯỢNG XÉT NGHIỆM THEO CA</div>
      <table class="iso-table">
        <thead><tr>
          <th style="width:34%" class="l">Bộ phận chuyên môn</th>
          <th style="width:14%">${e(appConfig.ca1Name)}</th><th style="width:14%">${e(appConfig.ca2Name)}</th><th style="width:14%">${e(appConfig.ca3Name)}</th>
          <th style="width:13%">Tổng ngày</th><th style="width:11%">Tỉ lệ (%)</th>
        </tr></thead>
        <tbody>
          ${DEPARTMENTS.map(d => {
            const dt = m.deptTotals[d.id];
            return `<tr><td>${d.name}</td><td class="c">${dt.c1}</td><td class="c">${dt.c2}</td><td class="c">${dt.c3}</td><td class="c b">${dt.total}</td><td class="r">${fmtPct(dt.pct)}</td></tr>`;
          }).join('')}
          <tr class="b shade"><td>TỔNG CỘNG TOÀN KHOA</td><td class="c">${m.sumC1}</td><td class="c">${m.sumC2}</td><td class="c">${m.sumC3}</td><td class="c">${m.grandTotal}</td><td class="r">100%</td></tr>
        </tbody>
      </table>
    </div>

    <div class="iso-section">
      <div class="iso-h">III. CHẤT LƯỢNG TIỀN PHÂN TÍCH (MẪU LỖI) – TAT – GỬI MẪU NGOẠI VIỆN</div>
      <table class="iso-table">
        <tr>
          <td style="width:36%" class="t">
            <b>1. Mẫu lỗi tiền phân tích: ${m.errTotal} mẫu (${fmtPct(m.errRate, 2)})</b><br/>
            - Đông: ${num(rep.tab3.loiDong)} | Vỡ HC: ${num(rep.tab3.loiVoHC)}<br/>
            - Thiếu V: ${num(rep.tab3.loiThieuTheTich)} | Sai TT/Khác: ${num(rep.tab3.loiSaiThongTin)}<br/>
            <i>Ghi chú: ${e(rep.tab3.loiGhiChu || 'Không')}</i>
          </td>
          <td style="width:32%" class="t">
            <b>2. Thời gian trả kết quả (TAT):</b><br/>
            - Đạt TAT: <b>${m.tatDat}</b> mẫu (<b>${fmtPct(m.tatRate)}</b>)<br/>
            - Quá TAT: <b>${m.tatQua}</b> mẫu<br/>
            <i>Lý do: ${e(rep.tab3.tatLyDo || 'Không')}</i>
          </td>
          <td style="width:32%" class="t">
            <b>3. Gửi mẫu ngoại viện: ${m.extTotal} mẫu</b><br/>
            - BV VN–Cuba: ${num(rep.tab3.guiVietNamCuba)} | Viện HH-TMTW: ${num(rep.tab3.guiVienHuyetHoc)}<br/>
            - Labhouse: ${num(rep.tab3.guiLabhouse)} | BVĐK Hà Đông/Khác: ${num(rep.tab3.guiHaDong)}<br/>
            <i>Chi tiết: ${e(rep.tab3.guiGhiChu || 'Không')}</i>
          </td>
        </tr>
      </table>
    </div>

    <div class="iso-section">
      <div class="iso-h">IV. TÌNH TRẠNG TRANG THIẾT BỊ – NỘI KIỂM (IQC) – HÓA CHẤT</div>
      <table class="iso-table">
        <thead><tr><th style="width:34%" class="l">Thiết bị phân tích</th><th style="width:14%">Bộ phận</th><th style="width:18%">Tình trạng</th><th style="width:12%">IQC</th><th style="width:22%" class="l">Ghi chú</th></tr></thead>
        <tbody>
          ${rep.tab4.devices.map(d => `<tr><td>${e(d.name)}</td><td class="c">${e(d.dept)}</td><td class="c">${e(d.status)}</td><td class="c b">${e(d.iqc)}</td><td>${e(d.note)}</td></tr>`).join('')}
          <tr><td colspan="5"><b>Hóa chất – Thuốc thử:</b> ${e(rep.tab4.hoaChat || 'Không')}<br/><b>Vật tư – Nhiệt độ:</b> ${e(rep.tab4.vatTuNhietDo || 'Không')}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="iso-section">
      <div class="iso-h">V. CA BỆNH TRỌNG ĐIỂM – TRUYỀN MÁU [TM] – BÀN GIAO [BG]</div>
      <table class="iso-table">
        <thead><tr><th style="width:6%">STT</th><th style="width:24%" class="l">Mã BN / SID – Khoa</th><th style="width:16%">Phân loại</th><th style="width:54%" class="l">Tóm tắt chuyên môn / Truyền máu / Bàn giao</th></tr></thead>
        <tbody>${casesHtml}</tbody>
      </table>
    </div>

    <div class="iso-section">
      <div class="iso-h">VI. KHO MÁU – CHẾ PHẨM MÁU (Đơn vị: Túi/ĐV)</div>
      <table class="iso-table">
        <thead><tr><th style="width:34%" class="l">Loại chế phẩm / Nhóm máu</th><th style="width:11%">Tồn đầu</th><th style="width:11%">Nhập</th><th style="width:11%">Xuất</th><th style="width:11%">Tồn cuối</th><th style="width:22%" class="l">Ghi chú</th></tr></thead>
        <tbody>
          ${BLOOD_GROUPS.map(b => {
            const it = rep.tab6.items[b.id];
            return `<tr><td>${b.name}</td><td class="c">${num(it.dau)}</td><td class="c">${num(it.nhap)}</td><td class="c">${num(it.xuat)}</td><td class="c b">${bloodEnd(it)}</td><td>${e(it.note)}</td></tr>`;
          }).join('')}
          <tr><td colspan="6"><b>Ghi chú kho máu:</b> ${e(rep.tab6.ghiChuKhoMau || 'Không')}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="iso-section">
      <div class="iso-h">VII. KIẾN NGHỊ &amp; ĐỀ XUẤT GIAO BAN</div>
      <table class="iso-table">
        <tr><td style="width:50%" class="t"><b>1. Chuyên môn:</b> ${e(rep.tab7.knChuyenMon || 'Không')}</td><td style="width:50%" class="t"><b>2. Hóa chất – Vật tư:</b> ${e(rep.tab7.knVatTu || 'Không')}</td></tr>
        <tr><td class="t"><b>3. Trang thiết bị:</b> ${e(rep.tab7.knThietBi || 'Không')}</td><td class="t"><b>4. CNTT / HIS–LIS:</b> ${e(rep.tab7.knCNTT || 'Không')}</td></tr>
      </table>

      <table class="iso-sign">
        <tr>
          <td><div class="b">TRƯỞNG TUA TRỰC</div><div class="i small">(Ký và ghi rõ họ tên)</div><div class="sign-space"></div><div class="b">${e(rep.tab1.truongTua)}</div></td>
          <td><div class="b">KỸ THUẬT Y TRƯỞNG KHOA</div><div class="i small">(Ký và ghi rõ họ tên)</div><div class="sign-space"></div><div>..........................................</div></td>
          <td><div class="b">TRƯỞNG KHOA XÉT NGHIỆM</div><div class="i small">(Ký và ghi rõ họ tên)</div><div class="sign-space"></div><div>..........................................</div></td>
        </tr>
      </table>
    </div>`;
}
