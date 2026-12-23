/* =========================================================================
   VIEW: NHẬP BÁO CÁO (3 BƯỚC: I–II, III–IV, IV.3)
   ========================================================================= */
function initEntry() {
  document.querySelectorAll('#tab-bar .step').forEach(b => b.addEventListener('click', () => selectTab(Number(b.dataset.tab))));
  document.getElementById('step-prev').addEventListener('click', () => selectTab(Math.max(1, currentTab - 1)));
  document.getElementById('step-next').addEventListener('click', () => {
    if (currentTab < STEP_COUNT) selectTab(currentTab + 1);
    else switchView('iso');
  });

  // Simple bound fields
  document.querySelectorAll('[data-tab][data-field]').forEach(el => el.addEventListener('input', () => handleFieldInput(el)));

  /* ---- I. Ca trực ---- */
  const staff = document.getElementById('staff-list');
  staff.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.staff === undefined) return;
    const t1 = getCurrentReport().tab1, i = Number(el.dataset.staff);
    /* Trình duyệt tự điền đường link → trả lại giá trị cũ, KHÔNG coi là thay đổi */
    if (cleanAutofill(el.value) !== el.value) { el.value = t1.staff[i] || ''; showToast('⚠ Ô nhân sự trực không nhận đường link – vui lòng gõ họ tên'); return; }
    if ((t1.staff[i] || '') === el.value) return;
    t1.staff[i] = el.value;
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

  /* ---- II.2 Gửi mẫu đi (3 nhóm) ---- */
  initGuiGroups();

  /* ---- II.2 Ngoại viện ---- */
  [['nhanNgoai', 'ext-in-body', 'ext-in-add']].forEach(([list, bodyId, addId]) => {
    const body = document.getElementById(bodyId);
    const h = e => {
      const el = e.target;
      if (el.dataset.ext === undefined) return;
      const row = getCurrentReport().tab2[list][Number(el.dataset.ext)];
      row[el.dataset.key] = el.value;
      if (el.dataset.key === 'sid') {
        extRecount(getCurrentReport().tab2[list]);
        getCurrentReport().tab2[list].forEach((r, k) => { const c = body.querySelector(`[data-somau="${k}"]`); if (c) c.textContent = r.soMau; });
      }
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
      extRecount(getCurrentReport().tab2[list]);
      renderExtTables();
      persistDB('tab2');
    });
    document.getElementById(addId).addEventListener('click', e => {
      const b = e.target.closest('[data-add-unit]');
      if (!b) return;
      getCurrentReport().tab2[list].push(emptyExtRow(b.dataset.addUnit));
      extRecount(getCurrentReport().tab2[list]);
      renderExtTables();
      persistDB('tab2');
      const ins = body.querySelectorAll('input[data-key=sid]');
      ins[ins.length - 1]?.focus();
    });
  });

  /* ---- III. Thiết bị ---- */
  const eq = document.getElementById('equip-table-body');
  const eqHandler = e => {
    const el = e.target;
    if (el.dataset.eqIdx === undefined) return;
    const dev = getCurrentReport().tab3.devices[Number(el.dataset.eqIdx)];
    dev[el.dataset.key] = el.value;
    if (el.dataset.key === 'moTa') recalcQC();
    if (el.tagName === 'SELECT') el.className = selectToneClass(el.dataset.key, el.value);
    persistDB('tab3');
  };
  eq.addEventListener('input', e => { if (e.target.tagName !== 'SELECT') eqHandler(e); });
  eq.addEventListener('change', e => { if (e.target.tagName === 'SELECT') eqHandler(e); });
  eq.addEventListener('click', e => {
    const add = e.target.closest('[data-add-dev]');
    if (add) { addEquipRow(add.dataset.addDev); return; }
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

  document.getElementById('btn-copy-blood').addEventListener('click', copyPrevBlood);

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
  /* Một số trình duyệt chỉ báo 'change' cho ô giờ / ngày */
  cc.addEventListener('change', e => {
    const el = e.target;
    if (!el.dataset.dt || el.dataset.caseIdx === undefined) return;
    const c = getCurrentReport().tab5[Number(el.dataset.caseIdx)], v = tmDateTimeValue(el);
    if (c.tm[el.dataset.key] !== v) { c.tm[el.dataset.key] = v; persistDB('tab5'); }
  });
  cc.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.caseIdx === undefined || el.type === 'checkbox') return;
    const c = getCurrentReport().tab5[Number(el.dataset.caseIdx)];
    if (el.dataset.nc !== undefined) {
      const x = c.nc[Number(el.dataset.nc)];
      if (el.dataset.key === 'tt') { if (hasText(el.value)) x.tt[currentDate] = el.value; else delete x.tt[currentDate]; }
      else x[el.dataset.key] = el.value;
      const st = ncStatus(x, currentDate), b = cc.querySelector(`[data-nc-st="${el.dataset.caseIdx}-${el.dataset.nc}"]`);
      if (b) { b.textContent = st.label; b.className = `nc-st nc-${st.cls}`; }
      el.closest('tr').classList.toggle('nc-need', ncPending(x) && !hasText(x.tt[currentDate]));
      persistDB('tab5');
      return;
    }
    if (el.dataset.xnTeam !== undefined) { c.xnTen[el.dataset.xnTeam][Number(el.dataset.xnK)].kq = el.value; persistDB('tab5'); return; }
    if (el.dataset.group === 'tm') c.tm[el.dataset.key] = el.dataset.dt ? tmDateTimeValue(el) : el.value;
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
  /* Chọn khoa → sắp lại danh sách ca theo thứ tự HSTC-CC → Sơ sinh → Khoa khác */
  cc.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.caseKhoa !== undefined) {
      const c = getCurrentReport().tab5[Number(el.dataset.caseKhoa)];
      if (el.value === 'khac') { khoaKhacOpen.add(c.id); if (khoaRank(c.khoa) !== 2) c.khoa = ''; }
      else { khoaKhacOpen.delete(c.id); c.khoa = el.value; }
      sortCurrentCases();
      renderCasesList();
      persistDB('tab5');
      if (el.value === 'khac') { const i = getCurrentReport().tab5.indexOf(c); const t = cc.querySelector(`[data-case-idx="${i}"][data-key="khoa"]`); if (t) t.focus(); }
      return;
    }
    if (el.dataset.key === 'khoa' && el.dataset.caseIdx !== undefined && sortCurrentCases()) { renderCasesList(); persistDB('tab5'); }
  });
  cc.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.xnAdd !== undefined) { e.preventDefault(); addCaseXn(e.target); } });
  cc.addEventListener('change', e => { if (e.target.dataset.xnAdd !== undefined) addCaseXn(e.target); });
  /* Đổi SID / tên → cập nhật cột KQ của ngày gần nhất */
  cc.addEventListener('change', e => { if (['sid', 'ten'].includes(e.target.dataset.key) && e.target.dataset.caseIdx !== undefined) refreshCasePrev(Number(e.target.dataset.caseIdx)); });
  cc.addEventListener('click', e => {
    if (e.target.closest('#btn-carry-cases')) {
      if (isLocked(currentDate)) return;
      const rep = getCurrentReport(), plan = carryPlan(currentDate);
      plan.add.forEach(({ c, pend }) => rep.tab5.push(copyCaseForDay(c, pend)));
      plan.nc.forEach(({ cur, x }) => { cur.nc = cur.nc || []; cur.nc.push(JSON.parse(JSON.stringify(x))); });
      renderCasesList();
      persistDB('tab5');
      return;
    }
    if (e.target.closest('#btn-copy-cases')) { openCopyCases(); return; }
    const xr = e.target.closest('[data-xn-rm]');
    if (xr) {
      if (isLocked(currentDate)) return;
      const [ci, team, k] = xr.dataset.xnRm.split('|');
      const c = getCurrentReport().tab5[Number(ci)];
      c.xnTen[team].splice(Number(k), 1);
      if (!c.xnTen[team].length) delete c.xnTen[team];
      renderCasesList();
      persistDB('tab5');
      return;
    }
    const xa = e.target.closest('[data-xn-addbtn]');
    if (xa) { addCaseXn(xa.parentElement.querySelector('[data-xn-add]')); return; }
    const stb = e.target.closest('[data-case-stop]');
    if (stb) {
      if (isLocked(currentDate)) return;
      const c = getCurrentReport().tab5[Number(stb.dataset.caseStop)];
      c.ngungTD = !c.ngungTD;
      renderCasesList();
      persistDB('tab5');
      showToast(c.ngungTD ? `⏹ ${c.ten || c.sid || 'Ca'}: ngừng theo dõi – vẫn có trong báo cáo hôm nay, KHÔNG chuyển sang ngày sau` : `▶ ${c.ten || c.sid || 'Ca'}: tiếp tục theo dõi`);
      return;
    }
    const nb = e.target.closest('[data-nc-add], [data-nc-done], [data-nc-del]');
    if (nb) {
      if (isLocked(currentDate)) return;
      const rep = getCurrentReport();
      if (nb.dataset.ncAdd !== undefined) rep.tab5[Number(nb.dataset.ncAdd)].nc.push(newNC(nb.dataset.type, currentDate));
      else {
        const [ci, ni] = (nb.dataset.ncDone || nb.dataset.ncDel).split('-').map(Number);
        const c = rep.tab5[ci], x = c.nc[ni];
        if (nb.dataset.ncDone !== undefined) { x.daTra = !x.daTra; x.traNgay = x.daTra ? currentDate : ''; }
        else { if (!confirm(`Xóa ${ncTitle(x)} khỏi báo cáo ngày này?`)) return; c.nc.splice(ni, 1); }
      }
      renderCasesList();
      persistDB('tab5');
      return;
    }
    const sb = e.target.closest('[data-case-src]');
    if (sb) {
      if (isLocked(currentDate)) return;
      const c = getCurrentReport().tab5[Number(sb.dataset.caseSrc)];
      c.nguon = c.nguon === sb.dataset.src ? '' : sb.dataset.src;
      renderCasesList();
      persistDB('tab5');
      return;
    }
    const b = e.target.closest('[data-case-del]');
    if (!b || !confirm('Xóa ca bệnh này?')) return;
    getCurrentReport().tab5.splice(Number(b.dataset.caseDel), 1);
    renderCasesList();
    persistDB('tab5');
  });
}

function selectTab(n) {
  currentTab = Math.min(Math.max(1, n), STEP_COUNT);
  const shown = STEPS[currentTab - 1].tabs;
  document.querySelectorAll('#tab-bar .step').forEach(b => b.classList.toggle('active', Number(b.dataset.tab) === currentTab));
  for (let i = 1; i <= TAB_COUNT; i++) document.getElementById(`tab-panel-${i}`).classList.toggle('active', shown.includes(i));
  document.getElementById('step-label').textContent = `Bước ${currentTab} / ${STEP_COUNT}`;
  document.getElementById('step-prev').disabled = currentTab === 1;
  document.getElementById('step-next').textContent = currentTab === STEP_COUNT ? 'Xem biểu mẫu in →' : 'Bước tiếp →';
}

function renderAllEntryViews() {
  const rep = getCurrentReport();
  document.querySelectorAll('[data-tab][data-field]').forEach(el => {
    const v = rep[`tab${el.dataset.tab}`]?.[el.dataset.field];
    el.value = (el.type === 'number' && !v) ? '' : (v ?? '');
    if (el.type === 'number') el.placeholder = '0';
  });
  renderStaffList();
  renderExtTables();
  renderGuiGroups();
  renderEquipmentTable();
  renderBloodTable();
  renderDich();
  renderXN();
  renderCasesList();
  recalcEntrySummaries();
  selectTab(currentTab);
  applyLockState();
}

/* Ngày đã khóa (Admin CSDL): hiện banner, khóa toàn bộ ô nhập / nút thêm / xóa; Admin có nút khóa / mở khóa */
function applyLockState() {
  const view = document.getElementById('view-entry');
  const banner = document.getElementById('lock-banner');
  const locked = isLocked(currentDate);
  view.classList.toggle('is-locked', locked);
  view.querySelectorAll('.tab-panel input, .tab-panel textarea, .tab-panel select, .tab-panel button').forEach(el => {
    if (locked) { if (!el.disabled) { el.disabled = true; el.dataset.lockDis = '1'; } }
    else if (el.dataset.lockDis) { el.disabled = false; delete el.dataset.lockDis; }
  });
  ['btn-save', 'btn-save-2'].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = locked; });
  /* Nút khóa / mở khóa luôn hiện (có CSDL chung); bấm thì hỏi mật khẩu Admin, máy chủ kiểm tra */
  const lockBtn = !dbUrl() ? '' : locked
    ? `<button class="btn btn-sm btn-ghost" data-lock-day="0">🔓 Mở khóa (Admin)</button>`
    : `<button class="btn btn-sm btn-ghost" data-lock-day="1">🔒 Khóa ngày này (Admin)</button>`;
  if (locked) {
    banner.className = 'lock-banner locked';
    banner.innerHTML = `<div><b>🔒 Báo cáo ngày ${formatDateVN(currentDate)} đã KHÓA – ${escapeHtml(lockText(currentDate))}</b><span>Chỉ xem: mọi máy không thể thêm, sửa hoặc xóa dữ liệu của ngày này (các ô đã chuyển xám).</span></div>${lockBtn}`;
    banner.hidden = false;
  } else if (lockBtn) {
    banner.className = 'lock-banner open';
    banner.innerHTML = `<div><span>Báo cáo ngày ${formatDateVN(currentDate)} đang mở – nhập / sửa được. Khi đã duyệt xong, Admin bấm khóa để không ai sửa, xóa được nữa.</span></div>${lockBtn}`;
    banner.hidden = false;
  } else banner.hidden = true;
  const ib = document.getElementById('iso-lock-badge');
  if (ib) { ib.hidden = !locked; ib.title = locked ? lockText(currentDate) : ''; }
}

async function toggleDayLock(date, lock) {
  if (lock && isDirty(date)) {
    try { await saveReport(date, { silent: true }); } catch (e) { /* vẫn hỏi khóa */ }
  }
  const ans = await askAdminPass(lock ? `🔒 Khóa báo cáo ngày ${formatDateVN(date)}` : `🔓 Mở khóa báo cáo ngày ${formatDateVN(date)}`,
    lock ? `Sau khi khóa, <b>mọi máy</b> chỉ xem được báo cáo ngày ${formatDateVN(date)}: các ô chuyển xám, không thêm / sửa / xóa được (máy chủ cũng chặn ghi). Nhập người khóa và mật khẩu Admin CSDL.`
      : `Mở khóa để cho phép sửa báo cáo ngày ${formatDateVN(date)}. Nhập người mở khóa và mật khẩu Admin CSDL.`,
    lock ? '🔒 Khóa ngày' : '🔓 Mở khóa');
  if (!ans) return;
  try {
    await setDayLock(date, lock, ans.pass, ans.nguoi);
    showToast(lock ? `🔒 Đã khóa ngày ${formatDateVN(date)}` : `🔓 Đã mở khóa ngày ${formatDateVN(date)}`);
  } catch (err) {
    showToast(`❌ ${err.message}`);
  }
  renderCurrentView();
  updateSaveState();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lock-day]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  toggleDayLock(b.dataset.date || currentDate, b.dataset.lockDay === '1');
}, true);

function handleFieldInput(el) {
  const rep = getCurrentReport();
  const tabKey = `tab${el.dataset.tab}`;
  const val = el.type === 'number' ? num(el.value) : el.value;
  if (el.type !== 'number' && cleanAutofill(val) !== val) { el.value = rep[tabKey][el.dataset.field] || ''; return; }   // tự điền link
  if (rep[tabKey][el.dataset.field] === val) return;   // không đổi → không đánh dấu chưa lưu
  rep[tabKey][el.dataset.field] = val;
  recalcEntrySummaries();
  persistDB(tabKey);
}

function updateTabDots() {
  const flags = stepFillFlags(getCurrentReport());
  flags.forEach((filled, i) => {
    const dot = document.getElementById(`dot-tab-${i + 1}`);
    if (dot) dot.classList.toggle('filled', filled);
  });
  document.getElementById('nav-progress').textContent = `${flags.filter(Boolean).length}/${STEP_COUNT}`;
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
      <input type="text" class="input" value="${escapeHtml(s)}" data-staff="${i}" name="nv-truc-${i}" autocomplete="off" placeholder="Họ tên / chức danh nhân sự trực" />
      <label class="leader-pick" title="Chọn làm Trưởng tua / Trưởng kíp">
        <input type="radio" name="leader" value="${i}" ${i === t1.leader ? 'checked' : ''} />
        <span>${i === t1.leader ? '★ Trưởng tua · Người lập' : 'Trưởng tua'}</span>
      </label>
      ${t1.staff.length > 1 ? `<button class="icon-btn danger" data-staff-del="${i}" title="Xóa">✕</button>` : ''}
    </div>`).join('');
}

/* ---------- II.2 Ngoại viện ---------- */
function extSelectClass(key, val) {
  if (key === 'traKQ') return `select ${val === 'Đã trả' ? 'ok' : 'warn'}`;
  return 'select';
}
function renderExtTables() {
  const t2 = getCurrentReport().tab2;
  const head = `<tr><th>STT</th><th class="tl">Đơn vị</th><th title="Tự cộng theo mã bệnh nhân (SID)">Số mẫu<br/><small>(theo SID)</small></th><th class="tl">SID</th><th class="tl">Họ tên BN</th><th class="tl">Chẩn đoán</th><th class="tl">Khoa</th><th class="tl">Chỉ định</th><th>Trả KQ</th><th class="tl">Người trả</th><th>Qua</th><th></th></tr>`;
  document.getElementById('ext-head-in').innerHTML = head;
  const body = (list, units, dlId) => t2[list].map((r, i) => `
    <tr>
      <td class="tc muted">${i + 1}</td>
      <td><input class="cell-input wide" list="${dlId}" value="${escapeHtml(r.donVi)}" data-ext="${i}" data-key="donVi" placeholder="Đơn vị" /></td>
      <td class="tc"><b class="somau" data-somau="${i}" title="Tự cộng theo SID: số dòng cùng mã bệnh nhân">${num(r.soMau) || 1}</b></td>
      <td><input class="cell-input sm" value="${escapeHtml(r.sid)}" data-ext="${i}" data-key="sid" placeholder="SID" /></td>
      <td><input class="cell-input md" value="${escapeHtml(r.ten)}" data-ext="${i}" data-key="ten" placeholder="Họ tên" /></td>
      <td><input class="cell-input md" value="${escapeHtml(r.chanDoan)}" data-ext="${i}" data-key="chanDoan" placeholder="Chẩn đoán" /></td>
      <td><input class="cell-input md" value="${escapeHtml(r.khoa)}" data-ext="${i}" data-key="khoa" placeholder="Khoa" /></td>
      <td><input class="cell-input wide" value="${escapeHtml(r.chiDinh)}" data-ext="${i}" data-key="chiDinh" placeholder="VD: Vancomycin..." /></td>
      <td class="tc"><select class="${extSelectClass('traKQ', r.traKQ)}" data-ext="${i}" data-key="traKQ">${optList(['Chưa trả', 'Đã trả'], r.traKQ)}</select></td>
      <td><input class="cell-input md" value="${escapeHtml(r.nguoiTra)}" data-ext="${i}" data-key="nguoiTra" placeholder="Ai trả" /></td>
      <td class="tc"><select class="select" data-ext="${i}" data-key="kenh">${optList(EXT_CHANNELS, r.kenh)}</select></td>
      <td class="tc"><button class="icon-btn danger" data-ext-del="${i}" title="Xóa dòng">✕</button></td>
    </tr>`).join('') || `<tr><td colspan="12" class="empty">Không có mẫu. Bấm nút bên dưới để thêm.</td></tr>`;
  document.getElementById('ext-in-body').innerHTML = body('nhanNgoai', EXT_IN_UNITS, 'dl-ext-in');
  const addBtns = (units, dlId) => units.map(u => `<button class="btn btn-ghost btn-sm" data-add-unit="${escapeHtml(u)}">+ ${escapeHtml(u)}</button>`).join('') +
    `<button class="btn btn-ghost btn-sm" data-add-unit="">+ Đơn vị khác</button>
     <datalist id="${dlId}">${units.map(u => `<option value="${escapeHtml(u)}">`).join('')}</datalist>`;
  document.getElementById('ext-in-add').innerHTML = addBtns(EXT_IN_UNITS, 'dl-ext-in');
}

/* ---------- II.2 Gửi mẫu đi: 3 nhóm (Tư nhân / Viện HHTM / BV Hà Đông) ---------- */
/* Tên XN đã dùng trước đây theo từng nhóm (quét toàn bộ báo cáo), xếp theo số lần dùng */
function guiNameHistory(gid) {
  const cnt = {};
  Object.values(reportsDB).forEach(rep => (rep?.tab2?.guiNhom?.[gid] || []).forEach(r => {
    const t = String(r.ten || '').trim(); if (t) cnt[t] = (cnt[t] || 0) + 1;
  }));
  return Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b, 'vi'));
}
function guiFootHtml(gid) {
  const t = computeMetrics(getCurrentReport()).guiTotals[gid] || { sl: 0, tra: 0, cho: 0 };
  return `<tr><td colspan="2">Tổng nhóm</td><td class="tc">${t.sl}</td><td class="tc">${t.tra}</td><td class="tc"><span class="cho-pill ${t.cho ? 'on' : ''}">${t.cho}</span></td><td colspan="2"></td></tr>`;
}
function renderGuiGroups() {
  const box = document.getElementById('gui-groups');
  if (!box) return;
  const g = getCurrentReport().tab2.guiNhom;
  box.innerHTML = GUI_GROUPS.map(G => {
    const rows = g[G.id] || [];
    const hist = guiNameHistory(G.id);
    const used = new Set(rows.map(r => String(r.ten).trim()));
    const quick = hist.filter(n => !used.has(n)).slice(0, 6);
    return `<div class="gui-group" data-gid="${G.id}">
      <div class="gui-head"><b>${escapeHtml(G.label)}</b><span class="badge" data-gui-badge="${G.id}"></span></div>
      <div class="table-wrap"><table class="table table-gui">
        <thead><tr><th>#</th><th class="tl">Tên xét nghiệm</th><th>Số lượng</th><th>Đã trả KQ</th><th>Còn chờ</th><th class="tl">Ghi chú</th><th></th></tr></thead>
        <tbody>${rows.map((r, i) => {
          const cho = guiCho(r);
          return `<tr data-row="${i}">
            <td class="tc muted">${i + 1}</td>
            <td><input class="cell-input wide" list="dl-gui-${G.id}" value="${escapeHtml(r.ten)}" data-gk="ten" placeholder="Chọn hoặc gõ tên XN" /></td>
            <td class="tc"><input class="cell-input num" type="number" min="0" value="${num(r.sl) || ''}" data-gk="sl" placeholder="0" /></td>
            <td class="tc nowrap"><input class="cell-input num" type="number" min="0" value="${num(r.daTra) || ''}" data-gk="daTra" placeholder="0" /><button type="button" class="mini-btn" data-gui-full title="Đã trả đủ">✓ đủ</button></td>
            <td class="tc"><span class="cho-pill ${cho ? 'on' : ''}" data-cho>${cho ? cho : '✓'}</span></td>
            <td><input class="cell-input md" value="${escapeHtml(r.ghiChu)}" data-gk="ghiChu" placeholder="Ghi chú" /></td>
            <td class="tc"><button class="icon-btn danger" data-gui-del title="Xóa dòng">✕</button></td></tr>`;
        }).join('') || `<tr><td colspan="7" class="empty">Chưa có mẫu gửi.</td></tr>`}</tbody>
        <tfoot data-gui-foot="${G.id}">${rows.length ? guiFootHtml(G.id) : ''}</tfoot>
      </table></div>
      <div class="btn-row gui-add">
        <button class="btn btn-ghost btn-sm" data-gui-add="">+ Thêm XN</button>
        ${quick.map(n => `<button class="btn btn-ghost btn-sm chip" data-gui-add="${escapeHtml(n)}" title="Thêm nhanh">+ ${escapeHtml(n)}</button>`).join('')}
      </div>
      <datalist id="dl-gui-${G.id}">${hist.map(n => `<option value="${escapeHtml(n)}">`).join('')}</datalist>
    </div>`;
  }).join('');
  updateGuiTotals(computeMetrics(getCurrentReport()));
}
function updateGuiTotals(m) {
  GUI_GROUPS.forEach(G => {
    const t = m.guiTotals?.[G.id] || { sl: 0, cho: 0, tra: 0 };
    const b = document.querySelector(`[data-gui-badge="${G.id}"]`);
    if (b) b.textContent = `${t.sl} mẫu · trả ${t.tra} · chờ ${t.cho}`;
    const f = document.querySelector(`[data-gui-foot="${G.id}"]`);
    if (f && f.innerHTML) f.innerHTML = guiFootHtml(G.id);
  });
  const all = document.getElementById('gui-total');
  if (all) all.innerHTML = `Tổng gửi mẫu đi: <b>${m.extOut}</b> mẫu · đã trả <b>${m.extOut - m.extOutCho}</b> · còn chờ <b class="${m.extOutCho ? 'txt-warn' : ''}">${m.extOutCho}</b>`;
}
function initGuiGroups() {
  const box = document.getElementById('gui-groups');
  if (!box) return;
  const ctx = el => {
    const grp = el.closest('[data-gid]'), tr = el.closest('[data-row]');
    const rows = getCurrentReport().tab2.guiNhom[grp.dataset.gid];
    return { gid: grp.dataset.gid, rows, i: tr ? Number(tr.dataset.row) : -1, tr };
  };
  box.addEventListener('input', e => {
    const el = e.target; if (!el.dataset.gk) return;
    const { rows, i, tr } = ctx(el); const r = rows[i]; if (!r) return;
    r[el.dataset.gk] = el.type === 'number' ? (el.value === '' ? 0 : Math.max(0, Number(el.value))) : el.value;
    const cho = guiCho(r), c = tr.querySelector('[data-cho]');
    c.textContent = cho ? cho : '✓'; c.classList.toggle('on', cho > 0);
    recalcEntrySummaries();
    persistDB('tab2');
  });
  box.addEventListener('click', e => {
    if (isLocked(currentDate)) return;
    const add = e.target.closest('[data-gui-add]');
    if (add) {
      const { gid, rows } = ctx(add);
      rows.push(newGuiRow(add.dataset.guiAdd));
      renderGuiGroups(); recalcEntrySummaries(); persistDB('tab2'); applyLockState();
      const ins = box.querySelectorAll(`[data-gid="${gid}"] tbody tr:last-child input`);
      (add.dataset.guiAdd ? ins[1] : ins[0])?.focus();
      return;
    }
    const full = e.target.closest('[data-gui-full]');
    if (full) {
      const { rows, i } = ctx(full); rows[i].daTra = num(rows[i].sl);
      renderGuiGroups(); recalcEntrySummaries(); persistDB('tab2'); applyLockState();
      return;
    }
    const del = e.target.closest('[data-gui-del]');
    if (del && confirm('Xóa dòng gửi mẫu này?')) {
      const { rows, i } = ctx(del); rows.splice(i, 1);
      renderGuiGroups(); recalcEntrySummaries(); persistDB('tab2'); applyLockState();
    }
  });
}


function recalcEntrySummaries() {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  document.getElementById('ext-in-badge').textContent = `${m.extIn} mẫu · ${m.extInBN} BN`;
  document.getElementById('ext-out-badge').textContent = `${m.extOut} mẫu · đã trả ${m.extOut - m.extOutCho} · còn chờ ${m.extOutCho}`;
  updateGuiTotals(m);
}

/* ---------- III. Thiết bị ---------- */
function selectToneClass(key, val) {
  return `select ${val === 'Hoạt động tốt' ? 'ok' : val === 'Hỏng / Tạm dừng' ? 'bad' : 'warn'}`;
}

function renderEquipmentTable() {
  const devs = getCurrentReport().tab3.devices;
  const tbody = document.getElementById('equip-table-body');
  const locked = typeof isLocked === 'function' && isLocked(currentDate);
  tbody.innerHTML = LAB_TEAMS.map(t => {
    const rows = devs.map((d, i) => i).filter(i => (TEAM_BY_ID[devs[i].team] ? devs[i].team : 'hsmd') === t.id);
    const group = `<tr class="group-row"><td colspan="5"><span class="dept-dot" style="background:${t.color}"></span>${escapeHtml(t.name)}
      <button class="btn btn-ghost btn-xs add-dev-btn" data-add-dev="${t.id}" ${locked ? 'disabled' : ''}>+ Thêm máy ${escapeHtml(t.short)}</button></td></tr>`;
    const body = rows.length ? rows.map(i => {
      const d = devs[i];
      return `<tr class="${devHasVP(d) ? 'qc-bad' : ''}" id="eq-row-${i}">
      <td><input class="cell-input wide strong dev-name" value="${escapeHtml(d.name)}" title="${escapeHtml(d.name)}" data-eq-idx="${i}" data-key="name" placeholder="Tên máy" /></td>
      <td class="tc"><select class="${selectToneClass('ttb', d.ttb)}" data-eq-idx="${i}" data-key="ttb">${optList(DEV_STATUS, d.ttb)}</select></td>
      <td><input class="cell-input wide" value="${escapeHtml(d.moTa)}" data-eq-idx="${i}" data-key="moTa" placeholder="VD: AST 1-3s level 1" /></td>
      <td><input class="cell-input wide" value="${escapeHtml(d.nhanDinh)}" data-eq-idx="${i}" data-key="nhanDinh" placeholder="Ghi nhận định (VD: Lỗi ngẫu nhiên)" /></td>
      <td class="tc"><button class="icon-btn danger" data-eq-del="${i}" title="Xóa dòng">✕</button></td>
    </tr>`;
    }).join('') : `<tr class="dev-empty"><td colspan="5" class="empty sm">Chưa có máy – bấm “+ Thêm máy ${escapeHtml(t.short)}”.</td></tr>`;
    return group + body;
  }).join('');
  recalcQC();
}

function recalcQC() {
  const rep = getCurrentReport();
  const m = computeMetrics(rep);
  rep.tab3.devices.forEach((d, i) => document.getElementById(`eq-row-${i}`)?.classList.toggle('qc-bad', devHasVP(d)));
  const b = document.getElementById('qc-badge');
  b.textContent = m.qcViPham ? `${m.qcViPham} máy có vi phạm` : 'Không có vi phạm';
  b.classList.toggle('bad', m.qcViPham > 0);
}

function addEquipRow(team) {
  if (typeof isLocked === 'function' && isLocked(currentDate)) return;
  const rep = getCurrentReport();
  rep.tab3.devices.push(newDevice(team || 'hsmd', ''));
  const i = rep.tab3.devices.length - 1;
  renderEquipmentTable();
  persistDB('tab3');
  document.querySelector(`#equip-table-body input[data-eq-idx="${i}"][data-key="name"]`)?.focus();
}

/* ---------- III. Kho máu ---------- */
/* Ngày gần nhất trước ngày đang xem có nhập kho máu */
const bloodTotal = r => Object.values(r?.tab3?.blood || {}).reduce((s, row) => s + Object.values(row || {}).reduce((a, v) => a + num(v), 0), 0);
const prevBloodDay = date => Object.keys(reportsDB).filter(d => d < date && bloodTotal(reportsDB[d]) > 0).sort().pop() || '';
function copyPrevBlood() {
  const pd = prevBloodDay(currentDate);
  if (!pd) { showToast('Các ngày trước (đã tải) chưa có số liệu kho máu để sao chép'); return; }
  const rep = getCurrentReport();
  if (bloodTotal(rep) > 0 && !confirm(`Ngày ${formatDateVN(currentDate)} đã có số liệu kho máu. Ghi đè bằng số liệu ngày ${formatDateVN(pd)}?`)) return;
  rep.tab3.blood = JSON.parse(JSON.stringify(reportsDB[pd].tab3.blood));
  renderBloodTable();
  persistDB('tab3');
  showToast(`📋 Đã sao chép kho máu ngày ${formatDateVN(pd)} – kiểm tra và sửa số túi thay đổi trong ca`);
}
function renderBloodTable() {
  const rep = getCurrentReport();
  const cb = document.getElementById('btn-copy-blood');
  if (cb) { const pd = prevBloodDay(currentDate); cb.textContent = `📋 Sao chép kho máu ngày trước${pd ? ` (${formatDateVN(pd)})` : ''}`; }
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
  document.getElementById('xn-head').innerHTML = `<tr><th class="tl">Tổ chuyên môn</th><th class="tl">Phân nhóm (sửa tên được)</th>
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
            <label class="mini-check" title="Bỏ tích nếu chỉ theo dõi (VD: số lam, số block – hiện là nhánh con, không cộng nhóm, không cộng tổng)"><input type="checkbox" data-xn="${i}" ${x.count ? 'checked' : ''} />Cộng tổng</label>
            <button class="icon-btn danger sm" data-xn-del="${i}" title="Xóa phân nhóm">✕</button>
          </div></td>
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
    if (el) el.textContent = r.count ? fmtNum(xnRowTotal(rep, r)) : '—'; /* nhánh con chỉ hiển thị: không cộng nhóm */
  });
  LAB_TEAMS.forEach(t => {
    const el = document.getElementById(`xn-team-${t.id}`);
    if (el) el.textContent = fmtNum(m.teamTotals[t.id].total);
  });
  document.getElementById('xn-foot').innerHTML = m.full
    ? `<tr><td colspan="2">TỔNG SẢN LƯỢNG XÉT NGHIỆM TOÀN KHOA</td><td class="tc">${fmtNum(m.grandTotal)}</td><td class="tc">${fmtNum(m.grandTotal)}</td></tr>`
    : `<tr><td colspan="2">TỔNG SẢN LƯỢNG XÉT NGHIỆM TOÀN KHOA</td><td class="tc">${fmtNum(m.sumHC)}</td><td class="tc">${fmtNum(m.sumTT)}</td><td class="tc">${fmtNum(m.grandTotal)}</td><td class="tc">${fmtNum(m.grandTotal)}</td></tr>`;
}

/* Vi sinh: các dòng Nuôi cấy / KSĐ + nút thêm */
function ncRowsHtml(c, idx, color) {
  const e = escapeHtml, D = currentDate;
  const rows = (c.nc || []).map((x, ni) => {
    const st = ncStatus(x, D);
    const need = ncPending(x) && !hasText(x.tt[D]);
    const log = ncLog(x, D);
    return `<tr class="nc-row ${need ? 'nc-need' : ''}">
      <td class="case-team" style="--team:${color}"><b>+ ${NC_TYPES[x.loai]}</b></td>
      <td>${log.length ? log.map(l => `<div class="prev-kq"><b>${formatDateVN(l.d).slice(0, 5)}:</b> ${e(l.text)}</div>`).join('') : '<span class="muted">—</span>'}</td>
      <td><div class="nc-line">
          <input class="cell-input nc-mau" value="${e(x.mau)}" data-case-idx="${idx}" data-nc="${ni}" data-key="mau" placeholder="${x.loai === 'NC' ? 'Mẫu: NTA, máu, DNT…' : 'Vi khuẩn / mẫu làm KSĐ'}" />
          <input type="date" class="cell-input nc-date" value="${e(x.ngay)}" data-case-idx="${idx}" data-nc="${ni}" data-key="ngay" title="Ngày ${x.loai === 'NC' ? 'cấy' : 'làm KSĐ'}" />
          <span class="nc-st nc-${st.cls}" data-nc-st="${idx}-${ni}">${st.label}</span>
          <button type="button" class="btn btn-xs ${x.daTra ? 'btn-primary' : 'btn-ghost'}" data-nc-done="${idx}-${ni}">${x.daTra ? '✓ Đã trả' : 'Đã trả'}</button>
          <button type="button" class="icon-btn danger" data-nc-del="${idx}-${ni}" title="Xóa">✕</button>
        </div>
        ${x.daTra && x.traNgay && x.traNgay < D ? '' : `<textarea class="cell-input" rows="1" data-case-idx="${idx}" data-nc="${ni}" data-key="tt" placeholder="Tiến trình ngày ${formatDateVN(D).slice(0, 5)}${need ? ' – cần ghi' : ''}">${e(x.tt[D] || '')}</textarea>`}
        <input class="cell-input nc-kq" value="${e(x.kq)}" data-case-idx="${idx}" data-nc="${ni}" data-key="kq" placeholder="${x.loai === 'NC' ? 'KQ: tên vi khuẩn (khi có)' : 'KQ kháng sinh đồ'}" />
      </td></tr>`;
  }).join('');
  return rows + `<tr class="nc-add-row"><td class="case-team" style="--team:${color}"></td><td colspan="2">
    <button type="button" class="btn btn-ghost btn-xs" data-nc-add="${idx}" data-type="NC">+ Nuôi cấy</button>
    <button type="button" class="btn btn-ghost btn-xs" data-nc-add="${idx}" data-type="KSD">+ KSĐ</button>
    <span class="muted small">Theo dõi ${String(NC_DAYS).padStart(2, '0')} ngày, tự chuyển sang ngày sau tới khi có KQ hoặc bấm “Đã trả”.</span></td></tr>`;
}
/* Thêm tên XN vào cột Tổ của 1 ca (ô nhập data-xn-add="idx|team") */
function addCaseXn(inp) {
  if (!inp || isLocked(currentDate)) return;
  const v = inp.value.trim();
  if (!v) return;
  const [ci, team] = inp.dataset.xnAdd.split('|');
  const c = getCurrentReport().tab5[Number(ci)];
  const list = (c.xnTen[team] = c.xnTen[team] || []);
  v.split(/[;,]\s*/).map(x => x.trim()).filter(Boolean).forEach(x => { if (!list.some(y => y.ten.toLowerCase() === x.toLowerCase())) list.push(newXnItem(x)); });
  inp.value = '';
  renderCasesList();
  persistDB('tab5');
  const last = document.querySelectorAll(`[data-xn-team="${team}"][data-case-idx="${ci}"]`);
  (last[last.length - 1] || document.querySelector(`[data-xn-add="${ci}|${team}"]`))?.focus();   // nhập luôn giá trị XN vừa thêm
}
function xnCellHtml(c, idx, team) {
  return `<div class="xn-add"><input class="cell-input" list="xn-dl-${team}" data-xn-add="${idx}|${team}" placeholder="+ Tên XN" title="Gõ tên XN rồi Enter – mỗi XN 1 hàng để ghi giá trị (nhiều tên cách nhau dấu phẩy)" /><button type="button" class="btn btn-ghost btn-xs" data-xn-addbtn title="Thêm hàng XN">+ XN</button></div>`;
}
/* Mỗi tên XN 1 hàng: Tên XN | giá trị ngày gần nhất | giá trị hôm nay */
function xnRowsHtml(c, idx, t, prev) {
  const e = escapeHtml;
  return caseXn(c, t.id).map((x, k) => `<tr class="xn-row">
    <td class="case-team xn-name" style="--team:${t.color}"><span>${e(x.ten)}</span><button type="button" class="icon-btn danger sm" data-xn-rm="${idx}|${t.id}|${k}" title="Bỏ hàng XN này">✕</button></td>
    <td data-prev="${idx}-xn-${t.id}-${k}">${casePrevCell(prev[xnKey(t.id, x.ten)])}</td>
    <td><input class="cell-input" value="${e(x.kq || '')}" data-case-idx="${idx}" data-xn-team="${t.id}" data-xn-k="${k}" placeholder="Giá trị ${e(x.ten)}" /></td></tr>`).join('');
}
/* Hộp chọn ca của ngày trước để sao chép sang ngày đang nhập */
function openCopyCases() {
  if (isLocked(currentDate)) return;
  const { pd, list } = copyCandidates(currentDate);
  if (!pd || !list.length) { showToast('Không có ca bệnh ở các ngày trước để sao chép'); return; }
  const e = escapeHtml;
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<form class="modal-box wide">
    <h3>📋 Sao chép ca bệnh từ ngày ${formatDateVN(pd)}</h3>
    <p>Chọn các ca cần tiếp tục theo dõi hôm nay (${formatDateVN(currentDate)}). Sao chép: nguồn, Khoa, SID, tên, ngày sinh, chẩn đoán, tên XN và Nuôi cấy/KSĐ còn đang theo dõi. Nội dung các tổ hôm qua hiện ở cột “KQ của ngày gần nhất”.</p>
    <div class="copy-list">${list.map((x, i) => `<label class="copy-item ${x.exists ? 'dis' : ''}">
      <input type="checkbox" name="c${i}" ${x.exists ? 'disabled' : x.stop ? '' : 'checked'} />
      <span><b>${e(x.c.ten || '—')}</b> · SID ${e(x.c.sid || '—')}${x.c.khoa ? ' · ' + e(x.c.khoa) : ''}${x.c.chanDoan ? '<br/><small>' + e(x.c.chanDoan) + '</small>' : ''}
        ${x.pend.length ? `<small class="muted"> · ${x.pend.length} nuôi cấy/KSĐ đang theo dõi</small>` : ''}
        ${x.exists ? '<em class="tag ok">đã có hôm nay</em>' : x.stop ? '<em class="tag">đã ngừng theo dõi</em>' : ''}</span></label>`).join('')}</div>
    <div class="modal-act"><button type="button" class="btn btn-ghost btn-sm" data-all>Chọn tất cả</button><button type="button" class="btn btn-ghost btn-sm" data-none>Bỏ chọn</button>
      <span style="flex:1"></span><button type="button" class="btn btn-ghost btn-sm" data-x>Hủy</button><button type="submit" class="btn btn-primary btn-sm">📋 Sao chép</button></div></form>`;
  document.body.appendChild(back);
  const f = back.querySelector('form');
  const boxes = () => [...f.querySelectorAll('input[type=checkbox]:not(:disabled)')];
  const close = () => back.remove();
  back.querySelector('[data-x]').onclick = close;
  back.querySelector('[data-all]').onclick = () => boxes().forEach(b => { b.checked = true; });
  back.querySelector('[data-none]').onclick = () => boxes().forEach(b => { b.checked = false; });
  back.addEventListener('keydown', ev => { if (ev.key === 'Escape') close(); });
  f.addEventListener('submit', ev => {
    ev.preventDefault();
    const pick = list.filter((x, i) => !x.exists && f[`c${i}`].checked);
    close();
    if (!pick.length) return;
    const rep = getCurrentReport();
    pick.forEach(x => rep.tab5.push(copyCaseForDay(x.c, x.pend)));
    renderCasesList();
    persistDB('tab5');
    showToast(`📋 Đã sao chép ${pick.length} ca từ ngày ${formatDateVN(pd)}`);
  });
}
const casePrevCell = p => p ? `<div class="prev-kq">${escapeHtml(p.text)}</div><small class="prev-date">${formatDateVN(p.date)}</small>` : '<span class="muted">—</span>';
/* Chỉ cập nhật cột KQ của ngày gần nhất của 1 ca (không vẽ lại, giữ con trỏ đang nhập) */
function refreshCasePrev(idx) {
  const c = getCurrentReport().tab5[idx];
  if (!c) return;
  const prev = casePrevResults(currentDate, c);
  [...LAB_TEAMS.map(t => t.id), 'tm'].forEach(k => { const td = document.querySelector(`[data-prev="${idx}-${k}"]`); if (td) td.innerHTML = casePrevCell(prev[k]); });
  LAB_TEAMS.forEach(t => caseXn(c, t.id).forEach((x, k) => { const td = document.querySelector(`[data-prev="${idx}-xn-${t.id}-${k}"]`); if (td) td.innerHTML = casePrevCell(prev[xnKey(t.id, x.ten)]); }));
}
/* ---------- IV.3 Ca bệnh đặc biệt ----------
   Mỗi ca: Khoa – SID – Tên – Chẩn đoán; bảng theo tổ:
   Tổ | KQ của ngày gần nhất (tự lấy theo SID từ báo cáo trước) | Ca tua trực báo cáo */
/* Ô chọn Khoa: HSTC-CC → Khoa Sơ sinh → Khoa khác (tự nhập) */
const khoaKhacOpen = new Set();
function khoaPick(c) {
  const r = khoaRank(c.khoa);
  if (CASE_KHOA.includes(c.khoa)) return c.khoa;
  if (r === 0) return 'HSTC-CC';
  if (r === 1) return 'Khoa Sơ sinh';
  return r === 2 || khoaKhacOpen.has(c.id) ? 'khac' : '';
}
function khoaPickHtml(c, idx) {
  const v = khoaPick(c);
  const opts = [['', '— Chọn khoa —'], ...CASE_KHOA.map(k => [k, k]), ['khac', 'Khoa khác (tự nhập)']];
  return `<span class="khoa-pick"><select class="input" data-case-khoa="${idx}" title="Khoa">${opts.map(([val, l]) => `<option value="${val}" ${v === val ? 'selected' : ''}>${l}</option>`).join('')}</select>${v === 'khac'
    ? `<input class="input" style="max-width:170px" value="${escapeHtml(khoaRank(c.khoa) === 2 ? c.khoa : '')}" data-case-idx="${idx}" data-key="khoa" placeholder="Nhập tên khoa" />` : ''}</span>`;
}
function sortCurrentCases() {
  const rep = getCurrentReport();
  const s = sortCasesByKhoa(rep.tab5);
  if (s.some((c, i) => c !== rep.tab5[i])) { rep.tab5.splice(0, rep.tab5.length, ...s); return true; }
  return false;
}
/* Thời gian truyền máu: ô Giờ + ô Ngày riêng (dễ nhập hơn ô ngày-giờ gộp, không mất khi chưa điền đủ) */
function tmDateTimeHtml(c, idx, k, label) {
  const m = String(c.tm[k] || '').match(/^(\d{4}-\d{2}-\d{2})?T?(\d{2}:\d{2})?/) || [];
  const at = `data-case-idx="${idx}" data-group="tm" data-key="${k}"`;
  return `<div class="field sm"><span>${label}</span><div class="dt-pair">
    <input type="time" class="dt-time" value="${m[2] || ''}" ${at} data-dt="time" title="Giờ" />
    <input type="date" class="dt-date" value="${m[1] || ''}" ${at} data-dt="date" title="Ngày (tự điền ngày báo cáo khi nhập giờ)" /></div></div>`;
}
function tmDateTimeValue(el) {
  const box = el.closest('.dt-pair');
  const tEl = box.querySelector('.dt-time'), dEl = box.querySelector('.dt-date');
  if (tEl.value && !dEl.value) dEl.value = currentDate;
  return dEl.value || tEl.value ? `${dEl.value}T${tEl.value}` : '';
}
function renderCasesList() {
  const rep = getCurrentReport();
  sortCurrentCases(); /* luôn hiển thị theo thứ tự HSTC-CC → Sơ sinh → Khoa khác */
  const container = document.getElementById('cases-container');
  const plan = carryPlan(currentDate);
  const nCarry = plan.add.length + plan.nc.length;
  const carryWhat = [...plan.add.map(a => escapeHtml(a.c.ten || a.c.sid) + (a.pend.length ? ` (${a.pend.length} nuôi cấy/KSĐ)` : '')),
    ...plan.nc.map(n => escapeHtml(n.cur.ten || n.cur.sid) + ': ' + escapeHtml(ncTitle(n.x)))];
  const carry = nCarry
    ? `<div class="carry-bar">↪ Từ ngày ${formatDateVN(plan.pd)} còn <b>${nCarry}</b> mục chưa có hôm nay: ${carryWhat.join(', ')}
        <button class="btn btn-ghost btn-xs" id="btn-carry-cases">Chuyển sang hôm nay</button></div>` : '';
  const cand = copyCandidates(currentDate);
  const tools = `<div class="case-tools"><button class="btn btn-ghost btn-sm" id="btn-copy-cases">📋 Sao chép ca bệnh hôm trước${cand.list.length ? ` (${formatDateVN(cand.pd)} · ${cand.list.length} ca)` : ''}</button>
    <span class="muted small">${cand.list.length ? 'Ca không cần theo dõi nữa: bấm <b>⏹ Ngừng theo dõi</b> (không chuyển sang ngày sau) hoặc <b>✕</b> để xóa khỏi ngày này.' : 'Các ngày trước (đã tải) chưa có ca bệnh có SID / tên để sao chép.'}</span></div>`;
  const dls = LAB_TEAMS.map(t => `<datalist id="xn-dl-${t.id}">${xnNameHistory(t.id).map(n => `<option value="${escapeHtml(n)}"></option>`).join('')}</datalist>`).join('');
  if (!rep.tab5.length) {
    container.innerHTML = tools + carry + `<div class="empty-box"><b>Chưa có ca bệnh đặc biệt trong ngày ${formatDateVN(currentDate)}</b><span>Bấm “+ Thêm ca bệnh”.</span></div>`;
    return;
  }
  const ph = {
    hhtm: 'VD: Hb 75 g/L, TC 20 G/L…',
    hsmd: 'VD: CK tăng cao > 3000 → pha loãng 1/10: 28000',
    vs: 'VD: Cấy máu dương tính, định danh...',
    shpt: 'VD: PCR viêm màng não: Mumps dương tính',
    gpb: 'VD: Kết quả mô bệnh học / tế bào học...'
  };
  container.innerHTML = dls + tools + carry + rep.tab5.map((c, idx) => {
    const prev = casePrevResults(currentDate, c);
    return `
    <div class="case-card ${c.ngungTD ? 'stopped' : ''}">
      <div class="case-head">
        <span class="case-no">#${idx + 1}</span>
        <span class="src-pick" title="Nguồn ca">${CASE_SOURCES.map(src => `<button type="button" class="src-tag ${src.id === 'CC-HSTC' ? 'src-cc' : 'src-ps'} ${c.nguon === src.id ? 'on' : ''}" data-case-src="${idx}" data-src="${src.id}" title="${src.desc}">${src.label}</button>`).join('')}</span>
        ${khoaPickHtml(c, idx)}
        <input class="input strong" style="max-width:150px" value="${escapeHtml(c.sid)}" data-case-idx="${idx}" data-key="sid" placeholder="SID" />
        <input class="input strong grow" value="${escapeHtml(c.ten)}" data-case-idx="${idx}" data-key="ten" placeholder="Tên bệnh nhân" />
        <label class="ns-field" title="Ngày tháng năm sinh">NS <input type="date" class="input" value="${escapeHtml(c.ngaySinh || '')}" data-case-idx="${idx}" data-key="ngaySinh" /></label>
        <button type="button" class="btn btn-xs ${c.ngungTD ? 'btn-dark' : 'btn-ghost'}" data-case-stop="${idx}" title="Ca không cần theo dõi nữa: vẫn báo cáo hôm nay nhưng không chuyển sang ngày sau">${c.ngungTD ? '▶ Theo dõi tiếp' : '⏹ Ngừng theo dõi'}</button>
        <button class="icon-btn danger" data-case-del="${idx}" title="Xóa ca khỏi ngày này">✕</button>
      </div>${c.ngungTD ? '<div class="stop-note">⏹ Đã ngừng theo dõi – ca vẫn có trong báo cáo hôm nay, không tự chuyển / sao chép sang ngày sau.</div>' : ''}
      <label class="field sm"><span>Chẩn đoán</span><input value="${escapeHtml(c.chanDoan)}" data-case-idx="${idx}" data-key="chanDoan" placeholder="Chẩn đoán lâm sàng" /></label>
      <div class="table-wrap"><table class="table case-tbl">
        <thead><tr><th class="tl" style="width:20%">Tổ / Tên XN</th><th class="tl" style="width:32%">KQ của ngày gần nhất</th><th class="tl">Ca tua trực báo cáo</th></tr></thead>
        <tbody>${LAB_TEAMS.map(t => `<tr>
          <td class="case-team" style="--team:${t.color}"><b>${t.short}</b>${xnCellHtml(c, idx, t.id)}</td>
          <td data-prev="${idx}-${t.id}">${casePrevCell(prev[t.id])}</td>
          <td><textarea class="cell-input" rows="2" data-case-idx="${idx}" data-key="${t.id}" placeholder="${ph[t.id]}">${escapeHtml(c[t.id] || '')}</textarea></td></tr>
          ${xnRowsHtml(c, idx, t, prev)}
          ${t.id === 'hhtm' ? `<tr class="tm-row">
            <td class="case-team" style="--team:${t.color}"><label class="mini-check tm-check"><input type="checkbox" data-case-idx="${idx}" ${c.truyenMau ? 'checked' : ''} />🩸 Truyền máu</label></td>
            <td data-prev="${idx}-tm">${casePrevCell(prev.tm)}</td>
            <td>${c.truyenMau ? `<div class="tm-grid">${TM_FIELDS.map(([k, l, type, phd]) => type === 'datetime-local' ? tmDateTimeHtml(c, idx, k, l) : `<label class="field sm"><span>${l}</span><input type="${type}" value="${escapeHtml(c.tm[k])}" data-case-idx="${idx}" data-group="tm" data-key="${k}" ${phd ? `placeholder="${phd}"` : ''} /></label>`).join('')}</div>` : '<span class="muted small">Tích “Truyền máu” nếu có truyền trong ca trực</span>'}</td></tr>` : ''}${t.id === 'vs' ? ncRowsHtml(c, idx, t.color) : ''}`).join('')}
        </tbody></table></div>
    </div>`;
  }).join('');
}

function addCaseCard() {
  getCurrentReport().tab5.push(emptyCase());
  renderCasesList();
  persistDB('tab5');
  const ins = document.querySelectorAll('#cases-container input[data-key="sid"]');
  ins[ins.length - 1]?.focus();
}
