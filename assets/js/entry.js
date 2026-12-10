/* =========================================================================
   VIEW: NHẬP BÁO CÁO (7 MỤC)
   ========================================================================= */
function initEntry() {
  document.querySelectorAll('#tab-bar .step').forEach(b => b.addEventListener('click', () => selectTab(Number(b.dataset.tab))));
  document.getElementById('step-prev').addEventListener('click', () => selectTab(Math.max(1, currentTab - 1)));
  document.getElementById('step-next').addEventListener('click', () => {
    if (currentTab < 7) selectTab(currentTab + 1);
    else switchView('iso');
  });

  // Simple bound fields
  document.querySelectorAll('[data-tab][data-field]').forEach(el => el.addEventListener('input', () => handleFieldInput(el)));

  // Production table
  document.getElementById('prod-table-body').addEventListener('input', e => {
    const el = e.target;
    if (!el.dataset.dept) return;
    const rep = getCurrentReport();
    rep.tab2[el.dataset.dept][el.dataset.shift] = num(el.value);
    recalcEntrySummaries();
    persistDB('tab2');
  });

  // Equipment
  document.getElementById('btn-add-equip').addEventListener('click', addEquipRow);
  const eq = document.getElementById('equip-table-body');
  const eqHandler = e => {
    const el = e.target;
    if (el.dataset.eqIdx === undefined) return;
    const rep = getCurrentReport();
    rep.tab4.devices[Number(el.dataset.eqIdx)][el.dataset.key] = el.value;
    if (el.tagName === 'SELECT') el.className = selectToneClass(el.dataset.key, el.value);
    persistDB('tab4');
  };
  eq.addEventListener('input', eqHandler);
  eq.addEventListener('change', e => { if (e.target.tagName === 'SELECT') eqHandler(e); });
  eq.addEventListener('click', e => {
    const b = e.target.closest('[data-eq-del]');
    if (!b) return;
    const rep = getCurrentReport();
    const idx = Number(b.dataset.eqDel);
    const name = rep.tab4.devices[idx]?.name || 'thiết bị này';
    if (!confirm(`Xóa dòng "${name}"?`)) return;
    rep.tab4.devices.splice(idx, 1);
    renderEquipmentTable();
    persistDB('tab4');
  });

  // Cases
  document.getElementById('btn-add-case').addEventListener('click', addCaseCard);
  document.getElementById('btn-copy-bg').addEventListener('click', copyPendingHandoverFromYesterday);
  const cc = document.getElementById('cases-container');
  const caseHandler = e => {
    const el = e.target;
    if (el.dataset.caseIdx === undefined) return;
    const rep = getCurrentReport();
    const c = rep.tab5[Number(el.dataset.caseIdx)];
    if (el.dataset.group) {
      c[el.dataset.group] = c[el.dataset.group] || {};
      c[el.dataset.group][el.dataset.key] = el.value;
    } else {
      c[el.dataset.key] = el.value;
    }
    persistDB('tab5');
  };
  cc.addEventListener('input', caseHandler);
  cc.addEventListener('change', e => { if (e.target.tagName === 'SELECT') caseHandler(e); });
  cc.addEventListener('click', e => {
    const tagBtn = e.target.closest('[data-tag]');
    const delBtn = e.target.closest('[data-case-del]');
    const rep = getCurrentReport();
    if (tagBtn) {
      const c = rep.tab5[Number(tagBtn.dataset.idx)];
      c.tags = c.tags || {};
      c.tags[tagBtn.dataset.tag] = !c.tags[tagBtn.dataset.tag];
      renderCasesList();
      persistDB('tab5');
    } else if (delBtn) {
      if (!confirm('Xóa thẻ ca bệnh này?')) return;
      rep.tab5.splice(Number(delBtn.dataset.caseDel), 1);
      renderCasesList();
      persistDB('tab5');
    }
  });

  // Blood
  document.getElementById('blood-table-body').addEventListener('input', e => {
    const el = e.target;
    if (!el.dataset.blood) return;
    const rep = getCurrentReport();
    const item = rep.tab6.items[el.dataset.blood];
    item[el.dataset.key] = el.dataset.key === 'note' ? el.value : num(el.value);
    const endEl = document.getElementById(`blood-end-${el.dataset.blood}`);
    const end = bloodEnd(item);
    endEl.textContent = end;
    endEl.classList.toggle('low', end <= appConfig.lowBlood);
    endEl.classList.toggle('neg', end < 0);
    persistDB('tab6');
  });
}

function selectTab(n) {
  currentTab = n;
  document.querySelectorAll('#tab-bar .step').forEach(b => b.classList.toggle('active', Number(b.dataset.tab) === n));
  for (let i = 1; i <= 7; i++) document.getElementById(`tab-panel-${i}`).classList.toggle('active', i === n);
  document.getElementById('step-label').textContent = `Mục ${n} / 7`;
  document.getElementById('step-prev').disabled = n === 1;
  document.getElementById('step-next').textContent = n === 7 ? 'Xem biểu mẫu in →' : 'Mục tiếp →';
}

function renderAllEntryViews() {
  const rep = getCurrentReport();
  document.getElementById('shift-time-badge').textContent =
    `${appConfig.ca1Name} ${appConfig.ca1Time} · ${appConfig.ca2Name} ${appConfig.ca2Time} · ${appConfig.ca3Name} ${appConfig.ca3Time}`;
  [1, 2, 3].forEach(i => {
    document.getElementById(`th-ca${i}`).innerHTML = `${escapeHtml(appConfig[`ca${i}Name`])}<small>${escapeHtml(appConfig[`ca${i}Time`])}</small>`;
  });

  document.querySelectorAll('[data-tab][data-field]').forEach(el => {
    const v = rep[`tab${el.dataset.tab}`]?.[el.dataset.field];
    el.value = (el.type === 'number' && !v) ? '' : (v ?? '');
    if (el.type === 'number') el.placeholder = '0';
  });

  renderProductionTable();
  renderEquipmentTable();
  renderCasesList();
  renderBloodTable();
  recalcEntrySummaries();
  selectTab(currentTab);
}

function handleFieldInput(el) {
  const rep = getCurrentReport();
  const tabKey = `tab${el.dataset.tab}`;
  rep[tabKey][el.dataset.field] = el.type === 'number' ? num(el.value) : el.value;
  recalcEntrySummaries();
  persistDB(tabKey);
}

function updateTabDots() {
  const flags = tabFillFlags(getCurrentReport());
  flags.forEach((filled, i) => {
    const dot = document.getElementById(`dot-tab-${i + 1}`);
    if (dot) dot.classList.toggle('filled', filled);
  });
  document.getElementById('nav-progress').textContent = `${flags.filter(Boolean).length}/7`;
}

/* ---------- Tab II ---------- */
function renderProductionTable() {
  const rep = getCurrentReport();
  document.getElementById('prod-table-body').innerHTML = DEPARTMENTS.map(d => {
    const row = rep.tab2[d.id];
    const cell = k => `<td class="tc"><input class="cell-input" type="number" min="0" inputmode="numeric" value="${row[k] || ''}" placeholder="0" data-dept="${d.id}" data-shift="${k}" /></td>`;
    return `<tr>
      <td><span class="dept-dot" style="background:${d.color}"></span><b>${d.name}</b></td>
      ${cell('c1')}${cell('c2')}${cell('c3')}
      <td class="tr hl strong" id="prod-row-tot-${d.id}">0</td>
      <td class="tr"><div class="pct-cell"><span id="prod-row-pct-${d.id}">0%</span><div class="mini-bar"><i id="prod-row-bar-${d.id}" style="background:${d.color}"></i></div></div></td>
    </tr>`;
  }).join('');
}

function recalcEntrySummaries() {
  const m = computeMetrics(getCurrentReport());
  DEPARTMENTS.forEach(d => {
    const dt = m.deptTotals[d.id];
    const tot = document.getElementById(`prod-row-tot-${d.id}`);
    if (!tot) return;
    tot.textContent = fmtNum(dt.total);
    document.getElementById(`prod-row-pct-${d.id}`).textContent = fmtPct(dt.pct);
    document.getElementById(`prod-row-bar-${d.id}`).style.width = `${dt.pct}%`;
  });
  document.getElementById('prod-sum-c1').textContent = fmtNum(m.sumC1);
  document.getElementById('prod-sum-c2').textContent = fmtNum(m.sumC2);
  document.getElementById('prod-sum-c3').textContent = fmtNum(m.sumC3);
  document.getElementById('prod-sum-all').textContent = fmtNum(m.grandTotal);
  document.getElementById('prod-grand-total-badge').textContent = fmtNum(m.grandTotal);

  const errBadge = document.getElementById('err-rate-badge');
  errBadge.textContent = `${fmtPct(m.errRate, 2)} tổng mẫu`;
  errBadge.classList.toggle('bad', m.errRate > appConfig.targetErr);
  document.getElementById('err-total-val').textContent = m.errTotal;

  const tatBadge = document.getElementById('tat-rate-badge');
  tatBadge.textContent = `Đạt ${fmtPct(m.tatRate)}`;
  tatBadge.classList.toggle('bad', m.tatRate !== null && m.tatRate < appConfig.targetTat);
  document.getElementById('tat-total-val').textContent = fmtNum(m.tatTotal);
  const hint = document.getElementById('tat-hint');
  if (m.tatTotal > 0 && m.grandTotal > 0 && m.tatTotal !== m.grandTotal) {
    hint.textContent = `Lưu ý: tổng lượt đánh giá TAT (${fmtNum(m.tatTotal)}) khác tổng sản lượng (${fmtNum(m.grandTotal)}).`;
  } else hint.textContent = '';
  document.getElementById('ext-total-badge').textContent = `${m.extTotal} mẫu`;
}

/* ---------- Tab IV ---------- */
function selectToneClass(key, val) {
  if (key === 'status') return `select ${val === 'Hoạt động tốt' ? 'ok' : val === 'Tạm dừng / Sự cố' ? 'bad' : 'warn'}`;
  return `select ${val === 'Đạt' ? 'ok' : val === 'Lỗi' ? 'bad' : 'warn'}`;
}

function renderEquipmentTable() {
  const rep = getCurrentReport();
  const tbody = document.getElementById('equip-table-body');
  if (!rep.tab4.devices.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty">Chưa có thiết bị. Bấm “+ Thêm thiết bị”.</td></tr>`;
    return;
  }
  const opt = (val, cur, label) => `<option value="${val}" ${cur === val ? 'selected' : ''}>${label}</option>`;
  tbody.innerHTML = rep.tab4.devices.map((dev, i) => `
    <tr>
      <td><input class="cell-input wide strong" value="${escapeHtml(dev.name)}" data-eq-idx="${i}" data-key="name" placeholder="Tên máy xét nghiệm..." /></td>
      <td><input class="cell-input" style="width:110px" value="${escapeHtml(dev.dept)}" data-eq-idx="${i}" data-key="dept" placeholder="Bộ phận" /></td>
      <td class="tc"><select class="${selectToneClass('status', dev.status)}" data-eq-idx="${i}" data-key="status">
        ${opt('Hoạt động tốt', dev.status, '● Hoạt động tốt')}${opt('Bảo trì / Hiệu chuẩn', dev.status, '● Bảo trì / Hiệu chuẩn')}${opt('Tạm dừng / Sự cố', dev.status, '● Tạm dừng / Sự cố')}
      </select></td>
      <td class="tc"><select class="${selectToneClass('iqc', dev.iqc)}" data-eq-idx="${i}" data-key="iqc">
        ${opt('Đạt', dev.iqc, '✓ Đạt')}${opt('Cảnh báo', dev.iqc, '! Cảnh báo')}${opt('Lỗi', dev.iqc, '✕ Lỗi')}
      </select></td>
      <td><input class="cell-input wide" value="${escapeHtml(dev.note)}" data-eq-idx="${i}" data-key="note" placeholder="Ghi chú QC / bảo dưỡng..." /></td>
      <td class="tc"><button class="icon-btn danger" data-eq-del="${i}" title="Xóa dòng">✕</button></td>
    </tr>`).join('');
}

function addEquipRow() {
  const rep = getCurrentReport();
  rep.tab4.devices.push({ id: 'dev_' + Date.now(), name: '', dept: '', status: 'Hoạt động tốt', iqc: 'Đạt', note: '' });
  renderEquipmentTable();
  persistDB('tab4');
  const inputs = document.querySelectorAll('#equip-table-body input[data-key="name"]');
  inputs[inputs.length - 1]?.focus();
}

/* ---------- Tab V ---------- */
function renderCasesList() {
  const rep = getCurrentReport();
  const container = document.getElementById('cases-container');
  if (!rep.tab5.length) {
    container.innerHTML = `<div class="empty-box span-all">
      <b>Chưa có ca bệnh nào trong ngày ${formatDateVN(currentDate)}</b>
      <span>Bấm “+ Thêm ca bệnh” hoặc “📋 Chép ca [BG] chưa xong hôm trước”.</span></div>`;
    return;
  }
  container.innerHTML = rep.tab5.map((c, idx) => `
    <div class="case-card">
      <div class="case-head">
        <span class="case-no">#${idx + 1}</span>
        <input class="input strong grow" value="${escapeHtml(c.sid)}" data-case-idx="${idx}" data-key="sid" placeholder="Mã BN / SID & Khoa điều trị (không ghi họ tên)" />
        <button class="icon-btn danger" data-case-del="${idx}" title="Xóa ca">✕</button>
      </div>
      <div class="tag-row">
        ${CASE_TAGS.map(t => {
          const on = Boolean(c.tags?.[t.key]);
          return `<button type="button" class="tag ${on ? t.cls + ' on' : ''}" data-tag="${t.key}" data-idx="${idx}">${on ? '✓ ' : ''}${t.label}</button>`;
        }).join('')}
      </div>
      <textarea class="input" rows="3" data-case-idx="${idx}" data-key="summary" placeholder="Diễn biến xét nghiệm, chỉ số bất thường, hướng xử lý kỹ thuật...">${escapeHtml(c.summary)}</textarea>
      ${c.tags?.tm ? `
        <div class="case-sub tone-red">
          <b>🩸 Chi tiết truyền máu [TM]</b>
          <div class="grid grid-2 tight">
            ${[['chePham', 'Chế phẩm máu', 'VD: Khối hồng cầu...'], ['nhomMau', 'Nhóm máu ABO/Rh', 'VD: O Rh(+)'], ['theTich', 'Thể tích (ml)', 'VD: 250 ml'], ['soTui', 'Số túi / Đơn vị', 'VD: 01 túi']]
              .map(([k, l, p]) => `<label class="field sm"><span>${l}</span><input value="${escapeHtml(c.tmInfo?.[k] || '')}" data-case-idx="${idx}" data-group="tmInfo" data-key="${k}" placeholder="${p}" /></label>`).join('')}
          </div>
        </div>` : ''}
      ${c.tags?.bg ? `
        <div class="case-sub tone-teal">
          <b>🔄 Bàn giao tua sau [BG]</b>
          <div class="grid grid-3 tight">
            <label class="field sm"><span>Trạng thái</span>
              <select data-case-idx="${idx}" data-group="bgInfo" data-key="trangThai">
                <option value="Chưa xong" ${c.bgInfo?.trangThai !== 'Đã xong' ? 'selected' : ''}>⏳ Chưa xong</option>
                <option value="Đã xong" ${c.bgInfo?.trangThai === 'Đã xong' ? 'selected' : ''}>✅ Đã xong</option>
              </select></label>
            <label class="field sm"><span>Thời hạn xử lý</span><input value="${escapeHtml(c.bgInfo?.han || '')}" data-case-idx="${idx}" data-group="bgInfo" data-key="han" placeholder="VD: 10:00 sáng mai" /></label>
            <label class="field sm"><span>Người nhận bàn giao</span><input value="${escapeHtml(c.bgInfo?.nguoiNhan || '')}" data-case-idx="${idx}" data-group="bgInfo" data-key="nguoiNhan" placeholder="Tên KTV nhận..." /></label>
          </div>
        </div>` : ''}
    </div>`).join('');
}

function addCaseCard() {
  const rep = getCurrentReport();
  rep.tab5.push({
    id: 'CASE-' + Date.now(), sid: '', summary: '',
    tags: { bd: false, cayDuong: false, tdm: false, xuLyKT: false, tm: false, bg: false },
    tmInfo: { chePham: '', nhomMau: '', theTich: '', soTui: '' },
    bgInfo: { trangThai: 'Chưa xong', han: '', nguoiNhan: '' }
  });
  renderCasesList();
  persistDB('tab5');
  const inputs = document.querySelectorAll('#cases-container input[data-key="sid"]');
  inputs[inputs.length - 1]?.focus();
}

function copyPendingHandoverFromYesterday() {
  const yStr = shiftDate(currentDate, -1);
  const yRep = reportsDB[yStr];
  if (!yRep || !yRep.tab5?.length) { showToast(`ℹ️ Không có ca bệnh ngày ${formatDateVN(yStr)}`); return; }
  const pending = yRep.tab5.filter(c => c.tags?.bg && c.bgInfo?.trangThai !== 'Đã xong');
  if (!pending.length) { showToast(`✅ Ngày ${formatDateVN(yStr)} không còn ca [BG] nào chưa xong`); return; }

  const rep = getCurrentReport();
  let copied = 0;
  pending.forEach(pc => {
    if (rep.tab5.some(x => x.sid === pc.sid && x.summary === pc.summary)) return;
    const clone = JSON.parse(JSON.stringify(pc));
    clone.id = `CASE-CP-${Date.now()}-${copied}`;
    rep.tab5.push(clone);
    copied++;
  });
  if (copied) {
    renderCasesList();
    persistDB('tab5');
    showToast(`📋 Đã chép ${copied} ca [BG] chưa xong từ ngày ${formatDateVN(yStr)}`);
  } else {
    showToast('ℹ️ Các ca [BG] chưa xong của hôm trước đã có trong danh sách hôm nay');
  }
}

/* ---------- Tab VI ---------- */
function renderBloodTable() {
  const rep = getCurrentReport();
  document.getElementById('blood-table-body').innerHTML = BLOOD_GROUPS.map(b => {
    const it = rep.tab6.items[b.id];
    const end = bloodEnd(it);
    const cell = (k, cls = '') => `<td class="tc"><input class="cell-input ${cls}" type="number" min="0" inputmode="numeric" value="${it[k] || ''}" placeholder="0" data-blood="${b.id}" data-key="${k}" /></td>`;
    return `<tr>
      <td><b>${b.name}</b></td>
      ${cell('dau')}${cell('nhap', 'plus')}${cell('xuat', 'minus')}
      <td class="tc blood-end ${end <= appConfig.lowBlood ? 'low' : ''} ${end < 0 ? 'neg' : ''}" id="blood-end-${b.id}">${end}</td>
      <td><input class="cell-input wide" value="${escapeHtml(it.note || '')}" data-blood="${b.id}" data-key="note" placeholder="Ghi chú..." /></td>
    </tr>`;
  }).join('');
}
