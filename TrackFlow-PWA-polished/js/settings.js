/* Settings sheet and the About page. */

/* ---------- Settings ---------- */

function openMenuSheet() {
  let newType = 'expense',
    newIcon = PICKABLE_ICONS[0];
  const option = (value, label, current) =>
    `<button data-value="${value}" class="${String(value) === String(current) ? 'on' : ''}">${label}</button>`;
  openSheet(
    `<h3>Settings</h3>
    <div class="muted small">Currency</div>
    <button id="currencyDropdown" class="glass dropdownButton"></button>
    <div class="muted small">Appearance</div>
    <div class="seg" id="themeSeg">${option('dark', 'Dark', state.settings.theme)}${option('light', 'Light', state.settings.theme)}</div>
    <div class="muted small">UI style</div>
    <div class="seg" id="glassSeg">${option('liquid', 'Liquid Glass', state.settings.glass)}${option('light', 'Standard', state.settings.glass)}</div>
    <div class="muted small">Decimal places</div>
    <div class="seg" id="decimalSeg">${[0, 1, 2, 3].map((n) => option(n, n, state.settings.decimals)).join('')}</div>

    <div class="about-menu-divider"></div>
    <div class="muted small backup-heading">Local data & backup</div>
    <p class="backup-copy muted">Your data stays on this device. Connect a JSON backup file to have TrackFlow update it automatically after saved changes.</p>
    <div id="linkedBackupStatus" class="backup-status muted">No automatic backup file connected yet.</div>
    <div class="backup-actions">
      <button id="createLinkedBackup" class="glass backup-action">${icon('download', 17)} Auto-save file</button>
      <button id="reconnectLinkedBackup" class="glass backup-action">${icon('upload', 17)} Relink file</button>
    </div>
    <div class="backup-actions">
      <button id="exportBackup" class="glass backup-action">${icon('download', 17)} Download data</button>
      <button id="restoreBackup" class="glass backup-action">${icon('upload', 17)} Import data</button>
    </div>
    <p class="backup-copy muted">After reinstalling, TrackFlow may reconnect automatically if the browser retained file access. Otherwise, tap Relink file once and select your saved TrackFlow-backup.json.</p>
    <input id="restoreBackupFile" type="file" accept="application/json,.json" hidden>

    <div class="muted small">Categories</div>
    <button id="categoryDropdown" class="glass dropdownButton"></button>
    <div class="muted small tightLabel">New custom category</div>
    <input id="categoryName" class="field" placeholder="Category name">
    <div class="seg" id="categoryTypeSeg">${option('expense', 'Expense', 'expense')}${option('income', 'Income', 'expense')}</div>
    <div class="chips" id="iconPicker">${PICKABLE_ICONS.map((name) => `<button class="chip ${name === newIcon ? 'on' : ''}" data-value="${name}" aria-label="${name}">${icon(name, 18)}</button>`).join('')}</div>
    <button id="saveCategory" class="primary">Add category</button>

    <div class="about-menu-divider" role="separator" aria-hidden="true"></div>
    <div class="about-menu-kicker">ABOUT</div>
    <button id="aboutProjectButton" class="row glass about-menu-entry" type="button" aria-label="About TrackFlow. Features, creator and links">
      <span class="icon about-menu-icon">${icon('info', 19)}</span>
      <span class="grow about-menu-copy">
        <span class="about-menu-title">About TrackFlow</span>
        <span class="muted small about-menu-subtitle">Features, privacy, creator and links</span>
      </span>
      <span class="about-menu-arrow">${icon('chevronRight', 18)}</span>
    </button>`,
    () => {
      const drawCurrencyButton = () =>
        ($('currencyDropdown').innerHTML = dropdownLabel('cash', `${state.settings.currency} · ${CURRENCY_NAMES[state.settings.currency]}`));
      const drawCategoryButton = () =>
        ($('categoryDropdown').innerHTML = dropdownLabel('tag', 'Manage categories', state.categories.length + ' total'));
      drawCurrencyButton();
      drawCategoryButton();

      $('aboutProjectButton').onclick = openAboutSheet;
      $('createLinkedBackup').onclick = createLinkedBackupFile;
      $('reconnectLinkedBackup').onclick = reconnectLinkedBackupFile;
      setLinkedBackupStatus(linkedBackupStatus);
      $('exportBackup').onclick = exportLocalBackup;
      $('restoreBackup').onclick = () => $('restoreBackupFile').click();
      $('restoreBackupFile').onchange = async (event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        await restoreLocalBackup(file);
        event.target.value = '';
      };

      $('currencyDropdown').onclick = () =>
        openDropdown($('currencyDropdown'), {
          options: CURRENCIES.map((code) => ({ id: code, label: `${code} · ${CURRENCY_NAMES[code]}`, icon: 'cash' })),
          selected: [state.settings.currency],
          onChange: ([code]) => {
            state.settings.currency = code;
            save();
            renderAll();
            drawCurrencyButton();
          }
        });
      $('categoryDropdown').onclick = () =>
        openDropdown($('categoryDropdown'), {
          // default and custom categories, each with a × to remove it
          options: categoryOptions(),
          onRemove: (id) => {
            state.categories = state.categories.filter((c) => c.id !== id);
            save();
            renderAll();
            drawCategoryButton();
          }
        });

      bindChoice($('themeSeg'), 'button', (value) => {
        state.settings.theme = value;
        save();
        document.documentElement.dataset.theme = value;
      });
      bindChoice($('glassSeg'), 'button', (value) => {
        state.settings.glass = value;
        save();
        document.documentElement.classList.toggle('glass-light', value === 'light');
      });
      bindChoice($('decimalSeg'), 'button', (value) => {
        state.settings.decimals = +value;
        save();
        renderAll();
      });
      bindChoice($('categoryTypeSeg'), 'button', (value) => {
        newType = value;
      });
      bindChoice($('iconPicker'), '.chip', (value) => {
        newIcon = value;
      });
      $('saveCategory').onclick = () => {
        const name = $('categoryName').value.trim();
        if (!name) return;
        state.categories.push({ id: newId(), name, icon: newIcon, type: newType });
        ensureCategoryColors();
        save();
        renderAll();
        openMenuSheet();
      };
    }
  );
}

/* ---------- About ---------- */

/** Only http(s) links are ever rendered. */
function safeProjectUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch (_) {
    return '';
  }
}

function projectLink(url, label, iconName) {
  const safeUrl = safeProjectUrl(url);
  return safeUrl
    ? `<a class="about-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer"><span>${icon(iconName, 18)}${label}</span>${icon('external', 16)}</a>`
    : `<div class="about-link about-link-disabled"><span>${icon(iconName, 18)}${label}</span><span class="muted small">Link not added yet</span></div>`;
}

const ABOUT_FEATURES = [
  ['receipt', 'Income, expenses & transfers', 'Log money coming in, going out and moving between accounts, each with a date, time and note.'],
  ['wallet', 'Accounts', 'Keep balances for cash, banks and wallets. Adjust, rename or remove an account whenever you need.'],
  ['calendar', 'Month by month', 'Browse one month at a time, grouped by day with the newest entry first.'],
  ['chart', 'Analytics & Summary', 'See where a month’s spending went, then follow one category across a year or compare several side by side.'],
  ['tag', 'Your own categories', 'Add categories with the icon you like and remove the ones you never use.'],
  ['download', 'Backup & restore', 'Download your data as a file, keep an auto-saving backup file, and import it on any device.']
];

function openAboutSheet() {
  const creatorName = String(PROJECT_INFO.creatorName || '').trim() || 'Project creator';
  const creatorRole = String(PROJECT_INFO.creatorRole || '').trim() || 'Creator & developer';
  const initials = (
    creatorName === 'Project creator'
      ? 'TF'
      : creatorName
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0])
          .join('')
  ).toUpperCase();
  const storedKb = Math.max(1, Math.round(new Blob([JSON.stringify(state)]).size / 1024));

  openSheet(
    `<div class="about-page">
    <div class="about-topline">
      <button id="aboutBack" class="about-back">${icon('arrowLeft', 18)}<span>Back</span></button>
      <span class="muted small">ABOUT</span>
    </div>

    <div class="about-hero glass">
      <div class="about-mark">TF</div>
      <div class="about-eyebrow">OFFLINE EXPENSE TRACKER</div>
      <h2>About ${escapeHtml(APP_NAME)}</h2>
      <p class="muted">${escapeHtml(APP_NAME)} keeps a private record of your income, spending and transfers across all your accounts. It runs in the browser, works without internet and stores everything on this device.</p>
    </div>

    <div class="about-heading">What it does</div>
    <div class="about-feature-grid">
      ${ABOUT_FEATURES.map(
        ([iconName, title, text]) => `
      <article class="about-feature glass">
        <div class="about-feature-icon">${icon(iconName, 19)}</div>
        <div class="about-feature-title">${title}</div>
        <p class="muted">${text}</p>
      </article>`
      ).join('')}
    </div>

    <div class="about-heading">Made by</div>
    <div class="about-creator glass">
      <div class="about-avatar">${escapeHtml(initials)}</div>
      <div class="about-creator-copy">
        <div class="about-creator-name">${escapeHtml(creatorName)}</div>
        <div class="muted small">${escapeHtml(creatorRole)}</div>
      </div>
    </div>

    <div class="about-heading">Links</div>
    <div class="about-links glass">
      ${projectLink(PROJECT_INFO.repositoryUrl, 'Source code on GitHub', 'github')}
      <div class="about-link-separator"></div>
      ${projectLink(PROJECT_INFO.linkedinUrl, 'Connect on LinkedIn', 'job')}
    </div>

    <div class="about-note"><strong>Your data</strong>
      <p class="muted">There is no account, server or tracking. Records live only in this browser, so clearing site data or uninstalling the app removes them. Use Download data in Settings to keep a copy.</p></div>
    <div class="about-note"><strong>Install & updates</strong>
      <p class="muted">Add TrackFlow to your home screen from the browser menu to run it full-screen. New versions are picked up automatically the next time you open it online; your data is kept.</p></div>

    <div class="about-version muted small">${escapeHtml(APP_NAME)} ${escapeHtml(APP_VERSION)} · Build ${escapeHtml(BUILD_DATE)}</div>
    <div class="about-version muted small">${state.logs.length} logs · ${state.accounts.length} accounts · ${storedKb} KB stored on this device</div>
  </div>`,
    () => {
      $('aboutBack').onclick = openMenuSheet;
    },
    { resetScroll: true }
  );
}
