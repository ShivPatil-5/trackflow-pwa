/*
 * Summary screen, opened from the Analytics tab.
 * Trend: one category over the twelve months of a year, drawn as a line.
 * Compare: several categories side by side, one bar per chosen month.
 * Charts are plain SVG built from the saved logs; their entrance is driven by an "in" class (see the stylesheet).
 */

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_COLORS = [
  '#C4B5FD',
  '#7DD3FC',
  '#FCD34D',
  '#FF9A8B',
  '#86EFAC',
  '#F9A8D4',
  '#FDBA74',
  '#A5B4FC',
  '#FDE68A',
  '#E5E7EB',
  '#FDA4AF',
  '#D8B4FE'
];
const summary = { mode: 'trend', year: new Date().getFullYear(), trendCategory: null, compareCategories: [], compareMonths: [] }; // what the user has chosen

const expenseCategories = () => state.categories.filter((c) => c.type === 'expense');
/** Money in one category (expense or income) in one month (monthIndex 0-11) of the chosen year. */
const monthlyTotal = (categoryId, monthIndex) => {
  const prefix = summary.year + '-' + String(monthIndex + 1).padStart(2, '0');
  return state.logs.filter((l) => l.categoryId === categoryId && l.date.startsWith(prefix)).reduce((sum, l) => sum + l.amount, 0);
};
const yearlyTotals = (categoryId) => Array.from({ length: 12 }, (_, month) => monthlyTotal(categoryId, month));
/** Rounds a maximum up to a tidy axis value (1, 2, 5 × 10ⁿ). */
const niceMax = (value) => {
  const power = Math.pow(10, Math.floor(Math.log10(value))),
    f = value / power;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * power;
};

/** Starting choices: the biggest spending categories, and this month against last month. */
function chooseSummaryDefaults() {
  const allIds = state.categories.map((c) => c.id); // every category, default and custom, can be summarised
  const ranked = expenseCategories()
    .map((c) => ({ id: c.id, total: yearlyTotals(c.id).reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.total - a.total)
    .map((c) => c.id);
  if (!allIds.includes(summary.trendCategory)) summary.trendCategory = ranked[0] || null;
  summary.compareCategories = summary.compareCategories.filter((id) => allIds.includes(id));
  if (!summary.compareCategories.length) summary.compareCategories = ranked.slice(0, 3);
  if (!summary.compareMonths.length) {
    const month = new Date().getMonth();
    summary.compareMonths = month > 0 ? [month - 1, month] : [0];
  }
}

function openSummary() {
  chooseSummaryDefaults();
  const panel = $('summary');
  panel.innerHTML = `
    <div class="composerTop"><button id="closeSummary" class="muted">${icon('close', 20)}Close</button><span class="composerTitle muted">Summary</span><span></span></div>
    <div class="seg tabs" id="summaryModeSeg" style="--segs:2"><i class="segPill"></i><button data-value="trend">Trend</button><button data-value="compare">Compare</button></div>
    <div class="summaryBody" id="summaryBody"></div>`;
  syncModeSwitch();
  bindChoice($('summaryModeSeg'), 'button', (mode) => {
    if (mode === summary.mode) return;
    const direction = mode === 'compare' ? 1 : -1;
    summary.mode = mode;
    slideSummaryBody(direction);
  });
  $('closeSummary').onclick = closeSummary;
  drawSummaryBody();
  [...panel.children].forEach((el, i) => el.style.setProperty('--i', Math.min(i, 10))); // staggered entrance
  requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add('open')));
}
function syncModeSwitch() {
  $('summaryModeSeg').style.setProperty('--idx', summary.mode === 'trend' ? 0 : 1); // slides the highlight pill
  $('summaryModeSeg')
    .querySelectorAll('button')
    .forEach((b) => b.classList.toggle('on', b.dataset.value === summary.mode));
}
/** Switching Trend <-> Compare: the content slides out, is rebuilt, and slides back in from the other side. */
function slideSummaryBody(direction) {
  const body = $('summaryBody');
  syncModeSwitch();
  playAnimation(
    body,
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: `translateX(${-direction * 30}px)` }
    ],
    { duration: 150, easing: 'ease-in', fill: 'forwards' }
  ).then(() => {
    if (body.getAnimations) body.getAnimations().forEach((a) => a.cancel());
    drawSummaryBody();
    playAnimation(
      body,
      [
        { opacity: 0, transform: `translateX(${direction * 30}px)` },
        { opacity: 1, transform: 'none' }
      ],
      { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }
    );
  });
}

/** Builds the controls (year, category chips, month chips) and the chart card for the current mode. */
function drawSummaryBody() {
  const compare = summary.mode === 'compare';
  $('summaryBody').innerHTML = `
    <div class="yearRow"><button id="yearPrev" aria-label="Previous year">‹</button><b id="yearLabel">${summary.year}</b><button id="yearNext" aria-label="Next year">›</button></div>
    <div class="muted small">${compare ? 'Categories to compare' : 'Category'}</div>
    <button class="glass dropdownButton" id="summaryCategoryButton"></button>
    ${
      compare
        ? `<div class="muted small">Months to compare</div><div class="monthGrid">${MONTH_SHORT.map(
            (m, i) =>
              `<button class="chip ${summary.compareMonths.includes(i) ? 'on' : ''}" data-month="${i}"><i class="monthDot" style="background:${MONTH_COLORS[i]}"></i>${m}</button>`
          ).join('')}</div>`
        : ''
    }
    <div class="glass chartCard"><div class="chartReadout muted" id="chartReadout"></div><div class="chartScroll"><div id="summaryChart" class="chart"></div></div></div>`;
  const body = $('summaryBody');
  const changeYear = (delta) => {
    summary.year += delta;
    $('yearLabel').textContent = summary.year;
    playAnimation(
      $('yearLabel'),
      [
        { opacity: 0, transform: `translateY(${delta * 10}px)` },
        { opacity: 1, transform: 'none' }
      ],
      { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }
    );
    drawChart();
  };
  $('yearPrev').onclick = () => changeYear(-1);
  $('yearNext').onclick = () => changeYear(1);
  const drawCategoryButton = () => {
    // shows what is currently chosen
    const names = summary.compareCategories.map((id) => (state.categories.find((c) => c.id === id) || {}).name).filter(Boolean),
      single = state.categories.find((c) => c.id === summary.trendCategory);
    $('summaryCategoryButton').innerHTML = !compare
      ? dropdownLabel(single ? single.icon : 'tag', single ? single.name : 'Choose a category')
      : dropdownLabel(
          'tag',
          names.length === state.categories.length
            ? `All categories (${names.length})`
            : names.length <= 2
              ? names.join(', ')
              : `${names[0]}, ${names[1]} +${names.length - 2}`
        );
  };
  drawCategoryButton();
  $('summaryCategoryButton').onclick = () =>
    openDropdown($('summaryCategoryButton'), {
      // every default and custom category, grouped Expense / Income
      options: categoryOptions(),
      selected: compare ? summary.compareCategories : [summary.trendCategory],
      multiple: compare,
      allToggle: compare,
      onChange: (ids) => {
        if (compare) summary.compareCategories = ids;
        else summary.trendCategory = ids[0];
        drawCategoryButton();
        drawChart();
      }
    });
  body.querySelectorAll('[data-month]').forEach(
    (chip) =>
      (chip.onclick = () => {
        const month = +chip.dataset.month;
        if (!summary.compareMonths.includes(month)) summary.compareMonths.push(month);
        else if (summary.compareMonths.length > 1) summary.compareMonths = summary.compareMonths.filter((m) => m !== month);
        body.querySelectorAll('[data-month]').forEach((c) => c.classList.toggle('on', summary.compareMonths.includes(+c.dataset.month)));
        drawChart();
      })
  );
  drawChart();
}
/** Draws the chart, then switches on the "in" class one frame later so every element animates from its starting state. */
function drawChart() {
  const chart = $('summaryChart'),
    { svg, readout } = summary.mode === 'trend' ? trendChart() : compareChart(),
    token = (chart._drawToken = (chart._drawToken || 0) + 1);
  chart.classList.remove('in');
  chart.innerHTML = svg;
  $('chartReadout').textContent = readout;
  chart.querySelectorAll('[data-tip]').forEach((el) =>
    el.addEventListener('click', () => {
      $('chartReadout').textContent = el.dataset.tip;
    })
  ); // tap a point or bar to read its value
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (chart._drawToken === token) chart.classList.add('in');
    })
  );
}
const emptyChart = (text) => ({ svg: `<div class="empty muted chartEmpty">${text}</div>`, readout: '' });
const axisAndGrid = (W, L, R, T, plotH, max) => {
  const steps = max / Math.pow(10, Math.floor(Math.log10(max))) === 5 ? 5 : 4; // 5K axis -> 1K steps; 1K / 2K axes -> quarter steps (no odd values like 3.8K)
  return Array.from({ length: steps + 1 }, (_, k) => {
    const value = (max * k) / steps,
      y = T + plotH * (1 - value / max);
    return `<line class="gridLine" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text class="axisText" x="${L - 6}" y="${y + 3}" text-anchor="end">${compactNumber.format(value)}</text>`;
  }).join('');
};

/** Trend: one category, money per month of the year, as a smooth line that draws itself left to right. */
function trendChart() {
  const category = state.categories.find((c) => c.id === summary.trendCategory);
  if (!category) return emptyChart('Add an expense category to see its trend.');
  const values = yearlyTotals(category.id),
    peak = Math.max(...values),
    total = values.reduce((a, b) => a + b, 0);
  if (!(peak > 0)) return emptyChart(`No ${escapeHtml(category.name)} activity in ${summary.year}.`);
  const W = 340,
    H = 230,
    L = 44,
    R = 12,
    T = 14,
    B = 26,
    plotW = W - L - R,
    plotH = H - T - B,
    max = niceMax(peak);
  const x = (i) => L + (plotW * i) / 11,
    y = (v) => T + plotH * (1 - v / max);
  const line = values
    .map((v, i) =>
      i === 0 ? `M ${x(0)} ${y(v)}` : `C ${(x(i - 1) + x(i)) / 2} ${y(values[i - 1])}, ${(x(i - 1) + x(i)) / 2} ${y(v)}, ${x(i)} ${y(v)}`
    )
    .join(' ');
  const svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="--trend:${category.type === 'income' ? 'var(--income)' : 'var(--expense)'}" role="img" aria-label="${escapeHtml(category.name)} by month in ${summary.year}">
    <defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--trend);stop-opacity:.4"/><stop offset="1" style="stop-color:var(--trend);stop-opacity:0"/></linearGradient>
      <clipPath id="reveal"><rect class="revealRect" x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
    ${axisAndGrid(W, L, R, T, plotH, max)}
    ${MONTH_SHORT.map((m, i) => `<text class="axisText" x="${x(i)}" y="${H - 8}" text-anchor="middle">${m}</text>`).join('')}
    <path class="trendArea" clip-path="url(#reveal)" d="${line} L ${x(11)} ${y(0)} L ${x(0)} ${y(0)} Z"/>
    <path class="trendLine" pathLength="1" d="${line}"/>
    ${values.map((v, i) => `<circle class="trendDot" cx="${x(i)}" cy="${y(v)}" r="4" style="--delay:${250 + i * 85}ms"/>`).join('')}
    ${values.map((v, i) => `<rect class="hit" x="${x(i) - plotW / 22}" y="${T}" width="${plotW / 11}" height="${plotH}" data-tip="${MONTH_SHORT[i]} ${summary.year} · ${formatMoney(v)}"/>`).join('')}</svg>`;
  return { svg, readout: `${summary.year} total ${formatMoney(total)} · peak ${MONTH_SHORT[values.indexOf(peak)]} ${formatMoney(peak)}` };
}

/** Compare: chosen categories side by side, one coloured bar per chosen month; bars grow up from the baseline. */
function compareChart() {
  const categories = summary.compareCategories.map((id) => state.categories.find((c) => c.id === id)).filter(Boolean),
    months = [...summary.compareMonths].sort((a, b) => a - b);
  const data = categories.map((c) => months.map((m) => monthlyTotal(c.id, m))),
    peak = Math.max(0, ...data.flat());
  if (!(peak > 0)) return emptyChart('Nothing logged for the chosen categories and months.');
  // groups share the full 340 width when there are few of them
  const L = 44,
    R = 12,
    T = 18,
    B = 34,
    H = 240,
    groupW = Math.max(56, months.length * 22 + 22, (340 - L - R) / categories.length),
    W = L + R + groupW * categories.length,
    plotH = H - T - B,
    max = niceMax(peak);
  const y = (v) => T + plotH * (1 - v / max),
    barW = Math.min(28, (groupW - 18) / months.length),
    gap = 4,
    usedW = months.length * barW + (months.length - 1) * gap,
    showValues = categories.length * months.length <= 9;
  const groups = categories
    .map((c, ci) => {
      const start = L + groupW * ci + (groupW - usedW) / 2;
      const bars = months
        .map((m, mi) => {
          const v = data[ci][mi],
            bx = start + mi * (barW + gap),
            delay = ci * 90 + mi * 60;
          return (
            `<rect class="chartBar" x="${bx}" y="${y(v)}" width="${barW}" height="${y(0) - y(v)}" rx="5" style="fill:${MONTH_COLORS[m]};--delay:${delay}ms" data-tip="${escapeHtml(c.name)} · ${MONTH_SHORT[m]} ${summary.year} · ${formatMoney(v)}"/>` +
            (showValues && v > 0
              ? `<text class="valText" x="${bx + barW / 2}" y="${y(v) - 5}" text-anchor="middle" style="--delay:${delay}ms">${compactNumber.format(v)}</text>`
              : '')
          );
        })
        .join('');
      const name = c.name.length > 9 ? c.name.slice(0, 8) + '…' : c.name;
      return bars + `<text class="axisText" x="${L + groupW * ci + groupW / 2}" y="${H - 12}" text-anchor="middle">${escapeHtml(name)}</text>`;
    })
    .join('');
  const svg = `<svg viewBox="0 0 ${W} ${H}" style="width:${W > 340 ? W + 'px' : '100%'}" role="img" aria-label="Spending comparison">${axisAndGrid(W, L, R, T, plotH, max)}${groups}</svg>`;
  return { svg, readout: `Total ${formatMoney(data.flat().reduce((a, b) => a + b, 0))} · ${categories.length} categories × ${months.length} months` };
}

function closeSummary() {
  closeDropdown();
  $('summary').classList.remove('open');
}
