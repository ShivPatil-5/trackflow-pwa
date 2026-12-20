/* =====================================================================
   TrackFlow – offline expense tracker (plain JavaScript, no frameworks)
   Sections: 1 Icons · 2 State · 3 Helpers · 4 Pages · 5 Sheets · 6 Startup
   ===================================================================== */

/* ---------- 0. LIQUID GLASS FILTER ----------
   Light bends where glass curves. This builds an SVG filter whose "displacement map" is neutral in the middle of an element and
   pushes pixels near its edges, so whatever is behind the floating bars is visibly refracted there (used via backdrop-filter in the CSS). */
function installLiquidGlassFilter() {
  const gradient = (id, x2, y2, channel) => `<linearGradient id='${id}' x1='0' y1='0' x2='${x2}' y2='${y2}'>` +
    [[0, 255], [.16, 128], [.84, 128], [1, 0]].map(([offset, v]) => `<stop offset='${offset}' stop-color='rgb(${channel === 'r' ? v + ',0,0' : '0,' + v + ',0'})'/>`).join('') + '</linearGradient>';
  const map = `<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100' preserveAspectRatio='none'><defs>${gradient('h', 1, 0, 'r')}${gradient('v', 0, 1, 'g')}</defs>` +
    `<rect width='100' height='100' fill='url(#h)'/><rect width='100' height='100' fill='url(#v)' style='mix-blend-mode:screen'/></svg>`;   // red = sideways push, green = up/down push
  // One displacement pass only: this filter re-runs whenever anything moves behind a floating bar, so it must stay cheap
  const holder = document.createElement('div');
  holder.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="liquidGlass" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">` +
    `<feImage href="data:image/svg+xml,${encodeURIComponent(map)}" preserveAspectRatio="none" result="edgeMap"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="edgeMap" scale="28" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
  document.body.appendChild(holder.firstChild);
}

/* ---------- 1. ICONS (24x24 stroke paths) ---------- */
const ICON_PATHS = {
  menu:'M4 7h16M4 12h16M4 17h10', info:'M12 11v5M12 7h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', arrowLeft:'M19 12H5M12 19l-7-7 7-7', github:'M9 19c-4 1-4-2-6-2m12 4v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 19 3.77 5.07 5.07 0 0 0 18.91 0S17.73-.35 15 1.48a13.38 13.38 0 0 0-7 0C5.27-.35 4.09 0 4.09 0A5.07 5.07 0 0 0 4 3.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 8 17.13V21', list:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  wallet:'M4 7h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 7l12-3v3M16 13h2', chart:'M5 20V10M12 20V4M19 20v-7',
  plus:'M12 5v14M5 12h14', download:'M12 3v12m0 0 5-5m-5 5-5-5M4 19h16', upload:'M12 21V9m0 0 5 5m-5-5-5 5M4 5h16', chevron:'M6 9l6 6 6-6', trend:'M3 17l6-6 4 4 8-9M15 6h6v6', edit:'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  coffee:'M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3', game:'M6 9h12a3 3 0 0 1 3 3v3a2 2 0 0 1-3.5 1.3L16 15H8l-1.5 1.3A2 2 0 0 1 3 15v-3a3 3 0 0 1 3-3zM8 11v2M7 12h2M16 11.5h.01M18 12.5h.01',
  music:'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z', shirt:'M8 4l-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z',
  wifi:'M3 9a14 14 0 0 1 18 0M6 12.5a9 9 0 0 1 12 0M9 16a4.5 4.5 0 0 1 6 0M12 19.5h.01', fuel:'M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M3 20h13M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3M7 8h5',
  pill:'M10.5 20.5l-7-7a4.9 4.9 0 0 1 7-7l7 7a4.9 4.9 0 0 1-7 7zM8.5 8.5l7 7', dumbbell:'M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12',
  cap:'M2 9l10-5 10 5-10 5zM6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5', wrench:'M15 6a4 4 0 0 0-5 5L3 18l3 3 7-7a4 4 0 0 0 5-5l-3 3-2-2z',
  film:'M4 5h16v14H4zM4 9h16M4 15h16M8 5v14M16 5v14', cart:'M3 4h3l2 11h10l2-8H7M10 20h.01M17 20h.01', laptop:'M5 6h14v9H5zM2 19h20',
  star:'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', camera:'M4 8h3l2-3h6l2 3h3v11H4zM12 11a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  bike:'M6 18a3 3 0 1 0 0-.01M18 18a3 3 0 1 0 0-.01M6 18l4-8h6l2 8M10 10l-1.5-3H6', plant:'M12 21v-9M12 12c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2.5-5-6-5 0 3 2.5 5 6 5z',
  drink:'M4 5h16l-8 9zM12 14v6M8 20h8', receipt:'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', tv:'M4 7h16v11H4zM9 3l3 4 3-4',
  bus:'M5 5h14v12H5zM5 11h14M8 20v-3M16 20v-3M8 14h.01M16 14h.01', calendar:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', clock:'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2', check:'M5 12l5 5 9-10', swap:'M7 7h13M16 3l4 4-4 4M17 17H4M8 13l-4 4 4 4', tag:'M3 12V4h8l10 10-8 8z', backspace:'M9 5h11v14H9L3 12zM12 9l6 6M18 9l-6 6', close:'M6 6l12 12M18 6L6 18',
  food:'M6 3v8a3 3 0 0 0 3 3v7M9 3v6M12 3v8M17 3c-2 2-2 7 0 9v9', car:'M5 16h14M6 16l1.5-5h9L18 16M7 19v-3M17 19v-3',
  home:'M4 11l8-7 8 7v9H4zM10 20v-6h4v6', bag:'M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0', bolt:'M13 3L5 14h6l-1 7 8-11h-6z',
  job:'M4 8h16v11H4zM9 8V6h6v2M4 13h16', gift:'M4 11h16v9H4zM3 8h18v3H3zM12 8v12', phone:'M8 3h8v18H8zM11 18h2',
  bank:'M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18', cash:'M3 7h18v10H3zM12 10v4',
  pig:'M5 12a7 7 0 0 1 12-4h3v4l-2 2v3h-3v-2H9v2H6v-3a6 6 0 0 1-1-2z', health:'M12 21s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z',
  fun:'M5 12a7 7 0 1 0 14 0 7 7 0 0 0-14 0zM9 10h.01M15 10h.01M9 15c2 2 4 2 6 0', book:'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12',
  plane:'M3 13l18-8-6 16-3-7z', paw:'M8 9a1.5 1.5 0 1 0 0-.01M16 9a1.5 1.5 0 1 0 0-.01M12 14c-3 0-5 3-3 5 1.5 1 4.5 1 6 0 2-2 0-5-3-5z'
};
const icon = (name, size = 22) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON_PATHS[name] || ICON_PATHS.bag}"/></svg>`;
const PICKABLE_ICONS = ['food','coffee','drink','cart','bag','shirt','home','bolt','wifi','receipt','car','bus','bike','fuel','plane','health','pill','dumbbell',
  'fun','game','music','film','tv','camera','book','cap','laptop','wrench','plant','paw','gift','star','job','pig'];

/* ---------- 2. STATE (persistent local storage + safe migrations) ---------- */
// IMPORTANT: Keep STORAGE_KEY stable across releases. Changing it makes existing
// installations appear empty even though their previous data is still on-device.
const STORAGE_KEY = 'trackflow.v1';
const STORAGE_BACKUP_KEY = 'trackflow.backup.v1';
const STORAGE_CORRUPT_KEY = 'trackflow.corrupt.v1';
const STORAGE_SCHEMA_VERSION = 3;
const CURRENCIES = ['INR','USD','EUR','GBP','JPY','AED'];
const defaultState = () => ({
  settings: { currency: 'INR', theme: 'dark', decimals: 2, glass: 'light' },
  categories: [
    { id:'food', name:'Food', icon:'food', type:'expense' }, { id:'transport', name:'Transport', icon:'car', type:'expense' },
    { id:'rent', name:'Rent', icon:'home', type:'expense' }, { id:'shopping', name:'Shopping', icon:'bag', type:'expense' },
    { id:'bills', name:'Bills', icon:'bolt', type:'expense' }, { id:'health', name:'Health', icon:'health', type:'expense' },
    { id:'fun', name:'Fun', icon:'fun', type:'expense' },
    { id:'salary', name:'Salary', icon:'job', type:'income' }, { id:'gift', name:'Gift', icon:'gift', type:'income' }
  ],
  accounts: [
    { id:'gpay', name:'GPay', icon:'phone', balance:0 }, { id:'phonepe', name:'PhonePe', icon:'phone', balance:0 },
    { id:'bank', name:'Bank account', icon:'bank', balance:0 }, { id:'cash', name:'Cash', icon:'cash', balance:0 },
    { id:'savings', name:'Savings', icon:'pig', balance:0 }
  ],
  logs: []   // { id, type:'income'|'expense', amount, categoryId, note, date:'YYYY-MM-DD' }
});

// Add new schema migrations here as features evolve. Migrations must preserve
// unknown fields and existing records; never replace a user's arrays with blanks.
function migrateStoredState(raw) {
  const defaults = defaultState();
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const migrated = { ...defaults, ...source };
  const savedSettings = source.settings && typeof source.settings === 'object' ? source.settings : {};
  migrated.settings = { ...defaults.settings, ...savedSettings };
  if (!CURRENCIES.includes(migrated.settings.currency)) migrated.settings.currency = 'INR';
  if (!['light','dark'].includes(migrated.settings.theme)) migrated.settings.theme = 'dark';
  if (!['light','liquid'].includes(migrated.settings.glass)) migrated.settings.glass = 'light';
  if (!Number.isFinite(Number(migrated.settings.decimals))) migrated.settings.decimals = 2;
  migrated.settings.decimals = Math.min(3, Math.max(0, Number(migrated.settings.decimals)));
  migrated.categories = Array.isArray(source.categories) ? source.categories : defaults.categories;
  migrated.accounts = Array.isArray(source.accounts) ? source.accounts : defaults.accounts;
  migrated.logs = Array.isArray(source.logs) ? source.logs : defaults.logs;
  migrated._schemaVersion = STORAGE_SCHEMA_VERSION;
  if (typeof migrated._lastModifiedAt !== 'string') migrated._lastModifiedAt = new Date().toISOString();
  return migrated;
}

let lastGoodSerializedState = null;
let localStateWasFound = false;
function loadStoredState() {
  let primaryRaw = null, backupRaw = null;
  try { primaryRaw = localStorage.getItem(STORAGE_KEY); } catch (error) { console.error('TrackFlow storage read failed:', error); }
  try { backupRaw = localStorage.getItem(STORAGE_BACKUP_KEY); } catch (error) { console.error('TrackFlow backup read failed:', error); }

  for (const [raw, source] of [[primaryRaw, 'primary'], [backupRaw, 'backup']]) {
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;
      lastGoodSerializedState = raw;
      localStateWasFound = true;
      if (source === 'backup' && primaryRaw) {
        try { localStorage.setItem(STORAGE_CORRUPT_KEY, primaryRaw); } catch (_) {}
      }
      return migrateStoredState(parsed);
    } catch (error) {
      if (source === 'primary') console.warn('TrackFlow primary data could not be parsed; trying its backup.', error);
    }
  }
  return defaultState();
}

let state = loadStoredState();
const hadLocalDataAtStartup = localStateWasFound;

/* ---------- LINKED LOCAL BACKUP FILE ----------
   A user-selected JSON file lives outside browser storage. In supported browsers,
   TrackFlow remembers its file handle in IndexedDB and rewrites it after each save.
   Browser permissions are always checked before reading/writing; no silent access
   or permission prompts are attempted in the background. */
const LINKED_BACKUP_DB = 'trackflow-linked-backup';
const LINKED_BACKUP_STORE = 'handles';
const LINKED_BACKUP_HANDLE_KEY = 'primary';
let linkedBackupHandle = null;
let linkedBackupStatus = 'not-connected';
let linkedBackupWriteQueue = Promise.resolve();
let backupDbPromise = null;

function openLinkedBackupDb() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB is unavailable.'));
  if (backupDbPromise) return backupDbPromise;
  backupDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(LINKED_BACKUP_DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(LINKED_BACKUP_STORE)) db.createObjectStore(LINKED_BACKUP_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open backup settings.'));
  });
  return backupDbPromise;
}

async function storeLinkedBackupHandle(handle) {
  const db = await openLinkedBackupDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LINKED_BACKUP_STORE, 'readwrite');
    tx.objectStore(LINKED_BACKUP_STORE).put(handle, LINKED_BACKUP_HANDLE_KEY);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('Could not remember the backup file.'));
  });
}

async function getLinkedBackupHandle() {
  const db = await openLinkedBackupDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LINKED_BACKUP_STORE, 'readonly');
    const request = tx.objectStore(LINKED_BACKUP_STORE).get(LINKED_BACKUP_HANDLE_KEY);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error('Could not read the saved backup link.'));
  });
}

function setLinkedBackupStatus(status, message) {
  linkedBackupStatus = status;
  const element = document.getElementById('linkedBackupStatus');
  if (element) element.textContent = message || ({
    connected: 'Automatic backup connected. TrackFlow updates this file whenever you save a change.',
    'permission-needed': 'Backup file remembered. Tap Reconnect to allow access again.',
    'not-connected': 'No automatic backup file connected yet.',
    unsupported: 'Automatic file linking is not supported here. Use Download data instead.',
    error: 'Automatic backup could not be updated. Reconnect the file or export a backup.'
  }[status] || 'Backup status unavailable.');
}

function makeBackupPayload(data = state) {
  const timestamp = data && data._lastModifiedAt ? data._lastModifiedAt : new Date().toISOString();
  return {
    app: 'TrackFlow',
    schemaVersion: STORAGE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    updatedAt: timestamp,
    data
  };
}

function parseTrackFlowBackup(text) {
  const parsed = JSON.parse(text);
  const imported = parsed && parsed.app === 'TrackFlow' && parsed.data ? parsed.data : parsed;
  if (!imported || typeof imported !== 'object' || Array.isArray(imported) ||
      !Array.isArray(imported.logs) || !Array.isArray(imported.accounts) || !Array.isArray(imported.categories)) {
    throw new Error('This file is not a valid TrackFlow backup.');
  }
  if (parsed && parsed.app === 'TrackFlow' && parsed.updatedAt && !imported._lastModifiedAt) {
    imported._lastModifiedAt = parsed.updatedAt;
  } else if (parsed && parsed.exportedAt && !imported._lastModifiedAt) {
    imported._lastModifiedAt = parsed.exportedAt;
  }
  return { payload: parsed && parsed.app === 'TrackFlow' ? parsed : makeBackupPayload(imported), data: migrateStoredState(imported) };
}

async function writeLinkedBackupSnapshot(serializedState) {
  if (!linkedBackupHandle) return false;
  const handle = linkedBackupHandle;
  try {
    if (typeof handle.queryPermission !== 'function' || typeof handle.createWritable !== 'function') {
      setLinkedBackupStatus('unsupported');
      return false;
    }
    const permission = await handle.queryPermission({ mode: 'readwrite' });
    if (permission !== 'granted') {
      setLinkedBackupStatus('permission-needed');
      return false;
    }
    const data = serializedState ? JSON.parse(serializedState) : state;
    const writable = await handle.createWritable();
    await writable.write(JSON.stringify(makeBackupPayload(data), null, 2));
    await writable.close();
    setLinkedBackupStatus('connected');
    return true;
  } catch (error) {
    console.warn('TrackFlow linked backup write failed:', error);
    setLinkedBackupStatus('error');
    return false;
  }
}

function queueLinkedBackupWrite(serializedState) {
  if (!linkedBackupHandle) return;
  linkedBackupWriteQueue = linkedBackupWriteQueue
    .catch(() => {})
    .then(() => writeLinkedBackupSnapshot(serializedState));
}

async function createLinkedBackupFile() {
  if (typeof window.showSaveFilePicker !== 'function') {
    setLinkedBackupStatus('unsupported');
    alert('Your browser does not support linking a backup file. Use Download data to save a JSON copy.');
    return;
  }
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: 'TrackFlow-backup.json',
      types: [{ description: 'TrackFlow backup', accept: { 'application/json': ['.json'] } }]
    });
    let permission = await handle.queryPermission({ mode: 'readwrite' });
    if (permission !== 'granted') permission = await handle.requestPermission({ mode: 'readwrite' });
    if (permission !== 'granted') throw new Error('File access was not granted.');
    linkedBackupHandle = handle;
    await storeLinkedBackupHandle(handle);
    const saved = await writeLinkedBackupSnapshot();
    if (!saved) throw new Error('TrackFlow could not write to the selected file.');
    alert('Automatic backup is connected. TrackFlow will update this JSON file after saved changes. Keep the file and do not rename or move it without reconnecting it.');
  } catch (error) {
    if (error && error.name === 'AbortError') return;
    console.error('TrackFlow could not create linked backup:', error);
    alert(error.message || 'Could not connect the backup file.');
  }
}

async function activateLinkedBackupHandle(handle) {
  const file = await handle.getFile();
  const parsed = parseTrackFlowBackup(await file.text());
  const remoteTime = Date.parse(parsed.data._lastModifiedAt || parsed.payload.updatedAt || parsed.payload.exportedAt || 0) || 0;
  const localTime = Date.parse(state._lastModifiedAt || 0) || 0;
  let restoreRemote = !hadLocalDataAtStartup && !(state.logs && state.logs.length);
  if (!restoreRemote && remoteTime > localTime) {
    restoreRemote = confirm('The selected backup file is newer than the data currently on this device. Restore the newer backup?');
  }
  linkedBackupHandle = handle;
  await storeLinkedBackupHandle(handle);
  if (restoreRemote) state = parsed.data;
  save();
  ensureCategoryColors();
  if (typeof renderAll === 'function') renderAll();
  setLinkedBackupStatus('connected');
  alert(restoreRemote ? 'Backup reconnected and data restored.' : 'Backup file reconnected. Your current data was kept and the file will now be updated.');
}

async function reconnectLinkedBackupFile() {
  try {
    // Prefer the previously linked handle. This usually only needs a fresh
    // permission approval after a browser restart, without choosing the file again.
    let handle = linkedBackupHandle || await getLinkedBackupHandle();
    if (handle && typeof handle.requestPermission === 'function') {
      let permission = await handle.queryPermission({ mode: 'readwrite' });
      if (permission !== 'granted') permission = await handle.requestPermission({ mode: 'readwrite' });
      if (permission === 'granted') {
        await activateLinkedBackupHandle(handle);
        return;
      }
    }

    // If reinstall/browser cleanup removed the saved handle, the user must pick
    // their backup file again. The browser intentionally requires this gesture.
    if (typeof window.showOpenFilePicker !== 'function') {
      setLinkedBackupStatus('unsupported');
      alert('Your browser does not support linking a backup file. Use Import data to select a JSON copy.');
      return;
    }
    const [pickedHandle] = await window.showOpenFilePicker({
      multiple: false,
      types: [{ description: 'TrackFlow backup', accept: { 'application/json': ['.json'] } }]
    });
    let permission = await pickedHandle.queryPermission({ mode: 'readwrite' });
    if (permission !== 'granted') permission = await pickedHandle.requestPermission({ mode: 'readwrite' });
    if (permission !== 'granted') throw new Error('File access was not granted.');
    await activateLinkedBackupHandle(pickedHandle);
  } catch (error) {
    if (error && error.name === 'AbortError') return;
    console.error('TrackFlow backup reconnect failed:', error);
    alert(error.message || 'Could not reconnect this backup file.');
  }
}
async function initializeLinkedBackup() {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      navigator.storage.persist().catch(() => {});
    }
    linkedBackupHandle = await getLinkedBackupHandle();
    if (!linkedBackupHandle) {
      setLinkedBackupStatus('not-connected');
      return;
    }
    if (typeof linkedBackupHandle.queryPermission !== 'function') {
      setLinkedBackupStatus('unsupported');
      return;
    }
    const permission = await linkedBackupHandle.queryPermission({ mode: 'readwrite' });
    if (permission !== 'granted') {
      setLinkedBackupStatus('permission-needed');
      return;
    }
    const file = await linkedBackupHandle.getFile();
    const parsed = parseTrackFlowBackup(await file.text());
    const remoteTime = Date.parse(parsed.data._lastModifiedAt || parsed.payload.updatedAt || parsed.payload.exportedAt || 0) || 0;
    const localTime = Date.parse(state._lastModifiedAt || 0) || 0;
    if (!hadLocalDataAtStartup || remoteTime > localTime) {
      state = parsed.data;
      save();
    } else {
      await writeLinkedBackupSnapshot();
    }
    setLinkedBackupStatus('connected');
  } catch (error) {
    console.warn('TrackFlow could not initialize linked backup:', error);
    setLinkedBackupStatus('permission-needed');
  }
}

const save = () => {
  try {
    state._lastModifiedAt = new Date().toISOString();
    const serialized = JSON.stringify({ ...state, _schemaVersion: STORAGE_SCHEMA_VERSION });
    // Keep the last known-good state as a recovery point before replacing it.
    if (lastGoodSerializedState && lastGoodSerializedState !== serialized) {
      try { localStorage.setItem(STORAGE_BACKUP_KEY, lastGoodSerializedState); } catch (backupError) {
        console.warn('TrackFlow could not refresh its recovery copy:', backupError);
      }
    }
    localStorage.setItem(STORAGE_KEY, serialized);
    lastGoodSerializedState = serialized;
    queueLinkedBackupWrite(serialized);
    return true;
  } catch (error) {
    console.error('TrackFlow could not save local data:', error);
    alert('TrackFlow could not save your latest changes on this device. Please export a backup when storage is available.');
    return false;
  }
};
// Persist the normalized shape once, while retaining the previous valid state above.
save();

let viewedMonth = (d => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 7))(new Date());   // 'YYYY-MM' currently shown by the month toggle
let activeTab = 0;

/* ---------- 3. HELPERS ---------- */
const $ = id => document.getElementById(id);
/** Gives every category a circle colour (defaults fixed, custom ones cycle through a palette). */
const CATEGORY_COLORS = { food:'#C62828', transport:'#283593', rent:'#6A1B9A', shopping:'#EF6C00', bills:'#455A64', health:'#D84315', fun:'#4527A0', salary:'#2E7D32', gift:'#00695C' };
const EXTRA_COLORS = ['#AD1457','#00695C','#EF6C00','#4527A0','#2E7D32','#283593'];
const ensureCategoryColors = () => state.categories.forEach((c, i) => { c.color = c.color || CATEGORY_COLORS[c.id] || EXTRA_COLORS[i % 6]; });
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Format a number as money using the chosen currency and decimal places (the formatter is cached; building one per frame was slow). */
let moneyFormatter = null, moneyFormatterKey = '';
function formatMoney(value) {
  const { currency, decimals } = state.settings, key = currency + decimals;
  if (key !== moneyFormatterKey) {
    moneyFormatter = new Intl.NumberFormat(undefined, { style:'currency', currency, minimumFractionDigits:decimals, maximumFractionDigits:decimals });
    moneyFormatterKey = key;
  }
  return moneyFormatter.format(value);
}
/** Count numbers up from 0 to their target (ease-out, ~0.9s). Elements opt in with data-count="123.4". Starting a new count cancels the old one. */
function animateCounters(root) {
  root.querySelectorAll('[data-count]').forEach(el => {
    const target = parseFloat(el.dataset.count), prefix = el.dataset.prefix || '', start = performance.now(), duration = 900, token = el._countToken = (el._countToken || 0) + 1;
    const tick = now => {
      if (el._countToken !== token) return;                      // a newer animation took over
      const t = Math.min((now - start) / duration, 1), eased = 1 - Math.pow(1 - t, 3);
      el.textContent = prefix + formatMoney(target * eased);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
/** Shows numbers at zero (used for pages that are off-screen, so they count up when you arrive). */
function zeroCounters(root) {
  root.querySelectorAll('[data-count]').forEach(el => { el._countToken = (el._countToken || 0) + 1; el.textContent = (el.dataset.prefix || '') + formatMoney(0); });
}
const showCounters = (page, tabIndex) => activeTab === tabIndex ? animateCounters(page) : zeroCounters(page);
/** Web Animations helper: resolves when done (or at once on engines without support). */
const playAnimation = (el, frames, options) => el.animate ? el.animate(frames, options).finished.catch(() => {}) : Promise.resolve();
/** Logs of the viewed month: newest day first, and inside a day the most recently added log on top. */
const logsInViewedMonth = () => {
  const creationOrder = new Map(state.logs.map((l, i) => [l.id, i]));
  return state.logs.filter(l => l.date.startsWith(viewedMonth)).sort((a, b) => b.date.localeCompare(a.date) || creationOrder.get(b.id) - creationOrder.get(a.id));
};
/** Font size for a big balance: long amounts shrink a little so they never overflow the card. */
const bigNumberSize = text => text.length <= 10 ? 46 : text.length <= 12 ? 40 : 34;
/** The labelled line that starts each day's group of logs, e.g. "Today · Sun, 13 Dec". */
function dateMarkHtml(date) {
  const today = toLocalIso(new Date()).slice(0, 10), yesterday = toLocalIso(new Date(Date.now() - 864e5)).slice(0, 10);
  const text = new Date(date + 'T00:00').toLocaleDateString(undefined, { weekday:'short', day:'numeric', month:'short' });
  return `<div class="dateMark"><span>${date === today ? 'Today · ' : date === yesterday ? 'Yesterday · ' : ''}${text}</span></div>`;
}
const escapeHtml = text => String(text || '').replace(/[&<>"]/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[ch]));
const formatTime = time => new Date('2000-01-01T' + time).toLocaleTimeString(undefined, { hour:'numeric', minute:'2-digit' });
const sumLogs = (logs, type) => logs.filter(l => l.type === type).reduce((s, l) => s + l.amount, 0);
const findCategory = id => state.categories.find(c => c.id === id) || { name:'Other', icon:'bag' };
const monthTitle = () => new Date(viewedMonth + '-01T00:00').toLocaleDateString(undefined, { month:'long', year:'numeric' });

/* ---------- 4. PAGES ---------- */
function renderRecords() {
  const logs = logsInViewedMonth(), income = sumLogs(logs, 'income'), expense = sumLogs(logs, 'expense');
  $('pageRecords').innerHTML = `
    <div class="glass hero">
      <div class="muted">Remaining this month</div>
      <div class="bigNumber" style="font-size:${bigNumberSize(formatMoney(income - expense))}px" data-count="${income - expense}"></div>
      <div class="muted flowRow"><span>Income</span><b class="num income" data-count="${income}"></b></div>
      <div class="muted flowRow"><span>Expense</span><b class="num expense" data-count="${expense}"></b></div>
    </div>
    ${logs.length ? logs.map((l, i) => { const mark = i === 0 || logs[i - 1].date !== l.date ? dateMarkHtml(l.date) : ''; const c = l.type === 'transfer' ? { name:'Transfer', icon:'swap' } : findCategory(l.categoryId); return mark + `
      <div class="glass row tappable" data-log="${l.id}"><div class="icon">${icon(c.icon)}</div>
        <div class="grow"><div>${escapeHtml(l.note) || c.name}</div><div class="muted small">${c.name}${l.time ? ' · ' + formatTime(l.time) : ''}</div></div>
        <div class="num ${l.type}">${l.type === 'income' ? '+' : l.type === 'expense' ? '−' : ''}${formatMoney(l.amount)}</div>
        <button data-delete-log="${l.id}" class="muted" aria-label="Delete log">${icon('close', 18)}</button></div>`; }).join('')
      : '<div class="empty muted">No logs for this month yet.<br>Tap “Add log” to start.</div>'}`;
  $('pageRecords').querySelectorAll('[data-delete-log]').forEach(b => b.onclick = () => {
    const log = state.logs.find(l => l.id === b.dataset.deleteLog); if (log) applyLogToAccounts(log, -1);   // undo its effect on balances
    state.logs = state.logs.filter(l => l !== log); save();
    playAnimation(b.closest('.row'), [{ opacity:1, transform:'none' }, { opacity:0, transform:'translateX(48px)' }], { duration:220, easing:'ease-in', fill:'forwards' }).then(renderAll); });
  // Tapping a log asks whether to edit it (the delete × keeps its own action)
  $('pageRecords').querySelectorAll('[data-log]').forEach(row => row.onclick = e => { if (!e.target.closest('[data-delete-log]')) openEditPrompt(row.dataset.log); });
  showCounters($('pageRecords'), 0);
}

function renderWallets() {
  const total = state.accounts.reduce((s, a) => s + a.balance, 0);
  $('pageWallets').innerHTML = `
    <div class="glass hero"><div class="muted">Total across accounts</div><div class="bigNumber" style="font-size:${bigNumberSize(formatMoney(total))}px" data-count="${total}"></div></div>
    ${state.accounts.map(a => `
      <button class="glass row" data-account="${a.id}"><div class="icon">${icon(a.icon)}</div>
        <div class="grow">${a.name}<div class="num" style="font-size:19px;margin-top:2px" data-count="${a.balance}"></div></div>${icon('plus', 18)}</button>`).join('')}`;
  $('pageWallets').querySelectorAll('[data-account]').forEach(b => b.onclick = () => openAdjustSheet(b.dataset.account));
  showCounters($('pageWallets'), 1);
}

function renderAnalytics() {
  const expenses = logsInViewedMonth().filter(l => l.type === 'expense'), total = sumLogs(expenses, 'expense');
  // Group spending by category, biggest first
  const totals = {};
  expenses.forEach(l => totals[l.categoryId] = (totals[l.categoryId] || 0) + l.amount);
  const rows = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const palette = ['#C4B5FD','#FCD34D','#7DD3FC','#FF9A8B','#94A3B8','#86EFAC','#F9A8D4'], circumference = 2 * Math.PI * 60;
  let offset = 0;
  const arcs = rows.map(([id, amount], i) => {
    const length = circumference * amount / total, arc = `<circle cx="80" cy="80" r="60" fill="none" stroke="${palette[i % 7]}" stroke-width="16" stroke-dasharray="0 ${circumference}" data-length="${Math.max(length - 4, 0)}" data-circ="${circumference}" stroke-dashoffset="${-offset}" transform="rotate(-90 80 80)"/>`;
    offset += length; return arc; }).join('');
  $('pageAnalytics').innerHTML = total ? `
    <div class="glass donut"><div style="position:relative;width:160px;height:160px"><svg width="160" height="160" viewBox="0 0 160 160">${arcs}</svg>
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center"><span class="muted small">Spent</span><b class="num expense" data-count="${total}"></b></div></div></div>
    ${rows.map(([id, amount], i) => { const c = findCategory(id); return `
      <div class="row" style="padding:8px 4px"><div class="icon" style="width:36px;height:36px;color:${palette[i % 7]}">${icon(c.icon, 18)}</div>
        <div class="grow">${c.name}<div class="bar"><i style="background:${palette[i % 7]}" data-width="${amount / total * 100}"></i></div></div><span class="num expense" data-count="${amount}"></span></div>`; }).join('')}`
    : '<div class="empty muted">No expenses this month to analyse.</div>';
  zeroCounters($('pageAnalytics'));
}
/** Plays the chart drawing + counting animation (called whenever the Analytics tab is shown). */
function playAnalyticsAnimation() {
  const page = $('pageAnalytics'); animateCounters(page);
  page.querySelectorAll('circle').forEach(c => c.setAttribute('stroke-dasharray', '0 ' + c.dataset.circ));
  page.querySelectorAll('.bar i').forEach(b => b.style.width = '0');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    page.querySelectorAll('circle').forEach(c => c.setAttribute('stroke-dasharray', `${c.dataset.length} ${c.dataset.circ}`));
    page.querySelectorAll('.bar i').forEach(b => b.style.width = b.dataset.width + '%');
  }));
}

function renderAll() {
  ensureCategoryColors();
  $('monthLabel').textContent = monthTitle();
  document.documentElement.dataset.theme = state.settings.theme; document.documentElement.classList.toggle('glass-light', state.settings.glass === 'light');
  renderRecords(); renderWallets(); renderAnalytics();
  if (activeTab === 2) playAnalyticsAnimation();
}

/* ---------- 5. BOTTOM SHEETS (add log, adjust account, menu) ---------- */
function openSheet(html, onMount, options = {}) {
  const overlay = $('overlay'), previous = overlay.firstChild, isSwap = overlay.classList.contains('open') && previous;   // swap = replace a sheet that is already showing
  const title = (html.match(/<h3[^>]*>(.*?)<\/h3>/) || [])[1] || '';
  const silent = isSwap && previous.dataset.title === title;          // same sheet redrawn (e.g. after removing a category): no animation at all
  // Normal sheet swaps preserve their scroll position. Screens such as About can explicitly request a fresh top position.
  const keepScroll = isSwap && !options.resetScroll ? previous.querySelector('.sheetBody').scrollTop : 0;
  // The sheet itself never scrolls (so it slides as one light layer); only .sheetBody scrolls inside it
  overlay.innerHTML = `<div class="glass sheet ${isSwap ? 'swap' : ''} ${silent ? 'silent' : ''}" data-title="${title}"><div class="grabber"></div><div class="sheetBody">${html}</div></div>`;
  const sheet = overlay.firstChild;
  sheet.querySelector('.sheetBody').scrollTop = keepScroll; enableSwipeToClose(sheet);
  onMount && onMount(sheet);
  requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add('open')));   // let the content paint off-screen, then slide in
}
/** Drag a sheet down (from its handle, or when its content is at the top) to dismiss it. It follows the finger, fades the scrim, and closes on distance or a quick flick. */
function enableSwipeToClose(sheet) {
  const overlay = $('overlay'), body = sheet.querySelector('.sheetBody'); let startY = null, lastY = 0, lastTime = 0, velocity = 0, offset = 0;
  sheet.addEventListener('touchstart', e => {
    startY = (body.scrollTop <= 0 || e.target.closest('.grabber')) ? e.touches[0].clientY : null; offset = 0; velocity = 0; lastY = e.touches[0].clientY; lastTime = e.timeStamp; }, { passive:true });
  sheet.addEventListener('touchmove', e => {
    if (startY === null) return;
    const y = e.touches[0].clientY; offset = Math.max(0, y - startY); velocity = (y - lastY) / Math.max(1, e.timeStamp - lastTime); lastY = y; lastTime = e.timeStamp;
    if (offset > 0) { overlay.classList.add('dragging'); sheet.style.transition = 'none'; sheet.style.transform = `translate3d(0,${offset}px,0)`; overlay.style.setProperty('--dim', Math.max(0, 1 - offset / 500)); }
  }, { passive:true });
  sheet.addEventListener('touchend', () => {
    if (startY === null) return; startY = null;
    overlay.classList.remove('dragging'); sheet.style.transition = ''; sheet.style.transform = ''; overlay.style.removeProperty('--dim');   // hand control back to CSS so release animates smoothly
    if (offset > 120 || velocity > 0.6) closeSheet();
  });
}
const closeSheet = () => { closeDropdown(); $('overlay').classList.remove('open'); };
$('overlay').addEventListener('click', e => { if (e.target === $('overlay')) closeSheet(); });
/** Marks one button of a group as selected and returns its value. */
function bindChoice(root, selector, onPick) {
  root.querySelectorAll(selector).forEach(btn => btn.onclick = () => {
    root.querySelectorAll(selector).forEach(b => b.classList.remove('on')); btn.classList.add('on'); onPick(btn.dataset.value); });
}

/* ----- Add-log composer: full screen, calculator-style amount entry ----- */
const KEYPAD = ['+','7','8','9','−','4','5','6','×','1','2','3','÷','0','.','='];   // operators sit in the left column
const OPERATORS = '+−×÷';

/** Evaluates an expression like "120+45×2". Returns NaN while it is incomplete or invalid. */
function evaluateExpression(expression) {
  const js = expression.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  if (!/^[0-9+\-*/.]+$/.test(js)) return NaN;               // whitelist: digits and operators only
  try { const result = Function('"use strict";return (' + js + ')')(); return isFinite(result) ? result : NaN; } catch (e) { return NaN; }
}
/** Applies (sign = 1) or undoes (sign = -1) a log's effect on the account balances. */
function applyLogToAccounts(log, sign) {
  const from = state.accounts.find(a => a.id === log.accountId), to = state.accounts.find(a => a.id === log.toAccountId);
  if (log.type === 'income' && from) from.balance += sign * log.amount;
  if (log.type === 'expense' && from) from.balance -= sign * log.amount;
  if (log.type === 'transfer') { if (from) from.balance -= sign * log.amount; if (to) to.balance += sign * log.amount; }
}

function openComposer(existingLog) {   // pass a log to edit it; leave empty to add a new one
  const now = new Date(), localIso = new Date(now - now.getTimezoneOffset() * 60000).toISOString();
  const draft = {                                            // everything the user is typing, before Save
    type:'expense', accountId:(state.accounts[0] || {}).id, toAccountId:(state.accounts[1] || {}).id, categoryId:null, expression:'',
    date: localIso.slice(0, 10).startsWith(viewedMonth) ? localIso.slice(0, 10) : viewedMonth + '-01', time: localIso.slice(11, 16)
  };
  if (existingLog) {                                         // editing: start from the saved values
    Object.assign(draft, { type:existingLog.type, accountId:existingLog.accountId, toAccountId:existingLog.toAccountId || draft.toAccountId, categoryId:existingLog.categoryId,
      expression:String(existingLog.amount), date:existingLog.date, time:existingLog.time || draft.time });
    draft.renderedLength = draft.expression.length;           // show the amount at once instead of rolling it in
  }
  const composer = $('composer'), accountName = id => (state.accounts.find(a => a.id === id) || { name:'Account' }).name;
  composer.innerHTML = `
    <div class="composerTop"><button id="cancelLog" class="muted">${icon('close', 20)}Cancel</button><span class="composerTitle muted">${existingLog ? 'Edit log' : ''}</span><button id="saveLog">${icon('check', 20)}Save</button></div>
    <div class="seg tabs" id="typeSeg"><i class="segPill"></i><button data-value="income">Income</button><button data-value="expense">Expense</button><button data-value="transfer">Transfer</button></div>
    <div class="pickRow"><div><div class="muted small" id="leftLabel"></div><button id="leftPick" class="glass pick"></button></div>
      <div><div class="muted small" id="rightLabel"></div><button id="rightPick" class="glass pick"></button></div></div>
    <textarea id="noteInput" class="glass notes" placeholder="Add notes"></textarea>
    <div class="glass display"><span id="expressionText"></span><button id="backspace" aria-label="Backspace">${icon('backspace', 26)}</button></div>
    <div class="keypad">${KEYPAD.map(k => `<button class="key ${OPERATORS.includes(k) || k === '=' ? 'op' : ''}" data-key="${k}">${k}</button>`).join('')}</div>
    <div class="dateRow"><button id="datePick" class="glass pick"></button><button id="timePick" class="glass pick"></button></div>`;

  /** Redraws the parts of the composer that depend on the draft. */
  const refresh = () => {
    const isTransfer = draft.type === 'transfer', category = state.categories.find(c => c.id === draft.categoryId);
    composer.querySelectorAll('#typeSeg button').forEach(b => b.classList.toggle('on', b.dataset.value === draft.type));
    composer.dataset.type = draft.type;                                       // lets the CSS colour the pill and amount (green income, red expense)
    $('typeSeg').style.setProperty('--idx', ['income', 'expense', 'transfer'].indexOf(draft.type));   // slides the highlight pill
    $('leftLabel').textContent = isTransfer ? 'From' : 'Account'; $('rightLabel').textContent = isTransfer ? 'To' : 'Category';
    $('leftPick').innerHTML = icon('wallet', 20) + accountName(draft.accountId);
    $('rightPick').innerHTML = isTransfer ? icon('wallet', 20) + accountName(draft.toAccountId)
      : category ? icon(category.icon, 20) + category.name : icon('tag', 20) + 'Category';
    // Each newly typed character rolls up into place; characters already shown stay still
    $('expressionText').innerHTML = [...(draft.expression || '0')].map((ch, i) => `<i class="${draft.expression && i >= (draft.renderedLength || 0) ? 'pop' : ''}">${ch}</i>`).join('');
    draft.renderedLength = draft.expression.length;
    $('datePick').innerHTML = icon('calendar', 20) + new Date(draft.date + 'T00:00').toLocaleDateString(undefined, { weekday:'short', day:'numeric', month:'short' });
    $('timePick').innerHTML = icon('clock', 20) + new Date('2000-01-01T' + draft.time).toLocaleTimeString(undefined, { hour:'numeric', minute:'2-digit' });
  };
  bindChoice($('typeSeg'), 'button', type => {
    draft.type = type; const c = state.categories.find(x => x.id === draft.categoryId); if (!c || c.type !== type) draft.categoryId = null; refresh(); });
  $('leftPick').onclick = () => pickAccount(id => { draft.accountId = id; refresh(); });
  $('rightPick').onclick = () => draft.type === 'transfer' ? pickAccount(id => { draft.toAccountId = id; refresh(); })
                                                           : pickCategory(draft.type, id => { draft.categoryId = id; refresh(); }, draft.categoryId);
  composer.querySelectorAll('[data-key]').forEach(btn => btn.onclick = () => {
    const key = btn.dataset.key;
    if (key === '=') { const result = evaluateExpression(draft.expression); if (!isNaN(result)) draft.expression = String(Math.round(result * 100) / 100); }
    else if (OPERATORS.includes(key)) {
      if (!draft.expression) return;
      if (OPERATORS.includes(draft.expression.slice(-1))) draft.expression = draft.expression.slice(0, -1);   // swap the previous operator
      draft.expression += key;
    } else draft.expression += key;
    refresh();
  });
  $('datePick').onclick = () => pickDate(draft.date, d => { draft.date = d; refresh(); });
  $('timePick').onclick = () => pickTime(draft.time, t => { draft.time = t; refresh(); });
  $('backspace').onclick = () => { draft.expression = draft.expression.slice(0, -1); refresh(); };
  $('cancelLog').onclick = () => composer.classList.remove('open');
  $('saveLog').onclick = () => {
    const amount = evaluateExpression(draft.expression), isTransfer = draft.type === 'transfer';
    if (!(amount > 0)) { $('expressionText').classList.add('error'); return setTimeout(() => $('expressionText').classList.remove('error'), 600); }
    if (isTransfer ? draft.accountId === draft.toAccountId : !draft.categoryId) return $('rightPick').click();   // ask for what is missing
    const log = { id:existingLog ? existingLog.id : newId(), type:draft.type, amount:Math.round(amount * 100) / 100, accountId:draft.accountId,
      toAccountId:isTransfer ? draft.toAccountId : null, categoryId:isTransfer ? null : draft.categoryId,
      note:$('noteInput').value.trim(), date:draft.date, time:draft.time };
    if (existingLog) { applyLogToAccounts(existingLog, -1); state.logs[state.logs.indexOf(existingLog)] = log; }   // undo the old effect, then replace in the same place
    else state.logs.push(log);
    applyLogToAccounts(log, 1); viewedMonth = log.date.slice(0, 7);
    save(); composer.classList.remove('open'); setTimeout(renderAll, 360);   // redraw after the screen has slid away, so the count-up is seen
  };
  if (existingLog) $('noteInput').value = existingLog.note || '';
  refresh(); [...composer.children].forEach((el, i) => el.style.setProperty('--i', Math.min(i, 10)));   // stagger the entrance
  requestAnimationFrame(() => requestAnimationFrame(() => composer.classList.add('open')));
}

/* ----- Custom date & time pickers (glass calendar + scroll wheels) ----- */
const toLocalIso = date => new Date(date - date.getTimezoneOffset() * 60000).toISOString();

/** Month calendar in a bottom sheet. Calls onPick('YYYY-MM-DD') and closes. */
function pickDate(currentDate, onPick) {
  let cursor = currentDate.slice(0, 7);                       // month being shown, 'YYYY-MM'
  const today = toLocalIso(new Date()).slice(0, 10), yesterday = toLocalIso(new Date(Date.now() - 864e5)).slice(0, 10);
  const draw = () => {
    const first = new Date(cursor + '-01T00:00'), blanks = first.getDay(), daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    $('calendarBox').innerHTML = `<div class="calHead"><button id="calPrev" aria-label="Previous month">‹</button><b>${first.toLocaleDateString(undefined, { month:'long', year:'numeric' })}</b><button id="calNext" aria-label="Next month">›</button></div>
      <div class="calGrid">${'SMTWTFS'.split('').map(d => `<span class="muted small">${d}</span>`).join('')}${'<span></span>'.repeat(blanks)}${
        Array.from({ length:daysInMonth }, (_, i) => { const iso = cursor + '-' + String(i + 1).padStart(2, '0');
          return `<button class="day ${iso === currentDate ? 'on' : ''}" data-date="${iso}">${i + 1}</button>`; }).join('')}</div>`;
    const shift = delta => { const d = new Date(cursor + '-01T00:00'); d.setMonth(d.getMonth() + delta); cursor = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); draw(); };
    $('calPrev').onclick = () => shift(-1); $('calNext').onclick = () => shift(1);
    $('calendarBox').querySelectorAll('[data-date]').forEach(b => b.onclick = () => { closeSheet(); onPick(b.dataset.date); });
  };
  openSheet(`<h3 style="text-align:center">Select a date</h3>
    <div class="chips" style="justify-content:center"><button class="chip big" data-date="${today}">Today</button><button class="chip big" data-date="${yesterday}">Yesterday</button></div><div id="calendarBox"></div>`, sheet => {
    draw(); sheet.querySelectorAll('.chips [data-date]').forEach(b => b.onclick = () => { closeSheet(); onPick(b.dataset.date); });
  });
}

/** Three snapping wheels (hour, minute, AM/PM). Calls onPick('HH:MM') in 24-hour form. */
function pickTime(currentTime, onPick) {
  const [h24, minute0] = currentTime.split(':').map(Number), ITEM = 44;
  const picked = { hourIndex:(h24 % 12 || 12) - 1, minuteIndex:minute0, periodIndex:h24 >= 12 ? 1 : 0 };
  const wheel = (id, items) => `<div class="wheel" id="${id}">${items.map(v => `<div>${v}</div>`).join('')}</div>`;
  openSheet(`<h3 style="text-align:center">Select time</h3><div class="wheels"><div class="wheelBar"></div>
    ${wheel('hourWheel', Array.from({ length:12 }, (_, i) => i + 1))}${wheel('minuteWheel', Array.from({ length:60 }, (_, i) => String(i).padStart(2, '0')))}${wheel('periodWheel', ['AM', 'PM'])}</div>
    <button id="setTime" class="primary">Set time</button>`, () => {
    const setupWheel = (id, key) => {
      const el = $(id), highlight = i => [...el.children].forEach((c, n) => c.classList.toggle('near', n === i));
      el.scrollTop = picked[key] * ITEM; highlight(picked[key]);
      el.addEventListener('scroll', () => { picked[key] = Math.round(el.scrollTop / ITEM); highlight(picked[key]); }, { passive:true });
    };
    setupWheel('hourWheel', 'hourIndex'); setupWheel('minuteWheel', 'minuteIndex'); setupWheel('periodWheel', 'periodIndex');
    $('setTime').onclick = () => {
      const hour24 = ((picked.hourIndex + 1) % 12) + (picked.periodIndex ? 12 : 0);
      closeSheet(); onPick(String(hour24).padStart(2, '0') + ':' + String(picked.minuteIndex).padStart(2, '0'));
    };
  });
}

/** Small sheet shown when a log is tapped: asks whether to edit it. */
function openEditPrompt(logId) {
  const log = state.logs.find(l => l.id === logId); if (!log) return;
  const name = log.type === 'transfer' ? 'Transfer' : escapeHtml(log.note) || findCategory(log.categoryId).name;
  openSheet(`<h3 style="text-align:center">Edit this log?</h3><div class="muted" style="text-align:center;margin-bottom:16px">${name} · ${formatMoney(log.amount)}</div>
    <button id="editLogButton" class="primary" style="display:flex;align-items:center;justify-content:center;gap:8px">${icon('edit', 18)}Edit</button>
    <button id="cancelEdit" class="chip big" style="margin:10px auto 0">Cancel</button>`, () => {
    $('cancelEdit').onclick = closeSheet;
    $('editLogButton').onclick = () => { closeSheet(); setTimeout(() => openComposer(log), 300); };   // let the sheet finish leaving, then open the composer filled in
  });
}
/** Bottom sheet listing the accounts with their balances. */
function pickAccount(onPick) {
  openSheet(`<h3 style="text-align:center">Select an account</h3>${state.accounts.map(a => `
    <button class="glass row" data-pick="${a.id}"><div class="icon">${icon(a.icon)}</div><div class="grow">${a.name}</div><span class="num">${formatMoney(a.balance)}</span></button>`).join('')}`,
    sheet => sheet.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { closeSheet(); onPick(b.dataset.pick); }));
}
/** Bottom sheet with category chips (outline icon + name), the same look as the Settings list. */
function pickCategory(type, onPick, selectedId) {
  openSheet(`<h3 style="text-align:center">Select a category</h3><div class="chips">${state.categories.filter(c => c.type === type).map(c => `
    <button class="chip big ${c.id === selectedId ? 'on' : ''}" data-pick="${c.id}">${icon(c.icon, 20)}${c.name}</button>`).join('')}</div>
    <button id="newCategoryButton" class="chip big" style="margin:8px auto 0">${icon('plus', 18)}Add new category</button>`, sheet => {
    sheet.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { closeSheet(); onPick(b.dataset.pick); });
    $('newCategoryButton').onclick = () => openNewCategorySheet(type, () => pickCategory(type, onPick, selectedId));
  });
}
function openNewCategorySheet(type, onDone) {
  let chosenIcon = PICKABLE_ICONS[0];
  openSheet(`<h3>New ${type} category</h3><input id="newCategoryName" class="field" placeholder="Name">
    <div class="chips" id="newIconPicker">${PICKABLE_ICONS.map(n => `<button class="chip ${n === chosenIcon ? 'on' : ''}" data-value="${n}" aria-label="${n}">${icon(n, 18)}</button>`).join('')}</div>
    <button id="createCategory" class="primary">Add category</button>`, () => {
    bindChoice($('newIconPicker'), '.chip', v => chosenIcon = v);
    $('createCategory').onclick = () => { const name = $('newCategoryName').value.trim(); if (!name) return;
      state.categories.push({ id:newId(), name, icon:chosenIcon, type }); ensureCategoryColors(); save(); onDone(); };
  });
}

function openAdjustSheet(accountId) {
  const account = state.accounts.find(a => a.id === accountId);
  openSheet(`<h3>${account.name}</h3><div class="muted" style="margin-bottom:12px">Current: ${formatMoney(account.balance)}</div>
    <input id="adjustAmount" class="field" type="number" inputmode="decimal" placeholder="Amount" step="any">
    <div class="seg"><button id="addMoney" class="on">Add</button><button id="deductMoney">Deduct</button></div>
    <button id="removeAccount" class="chip">Remove this account</button>`, () => {
    const apply = sign => { const amount = parseFloat($('adjustAmount').value); if (!(amount > 0)) return;
      account.balance += sign * amount; save(); closeSheet(); setTimeout(renderAll, 320); };
    $('addMoney').onclick = () => apply(1); $('deductMoney').onclick = () => apply(-1);
    $('removeAccount').onclick = () => { state.accounts = state.accounts.filter(a => a.id !== accountId); save(); closeSheet(); setTimeout(renderAll, 320); };
  });
}

function openAddAccountSheet() {
  openSheet(`<h3>Add account</h3><input id="accountName" class="field" placeholder="Name (e.g. Paytm, SBI)">
    <input id="accountStart" class="field" type="number" inputmode="decimal" placeholder="Starting amount" step="any"><button id="saveAccount" class="primary">Add account</button>`, () => {
    $('saveAccount').onclick = () => { const name = $('accountName').value.trim(); if (!name) return;
      state.accounts.push({ id:newId(), name, icon:'bank', balance:parseFloat($('accountStart').value) || 0 }); save(); closeSheet(); setTimeout(renderAll, 320); };
  });
}

/* ----- Dropdown: an app-styled replacement for <select> (currency, category management, Summary pickers) ----- */
let activeDropdown = null;
function closeDropdown() {
  if (!activeDropdown) return;
  const { menu, scrim, anchor } = activeDropdown; activeDropdown = null;
  anchor.classList.remove('opened'); menu.classList.remove('open'); scrim.remove(); setTimeout(() => menu.remove(), 260);
}
/**
 * options: [{ id, label, icon, group }]     selected: ids that start ticked     multiple: allow ticking several
 * allToggle: adds a "Select all" row (multiple only)     onChange(ids): called after every tap
 * onRemove(id): when given, each row shows a × that removes it (used to manage categories) instead of ticking
 */
function openDropdown(anchor, { options, selected = [], multiple = false, allToggle = false, onChange, onRemove }) {
  closeDropdown();
  const chosen = new Set(selected), rect = anchor.getBoundingClientRect();
  const roomBelow = innerHeight - rect.bottom - 16, openUp = roomBelow < 220 && rect.top > roomBelow;           // flip upwards when there is no room below
  const scrim = document.createElement('div'), menu = document.createElement('div');
  scrim.className = 'dropdownScrim'; menu.className = 'dropdown' + (openUp ? ' above' : '');
  Object.assign(menu.style, { left:rect.left + 'px', width:rect.width + 'px', maxHeight:Math.min(340, (openUp ? rect.top : roomBelow) - 8) + 'px' });
  if (openUp) menu.style.bottom = (innerHeight - rect.top + 8) + 'px'; else menu.style.top = (rect.bottom + 8) + 'px';
  const rowHtml = o => `<div class="ddRow ${chosen.has(o.id) ? 'on' : ''}" data-id="${o.id}">${icon(o.icon || 'tag', 18)}<span>${escapeHtml(o.label)}</span>` +
    (onRemove ? `<button class="ddRemove" data-remove="${o.id}" aria-label="Remove ${escapeHtml(o.label)}">${icon('close', 16)}</button>` : `<i class="ddCheck">${icon('check', 16)}</i>`) + '</div>';
  const groups = [...new Set(options.map(o => o.group || ''))];
  menu.innerHTML = (allToggle ? `<div class="ddRow ddAll"><span>Select all</span><i class="ddCheck">${icon('check', 16)}</i></div>` : '') +
    groups.map(g => (g ? `<div class="ddGroup">${g}</div>` : '') + options.filter(o => (o.group || '') === g).map(rowHtml).join('')).join('');
  const syncRows = () => {                                                       // update ticks in place (no redraw, so the animation stays smooth)
    menu.querySelectorAll('[data-id]').forEach(r => r.classList.toggle('on', chosen.has(r.dataset.id)));
    const all = menu.querySelector('.ddAll'); if (all) all.classList.toggle('on', options.every(o => chosen.has(o.id)));
  };
  syncRows();
  menu.addEventListener('click', e => {
    const removeButton = e.target.closest('[data-remove]');
    if (removeButton) {                                                          // collapse the row, then tell the owner
      const rowEl = removeButton.closest('.ddRow'), height = rowEl.offsetHeight; rowEl.style.overflow = 'hidden';
      playAnimation(rowEl, [{ opacity:1, height:height + 'px' }, { opacity:0, height:'0px', paddingTop:'0px', paddingBottom:'0px' }], { duration:240, easing:'ease-in' }).then(() => rowEl.remove());
      onRemove(removeButton.dataset.remove); return;
    }
    if (onRemove) return;
    if (e.target.closest('.ddAll')) {                                            // all on -> keep just the first; otherwise all on
      const allOn = options.every(o => chosen.has(o.id)); chosen.clear(); (allOn ? options.slice(0, 1) : options).forEach(o => chosen.add(o.id));
      syncRows(); onChange([...chosen]); return;
    }
    const rowEl = e.target.closest('[data-id]'); if (!rowEl) return; const id = rowEl.dataset.id;
    if (!multiple) { chosen.clear(); chosen.add(id); syncRows(); onChange([id]); setTimeout(closeDropdown, 160); return; }
    if (chosen.has(id)) { if (chosen.size > 1) chosen.delete(id); } else chosen.add(id);   // keep at least one ticked
    syncRows(); onChange([...chosen]);
  });
  scrim.onclick = closeDropdown;
  document.body.append(scrim, menu); activeDropdown = { menu, scrim, anchor }; anchor.classList.add('opened');
  requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('open')));
}
/** Inner HTML of a dropdown button: optional icon, label, optional small hint, and the caret. */
const dropdownLabel = (iconName, text, hint = '') => `${iconName ? icon(iconName, 20) : ''}<span class="label">${escapeHtml(text)}</span>${hint ? `<span class="muted small">${hint}</span>` : ''}<span class="caret">${icon('chevron', 18)}</span>`;
/** Every category (default + custom) as dropdown options: expense first, then income. */
const categoryOptions = () => [...state.categories].sort((a, b) => (a.type === b.type ? 0 : a.type === 'expense' ? -1 : 1))
  .map(c => ({ id:c.id, label:c.name, icon:c.icon, group:c.type === 'expense' ? 'Expense' : 'Income' }));
const CURRENCY_NAMES = { INR:'Indian Rupee', USD:'US Dollar', EUR:'Euro', GBP:'British Pound', JPY:'Japanese Yen', AED:'UAE Dirham' };

/* ---------- LOCAL DATA BACKUP / RESTORE ---------- */
function exportLocalBackup() {
  try {
    const payload = makeBackupPayload(state);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trackflow-backup-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    console.error('TrackFlow backup export failed:', error);
    alert('Could not export the backup. Please try again.');
  }
}

async function restoreLocalBackup(file) {
  try {
    const parsed = parseTrackFlowBackup(await file.text());
    const imported = parsed.data;
    if (!confirm('Restore this backup? Your current TrackFlow data will be replaced. Export the current data first if you want to keep a separate copy.')) return;
    // save() retains the current valid state as the recovery copy before replacement.
    save();
    state = migrateStoredState(imported);
    if (!save()) return;
    ensureCategoryColors();
    renderAll();
    openMenuSheet();
    alert('TrackFlow backup restored successfully.');
  } catch (error) {
    console.error('TrackFlow backup restore failed:', error);
    alert(error.message || 'Could not restore this backup. Your existing data has not been changed.');
  }
}

/* ---------- PROJECT INFO ---------- */
const PROJECT_INFO = {
  creatorName: 'Shiv Patil',
  creatorRole: 'Creator & developer',
  pwaRepositoryUrl: 'https://github.com/ShivPatil-5/trackflow-pwa',
  linkedinUrl: 'https://www.linkedin.com/in/shiv-patil-13b14242b/'
};

function safeProjectUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch (_) { return ''; }
}

function projectLink(url, label, iconName) {
  const safeUrl = safeProjectUrl(url);
  return safeUrl
    ? `<a class="about-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer"><span>${icon(iconName, 18)}${label}</span>${icon('chevron', 16)}</a>`
    : `<div class="about-link about-link-disabled"><span>${icon(iconName, 18)}${label}</span><span class="muted small">Link not added yet</span></div>`;
}

function openAboutSheet() {
  const creatorName = String(PROJECT_INFO.creatorName || '').trim() || 'Project creator';
  const creatorRole = String(PROJECT_INFO.creatorRole || '').trim() || 'Creator & developer';
  openSheet(`<div class="about-page"><div class="about-topline"><button id="aboutBack" class="about-back">${icon('arrowLeft', 18)}<span>Back</span></button><span class="muted small">PROJECT INFO</span></div>
    <div class="about-hero glass">
      <div class="about-mark">TF</div>
      <div class="about-eyebrow">PERSONAL FINANCE, SIMPLIFIED</div>
      <h2>More about TrackFlow</h2>
      <p class="muted">A personal finance tracker for recording everyday money movement, keeping accounts organized, and understanding spending over time.</p>
    </div>

    <div class="about-heading">What TrackFlow offers</div>
    <div class="about-feature-grid">
      <article class="about-feature glass"><div class="about-feature-icon">${icon('receipt', 19)}</div><div class="about-feature-title">Income, expenses & transfers</div><p class="muted">Record money coming in, spending, and transfers between accounts, with dates, times and notes.</p></article>
      <article class="about-feature glass"><div class="about-feature-icon">${icon('wallet', 19)}</div><div class="about-feature-title">Multiple accounts</div><p class="muted">Keep balances organized across cash, bank accounts, savings and payment wallets.</p></article>
      <article class="about-feature glass"><div class="about-feature-icon">${icon('chart', 19)}</div><div class="about-feature-title">Monthly insights</div><p class="muted">Review monthly activity, category totals, trends and comparisons through the analytics views.</p></article>
      <article class="about-feature glass"><div class="about-feature-icon">${icon('tag', 19)}</div><div class="about-feature-title">Personalized tracking</div><p class="muted">Create custom categories and choose currency, decimal precision, theme and glass appearance.</p></article>
      <article class="about-feature glass"><div class="about-feature-icon">${icon('calendar', 19)}</div><div class="about-feature-title">Month-by-month records</div><p class="muted">Move between months to review and manage your financial activity.</p></article>
      <article class="about-feature glass"><div class="about-feature-icon">${icon('bolt', 19)}</div><div class="about-feature-title">Installable & offline-ready</div><p class="muted">Install TrackFlow from a supported browser. The app shell is cached for offline opening after the first online load.</p></article>
    </div>

    <div class="about-heading">Made by</div>
    <div class="about-creator glass">
      <div class="about-avatar">${escapeHtml((creatorName === 'Project creator' ? 'TF' : creatorName.split(/\s+/).slice(0,2).map(part => part[0]).join('')).toUpperCase())}</div>
      <div class="about-creator-copy"><div class="about-creator-name">${escapeHtml(creatorName)}</div><div class="muted small">${escapeHtml(creatorRole)}</div></div>
    </div>

    <div class="about-heading">Explore & connect</div>
    <div class="about-links glass">
      ${projectLink(PROJECT_INFO.pwaRepositoryUrl, 'View TrackFlow PWA repository', 'github')}
      <div class="about-link-separator"></div>
      ${projectLink(PROJECT_INFO.linkedinUrl, 'Connect with Shiv on LinkedIn', 'job')}
    </div>

    <div class="about-note"><strong>Data & privacy</strong><p class="muted">Your records are stored locally on this device. App updates at the same TrackFlow website address keep this local data. An optional linked JSON file can be updated automatically after saved changes. This is a device file, not cloud sync. After reinstalling, reconnect the file if browser permissions or saved file access were cleared.</p></div>
    <div class="about-version muted small">TrackFlow · Personal finance, kept simple · Build 2026.12.18</div></div>`, () => {
      $('aboutBack').onclick = openMenuSheet;
    }, { resetScroll: true });
}

function openMenuSheet() {
  let newType = 'expense', newIcon = PICKABLE_ICONS[0];
  const option = (value, label, current) => `<button data-value="${value}" class="${String(value) === String(current) ? 'on' : ''}">${label}</button>`;
  openSheet(`<h3>Settings</h3>
    <div class="muted small">Currency</div><button id="currencyDropdown" class="glass dropdownButton"></button>
    <div class="muted small">Appearance</div><div class="seg" id="themeSeg">${option('dark', 'Dark', state.settings.theme)}${option('light', 'Light', state.settings.theme)}</div>
    <div class="muted small">UI style</div><div class="seg" id="glassSeg">${option('liquid', 'Liquid Glass', state.settings.glass || 'light')}${option('light', 'Standard', state.settings.glass || 'light')}</div>
    <div class="muted small">Decimal places</div><div class="seg" id="decimalSeg">${[0, 1, 2, 3].map(n => option(n, n, state.settings.decimals)).join('')}</div>
    <div class="about-menu-divider"></div>
    <div class="muted small backup-heading">Local data & backup</div>
    <p class="backup-copy muted">Your data stays on this device. Connect a JSON backup file to have TrackFlow update it automatically after saved changes.</p>
    <div id="linkedBackupStatus" class="backup-status muted">No automatic backup file connected yet.</div>
    <div class="backup-actions"><button id="createLinkedBackup" class="glass backup-action">${icon('download', 17)} Auto-save file</button><button id="reconnectLinkedBackup" class="glass backup-action">${icon('upload', 17)} Relink file</button></div>
    <div class="backup-actions"><button id="exportBackup" class="glass backup-action">${icon('download', 17)} Download data</button><button id="restoreBackup" class="glass backup-action">${icon('upload', 17)} Import data</button></div>
    <p class="backup-copy muted">After reinstalling, TrackFlow may reconnect automatically if the browser retained file access. Otherwise, tap Relink file once and select your saved TrackFlow-backup.json.</p>
    <input id="restoreBackupFile" type="file" accept="application/json,.json" hidden>
    <div class="muted small">Categories</div><button id="categoryDropdown" class="glass dropdownButton"></button>
    <div class="muted small" style="margin-bottom:8px">New custom category</div>
    <input id="categoryName" class="field" placeholder="Category name">
    <div class="seg" id="categoryTypeSeg">${option('expense', 'Expense', 'expense')}${option('income', 'Income', 'expense')}</div>
    <div class="chips" id="iconPicker">${PICKABLE_ICONS.map(n => `<button class="chip ${n === newIcon ? 'on' : ''}" data-value="${n}" aria-label="${n}">${icon(n, 18)}</button>`).join('')}</div>
    <button id="saveCategory" class="primary">Add category</button>
    <div class="about-menu-divider" role="separator" aria-hidden="true"></div>
    <div class="about-menu-kicker">PROJECT</div>
    <button id="aboutProjectButton" class="row glass about-menu-entry" type="button" aria-label="More about the project. Creator, features, repositories and links">
      <span class="icon about-menu-icon">${icon('info', 19)}</span>
      <span class="grow about-menu-copy">
        <span class="about-menu-title">More about the project</span>
        <span class="muted small about-menu-subtitle">Creator, features, repositories and links</span>
      </span>
      <span class="about-menu-arrow">${icon('chevron', 18)}</span>
    </button>`, () => {
    const drawCurrencyButton = () => $('currencyDropdown').innerHTML = dropdownLabel('cash', `${state.settings.currency} · ${CURRENCY_NAMES[state.settings.currency]}`);
    const drawCategoryButton = () => $('categoryDropdown').innerHTML = dropdownLabel('tag', 'Manage categories', state.categories.length + ' total');
    drawCurrencyButton(); drawCategoryButton();
    $('aboutProjectButton').onclick = openAboutSheet;
    $('createLinkedBackup').onclick = createLinkedBackupFile;
    $('reconnectLinkedBackup').onclick = reconnectLinkedBackupFile;
    setLinkedBackupStatus(linkedBackupStatus);
    $('exportBackup').onclick = exportLocalBackup;
    $('restoreBackup').onclick = () => $('restoreBackupFile').click();
    $('restoreBackupFile').onchange = async event => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      await restoreLocalBackup(file);
      event.target.value = '';
    };
    $('currencyDropdown').onclick = () => openDropdown($('currencyDropdown'), {
      options:CURRENCIES.map(code => ({ id:code, label:`${code} · ${CURRENCY_NAMES[code]}`, icon:'cash' })), selected:[state.settings.currency],
      onChange: ([code]) => { state.settings.currency = code; save(); renderAll(); drawCurrencyButton(); } });
    $('categoryDropdown').onclick = () => openDropdown($('categoryDropdown'), {                  // lists default + custom categories, each with a × to remove it
      options:categoryOptions(), onRemove: id => { state.categories = state.categories.filter(c => c.id !== id); save(); renderAll(); drawCategoryButton(); } });
    bindChoice($('themeSeg'), 'button', v => { state.settings.theme = v; save(); document.documentElement.dataset.theme = v; });   // theme only needs a class swap, no redraw
    bindChoice($('glassSeg'), 'button', v => { state.settings.glass = v; save(); document.documentElement.classList.toggle('glass-light', v === 'light'); });
    bindChoice($('decimalSeg'), 'button', v => { state.settings.decimals = +v; save(); renderAll(); });
    bindChoice($('categoryTypeSeg'), 'button', v => newType = v); bindChoice($('iconPicker'), '.chip', v => newIcon = v);
    $('saveCategory').onclick = () => { const name = $('categoryName').value.trim(); if (!name) return;
      state.categories.push({ id:newId(), name, icon:newIcon, type:newType }); ensureCategoryColors(); save(); renderAll(); openMenuSheet(); };
  });
}

/* ---------- 7. SUMMARY: yearly trend of one category, or comparison of several categories / months ---------- */
const MONTH_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTH_COLORS = ['#C4B5FD','#7DD3FC','#FCD34D','#FF9A8B','#86EFAC','#F9A8D4','#FDBA74','#A5B4FC','#FDE68A','#E5E7EB','#FDA4AF','#D8B4FE'];
const compactNumber = new Intl.NumberFormat(undefined, { notation:'compact', maximumFractionDigits:1 });
const summary = { mode:'trend', year:new Date().getFullYear(), trendCategory:null, compareCategories:[], compareMonths:[] };   // what the user has chosen

const expenseCategories = () => state.categories.filter(c => c.type === 'expense');
/** Money in one category (expense or income) in one month (monthIndex 0-11) of the chosen year. */
const monthlyExpense = (categoryId, monthIndex) => {
  const prefix = summary.year + '-' + String(monthIndex + 1).padStart(2, '0');
  return state.logs.filter(l => l.categoryId === categoryId && l.date.startsWith(prefix)).reduce((sum, l) => sum + l.amount, 0);
};
const yearlyExpense = categoryId => Array.from({ length:12 }, (_, month) => monthlyExpense(categoryId, month));
/** Rounds a maximum up to a tidy axis value (1, 2, 5 × 10ⁿ). */
const niceMax = value => { const power = Math.pow(10, Math.floor(Math.log10(value))), f = value / power; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * power; };

/** Sensible starting choices: the biggest spending categories, and this month against last month. */
function chooseSummaryDefaults() {
  const allIds = state.categories.map(c => c.id);                                  // every category, default and custom, can be summarised
  const ranked = expenseCategories().map(c => ({ id:c.id, total:yearlyExpense(c.id).reduce((a, b) => a + b, 0) })).sort((a, b) => b.total - a.total).map(c => c.id);
  if (!allIds.includes(summary.trendCategory)) summary.trendCategory = ranked[0] || null;
  summary.compareCategories = summary.compareCategories.filter(id => allIds.includes(id));
  if (!summary.compareCategories.length) summary.compareCategories = ranked.slice(0, 3);
  if (!summary.compareMonths.length) { const month = new Date().getMonth(); summary.compareMonths = month > 0 ? [month - 1, month] : [0]; }
}

function openSummary() {
  chooseSummaryDefaults();
  const panel = $('summary');
  panel.innerHTML = `
    <div class="composerTop"><button id="closeSummary" class="muted">${icon('close', 20)}Close</button><span class="composerTitle muted">Summary</span><span style="width:84px"></span></div>
    <div class="seg tabs" id="summaryModeSeg" style="--segs:2"><i class="segPill"></i><button data-value="trend">Trend</button><button data-value="compare">Compare</button></div>
    <div class="summaryBody" id="summaryBody"></div>`;
  syncModeSwitch();
  bindChoice($('summaryModeSeg'), 'button', mode => { if (mode === summary.mode) return; const direction = mode === 'compare' ? 1 : -1; summary.mode = mode; slideSummaryBody(direction); });
  $('closeSummary').onclick = () => { closeDropdown(); panel.classList.remove('open'); };
  drawSummaryBody();
  [...panel.children].forEach((el, i) => el.style.setProperty('--i', Math.min(i, 10)));       // staggered entrance
  requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add('open')));
}
function syncModeSwitch() {
  $('summaryModeSeg').style.setProperty('--idx', summary.mode === 'trend' ? 0 : 1);          // slides the highlight pill
  $('summaryModeSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.value === summary.mode));
}
/** Switching Trend <-> Compare: the content slides out, is rebuilt, and slides back in from the other side. */
function slideSummaryBody(direction) {
  const body = $('summaryBody'); syncModeSwitch();
  playAnimation(body, [{ opacity:1, transform:'none' }, { opacity:0, transform:`translateX(${-direction * 30}px)` }], { duration:150, easing:'ease-in', fill:'forwards' }).then(() => {
    if (body.getAnimations) body.getAnimations().forEach(a => a.cancel());
    drawSummaryBody();
    playAnimation(body, [{ opacity:0, transform:`translateX(${direction * 30}px)` }, { opacity:1, transform:'none' }], { duration:320, easing:'cubic-bezier(.2,.8,.2,1)' });
  });
}

/** Builds the controls (year, category chips, month chips) and the chart card for the current mode. */
function drawSummaryBody() {
  const compare = summary.mode === 'compare', isChosen = id => compare ? summary.compareCategories.includes(id) : summary.trendCategory === id;
  $('summaryBody').innerHTML = `
    <div class="yearRow"><button id="yearPrev" aria-label="Previous year">‹</button><b id="yearLabel">${summary.year}</b><button id="yearNext" aria-label="Next year">›</button></div>
    <div class="muted small">${compare ? 'Categories to compare' : 'Category'}</div>
    <button class="glass dropdownButton" id="summaryCategoryButton"></button>
    ${compare ? `<div class="muted small">Months to compare</div><div class="monthGrid">${MONTH_SHORT.map((m, i) =>
      `<button class="chip ${summary.compareMonths.includes(i) ? 'on' : ''}" data-month="${i}"><i class="monthDot" style="background:${MONTH_COLORS[i]}"></i>${m}</button>`).join('')}</div>` : ''}
    <div class="glass chartCard"><div class="chartReadout muted" id="chartReadout"></div><div class="chartScroll"><div id="summaryChart" class="chart"></div></div></div>`;
  const body = $('summaryBody');
  const changeYear = delta => { summary.year += delta; $('yearLabel').textContent = summary.year; playAnimation($('yearLabel'), [{ opacity:0, transform:`translateY(${delta * 10}px)` }, { opacity:1, transform:'none' }], { duration:260, easing:'cubic-bezier(.2,.8,.2,1)' }); drawChart(); };
  $('yearPrev').onclick = () => changeYear(-1); $('yearNext').onclick = () => changeYear(1);
  const drawCategoryButton = () => {                                                         // shows what is currently chosen
    const names = summary.compareCategories.map(id => (state.categories.find(c => c.id === id) || {}).name).filter(Boolean), single = state.categories.find(c => c.id === summary.trendCategory);
    $('summaryCategoryButton').innerHTML = !compare ? dropdownLabel(single ? single.icon : 'tag', single ? single.name : 'Choose a category')
      : dropdownLabel('tag', names.length === state.categories.length ? `All categories (${names.length})` : names.length <= 2 ? names.join(', ') : `${names[0]}, ${names[1]} +${names.length - 2}`);
  };
  drawCategoryButton();
  $('summaryCategoryButton').onclick = () => openDropdown($('summaryCategoryButton'), {      // every default and custom category, grouped Expense / Income
    options:categoryOptions(), selected: compare ? summary.compareCategories : [summary.trendCategory], multiple:compare, allToggle:compare,
    onChange: ids => { if (compare) summary.compareCategories = ids; else summary.trendCategory = ids[0]; drawCategoryButton(); drawChart(); } });
  body.querySelectorAll('[data-month]').forEach(chip => chip.onclick = () => {
    const month = +chip.dataset.month;
    if (!summary.compareMonths.includes(month)) summary.compareMonths.push(month);
    else if (summary.compareMonths.length > 1) summary.compareMonths = summary.compareMonths.filter(m => m !== month);
    body.querySelectorAll('[data-month]').forEach(c => c.classList.toggle('on', summary.compareMonths.includes(+c.dataset.month))); drawChart();
  });
  drawChart();
}
/** Draws the chart, then switches on the "in" class one frame later so every element animates from its starting state. */
function drawChart() {
  const chart = $('summaryChart'), { svg, readout } = summary.mode === 'trend' ? trendChart() : compareChart(), token = chart._drawToken = (chart._drawToken || 0) + 1;
  chart.classList.remove('in'); chart.innerHTML = svg; $('chartReadout').textContent = readout;
  chart.querySelectorAll('[data-tip]').forEach(el => el.addEventListener('click', () => { $('chartReadout').textContent = el.dataset.tip; }));   // tap a point or bar to read its value
  requestAnimationFrame(() => requestAnimationFrame(() => { if (chart._drawToken === token) chart.classList.add('in'); }));
}
const emptyChart = text => ({ svg:`<div class="empty muted" style="padding:50px 12px">${text}</div>`, readout:'' });
const axisAndGrid = (W, L, R, T, plotH, max) => {
  const steps = max / Math.pow(10, Math.floor(Math.log10(max))) === 5 ? 5 : 4;          // 5K axis -> 1K steps; 1K / 2K axes -> quarter steps (no odd values like 3.8K)
  return Array.from({ length:steps + 1 }, (_, k) => {
    const value = max * k / steps, y = T + plotH * (1 - value / max);
    return `<line class="gridLine" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text class="axisText" x="${L - 6}" y="${y + 3}" text-anchor="end">${compactNumber.format(value)}</text>`;
  }).join('');
};

/** Trend: one category, money per month of the year, as a smooth line that draws itself left to right. */
function trendChart() {
  const category = state.categories.find(c => c.id === summary.trendCategory); if (!category) return emptyChart('Add an expense category to see its trend.');
  const values = yearlyExpense(category.id), peak = Math.max(...values), total = values.reduce((a, b) => a + b, 0);
  if (!(peak > 0)) return emptyChart(`No ${escapeHtml(category.name)} activity in ${summary.year}.`);
  const W = 340, H = 230, L = 44, R = 12, T = 14, B = 26, plotW = W - L - R, plotH = H - T - B, max = niceMax(peak);
  const x = i => L + plotW * i / 11, y = v => T + plotH * (1 - v / max);
  const line = values.map((v, i) => i === 0 ? `M ${x(0)} ${y(v)}` : `C ${(x(i - 1) + x(i)) / 2} ${y(values[i - 1])}, ${(x(i - 1) + x(i)) / 2} ${y(v)}, ${x(i)} ${y(v)}`).join(' ');
  const svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="--trend:${category.type === 'income' ? 'var(--income)' : 'var(--expense)'}" role="img" aria-label="${escapeHtml(category.name)} by month in ${summary.year}">
    <defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--trend);stop-opacity:.4"/><stop offset="1" style="stop-color:var(--trend);stop-opacity:0"/></linearGradient>
      <clipPath id="reveal"><rect class="revealRect" x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
    ${axisAndGrid(W, L, R, T, plotH, max)}
    ${MONTH_SHORT.map((m, i) => `<text class="axisText" x="${x(i)}" y="${H - 8}" text-anchor="middle">${m}</text>`).join('')}
    <path class="trendArea" clip-path="url(#reveal)" d="${line} L ${x(11)} ${y(0)} L ${x(0)} ${y(0)} Z"/>
    <path class="trendLine" pathLength="1" d="${line}"/>
    ${values.map((v, i) => `<circle class="trendDot" cx="${x(i)}" cy="${y(v)}" r="4" style="--delay:${250 + i * 85}ms"/>`).join('')}
    ${values.map((v, i) => `<rect class="hit" x="${x(i) - plotW / 22}" y="${T}" width="${plotW / 11}" height="${plotH}" data-tip="${MONTH_SHORT[i]} ${summary.year} · ${formatMoney(v)}"/>`).join('')}</svg>`;
  return { svg, readout:`${summary.year} total ${formatMoney(total)} · peak ${MONTH_SHORT[values.indexOf(peak)]} ${formatMoney(peak)}` };
}

/** Compare: chosen categories side by side, one coloured bar per chosen month; bars grow up from the baseline. */
function compareChart() {
  const categories = summary.compareCategories.map(id => state.categories.find(c => c.id === id)).filter(Boolean), months = [...summary.compareMonths].sort((a, b) => a - b);
  const data = categories.map(c => months.map(m => monthlyExpense(c.id, m))), peak = Math.max(0, ...data.flat());
  if (!(peak > 0)) return emptyChart('Nothing logged for the chosen categories and months.');
    // groups share the full 340 width when there are few of them
  const L = 44, R = 12, T = 18, B = 34, H = 240, groupW = Math.max(56, months.length * 22 + 22, (340 - L - R) / categories.length), W = L + R + groupW * categories.length, plotH = H - T - B, max = niceMax(peak);
  const y = v => T + plotH * (1 - v / max), barW = Math.min(28, (groupW - 18) / months.length), gap = 4, usedW = months.length * barW + (months.length - 1) * gap, showValues = categories.length * months.length <= 9;
  const groups = categories.map((c, ci) => {
    const start = L + groupW * ci + (groupW - usedW) / 2;
    const bars = months.map((m, mi) => {
      const v = data[ci][mi], bx = start + mi * (barW + gap), delay = ci * 90 + mi * 60;
      return `<rect class="chartBar" x="${bx}" y="${y(v)}" width="${barW}" height="${y(0) - y(v)}" rx="5" style="fill:${MONTH_COLORS[m]};--delay:${delay}ms" data-tip="${escapeHtml(c.name)} · ${MONTH_SHORT[m]} ${summary.year} · ${formatMoney(v)}"/>` +
        (showValues && v > 0 ? `<text class="valText" x="${bx + barW / 2}" y="${y(v) - 5}" text-anchor="middle" style="--delay:${delay}ms">${compactNumber.format(v)}</text>` : '');
    }).join('');
    const name = c.name.length > 9 ? c.name.slice(0, 8) + '…' : c.name;
    return bars + `<text class="axisText" x="${L + groupW * ci + groupW / 2}" y="${H - 12}" text-anchor="middle">${escapeHtml(name)}</text>`;
  }).join('');
  const svg = `<svg viewBox="0 0 ${W} ${H}" style="width:${W > 340 ? W + 'px' : '100%'}" role="img" aria-label="Spending comparison">${axisAndGrid(W, L, R, T, plotH, max)}${groups}</svg>`;
  return { svg, readout:`Total ${formatMoney(data.flat().reduce((a, b) => a + b, 0))} · ${categories.length} categories × ${months.length} months` };
}

/* ---------- 6. STARTUP: tabs, swiping, month toggle ---------- */
const TABS = [['list','Records'], ['wallet','Wallets'], ['chart','Analytics']];
$('menuButton').innerHTML = icon('menu'); $('summaryButton').innerHTML = icon('trend'); $('summaryButton').onclick = openSummary;
$('tabBar').innerHTML = '<i id="tabIndicator"></i>' + TABS.map(([i, label], n) => `<button data-tab="${n}">${icon(i)}<span>${label}</span></button>`).join('');

function setActiveTab(index) {
  activeTab = index; updateFab(index);
  document.querySelectorAll('#tabBar button').forEach((b, n) => b.classList.toggle('active', n === index));
  $('monthSwitch').style.opacity = index === 1 ? 0 : 1; $('monthSwitch').style.pointerEvents = index === 1 ? 'none' : 'auto';   // wallets are not month-based
  $('summaryButton').classList.toggle('away', index !== 2);   // the summary button belongs to Analytics only
  playTabAnimation(index);   // start counting as soon as the new tab takes over
}
/** Plays the number / chart animation of a tab. */
function playTabAnimation(index) {
  if (index === 0) animateCounters($('pageRecords'));
  if (index === 1) animateCounters($('pageWallets'));
  if (index === 2) playAnalyticsAnimation();
}
/** One floating button whose label and action follow the visible tab (hidden on Analytics); the label cross-fades when it changes. */
function updateFab(index) {
  const fab = $('fab'); fab.classList.toggle('hidden', index === 2);
  const mode = index === 0 ? 'log' : index === 1 ? 'account' : fab.dataset.mode;
  if (mode === fab.dataset.mode) return;
  fab.dataset.mode = mode; fab.innerHTML = icon('plus', 20) + (mode === 'log' ? 'Add log' : 'Add account'); fab.onclick = mode === 'log' ? () => openComposer() : openAddAccountSheet;
  fab.classList.remove('flip'); void fab.offsetWidth; fab.classList.add('flip');
}
// ---- Tab movement: the capsule and the glows are driven from the page position, so they always stay in step ----
let scrollUpdateQueued = false, navigationTarget = null, tabAnimationFrame = 0;   // navigationTarget: the tab a tap on the tab bar is travelling to
function moveIndicator(progress) {                                              // progress: 0 → 2 across the three tabs
  $('tabIndicator').style.transform = `translate3d(${progress * 100}%,0,0)`;
}
$('pages').addEventListener('touchstart', () => {                               // a finger on the pages cancels any tap-animation
  cancelAnimationFrame(tabAnimationFrame); $('pages').style.scrollSnapType = ''; navigationTarget = null; }, { passive:true });
$('pages').addEventListener('scroll', () => {
  if (scrollUpdateQueued) return; scrollUpdateQueued = true;
  requestAnimationFrame(() => {
    scrollUpdateQueued = false;
    const progress = $('pages').scrollLeft / $('pages').clientWidth; moveIndicator(progress);
    const index = Math.round(progress);
    // When travelling by tap, ignore the tabs passed on the way (no wasted count-ups)
    if (index !== activeTab && (navigationTarget === null || index === navigationTarget)) { navigationTarget = null; setActiveTab(index); }
  });
}, { passive:true });
/** Tap on the tab bar: glide to the tab with one ease-out curve, moving page and capsule together on every frame. */
function goToTab(index) {
  const pages = $('pages'), from = pages.scrollLeft, to = index * pages.clientWidth, start = performance.now(), duration = 480;
  cancelAnimationFrame(tabAnimationFrame); navigationTarget = index; pages.style.scrollSnapType = 'none';   // snapping would fight the animation
  const step = now => {
    const t = Math.min((now - start) / duration, 1), eased = 1 - Math.pow(1 - t, 4);                          // ease-out quart
    pages.scrollLeft = from + (to - from) * eased; moveIndicator(pages.scrollLeft / pages.clientWidth);
    if (t < 1) tabAnimationFrame = requestAnimationFrame(step); else { pages.style.scrollSnapType = ''; navigationTarget = null; }
  };
  tabAnimationFrame = requestAnimationFrame(step);
}
document.querySelectorAll('#tabBar button').forEach(b => b.onclick = () => goToTab(+b.dataset.tab));

/** Changing month: the page slides out, redraws with the new month, then slides back in from the other side. */
const shiftMonth = delta => {
  const d = new Date(viewedMonth + '-01T00:00'); d.setMonth(d.getMonth() + delta);
  viewedMonth = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); $('monthLabel').textContent = monthTitle();
  const page = $(activeTab === 2 ? 'pageAnalytics' : 'pageRecords'), direction = Math.sign(delta), ease = 'cubic-bezier(.2,.8,.2,1)';
  playAnimation($('monthLabel'), [{ opacity:0, transform:`translateX(${direction * 14}px)` }, { opacity:1, transform:'none' }], { duration:260, easing:ease });
  playAnimation(page, [{ opacity:1, transform:'none' }, { opacity:0, transform:`translateX(${-direction * 28}px)` }], { duration:140, easing:'ease-in', fill:'forwards' }).then(() => {
    if (page.getAnimations) page.getAnimations().forEach(a => a.cancel());
    renderAll();
    playAnimation(page, [{ opacity:0, transform:`translateX(${direction * 28}px)` }, { opacity:1, transform:'none' }], { duration:300, easing:ease });
  });
};
$('prevMonth').onclick = () => shiftMonth(-1); $('nextMonth').onclick = () => shiftMonth(1);
$('menuButton').onclick = openMenuSheet;

installLiquidGlassFilter();
initializeLinkedBackup().catch(error => console.warn('Backup initialization skipped:', error)).finally(() => { renderAll(); setActiveTab(0); });


(function setupAutoUpdate() {
  const VERSION_KEY = 'trackflow_deployed_version';

  async function checkForNewDeploy() {
    if (!navigator.onLine) return;
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const latest = String(data.version || '').trim();
      if (!latest) return;

      const current = localStorage.getItem(VERSION_KEY);
      if (!current) {
        localStorage.setItem(VERSION_KEY, latest);
        return;
      }

      if (current !== latest) {
        localStorage.setItem(VERSION_KEY, latest);
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map(key => caches.delete(key)));
        }
        window.location.reload();
      }
    } catch (_) {
      // Offline or GitHub Pages still rebuilding; retry on next open
    }
  }

  if ('serviceWorker' in navigator) {
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
      reg.update();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          reg.update();
          checkForNewDeploy();
        }
      });
    });
  }

  checkForNewDeploy();
})();

(function setupWalletRename() {
  function findTrackFlowStateKey() {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || key === 'trackflow_deployed_version') continue;
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          if (Array.isArray(parsed.wallets) || Array.isArray(parsed.accounts)) {
            return key;
          }
        }
      } catch (_) {}
    }
    return null;
  }

  function getAccountList(data) {
    return data.wallets || data.accounts || [];
  }

  function getItemName(item) {
    return String(item.name || item.title || item.label || '').trim();
  }

  function renameAccountInStorage(oldName, newName) {
    const cleanOld = String(oldName || '').trim();
    const cleanNew = String(newName || '').trim();
    if (!cleanOld) return { ok: false, error: 'Could not find that account.' };
    if (!cleanNew) return { ok: false, error: 'Please enter a name.' };
    if (cleanOld === cleanNew) return { ok: true, unchanged: true };

    const stateKey = findTrackFlowStateKey();
    if (!stateKey) return { ok: false, error: 'Saved app data was not found.' };

    const data = JSON.parse(localStorage.getItem(stateKey));
    const list = getAccountList(data);
    const match = list.find(
      item => item && getItemName(item).toLowerCase() === cleanOld.toLowerCase()
    );
    if (!match) return { ok: false, error: 'Account not found in saved data.' };

    const duplicate = list.some(
      item => item !== match && getItemName(item).toLowerCase() === cleanNew.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: `"${cleanNew}" already exists.` };
    }

    // Keep id, balance, openingBalance, icon, and metadata untouched
    if ('name' in match) match.name = cleanNew;
    else if ('title' in match) match.title = cleanNew;
    else match.label = cleanNew;

    // Update any log entries that stored the bank name as plain text
    const nameFields = ['wallet', 'walletName', 'account', 'accountName', 'fromWallet', 'toWallet', 'source', 'target'];
    Object.values(data).forEach(val => {
      if (!Array.isArray(val) || val === list) return;
      val.forEach(entry => {
        if (!entry || typeof entry !== 'object') return;
        nameFields.forEach(field => {
          if (entry[field] === cleanOld) entry[field] = cleanNew;
        });
      });
    });

    localStorage.setItem(stateKey, JSON.stringify(data));
    return { ok: true };
  }

  function openRenameModal(currentName) {
    const existing = document.getElementById('tf-rename-sheet-backdrop');
    if (existing) existing.remove();

    const backdrop = document.createElement('div');
    backdrop.id = 'tf-rename-sheet-backdrop';
    Object.assign(backdrop.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '10000',
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'center',
      padding: '14px',
      background: 'rgba(0, 0, 0, 0.62)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)'
    });

    const sheet = document.createElement('div');
    Object.assign(sheet.style, {
      width: '100%',
      maxWidth: '460px',
      padding: '22px 18px 20px',
      borderRadius: '28px',
      background: 'linear-gradient(180deg, rgba(36, 38, 44, 0.96), rgba(20, 21, 25, 0.98))',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
      color: '#f5f6f8',
      fontFamily: 'inherit',
      boxSizing: 'border-box'
    });

    const heading = document.createElement('h3');
    heading.textContent = 'Rename account';
    Object.assign(heading.style, {
      margin: '0 0 6px',
      fontSize: '19px',
      fontWeight: '700',
      textAlign: 'center',
      color: '#ffffff'
    });

    const sub = document.createElement('p');
    sub.textContent = `Balance and logs for ${currentName} stay the same.`;
    Object.assign(sub.style, {
      margin: '0 0 16px',
      fontSize: '13.5px',
      textAlign: 'center',
      color: 'rgba(255, 255, 255, 0.68)'
    });

    const input = document.createElement('input');
    input.type = 'text';
    input.value = currentName;
    input.placeholder = 'Account name';
    Object.assign(input.style, {
      width: '100%',
      boxSizing: 'border-box',
      padding: '14px 16px',
      borderRadius: '16px',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      background: 'rgba(255, 255, 255, 0.08)',
      color: '#ffffff',
      fontSize: '16px',
      fontFamily: 'inherit',
      outline: 'none'
    });

    const errorText = document.createElement('div');
    Object.assign(errorText.style, {
      minHeight: '18px',
      margin: '8px 2px 10px',
      fontSize: '12.5px',
      color: '#ff8a8a'
    });

    const btnRow = document.createElement('div');
    Object.assign(btnRow.style, {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '10px'
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.textContent = 'Save name';
    Object.assign(saveBtn.style, {
      padding: '13px 16px',
      borderRadius: '999px',
      border: 'none',
      background: '#f2f3f5',
      color: '#111215',
      fontSize: '15px',
      fontWeight: '700',
      fontFamily: 'inherit',
      cursor: 'pointer'
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.textContent = 'Cancel';
    Object.assign(cancelBtn.style, {
      padding: '13px 16px',
      borderRadius: '999px',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      background: 'rgba(255, 255, 255, 0.08)',
      color: '#f2f3f5',
      fontSize: '15px',
      fontWeight: '600',
      fontFamily: 'inherit',
      cursor: 'pointer'
    });

    function close() {
      backdrop.remove();
    }

    function submit() {
      const result = renameAccountInStorage(currentName, input.value);
      if (!result.ok) {
        errorText.textContent = result.error;
        input.focus();
        return;
      }
      close();
      if (!result.unchanged) {
        window.location.reload();
      }
    }

    saveBtn.addEventListener('click', submit);
    cancelBtn.addEventListener('click', close);
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) close();
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') submit();
      if (e.key === 'Escape') close();
    });

    btnRow.append(saveBtn, cancelBtn);
    sheet.append(heading, sub, input, errorText, btnRow);
    backdrop.append(sheet);
    document.body.append(backdrop);

    setTimeout(() => {
      input.focus();
      input.select();
    }, 30);
  }

  function placeRenameNextToRemove() {
    const removeBtn = Array.from(document.querySelectorAll('button')).find(
      btn => /remove this account/i.test((btn.textContent || '').trim())
    );
    if (!removeBtn || !removeBtn.parentElement) return;
    if (removeBtn.parentElement.querySelector('.tf-rename-wallet-btn')) return;

    // Read the account title shown at the top of this sheet (e.g. "GPay")
    const card = removeBtn.closest('section, article, form, dialog, [role="dialog"]') || removeBtn.parentElement.parentElement;
    const headingEl = card ? card.querySelector('h1, h2, h3, h4, strong') : null;
    const accountName = headingEl ? headingEl.textContent.trim() : '';
    if (!accountName) return;

    // Put "Remove this account" and "Rename" side by side inside the same row
    const row = document.createElement('div');
    Object.assign(row.style, {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '10px',
      width: '100%',
      marginTop: getComputedStyle(removeBtn).marginTop
    });

    const renameBtn = document.createElement('button');
    renameBtn.type = 'button';
    renameBtn.className = `${removeBtn.className} tf-rename-wallet-btn`.trim();
    renameBtn.textContent = 'Rename';

    const refStyle = getComputedStyle(removeBtn);
    Object.assign(renameBtn.style, {
      width: '100%',
      margin: '0',
      padding: refStyle.padding,
      borderRadius: refStyle.borderRadius,
      border: refStyle.border,
      background: refStyle.background,
      color: refStyle.color,
      fontSize: refStyle.fontSize,
      fontWeight: refStyle.fontWeight,
      fontFamily: refStyle.fontFamily,
      cursor: 'pointer'
    });

    removeBtn.style.width = '100%';
    removeBtn.style.margin = '0';

    renameBtn.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      openRenameModal(accountName);
    });

    removeBtn.parentElement.insertBefore(row, removeBtn);
    row.append(removeBtn, renameBtn);
  }

  const observer = new MutationObserver(() => {
    placeRenameNextToRemove();
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();

(function setupMobileBackButton() {
  const GUARD_KEY = '__trackflowBackGuard';

  function armGuard() {
    if (!history.state || !history.state[GUARD_KEY]) {
      history.pushState({ [GUARD_KEY]: Date.now() }, '', window.location.href);
    }
  }

  function isElementShown(el) {
    if (!el || el.hidden) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (Number(style.opacity || '1') <= 0.01) return false;
    if (style.pointerEvents === 'none') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function closeAllPopupsAndReturnHome() {
    let closedSomething = false;

    // 1. Trigger any visible close/cancel/dismiss button or Escape shortcut first
    const closeSelectors = [
      'dialog[open] button',
      '[aria-modal="true"] button[aria-label*="close" i]',
      '[aria-modal="true"] button[aria-label*="back" i]',
      '[aria-modal="true"] [data-close]',
      '[aria-modal="true"] .close',
      '[aria-modal="true"] .btn-close',
      '#composer [data-close], #composer .close, #composer .btn-close, #composer button[aria-label*="close" i]',
      '#summary [data-close], #summary .close, #summary .btn-close, #summary button[aria-label*="close" i]',
      '#overlay [data-close], #overlay .close, #overlay .btn-close, #overlay button[aria-label*="close" i]',
      '.modal.open [data-close], .modal.show [data-close], .sheet.open [data-close], .drawer.open [data-close]'
    ];

    for (const selector of closeSelectors) {
      const btn = Array.from(document.querySelectorAll(selector)).find(isElementShown);
      if (btn) {
        btn.click();
        closedSomething = true;
      }
    }

    // Send Escape keydown in case TrackFlow listens for Escape to close sheets/menus
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true }));

    // 2. Directly close any still-visible overlay, sheet, drawer, modal, or dialog
    const layerSelectors = [
      '#composer',
      '#summary',
      '#overlay',
      'dialog[open]',
      '[aria-modal="true"]',
      '.modal',
      '.sheet',
      '.bottom-sheet',
      '.drawer',
      '.side-menu',
      '.backdrop',
      '.scrim'
    ];
    const openClasses = ['open', 'is-open', 'show', 'is-show', 'active', 'is-active', 'visible', 'is-visible'];

    for (const selector of layerSelectors) {
      document.querySelectorAll(selector).forEach(el => {
        if (el.id === 'tabBar' || el.id === 'fab' || el.classList.contains('page')) return;
        if (!isElementShown(el)) return;

        // Click backdrop/overlay directly if it acts as a tap-outside target
        if (el.id === 'overlay' || el.classList.contains('backdrop') || el.classList.contains('scrim')) {
          el.click();
        }
        if (el.tagName === 'DIALOG' && typeof el.close === 'function') {
          el.close();
        }
        openClasses.forEach(cls => el.classList.remove(cls));
        el.setAttribute('aria-hidden', 'true');
        if (isElementShown(el)) {
          el.innerHTML = '';
        }
        closedSomething = true;
      });
    }

    document.body.classList.remove('modal-open', 'sheet-open', 'drawer-open', 'menu-open', 'no-scroll', 'overflow-hidden');
    document.documentElement.classList.remove('modal-open', 'no-scroll', 'overflow-hidden');
    document.body.style.overflow = '';

    // 3. Always return to the main page (first tab in #tabBar)
    const firstTab = document.querySelector('#tabBar button, #tabBar [role="tab"]');
    if (firstTab) {
      firstTab.click();
    }

    return closedSomething;
  }

  // Re-arm on every user interaction so Android Chrome never skips popstate
  ['pointerdown', 'touchstart', 'click'].forEach(evt => {
    document.addEventListener(evt, armGuard, { capture: true, passive: true });
  });

  window.addEventListener('pageshow', armGuard);
  window.addEventListener('popstate', () => {
    closeAllPopupsAndReturnHome();
    // Immediately push the guard back so hitting Back never leaves the app
    history.pushState({ [GUARD_KEY]: Date.now() }, '', window.location.href);
  });

  armGuard();
})();

(function setupRecordCategoryFirst() {
  function getKnownCategories() {
    const names = new Set();
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || key === 'trackflow_deployed_version') continue;
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        if (!parsed || typeof parsed !== 'object') continue;

        const lists = [
          parsed.categories,
          parsed.customCategories,
          parsed.expenseCategories,
          parsed.incomeCategories
        ];
        lists.forEach(list => {
          if (!Array.isArray(list)) return;
          list.forEach(item => {
            const label = typeof item === 'string'
              ? item
              : (item && (item.name || item.title || item.label));
            if (label && String(label).trim()) {
              names.add(String(label).trim().toLowerCase());
            }
          });
        });

        const logs = parsed.records || parsed.transactions || parsed.entries || parsed.logs;
        if (Array.isArray(logs)) {
          logs.forEach(entry => {
            if (!entry || typeof entry !== 'object') return;
            const cat = entry.category || entry.categoryName || entry.cat;
            if (cat && String(cat).trim()) {
              names.add(String(cat).trim().toLowerCase());
            }
          });
        }
      } catch (_) {}
    }
    return names;
  }

  function swapTitleAndSubtitle(container, knownCategories) {
    if (!container || container.dataset.tfCatSwapped === '1') return;

    // Pick direct leaf text elements inside the row's label block (ignoring amounts/dates)
    const leafEls = Array.from(container.children).filter(el => {
      if (el.children.length > 0) return false;
      const text = (el.textContent || '').trim();
      if (!text) return false;
      if (/^[+\-−]?\s*[₹$€£]?\s*[\d,]+(\.\d+)?$/.test(text)) return false;
      return true;
    });

    if (leafEls.length < 2) return;

    const topEl = leafEls[0];
    const bottomEl = leafEls[1];
    const topText = topEl.textContent.trim();
    const bottomText = bottomEl.textContent.trim();

    // If the top text is already a known category (or identical), skip swapping
    const topIsCategory = knownCategories.has(topText.toLowerCase());
    const bottomSegment = bottomText.split(/\s*[•·|—-]\s*/)[0].trim();
    const bottomIsCategory =
      knownCategories.has(bottomText.toLowerCase()) ||
      knownCategories.has(bottomSegment.toLowerCase());

    if (topIsCategory && !bottomIsCategory) {
      container.dataset.tfCatSwapped = '1';
      return;
    }

    // Put category on top (bold) and description underneath (smaller/muted)
    const extraMeta = bottomText.includes(bottomSegment)
      ? bottomText.slice(bottomSegment.length).trim()
      : '';

    topEl.textContent = bottomSegment || bottomText;
    bottomEl.textContent = extraMeta ? `${topText} ${extraMeta}` : topText;
    container.dataset.tfCatSwapped = '1';
  }

  function updateRecordsList() {
    const page = document.getElementById('pageRecords');
    if (!page) return;
    const knownCategories = getKnownCategories();

    page.querySelectorAll('div').forEach(el => {
      if (el.children.length === 2 || el.children.length === 3) {
        swapTitleAndSubtitle(el, knownCategories);
      }
    });
  }

  const page = document.getElementById('pageRecords');
  if (page) {
    const observer = new MutationObserver(() => updateRecordsList());
    observer.observe(page, { childList: true, subtree: true });
    updateRecordsList();
  } else {
    document.addEventListener('DOMContentLoaded', updateRecordsList);
  }
})();
