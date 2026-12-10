/* =========================================================================
   VIEW: TRÌNH CHIẾU GIAO BAN – theo mẫu PowerPoint "template_BVNHN"
   Khung 1920×1080 (16:9), tự co giãn theo màn hình.
   Slide bìa  → nền slide-cover.jpg (logo + ảnh toà nhà, dải xanh)
   Slide nội dung → nền slide-content.jpg (logo góc trái, chân trang xanh)
   Slide kết  → nền slide-end.jpg ("XIN TRÂN TRỌNG CẢM ƠN")
   ========================================================================= */
const SLIDE_TITLES = ['Trang bìa', 'Tổng quan', 'Ca trực', 'Mẫu lỗi', 'Mẫu ngoại viện', 'Thiết bị – Hạ tầng', 'Kho máu', 'Mùa dịch', 'Số lượng XN', 'Ca bệnh đặc biệt', 'Kiến nghị', 'Cảm ơn'];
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

  const errBad = m.errRate !== null && m.errRate > appConfig.targetErr;
  const leader = leaderName(rep);
  const others = rep.tab1.staff.filter((s, i) => hasText(s) && i !== rep.tab1.leader);
  const txt = (x, fb) => e(hasText(x) ? x : fb);
  let bg = 'bg-content';
  let html = '';

  switch (currentSlideIndex) {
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
            <div class="hn-kpi ${errBad ? 'bad' : 'teal'}"><span>Mẫu lỗi tiền phân tích</span><b>${fmtNum(m.errTotal)}</b><small>${fmtPct(m.errRate, 2)} / ${fmtNum(m.tongNhan)} mẫu nhận<br/>Ngưỡng ≤ ${fmtPct(appConfig.targetErr, 2)}</small></div>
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
      html = `${hnTitle(2, 'I. Ca trực', `<span class="hn-chip solid">${rep.tab1.staff.filter(hasText).length} người</span>`)}
        <div class="hn-body">
          <div class="hn-grid hn-4">
            ${rep.tab1.staff.map((s, i) => ({ s, i })).filter(x => hasText(x.s)).map(x => `
              <div class="hn-card ${x.i === rep.tab1.leader ? 'lead' : ''}"><span class="hn-muted">${x.i === rep.tab1.leader ? '★ Trưởng tua · Người lập' : 'Thành viên kíp trực'}</span><p class="big">${e(x.s)}</p></div>`).join('') || '<div class="hn-card hn-empty" style="grid-column:1/-1">Chưa cập nhật kíp trực</div>'}
          </div>
          <div class="hn-grid hn-2" style="flex:1">
            <div class="hn-card accent"><h3>Ghi chú điều phối tua trực</h3><p class="hn-text">${txt(rep.tab1.ghiChu, 'Không')}</p></div>
            <div class="hn-card accent"><h3>Văn bản đến / đi – Thông báo, lưu ý</h3><p class="hn-text">${txt(rep.tab1.vanBan, 'Không')}</p></div>
          </div>
        </div>`;
      break;

    case 3: {
      const maxR = Math.max(1, ...rep.tab2.reasons.map(r => num(r.n)));
      html = `${hnTitle(3, 'II.1 Mẫu lỗi tiền phân tích', `<span class="hn-chip ${errBad ? 'bad' : 'ok'}">Tỉ lệ ${fmtPct(m.errRate, 2)}</span>`)}
        <div class="hn-body">
          <div class="hn-grid hn-split" style="flex:1">
            <div class="hn-card accent">
              <div class="hn-duo"><div><span>Tổng mẫu nhận</span><b>${fmtNum(m.tongNhan)}</b></div><div><span>Mẫu trả / lỗi</span><b class="${errBad ? 'warn' : ''}">${fmtNum(m.errTotal)}</b></div></div>
              <h3 style="margin-top:10px">Lý do mẫu lỗi</h3>
              ${rep.tab2.reasons.map(r => `
                <div class="hn-bar"><div class="hn-bar-top"><span>${e(r.name || '—')}</span><b>${num(r.n)} <em>(${m.tongNhan ? fmtPct((num(r.n) / m.tongNhan) * 100, 2) : '—'})</em></b></div>
                <div class="hn-track"><i style="width:${Math.max((num(r.n) / maxR) * 100, 1.5)}%;background:var(--hn-blue)"></i></div></div>`).join('')}
              ${m.errMismatch ? `<p class="hn-bad" style="font-size:22px;font-weight:700">⚠ Tổng theo lý do (${m.reasonSum}) chưa khớp lượng mẫu trả (${m.errTotal})</p>` : ''}
            </div>
            <div class="hn-card accent"><h3>Khoa có mẫu lỗi &amp; hướng xử lý</h3><p class="hn-text">${txt(rep.tab2.loiGhiChu, 'Không có ghi chú')}</p></div>
          </div>
        </div>`;
      break;
    }

    case 4: {
      const tbl = (rows, title) => `
        <div class="hn-card flush">
          <table class="hn-table compact">
            <thead><tr><th colspan="5">${title} · ${rows.reduce((s, r) => s + num(r.soMau), 0)} mẫu</th></tr></thead>
            <tbody>${rows.length ? rows.slice(0, 4).map(r => `<tr>
              <td class="b">${e(r.donVi)}<div class="sm">${num(r.soMau)} mẫu · ${e(r.khoa)}</div></td>
              <td>${e(r.sid)}</td><td>${e(r.chiDinh)}</td>
              <td class="c"><span class="hn-chip ${r.traKQ === 'Đã trả' ? 'ok' : 'warn'}">${e(r.traKQ)}</span></td>
              <td class="sm">${e(r.nguoiTra || '—')}<br/>${e(r.kenh)}</td></tr>`).join('')
              : '<tr><td colspan="5" class="c sm">Không có</td></tr>'}</tbody>
          </table>
        </div>`;
      html = `${hnTitle(4, 'II.2 Mẫu ngoại viện', `Nhận ${m.extIn} · Gửi ${m.extOut}`)}
        <div class="hn-body">
          ${tbl(rep.tab2.nhanNgoai, 'Nhận mẫu ngoài')}
          ${tbl(rep.tab2.guiNgoai, 'Gửi mẫu ra ngoài')}
        </div>`;
      break;
    }

    case 5:
      html = `${hnTitle(5, 'III. Thiết bị – Hạ tầng / CNTT')}
        <div class="hn-body">
          <div class="hn-card flush">
            <table class="hn-table compact">
              <thead><tr><th>Tổ</th><th>Thiết bị / Hệ thống</th><th class="c">Tình trạng TTB</th><th class="c">QC</th><th>Lỗi / Xử lý</th></tr></thead>
              <tbody>${LAB_TEAMS.map(t => rep.tab3.devices.filter(d => d.team === t.id)).flat().slice(0, 8).map(d => `<tr>
                <td class="sm b">${e(TEAM_BY_ID[d.team]?.short || '')}</td><td><b>${e(d.name)}</b></td>
                <td class="c"><span class="hn-chip ${chipTone(d.ttb, 'Hoạt động tốt', 'Hỏng / Tạm dừng')}">${e(d.ttb)}</span></td>
                <td class="c"><span class="hn-chip ${chipTone(d.qc, 'Đạt', 'Không đạt')}">${e(d.qc)}</span></td>
                <td class="sm">${txt(d.loi, 'Không')}</td></tr>`).join('')}</tbody>
            </table>
          </div>
          <div class="hn-card accent"><h3>Hạ tầng / CNTT</h3><p class="hn-text">${txt(rep.tab3.haTang, 'Không')}</p></div>
        </div>`;
      break;

    case 6:
      html = `${hnTitle(6, 'III. Kho máu', `${m.totalTui} túi · ${fmtNum(m.totalMl)} ml`)}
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

    case 7: {
      const rows = rep.tab4.dich.filter(d => hasText(d.name));
      const maxT = Math.max(1, ...rows.map(d => num(d.duong) + num(d.am)));
      html = `${hnTitle(7, 'IV.1 Mùa dịch', `<span class="hn-chip bad">${m.dichPos} dương tính / ${m.dichTested} XN</span>`)}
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

    case 8:
      html = `${hnTitle(8, 'IV.2 Số lượng xét nghiệm', `Tổng: ${fmtNum(m.grandTotal)}`)}
        <div class="hn-body">
          <div class="hn-card flush">
            <table class="hn-table compact xnt">
              <thead><tr><th>Tổ chuyên môn</th><th>Phân nhóm chi tiết</th>${m.full ? `<th class="c">${XN_24_LABEL}</th>` : `<th class="c">Hành chính<br/><small>06h–16h30</small></th><th class="c">Tua trực<br/><small>16h30–06h</small></th><th class="c">Cộng nhóm</th>`}<th class="c hl">Cộng tổ</th></tr></thead>
              <tbody>${LAB_TEAMS.map(t => { const rows = teamRows(rep, t.id); return rows.map((x, ri) => { const r = x; return `<tr class="${ri === 0 ? 'grp' : ''}">
                ${ri === 0 ? `<td rowspan="${rows.length}" class="b"><i class="dot" style="background:${t.color}"></i>${t.name}</td>` : ''}
                <td class="sm">${e(r.label)}${hasText(x.note) ? ` <em>· ${e(x.note)}</em>` : ''}${x.count ? '' : ' <em>(không cộng tổng)</em>'}</td>
                ${m.full ? `<td class="c">${fmtNum(x.full)}</td>` : `<td class="c">${fmtNum(x.hc)}</td><td class="c">${fmtNum(x.tt)}</td><td class="c b">${fmtNum(xnRowTotal(rep, x))}</td>`}
                ${ri === 0 ? `<td rowspan="${rows.length}" class="c hl xl">${fmtNum(m.teamTotals[t.id].total)}</td>` : ''}</tr>`; }).join(''); }).join('')}</tbody>
              <tfoot><tr><td colspan="2">TỔNG SẢN LƯỢNG TOÀN KHOA</td>${m.full ? '' : `<td class="c">${fmtNum(m.sumHC)}</td><td class="c">${fmtNum(m.sumTT)}</td>`}<td class="c">${fmtNum(m.grandTotal)}</td>${m.full ? '' : ''}<td class="c">${fmtNum(m.grandTotal)}</td></tr></tfoot>
            </table>
          </div>
        </div>`;
      break;

    case 9: {
      const cs = rep.tab5;
      html = `${hnTitle(9, 'IV.3 Ca bệnh đặc biệt', `<span class="hn-chip solid">${cs.length} ca</span>`)}
        <div class="hn-body">
          ${!cs.length ? '<div class="hn-card hn-empty">Không có ca bệnh đặc biệt trong ngày.</div>' : `
          <div class="hn-grid ${cs.length > 1 ? 'hn-2' : ''}">
            ${cs.slice(0, 4).map(c => `
              <div class="hn-card accent">
                <div class="hn-card-top"><h3>${e(c.ten || '—')}</h3><span class="hn-chip">SID ${e(c.sid || '—')}</span></div>
                <span class="hn-muted">Khoa / phòng: <b>${e(c.khoa || '—')}</b>${hasText(c.chanDoan) ? ` · Chẩn đoán: <b>${e(c.chanDoan)}</b>` : ''}</span>
                ${LAB_TEAMS.filter(t => hasText(c[t.id])).map(t => `<div class="hn-team" style="--team:${t.color}"><b>${t.short}</b><p>${e(c[t.id])}</p></div>`).join('')}
                ${c.truyenMau ? `<div class="hn-team" style="--team:#be123c"><b>🩸 Truyền máu</b><p>Dự trù ${e(fmtDateTime(c.tm.duTru) || '—')} · Phát ${e(fmtDateTime(c.tm.phat) || '—')}<br/>${e(c.tm.chePham || '—')} · Trước: <b>${e(c.tm.truoc || '—')}</b> → Sau: <b>${e(c.tm.sau || '—')}</b></p></div>` : ''}
                ${!c.truyenMau && !LAB_TEAMS.some(t => hasText(c[t.id])) ? '<p class="hn-muted">Chưa có thông tin các tổ</p>' : ''}
              </div>`).join('')}
          </div>
          ${cs.length > 4 ? `<p class="hn-muted">… và ${cs.length - 4} ca khác (xem biểu mẫu in).</p>` : ''}`}
        </div>`;
      break;
    }

    case 10:
      html = `${hnTitle(10, 'V. Kiến nghị &amp; đề xuất')}
        <div class="hn-body">
          <div class="hn-grid hn-2" style="flex:1">
            ${[['1. Chuyên môn &amp; Phối hợp lâm sàng', rep.tab6.knChuyenMon], ['2. Hóa chất – Vật tư – Kho máu', rep.tab6.knVatTu],
               ['3. Trang thiết bị – Bảo trì', rep.tab6.knThietBi], ['4. CNTT / Phần mềm HIS – LIS', rep.tab6.knCNTT]]
              .map(([t, val]) => `<div class="hn-card accent"><h3>${t}</h3><p class="hn-text">${txt(val, 'Không có kiến nghị')}</p></div>`).join('')}
          </div>
        </div>`;
      break;

    case 11:
      bg = 'bg-end';
      html = `<div class="hn-end-date">Giao ban Khoa Xét nghiệm · ${weekdayVN(currentDate)}, ${dateVN}</div>`;
      break;
  }
  canvas.className = `slide-canvas ${bg}`;
  canvas.innerHTML = `<div class="slide-anim">${html}</div>`;
}
