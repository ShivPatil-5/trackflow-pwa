/*
 * Adding and editing logs: the calculator-style composer, the date / time / account / category pickers,
 * and the sheet that appears when an existing log is tapped.
 */

/* ---------- Add-log composer: full-screen, calculator-style amount entry ---------- */
const KEYPAD = ['+', '7', '8', '9', '−', '4', '5', '6', '×', '1', '2', '3', '÷', '0', '.', '=']; // operators sit in the left column
const OPERATORS = '+−×÷';

/** Evaluates an expression like "120+45×2". Returns NaN while it is incomplete or invalid. */
function evaluateExpression(expression) {
  const js = expression.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  if (!/^[0-9+\-*/.]+$/.test(js)) return NaN; // whitelist: digits and operators only
  try {
    const result = Function('"use strict";return (' + js + ')')();
    return isFinite(result) ? result : NaN;
  } catch (e) {
    return NaN;
  }
}
/** Applies (sign = 1) or undoes (sign = -1) a log's effect on the account balances. */
function applyLogToAccounts(log, sign) {
  const from = state.accounts.find((a) => a.id === log.accountId),
    to = state.accounts.find((a) => a.id === log.toAccountId);
  if (log.type === 'income' && from) from.balance += sign * log.amount;
  if (log.type === 'expense' && from) from.balance -= sign * log.amount;
  if (log.type === 'transfer') {
    if (from) from.balance -= sign * log.amount;
    if (to) to.balance += sign * log.amount;
  }
}

/** Opens the composer. Pass an existing log to edit it; call with no argument to add a new one. */
function openComposer(existingLog) {
  const stamp = localIso(new Date());
  const draft = {
    // everything the user is typing, before Save
    type: 'expense',
    accountId: (state.accounts[0] || {}).id,
    toAccountId: (state.accounts[1] || {}).id,
    categoryId: null,
    expression: '',
    date: stamp.slice(0, 10).startsWith(viewedMonth) ? stamp.slice(0, 10) : viewedMonth + '-01',
    time: stamp.slice(11, 16)
  };
  if (existingLog) {
    // editing: start from the saved values
    Object.assign(draft, {
      type: existingLog.type,
      accountId: existingLog.accountId,
      toAccountId: existingLog.toAccountId || draft.toAccountId,
      categoryId: existingLog.categoryId,
      expression: String(existingLog.amount),
      date: existingLog.date,
      time: existingLog.time || draft.time
    });
    draft.renderedLength = draft.expression.length; // show the amount at once instead of rolling it in
  }
  const composer = $('composer'),
    accountName = (id) => escapeHtml((state.accounts.find((a) => a.id === id) || { name: 'Account' }).name);
  composer.innerHTML = `
    <div class="composerTop"><button id="cancelLog" class="muted">${icon('close', 20)}Cancel</button><span class="composerTitle muted">${existingLog ? 'Edit log' : ''}</span><button id="saveLog">${icon('check', 20)}Save</button></div>
    <div class="seg tabs" id="typeSeg"><i class="segPill"></i><button data-value="income">Income</button><button data-value="expense">Expense</button><button data-value="transfer">Transfer</button></div>
    <div class="pickRow"><div><div class="muted small" id="leftLabel"></div><button id="leftPick" class="glass pick"></button></div>
      <div><div class="muted small" id="rightLabel"></div><button id="rightPick" class="glass pick"></button></div></div>
    <textarea id="noteInput" class="glass notes" placeholder="Add notes"></textarea>
    <div class="glass display"><span id="expressionText"></span><button id="backspace" aria-label="Backspace">${icon('backspace', 26)}</button></div>
    <div class="keypad">${KEYPAD.map((k) => `<button class="key ${OPERATORS.includes(k) || k === '=' ? 'op' : ''}" data-key="${k}">${k}</button>`).join('')}</div>
    <div class="dateRow"><button id="datePick" class="glass pick"></button><button id="timePick" class="glass pick"></button></div>`;

  /** Redraws the parts of the composer that depend on the draft. */
  const refresh = () => {
    const isTransfer = draft.type === 'transfer',
      category = state.categories.find((c) => c.id === draft.categoryId);
    composer.querySelectorAll('#typeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.value === draft.type));
    composer.dataset.type = draft.type; // lets the CSS colour the pill and amount (green income, red expense)
    $('typeSeg').style.setProperty('--idx', ['income', 'expense', 'transfer'].indexOf(draft.type)); // slides the highlight pill
    $('leftLabel').textContent = isTransfer ? 'From' : 'Account';
    $('rightLabel').textContent = isTransfer ? 'To' : 'Category';
    $('leftPick').innerHTML = icon('wallet', 20) + accountName(draft.accountId);
    $('rightPick').innerHTML = isTransfer
      ? icon('wallet', 20) + accountName(draft.toAccountId)
      : category
        ? icon(category.icon, 20) + escapeHtml(category.name)
        : icon('tag', 20) + 'Category';
    // Each newly typed character rolls up into place; characters already shown stay still
    $('expressionText').innerHTML = [...(draft.expression || '0')]
      .map((ch, i) => `<i class="${draft.expression && i >= (draft.renderedLength || 0) ? 'pop' : ''}">${ch}</i>`)
      .join('');
    draft.renderedLength = draft.expression.length;
    $('datePick').innerHTML =
      icon('calendar', 20) + new Date(draft.date + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
    $('timePick').innerHTML =
      icon('clock', 20) + new Date('2000-01-01T' + draft.time).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  };
  bindChoice($('typeSeg'), 'button', (type) => {
    draft.type = type;
    const c = state.categories.find((x) => x.id === draft.categoryId);
    if (!c || c.type !== type) draft.categoryId = null;
    refresh();
  });
  $('leftPick').onclick = () =>
    pickAccount((id) => {
      draft.accountId = id;
      refresh();
    });
  $('rightPick').onclick = () =>
    draft.type === 'transfer'
      ? pickAccount((id) => {
          draft.toAccountId = id;
          refresh();
        })
      : pickCategory(
          draft.type,
          (id) => {
            draft.categoryId = id;
            refresh();
          },
          draft.categoryId
        );
  composer.querySelectorAll('[data-key]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const key = btn.dataset.key;
        if (key === '=') {
          const result = evaluateExpression(draft.expression);
          if (!isNaN(result)) draft.expression = String(Math.round(result * 100) / 100);
        } else if (OPERATORS.includes(key)) {
          if (!draft.expression) return;
          if (OPERATORS.includes(draft.expression.slice(-1))) draft.expression = draft.expression.slice(0, -1); // swap the previous operator
          draft.expression += key;
        } else draft.expression += key;
        refresh();
      })
  );
  $('datePick').onclick = () =>
    pickDate(draft.date, (d) => {
      draft.date = d;
      refresh();
    });
  $('timePick').onclick = () =>
    pickTime(draft.time, (t) => {
      draft.time = t;
      refresh();
    });
  $('backspace').onclick = () => {
    draft.expression = draft.expression.slice(0, -1);
    refresh();
  };
  $('cancelLog').onclick = closeComposer;
  $('saveLog').onclick = () => {
    const amount = evaluateExpression(draft.expression),
      isTransfer = draft.type === 'transfer';
    if (!(amount > 0)) {
      $('expressionText').classList.add('error');
      return setTimeout(() => $('expressionText').classList.remove('error'), 600);
    }
    if (isTransfer ? draft.accountId === draft.toAccountId : !draft.categoryId) return $('rightPick').click(); // ask for what is missing
    const log = {
      id: existingLog ? existingLog.id : newId(),
      type: draft.type,
      amount: Math.round(amount * 100) / 100,
      accountId: draft.accountId,
      toAccountId: isTransfer ? draft.toAccountId : null,
      categoryId: isTransfer ? null : draft.categoryId,
      note: $('noteInput').value.trim(),
      date: draft.date,
      time: draft.time
    };
    if (existingLog) {
      applyLogToAccounts(existingLog, -1);
      state.logs[state.logs.indexOf(existingLog)] = log;
    } // undo the old effect, then replace in the same place
    else state.logs.push(log);
    applyLogToAccounts(log, 1);
    viewedMonth = log.date.slice(0, 7);
    save();
    closeComposer();
    setTimeout(renderAll, 360); // redraw once the screen has slid away, so the count-up is visible
  };
  if (existingLog) $('noteInput').value = existingLog.note || '';
  refresh();
  [...composer.children].forEach((el, i) => el.style.setProperty('--i', Math.min(i, 10))); // stagger the entrance
  requestAnimationFrame(() => requestAnimationFrame(() => composer.classList.add('open')));
}

/* ---------- Date and time pickers (calendar sheet + scroll wheels) ---------- */

/** Month calendar in a bottom sheet. Calls onPick('YYYY-MM-DD') and closes. */
function pickDate(currentDate, onPick) {
  let cursor = currentDate.slice(0, 7); // month being shown, 'YYYY-MM'
  const today = localIso(new Date()).slice(0, 10),
    yesterday = localIso(new Date(Date.now() - 864e5)).slice(0, 10);
  const draw = () => {
    const first = new Date(cursor + '-01T00:00'),
      blanks = first.getDay(),
      daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    $('calendarBox').innerHTML =
      `<div class="calHead"><button id="calPrev" aria-label="Previous month">‹</button><b>${first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b><button id="calNext" aria-label="Next month">›</button></div>
      <div class="calGrid">${'SMTWTFS'
        .split('')
        .map((d) => `<span class="muted small">${d}</span>`)
        .join('')}${'<span></span>'.repeat(blanks)}${Array.from({ length: daysInMonth }, (_, i) => {
        const iso = cursor + '-' + String(i + 1).padStart(2, '0');
        return `<button class="day ${iso === currentDate ? 'on' : ''}" data-date="${iso}">${i + 1}</button>`;
      }).join('')}</div>`;
    const shift = (delta) => {
      const d = new Date(cursor + '-01T00:00');
      d.setMonth(d.getMonth() + delta);
      cursor = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      draw();
    };
    $('calPrev').onclick = () => shift(-1);
    $('calNext').onclick = () => shift(1);
    $('calendarBox')
      .querySelectorAll('[data-date]')
      .forEach(
        (b) =>
          (b.onclick = () => {
            closeSheet();
            onPick(b.dataset.date);
          })
      );
  };
  openSheet(
    `<h3>Select a date</h3>
    <div class="chips centered"><button class="chip big" data-date="${today}">Today</button><button class="chip big" data-date="${yesterday}">Yesterday</button></div><div id="calendarBox"></div>`,
    (sheet) => {
      draw();
      sheet.querySelectorAll('.chips [data-date]').forEach(
        (b) =>
          (b.onclick = () => {
            closeSheet();
            onPick(b.dataset.date);
          })
      );
    }
  );
}

/** Three snapping wheels (hour, minute, AM/PM). Calls onPick('HH:MM') in 24-hour form. */
function pickTime(currentTime, onPick) {
  const [h24, minute0] = currentTime.split(':').map(Number),
    ITEM = 44;
  const picked = { hourIndex: (h24 % 12 || 12) - 1, minuteIndex: minute0, periodIndex: h24 >= 12 ? 1 : 0 };
  const wheel = (id, items) => `<div class="wheel" id="${id}">${items.map((v) => `<div>${v}</div>`).join('')}</div>`;
  openSheet(
    `<h3>Select time</h3><div class="wheels"><div class="wheelBar"></div>
    ${wheel(
      'hourWheel',
      Array.from({ length: 12 }, (_, i) => i + 1)
    )}${wheel(
      'minuteWheel',
      Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))
    )}${wheel('periodWheel', ['AM', 'PM'])}</div>
    <button id="setTime" class="primary">Set time</button>`,
    () => {
      const setupWheel = (id, key) => {
        const el = $(id),
          highlight = (i) => [...el.children].forEach((c, n) => c.classList.toggle('near', n === i));
        el.scrollTop = picked[key] * ITEM;
        highlight(picked[key]);
        el.addEventListener(
          'scroll',
          () => {
            picked[key] = Math.round(el.scrollTop / ITEM);
            highlight(picked[key]);
          },
          { passive: true }
        );
      };
      setupWheel('hourWheel', 'hourIndex');
      setupWheel('minuteWheel', 'minuteIndex');
      setupWheel('periodWheel', 'periodIndex');
      $('setTime').onclick = () => {
        const hour24 = ((picked.hourIndex + 1) % 12) + (picked.periodIndex ? 12 : 0);
        closeSheet();
        onPick(String(hour24).padStart(2, '0') + ':' + String(picked.minuteIndex).padStart(2, '0'));
      };
    }
  );
}

/* ---------- Tapping a log ---------- */

/** Small sheet shown when a log is tapped: asks whether to edit it. */
function openEditPrompt(logId) {
  const log = state.logs.find((l) => l.id === logId);
  if (!log) return;
  const name = log.type === 'transfer' ? 'Transfer' : escapeHtml(log.note) || escapeHtml(findCategory(log.categoryId).name);
  openSheet(
    `<h3>Edit this log?</h3><div class="muted sheetSubtitle">${name} · ${formatMoney(log.amount)}</div>
    <button id="editLogButton" class="primary withIcon">${icon('edit', 18)}Edit</button>
    <button id="cancelEdit" class="chip big block">Cancel</button>`,
    () => {
      $('cancelEdit').onclick = closeSheet;
      $('editLogButton').onclick = () => {
        closeSheet();
        setTimeout(() => openComposer(log), 300);
      }; // let the sheet finish leaving, then open the composer filled in
    }
  );
}

/* ---------- Account and category pickers ---------- */

/** Bottom sheet listing the accounts with their balances. */
function pickAccount(onPick) {
  openSheet(
    `<h3>Select an account</h3>${state.accounts
      .map(
        (a) => `
    <button class="glass row" data-pick="${a.id}"><div class="icon">${icon(a.icon)}</div><div class="grow">${escapeHtml(a.name)}</div><span class="num">${formatMoney(a.balance)}</span></button>`
      )
      .join('')}`,
    (sheet) =>
      sheet.querySelectorAll('[data-pick]').forEach(
        (b) =>
          (b.onclick = () => {
            closeSheet();
            onPick(b.dataset.pick);
          })
      )
  );
}
/** Bottom sheet with category chips (outline icon + name). */
function pickCategory(type, onPick, selectedId) {
  openSheet(
    `<h3>Select a category</h3><div class="chips">${state.categories
      .filter((c) => c.type === type)
      .map(
        (c) => `
    <button class="chip big ${c.id === selectedId ? 'on' : ''}" data-pick="${c.id}">${icon(c.icon, 20)}${escapeHtml(c.name)}</button>`
      )
      .join('')}</div>
    <button id="newCategoryButton" class="chip big block">${icon('plus', 18)}Add new category</button>`,
    (sheet) => {
      sheet.querySelectorAll('[data-pick]').forEach(
        (b) =>
          (b.onclick = () => {
            closeSheet();
            onPick(b.dataset.pick);
          })
      );
      $('newCategoryButton').onclick = () => openNewCategorySheet(type, () => pickCategory(type, onPick, selectedId));
    }
  );
}
function openNewCategorySheet(type, onDone) {
  let chosenIcon = PICKABLE_ICONS[0];
  openSheet(
    `<h3>New ${type} category</h3><input id="newCategoryName" class="field" placeholder="Name">
    <div class="chips" id="newIconPicker">${PICKABLE_ICONS.map((n) => `<button class="chip ${n === chosenIcon ? 'on' : ''}" data-value="${n}" aria-label="${n}">${icon(n, 18)}</button>`).join('')}</div>
    <button id="createCategory" class="primary">Add category</button>`,
    () => {
      bindChoice($('newIconPicker'), '.chip', (v) => (chosenIcon = v));
      $('createCategory').onclick = () => {
        const name = $('newCategoryName').value.trim();
        if (!name) return;
        state.categories.push({ id: newId(), name, icon: chosenIcon, type });
        ensureCategoryColors();
        save();
        onDone();
      };
    }
  );
}

function closeComposer() {
  $('composer').classList.remove('open');
}
