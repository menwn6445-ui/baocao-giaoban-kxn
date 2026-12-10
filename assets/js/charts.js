/* =========================================================================
   LIGHTWEIGHT SVG CHARTS (không phụ thuộc thư viện ngoài)
   ========================================================================= */
const Charts = (() => {
  const NS = 'http://www.w3.org/2000/svg';

  function niceMax(v) {
    if (v <= 0) return 1;
    const exp = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / exp;
    const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return nf * exp;
  }

  function tooltipEl(container) {
    let t = container.querySelector('.chart-tip');
    if (!t) {
      t = document.createElement('div');
      t.className = 'chart-tip';
      container.appendChild(t);
    }
    return t;
  }

  /**
   * Stacked / simple bar chart.
   * opts: { labels:[], series:[{name,color,values:[]}], highlightIndex, height, valueFmt, onClick(i) }
   */
  function bars(container, opts) {
    const W = container.clientWidth || 600;
    const H = opts.height || 260;
    const pad = { t: 16, r: 12, b: 34, l: 48 };
    const n = opts.labels.length;
    const totals = opts.labels.map((_, i) => opts.series.reduce((s, se) => s + (se.values[i] || 0), 0));
    const max = niceMax(Math.max(...totals, 0) * 1.08);
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const bw = Math.min(38, (iw / n) * 0.62);
    const x = i => pad.l + (iw / n) * (i + 0.5);
    const y = v => pad.t + ih - (v / max) * ih;
    const fmt = opts.valueFmt || (v => v.toLocaleString('vi-VN'));

    let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img">`;
    for (let k = 0; k <= 4; k++) {
      const v = (max / 4) * k;
      svg += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" class="grid-line"/>`;
      svg += `<text x="${pad.l - 8}" y="${y(v) + 4}" class="axis-label" text-anchor="end">${fmt(v)}</text>`;
    }
    opts.labels.forEach((lab, i) => {
      let acc = 0;
      const hl = i === opts.highlightIndex;
      svg += `<g class="bar-group ${hl ? 'hl' : ''}" data-i="${i}">`;
      svg += `<rect x="${x(i) - (iw / n) / 2}" y="${pad.t}" width="${iw / n}" height="${ih}" class="bar-hit"/>`;
      opts.series.forEach(se => {
        const v = se.values[i] || 0;
        if (v <= 0) return;
        const y0 = y(acc), y1 = y(acc + v);
        svg += `<rect x="${x(i) - bw / 2}" y="${y1}" width="${bw}" height="${Math.max(0, y0 - y1)}" fill="${se.color}" class="bar"/>`;
        acc += v;
      });
      if (totals[i] === 0) svg += `<rect x="${x(i) - bw / 2}" y="${y(0) - 2}" width="${bw}" height="2" class="bar-empty"/>`;
      svg += `<text x="${x(i)}" y="${H - pad.b + 16}" class="axis-label ${hl ? 'strong' : ''}" text-anchor="middle">${lab}</text>`;
      svg += `</g>`;
    });
    svg += `</svg>`;
    container.innerHTML = svg;

    const tip = tooltipEl(container);
    container.querySelectorAll('.bar-group').forEach(g => {
      const i = Number(g.dataset.i);
      g.addEventListener('mousemove', e => {
        const r = container.getBoundingClientRect();
        tip.innerHTML = `<b>${opts.tipTitle ? opts.tipTitle(i) : opts.labels[i]}</b>` +
          (totals[i] === 0 ? '<div class="muted">Chưa có dữ liệu</div>' :
            opts.series.map(se => `<div><i style="background:${se.color}"></i>${se.name}: <b>${fmt(se.values[i] || 0)}</b></div>`).join('') +
            (opts.series.length > 1 ? `<div class="tip-total">Tổng: <b>${fmt(totals[i])}</b></div>` : ''));
        tip.style.left = `${Math.min(e.clientX - r.left + 12, r.width - 190)}px`;
        tip.style.top = `${e.clientY - r.top - 10}px`;
        tip.classList.add('show');
      });
      g.addEventListener('mouseleave', () => tip.classList.remove('show'));
      if (opts.onClick) g.addEventListener('click', () => opts.onClick(i));
    });
  }

  /**
   * Line chart with optional target line.
   * opts: { labels:[], values:[] (null = no data), color, target, targetLabel, min, max, valueFmt, highlightIndex, betterHigh }
   */
  function line(container, opts) {
    const W = container.clientWidth || 600;
    const H = opts.height || 200;
    const pad = { t: 16, r: 14, b: 30, l: 48 };
    const n = opts.labels.length;
    const vals = opts.values;
    const present = vals.filter(v => v !== null && v !== undefined);
    let min = opts.min ?? Math.min(...present, opts.target ?? Infinity);
    let max = opts.max ?? Math.max(...present, opts.target ?? -Infinity);
    if (!present.length) { min = opts.min ?? 0; max = opts.max ?? 1; }
    if (opts.autoMax) max = niceMax(Math.max(...present, opts.target || 0) * 1.25);
    if (max === min) max = min + 1;
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const x = i => pad.l + (n === 1 ? iw / 2 : (iw / (n - 1)) * i);
    const y = v => pad.t + ih - ((v - min) / (max - min)) * ih;
    const fmt = opts.valueFmt || (v => v.toFixed(1));

    let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img">`;
    for (let k = 0; k <= 4; k++) {
      const v = min + ((max - min) / 4) * k;
      svg += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" class="grid-line"/>`;
      svg += `<text x="${pad.l - 8}" y="${y(v) + 4}" class="axis-label" text-anchor="end">${fmt(v)}</text>`;
    }
    if (opts.target !== undefined) {
      svg += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(opts.target)}" y2="${y(opts.target)}" class="target-line"/>`;
      svg += `<text x="${W - pad.r}" y="${y(opts.target) - 5}" class="target-label" text-anchor="end">${opts.targetLabel || ''}</text>`;
    }
    // Area + line segments (gaps where null)
    let segs = [], cur = [];
    vals.forEach((v, i) => {
      if (v === null || v === undefined) { if (cur.length) segs.push(cur); cur = []; }
      else cur.push([x(i), y(v)]);
    });
    if (cur.length) segs.push(cur);
    segs.forEach(s => {
      if (s.length > 1) {
        const area = `M${s[0][0]},${y(min)} ` + s.map(p => `L${p[0]},${p[1]}`).join(' ') + ` L${s[s.length - 1][0]},${y(min)} Z`;
        svg += `<path d="${area}" fill="${opts.color}" opacity="0.08"/>`;
        svg += `<path d="M${s.map(p => p.join(',')).join(' L')}" fill="none" stroke="${opts.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
      }
    });
    vals.forEach((v, i) => {
      if (v === null || v === undefined) return;
      const bad = opts.target !== undefined && (opts.betterHigh ? v < opts.target : v > opts.target);
      const hl = i === opts.highlightIndex;
      svg += `<circle cx="${x(i)}" cy="${y(v)}" r="${hl ? 6 : 4}" class="pt ${bad ? 'bad' : ''}" stroke="${opts.color}" data-i="${i}"/>`;
    });
    const step = Math.ceil(n / 8);
    opts.labels.forEach((lab, i) => {
      if (i % step !== 0 && i !== n - 1) return;
      svg += `<text x="${x(i)}" y="${H - 8}" class="axis-label ${i === opts.highlightIndex ? 'strong' : ''}" text-anchor="middle">${lab}</text>`;
    });
    svg += `</svg>`;
    if (!present.length) svg += `<div class="chart-empty">Chưa có dữ liệu trong khoảng thời gian này</div>`;
    container.innerHTML = svg;

    const tip = tooltipEl(container);
    container.querySelectorAll('circle.pt').forEach(c => {
      const i = Number(c.dataset.i);
      c.addEventListener('mouseenter', () => {
        tip.innerHTML = `<b>${opts.tipTitle ? opts.tipTitle(i) : opts.labels[i]}</b><div>${opts.name || ''}: <b>${fmt(vals[i])}</b></div>`;
        const r = container.getBoundingClientRect();
        const cr = c.getBoundingClientRect();
        tip.style.left = `${Math.min(cr.left - r.left + 10, r.width - 190)}px`;
        tip.style.top = `${cr.top - r.top - 10}px`;
        tip.classList.add('show');
      });
      c.addEventListener('mouseleave', () => tip.classList.remove('show'));
    });
  }

  /** Donut: items [{name,color,value}] */
  function donut(container, items, centerTop, centerBottom) {
    const total = items.reduce((s, i) => s + i.value, 0);
    const R = 70, r = 46, C = 90;
    let svg = `<svg viewBox="0 0 180 180" width="180" height="180" role="img">`;
    if (total === 0) {
      svg += `<circle cx="${C}" cy="${C}" r="${(R + r) / 2}" fill="none" stroke="var(--line)" stroke-width="${R - r}"/>`;
    } else {
      let a0 = -Math.PI / 2;
      items.forEach(it => {
        if (!it.value) return;
        const a1 = a0 + (it.value / total) * Math.PI * 2;
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const p = (ang, rad) => `${C + rad * Math.cos(ang)},${C + rad * Math.sin(ang)}`;
        const d = (a1 - a0) >= Math.PI * 2 - 1e-6
          ? `M${p(a0, R)} A${R},${R} 0 1 1 ${p(a0 + Math.PI, R)} A${R},${R} 0 1 1 ${p(a0, R)} M${p(a0, r)} A${r},${r} 0 1 0 ${p(a0 + Math.PI, r)} A${r},${r} 0 1 0 ${p(a0, r)} Z`
          : `M${p(a0, R)} A${R},${R} 0 ${large} 1 ${p(a1, R)} L${p(a1, r)} A${r},${r} 0 ${large} 0 ${p(a0, r)} Z`;
        svg += `<path d="${d}" fill="${it.color}" fill-rule="evenodd"><title>${it.name}: ${it.value.toLocaleString('vi-VN')}</title></path>`;
        a0 = a1;
      });
    }
    svg += `<text x="${C}" y="${C - 2}" text-anchor="middle" class="donut-num">${centerTop}</text>`;
    svg += `<text x="${C}" y="${C + 16}" text-anchor="middle" class="donut-lab">${centerBottom}</text></svg>`;
    const legend = items.map(it => `
      <div class="donut-leg"><i style="background:${it.color}"></i><span>${it.name}</span>
      <b>${it.value.toLocaleString('vi-VN')}</b><em>${total ? ((it.value / total) * 100).toFixed(1).replace('.', ',') : '0'}%</em></div>`).join('');
    container.innerHTML = `<div class="donut-svg">${svg}</div><div class="donut-legend">${legend}</div>`;
  }

  return { bars, line, donut };
})();
