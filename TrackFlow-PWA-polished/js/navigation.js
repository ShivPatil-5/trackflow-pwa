/*
 * Navigation: the three tabs, swiping between pages, the floating button and the month switch.
 * Native scroll-snapping does the swiping; the tab capsule is positioned from the page's scroll position on every
 * frame, and a tap on a tab runs one eased animation that moves page and capsule together.
 */

const TABS = [
  ['list', 'Records'],
  ['wallet', 'Wallets'],
  ['chart', 'Analytics']
];

let scrollUpdateQueued = false;
let navigationTarget = null; // the tab a tap on the tab bar is travelling to; tabs passed on the way are ignored
let tabAnimationFrame = 0;

function setActiveTab(index) {
  activeTab = index;
  updateFab(index);
  $('tabBar')
    .querySelectorAll('button')
    .forEach((button, n) => button.classList.toggle('active', n === index));
  $('monthSwitch').style.opacity = index === 1 ? 0 : 1; // wallets are not month-based
  $('monthSwitch').style.pointerEvents = index === 1 ? 'none' : 'auto';
  $('summaryButton').classList.toggle('away', index !== 2); // the summary button belongs to Analytics only
  playTabAnimation(index);
}

/** Plays the count-up / chart animation of a tab as it becomes active. */
function playTabAnimation(index) {
  if (index === 0) animateCounters($('pageRecords'));
  if (index === 1) animateCounters($('pageWallets'));
  if (index === 2) playAnalyticsAnimation();
}

/** One floating button whose label and action follow the visible tab (hidden on Analytics). */
function updateFab(index) {
  const fab = $('fab');
  fab.classList.toggle('hidden', index === 2);
  const mode = index === 0 ? 'log' : index === 1 ? 'account' : fab.dataset.mode;
  if (mode === fab.dataset.mode) return;
  fab.dataset.mode = mode;
  fab.innerHTML = icon('plus', 20) + (mode === 'log' ? 'Add log' : 'Add account');
  fab.onclick = mode === 'log' ? () => openComposer() : openAddAccountSheet;
  fab.classList.remove('flip');
  void fab.offsetWidth; // restart the cross-fade animation
  fab.classList.add('flip');
}

/** progress: 0 → 2 across the three tabs. */
function moveIndicator(progress) {
  $('tabIndicator').style.transform = `translate3d(${progress * 100}%,0,0)`;
}

/** Tap on a tab: glide to it with one ease-out curve, moving page and capsule together on every frame. */
function goToTab(index) {
  const pages = $('pages'),
    width = pages.clientWidth,
    from = pages.scrollLeft,
    to = index * width;
  const duration = prefersReducedMotion() ? 0 : MOTION.tabGlide,
    start = performance.now();
  cancelAnimationFrame(tabAnimationFrame);
  navigationTarget = index;
  pages.style.scrollSnapType = 'none'; // snapping would fight the animation
  const step = (now) => {
    const t = duration ? Math.min((now - start) / duration, 1) : 1,
      eased = 1 - Math.pow(1 - t, 4);
    const position = from + (to - from) * eased;
    pages.scrollLeft = position;
    moveIndicator(position / width);
    if (t < 1) tabAnimationFrame = requestAnimationFrame(step);
    else {
      pages.style.scrollSnapType = '';
      navigationTarget = null;
    }
  };
  tabAnimationFrame = requestAnimationFrame(step);
}

/** Changing month: the page slides out, redraws with the new month, then slides back in from the other side. */
function shiftMonth(delta) {
  const date = new Date(viewedMonth + '-01T00:00');
  date.setMonth(date.getMonth() + delta);
  viewedMonth = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
  $('monthLabel').textContent = monthTitle();
  const page = $(activeTab === 2 ? 'pageAnalytics' : 'pageRecords'),
    direction = Math.sign(delta),
    ease = 'cubic-bezier(.2,.8,.2,1)';
  playAnimation(
    $('monthLabel'),
    [
      { opacity: 0, transform: `translateX(${direction * 14}px)` },
      { opacity: 1, transform: 'none' }
    ],
    { duration: 260, easing: ease }
  );
  playAnimation(
    page,
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: `translateX(${-direction * 28}px)` }
    ],
    { duration: 140, easing: 'ease-in', fill: 'forwards' }
  ).then(() => {
    if (page.getAnimations) page.getAnimations().forEach((animation) => animation.cancel());
    renderAll();
    playAnimation(
      page,
      [
        { opacity: 0, transform: `translateX(${direction * 28}px)` },
        { opacity: 1, transform: 'none' }
      ],
      { duration: 300, easing: ease }
    );
  });
}

/** Builds the tab bar and wires swiping, tab taps, the month switch and the header buttons. Called once at startup. */
function initNavigation() {
  $('menuButton').innerHTML = icon('menu');
  $('summaryButton').innerHTML = icon('trend');
  $('menuButton').onclick = openMenuSheet;
  $('summaryButton').onclick = openSummary;
  $('tabBar').innerHTML =
    '<i id="tabIndicator"></i>' +
    TABS.map(([iconName, label], n) => `<button data-tab="${n}">${icon(iconName)}<span>${label}</span></button>`).join('');
  $('tabBar').addEventListener('click', (e) => {
    const button = e.target.closest('[data-tab]');
    if (button) goToTab(+button.dataset.tab);
  });
  $('prevMonth').onclick = () => shiftMonth(-1);
  $('nextMonth').onclick = () => shiftMonth(1);

  const pages = $('pages');
  pages.addEventListener(
    'touchstart',
    () => {
      // a finger on the pages cancels a running tap animation
      cancelAnimationFrame(tabAnimationFrame);
      pages.style.scrollSnapType = '';
      navigationTarget = null;
    },
    { passive: true }
  );
  pages.addEventListener(
    'scroll',
    () => {
      if (scrollUpdateQueued) return;
      scrollUpdateQueued = true;
      requestAnimationFrame(() => {
        // at most one update per frame
        scrollUpdateQueued = false;
        const progress = pages.scrollLeft / pages.clientWidth;
        moveIndicator(progress);
        const index = Math.round(progress);
        if (index !== activeTab && (navigationTarget === null || index === navigationTarget)) {
          navigationTarget = null;
          setActiveTab(index);
        }
      });
    },
    { passive: true }
  );
}
