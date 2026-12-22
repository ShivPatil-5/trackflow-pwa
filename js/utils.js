/*
 * Shared helpers: DOM lookup, formatting, dates, number count-up and small animation utilities.
 * Also holds the two pieces of view state every screen needs: the month being shown and the active tab.
 */

const $ = (id) => document.getElementById(id);

const localIso = (date) => new Date(date - date.getTimezoneOffset() * 60000).toISOString(); // ISO text in the device's own time zone
let viewedMonth = localIso(new Date()).slice(0, 7); // 'YYYY-MM', changed by the month switch
let activeTab = 0; // 0 Records, 1 Wallets, 2 Analytics

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const escapeHtml = (text) => String(text || '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const prefersReducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Gives every category a badge colour: a fixed one for built-in categories, a rotating palette for custom ones. */
const ensureCategoryColors = () =>
  state.categories.forEach((c, i) => {
    c.color = c.color || CATEGORY_COLORS[c.id] || EXTRA_CATEGORY_COLORS[i % EXTRA_CATEGORY_COLORS.length];
  });

const findCategory = (id) => state.categories.find((c) => c.id === id) || { name: 'Other', icon: 'bag' };
const sumLogs = (logs, type) => logs.filter((l) => l.type === type).reduce((sum, l) => sum + l.amount, 0);

/* ---------- Formatting ---------- */

let moneyFormatter = null,
  moneyFormatterKey = '';
/** Formats an amount in the chosen currency and decimal places. The Intl formatter is cached because it is called on every animation frame. */
function formatMoney(value) {
  const { currency, decimals } = state.settings,
    key = currency + decimals;
  if (key !== moneyFormatterKey) {
    moneyFormatter = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    moneyFormatterKey = key;
  }
  return moneyFormatter.format(value);
}

const compactNumber = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const formatTime = (time) => timeFormatter.format(new Date('2000-01-01T' + time)); // the formatter is built once; it is called for every row
const monthTitle = () => new Date(viewedMonth + '-01T00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

/* ---------- Logs of the month on screen ---------- */

/** Newest day first; inside a day, the most recently added log first. */
function logsInViewedMonth() {
  const creationOrder = new Map(state.logs.map((log, i) => [log.id, i]));
  return state.logs
    .filter((l) => l.date.startsWith(viewedMonth))
    .sort((a, b) => b.date.localeCompare(a.date) || creationOrder.get(b.id) - creationOrder.get(a.id));
}

/** The labelled divider that starts each day's group, e.g. "Today · Sat, Dec 19". */
function dateMarkHtml(date) {
  const today = localIso(new Date()).slice(0, 10),
    yesterday = localIso(new Date(Date.now() - 864e5)).slice(0, 10);
  const text = new Date(date + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  return `<div class="dateMark"><span>${date === today ? 'Today · ' : date === yesterday ? 'Yesterday · ' : ''}${text}</span></div>`;
}

/* ---------- Number count-up ----------
   Elements opt in with data-count="123.4". One shared animation-frame loop drives every counter on screen,
   so a page full of balances costs one callback per frame instead of one per number. */

const runningCounters = new Set();
let counterFrame = 0;

function counterTick(now) {
  counterFrame = 0;
  for (const el of runningCounters) {
    if (!el.isConnected) {
      runningCounters.delete(el);
      continue;
    }
    const t = Math.min(Math.max((now - el._countStart) / MOTION.countUp, 0), 1),
      eased = 1 - Math.pow(1 - t, 3);
    el.textContent = el._countPrefix + formatMoney(el._countTarget * eased);
    if (t === 1) runningCounters.delete(el);
  }
  if (runningCounters.size) counterFrame = requestAnimationFrame(counterTick);
}

/** Counts every [data-count] element inside `root` up from zero. A new count replaces any count already running on the same element. */
function animateCounters(root) {
  const start = performance.now();
  root.querySelectorAll('[data-count]').forEach((el) => {
    el._countTarget = parseFloat(el.dataset.count);
    el._countPrefix = el.dataset.prefix || '';
    el._countStart = start;
    if (prefersReducedMotion()) {
      el.textContent = el._countPrefix + formatMoney(el._countTarget);
      runningCounters.delete(el);
      return;
    }
    runningCounters.add(el);
  });
  if (runningCounters.size && !counterFrame) counterFrame = requestAnimationFrame(counterTick);
}

/** Shows counters at zero without animating. Used for pages that are off-screen, so they count up when you arrive. */
function zeroCounters(root) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    runningCounters.delete(el);
    el.textContent = (el.dataset.prefix || '') + formatMoney(0);
  });
}

/** Counts up when the page is the visible tab, otherwise parks the numbers at zero. */
const showCounters = (page, tabIndex) => (activeTab === tabIndex ? animateCounters(page) : zeroCounters(page));

/* ---------- Animation helper ---------- */

/** Runs a Web Animation and resolves when it ends (immediately where the browser has no support). */
const playAnimation = (el, frames, options) => (el.animate ? el.animate(frames, options).finished.catch(() => {}) : Promise.resolve());

/** Selects one button of a group (adds .on) and reports its data-value. */
function bindChoice(root, selector, onPick) {
  root.querySelectorAll(selector).forEach(
    (btn) =>
      (btn.onclick = () => {
        root.querySelectorAll(selector).forEach((b) => b.classList.remove('on'));
        btn.classList.add('on');
        onPick(btn.dataset.value);
      })
  );
}
