/*
 * Interface layers: bottom sheets, dropdowns, dialogs, toast, and the back button.
 * Layers stack in this order (top first): dialog, dropdown, sheet, composer / summary screen.
 */

/* ---------- Bottom sheet ---------- */

/**
 * Shows `html` in the bottom sheet. If a sheet is already open it is replaced in place.
 * Replacing a sheet with the same title (for example after removing a category) is silent; anything else cross-fades.
 * options.resetScroll: start the new content at the top instead of keeping the scroll position.
 */
function openSheet(html, onMount, options = {}) {
  const overlay = $('overlay'),
    previous = overlay.firstChild;
  const isSwap = overlay.classList.contains('open') && previous;
  const title = (html.match(/<h3[^>]*>(.*?)<\/h3>/) || [])[1] || '';
  const silent = isSwap && previous.dataset.title === title;
  const keepScroll = isSwap && !options.resetScroll ? previous.querySelector('.sheetBody').scrollTop : 0;
  // The sheet never scrolls itself, so it slides as one light layer; only .sheetBody scrolls inside it.
  overlay.innerHTML = `<div class="glass sheet ${isSwap ? 'swap' : ''} ${silent ? 'silent' : ''}" data-title="${title}"><div class="grabber"></div><div class="sheetBody">${html}</div></div>`;
  const sheet = overlay.firstChild;
  sheet.querySelector('.sheetBody').scrollTop = keepScroll;
  enableSwipeToClose(sheet);
  if (onMount) onMount(sheet);
  // Two frames: let the content paint off-screen first, then slide it in.
  requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add('open')));
}

function closeSheet() {
  closeDropdown();
  $('overlay').classList.remove('open');
}

/** Drag a sheet down (from its handle, or from anywhere once its content is at the top) to dismiss it. Closes on distance or a quick flick. */
function enableSwipeToClose(sheet) {
  const overlay = $('overlay'),
    body = sheet.querySelector('.sheetBody');
  let startY = null,
    lastY = 0,
    lastTime = 0,
    velocity = 0,
    offset = 0;
  sheet.addEventListener(
    'touchstart',
    (e) => {
      startY = body.scrollTop <= 0 || e.target.closest('.grabber') ? e.touches[0].clientY : null;
      offset = 0;
      velocity = 0;
      lastY = e.touches[0].clientY;
      lastTime = e.timeStamp;
    },
    { passive: true }
  );
  sheet.addEventListener(
    'touchmove',
    (e) => {
      if (startY === null) return;
      const y = e.touches[0].clientY;
      offset = Math.max(0, y - startY);
      velocity = (y - lastY) / Math.max(1, e.timeStamp - lastTime);
      lastY = y;
      lastTime = e.timeStamp;
      if (offset > 0) {
        overlay.classList.add('dragging');
        sheet.style.transition = 'none';
        sheet.style.transform = `translate3d(0,${offset}px,0)`;
        overlay.style.setProperty('--dim', Math.max(0, 1 - offset / 500));
      }
    },
    { passive: true }
  );
  sheet.addEventListener('touchend', () => {
    if (startY === null) return;
    startY = null;
    overlay.classList.remove('dragging');
    sheet.style.transition = '';
    sheet.style.transform = '';
    overlay.style.removeProperty('--dim'); // hand control back to CSS so release animates
    if (offset > 120 || velocity > 0.6) closeSheet();
  });
}

/* ---------- Dropdown: app-styled replacement for <select> ---------- */
let activeDropdown = null; // { menu, scrim, anchor } while a dropdown is open
function closeDropdown() {
  if (!activeDropdown) return;
  const { menu, scrim, anchor } = activeDropdown;
  activeDropdown = null;
  anchor.classList.remove('opened');
  menu.classList.remove('open');
  scrim.remove();
  setTimeout(() => menu.remove(), 260);
}
/**
 * options: [{ id, label, icon, group }]     selected: ids that start ticked     multiple: allow ticking several
 * allToggle: adds a "Select all" row (multiple only)     onChange(ids): called after every tap
 * onRemove(id): when given, each row shows a × that removes it (used to manage categories) instead of ticking
 */
function openDropdown(anchor, { options, selected = [], multiple = false, allToggle = false, onChange, onRemove }) {
  closeDropdown();
  const chosen = new Set(selected),
    rect = anchor.getBoundingClientRect();
  const roomBelow = innerHeight - rect.bottom - 16,
    openUp = roomBelow < 220 && rect.top > roomBelow; // flip upwards when there is no room below
  const scrim = document.createElement('div'),
    menu = document.createElement('div');
  scrim.className = 'dropdownScrim';
  menu.className = 'dropdown' + (openUp ? ' above' : '');
  Object.assign(menu.style, {
    left: rect.left + 'px',
    width: rect.width + 'px',
    maxHeight: Math.min(340, (openUp ? rect.top : roomBelow) - 8) + 'px'
  });
  if (openUp) menu.style.bottom = innerHeight - rect.top + 8 + 'px';
  else menu.style.top = rect.bottom + 8 + 'px';
  const rowHtml = (o) =>
    `<div class="ddRow ${chosen.has(o.id) ? 'on' : ''}" data-id="${o.id}">${icon(o.icon || 'tag', 18)}<span>${escapeHtml(o.label)}</span>` +
    (onRemove
      ? `<button class="ddRemove" data-remove="${o.id}" aria-label="Remove ${escapeHtml(o.label)}">${icon('close', 16)}</button>`
      : `<i class="ddCheck">${icon('check', 16)}</i>`) +
    '</div>';
  const groups = [...new Set(options.map((o) => o.group || ''))];
  menu.innerHTML =
    (allToggle ? `<div class="ddRow ddAll"><span>Select all</span><i class="ddCheck">${icon('check', 16)}</i></div>` : '') +
    groups
      .map(
        (g) =>
          (g ? `<div class="ddGroup">${g}</div>` : '') +
          options
            .filter((o) => (o.group || '') === g)
            .map(rowHtml)
            .join('')
      )
      .join('');
  const syncRows = () => {
    // update ticks in place (no redraw, so the animation stays smooth)
    menu.querySelectorAll('[data-id]').forEach((r) => r.classList.toggle('on', chosen.has(r.dataset.id)));
    const all = menu.querySelector('.ddAll');
    if (all)
      all.classList.toggle(
        'on',
        options.every((o) => chosen.has(o.id))
      );
  };
  syncRows();
  menu.addEventListener('click', (e) => {
    const removeButton = e.target.closest('[data-remove]');
    if (removeButton) {
      // collapse the row, then tell the owner
      const rowEl = removeButton.closest('.ddRow'),
        height = rowEl.offsetHeight;
      rowEl.style.overflow = 'hidden';
      playAnimation(
        rowEl,
        [
          { opacity: 1, height: height + 'px' },
          { opacity: 0, height: '0px', paddingTop: '0px', paddingBottom: '0px' }
        ],
        { duration: 240, easing: 'ease-in' }
      ).then(() => rowEl.remove());
      onRemove(removeButton.dataset.remove);
      return;
    }
    if (onRemove) return;
    if (e.target.closest('.ddAll')) {
      // all on -> keep just the first; otherwise all on
      const allOn = options.every((o) => chosen.has(o.id));
      chosen.clear();
      (allOn ? options.slice(0, 1) : options).forEach((o) => chosen.add(o.id));
      syncRows();
      onChange([...chosen]);
      return;
    }
    const rowEl = e.target.closest('[data-id]');
    if (!rowEl) return;
    const id = rowEl.dataset.id;
    if (!multiple) {
      chosen.clear();
      chosen.add(id);
      syncRows();
      onChange([id]);
      setTimeout(closeDropdown, 160);
      return;
    }
    if (chosen.has(id)) {
      if (chosen.size > 1) chosen.delete(id);
    } else chosen.add(id); // keep at least one ticked
    syncRows();
    onChange([...chosen]);
  });
  scrim.onclick = closeDropdown;
  document.body.append(scrim, menu);
  activeDropdown = { menu, scrim, anchor };
  anchor.classList.add('opened');
  requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('open')));
}
/** Inner HTML of a dropdown button: optional icon, label, optional small hint, and the caret. */
const dropdownLabel = (iconName, text, hint = '') =>
  `${iconName ? icon(iconName, 20) : ''}<span class="label">${escapeHtml(text)}</span>${hint ? `<span class="muted small">${hint}</span>` : ''}<span class="caret">${icon('chevron', 18)}</span>`;
/** Every category (default + custom) as dropdown options: expense first, then income. */
const categoryOptions = () =>
  [...state.categories]
    .sort((a, b) => (a.type === b.type ? 0 : a.type === 'expense' ? -1 : 1))
    .map((c) => ({ id: c.id, label: c.name, icon: c.icon, group: c.type === 'expense' ? 'Expense' : 'Income' }));

/* ---------- Dialog: centred message, confirmation or text entry ---------- */

let activeDialog = null; // { cancel() } while a dialog is open

/**
 * Opens a dialog and resolves with { confirmed, value }. Only one dialog is open at a time.
 * config.input: { value, placeholder, validate(value) -> error text or '' } turns it into a text prompt.
 */
function openDialog({ title, message = '', confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false, showCancel = true, input = null }) {
  if (activeDialog) activeDialog.cancel();
  return new Promise((resolve) => {
    const scrim = document.createElement('div');
    scrim.className = 'dialogScrim';
    scrim.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <h3>${escapeHtml(title)}</h3>
      ${message ? `<p class="muted">${escapeHtml(message)}</p>` : ''}
      ${input ? `<input class="field dialogInput" type="text" autocomplete="off" placeholder="${escapeHtml(input.placeholder || '')}"><div class="dialogError" role="alert"></div>` : ''}
      <div class="dialogActions">
        ${showCancel ? `<button class="dialogButton" data-action="cancel">${escapeHtml(cancelLabel)}</button>` : ''}
        <button class="dialogButton primaryAction ${danger ? 'danger' : ''}" data-action="confirm">${escapeHtml(confirmLabel)}</button>
      </div></div>`;
    document.body.appendChild(scrim);
    const field = scrim.querySelector('.dialogInput'),
      error = scrim.querySelector('.dialogError');
    if (field) field.value = input.value || '';

    const finish = (result) => {
      if (!activeDialog) return;
      activeDialog = null;
      scrim.classList.remove('open');
      setTimeout(() => scrim.remove(), 260);
      resolve(result);
    };
    const confirm = () => {
      if (field) {
        const problem = input.validate ? input.validate(field.value.trim()) : '';
        if (problem) {
          error.textContent = problem;
          field.focus();
          return;
        }
        return finish({ confirmed: true, value: field.value.trim() });
      }
      finish({ confirmed: true, value: '' });
    };
    activeDialog = { cancel: () => finish({ confirmed: false, value: '' }) };
    scrim.addEventListener('click', (e) => {
      if (e.target === scrim) activeDialog.cancel();
      const action = e.target.closest('[data-action]');
      if (action) action.dataset.action === 'confirm' ? confirm() : activeDialog.cancel();
    });
    if (field) {
      field.addEventListener('input', () => {
        error.textContent = '';
      });
      field.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') confirm();
        if (e.key === 'Escape') activeDialog.cancel();
      });
    }
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        scrim.classList.add('open');
        if (field) {
          field.focus();
          field.select();
        }
      })
    );
  });
}

/** One-button message. */
const notify = (title, message) => openDialog({ title, message, showCancel: false });
/** Yes / no question. Resolves true when confirmed. */
const confirmDialog = (options) => openDialog(options).then((result) => result.confirmed);
/** Text entry. Resolves with the trimmed text, or null if cancelled. */
const promptDialog = (options) =>
  openDialog({ ...options, input: { value: options.value, placeholder: options.placeholder, validate: options.validate } }).then((result) =>
    result.confirmed ? result.value : null
  );

/* ---------- Toast ---------- */

let toastTimer = 0;
function showToast(message) {
  let toast = $('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

/* ---------- Back button ---------- */

/** Closes the top-most open layer. Returns true if something was closed. */
function closeTopLayer() {
  if (activeDialog) {
    activeDialog.cancel();
    return true;
  }
  if (activeDropdown) {
    closeDropdown();
    return true;
  }
  if ($('overlay').classList.contains('open')) {
    closeSheet();
    return true;
  }
  if ($('composer').classList.contains('open')) {
    closeComposer();
    return true;
  }
  if ($('summary').classList.contains('open')) {
    closeSummary();
    return true;
  }
  return false;
}

/**
 * Makes the system Back button / gesture close layers first, then return to Records, instead of leaving the app.
 * A history entry is kept in front of the page; browsers ignore entries that were created without a user gesture,
 * so the entry is re-armed on every touch.
 */
function initBackButton() {
  const GUARD = 'trackflowBackGuard';
  const armGuard = () => {
    if (!history.state || !history.state[GUARD]) history.pushState({ [GUARD]: true }, '', location.href);
  };
  let exitArmed = false;
  addEventListener(
    'pointerdown',
    () => {
      exitArmed = false;
      armGuard();
    },
    { capture: true, passive: true }
  );
  addEventListener('pageshow', armGuard);
  addEventListener('popstate', () => {
    if (closeTopLayer()) return armGuard();
    if (activeTab !== 0) {
      goToTab(0);
      return armGuard();
    }
    if (BACK_AT_HOME_EXITS_APP) {
      if (exitArmed) return history.back(); // second Back in a row: let the browser leave
      exitArmed = true;
      showToast('Press Back again to exit');
    }
    armGuard();
  });
  armGuard();
}

/** Wires up the page-level handlers of the layers. Called once at startup. */
function initLayers() {
  $('overlay').addEventListener('click', (e) => {
    if (e.target === $('overlay')) closeSheet();
  });
}
