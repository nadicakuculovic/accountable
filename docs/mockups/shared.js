// Shared by the three Accountable mockups: sample figures, formatting, icons, charts and the view switch.
// The figures follow docs/spec.md: today is Dec 11, 2026, and every total adds up.
window.Mock = (() => {
  const C = {
    midnight: '#073B4C', seaMist: '#CDD8DB', grid: '#E3EAEC', white: '#FFFFFF',
    seaGreen: '#06D6A0', seaGreenInk: '#057A5C',
    slate: '#5A7882',
  };

  const STAGES = [
    { key: 'new', name: 'New', fill: '#5A7882', ink: '#4F6E78', tint: '#EBEFF0', on: '#FFFFFF', prob: 5 },
    { key: 'qualified', name: 'Qualified', fill: '#FFC145', ink: '#8A5A00', tint: '#FFF8E9', on: '#073B4C', prob: 20 },
    { key: 'proposal', name: 'Proposal', fill: '#118AB2', ink: '#0B6F90', tint: '#E2F1F6', on: '#FFFFFF', prob: 40 },
    { key: 'negotiation', name: 'Negotiation', fill: '#F78C6B', ink: '#A65A3C', tint: '#FEF1ED', on: '#073B4C', prob: 70 },
    { key: 'won', name: 'Won', fill: '#06D6A0', ink: '#057A5C', tint: '#E1FAF4', on: '#073B4C', prob: 100 },
    { key: 'lost', name: 'Lost', fill: '#EF476F', ink: '#BE2A52', tint: '#FDE9EE', on: '#FFFFFF', prob: 0 },
  ];
  const stage = key => STAGES.find(s => s.key === key);

  const DATA = {
    today: 'Friday, Dec 11, 2026',
    kpis: {
      revenueThisMonth: 86300, revenueLastMonth: 118700,
      dealsThisMonth: 3, dealsLastMonth: 3,
      openValue: 1018800, openCount: 39, expected: 375415,
    },
    monthly: [
      { m: 'Jan', revenue: 28500, deals: 1 },
      { m: 'Feb', revenue: 61200, deals: 2 },
      { m: 'Mar', revenue: 34000, deals: 1 },
      { m: 'Apr', revenue: 57800, deals: 2 },
      { m: 'May', revenue: 49300, deals: 2 },
      { m: 'Jun', revenue: 96400, deals: 3 },
      { m: 'Jul', revenue: 22750, deals: 1 },
      { m: 'Aug', revenue: 71600, deals: 2 },
      { m: 'Sep', revenue: 64900, deals: 2 },
      { m: 'Oct', revenue: 104250, deals: 3 },
      { m: 'Nov', revenue: 118700, deals: 3 },
      { m: 'Dec', revenue: 86300, deals: 3 },
    ],
    funnel: [
      { stage: 'new', value: 2024800, count: 72 },
      { stage: 'qualified', value: 1800300, count: 58 },
      { stage: 'proposal', value: 1504100, count: 45 },
      { stage: 'negotiation', value: 1089400, count: 33 },
      { stage: 'won', value: 648900, count: 22 },
    ],
    openByStage: [
      { stage: 'new', value: 186500, expected: 9325, count: 12 },
      { stage: 'qualified', value: 242000, expected: 48400, count: 11 },
      { stage: 'proposal', value: 318400, expected: 127360, count: 9 },
      { stage: 'negotiation', value: 271900, expected: 190330, count: 7 },
    ],
    followUps: {
      overdue: [
        { text: 'Send the revised quote', record: 'Fleet telematics rollout', date: 'Dec 2, 2026', when: '9 days overdue' },
        { text: 'Follow up on the security questionnaire', record: 'Priya Raman', date: 'Dec 5, 2026', when: '6 days overdue' },
        { text: 'Confirm the pilot start date', record: 'Kitchen display pilot', date: 'Dec 8, 2026', when: '3 days overdue' },
        { text: 'Chase the signed order form', record: 'Route planning licenses', date: 'Dec 10, 2026', when: '1 day overdue' },
      ],
      dueSoon: [
        { text: 'Call about renewal terms', record: 'Grace Lindqvist', date: 'Dec 11, 2026', when: 'Today' },
        { text: 'Send the retail case study', record: 'Elena Duarte', date: 'Dec 14, 2026', when: 'Monday' },
        { text: 'Demo for the finance team', record: 'Member onboarding app', date: 'Dec 15, 2026', when: 'Tuesday' },
        { text: 'Check in after the site visit', record: 'Tom Okafor', date: 'Dec 17, 2026', when: 'Thursday' },
      ],
    },
    recent: [
      { type: 'stage', to: 'negotiation', text: 'Moved from Proposal to Negotiation', record: 'Fleet telematics rollout', time: 'Dec 11, 2026, 10:42 AM' },
      { type: 'call', text: 'Went through the rollout phases. Wants pricing for 120 vehicles.', record: 'Marcus Webb', time: 'Dec 11, 2026, 9:15 AM' },
      { type: 'email', text: 'Sent the answers to the security questionnaire.', record: 'Priya Raman', time: 'Dec 10, 2026, 4:30 PM' },
      { type: 'stage', to: 'won', text: 'Moved from Negotiation to Won', record: 'Online store relaunch', time: 'Dec 9, 2026, 3:05 PM' },
      { type: 'note', text: 'Renewal budget approved. Legal review next.', record: 'Grace Lindqvist', time: 'Dec 9, 2026, 11:20 AM' },
      { type: 'stage', to: 'lost', text: 'Moved from Proposal to Lost', record: 'Badge printers', time: 'Dec 7, 2026, 2:40 PM' },
      { type: 'call', text: 'Asked for a retail case study before the board meets.', record: 'Elena Duarte', time: 'Dec 7, 2026, 10:05 AM' },
      { type: 'email', text: 'Sent the inspection software proposal.', record: 'Daniel Reyes', time: 'Dec 4, 2026, 5:12 PM' },
      { type: 'stage', to: 'won', text: 'Moved from Negotiation to Won', record: 'Payroll connector', time: 'Dec 4, 2026, 1:30 PM' },
      { type: 'note', text: 'The front desk team prefers the larger tablets.', record: 'Hannah Brooks', time: 'Dec 3, 2026, 9:48 AM' },
    ],
    board: {
      open: { count: 39, value: 1018800, expected: 375415 },
      columns: [
        { stage: 'new', count: 12, value: 186500, expected: 9325, deals: [
          { name: 'Patient portal add-on', org: 'Pinecrest Clinics', value: 24500, date: 'Mar 12, 2027' },
          { name: 'Warehouse scanner refresh', org: 'Kestrel Freight', value: 18000, date: 'Feb 26, 2027' },
          { name: 'Loyalty data audit', org: 'Marlow & Finch Retail', value: 14000, date: 'Mar 3, 2027' },
          { name: 'Spring catalog analytics', org: 'Thistledown Outfitters', value: 9800, date: 'Jan 29, 2027' },
          { name: 'Campus Wi-Fi survey', org: 'Fernhill Academy', value: 6200, date: 'Feb 5, 2027' },
          { name: 'Guest feedback kiosks', org: 'Saltmeadow Hotels', value: 15500, date: 'Mar 19, 2027' },
        ] },
        { stage: 'qualified', count: 11, value: 242000, expected: 48400, deals: [
          { name: 'Data warehouse migration', org: 'Brightfold Analytics', value: 42000, date: 'Jan 15, 2027' },
          { name: 'Shop floor sensors', org: 'Ironvale Fabrication', value: 36000, date: 'Jan 22, 2027' },
          { name: 'Front desk tablets', org: 'Saltmeadow Hotels', value: 12400, date: 'Dec 4, 2026', late: true },
          { name: 'Member onboarding app', org: 'Orchard Lane Credit Union', value: 28500, date: 'Feb 12, 2027' },
          { name: 'Tutoring scheduler', org: 'Fernhill Academy', value: 8900, date: 'Jan 8, 2027' },
          { name: 'Returns portal', org: 'Thistledown Outfitters', value: 19600, date: 'Feb 18, 2027' },
        ] },
        { stage: 'proposal', count: 9, value: 318400, expected: 127360, deals: [
          { name: 'Route planning licenses', org: 'Harrow & Pike Logistics', value: 54000, date: 'Jan 9, 2027' },
          { name: 'Clinic intake kiosks', org: 'Lumenwell Health', value: 47800, date: 'Nov 30, 2026', late: true },
          { name: 'Kitchen display pilot', org: 'Saltmeadow Hotels', value: 31500, date: 'Dec 18, 2026' },
          { name: 'Point-of-sale upgrade', org: 'Marlow & Finch Retail', value: 38200, date: 'Jan 20, 2027' },
          { name: 'Quality inspection software', org: 'Ostrander Tool Works', value: 26700, date: 'Feb 2, 2027' },
        ] },
        { stage: 'negotiation', count: 7, value: 271900, expected: 190330, deals: [
          { name: 'Fleet telematics rollout', org: 'Harrow & Pike Logistics', value: 86000, date: 'Dec 22, 2026' },
          { name: 'ERP integration', org: 'Ironvale Fabrication', value: 62400, date: 'Jan 14, 2027' },
          { name: 'Annual analytics renewal', org: 'Brightfold Analytics', value: 45000, date: 'Dec 31, 2026' },
          { name: 'Security assessment', org: 'Lumenwell Health', value: 39500, date: 'Dec 9, 2026', late: true },
          { name: 'Branch kiosk refresh', org: 'Orchard Lane Credit Union', value: 21000, date: 'Jan 6, 2027' },
        ] },
        { stage: 'won', count: 5, value: 142100, expected: 142100, recent: true, deals: [
          { name: 'Online store relaunch', org: 'Thistledown Outfitters', value: 34600, date: 'Dec 9, 2026' },
          { name: 'Payroll connector', org: 'Orchard Lane Credit Union', value: 28200, date: 'Dec 4, 2026' },
          { name: 'Event booking system', org: 'Saltmeadow Hotels', value: 23500, date: 'Dec 1, 2026' },
          { name: 'Dock scheduling', org: 'Kestrel Freight', value: 31300, date: 'Nov 24, 2026' },
          { name: 'Learning portal', org: 'Fernhill Academy', value: 24500, date: 'Nov 17, 2026' },
        ] },
        { stage: 'lost', count: 2, value: 41500, expected: 0, recent: true, deals: [
          { name: 'Badge printers', org: 'Pinecrest Clinics', value: 12300, date: 'Dec 7, 2026' },
          { name: 'Inventory robotics study', org: 'Ostrander Tool Works', value: 29200, date: 'Nov 19, 2026' },
        ] },
      ],
    },
  };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const moneyShort = n => {
    if (n === 0) return '$0';
    if (n >= 1e6) { const v = n / 1e6; return '$' + (Number.isInteger(v) ? v : v.toFixed(1)) + 'M'; }
    if (n >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + n;
  };
  const pct = (a, b) => Math.round((a / b) * 100) + '%';

  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    organizations: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7.5h1M14 7.5h1M9 11.5h1M14 11.5h1M10 21v-4h4v4"/>',
    contacts: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><path d="M15.5 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>',
    deals: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="8" cy="8" r="1.5"/>',
    pipeline: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
    note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
  };
  const icon = (name, size = 18, width = 1.75) =>
    `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

  // Tooltip shared by every chart, and by anything with a data-tip attribute.
  let tip;
  function showTip(html, x, y) {
    if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; document.body.appendChild(tip); }
    tip.innerHTML = html;
    tip.style.display = 'block';
    const r = tip.getBoundingClientRect();
    let left = x + 14, top = y - r.height - 10;
    if (left + r.width > innerWidth - 8) left = x - r.width - 14;
    if (top < 8) top = y + 16;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }
  function hideTip() { if (tip) tip.style.display = 'none'; }
  const tipRows = rows => rows.map(([k, v]) => `<span class="row"><span>${k}</span><span class="num">${v}</span></span>`).join('');
  document.addEventListener('mouseover', e => {
    const t = e.target.closest('[data-tip]');
    if (!t) return;
    const r = t.getBoundingClientRect();
    showTip(t.dataset.tip, r.left + r.width / 2, r.top);
  });
  document.addEventListener('mouseout', e => { if (e.target.closest('[data-tip]')) hideTip(); });

  function niceScale(max, ticks) {
    const raw = max / ticks;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const n = raw / mag;
    const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
    return { step, max: Math.ceil(max / step) * step };
  }

  // Revenue won by month: one 2px line over a flat fill, crosshair and tooltip on hover.
  function lineChart(el, rows, o = {}) {
    const W = el.clientWidth, H = o.height || 240;
    if (!W) return;
    const m = { l: 52, r: 12, t: 12, b: 28 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const { step, max } = niceScale(Math.max(...rows.map(r => r.revenue)) * 1.05, o.ticks || 3);
    const x = i => m.l + (iw * i) / (rows.length - 1);
    const y = v => m.t + ih - (ih * v) / max;
    let g = '';
    for (let v = 0; v <= max + 1e-9; v += step) {
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${C.grid}" stroke-width="1"/>`;
      g += `<text class="ax-num" x="${m.l - 12}" y="${y(v) + 4}" text-anchor="end">${moneyShort(v)}</text>`;
    }
    rows.forEach((r, i) => { g += `<text class="ax" x="${x(i)}" y="${H - 6}" text-anchor="middle">${r.m}</text>`; });
    const pts = rows.map((r, i) => [x(i), y(r.revenue)]);
    const line = 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');
    const area = `${line}L${x(rows.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
    const last = pts[pts.length - 1];
    el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Revenue won by month">${g}
      <path d="${area}" fill="${o.fill || C.seaGreen}" fill-opacity="${o.fillOpacity ?? 0.16}"/>
      <path d="${line}" fill="none" stroke="${o.stroke || C.seaGreenInk}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="5" fill="${o.stroke || C.seaGreenInk}" stroke="#fff" stroke-width="2"/>
      <g class="hover" style="display:none"><line class="hx" y1="${m.t}" y2="${m.t + ih}" stroke="${C.slate}" stroke-width="1" stroke-dasharray="3 3"/><circle class="hc" r="5" fill="${o.stroke || C.seaGreenInk}" stroke="#fff" stroke-width="2"/></g>
      <rect class="hit" x="${m.l - 10}" y="0" width="${iw + 20}" height="${H}" fill="transparent"/></svg>`;
    const svg = el.querySelector('svg'), hit = svg.querySelector('.hit'), hg = svg.querySelector('.hover');
    hit.addEventListener('mousemove', e => {
      const b = svg.getBoundingClientRect();
      const i = Math.max(0, Math.min(rows.length - 1, Math.round((e.clientX - b.left - m.l) / (iw / (rows.length - 1)))));
      hg.style.display = '';
      hg.querySelector('.hx').setAttribute('x1', x(i)); hg.querySelector('.hx').setAttribute('x2', x(i));
      hg.querySelector('.hc').setAttribute('cx', pts[i][0]); hg.querySelector('.hc').setAttribute('cy', pts[i][1]);
      const r = rows[i];
      showTip(`<strong>${r.m} 2026${i === rows.length - 1 ? ', to date' : ''}</strong>${tipRows([['Revenue won', money(r.revenue)], ['Deals won', r.deals]])}`, b.left + pts[i][0], b.top + pts[i][1]);
    });
    hit.addEventListener('mouseleave', () => { hg.style.display = 'none'; hideTip(); });
  }

  // Deals won by month: bars with 4px rounded tops on a square baseline, tooltip per bar.
  function barChart(el, rows, o = {}) {
    const W = el.clientWidth, H = o.height || 220;
    if (!W) return;
    const m = { l: 28, r: 4, t: 12, b: 28 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const { step, max } = niceScale(Math.max(...rows.map(r => r.deals)) * 1.1, 2);
    const y = v => m.t + ih - (ih * v) / max;
    const band = iw / rows.length, bw = Math.min(o.barWidth || 26, band * 0.62);
    let g = '';
    for (let v = 0; v <= max + 1e-9; v += step) {
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${C.grid}" stroke-width="1"/>`;
      g += `<text class="ax-num" x="${m.l - 10}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    }
    rows.forEach((r, i) => {
      const x0 = m.l + band * i + (band - bw) / 2, y0 = y(r.deals), base = y(0), rad = Math.min(4, base - y0, bw / 2);
      g += `<path class="bar" data-i="${i}" d="M${x0},${base}V${y0 + rad}Q${x0},${y0} ${x0 + rad},${y0}H${x0 + bw - rad}Q${x0 + bw},${y0} ${x0 + bw},${y0 + rad}V${base}Z" fill="${o.fill || C.seaGreenInk}"/>`;
      if (band >= 34 || i % 2 === 0) g += `<text class="ax" x="${x0 + bw / 2}" y="${H - 6}" text-anchor="middle">${r.m}</text>`;
      g += `<rect class="hit" data-i="${i}" x="${m.l + band * i}" y="${m.t}" width="${band}" height="${ih}" fill="transparent"/>`;
    });
    el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Deals won by month">${g}</svg>`;
    const svg = el.querySelector('svg');
    svg.querySelectorAll('.hit').forEach(h => {
      h.addEventListener('mouseenter', () => {
        const i = +h.dataset.i, r = rows[i], b = svg.getBoundingClientRect();
        svg.querySelectorAll('.bar').forEach(p => p.setAttribute('fill-opacity', +p.dataset.i === i ? 1 : 0.4));
        showTip(`<strong>${r.m} 2026${i === rows.length - 1 ? ', to date' : ''}</strong>${tipRows([['Deals won', r.deals], ['Revenue won', money(r.revenue)]])}`, b.left + m.l + band * i + band / 2, b.top + y(r.deals));
      });
      h.addEventListener('mouseleave', () => { svg.querySelectorAll('.bar').forEach(p => p.removeAttribute('fill-opacity')); hideTip(); });
    });
  }

  // Funnel rows: value reaching each stage, labeled with value, deals and share of New.
  function funnelRows(o = {}) {
    const top = DATA.funnel[0].value;
    return `<div class="hrows${o.wide ? ' wide' : ''}">${DATA.funnel.map(r => {
      const s = stage(r.stage);
      const tipHtml = esc(`<strong>${s.name}</strong>${tipRows([['Value', money(r.value)], ['Deals', r.count], ['Share of New', pct(r.value, top)]])}`);
      return `<div class="hrow" data-tip="${tipHtml}">
        <span class="hrow-label"><span class="dot" style="background:${s.fill}"></span>${s.name}</span>
        <span class="hrow-track"><span class="hrow-bar" style="display:block;width:${(r.value / top) * 100}%;background:${s.fill}"></span></span>
        <span class="hrow-val"><span class="num">${o.short ? moneyShort(r.value) : money(r.value)}</span><small>${r.count} deals, ${pct(r.value, top)}</small></span>
      </div>`;
    }).join('')}</div>`;
  }

  // Open pipeline by stage: value per open stage, with its expected revenue.
  function openRows(o = {}) {
    const top = Math.max(...DATA.openByStage.map(r => r.value));
    return `<div class="hrows${o.wide ? ' wide' : ''}">${DATA.openByStage.map(r => {
      const s = stage(r.stage);
      const tipHtml = esc(`<strong>${s.name}</strong>${tipRows([['Open deals', r.count], ['Value', money(r.value)], ['Expected revenue', money(r.expected)]])}`);
      return `<div class="hrow" data-tip="${tipHtml}">
        <span class="hrow-label"><span class="dot" style="background:${s.fill}"></span>${s.name}</span>
        <span class="hrow-track"><span class="hrow-bar" style="display:block;width:${(r.value / top) * 100}%;background:${s.fill}"></span></span>
        <span class="hrow-val"><span class="num">${money(r.value)}</span><small>Expected <span class="num">${money(r.expected)}</span></small></span>
      </div>`;
    }).join('')}</div>`;
  }

  // Switches between the dashboard and the pipeline with the address (#dashboard, #pipeline).
  function views(onShow) {
    let current;
    const show = () => {
      current = location.hash === '#pipeline' ? 'pipeline' : 'dashboard';
      document.querySelectorAll('[data-view]').forEach(s => { s.hidden = s.dataset.view !== current; });
      document.querySelectorAll('[data-nav]').forEach(a => {
        const on = a.dataset.nav === current;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      hideTip();
      onShow(current);
    };
    document.querySelectorAll('[data-nav-off]').forEach(a => a.addEventListener('click', e => e.preventDefault()));
    addEventListener('hashchange', show);
    let t;
    addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => onShow(current), 120); });
    show();
  }

  const NAV = [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'organizations', label: 'Organizations' },
    { key: 'contacts', label: 'Contacts' },
    { key: 'deals', label: 'Deals' },
    { key: 'pipeline', label: 'Pipeline' },
  ];
  const navLinks = (cls = 'nav-link') => NAV.map(n => {
    const live = n.key === 'dashboard' || n.key === 'pipeline';
    return `<a class="${cls}" href="${live ? '#' + n.key : '#'}" ${live ? `data-nav="${n.key}"` : 'data-nav-off title="Not part of this mockup"'}>${icon(n.key, 18)}<span>${n.label}</span></a>`;
  }).join('');

  return { C, STAGES, stage, DATA, esc, money, moneyShort, pct, icon, lineChart, barChart, funnelRows, openRows, views, navLinks, showTip, hideTip };
})();
