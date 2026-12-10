/* =========================================================================
   VIEW: TRÌNH CHIẾU GIAO BAN – theo mẫu PowerPoint "template_BVNHN"
   Khung 1920×1080 (16:9), tự co giãn theo màn hình.
   Slide bìa  → nền slide-cover.jpg (logo + ảnh toà nhà, dải xanh)
   Slide nội dung → nền slide-content.jpg (logo góc trái, chân trang xanh)
   Slide kết  → nền slide-end.jpg ("XIN TRÂN TRỌNG CẢM ƠN")
   ========================================================================= */
const SLIDE_TITLES = ['Trang bìa', 'Tổng quan', 'Sản lượng', 'Tiền phân tích – TAT', 'Ca trọng điểm', 'Bàn giao – Truyền máu', 'Thiết bị – IQC', 'Kho máu', 'Kiến nghị', 'Cảm ơn'];
const SLIDE_COUNT = SLIDE_TITLES.length;
let currentSlideIndex = 0;
let slidesOpen = false;

function initSlides() {
  document.getElementById('btn-fullscreen').addEventListener('click', toggleFullscreen);
  document.getElementById('btn-exit-slides').addEventListener('click', exitSlides);
  document.getElementById('slide-prev').addEventListener('click', prevSlide);
  document.getElementById('slide-next').addEventListener('click', nextSlide);
  document.getElementById('slide-indicators').addEventListener('click', e => {
    const b = e.target.closest('[data-slide]');
    if (b) goToSlide(Number(b.dataset.slide));
  });
  document.getElementById('slide-stage').addEventListener('click', e => {
    if (e.target.closest('button, a')) return;
    const r = e.currentTarget.getBoundingClientRect();
    (e.clientX - r.left > r.width / 3 ? nextSlide : prevSlide)();
  });
  document.addEventListener('keydown', e => {
    if (!slidesOpen) return;
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); nextSlide(); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); prevSlide(); }
    else if (e.key === 'Home') goToSlide(0);
    else if (e.key === 'End') goToSlide(SLIDE_COUNT - 1);
    else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
    else if (e.key === 'Escape' && !document.fullscreenElement) exitSlides();
  });
  document.addEventListener('fullscreenchange', () => {
    document.getElementById('view-slides').classList.toggle('chrome-hidden', Boolean(document.fullscreenElement));
    fitSlide();
  });
  window.addEventListener('resize', fitSlide);
  let x0 = null;
  const stage = document.getElementById('slide-stage');
  stage.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 60) (dx < 0 ? nextSlide : prevSlide)();
    x0 = null;
  });
}

function fitSlide() {
  if (!slidesOpen) return;
  const stage = document.getElementById('slide-stage');
  const pad = document.fullscreenElement ? 0 : 24;
  const s = Math.min((stage.clientWidth - pad) / 1920, (stage.clientHeight - pad) / 1080);
  document.getElementById('slide-canvas').style.transform = `translate(-50%, -50%) scale(${s})`;
}

function openSlides() {
  slidesOpen = true;
  currentSlideIndex = 0;
  document.getElementById('view-slides').hidden = false;
  document.body.classList.add('slides-on');
  updateSlideHash();
  renderSlide();
  fitSlide();
}

function exitSlides() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  slidesOpen = false;
  document.getElementById('view-slides').hidden = true;
  document.body.classList.remove('slides-on');
  history.replaceState(null, '', `#${currentView}`);
  document.querySelectorAll('.mode-btn').forEach(n => n.classList.toggle('active', n.dataset.view === currentView));
  renderCurrentView();
}

function updateSlideHash() {
  const hash = `#chieu-${currentDate.replaceAll('-', '')}`;
  history.replaceState(null, '', hash);
  document.getElementById('slide-hash-display').textContent = hash;
}

function nextSlide() { if (currentSlideIndex < SLIDE_COUNT - 1) { currentSlideIndex++; renderSlide(); } }
function prevSlide() { if (currentSlideIndex > 0) { currentSlideIndex--; renderSlide(); } }
function goToSlide(i) { currentSlideIndex = i; renderSlide(); }
function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  else document.exitFullscreen().catch(() => {});
}

function hnTitle(no, title, right = '') {
  return `<div class="hn-title"><h2><small>${String(no).padStart(2, '0')} · GIAO BAN KHOA XÉT NGHIỆM</small>${title}</h2>${right ? `<div class="hn-right">${right}</div>` : ''}</div>`;
}

function chipTone(val, okVal, badVal) {
  return val === okVal ? 'ok' : val === badVal ? 'bad' : 'warn';
}

function renderSlide() {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  const dateVN = formatDateVN(currentDate);
  const e = escapeHtml;
  const canvas = document.getElementById('slide-canvas');

  document.getElementById('slide-header-date').textContent = `Giao ban ${weekdayVN(currentDate)}, ${dateVN}`;
  document.getElementById('slide-counter').textContent = `${currentSlideIndex + 1} / ${SLIDE_COUNT}`;
  document.getElementById('slide-indicators').innerHTML = SLIDE_TITLES.map((t, i) =>
    `<button class="sdot ${i === currentSlideIndex ? 'on' : ''}" data-slide="${i}" title="${i + 1}. ${t}"></button>`).join('');
  document.getElementById('slide-prev').disabled = currentSlideIndex === 0;
  document.getElementById('slide-next').disabled = currentSlideIndex === SLIDE_COUNT - 1;

  const tatBad = m.tatRate !== null && m.tatRate < appConfig.targetTat;
  const errBad = m.errRate > appConfig.targetErr;
  let bg = 'bg-content';
  let html = '';

  switch (currentSlideIndex) {
    case 0:
      bg = 'bg-cover';
      html = `
        <div class="hn-cover-title">BÁO CÁO GIAO BAN HÀNG NGÀY</div>
        <div class="hn-cover-sub">KHOA XÉT NGHIỆM · ${weekdayVN(currentDate).toUpperCase()}, ${dateVN}</div>
        <div class="hn-cover-meta">
          <div><span>Trưởng tua trực</span><b>${e(rep.tab1.truongTua || 'Chưa cập nhật')}</b></div>
          <div><span>Quân số kíp trực</span><b>${e(rep.tab1.quanSo || 'Chưa cập nhật')}</b></div>
        </div>`;
      break;

    case 1:
      html = `${hnTitle(1, 'Tổng quan hoạt động trong ngày', dateVN)}
        <div class="hn-body">
          <div class="hn-grid hn-4">
            <div class="hn-kpi"><span>Tổng số xét nghiệm</span><b>${fmtNum(m.grandTotal)}</b><small>${e(appConfig.ca1Name)} ${fmtNum(m.sumC1)} · ${e(appConfig.ca2Name)} ${fmtNum(m.sumC2)} · ${e(appConfig.ca3Name)} ${fmtNum(m.sumC3)}</small></div>
            <div class="hn-kpi ${tatBad ? 'warn' : 'teal'}"><span>Tỉ lệ đạt TAT</span><b>${fmtPct(m.tatRate)}</b><small>Đạt ${fmtNum(m.tatDat)} · Quá hạn ${fmtNum(m.tatQua)}<br/>Mục tiêu ≥ ${fmtPct(appConfig.targetTat)}</small></div>
            <div class="hn-kpi ${errBad ? 'bad' : ''}"><span>Mẫu lỗi tiền phân tích</span><b>${m.errTotal}</b><small>${fmtPct(m.errRate, 2)} tổng mẫu<br/>Ngưỡng ≤ ${fmtPct(appConfig.targetErr, 2)}</small></div>
            <div class="hn-kpi teal"><span>Báo động / Truyền máu</span><b>${m.countBD}<i>/</i>${m.countTM}</b><small>Bàn giao chưa xong: ${m.countBGPending}<br/>Gửi ngoại viện: ${m.extTotal} mẫu</small></div>
          </div>
          <div class="hn-grid hn-3">
            <div class="hn-card accent"><h3>Kíp trực</h3><p class="hn-text">Hóa sinh: <b>${e(rep.tab1.hoaSinh || '—')}</b><br/>Huyết học: <b>${e(rep.tab1.huyetHoc || '—')}</b><br/>Vi sinh: <b>${e(rep.tab1.viSinh || '—')}</b><br/>Nhận mẫu: <b>${e(rep.tab1.nhanMau || '—')}</b></p></div>
            <div class="hn-card accent"><h3>Thiết bị cần lưu ý</h3><p class="big ${m.devIssues.length ? 'hn-warn' : 'hn-ok'}">${m.devIssues.length ? m.devIssues.length + ' thiết bị' : 'Tất cả hoạt động tốt'}</p><p class="hn-muted">${m.devIssues.map(d => e(d.name)).join('; ')}</p></div>
            <div class="hn-card accent"><h3>Tồn kho máu thấp</h3><p class="big ${m.lowBlood.length ? 'hn-bad' : 'hn-ok'}">${m.lowBlood.length ? m.lowBlood.map(b => b.short).join(', ') : 'Đảm bảo cơ số'}</p><p class="hn-muted">Ca Cấy+ / TDM / Xử lý KT: ${m.countCay} / ${m.countTDM} / ${m.countKT}</p></div>
          </div>
        </div>`;
      break;

    case 2:
      html = `${hnTitle(2, 'Sản lượng theo bộ phận &amp; ca', `Tổng: ${fmtNum(m.grandTotal)}`)}
        <div class="hn-body">
          <div class="hn-grid hn-split">
            <div class="hn-card flush">
              <table class="hn-table">
                <thead><tr><th>Bộ phận</th><th class="c">${e(appConfig.ca1Name)}</th><th class="c">${e(appConfig.ca2Name)}</th><th class="c">${e(appConfig.ca3Name)}</th><th class="c hl">Tổng</th><th class="r">%</th></tr></thead>
                <tbody>${DEPARTMENTS.map(d => { const dt = m.deptTotals[d.id]; return `<tr><td><i class="dot" style="background:${d.color}"></i><b>${d.name}</b></td><td class="c">${fmtNum(dt.c1)}</td><td class="c">${fmtNum(dt.c2)}</td><td class="c">${fmtNum(dt.c3)}</td><td class="c hl">${fmtNum(dt.total)}</td><td class="r sm">${fmtPct(dt.pct)}</td></tr>`; }).join('')}</tbody>
                <tfoot><tr><td>Tổng cộng</td><td class="c">${fmtNum(m.sumC1)}</td><td class="c">${fmtNum(m.sumC2)}</td><td class="c">${fmtNum(m.sumC3)}</td><td class="c">${fmtNum(m.grandTotal)}</td><td class="r">100%</td></tr></tfoot>
              </table>
            </div>
            <div class="hn-card">
              <h3>Tỉ trọng sản lượng</h3>
              ${DEPARTMENTS.map(d => { const dt = m.deptTotals[d.id]; return `
                <div class="hn-bar"><div class="hn-bar-top"><span>${d.short}</span><b>${fmtNum(dt.total)} <em>(${fmtPct(dt.pct)})</em></b></div>
                <div class="hn-track"><i style="width:${Math.max(dt.pct, 1.5)}%;background:${d.color}"></i></div></div>`; }).join('')}
            </div>
          </div>
        </div>`;
      break;

    case 3:
      html = `${hnTitle(3, 'Tiền phân tích – TAT – Gửi mẫu ngoại viện')}
        <div class="hn-body">
          <div class="hn-grid hn-3" style="flex:1">
            <div class="hn-card accent">
              <div class="hn-card-top"><h3>Mẫu lỗi tiền phân tích</h3><span class="hn-chip ${errBad ? 'bad' : ''}">${m.errTotal} · ${fmtPct(m.errRate, 2)}</span></div>
              <ul class="hn-list">
                <li><span>Mẫu đông</span><b>${num(rep.tab3.loiDong)}</b></li>
                <li><span>Vỡ hồng cầu</span><b>${num(rep.tab3.loiVoHC)}</b></li>
                <li><span>Thiếu thể tích</span><b>${num(rep.tab3.loiThieuTheTich)}</b></li>
                <li><span>Sai thông tin / Khác</span><b>${num(rep.tab3.loiSaiThongTin)}</b></li>
              </ul>
              <p class="hn-foot">${e(rep.tab3.loiGhiChu || 'Không có ghi chú thêm')}</p>
            </div>
            <div class="hn-card accent">
              <div class="hn-card-top"><h3>Thời gian trả KQ (TAT)</h3><span class="hn-chip ${tatBad ? 'warn' : 'teal'}">Đạt ${fmtPct(m.tatRate)}</span></div>
              <div class="hn-duo"><div><span>Đạt chuẩn</span><b>${fmtNum(m.tatDat)}</b></div><div><span>Quá hạn</span><b class="warn">${fmtNum(m.tatQua)}</b></div></div>
              <p class="hn-foot">${e(rep.tab3.tatLyDo || 'Không có mẫu quá hạn')}</p>
            </div>
            <div class="hn-card accent">
              <div class="hn-card-top"><h3>Gửi mẫu ngoại viện</h3><span class="hn-chip">${m.extTotal} mẫu</span></div>
              <ul class="hn-list">
                <li><span>BV Việt Nam – Cuba</span><b>${num(rep.tab3.guiVietNamCuba)}</b></li>
                <li><span>Viện HH – TMTW</span><b>${num(rep.tab3.guiVienHuyetHoc)}</b></li>
                <li><span>TT XN Labhouse</span><b>${num(rep.tab3.guiLabhouse)}</b></li>
                <li><span>BVĐK Hà Đông / Khác</span><b>${num(rep.tab3.guiHaDong)}</b></li>
              </ul>
              <p class="hn-foot">${e(rep.tab3.guiGhiChu || '')}</p>
            </div>
          </div>
        </div>`;
      break;

    case 4: {
      const pc = rep.tab5.filter(c => c.tags?.bd || c.tags?.cayDuong || c.tags?.tdm || c.tags?.xuLyKT);
      html = `${hnTitle(4, 'Ca bệnh trọng điểm', `<span class="hn-chip solid">${pc.length} ca</span>`)}
        <div class="hn-body">
          <div class="hn-grid hn-2">
            ${!pc.length ? `<div class="hn-card hn-empty" style="grid-column:1/-1">Không ghi nhận ca báo động hay xử lý kỹ thuật đặc biệt trong ngày.</div>`
              : pc.slice(0, 4).map(c => `
                <div class="hn-card accent">
                  <div class="hn-card-top"><h3>${e(c.sid || '—')}</h3>
                    <div class="hn-tags">${CASE_TAGS.filter(t => ['bd', 'cayDuong', 'tdm', 'xuLyKT'].includes(t.key) && c.tags?.[t.key]).map(t => `<span class="tag ${t.cls} on">${t.short}</span>`).join('')}</div></div>
                  <p class="hn-text">${e(c.summary)}</p>
                </div>`).join('')}
          </div>
          ${pc.length > 4 ? `<p class="hn-muted">… và ${pc.length - 4} ca khác (xem biểu mẫu in).</p>` : ''}
        </div>`;
      break;
    }

    case 5: {
      const tm = rep.tab5.filter(c => c.tags?.tm);
      const bgc = rep.tab5.filter(c => c.tags?.bg);
      html = `${hnTitle(5, 'Bàn giao tua sau [BG] &amp; Truyền máu [TM]')}
        <div class="hn-body">
          <div class="hn-grid hn-2">
            <div class="hn-card accent">
              <h3>🔄 Ca bàn giao [BG] · ${bgc.length} ca</h3>
              ${!bgc.length ? '<p class="hn-muted">Không có ca bàn giao tồn đọng.</p>' : bgc.slice(0, 3).map(c => `
                <div class="hn-item">
                  <div class="hn-card-top"><b>${e(c.sid || '—')}</b><span class="hn-chip ${c.bgInfo?.trangThai === 'Đã xong' ? 'ok' : 'warn'}">${e(c.bgInfo?.trangThai || 'Chưa xong')}</span></div>
                  <p>${e(c.summary)}</p>
                  <small>Hạn: <b>${e(c.bgInfo?.han || '—')}</b> · Người nhận: <b>${e(c.bgInfo?.nguoiNhan || '—')}</b></small>
                </div>`).join('')}
            </div>
            <div class="hn-card accent">
              <h3>🩸 Ca truyền máu [TM] · ${tm.length} ca</h3>
              ${!tm.length ? '<p class="hn-muted">Không có ca truyền máu đặc biệt.</p>' : tm.slice(0, 3).map(c => `
                <div class="hn-item">
                  <b>${e(c.sid || '—')}</b>
                  <p>${e(c.summary)}</p>
                  <div class="hn-tm">Chế phẩm: <b>${e(c.tmInfo?.chePham)}</b> · Nhóm: <b>${e(c.tmInfo?.nhomMau)}</b> · Thể tích: <b>${e(c.tmInfo?.theTich)}</b> (${e(c.tmInfo?.soTui)})</div>
                </div>`).join('')}
            </div>
          </div>
        </div>`;
      break;
    }

    case 6:
      html = `${hnTitle(6, 'Trang thiết bị – Nội kiểm (IQC) – Hóa chất')}
        <div class="hn-body">
          <div class="hn-card flush">
            <table class="hn-table">
              <thead><tr><th>Hệ thống thiết bị</th><th>Bộ phận</th><th class="c">Trạng thái</th><th class="c">IQC</th><th>Ghi chú kỹ thuật</th></tr></thead>
              <tbody>${rep.tab4.devices.slice(0, 7).map(d => `<tr>
                <td><b>${e(d.name)}</b></td><td class="sm">${e(d.dept)}</td>
                <td class="c"><span class="hn-chip ${chipTone(d.status, 'Hoạt động tốt', 'Tạm dừng / Sự cố')}">${e(d.status)}</span></td>
                <td class="c"><span class="hn-chip ${chipTone(d.iqc, 'Đạt', 'Lỗi')}">${e(d.iqc)}</span></td>
                <td class="sm">${e(d.note)}</td></tr>`).join('')}</tbody>
            </table>
          </div>
          <div class="hn-grid hn-2">
            <div class="hn-card accent"><h3>Hóa chất – Thuốc thử</h3><p class="hn-text">${e(rep.tab4.hoaChat || 'Đảm bảo cơ số hoạt động')}</p></div>
            <div class="hn-card accent"><h3>Vật tư – Nhiệt độ bảo quản</h3><p class="hn-text">${e(rep.tab4.vatTuNhietDo || 'Chưa cập nhật')}</p></div>
          </div>
        </div>`;
      break;

    case 7:
      html = `${hnTitle(7, 'Tồn kho máu &amp; chế phẩm máu')}
        <div class="hn-body">
          <div class="hn-card flush">
            <table class="hn-table">
              <thead><tr><th>Nhóm máu / Chế phẩm</th><th class="c">Tồn đầu</th><th class="c">Nhập</th><th class="c">Xuất</th><th class="c hl">Tồn cuối</th><th>Ghi chú</th></tr></thead>
              <tbody>${BLOOD_GROUPS.map(b => { const it = rep.tab6.items[b.id]; const end = bloodEnd(it); return `<tr>
                <td><b>${b.name}</b></td><td class="c">${num(it.dau)}</td>
                <td class="c plus">+${num(it.nhap)}</td><td class="c minus">−${num(it.xuat)}</td>
                <td class="c hl xl ${end <= appConfig.lowBlood ? 'low' : ''}">${end}</td>
                <td class="sm">${e(it.note)}</td></tr>`; }).join('')}</tbody>
            </table>
          </div>
          <p class="hn-text"><b style="color:var(--hn-blue)">Ghi chú kho máu:</b> ${e(rep.tab6.ghiChuKhoMau || 'Không')}</p>
        </div>`;
      break;

    case 8:
      html = `${hnTitle(8, 'Kiến nghị &amp; đề xuất')}
        <div class="hn-body">
          <div class="hn-grid hn-2" style="flex:1">
            ${[['1. Chuyên môn &amp; Phối hợp lâm sàng', rep.tab7.knChuyenMon], ['2. Hóa chất – Vật tư – Kho máu', rep.tab7.knVatTu],
               ['3. Trang thiết bị – Bảo trì', rep.tab7.knThietBi], ['4. CNTT / Phần mềm HIS – LIS', rep.tab7.knCNTT]]
              .map(([t, val]) => `<div class="hn-card accent"><h3>${t}</h3><p class="hn-text">${e(val || 'Không có kiến nghị')}</p></div>`).join('')}
          </div>
        </div>`;
      break;

    case 9:
      bg = 'bg-end';
      html = `<div class="hn-end-date">Giao ban Khoa Xét nghiệm · ${weekdayVN(currentDate)}, ${dateVN}</div>`;
      break;
  }
  canvas.className = `slide-canvas ${bg}`;
  canvas.innerHTML = `<div class="slide-anim">${html}</div>`;
}
