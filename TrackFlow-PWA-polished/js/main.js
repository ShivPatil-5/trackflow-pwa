/* Application startup. Loaded last: every other file only defines things, this one starts the app. */

/** Offline support. The worker is network-first, so new deploys are used as soon as the device is online. */
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const wasControlled = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!wasControlled || reloaded) return; // first install: nothing to refresh
    if (closeTopLayerIsBusy()) {
      showToast('Update installed. It will apply next time you open TrackFlow.');
      return;
    }
    reloaded = true;
    location.reload();
  });
  // The version in the URL makes the browser treat every release as a new worker, which also renames the cache.
  navigator.serviceWorker
    .register(`./sw.js?v=${encodeURIComponent(APP_VERSION)}`, { updateViaCache: 'none' })
    .then((registration) => {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update();
      });
    })
    .catch((error) => console.warn('Offline support is unavailable:', error));
}

/** True while the user is in the middle of something (a sheet, the composer, ...), so a page reload would lose their input. */
function closeTopLayerIsBusy() {
  return !!(
    activeDialog ||
    activeDropdown ||
    $('overlay').classList.contains('open') ||
    $('composer').classList.contains('open') ||
    $('summary').classList.contains('open')
  );
}

/** Home-screen shortcut: ./?action=add opens the add-log screen straight away. */
function handleLaunchShortcut() {
  const params = new URLSearchParams(location.search);
  if (params.get('action') !== 'add') return;
  history.replaceState(history.state, '', location.pathname);
  openComposer();
}

function startApp() {
  localStorage.removeItem('trackflow_deployed_version'); // left behind by an earlier update mechanism
  save(); // writes the migrated data and refreshes the recovery copy
  installLiquidGlassFilter();
  initLayers();
  initScreens();
  initNavigation();
  initBackButton();

  renderAll();
  setActiveTab(0);
  handleLaunchShortcut();

  const stateBeforeLink = state;
  initializeLinkedBackup()
    .catch((error) => console.warn('Backup initialization skipped:', error))
    .finally(() => {
      if (state !== stateBeforeLink) renderAll();
    }); // only redraw if a linked file replaced the data
  registerServiceWorker();
}

startApp();
