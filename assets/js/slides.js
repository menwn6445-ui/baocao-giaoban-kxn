/* =========================================================================
   VIEW: TRÌNH CHIẾU GIAO BAN (9 SLIDE)
   ========================================================================= */
const SLIDE_TITLES = ['Trang bìa', 'Tổng quan', 'Sản lượng', 'Tiền phân tích – TAT', 'Ca trọng điểm', 'Bàn giao – Truyền máu', 'Thiết bị – IQC', 'Kho máu', 'Kiến nghị'];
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
  document.addEventListener('keydown', e => {
    if (!slidesOpen) return;
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); nextSlide(); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); prevSlide(); }
    else if (e.key === 'Home') goToSlide(0);
    else if (e.key === 'End') goToSlide(SLIDE_COUNT - 1);
    else if (e.key === 'Escape' && !document.fullscreenElement) exitSlides();
  });
  // Touch swipe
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

function openSlides() {
  slidesOpen = true;
  currentSlideIndex = 0;
  document.getElementById('view-slides').hidden = false;
  document.body.classList.add('slides-on');
  updateSlideHash();
  renderSlide();
}

function exitSlides() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  slidesOpen = false;
  document.getElementById('view-slides').hidden = true;
  document.body.classList.remove('slides-on');
  history.replaceState(null, '', `#${currentView}`);
  renderCurrentView();
}

function updateSlideHash() {
  const hash = `#chieu-${currentDate.replaceAll('-', '')}`;
  history.replaceState(null, '', hash);
  document.getElementById('slide-hash-display').textContent = hash;
}

function nextSlide() { currentSlideIndex = (currentSlideIndex + 1) % SLIDE_COUNT; renderSlide(); }
function prevSlide() { currentSlideIndex = (currentSlideIndex - 1 + SLIDE_COUNT) % SLIDE_COUNT; renderSlide(); }
function goToSlide(i) { currentSlideIndex = i; renderSlide(); }
function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  else document.exitFullscreen().catch(() => {});
}

function slideHeader(no, title, right = '') {
  return `<div class="s-head"><div><span class="s-no">${String(no).padStart(2, '0')}</span><h2>${title}</h2></div>${right}</div>`;
}

function renderSlide() {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  const dateVN = formatDateVN(currentDate);
  const e = escapeHtml;

  document.getElementById('slide-header-date').textContent = `Giao ban ${weekdayVN(currentDate)}, ${dateVN}`;
  document.getElementById('slide-counter').textContent = `${currentSlideIndex + 1} / ${SLIDE_COUNT}`;
  document.getElementById('slide-indicators').innerHTML = SLIDE_TITLES.map((t, i) =>
    `<button class="sdot ${i === currentSlideIndex ? 'on' : ''}" data-slide="${i}" title="${i + 1}. ${t}"></button>`).join('');

  let html = '';
  switch (currentSlideIndex) {
    case 0:
      html = `
        <div class="s-cover">
          <div class="s-pill">Bệnh viện Nhi Hà Nội · Khoa Xét nghiệm</div>
          <h1>BÁO CÁO GIAO BAN<br/>HÀNG NGÀY</h1>
          <div class="s-date">${weekdayVN(currentDate)}, ngày ${dateVN}</div>
          <div class="s-cover-card">
            <div><span>Trưởng tua trực</span><b class="xl">${e(rep.tab1.truongTua || 'Chưa cập nhật')}</b></div>
            <div><span>Quân số kíp trực</span><b class="green">${e(rep.tab1.quanSo || 'Chưa cập nhật')}</b></div>
            <div><span>Hóa sinh – Miễn dịch</span><b>${e(rep.tab1.hoaSinh || '—')}</b></div>
            <div><span>Huyết học – Đông máu</span><b>${e(rep.tab1.huyetHoc || '—')}</b></div>
            <div><span>Vi sinh – SHPT</span><b>${e(rep.tab1.viSinh || '—')}</b></div>
            <div><span>Nhận mẫu – Trả KQ</span><b>${e(rep.tab1.nhanMau || '—')}</b></div>
          </div>
          ${rep.tab1.ghiChu ? `<p class="s-note">${e(rep.tab1.ghiChu)}</p>` : ''}
        </div>`;
      break;

    case 1: {
      const tatBad = m.tatRate !== null && m.tatRate < appConfig.targetTat;
      const errBad = m.errRate > appConfig.targetErr;
      html = `
        <div class="s-wrap">
          ${slideHeader(1, 'Tổng quan hoạt động trong ngày', `<span class="s-chip">${dateVN}</span>`)}
          <div class="s-grid s-4">
            <div class="s-kpi teal"><span>Tổng số xét nghiệm</span><b>${fmtNum(m.grandTotal)}</b><small>${e(appConfig.ca1Name)} ${fmtNum(m.sumC1)} · ${e(appConfig.ca2Name)} ${fmtNum(m.sumC2)} · ${e(appConfig.ca3Name)} ${fmtNum(m.sumC3)}</small></div>
            <div class="s-kpi ${tatBad ? 'amber' : 'sky'}"><span>Tỉ lệ đạt TAT</span><b>${fmtPct(m.tatRate)}</b><small>Đạt ${fmtNum(m.tatDat)} · Quá hạn ${fmtNum(m.tatQua)} · Mục tiêu ≥ ${fmtPct(appConfig.targetTat)}</small></div>
            <div class="s-kpi ${errBad ? 'rose' : 'slate'}"><span>Mẫu lỗi tiền phân tích</span><b>${m.errTotal}</b><small>${fmtPct(m.errRate, 2)} tổng mẫu · Ngưỡng ≤ ${fmtPct(appConfig.targetErr, 2)}</small></div>
            <div class="s-kpi violet"><span>Báo động / Truyền máu</span><b>${m.countBD}<i>/</i>${m.countTM}</b><small>Bàn giao chưa xong: ${m.countBGPending} · Gửi ngoại viện: ${m.extTotal}</small></div>
          </div>
          <div class="s-grid s-3 mt">
            <div class="s-card"><h3>Thiết bị cần lưu ý</h3><p class="big ${m.devIssues.length ? 'amber' : 'green'}">${m.devIssues.length ? m.devIssues.length + ' thiết bị' : 'Tất cả hoạt động tốt'}</p></div>
            <div class="s-card"><h3>Tồn kho máu thấp</h3><p class="big ${m.lowBlood.length ? 'rose' : 'green'}">${m.lowBlood.length ? m.lowBlood.map(b => b.short).join(', ') : 'Đảm bảo cơ số'}</p></div>
            <div class="s-card"><h3>Ca Cấy+ / TDM / Xử lý KT</h3><p class="big">${m.countCay} / ${m.countTDM} / ${m.countKT}</p></div>
          </div>
        </div>`;
      break;
    }

    case 2:
      html = `
        <div class="s-wrap">
          ${slideHeader(2, 'Sản lượng xét nghiệm theo bộ phận & ca', `<span class="s-chip big">Tổng: ${fmtNum(m.grandTotal)}</span>`)}
          <div class="s-grid s-split">
            <div class="s-card flush">
              <table class="s-table">
                <thead><tr><th>Bộ phận</th><th class="c">${e(appConfig.ca1Name)}</th><th class="c">${e(appConfig.ca2Name)}</th><th class="c">${e(appConfig.ca3Name)}</th><th class="r teal">Tổng</th><th class="r">%</th></tr></thead>
                <tbody>
                  ${DEPARTMENTS.map(d => { const dt = m.deptTotals[d.id]; return `<tr><td><i class="dot" style="background:${d.color}"></i><b>${d.name}</b></td><td class="c">${fmtNum(dt.c1)}</td><td class="c">${fmtNum(dt.c2)}</td><td class="c">${fmtNum(dt.c3)}</td><td class="r teal b">${fmtNum(dt.total)}</td><td class="r muted">${fmtPct(dt.pct)}</td></tr>`; }).join('')}
                </tbody>
                <tfoot><tr><td>Tổng cộng</td><td class="c">${fmtNum(m.sumC1)}</td><td class="c">${fmtNum(m.sumC2)}</td><td class="c">${fmtNum(m.sumC3)}</td><td class="r teal">${fmtNum(m.grandTotal)}</td><td class="r">100%</td></tr></tfoot>
              </table>
            </div>
            <div class="s-card">
              <h3>Tỉ trọng sản lượng</h3>
              ${DEPARTMENTS.map(d => { const dt = m.deptTotals[d.id]; return `
                <div class="s-bar"><div class="s-bar-top"><span>${d.name}</span><b>${fmtNum(dt.total)} <em>(${fmtPct(dt.pct)})</em></b></div>
                <div class="s-track"><i style="width:${Math.max(dt.pct, 1.5)}%;background:${d.color}"></i></div></div>`; }).join('')}
            </div>
          </div>
        </div>`;
      break;

    case 3:
      html = `
        <div class="s-wrap">
          ${slideHeader(3, 'Tiền phân tích – TAT – Gửi mẫu ngoại viện')}
          <div class="s-grid s-3">
            <div class="s-card b-rose">
              <div class="s-card-top"><h3 class="rose">Mẫu lỗi tiền phân tích</h3><span class="s-chip rose">${m.errTotal} mẫu · ${fmtPct(m.errRate, 2)}</span></div>
              <ul class="s-list">
                <li><span>Mẫu đông</span><b>${num(rep.tab3.loiDong)}</b></li>
                <li><span>Vỡ hồng cầu</span><b>${num(rep.tab3.loiVoHC)}</b></li>
                <li><span>Thiếu thể tích</span><b>${num(rep.tab3.loiThieuTheTich)}</b></li>
                <li><span>Sai thông tin / Khác</span><b>${num(rep.tab3.loiSaiThongTin)}</b></li>
              </ul>
              <p class="s-foot">${e(rep.tab3.loiGhiChu || 'Không có ghi chú thêm')}</p>
            </div>
            <div class="s-card b-sky">
              <div class="s-card-top"><h3 class="sky">Thời gian trả KQ (TAT)</h3><span class="s-chip sky">Đạt ${fmtPct(m.tatRate)}</span></div>
              <div class="s-duo"><div><span>Đạt chuẩn</span><b class="green">${fmtNum(m.tatDat)}</b></div><div><span>Quá hạn</span><b class="amber">${fmtNum(m.tatQua)}</b></div></div>
              <p class="s-foot">${e(rep.tab3.tatLyDo || 'Không có mẫu quá hạn')}</p>
            </div>
            <div class="s-card b-amber">
              <div class="s-card-top"><h3 class="amber">Mẫu gửi ngoại viện</h3><span class="s-chip amber">${m.extTotal} mẫu</span></div>
              <ul class="s-list">
                <li><span>BV Việt Nam – Cuba</span><b>${num(rep.tab3.guiVietNamCuba)}</b></li>
                <li><span>Viện Huyết học – TMTW</span><b>${num(rep.tab3.guiVienHuyetHoc)}</b></li>
                <li><span>TT XN Labhouse</span><b>${num(rep.tab3.guiLabhouse)}</b></li>
                <li><span>BVĐK Hà Đông / Khác</span><b>${num(rep.tab3.guiHaDong)}</b></li>
              </ul>
              <p class="s-foot">${e(rep.tab3.guiGhiChu || '')}</p>
            </div>
          </div>
        </div>`;
      break;

    case 4: {
      const pc = rep.tab5.filter(c => c.tags?.bd || c.tags?.cayDuong || c.tags?.tdm || c.tags?.xuLyKT);
      html = `
        <div class="s-wrap">
          ${slideHeader(4, 'Ca bệnh trọng điểm ([BĐ], Cấy+, TDM, Xử lý KT)', `<span class="s-chip rose solid">${pc.length} ca</span>`)}
          <div class="s-grid s-2">
            ${!pc.length ? `<div class="s-card s-empty span-all">Không ghi nhận ca báo động hay xử lý kỹ thuật đặc biệt trong ngày.</div>`
              : pc.map(c => `
                <div class="s-card">
                  <div class="s-card-top"><h3 class="teal">${e(c.sid || '—')}</h3>
                  <div class="tag-row">${CASE_TAGS.filter(t => ['bd', 'cayDuong', 'tdm', 'xuLyKT'].includes(t.key) && c.tags?.[t.key]).map(t => `<span class="tag ${t.cls} on">${t.short}</span>`).join('')}</div></div>
                  <p class="s-text">${e(c.summary)}</p>
                </div>`).join('')}
          </div>
        </div>`;
      break;
    }

    case 5: {
      const tm = rep.tab5.filter(c => c.tags?.tm);
      const bg = rep.tab5.filter(c => c.tags?.bg);
      html = `
        <div class="s-wrap">
          ${slideHeader(5, 'Bàn giao tua sau [BG] & Truyền máu [TM]')}
          <div class="s-grid s-2">
            <div class="s-card b-teal">
              <h3 class="teal">🔄 Ca bàn giao [BG] · ${bg.length} ca</h3>
              ${!bg.length ? '<p class="s-muted">Không có ca bàn giao tồn đọng.</p>' : bg.map(c => `
                <div class="s-item">
                  <div class="s-card-top"><b>${e(c.sid || '—')}</b><span class="s-chip ${c.bgInfo?.trangThai === 'Đã xong' ? 'green' : 'amber'}">${e(c.bgInfo?.trangThai || 'Chưa xong')}</span></div>
                  <p>${e(c.summary)}</p>
                  <small class="teal">Hạn: <b>${e(c.bgInfo?.han || '—')}</b> · Người nhận: <b>${e(c.bgInfo?.nguoiNhan || '—')}</b></small>
                </div>`).join('')}
            </div>
            <div class="s-card b-red">
              <h3 class="rose">🩸 Ca truyền máu [TM] · ${tm.length} ca</h3>
              ${!tm.length ? '<p class="s-muted">Không có ca truyền máu đặc biệt.</p>' : tm.map(c => `
                <div class="s-item">
                  <b>${e(c.sid || '—')}</b>
                  <p>${e(c.summary)}</p>
                  <div class="s-tm">Chế phẩm: <b>${e(c.tmInfo?.chePham)}</b> · Nhóm: <b>${e(c.tmInfo?.nhomMau)}</b> · Thể tích: <b>${e(c.tmInfo?.theTich)}</b> (${e(c.tmInfo?.soTui)})</div>
                </div>`).join('')}
            </div>
          </div>
        </div>`;
      break;
    }

    case 6:
      html = `
        <div class="s-wrap">
          ${slideHeader(6, 'Trang thiết bị – Nội kiểm (IQC) – Hóa chất')}
          <div class="s-card flush">
            <table class="s-table">
              <thead><tr><th>Hệ thống thiết bị</th><th>Bộ phận</th><th class="c">Trạng thái</th><th class="c">IQC</th><th>Ghi chú kỹ thuật</th></tr></thead>
              <tbody>
                ${rep.tab4.devices.map(d => `<tr>
                  <td><b>${e(d.name)}</b></td><td class="muted">${e(d.dept)}</td>
                  <td class="c"><span class="s-chip ${d.status === 'Hoạt động tốt' ? 'green' : d.status === 'Tạm dừng / Sự cố' ? 'rose' : 'amber'}">${e(d.status)}</span></td>
                  <td class="c b ${d.iqc === 'Đạt' ? 'green' : d.iqc === 'Lỗi' ? 'rose' : 'amber'}">${e(d.iqc)}</td>
                  <td class="muted sm">${e(d.note)}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
          <div class="s-grid s-2 mt">
            <div class="s-card"><h3 class="teal">Hóa chất – Thuốc thử</h3><p class="s-text">${e(rep.tab4.hoaChat || 'Đảm bảo cơ số hoạt động')}</p></div>
            <div class="s-card"><h3 class="teal">Vật tư tiêu hao – Nhiệt độ bảo quản</h3><p class="s-text">${e(rep.tab4.vatTuNhietDo || 'Chưa cập nhật')}</p></div>
          </div>
        </div>`;
      break;

    case 7:
      html = `
        <div class="s-wrap">
          ${slideHeader(7, 'Tồn kho máu & chế phẩm máu')}
          <div class="s-card flush">
            <table class="s-table blood">
              <thead><tr><th>Nhóm máu / Chế phẩm</th><th class="c">Tồn đầu</th><th class="c">Nhập</th><th class="c">Xuất</th><th class="c hl">Tồn cuối</th><th>Ghi chú</th></tr></thead>
              <tbody>
                ${BLOOD_GROUPS.map(b => { const it = rep.tab6.items[b.id]; const end = bloodEnd(it); return `<tr>
                  <td><b>${b.name}</b></td><td class="c muted">${num(it.dau)}</td>
                  <td class="c green b">+${num(it.nhap)}</td><td class="c rose b">−${num(it.xuat)}</td>
                  <td class="c hl xl ${end <= appConfig.lowBlood ? 'rose' : ''}">${end}</td>
                  <td class="muted sm">${e(it.note)}</td></tr>`; }).join('')}
              </tbody>
            </table>
          </div>
          <div class="s-card mt"><p class="s-text"><b class="rose">Ghi chú kho máu:</b> ${e(rep.tab6.ghiChuKhoMau || 'Không')}</p></div>
        </div>`;
      break;

    case 8:
      html = `
        <div class="s-wrap">
          ${slideHeader(8, 'Kiến nghị & đề xuất giao ban')}
          <div class="s-grid s-2">
            ${[['teal', '1. Chuyên môn & Phối hợp lâm sàng', rep.tab7.knChuyenMon], ['amber', '2. Hóa chất – Vật tư – Kho máu', rep.tab7.knVatTu],
               ['sky', '3. Trang thiết bị – Bảo trì', rep.tab7.knThietBi], ['violet', '4. CNTT / Phần mềm HIS – LIS', rep.tab7.knCNTT]]
              .map(([c, t, v]) => `<div class="s-card b-${c}"><h3 class="${c}">${t}</h3><p class="s-text lg">${e(v || 'Không có kiến nghị')}</p></div>`).join('')}
          </div>
          <p class="s-end">Cảm ơn sự theo dõi của Quý Lãnh đạo và đồng nghiệp</p>
        </div>`;
      break;
  }
  document.getElementById('slide-stage').innerHTML = `<div class="slide-anim">${html}</div>`;
}
