/* =========================================================================
   VIEW: NHẬP BÁO CÁO (6 MỤC)
   ========================================================================= */
function initEntry() {
  document.querySelectorAll('#tab-bar .step').forEach(b => b.addEventListener('click', () => selectTab(Number(b.dataset.tab))));
  document.getElementById('step-prev').addEventListener('click', () => selectTab(Math.max(1, currentTab - 1)));
  document.getElementById('step-next').addEventListener('click', () => {
    if (currentTab < TAB_COUNT) selectTab(currentTab + 1);
    else switchView('iso');
  });

  // Simple bound fields
  document.querySelectorAll('[data-tab][data-field]').forEach(el => el.addEventListener('input', () => handleFieldInput(el)));

  /* ---- I. Ca trực ---- */
  const staff = document.getElementById('staff-list');
  staff.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.staff === undefined) return;
    getCurrentReport().tab1.staff[Number(el.dataset.staff)] = el.value;
    persistDB('tab1');
  });
  staff.addEventListener('change', e => {
    const el = e.target;
    if (el.name !== 'leader') return;
    getCurrentReport().tab1.leader = Number(el.value);
    renderStaffList();
    persistDB('tab1');
  });
  staff.addEventListener('click', e => {
    const b = e.target.closest('[data-staff-del]');
    if (!b) return;
    const t1 = getCurrentReport().tab1;
    const i = Number(b.dataset.staffDel);
    t1.staff.splice(i, 1);
    if (t1.leader >= i && t1.leader > 0) t1.leader--;
    renderStaffList();
    persistDB('tab1');
  });
  document.getElementById('btn-add-staff').addEventListener('click', () => {
    getCurrentReport().tab1.staff.push('');
    renderStaffList();
    persistDB('tab1');
    const ins = staff.querySelectorAll('input[type=text]');
    ins[ins.length - 1]?.focus();
  });

  /* ---- II.1 Lý do mẫu lỗi ---- */
  const rb = document.getElementById('reason-body');
  rb.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.reason === undefined) return;
    const r = getCurrentReport().tab2.reasons[Number(el.dataset.reason)];
    r[el.dataset.key] = el.dataset.key === 'n' ? num(el.value) : el.value;
    recalcEntrySummaries();
    persistDB('tab2');
  });
  rb.addEventListener('click', e => {
    const b = e.target.closest('[data-reason-del]');
    if (!b) return;
    getCurrentReport().tab2.reasons.splice(Number(b.dataset.reasonDel), 1);
    renderReasons();
    recalcEntrySummaries();
    persistDB('tab2');
  });
  document.getElementById('btn-add-reason').addEventListener('click', () => {
    getCurrentReport().tab2.reasons.push({ name: '', n: 0 });
    renderReasons();
    persistDB('tab2');
    const ins = rb.querySelectorAll('input[data-key=name]');
    ins[ins.length - 1]?.focus();
  });

  /* ---- II.2 Ngoại viện ---- */
  [['nhanNgoai', 'ext-in-body', 'ext-in-add'], ['guiNgoai', 'ext-out-body', 'ext-out-add']].forEach(([list, bodyId, addId]) => {
    const body = document.getElementById(bodyId);
    const h = e => {
      const el = e.target;
      if (el.dataset.ext === undefined) return;
      const row = getCurrentReport().tab2[list][Number(el.dataset.ext)];
      row[el.dataset.key] = el.dataset.key === 'soMau' ? num(el.value) : el.value;
      if (el.tagName === 'SELECT') el.className = extSelectClass(el.dataset.key, el.value);
      recalcEntrySummaries();
      persistDB('tab2');
    };
    body.addEventListener('input', h);
    body.addEventListener('change', e => { if (e.target.tagName === 'SELECT') h(e); });
    body.addEventListener('click', e => {
      const b = e.target.closest('[data-ext-del]');
      if (!b || !confirm('Xóa dòng mẫu ngoại viện này?')) return;
      getCurrentReport().tab2[list].splice(Number(b.dataset.extDel), 1);
      renderExtTables();
      persistDB('tab2');
    });
    document.getElementById(addId).addEventListener('click', e => {
      const b = e.target.closest('[data-add-unit]');
      if (!b) return;
      getCurrentReport().tab2[list].push(emptyExtRow(b.dataset.addUnit));
      renderExtTables();
      persistDB('tab2');
      const ins = body.querySelectorAll('input[data-key=sid]');
      ins[ins.length - 1]?.focus();
    });
  });

  /* ---- III. Thiết bị ---- */
  document.getElementById('btn-add-equip').addEventListener('click', addEquipRow);
  const eq = document.getElementById('equip-table-body');
  const eqHandler = e => {
    const el = e.target;
    if (el.dataset.eqIdx === undefined) return;
    const dev = getCurrentReport().tab3.devices[Number(el.dataset.eqIdx)];
    dev[el.dataset.key] = ['qcLuot', 'viPham'].includes(el.dataset.key) ? num(el.value) : el.value;
    if (['qcLuot', 'viPham'].includes(el.dataset.key)) recalcQC();
    if (el.dataset.key === 'team') { renderEquipmentTable(); }
    else if (el.tagName === 'SELECT') el.className = selectToneClass(el.dataset.key, el.value);
    persistDB('tab3');
  };
  eq.addEventListener('input', e => { if (e.target.tagName !== 'SELECT') eqHandler(e); });
  eq.addEventListener('change', e => { if (e.target.tagName === 'SELECT') eqHandler(e); });
  eq.addEventListener('click', e => {
    const b = e.target.closest('[data-eq-del]');
    if (!b) return;
    const rep = getCurrentReport();
    const idx = Number(b.dataset.eqDel);
    if (!confirm(`Xóa dòng "${rep.tab3.devices[idx]?.name || 'thiết bị này'}"?`)) return;
    rep.tab3.devices.splice(idx, 1);
    renderEquipmentTable();
    persistDB('tab3');
  });

  /* ---- III. Kho máu ---- */
  document.getElementById('blood-table-body').addEventListener('input', e => {
    const el = e.target;
    if (!el.dataset.bkey) return;
    getCurrentReport().tab3.blood[el.dataset.bkey][el.dataset.vol] = num(el.value);
    recalcBlood();
    persistDB('tab3');
  });

  /* ---- IV.1 Mùa dịch ---- */
  const db = document.getElementById('dich-body');
  db.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.dich === undefined) return;
    const d = getCurrentReport().tab4.dich[Number(el.dataset.dich)];
    d[el.dataset.key] = el.dataset.key === 'name' ? el.value : num(el.value);
    recalcDich();
    persistDB('tab4');
  });
  db.addEventListener('click', e => {
    const b = e.target.closest('[data-dich-del]');
    if (!b) return;
    getCurrentReport().tab4.dich.splice(Number(b.dataset.dichDel), 1);
    renderDich();
    persistDB('tab4');
  });
  document.getElementById('btn-add-dich').addEventListener('click', () => {
    getCurrentReport().tab4.dich.push({ name: '', duong: 0, am: 0 });
    renderDich();
    persistDB('tab4');
    const ins = db.querySelectorAll('input[data-key=name]');
    ins[ins.length - 1]?.focus();
  });

  /* ---- IV.2 Số lượng XN ---- */
  const xb = document.getElementById('xn-body');
  xb.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.xn === undefined || el.type === 'checkbox') return;
    const r = getCurrentReport().tab4.rows[Number(el.dataset.xn)];
    r[el.dataset.key] = ['note', 'label'].includes(el.dataset.key) ? el.value : num(el.value);
    if (el.dataset.key === 'label') getCurrentReport().tab4.rowsEdited = true;
    recalcXN();
    persistDB('tab4');
  });
  xb.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.xn === undefined || el.type !== 'checkbox') return;
    getCurrentReport().tab4.rows[Number(el.dataset.xn)].count = el.checked;
    getCurrentReport().tab4.rowsEdited = true;
    renderXN();
    persistDB('tab4');
  });
  xb.addEventListener('click', e => {
    const add = e.target.closest('[data-xn-add]');
    const del = e.target.closest('[data-xn-del]');
    const rows = getCurrentReport().tab4.rows;
    if (add || del) getCurrentReport().tab4.rowsEdited = true;
    if (add) {
      const team = add.dataset.xnAdd;
      const last = rows.map(r => r.team).lastIndexOf(team);
      rows.splice(last + 1, 0, newXNRow(team, ''));
      renderXN();
      persistDB('tab4');
      xb.querySelector(`input[data-xn="${last + 1}"][data-key="label"]`)?.focus();
    } else if (del) {
      const r = rows[Number(del.dataset.xnDel)];
      if (!confirm(`Xóa phân nhóm "${r.label || 'chưa đặt tên'}"? (Các ngày sau sẽ không còn phân nhóm này)`)) return;
      rows.splice(Number(del.dataset.xnDel), 1);
      renderXN();
      persistDB('tab4');
    }
  });
  document.getElementById('xn-24h').addEventListener('change', e => {
    getCurrentReport().tab4.mode24h = e.target.checked;
    renderXN();
    persistDB('tab4');
  });

  /* ---- IV.3 Ca bệnh đặc biệt ---- */
  document.getElementById('btn-add-case').addEventListener('click', addCaseCard);
  const cc = document.getElementById('cases-container');
  cc.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.caseIdx === undefined || el.type === 'checkbox') return;
    const c = getCurrentReport().tab5[Number(el.dataset.caseIdx)];
    if (el.dataset.group === 'tm') c.tm[el.dataset.key] = el.value;
    else c[el.dataset.key] = el.value;
    persistDB('tab5');
  });
  cc.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.caseIdx === undefined || el.type !== 'checkbox') return;
    getCurrentReport().tab5[Number(el.dataset.caseIdx)].truyenMau = el.checked;
    renderCasesList();
    persistDB('tab5');
  });
  cc.addEventListener('click', e => {
    const b = e.target.closest('[data-case-del]');
    if (!b || !confirm('Xóa ca bệnh này?')) return;
    getCurrentReport().tab5.splice(Number(b.dataset.caseDel), 1);
    renderCasesList();
    persistDB('tab5');
  });
}

function selectTab(n) {
  currentTab = Math.min(Math.max(1, n), TAB_COUNT);
  document.querySelectorAll('#tab-bar .step').forEach(b => b.classList.toggle('active', Number(b.dataset.tab) === currentTab));
  for (let i = 1; i <= TAB_COUNT; i++) document.getElementById(`tab-panel-${i}`).classList.toggle('active', i === currentTab);
  document.getElementById('step-label').textContent = `Mục ${currentTab} / ${TAB_COUNT}`;
  document.getElementById('step-prev').disabled = currentTab === 1;
  document.getElementById('step-next').textContent = currentTab === TAB_COUNT ? 'Xem biểu mẫu in →' : 'Mục tiếp →';
}

function renderAllEntryViews() {
  const rep = getCurrentReport();
  document.querySelectorAll('[data-tab][data-field]').forEach(el => {
    const v = rep[`tab${el.dataset.tab}`]?.[el.dataset.field];
    el.value = (el.type === 'number' && !v) ? '' : (v ?? '');
    if (el.type === 'number') el.placeholder = '0';
  });
  renderStaffList();
  renderReasons();
  renderExtTables();
  renderEquipmentTable();
  renderBloodTable();
  renderDich();
  renderXN();
  renderCasesList();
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
  document.getElementById('nav-progress').textContent = `${flags.filter(Boolean).length}/${TAB_COUNT}`;
}

const numInput = (val, attrs, cls = '') =>
  `<input class="cell-input ${cls}" type="number" min="0" inputmode="numeric" value="${num(val) || ''}" placeholder="0" ${attrs} />`;
const optList = (list, cur) => list.map(o => `<option value="${escapeHtml(o)}" ${o === cur ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('');

/* ---------- I. Ca trực ---------- */
function renderStaffList() {
  const t1 = getCurrentReport().tab1;
  document.getElementById('staff-list').innerHTML = t1.staff.map((s, i) => `
    <div class="staff-row ${i === t1.leader ? 'leader' : ''}">
      <span class="staff-no">${i + 1}</span>
      <input type="text" class="input" value="${escapeHtml(s)}" data-staff="${i}" placeholder="Họ tên / chức danh nhân sự trực" />
      <label class="leader-pick" title="Chọn làm Trưởng tua / Trưởng kíp">
        <input type="radio" name="leader" value="${i}" ${i === t1.leader ? 'checked' : ''} />
        <span>${i === t1.leader ? '★ Trưởng tua · Người lập' : 'Trưởng tua'}</span>
      </label>
      ${t1.staff.length > 1 ? `<button class="icon-btn danger" data-staff-del="${i}" title="Xóa">✕</button>` : ''}
    </div>`).join('');
}

/* ---------- II.1 Mẫu lỗi ---------- */
function renderReasons() {
  const t2 = getCurrentReport().tab2;
  document.getElementById('reason-body').innerHTML = t2.reasons.map((r, i) => `
    <tr>
      <td><input class="cell-input wide" value="${escapeHtml(r.name)}" data-reason="${i}" data-key="name" placeholder="Lý do khác..." /></td>
      <td class="tc">${numInput(r.n, `data-reason="${i}" data-key="n"`)}</td>
      <td class="tc strong" id="reason-pct-${i}">—</td>
      <td class="tc"><button class="icon-btn danger" data-reason-del="${i}" title="Xóa lý do">✕</button></td>
    </tr>`).join('') || `<tr><td colspan="4" class="empty">Chưa có lý do. Bấm “+ Thêm lý do”.</td></tr>`;
}

/* ---------- II.2 Ngoại viện ---------- */
function extSelectClass(key, val) {
  if (key === 'traKQ') return `select ${val === 'Đã trả' ? 'ok' : 'warn'}`;
  return 'select';
}
function renderExtTables() {
  const t2 = getCurrentReport().tab2;
  const head = `<tr><th>STT</th><th class="tl">Đơn vị</th><th>Số mẫu</th><th class="tl">SID / Bệnh nhân</th><th class="tl">Khoa</th><th class="tl">Chỉ định</th><th>Trả KQ</th><th class="tl">Người trả</th><th>Qua</th><th></th></tr>`;
  document.getElementById('ext-head-in').innerHTML = head;
  document.getElementById('ext-head-out').innerHTML = head;
  const body = (list, units, dlId) => t2[list].map((r, i) => `
    <tr>
      <td class="tc muted">${i + 1}</td>
      <td><input class="cell-input wide" list="${dlId}" value="${escapeHtml(r.donVi)}" data-ext="${i}" data-key="donVi" placeholder="Đơn vị" /></td>
      <td class="tc">${numInput(r.soMau, `data-ext="${i}" data-key="soMau"`, 'xs')}</td>
      <td><input class="cell-input wide" value="${escapeHtml(r.sid)}" data-ext="${i}" data-key="sid" placeholder="SID / Tên BN" /></td>
      <td><input class="cell-input md" value="${escapeHtml(r.khoa)}" data-ext="${i}" data-key="khoa" placeholder="Khoa" /></td>
      <td><input class="cell-input wide" value="${escapeHtml(r.chiDinh)}" data-ext="${i}" data-key="chiDinh" placeholder="VD: Vancomycin..." /></td>
      <td class="tc"><select class="${extSelectClass('traKQ', r.traKQ)}" data-ext="${i}" data-key="traKQ">${optList(['Chưa trả', 'Đã trả'], r.traKQ)}</select></td>
      <td><input class="cell-input md" value="${escapeHtml(r.nguoiTra)}" data-ext="${i}" data-key="nguoiTra" placeholder="Ai trả" /></td>
      <td class="tc"><select class="select" data-ext="${i}" data-key="kenh">${optList(EXT_CHANNELS, r.kenh)}</select></td>
      <td class="tc"><button class="icon-btn danger" data-ext-del="${i}" title="Xóa dòng">✕</button></td>
    </tr>`).join('') || `<tr><td colspan="10" class="empty">Không có mẫu. Bấm nút bên dưới để thêm.</td></tr>`;
  document.getElementById('ext-in-body').innerHTML = body('nhanNgoai', EXT_IN_UNITS, 'dl-ext-in');
  document.getElementById('ext-out-body').innerHTML = body('guiNgoai', EXT_OUT_UNITS, 'dl-ext-out');
  const addBtns = (units, dlId) => units.map(u => `<button class="btn btn-ghost btn-sm" data-add-unit="${escapeHtml(u)}">+ ${escapeHtml(u)}</button>`).join('') +
    `<button class="btn btn-ghost btn-sm" data-add-unit="">+ Đơn vị khác</button>
     <datalist id="${dlId}">${units.map(u => `<option value="${escapeHtml(u)}">`).join('')}</datalist>`;
  document.getElementById('ext-in-add').innerHTML = addBtns(EXT_IN_UNITS, 'dl-ext-in');
  document.getElementById('ext-out-add').innerHTML = addBtns(EXT_OUT_UNITS, 'dl-ext-out');
}

function recalcEntrySummaries() {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  const badge = document.getElementById('err-rate-badge');
  badge.textContent = m.errRate === null ? 'Tỉ lệ lỗi —' : `Tỉ lệ lỗi ${fmtPct(m.errRate, 2)}`;
  badge.classList.toggle('bad', m.errRate !== null && m.errRate > appConfig.targetErr);
  rep.tab2.reasons.forEach((r, i) => {
    const el = document.getElementById(`reason-pct-${i}`);
    if (el) el.textContent = m.tongNhan ? fmtPct((num(r.n) / m.tongNhan) * 100, 2) : '—';
  });
  document.getElementById('reason-sum').textContent = fmtNum(m.reasonSum);
  document.getElementById('reason-sum-pct').textContent = m.tongNhan ? fmtPct((m.reasonSum / m.tongNhan) * 100, 2) : '—';
  const chk = document.getElementById('reason-check');
  if (!m.errTotal && !m.reasonSum) { chk.className = 'check-msg'; chk.textContent = ''; }
  else if (m.errMismatch) {
    chk.className = 'check-msg bad';
    chk.textContent = `⚠ Tổng theo lý do (${m.reasonSum}) chưa bằng lượng mẫu trả/lỗi (${m.errTotal})`;
  } else { chk.className = 'check-msg ok'; chk.textContent = `✓ Tổng theo lý do khớp lượng mẫu trả/lỗi (${m.errTotal})`; }
  document.getElementById('ext-in-badge').textContent = `${m.extIn} mẫu`;
  document.getElementById('ext-out-badge').textContent = `${m.extOut} mẫu`;
}

/* ---------- III. Thiết bị ---------- */
function selectToneClass(key, val) {
  return `select ${val === 'Hoạt động tốt' ? 'ok' : val === 'Hỏng / Tạm dừng' ? 'bad' : 'warn'}`;
}

function renderEquipmentTable() {
  const devs = getCurrentReport().tab3.devices;
  const tbody = document.getElementById('equip-table-body');
  if (!devs.length) { tbody.innerHTML = `<tr><td colspan="8" class="empty">Chưa có thiết bị. Bấm “+ Thêm thiết bị”.</td></tr>`; recalcQC(); return; }
  const order = LAB_TEAMS.map(t => t.id);
  const idx = devs.map((d, i) => i).sort((a, b) => order.indexOf(devs[a].team) - order.indexOf(devs[b].team) || a - b);
  let lastTeam = null;
  tbody.innerHTML = idx.map(i => {
    const d = devs[i];
    const groupRow = d.team !== lastTeam ? `<tr class="group-row"><td colspan="8"><span class="dept-dot" style="background:${TEAM_BY_ID[d.team]?.color || '#94a3b8'}"></span>${escapeHtml(TEAM_BY_ID[d.team]?.name || 'Khác')}</td></tr>` : '';
    lastTeam = d.team;
    return `${groupRow}<tr class="${num(d.viPham) > 0 ? 'qc-bad' : ''}" id="eq-row-${i}">
      <td><select class="select" data-eq-idx="${i}" data-key="team">${LAB_TEAMS.map(t => `<option value="${t.id}" ${t.id === d.team ? 'selected' : ''}>${t.short}</option>`).join('')}</select></td>
      <td><input class="cell-input wide strong" value="${escapeHtml(d.name)}" data-eq-idx="${i}" data-key="name" placeholder="VD: Hệ thống Hóa sinh DxC 700 AU" /></td>
      <td class="tc"><select class="${selectToneClass('ttb', d.ttb)}" data-eq-idx="${i}" data-key="ttb">${optList(DEV_STATUS, d.ttb)}</select></td>
      <td class="tc">${numInput(d.qcLuot, `data-eq-idx="${i}" data-key="qcLuot"`, 'xs')}</td>
      <td class="tc">${numInput(d.viPham, `data-eq-idx="${i}" data-key="viPham"`, 'xs pos')}</td>
      <td><input class="cell-input wide" value="${escapeHtml(d.moTa)}" data-eq-idx="${i}" data-key="moTa" placeholder="VD: AST 1-3s level 1" /></td>
      <td><input class="cell-input md" list="dl-nhan-dinh" value="${escapeHtml(d.nhanDinh)}" data-eq-idx="${i}" data-key="nhanDinh" placeholder="Nhận định" /></td>
      <td class="tc"><button class="icon-btn danger" data-eq-del="${i}" title="Xóa dòng">✕</button></td>
    </tr>`;
  }).join('') + `<datalist id="dl-nhan-dinh">${QC_NHAN_DINH.map(x => `<option value="${x}">`).join('')}</datalist>`;
  recalcQC();
}

function recalcQC() {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  rep.tab3.devices.forEach((d, i) => document.getElementById(`eq-row-${i}`)?.classList.toggle('qc-bad', num(d.viPham) > 0));
  const b = document.getElementById('qc-badge');
  b.textContent = `${fmtNum(m.qcLuot)} lượt QC · ${m.qcViPham} vi phạm`;
  b.classList.toggle('bad', m.qcViPham > 0);
}

function addEquipRow() {
  const rep = getCurrentReport();
  rep.tab3.devices.push(newDevice('hsmd', ''));
  renderEquipmentTable();
  persistDB('tab3');
  const ins = document.querySelectorAll('#equip-table-body input[data-key="name"]');
  [...ins].find(x => !x.value)?.focus();
}

/* ---------- III. Kho máu ---------- */
function renderBloodTable() {
  const rep = getCurrentReport();
  document.getElementById('blood-table-body').innerHTML = BLOOD_PRODUCTS.map(p => BLOOD_ABO.map((g, gi) => {
    const k = bloodKey(p.id, g);
    const row = rep.tab3.blood[k];
    return `<tr class="${gi === 0 ? 'grp-start' : ''}">
      ${gi === 0 ? `<td rowspan="${BLOOD_ABO.length}" class="strong">${p.short}<small class="muted block">${p.name}</small></td>` : ''}
      <td class="tc strong">${g}</td>
      ${BLOOD_VOLUMES.map(v => `<td class="tc">${numInput(row[v], `data-bkey="${k}" data-vol="${v}"`, 'xs')}</td>`).join('')}
      <td class="tc hl strong" id="b-tui-${k}">0</td><td class="tc hl" id="b-ml-${k}">0</td>
    </tr>`;
  }).join('')).join('');
  recalcBlood();
}

function recalcBlood() {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  BLOOD_PRODUCTS.forEach(p => BLOOD_ABO.forEach(g => {
    const b = bloodRow(rep, p.id, g);
    const k = bloodKey(p.id, g);
    const t = document.getElementById(`b-tui-${k}`);
    if (!t) return;
    t.textContent = b.tui;
    t.classList.toggle('low', p.id === 'KHC' && m.lowBlood.includes(g));
    document.getElementById(`b-ml-${k}`).textContent = fmtNum(b.ml);
  }));
  document.getElementById('blood-table-foot').innerHTML = `<tr><td colspan="2">TỔNG KHO MÁU</td>${BLOOD_VOLUMES.map(v => `<td class="tc">${m.volTotals[v]}</td>`).join('')}<td class="tc">${m.totalTui}</td><td class="tc">${fmtNum(m.totalMl)}</td></tr>`;
  document.getElementById('blood-total-badge').textContent = `${m.totalTui} túi · ${fmtNum(m.totalMl)} ml`;
}

/* ---------- IV.1 Mùa dịch ---------- */
function renderDich() {
  const rep = getCurrentReport();
  document.getElementById('dich-body').innerHTML = rep.tab4.dich.map((d, i) => `
    <tr>
      <td><input class="cell-input wide strong" value="${escapeHtml(d.name)}" data-dich="${i}" data-key="name" placeholder="Tác nhân / XN" /></td>
      <td class="tc">${numInput(d.duong, `data-dich="${i}" data-key="duong"`, 'pos')}</td>
      <td class="tc">${numInput(d.am, `data-dich="${i}" data-key="am"`)}</td>
      <td class="tc strong" id="dich-tot-${i}">0</td>
      <td class="tc" id="dich-pct-${i}">—</td>
      <td class="tc"><button class="icon-btn danger" data-dich-del="${i}" title="Xóa">✕</button></td>
    </tr>`).join('') || `<tr><td colspan="6" class="empty">Chưa có tác nhân. Bấm “+ Thêm tác nhân”.</td></tr>`;
  recalcDich();
}
function recalcDich() {
  const rep = getCurrentReport();
  let pos = 0;
  rep.tab4.dich.forEach((d, i) => {
    const t = num(d.duong) + num(d.am);
    pos += num(d.duong);
    const a = document.getElementById(`dich-tot-${i}`);
    if (!a) return;
    a.textContent = t;
    document.getElementById(`dich-pct-${i}`).textContent = t ? fmtPct((num(d.duong) / t) * 100) : '—';
  });
  document.getElementById('dich-badge').textContent = `${pos} dương tính`;
}

/* ---------- IV.2 Số lượng XN ---------- */
function renderXN() {
  const rep = getCurrentReport();
  const full = is24h(rep);
  document.getElementById('xn-24h').checked = full;
  document.getElementById('xn-24h-hint').textContent = rep.tab4.mode24h === null && isWeekendPeriod(rep.date)
    ? `Kỳ thống kê bắt đầu ${weekdayVN(shiftDate(rep.date, -1))} → tự động chọn trực 24h. Bỏ tích nếu cần chia ca.` : '';
  document.getElementById('xn-head').innerHTML = `<tr><th class="tl">Tổ chuyên môn</th><th class="tl">Phân nhóm (sửa tên được) &amp; Nơi thực hiện</th>
    ${full ? `<th class="hl">${XN_24_LABEL}</th>` : `<th>${XN_HC_LABEL}</th><th>${XN_TT_LABEL}</th><th class="hl">Cộng nhóm</th>`}<th class="hl">Cộng tổ</th></tr>`;
  const rows = rep.tab4.rows;
  const cols = full ? 4 : 6;
  document.getElementById('xn-body').innerHTML = LAB_TEAMS.map((t, ti) => {
    const idx = rows.map((r, i) => i).filter(i => rows[i].team === t.id);
    const span = idx.length + 1;
    const teamCell = `<td rowspan="${span}" class="team-cell"><div class="strong"><span class="dept-dot" style="background:${t.color}"></span>${ti + 1}. ${t.name}</div>
      <details class="lis-guide"><summary>ⓘ Hướng dẫn xuất số liệu LIS</summary>${LIS_GUIDE[t.id].map(escapeHtml).join('<br/>')}</details></td>`;
    const body = idx.map((i, k) => {
      const x = rows[i];
      return `<tr class="${k === 0 ? 'grp-start' : ''} ${x.count ? '' : 'nocount'}">
        ${k === 0 ? teamCell : ''}
        <td><div class="xn-edit">
            <input class="cell-input wide strong" value="${escapeHtml(x.label)}" data-xn="${i}" data-key="label" placeholder="Tên phân nhóm" />
            <label class="mini-check" title="Bỏ tích nếu chỉ theo dõi, không cộng vào tổng XN"><input type="checkbox" data-xn="${i}" ${x.count ? 'checked' : ''} />Cộng tổng</label>
            <button class="icon-btn danger sm" data-xn-del="${i}" title="Xóa phân nhóm">✕</button>
          </div>
          <input class="cell-input wide note" value="${escapeHtml(x.note)}" data-xn="${i}" data-key="note" placeholder="Nơi thực hiện / ghi chú (VD: Tại viện, Gửi Labhouse...)" /></td>
        ${full ? `<td class="tc">${numInput(x.full, `data-xn="${i}" data-key="full"`)}</td>`
          : `<td class="tc">${numInput(x.hc, `data-xn="${i}" data-key="hc"`)}</td><td class="tc">${numInput(x.tt, `data-xn="${i}" data-key="tt"`)}</td><td class="tc hl strong" id="xn-row-${i}">0</td>`}
        ${k === 0 ? `<td rowspan="${span}" class="tc hl strong xl" id="xn-team-${t.id}">0</td>` : ''}
      </tr>`;
    }).join('');
    const addRow = `<tr class="${idx.length ? '' : 'grp-start'}">${idx.length ? '' : teamCell}<td colspan="${cols - 2}"><button class="btn btn-ghost btn-xs" data-xn-add="${t.id}">+ Thêm phân nhóm ${escapeHtml(t.short)}</button></td>${idx.length ? '' : `<td rowspan="1" class="tc hl strong xl" id="xn-team-${t.id}">0</td>`}</tr>`;
    return body + addRow;
  }).join('');
  recalcXN();
}
function recalcXN() {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  rep.tab4.rows.forEach((r, i) => {
    const el = document.getElementById(`xn-row-${i}`);
    if (el) el.textContent = fmtNum(xnRowTotal(rep, r));
  });
  LAB_TEAMS.forEach(t => {
    const el = document.getElementById(`xn-team-${t.id}`);
    if (el) el.textContent = fmtNum(m.teamTotals[t.id].total);
  });
  document.getElementById('xn-foot').innerHTML = m.full
    ? `<tr><td colspan="2">TỔNG SẢN LƯỢNG XÉT NGHIỆM TOÀN KHOA</td><td class="tc">${fmtNum(m.grandTotal)}</td><td class="tc">${fmtNum(m.grandTotal)}</td></tr>`
    : `<tr><td colspan="2">TỔNG SẢN LƯỢNG XÉT NGHIỆM TOÀN KHOA</td><td class="tc">${fmtNum(m.sumHC)}</td><td class="tc">${fmtNum(m.sumTT)}</td><td class="tc">${fmtNum(m.grandTotal)}</td><td class="tc">${fmtNum(m.grandTotal)}</td></tr>`;
}

/* ---------- IV.3 Ca bệnh đặc biệt ---------- */
function renderCasesList() {
  const rep = getCurrentReport();
  const container = document.getElementById('cases-container');
  if (!rep.tab5.length) {
    container.innerHTML = `<div class="empty-box"><b>Chưa có ca bệnh đặc biệt trong ngày ${formatDateVN(currentDate)}</b><span>Bấm “+ Thêm ca bệnh”.</span></div>`;
    return;
  }
  const ph = {
    hhtm: 'Nhận xét HH – TM (tích Truyền máu để điền chi tiết truyền)',
    hsmd: 'VD: CK tăng cao > 3000 → pha loãng nước cất 1/10: 28000',
    vs: 'VD: Cấy máu dương tính, định danh...',
    shpt: 'VD: PCR viêm màng não: Mumps dương tính',
    gpb: 'VD: Kết quả mô bệnh học / tế bào học...'
  };
  container.innerHTML = rep.tab5.map((c, idx) => `
    <div class="case-card">
      <div class="case-head">
        <span class="case-no">#${idx + 1}</span>
        <input class="input strong" style="max-width:170px" value="${escapeHtml(c.sid)}" data-case-idx="${idx}" data-key="sid" placeholder="SID" />
        <input class="input strong grow" value="${escapeHtml(c.ten)}" data-case-idx="${idx}" data-key="ten" placeholder="Tên bệnh nhân" />
        <input class="input" style="max-width:220px" value="${escapeHtml(c.khoa)}" data-case-idx="${idx}" data-key="khoa" placeholder="Khoa / phòng" />
        <button class="icon-btn danger" data-case-del="${idx}" title="Xóa ca">✕</button>
      </div>
      <label class="field sm"><span>Chẩn đoán</span><input value="${escapeHtml(c.chanDoan)}" data-case-idx="${idx}" data-key="chanDoan" placeholder="Chẩn đoán lâm sàng" /></label>
      <div class="case-teams">
        ${LAB_TEAMS.map(t => `<div class="field sm team-field" style="--team:${t.color}"><span>${t.name}</span>
          <textarea rows="2" data-case-idx="${idx}" data-key="${t.id}" placeholder="${ph[t.id]}">${escapeHtml(c[t.id] || '')}</textarea>
          ${t.id === 'hhtm' ? `<label class="mini-check tm-check"><input type="checkbox" data-case-idx="${idx}" ${c.truyenMau ? 'checked' : ''} />🩸 Truyền máu</label>` : ''}</div>`).join('')}
      </div>
      ${c.truyenMau ? `<div class="case-sub tone-red tm-box">
        <b>🩸 Truyền máu</b>
        <div class="tm-grid">
          ${TM_FIELDS.map(([k, l, type, phd]) => `<label class="field sm"><span>${l}</span><input type="${type}" value="${escapeHtml(c.tm[k])}" data-case-idx="${idx}" data-group="tm" data-key="${k}" ${phd ? `placeholder="${phd}"` : ''} /></label>`).join('')}
        </div></div>` : ''}
    </div>`).join('');
}

function addCaseCard() {
  getCurrentReport().tab5.push(emptyCase());
  renderCasesList();
  persistDB('tab5');
  const ins = document.querySelectorAll('#cases-container input[data-key="sid"]');
  ins[ins.length - 1]?.focus();
}
