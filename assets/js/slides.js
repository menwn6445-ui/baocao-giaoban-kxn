/* =========================================================================
   VIEW: TRÌNH CHIẾU GIAO BAN – theo mẫu PowerPoint "template_BVNHN"
   Khung 1920×1080 (16:9), tự co giãn theo màn hình.
   Slide bìa  → nền slide-cover.jpg (logo + ảnh toà nhà, dải xanh)
   Slide nội dung → nền slide-content.jpg (logo góc trái, chân trang xanh)
   Slide kết  → nền slide-end.jpg ("XIN TRÂN TRỌNG CẢM ƠN")
   ========================================================================= */
const SLIDE_TITLES = ['Trang bìa', 'Tổng quan', 'Hành chính', 'Mẫu ngoại viện', 'Nội kiểm – Hạ tầng', 'Kho máu', 'Mùa dịch', 'Số lượng XN', 'Ca bệnh đặc biệt', 'Cảm ơn'];
let slideList = [];   // danh sách slide thực tế (ca bệnh đặc biệt: mỗi ca 1 hoặc nhiều slide)
const slideCount = () => slideList.length || SLIDE_TITLES.length;
let currentSlideIndex = 0;
let slidesOpen = false;
let slideCaseSrc = 'all';  // lọc ca bệnh đặc biệt theo nhãn nguồn

function initSlides() {
  /* Font slide tải xong mới đo chia trang chính xác → đo lại */
  if (document.fonts) {
    Promise.all(['400', '600', '700', '800'].map(w => document.fonts.load(`${w} 28px "Aptos Narrow"`))).catch(() => {}).then(() => {
      slideListCache.sig = '';
      if (slidesOpen) renderSlide();
    });
    document.fonts.addEventListener?.('loadingdone', () => { slideListCache.sig = ''; if (slidesOpen) renderSlide(); });
  }
  document.getElementById('btn-fullscreen').addEventListener('click', toggleFullscreen);
  document.getElementById('btn-weekend').addEventListener('click', () => {
    slideWeekend = { date: currentDate, on: !weekendOn() };
    slideListCache.sig = '';
    currentSlideIndex = 0;
    renderSlide();
  });
  document.getElementById('btn-exit-slides').addEventListener('click', exitSlides);
  document.getElementById('slide-prev').addEventListener('click', prevSlide);
  document.getElementById('slide-next').addEventListener('click', nextSlide);
  document.getElementById('slide-indicators').addEventListener('click', e => {
    const b = e.target.closest('[data-slide]');
    if (b) goToSlide(Number(b.dataset.slide));
  });
  document.getElementById('slide-stage').addEventListener('click', e => {
    const f = e.target.closest('[data-slide-src]');
    if (f) { slideCaseSrc = f.dataset.slideSrc; currentSlideIndex = Math.max(0, buildSlideList(getCurrentReport()).findIndex(x => x.key === 8)); renderSlide(); return; }
    if (e.target.closest('button, a')) return;
    const r = e.currentTarget.getBoundingClientRect();
    (e.clientX - r.left > r.width / 3 ? nextSlide : prevSlide)();
  });
  document.addEventListener('keydown', e => {
    if (!slidesOpen) return;
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); nextSlide(); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); prevSlide(); }
    else if (e.key === 'Home') goToSlide(0);
    else if (e.key === 'End') goToSlide(slideCount() - 1);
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

function nextSlide() { if (currentSlideIndex < slideCount() - 1) { currentSlideIndex++; renderSlide(); } }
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
  const dateVN = formatDateVN(currentDate);
  const e = escapeHtml;
  const canvas = document.getElementById('slide-canvas');

  slideList = buildSlideList(rep);
  currentSlideIndex = Math.max(0, Math.min(currentSlideIndex, slideList.length - 1));
  const cur = slideList[currentSlideIndex];
  document.getElementById('slide-header-date').textContent = `Giao ban ${weekdayVN(currentDate)}, ${dateVN}`;
  document.getElementById('slide-counter').textContent = `${currentSlideIndex + 1} / ${slideList.length}`;
  document.getElementById('slide-indicators').innerHTML = slideList.map((t, i) =>
    `<button class="sdot ${i === currentSlideIndex ? 'on' : ''}" data-slide="${i}" title="${i + 1}. ${e(t.label)}"></button>`).join('');
  document.getElementById('slide-prev').disabled = currentSlideIndex === 0;
  document.getElementById('slide-next').disabled = currentSlideIndex === slideList.length - 1;

  const { bg, html } = cur.html ? { bg: cur.bg || 'bg-content', html: cur.html } : slideContent(cur);
  const wk = weekendDays(currentDate), on = weekendOn(), wb = document.getElementById('btn-weekend');
  if (wb) {
    wb.hidden = !wk;
    wb.textContent = on ? '📄 Xem riêng ngày này' : `📅 Gộp ${wk ? dayShort(wk[0]) + ' – ' + dayShort(wk[2]) : 'cuối tuần'}`;
  }
  if (on) document.getElementById('slide-header-date').textContent = `Giao ban cuối tuần ${dayShort(wk[0])} – ${dayShort(wk[2])}/${wk[2].slice(0, 4)}`;
  canvas.className = `slide-canvas ${bg}`;
  canvas.innerHTML = `<div class="slide-anim">${html}</div>`;
}

/* Nội dung 1 slide (chưa chia trang) */
function slideContent(cur) {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  const dateVN = formatDateVN(currentDate);
  const e = escapeHtml;
  const leader = leaderName(rep);
  const others = rep.tab1.staff.filter((s, i) => hasText(s) && i !== rep.tab1.leader);
  const txt = (x, fb) => e(hasText(x) ? x : fb);
  let bg = 'bg-content';
  let html = '';

  switch (cur.key) {
    case 0:
      bg = 'bg-cover';
      html = `
        <div class="hn-cover-title">BÁO CÁO GIAO BAN HÀNG NGÀY</div>
        <div class="hn-cover-sub">KHOA XÉT NGHIỆM · ${weekdayVN(currentDate).toUpperCase()}, ${dateVN}</div>
        <div class="hn-cover-meta">
          <div><span>Trưởng tua trực</span><b>${txt(leader, 'Chưa cập nhật')}</b></div>
          <div><span>Kíp trực</span><b class="sm">${others.length ? others.map(e).join(' · ') : 'Chưa cập nhật'}</b></div>
        </div>`;
      break;

    case 1: {
      const topDich = [...rep.tab4.dich].filter(d => num(d.duong) > 0).sort((a, b) => num(b.duong) - num(a.duong)).slice(0, 4);
      html = `${hnTitle(1, 'Tổng quan hoạt động trong ngày', dateVN)}
        <div class="hn-body">
          <div class="hn-grid hn-4">
            <div class="hn-kpi"><span>Tổng số xét nghiệm</span><b>${fmtNum(m.grandTotal)}</b><small>${m.full ? 'Trực 24h (06h – 06h)' : `Hành chính ${fmtNum(m.sumHC)} · Tua trực ${fmtNum(m.sumTT)}`}</small></div>
            <div class="hn-kpi ${m.qcViPham ? 'bad' : 'teal'}"><span>Tình hình nội kiểm</span><b>${m.qcViPham}<i>vi phạm</i></b><small>${m.devIssues.length ? m.devIssues.length + ' thiết bị cần lưu ý' : 'Thiết bị hoạt động tốt'}</small></div>
            <div class="hn-kpi ${m.extPending.length ? 'warn' : ''}"><span>Mẫu ngoại viện</span><b>${m.extIn}<i>/</i>${m.extOut}</b><small>Nhận / Gửi (mẫu)<br/>Chưa trả KQ: ${m.extPending.length}</small></div>
            <div class="hn-kpi ${m.lowBlood.length ? 'bad' : 'teal'}"><span>Tổng kho máu</span><b>${m.totalTui}<i>túi</i></b><small>${fmtNum(m.totalMl)} ml<br/>${m.lowBlood.length ? 'KHC thấp: ' + m.lowBlood.join(', ') : 'Đảm bảo cơ số KHC'}</small></div>
          </div>
          <div class="hn-grid hn-3">
            <div class="hn-card accent"><h3>Ca trực</h3><p class="hn-text">★ <b>${txt(leader, '—')}</b> (Trưởng tua)<br/>${others.map(e).join('<br/>') || '—'}</p></div>
            <div class="hn-card accent"><h3>Thiết bị cần lưu ý</h3><p class="big ${m.devIssues.length ? 'hn-warn' : 'hn-ok'}">${m.devIssues.length ? m.devIssues.length + ' thiết bị' : 'Tất cả hoạt động tốt'}</p><p class="hn-muted">${m.devIssues.map(d => e(d.name)).join('; ')}</p></div>
            <div class="hn-card accent"><h3>Mùa dịch · ${m.dichPos} ca dương tính</h3><ul class="hn-list sm">${topDich.length ? topDich.map(d => `<li><span>${e(d.name)}</span><b>${num(d.duong)}</b></li>`).join('') : '<li><span>Không ghi nhận ca dương tính</span></li>'}</ul></div>
          </div>
        </div>`;
      break;
    }

    case 2:
      html = `${hnTitle(2, 'I. Hành chính')}
        <div class="hn-body">
          <div class="hn-grid hn-2" style="flex:1">
            <div class="hn-card accent"><h3>1. Tua trực – Ghi chú điều phối</h3><p class="hn-text">${txt(rep.tab1.ghiChu, 'Không')}</p></div>
            <div class="hn-card accent"><h3>2. Văn bản đến</h3><p class="hn-text">${txt(rep.tab1.vanBan, 'Không')}</p></div>
          </div>
        </div>`;
      break;

    case 3: {
      const tbl = (rows, title) => `
        <div class="hn-card flush">
          <table class="hn-table compact">
            <thead><tr><th colspan="5">${title} · ${rows.length} mẫu · ${extPatients(rows)} BN</th></tr></thead>
            <tbody>${rows.length ? rows.map(r => `<tr>
              <td class="b">${e(r.donVi)}<div class="sm">${num(r.soMau)} mẫu · ${e(r.khoa)}</div></td>
              <td>${e(r.sid)}${hasText(r.ten) ? '<br/>' + e(r.ten) : ''}${hasText(r.chanDoan) ? `<div class="sm">${e(r.chanDoan)}</div>` : ''}</td><td>${e(r.chiDinh)}</td>
              <td class="c"><span class="hn-chip ${r.traKQ === 'Đã trả' ? 'ok' : 'warn'}">${e(r.traKQ)}</span></td>
              <td class="sm">${e(r.nguoiTra || '—')}<br/>${e(r.kenh)}</td></tr>`).join('')
              : '<tr><td colspan="5" class="c sm">Không có</td></tr>'}</tbody>
          </table>
        </div>`;
      html = `${hnTitle(3, 'II. Mẫu ngoại viện', `Nhận ${m.extIn} · Gửi ${m.extOut}`)}
        <div class="hn-body">
          ${tbl(rep.tab2.nhanNgoai, 'Nhận mẫu về')}
          ${guiSlideTable(rep, m)}
        </div>`;
      break;
    }

    case 4:
      html = `${hnTitle(4, 'III. Báo cáo nhanh tình hình QLCL – Nội kiểm', `<span class="hn-chip ${m.qcViPham ? 'bad' : 'ok'}">${m.qcViPham ? m.qcViPham + ' máy có vi phạm' : 'Không có vi phạm'}</span>`)}
        <div class="hn-body">
          <div class="hn-card flush">
            <table class="hn-table compact qct">
              <thead><tr><th>Tổ</th><th>Thiết bị / Hệ thống</th><th class="c">Tình trạng TTB</th><th>Mô tả vi phạm</th><th>Nhận định</th></tr></thead>
              <tbody>${LAB_TEAMS.map(t => rep.tab3.devices.filter(d => d.team === t.id && !isBlankDevice(d))).flat().map(d => `<tr class="${devHasVP(d) ? 'vp' : ''}">
                <td class="sm b">${e(TEAM_BY_ID[d.team]?.short || '')}</td><td><b>${e(d.name)}</b></td>
                <td class="c"><span class="hn-chip ${chipTone(d.ttb, 'Hoạt động tốt', 'Hỏng / Tạm dừng')}">${e(d.ttb)}</span></td>
                <td class="sm ${devHasVP(d) ? 'b low' : ''}">${isNone(d.moTa) ? 'Không' : e(d.moTa)}</td><td class="sm">${e(d.nhanDinh || '')}</td></tr>`).join('')}</tbody>
            </table>
          </div>
          ${isNone(rep.tab3.haTang) ? '' : `<div class="hn-card accent"><h3>Hạ tầng / CNTT</h3><p class="hn-text">${txt(rep.tab3.haTang, 'Không')}</p></div>`}
        </div>`;
      break;

    case 5:
      html = `${hnTitle(5, 'III. QLCL – Kho máu', `${m.totalTui} túi · ${fmtNum(m.totalMl)} ml`)}
        <div class="hn-body">
          <div class="hn-grid hn-split2" style="flex:1;min-height:0">
            <div class="hn-card flush">
              <table class="hn-table tiny">
                <thead><tr><th>Chế phẩm</th><th class="c">Nhóm</th>${BLOOD_VOLUMES.map(v => `<th class="c">${v}</th>`).join('')}<th class="c hl">Túi</th><th class="c hl">ml</th></tr></thead>
                <tbody>${BLOOD_PRODUCTS.map(p => BLOOD_ABO.map((g, gi) => { const b = bloodRow(rep, p.id, g); const low = p.id === 'KHC' && m.lowBlood.includes(g); return `<tr class="${gi === 0 ? 'grp' : ''}">
                  ${gi === 0 ? `<td rowspan="4" class="b">${p.short}</td>` : ''}<td class="c b">${g}</td>${BLOOD_VOLUMES.map(v => `<td class="c">${num(b.row[v]) || ''}</td>`).join('')}
                  <td class="c hl ${low ? 'low' : ''}">${b.tui}</td><td class="c hl">${fmtNum(b.ml)}</td></tr>`; }).join('')).join('')}</tbody>
                <tfoot><tr><td colspan="2">TỔNG KHO MÁU</td>${BLOOD_VOLUMES.map(v => `<td class="c">${m.volTotals[v]}</td>`).join('')}<td class="c">${m.totalTui}</td><td class="c">${fmtNum(m.totalMl)}</td></tr></tfoot>
              </table>
            </div>
            <div class="hn-col">
              ${BLOOD_PRODUCTS.map(p => `<div class="hn-mini"><span>${p.name}</span><b>${m.byProduct[p.id].tui} túi</b><em>${fmtNum(m.byProduct[p.id].ml)} ml</em></div>`).join('')}
              <div class="hn-card accent warnbox"><h3>Cảnh báo HC – SP &amp; Dự trù</h3>
                <p class="hn-text sm">• <b>Dự trù lĩnh bổ sung:</b> ${txt(rep.tab3.duTruMau, 'Không')}</p>
                <p class="hn-text sm">• <b>Hóa chất / vật tư sắp hết, cận hạn:</b> ${txt(rep.tab3.hoaChat, 'Không')}</p></div>
            </div>
          </div>
        </div>`;
      break;

    case 6: {
      const rows = rep.tab4.dich.filter(d => hasText(d.name));
      const maxT = Math.max(1, ...rows.map(d => num(d.duong) + num(d.am)));
      html = `${hnTitle(6, 'IV.1 Mùa dịch', `<span class="hn-chip bad">${m.dichPos} dương tính / ${m.dichTested} XN</span>`)}
        <div class="hn-body">
          <div class="hn-card">
            <div class="hn-legend"><span><i style="background:#e11d48"></i>Dương tính</span><span><i style="background:#cfe3f0"></i>Âm tính</span></div>
            ${rows.map(d => { const t = num(d.duong) + num(d.am); return `
              <div class="hn-stack"><span class="lbl">${e(d.name)}</span>
                <div class="trk"><i class="pos" style="width:${(num(d.duong) / maxT) * 100}%"></i><i class="neg" style="width:${(num(d.am) / maxT) * 100}%"></i></div>
                <b>${num(d.duong)}<em> / ${t}</em></b><span class="pct">${t ? fmtPct((num(d.duong) / t) * 100) : '—'}</span></div>`; }).join('')}
          </div>
        </div>`;
      break;
    }

    case 7:
      html = `${hnTitle(7, 'IV.2 Số lượng xét nghiệm', `Tổng: ${fmtNum(m.grandTotal)}`)}
        <div class="hn-body">
          <div class="hn-card flush">
            <table class="hn-table compact xnt">
              <thead><tr><th>Tổ chuyên môn</th><th>Phân nhóm chi tiết</th>${m.full ? `<th class="c">${XN_24_LABEL}</th>` : `<th class="c">Hành chính<br/><small>06h–16h30</small></th><th class="c">Tua trực<br/><small>16h30–06h</small></th><th class="c">Cộng nhóm</th>`}<th class="c hl">Cộng tổ</th></tr></thead>
              <tbody>${LAB_TEAMS.map(t => { const rows = teamRows(rep, t.id); return rows.map((x, ri) => { const r = x; return `<tr class="${ri === 0 ? 'grp' : ''}">
                ${ri === 0 ? `<td rowspan="${rows.length}" class="b"><i class="dot" style="background:${t.color}"></i>${t.name}</td>` : ''}
                ${x.count ? `<td class="sm">${e(r.label)}</td>` : `<td class="sm xn-child">+ ${e(r.label)} <em>(chỉ hiển thị)</em></td>`}
                ${m.full ? `<td class="c">${fmtNum(x.full)}</td>` : `<td class="c">${fmtNum(x.hc)}</td><td class="c">${fmtNum(x.tt)}</td><td class="c b">${x.count ? fmtNum(xnRowTotal(rep, x)) : '<span class="cs-muted">—</span>'}</td>`}
                ${ri === 0 ? `<td rowspan="${rows.length}" class="c hl xl">${fmtNum(m.teamTotals[t.id].total)}</td>` : ''}</tr>`; }).join(''); }).join('')}</tbody>
              <tfoot><tr><td colspan="2">TỔNG SẢN LƯỢNG TOÀN KHOA</td>${m.full ? '' : `<td class="c">${fmtNum(m.sumHC)}</td><td class="c">${fmtNum(m.sumTT)}</td>`}<td class="c">${fmtNum(m.grandTotal)}</td>${m.full ? '' : ''}<td class="c">${fmtNum(m.grandTotal)}</td></tr></tfoot>
            </table>
          </div>
        </div>`;
      break;

    case 8: {
      const all = rep.tab5;
      html = `${hnTitle(8, 'IV.3 Ca bệnh đặc biệt', caseFilterHtml(rep) || `<span class="hn-chip solid">0 ca</span>`)}
        <div class="hn-body"><div class="hn-card hn-empty">${all.length ? 'Không có ca thuộc nhãn này.' : 'Không có ca bệnh đặc biệt trong ngày.'}</div></div>`;
      break;
    }

    case 9:
      bg = 'bg-end';
      html = `<div class="hn-end-date">Giao ban Khoa Xét nghiệm · ${weekdayVN(currentDate)}, ${dateVN}</div>`;
      break;
  }
  return { bg, html };
}


/* II.2 Gửi mẫu đi – bảng slide theo nhóm */
function guiSlideTable(rep, m) {
  const e = escapeHtml, g = rep.tab2.guiNhom || {};
  const body = GUI_GROUPS.map(G => {
    const rows = g[G.id] || [], t = m.guiTotals[G.id];
    if (!rows.length) return '';
    return rows.map((r, i) => `<tr>${i === 0 ? `<td class="b" rowspan="${rows.length}">${e(G.short)}<div class="sm">${t.sl} mẫu · chờ ${t.cho}</div></td>` : ''}<td>${e(r.ten || '—')}${hasText(r.ghiChu) ? `<div class="sm">${e(r.ghiChu)}</div>` : ''}</td><td class="c">${num(r.sl)}</td><td class="c">${Math.min(num(r.daTra), num(r.sl))}</td><td class="c">${guiCho(r) ? `<span class="hn-chip warn">${guiCho(r)}</span>` : '<span class="hn-chip ok">Đủ</span>'}</td></tr>`).join('');
  }).join('');
  return `<div class="hn-card flush"><table class="hn-table compact">
    <thead><tr><th colspan="5">Gửi mẫu đi · ${m.extOut} mẫu · đã trả ${m.extOut - m.extOutCho} · còn chờ ${m.extOutCho}</th></tr>
    <tr><th style="width:20%">Nơi gửi</th><th>Tên xét nghiệm</th><th class="c" style="width:11%">Số lượng</th><th class="c" style="width:11%">Đã trả</th><th class="c" style="width:12%">Còn chờ</th></tr></thead>
    <tbody>${body || '<tr><td colspan="5" class="c sm">Không có</td></tr>'}</tbody></table></div>`;
}

/* =========================================================================
   SLIDE CA BỆNH ĐẶC BIỆT – mỗi ca hiển thị đầy đủ, ca dài tự sang slide sau
   - Thông tin các tổ: gạch đầu dòng, mỗi dòng nhập = 1 ý, sắp theo mốc giờ
     (giờ 00h–05h59 tính sau 23h59 vì khung thống kê 06h–06h)
   - Truyền máu: đầy đủ dự trù / phát / chế phẩm / XN trước – sau truyền
   ========================================================================= */
function caseTimeKey(line) {
  const m = line.match(/^(?:(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s*[-–,]?\s*)?(\d{1,2})\s*[hH:gG]\s*(\d{2})?(?![\d\/])/);
  if (!m) return null;
  const h = Number(m[2]), mi = Number(m[3] || 0);
  if (h > 23 || mi > 59) return null;
  return { key: (h < 6 ? h + 24 : h) * 60 + mi, label: m[0].trim(), rest: line.slice(m[0].length).replace(/^\s*[:\-–.,]\s*/, '') };
}
function caseItems(text) {
  const lines = String(text || '').split(/\r?\n+/).map(x => x.trim().replace(/^(?:[-•*+–]|\d{1,2}[.)])\s+/, '')).filter(Boolean);
  const items = lines.map((l, i) => ({ l, i, t: caseTimeKey(l) }));
  const timed = items.filter(x => x.t).sort((a, b) => a.t.key - b.t.key || a.i - b.i);
  const plain = items.filter(x => !x.t);
  return [...timed, ...plain].map(x => x.t
    ? `<li><b class="cs-time">${escapeHtml(x.t.label)}</b> ${escapeHtml(x.t.rest)}</li>`
    : `<li>${escapeHtml(x.l)}</li>`);
}
function caseHeadHtml(c, pg) {
  const e = escapeHtml;
  return `<div class="cs-head">
    <div class="cs-name">${c.nguon ? `<span class="cs-src">${e(caseSourceLabel(c.nguon))}</span>` : ''}${e(c.ten || 'Chưa ghi tên')}<span class="cs-sid">SID: ${e(c.sid || '—')}</span>${c.ngaySinh ? `<span class="cs-sid">NS: ${formatDateVN(c.ngaySinh)}</span>` : ''}
      <span class="cs-no">Ca ${pg.n}/${pg.total}${pg.pages > 1 ? ` · trang ${pg.p}/${pg.pages}${pg.p > 1 ? ' (tiếp)' : ''}` : ''}</span></div>
    <div class="cs-meta">Khoa: <b>${e(c.khoa || '—')}</b> &nbsp;·&nbsp; Chẩn đoán: <b>${e(c.chanDoan || '—')}</b>${c.ngungTD ? ' <span class="hn-chip">Ngừng theo dõi</span>' : ''}</div>
  </div>`;
}
function caseFilterHtml(rep) {
  const all = rep.tab5;
  if (!all.length) return '';
  const cnt = id => all.filter(c => c.nguon === id).length;
  return `<div class="cs-filter">
    <button data-slide-src="all" class="${slideCaseSrc === 'all' ? 'on' : ''}">Tất cả (${all.length})</button>
    ${CASE_SOURCES.map(x => `<button data-slide-src="${escapeHtml(x.id)}" class="${slideCaseSrc === x.id ? 'on' : ''}" title="${escapeHtml(x.desc)}">${escapeHtml(x.label)} (${cnt(x.id)})</button>`).join('')}
  </div>`;
}
/* 1 ca bệnh: tiêu đề Khoa – SID – Tên – Chẩn đoán; bảng Tổ | KQ ngày gần nhất | Ca tua trực báo cáo (dài thì tự sang slide sau) */
/* Các ngày gần nhất (tối đa n, gồm ngày D) có ca này – để theo dõi diễn tiến qua các ngày */
function caseOnDay(d, key, D, c) { return d === D ? c : (reportsDB[d]?.tab5 || []).find(x => x && caseKey(x) === key) || null; }
function caseTimelineDays(D, c, n = 3) {
  const key = caseKey(c);
  if (!key) return [D];
  return [...Object.keys(reportsDB).filter(d => d < D && caseOnDay(d, key, D, c)).sort().slice(-(n - 1)), D];
}
function caseSlideHtml(c, n, total, filter, D = currentDate, dayLabel = '') {
  const e = escapeHtml, key = caseKey(c);
  const days = caseTimelineDays(D, c);
  const at = days.map(d => caseOnDay(d, key, D, c));
  const list = text => { const it = caseItems(text); return it.length ? `<ul class="cs-ul">${it.join('')}</ul>` : ''; };
  const dash = '<span class="cs-muted">—</span>';
  const cells = vals => vals.map((v, i) => `<td class="${i === vals.length - 1 ? 'today' : ''}">${v || dash}</td>`).join('');
  const has = vals => vals.some(v => v);
  let rows = '';
  LAB_TEAMS.forEach(t => {
    const txt = at.map(x => (x && hasText(x[t.id]) ? list(String(x[t.id])) : ''));
    const names = [...new Set(at.flatMap(x => (x ? caseXn(x, t.id).map(y => y.ten) : [])).filter(hasText))];
    const xnRows = names.map(nm => {
      const vals = at.map(x => { const y = x ? caseXn(x, t.id).find(z => z.ten === nm) : null; return y && hasText(y.kq) ? `<b>${e(y.kq)}</b>` : ''; });
      return has(vals) || caseXn(c, t.id).some(z => z.ten === nm) ? `<tr class="cs-xnrow"><td class="xnl">${e(nm)}</td>${cells(vals)}</tr>` : '';
    }).join('');
    if (has(txt)) rows += `<tr class="cs-team-row"><td class="b">${e(t.short)}</td>${cells(txt)}</tr>`;
    else if (xnRows) rows += `<tr class="cs-teamhead"><td class="b" colspan="${days.length + 1}">${e(t.short)}</td></tr>`;
    rows += xnRows;
    if (t.id === 'hhtm') {
      const tm = at.map(x => (x && x.truyenMau && hasText(tmSummary(x)) ? e(tmSummary(x)) : ''));
      if (has(tm)) rows += `<tr><td class="b">+ Truyền máu</td>${cells(tm)}</tr>`;
    }
    if (t.id === 'vs') (c.nc || []).forEach(x => {
      if (x.daTra && x.traNgay && x.traNgay < D) return;
      const st = ncStatus(x, D), tone = { tra: 'ok', co: 'ok', qua: 'bad', td: 'warn' }[st.cls];
      const vals = days.map((d, i) => {
        const tt = hasText((x.tt || {})[d]) ? e(x.tt[d]) : '';
        if (i < days.length - 1) return tt;
        return `${tt ? `<div>${tt}</div>` : ''}${hasText(x.kq) ? `<div><b>KQ:</b> ${e(x.kq)}</div>` : ''}<span class="hn-chip ${tone}">${e(st.label)}</span>`;
      });
      rows += `<tr><td class="b">+ ${e(NC_TYPES[x.loai])}<div class="sm">${e(ncTitle(x).replace(NC_TYPES[x.loai], '').trim())}</div></td>${cells(vals)}</tr>`;
    });
  });
  const w1 = 18, wd = (100 - w1) / days.length;
  return `${hnTitle(8, 'IV.3 Ca bệnh đặc biệt' + (dayLabel ? ' · ' + dayLabel : ''), filter)}
    <div class="hn-body">
      ${caseHeadHtml(c, { n, total, p: 1, pages: 1 })}
      <div class="hn-card flush"><table class="hn-table compact cs-table cs-tl">
        <thead><tr><th style="width:${w1}%">Tổ / Tên XN</th>${days.map((d, i) => `<th style="width:${wd}%" class="${i === days.length - 1 ? 'today' : ''}">${dayShort(d)}${i === days.length - 1 ? ' <small>(ngày báo cáo)</small>' : ''}</th>`).join('')}</tr></thead>
        <tbody>${rows || `<tr><td colspan="${days.length + 1}" class="c">Chưa có thông tin các tổ</td></tr>`}</tbody>
      </table></div>
    </div>`;
}
let slideListCache = { sig: '', list: [] };
function buildSlideList(rep) {
  const wk = weekendOn() ? weekendDays(currentDate) : null;
  const sig = JSON.stringify([currentDate, slideCaseSrc, wk, wk ? wk.map(d => reportsDB[d] || null) : rep, rep.tab5.map(c => caseTimelineDays(currentDate, c).map(d => caseOnDay(d, caseKey(c), currentDate, c)))]);
  if (slideListCache.sig === sig) return slideListCache.list;
  if (wk) { slideListCache = { sig, list: weekendSlideList(wk) }; return slideListCache.list; }
  const list = [];
  SLIDE_TITLES.forEach((label, key) => {
    if (key === 0 || key === SLIDE_TITLES.length - 1) { list.push({ key, label }); return; }
    if (key !== 8) {
      const pages = paginateSlide(slideContent({ key }).html);
      pages.forEach((html, p) => list.push({ key, label: label + (pages.length > 1 ? ` – trang ${p + 1}` : ''), html }));
      return;
    }
    const cs = sortCasesByKhoa(slideCaseSrc === 'all' ? rep.tab5 : rep.tab5.filter(c => c.nguon === slideCaseSrc));
    if (!cs.length) { list.push({ key, label }); return; }
    cs.forEach((c, i) => {
      const pages = paginateSlide(caseSlideHtml(c, i + 1, cs.length, caseFilterHtml(rep)));
      pages.forEach((html, p) => list.push({ key, label: `Ca bệnh ${i + 1}/${cs.length}${pages.length > 1 ? ` – trang ${p + 1}` : ''}`, html }));
    });
  });
  slideListCache = { sig, list };
  return list;
}

/* =========================================================================
   TỰ CHIA TRANG CHO MỌI SLIDE: nội dung tràn khung → tách sang slide tiếp
   - Bảng: tách theo dòng (giữ tiêu đề cột, không cắt ngang nhóm có rowspan)
   - Lưới thẻ: tách theo thẻ; thẻ chữ dài: tách theo dòng / cụm từ
   ========================================================================= */
function slideMeasureCanvas() {
  let c = document.getElementById('slide-measure');
  if (!c) {
    c = document.createElement('div');
    c.id = 'slide-measure';
    c.className = 'slide-canvas bg-content';
    c.style.cssText = 'left:-30000px;top:0;transform:none;visibility:hidden;position:fixed;background-image:none;box-shadow:none';
    document.body.appendChild(c);
  }
  return c;
}
function slideOverflows(body) {
  if (body.scrollHeight > body.clientHeight + 2) return true;
  const bottom = body.getBoundingClientRect().bottom + 2;
  for (const el of body.querySelectorAll('*')) {
    if (el.getBoundingClientRect().bottom > bottom) return true;
    if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== 'visible' && el.clientHeight > 0) return true;
  }
  return false;
}
/* Chữ dài trong thẻ → các đoạn nhỏ để tách trang */
function segmentTexts(root) {
  root.querySelectorAll('.hn-text').forEach(p => {
    if (p.querySelector('.hn-seg, .hn-word')) return;
    const parts = p.innerHTML.split(/<br\s*\/?>|\n/i);
    if (parts.length > 1) { p.innerHTML = parts.map(x => `<span class="hn-seg">${x || '&nbsp;'}</span>`).join(''); return; }
    if (p.textContent.length > 120 && !p.children.length) {
      const w = p.textContent.split(/\s+/), out = [];
      for (let i = 0; i < w.length; i += 10) out.push(`<span class="hn-word">${escapeHtml(w.slice(i, i + 10).join(' '))} </span>`);
      p.innerHTML = out.join('');
    }
  });
}
/* Các đơn vị có thể tách của 1 khối: mảng các nhóm node */
function splitUnits(node) {
  if (node.matches('.hn-grid, .hn-col')) return node.children.length > 1 ? [...node.children].map(x => [x]) : null;
  const tb = node.querySelector('tbody');
  if (tb && tb.rows.length > 1) {
    const rows = [...tb.rows], groups = [];
    for (let i = 0; i < rows.length;) {
      const span = Math.max(1, ...[...rows[i].cells].map(c => c.rowSpan || 1));
      groups.push(rows.slice(i, i + span)); i += span;
    }
    return groups.length > 1 ? groups : null;
  }
  const ul = node.querySelector('ul, ol');
  if (ul && ul.children.length > 1) return [...ul.children].map(x => [x]);
  const ps = node.querySelectorAll('.hn-text');
  if (ps.length > 1) return [...ps].map(x => [x]);
  const segs = node.querySelectorAll('.hn-seg, .hn-word');
  if (segs.length > 1) return [...segs].map(x => [x]);
  return null;
}
/* Tách khối thành [k đơn vị đầu, phần còn lại] */
function splitBlock(node, units, k) {
  units.forEach((g, i) => g.forEach(n => n.setAttribute('data-u', i)));
  const head = node.cloneNode(true), rest = node.cloneNode(true);
  units.forEach(g => g.forEach(n => n.removeAttribute('data-u')));
  head.querySelectorAll('[data-u]').forEach(n => { if (Number(n.dataset.u) >= k) n.remove(); else n.removeAttribute('data-u'); });
  rest.querySelectorAll('[data-u]').forEach(n => { if (Number(n.dataset.u) < k) n.remove(); else n.removeAttribute('data-u'); });
  head.querySelectorAll('tfoot').forEach(t => t.remove());   // dòng tổng chỉ ở phần cuối
  rest.classList.add('hn-cont');
  return [head, rest];
}
function paginateSlide(html) {
  const M = slideMeasureCanvas();
  M.innerHTML = html;
  let body = M.querySelector('.hn-body');
  if (!body || !slideOverflows(body)) { M.innerHTML = ''; return [html]; }
  /* Tràn ít: thu nhỏ nhẹ (≥ 85%) để giữ nguyên bố cục 1 slide */
  for (const sc of [0.94, 0.88, 0.85]) {
    M.innerHTML = html;
    const bd = M.querySelector('.hn-body');
    const wrap = document.createElement('div');
    wrap.className = 'hn-fit';
    wrap.style.cssText = `width:${100 / sc}%;height:${100 / sc}%;transform:scale(${sc})`;
    while (bd.firstChild) wrap.appendChild(bd.firstChild);
    bd.appendChild(wrap);
    bd.classList.add('hn-fitted');
    if (!slideOverflows(wrap)) { const out = M.innerHTML; M.innerHTML = ''; return [out]; }
  }
  M.innerHTML = html;
  body = M.querySelector('.hn-body');
  const titleHtml = M.querySelector('.hn-title')?.outerHTML || '';
  segmentTexts(body);
  const queue = [...body.children];
  M.innerHTML = `${titleHtml}<div class="hn-body hn-flow"></div>`;
  const flow = M.querySelector('.hn-flow');
  const fits = () => flow.scrollHeight <= flow.clientHeight + 1;
  const pages = [];
  const flush = () => { if (flow.children.length) pages.push(flow.innerHTML); flow.innerHTML = ''; };
  let guard = 0;
  while (queue.length && guard++ < 500) {
    const b = queue.shift();
    flow.appendChild(b);
    if (fits()) continue;
    b.remove();
    const units = splitUnits(b);
    if (units) {
      let best = null;
      for (let k = 1; k < units.length; k++) {
        const [head, rest] = splitBlock(b, units, k);
        flow.appendChild(head);
        const ok = fits();
        head.remove();
        if (!ok) break;
        best = [head, rest];
      }
      if (best) { flow.appendChild(best[0]); queue.unshift(best[1]); flush(); continue; }
      if (b.matches('.hn-grid, .hn-col')) { queue.unshift(...[...b.children]); continue; }   // từng thẻ riêng, tận dụng chỗ trống
      if (flow.children.length) { flush(); queue.unshift(b); continue; }
      const [head, rest] = splitBlock(b, units, 1);                                         // 1 đơn vị quá lớn
      flow.appendChild(head); queue.unshift(rest); flush(); continue;
    }
    if (flow.children.length) { flush(); queue.unshift(b); continue; }
    flow.appendChild(b); flush();   // không tách được: đặt nguyên
  }
  flush();
  M.innerHTML = '';
  if (pages.length <= 1) return [html];
  return pages.map((body, i) => titleHtml.replace(/(<\/small>)/, ` · TRANG ${i + 1}/${pages.length}$1`) + `<div class="hn-body hn-flow">${body}</div>`);
}


/* =========================================================================
   GỘP CUỐI TUẦN: Thứ Sáu – Thứ Bảy – Chủ nhật → mỗi slide là bảng các ngày
   - Ngày đang chiếu là T6 / T7 / CN: tự gộp (bấm nút để xem riêng ngày)
   - Thứ Hai: bấm nút “Gộp T6 – CN” để xem cuối tuần vừa qua
   ========================================================================= */
let slideWeekend = null;   // { date, on } – lựa chọn của người dùng cho ngày đang chiếu
const dowOf = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };
function weekendDays(date) {
  const back = { 5: 0, 6: 1, 0: 2, 1: 3 }[dowOf(date)];
  if (back === undefined) return null;
  const fri = shiftDate(date, -back);
  return [fri, shiftDate(fri, 1), shiftDate(fri, 2)];
}
function weekendOn() {
  if (!weekendDays(currentDate)) return false;
  if (slideWeekend && slideWeekend.date === currentDate) return slideWeekend.on;
  return dowOf(currentDate) !== 1;   // T6, T7, CN: mặc định gộp; Thứ Hai: mặc định xem riêng
}
const DOW_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const dayShort = iso => `${DOW_SHORT[dowOf(iso)]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function weekendSlideList(days) {
  const e = escapeHtml;
  const W = days.map(d => { const rep = reportsDB[d] && reportHasData(reportsDB[d]) ? reportsDB[d] : null; return { d, rep, m: rep ? computeMetrics(rep) : null }; });
  const range = `${dayShort(days[0])} – ${dayShort(days[2])}/${days[2].slice(0, 4)}`;
  const dash = '<span class="cs-muted">—</span>';
  const head = (first, total = true) => `<thead><tr>${first}${W.map(w => `<th class="c">${dayShort(w.d)}${w.rep ? '' : '<br/><small>chưa có BC</small>'}</th>`).join('')}${total ? '<th class="c hl">Cộng</th>' : ''}</tr></thead>`;
  const numRow = (label, f, { sum = true, cls = '' } = {}) => {
    const vals = W.map(w => (w.m ? f(w) : null));
    const tot = vals.reduce((a, v) => a + (v || 0), 0);
    return `<tr class="${cls}"><td class="b">${label}</td>${vals.map(v => `<td class="c">${v === null ? dash : fmtNum(v)}</td>`).join('')}${sum ? `<td class="c hl b">${fmtNum(tot)}</td>` : '<td class="c hl">—</td>'}</tr>`;
  };
  const list = [];
  const push = (key, label, html, bg) => {
    if (bg) { list.push({ key, label, html, bg }); return; }
    const pages = paginateSlide(html);
    pages.forEach((h, p) => list.push({ key, label: label + (pages.length > 1 ? ` – trang ${p + 1}` : ''), html: h }));
  };
  const leaderOf = w => e(leaderName(w.rep) || '');
  const crewOf = w => w.rep.tab1.staff.filter((x, i) => hasText(x) && i !== w.rep.tab1.leader).map(e).join(', ');

  /* 0. Bìa */
  push(0, 'Trang bìa', `<div class="hn-cover-title">BÁO CÁO GIAO BAN CUỐI TUẦN</div>
    <div class="hn-cover-sub">KHOA XÉT NGHIỆM · ${weekdayVN(days[0]).toUpperCase()} ${formatDateVN(days[0]).slice(0, 5)} – ${weekdayVN(days[2]).toUpperCase()} ${formatDateVN(days[2])}</div>
    <div class="hn-cover-meta wk">${W.map(w => `<div><span>${dayShort(w.d)} – Trưởng tua</span><b>${w.rep ? (leaderOf(w) || 'Chưa cập nhật') : 'Chưa có báo cáo'}</b></div>`).join('')}</div>`, 'bg-cover');

  /* 1. Tổng quan */
  push(1, 'Tổng quan', `${hnTitle(1, 'Tổng quan cuối tuần', range)}
    <div class="hn-body"><div class="hn-card flush"><table class="hn-table wk">
      ${head('<th>Chỉ số</th>')}
      <tbody>
        ${numRow('Tổng số xét nghiệm', w => w.m.grandTotal, { cls: 'em' })}
        ${numRow('Máy vi phạm nội kiểm', w => w.m.qcViPham)}
        ${numRow('Thiết bị cần lưu ý', w => w.m.devIssues.length, { sum: false })}
        ${numRow('Mẫu ngoại viện nhận về (mẫu)', w => w.m.extIn)}
        ${numRow('Mẫu gửi đi (mẫu)', w => w.m.extOut)}
        ${numRow('Gửi đi còn chờ KQ', w => w.m.extOutCho, { sum: false })}
        ${numRow('Kho máu cuối ngày (túi)', w => w.m.totalTui, { sum: false })}
        ${numRow('Mùa dịch: ca dương tính', w => w.m.dichPos)}
        ${numRow('Ca bệnh đặc biệt', w => w.rep.tab5.filter(c => caseKey(c)).length, { sum: false })}
      </tbody></table></div></div>`);

  /* 2. Hành chính */
  push(2, 'Hành chính', `${hnTitle(2, 'I. Hành chính – Tua trực', range)}
    <div class="hn-body"><div class="hn-card flush"><table class="hn-table wk txt">
      <thead><tr><th style="width:14%">Ngày</th><th style="width:30%">Kíp trực</th><th>Ghi chú điều phối</th><th style="width:24%">Văn bản đến</th></tr></thead>
      <tbody>${W.map(w => `<tr><td class="b">${dayShort(w.d)}</td>${w.rep
        ? `<td>★ <b>${leaderOf(w) || '—'}</b>${crewOf(w) ? '<br/>' + crewOf(w) : ''}</td><td>${e(w.rep.tab1.ghiChu || 'Không')}</td><td>${e(w.rep.tab1.vanBan || 'Không')}</td>`
        : '<td colspan="3" class="cs-muted">Chưa có báo cáo</td>'}</tr>`).join('')}</tbody></table></div></div>`);

  /* 3. Mẫu ngoại viện */
  const nhanRows = W.flatMap(w => (w.rep ? w.rep.tab2.nhanNgoai : []).map(r => ({ d: w.d, r })));
  const guiRows = W.flatMap(w => (w.rep ? GUI_GROUPS.flatMap(G => ((w.rep.tab2.guiNhom || {})[G.id] || []).map(r => ({ d: w.d, G, r }))) : []));
  push(3, 'Mẫu ngoại viện', `${hnTitle(3, 'II. Mẫu ngoại viện', range)}
    <div class="hn-body">
      <div class="hn-card flush"><table class="hn-table wk">${head('<th>Chỉ số</th>')}<tbody>
        ${numRow('Nhận mẫu về (mẫu)', w => w.m.extIn)}
        ${numRow('Nhận mẫu về (BN)', w => w.m.extInBN)}
        ${GUI_GROUPS.map(G => numRow(`Gửi đi – ${e(G.short)}`, w => w.m.guiTotals[G.id].sl)).join('')}
        ${numRow('Gửi đi còn chờ KQ', w => w.m.extOutCho, { sum: false })}
      </tbody></table></div>
      ${nhanRows.length ? `<div class="hn-card flush"><table class="hn-table wk txt"><thead><tr><th colspan="5">Nhận mẫu về · ${nhanRows.length} mẫu</th></tr>
        <tr><th>Ngày</th><th>Đơn vị</th><th>SID / Họ tên</th><th>Chỉ định</th><th class="c">Trả KQ</th></tr></thead><tbody>
        ${nhanRows.map(({ d, r }) => `<tr><td class="b">${dayShort(d)}</td><td>${e(r.donVi)}</td><td>${e(r.sid)}${hasText(r.ten) ? ' – ' + e(r.ten) : ''}</td><td>${e(r.chiDinh)}</td>
          <td class="c"><span class="hn-chip ${r.traKQ === 'Đã trả' ? 'ok' : 'warn'}">${e(r.traKQ)}</span></td></tr>`).join('')}</tbody></table></div>` : ''}
      ${guiRows.length ? `<div class="hn-card flush"><table class="hn-table wk txt"><thead><tr><th colspan="6">Gửi mẫu đi</th></tr>
        <tr><th>Ngày</th><th>Nơi gửi</th><th>Tên xét nghiệm</th><th class="c">SL</th><th class="c">Đã trả</th><th class="c">Còn chờ</th></tr></thead><tbody>
        ${guiRows.map(({ d, G, r }) => `<tr><td class="b">${dayShort(d)}</td><td>${e(G.short)}</td><td>${e(r.ten || '—')}</td><td class="c">${num(r.sl)}</td><td class="c">${Math.min(num(r.daTra), num(r.sl))}</td>
          <td class="c">${guiCho(r) ? `<span class="hn-chip warn">${guiCho(r)}</span>` : '<span class="hn-chip ok">Đủ</span>'}</td></tr>`).join('')}</tbody></table></div>` : ''}
    </div>`);

  /* 4. Nội kiểm – hạ tầng */
  const devRows = W.flatMap(w => (w.m ? w.m.devIssues.map(dv => ({ d: w.d, dv })) : []));
  push(4, 'Nội kiểm – Hạ tầng', `${hnTitle(4, 'III. QLCL – Nội kiểm – Hạ tầng', range)}
    <div class="hn-body">
      <div class="hn-card flush"><table class="hn-table wk">${head('<th>Chỉ số</th>')}<tbody>
        ${numRow('Máy vi phạm nội kiểm', w => w.m.qcViPham)}
        ${numRow('Thiết bị cần lưu ý', w => w.m.devIssues.length, { sum: false })}
      </tbody></table></div>
      <div class="hn-card flush"><table class="hn-table wk txt"><thead><tr><th>Ngày</th><th>Tổ</th><th>Thiết bị</th><th class="c">Tình trạng</th><th>Mô tả vi phạm</th><th>Nhận định</th></tr></thead><tbody>
        ${devRows.length ? devRows.map(({ d, dv }) => `<tr><td class="b">${dayShort(d)}</td><td>${e(TEAM_BY_ID[dv.team]?.short || '')}</td><td class="b">${e(dv.name)}</td>
          <td class="c"><span class="hn-chip ${chipTone(dv.ttb, 'Hoạt động tốt', 'Hỏng / Tạm dừng')}">${e(dv.ttb)}</span></td><td class="${devHasVP(dv) ? 'b low' : ''}">${isNone(dv.moTa) ? 'Không' : e(dv.moTa)}</td><td>${e(dv.nhanDinh || '')}</td></tr>`).join('')
          : '<tr><td colspan="6" class="c">Cả 3 ngày: không có vi phạm nội kiểm, thiết bị hoạt động tốt</td></tr>'}</tbody></table></div>
      ${W.some(w => w.rep && !isNone(w.rep.tab3.haTang)) ? `<div class="hn-card flush"><table class="hn-table wk txt"><thead><tr><th style="width:14%">Ngày</th><th>Hạ tầng / CNTT</th></tr></thead><tbody>
        ${W.filter(w => w.rep && !isNone(w.rep.tab3.haTang)).map(w => `<tr><td class="b">${dayShort(w.d)}</td><td>${e(w.rep.tab3.haTang)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    </div>`);

  /* 5. Kho máu */
  push(5, 'Kho máu', `${hnTitle(5, 'III. QLCL – Kho máu (túi, cuối mỗi ngày)', range)}
    <div class="hn-body">
      <div class="hn-card flush"><table class="hn-table wk kho"><thead>
        <tr><th rowspan="2">Nhóm</th>${W.map((w, wi) => `<th class="c dsep" colspan="${BLOOD_PRODUCTS.length}">${dayShort(w.d)}</th>`).join('')}</tr>
        <tr>${W.map(() => BLOOD_PRODUCTS.map((p, pi) => `<th class="c ${pi === 0 ? 'dsep' : ''}">${p.short}</th>`).join('')).join('')}</tr></thead><tbody>
        ${BLOOD_ABO.map(g => `<tr><td class="b">${g}</td>${W.map(w => BLOOD_PRODUCTS.map((p, pi) => { if (!w.rep) return `<td class="c ${pi === 0 ? 'dsep' : ''}">${dash}</td>`; const b = bloodRow(w.rep, p.id, g); const low = p.id === 'KHC' && w.m.lowBlood.includes(g); return `<td class="c ${pi === 0 ? 'dsep' : ''} ${low ? 'low b' : ''}">${b.tui}</td>`; }).join('')).join('')}</tr>`).join('')}
      </tbody><tfoot><tr><td>Tổng</td>${W.map(w => `<td class="c dsep" colspan="${BLOOD_PRODUCTS.length}">${w.m ? `${w.m.totalTui} túi · ${fmtNum(w.m.totalMl)} ml` : '—'}</td>`).join('')}</tr></tfoot></table></div>
      <div class="hn-card flush"><table class="hn-table wk txt"><thead><tr><th style="width:14%">Ngày</th><th>Dự trù lĩnh bổ sung</th><th>Hóa chất / vật tư sắp hết, cận hạn</th></tr></thead><tbody>
        ${W.map(w => `<tr><td class="b">${dayShort(w.d)}</td><td>${w.rep ? e(w.rep.tab3.duTruMau || 'Không') : dash}</td><td>${w.rep ? e(w.rep.tab3.hoaChat || 'Không') : dash}</td></tr>`).join('')}</tbody></table></div>
    </div>`);

  /* 6. Mùa dịch */
  const agents = [...new Set(W.flatMap(w => (w.rep ? w.rep.tab4.dich.filter(x => hasText(x.name)).map(x => x.name) : [])))];
  const dichOf = (w, a) => (w.rep ? w.rep.tab4.dich.find(x => x.name === a) : null);
  push(6, 'Mùa dịch', `${hnTitle(6, 'IV.1 Mùa dịch – dương tính / số XN', range)}
    <div class="hn-body"><div class="hn-card flush"><table class="hn-table wk">${head('<th>Tác nhân</th>')}<tbody>
      ${agents.length ? agents.map(a => { let P = 0, T = 0; return `<tr><td class="b">${e(a)}</td>${W.map(w => { const x = dichOf(w, a); if (!x) return `<td class="c">${dash}</td>`; const p = num(x.duong), t = p + num(x.am); P += p; T += t; return `<td class="c"><b class="${p ? 'low' : ''}">${p}</b> / ${t}</td>`; }).join('')}<td class="c hl"><b>${P}</b> / ${T}${T ? ` <small>(${fmtPct((P / T) * 100)})</small>` : ''}</td></tr>`; }).join('')
        : `<tr><td colspan="${W.length + 2}" class="c">Không có số liệu mùa dịch</td></tr>`}
    </tbody></table></div></div>`);

  /* 7. Số lượng XN */
  const xnBody = LAB_TEAMS.map(t => {
    const labels = [...new Map(W.flatMap(w => (w.rep ? teamRows(w.rep, t.id).map(r => [r.label, r.count]) : []))).entries()];
    const team = numRow(`<i class="dot" style="background:${t.color}"></i>${t.name}`, w => w.m.teamTotals[t.id].total, { cls: 'grp em' });
    return team + labels.map(([l, cnt]) => numRow(cnt ? `<span class="sub">${e(l)}</span>` : `<span class="sub child">+ ${e(l)} <em>(chỉ hiển thị)</em></span>`, w => { const r = teamRows(w.rep, t.id).find(x => x.label === l); return r ? xnRowTotal(w.rep, r) : 0; }, { sum: cnt })).join('');
  }).join('');
  push(7, 'Số lượng XN', `${hnTitle(7, 'IV.2 Số lượng xét nghiệm', range)}
    <div class="hn-body"><div class="hn-card flush"><table class="hn-table wk xnw">${head('<th>Tổ / phân nhóm</th>')}<tbody>${xnBody}</tbody>
      <tfoot>${numRow('TỔNG TOÀN KHOA', w => w.m.grandTotal)}</tfoot></table></div></div>`);

  /* 8. Ca bệnh đặc biệt: theo từng ngày */
  let anyCase = false;
  W.forEach(w => {
    if (!w.rep) return;
    const cs = sortCasesByKhoa((slideCaseSrc === 'all' ? w.rep.tab5 : w.rep.tab5.filter(c => c.nguon === slideCaseSrc)).filter(c => caseKey(c)));
    cs.forEach((c, i) => {
      anyCase = true;
      const pages = paginateSlide(caseSlideHtml(c, i + 1, cs.length, caseFilterHtml(w.rep), w.d, dayShort(w.d)));
      pages.forEach((h, p) => list.push({ key: 8, label: `${dayShort(w.d)} · Ca bệnh ${i + 1}/${cs.length}${pages.length > 1 ? ` – trang ${p + 1}` : ''}`, html: h }));
    });
  });
  if (!anyCase) push(8, 'Ca bệnh đặc biệt', `${hnTitle(8, 'IV.3 Ca bệnh đặc biệt', range)}<div class="hn-body"><div class="hn-card hn-empty">Không có ca bệnh đặc biệt trong 3 ngày.</div></div>`);

  /* 9. Kết */
  push(9, 'Cảm ơn', `<div class="hn-end-date">Giao ban cuối tuần Khoa Xét nghiệm · ${range}</div>`, 'bg-end');
  return list;
}
