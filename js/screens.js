/*
 * The three main pages: Records, Wallets and Analytics.
 * Each render function rebuilds its page from `state`. Pages that are not on screen show their numbers at zero and
 * count up when they become the active tab (see navigation.js).
 */

const ANALYTICS_PALETTE = ['#C4B5FD', '#FCD34D', '#7DD3FC', '#FF9A8B', '#94A3B8', '#86EFAC', '#F9A8D4'];
const BIG_NUMBER_SIZES = ['', 'long', 'xlong']; // CSS classes, see .bigNumber in the stylesheet
const bigNumberClass = (text) => BIG_NUMBER_SIZES[text.length <= 10 ? 0 : text.length <= 12 ? 1 : 2];

/* ---------- Records ---------- */

function recordRowHtml(log) {
  const category = log.type === 'transfer' ? { name: 'Transfer', icon: 'swap' } : findCategory(log.categoryId);
  const detail = [log.note, log.time ? formatTime(log.time) : ''].filter(Boolean).map(escapeHtml).join(' · ');
  const sign = log.type === 'income' ? '+' : log.type === 'expense' ? '−' : '';
  return `
    <div class="glass row tappable" data-log="${log.id}">
      <div class="icon">${icon(category.icon)}</div>
      <div class="grow"><div>${escapeHtml(category.name)}</div>${detail ? `<div class="muted small">${detail}</div>` : ''}</div>
      <div class="num ${log.type}">${sign}${formatMoney(log.amount)}</div>
      <button data-delete-log="${log.id}" class="muted" aria-label="Delete log">${icon('close', 18)}</button>
    </div>`;
}

function renderRecords() {
  const logs = logsInViewedMonth(),
    income = sumLogs(logs, 'income'),
    expense = sumLogs(logs, 'expense');
  const rows = logs.map((log, i) => (i === 0 || logs[i - 1].date !== log.date ? dateMarkHtml(log.date) : '') + recordRowHtml(log)).join('');
  $('pageRecords').innerHTML = `
    <div class="glass hero">
      <div class="muted">Remaining this month</div>
      <div class="bigNumber ${bigNumberClass(formatMoney(income - expense))}" data-count="${income - expense}"></div>
      <div class="muted flowRow"><span>Income</span><b class="num income" data-count="${income}"></b></div>
      <div class="muted flowRow"><span>Expense</span><b class="num expense" data-count="${expense}"></b></div>
    </div>
    ${rows || '<div class="empty muted">No logs for this month yet.<br>Tap “Add log” to start.</div>'}`;
  showCounters($('pageRecords'), 0);
}

function deleteLog(logId, rowElement) {
  const log = state.logs.find((l) => l.id === logId);
  if (!log) return;
  applyLogToAccounts(log, -1); // undo its effect on the balances
  state.logs = state.logs.filter((l) => l !== log);
  save();
  playAnimation(
    rowElement,
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'translateX(48px)' }
    ],
    { duration: 220, easing: 'ease-in', fill: 'forwards' }
  ).then(renderAll);
}

/* ---------- Wallets ---------- */

function renderWallets() {
  const total = state.accounts.reduce((sum, a) => sum + a.balance, 0);
  $('pageWallets').innerHTML = `
    <div class="glass hero">
      <div class="muted">Total across accounts</div>
      <div class="bigNumber ${bigNumberClass(formatMoney(total))}" data-count="${total}"></div>
    </div>
    ${state.accounts
      .map(
        (a) => `
      <button class="glass row" data-account="${a.id}">
        <div class="icon">${icon(a.icon)}</div>
        <div class="grow">${escapeHtml(a.name)}<div class="num accountBalance" data-count="${a.balance}"></div></div>
        ${icon('plus', 18)}
      </button>`
      )
      .join('')}`;
  showCounters($('pageWallets'), 1);
}

/* ---------- Analytics ---------- */

function renderAnalytics() {
  const expenses = logsInViewedMonth().filter((l) => l.type === 'expense'),
    total = sumLogs(expenses, 'expense');
  const totals = {}; // spending per category, biggest first
  expenses.forEach((l) => (totals[l.categoryId] = (totals[l.categoryId] || 0) + l.amount));
  const rows = Object.entries(totals).sort((a, b) => b[1] - a[1]);

  const circumference = 2 * Math.PI * 60;
  let offset = 0;
  const arcs = rows
    .map(([, amount], i) => {
      const length = (circumference * amount) / total;
      const arc = `<circle cx="80" cy="80" r="60" fill="none" stroke="${ANALYTICS_PALETTE[i % ANALYTICS_PALETTE.length]}" stroke-width="16" stroke-dasharray="0 ${circumference}"
      data-length="${Math.max(length - 4, 0)}" data-circ="${circumference}" stroke-dashoffset="${-offset}" transform="rotate(-90 80 80)"/>`;
      offset += length;
      return arc;
    })
    .join('');

  $('pageAnalytics').innerHTML = total
    ? `
    <div class="glass donut">
      <div class="donutRing">
        <svg width="160" height="160" viewBox="0 0 160 160">${arcs}</svg>
        <div class="donutCenter"><span class="muted small">Spent</span><b class="num expense" data-count="${total}"></b></div>
      </div>
    </div>
    ${rows
      .map(([id, amount], i) => {
        const category = findCategory(id),
          tone = ANALYTICS_PALETTE[i % ANALYTICS_PALETTE.length];
        return `
      <div class="row statRow" style="--tone:${tone}">
        <div class="icon statIcon">${icon(category.icon, 18)}</div>
        <div class="grow">${escapeHtml(category.name)}<div class="bar"><i data-width="${(amount / total) * 100}"></i></div></div>
        <span class="num expense" data-count="${amount}"></span>
      </div>`;
      })
      .join('')}`
    : '<div class="empty muted">No expenses this month to analyse.</div>';
  zeroCounters($('pageAnalytics'));
}

/** Draws the donut and bars from empty and counts the totals up. Runs whenever the Analytics tab is shown. */
function playAnalyticsAnimation() {
  const page = $('pageAnalytics');
  animateCounters(page);
  page.querySelectorAll('circle').forEach((c) => c.setAttribute('stroke-dasharray', '0 ' + c.dataset.circ));
  page.querySelectorAll('.bar i').forEach((bar) => (bar.style.width = '0'));
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      page.querySelectorAll('circle').forEach((c) => c.setAttribute('stroke-dasharray', `${c.dataset.length} ${c.dataset.circ}`));
      page.querySelectorAll('.bar i').forEach((bar) => (bar.style.width = bar.dataset.width + '%'));
    })
  );
}

/* ---------- Whole-app redraw ---------- */

function renderAll() {
  ensureCategoryColors();
  $('monthLabel').textContent = monthTitle();
  document.documentElement.dataset.theme = state.settings.theme;
  document.documentElement.classList.toggle('glass-light', state.settings.glass === 'light');
  renderRecords();
  renderWallets();
  renderAnalytics();
  if (activeTab === 2) playAnalyticsAnimation();
}

/** One click listener per page (event delegation) instead of one per row. Called once at startup. */
function initScreens() {
  $('pageRecords').addEventListener('click', (e) => {
    const remove = e.target.closest('[data-delete-log]');
    if (remove) return deleteLog(remove.dataset.deleteLog, remove.closest('.row'));
    const row = e.target.closest('[data-log]');
    if (row) openEditPrompt(row.dataset.log);
  });
  $('pageWallets').addEventListener('click', (e) => {
    const row = e.target.closest('[data-account]');
    if (row) openAdjustSheet(row.dataset.account);
  });
}
