/*
 * Backups: JSON export / import, and an optional "linked file" that is rewritten after every save.
 *
 * The linked file uses the File System Access API (Chromium browsers: Chrome, Edge, Brave, Android Chrome).
 * Elsewhere the buttons report that it is unavailable and Download data / Import data still work.
 * File handles are remembered in IndexedDB. Permissions are always checked before the file is touched.
 */

const LINKED_BACKUP_DB = 'trackflow-linked-backup';
const LINKED_BACKUP_STORE = 'handles';
const LINKED_BACKUP_HANDLE_KEY = 'primary';
const BACKUP_FILE_TYPES = [{ description: 'TrackFlow backup', accept: { 'application/json': ['.json'] } }];

let linkedBackupHandle = null;
let linkedBackupStatus = 'not-connected';
let linkedBackupWriteQueue = Promise.resolve();
let backupDbPromise = null;

/* ---------- Backup file format ---------- */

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

/** Accepts a TrackFlow backup (wrapped or bare state) and returns { payload, data }; throws a readable error otherwise. */
function parseTrackFlowBackup(text) {
  const parsed = JSON.parse(text);
  const imported = parsed && parsed.app === 'TrackFlow' && parsed.data ? parsed.data : parsed;
  if (
    !imported ||
    typeof imported !== 'object' ||
    Array.isArray(imported) ||
    !Array.isArray(imported.logs) ||
    !Array.isArray(imported.accounts) ||
    !Array.isArray(imported.categories)
  ) {
    throw new Error('This file is not a valid TrackFlow backup.');
  }
  if (parsed && parsed.app === 'TrackFlow' && parsed.updatedAt && !imported._lastModifiedAt) {
    imported._lastModifiedAt = parsed.updatedAt;
  } else if (parsed && parsed.exportedAt && !imported._lastModifiedAt) {
    imported._lastModifiedAt = parsed.exportedAt;
  }
  return { payload: parsed && parsed.app === 'TrackFlow' ? parsed : makeBackupPayload(imported), data: migrateStoredState(imported) };
}

/* ---------- Download / import ---------- */

function exportLocalBackup() {
  try {
    const blob = new Blob([JSON.stringify(makeBackupPayload(state), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trackflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    console.error('TrackFlow backup export failed:', error);
    notify('Could not download', 'The backup file could not be created. Please try again.');
  }
}

async function restoreLocalBackup(file) {
  try {
    const parsed = parseTrackFlowBackup(await file.text());
    const confirmed = await confirmDialog({
      title: 'Replace current data?',
      message:
        'Importing this backup replaces everything currently stored in TrackFlow. Download your current data first if you want to keep a copy.',
      confirmLabel: 'Import and replace',
      danger: true
    });
    if (!confirmed) return;
    save(); // keeps the current state as the recovery copy before it is replaced
    state = migrateStoredState(parsed.data);
    if (!save()) return;
    ensureCategoryColors();
    renderAll();
    openMenuSheet();
    notify('Backup imported', 'Your TrackFlow data has been restored from the backup file.');
  } catch (error) {
    console.error('TrackFlow backup restore failed:', error);
    notify('Could not import', error.message || 'This backup could not be read. Your existing data has not been changed.');
  }
}

/* ---------- Linked backup file: remembered handle ---------- */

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

const LINKED_BACKUP_MESSAGES = {
  connected: 'Auto-save is on. TrackFlow updates this file whenever you save a change.',
  'permission-needed': 'Backup file remembered. Tap Relink file to allow access again.',
  'not-connected': 'No auto-save file connected yet.',
  unsupported: 'This browser cannot link a file. Use Download data instead.',
  error: 'The backup file could not be updated. Relink the file or download your data.'
};

function setLinkedBackupStatus(status, message) {
  linkedBackupStatus = status;
  const element = document.getElementById('linkedBackupStatus');
  if (element) element.textContent = message || LINKED_BACKUP_MESSAGES[status] || 'Backup status unavailable.';
}

/* ---------- Linked backup file: writing ---------- */

async function writeLinkedBackupSnapshot(serializedState) {
  if (!linkedBackupHandle) return false;
  const handle = linkedBackupHandle;
  try {
    if (typeof handle.queryPermission !== 'function' || typeof handle.createWritable !== 'function') {
      setLinkedBackupStatus('unsupported');
      return false;
    }
    if ((await handle.queryPermission({ mode: 'readwrite' })) !== 'granted') {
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

/** Writes are queued so two quick saves can never interleave inside the file. */
function queueLinkedBackupWrite(serializedState) {
  if (!linkedBackupHandle) return;
  linkedBackupWriteQueue = linkedBackupWriteQueue.catch(() => {}).then(() => writeLinkedBackupSnapshot(serializedState));
}

async function ensureReadWritePermission(handle) {
  let permission = await handle.queryPermission({ mode: 'readwrite' });
  if (permission !== 'granted') permission = await handle.requestPermission({ mode: 'readwrite' });
  if (permission !== 'granted') throw new Error('File access was not granted.');
}

/* ---------- Linked backup file: connecting ---------- */

async function createLinkedBackupFile() {
  if (typeof window.showSaveFilePicker !== 'function') {
    setLinkedBackupStatus('unsupported');
    notify('Not supported here', 'This browser cannot link a backup file. Use Download data to save a JSON copy.');
    return;
  }
  try {
    const handle = await window.showSaveFilePicker({ suggestedName: 'TrackFlow-backup.json', types: BACKUP_FILE_TYPES });
    await ensureReadWritePermission(handle);
    linkedBackupHandle = handle;
    await storeLinkedBackupHandle(handle);
    if (!(await writeLinkedBackupSnapshot())) throw new Error('TrackFlow could not write to the selected file.');
    notify(
      'Auto-save is on',
      'TrackFlow will update this file after every change. Keep the file where it is; if you rename or move it, use Relink file.'
    );
  } catch (error) {
    if (error && error.name === 'AbortError') return;
    console.error('TrackFlow could not create linked backup:', error);
    notify('Could not connect the file', error.message || 'The backup file could not be connected.');
  }
}

/** Compares the chosen file with the data on this device, then starts keeping the file up to date. */
async function activateLinkedBackupHandle(handle) {
  const parsed = parseTrackFlowBackup(await (await handle.getFile()).text());
  const remoteTime = Date.parse(parsed.data._lastModifiedAt || parsed.payload.updatedAt || parsed.payload.exportedAt || 0) || 0;
  const localTime = Date.parse(state._lastModifiedAt || 0) || 0;
  let restoreRemote = !hadLocalDataAtStartup && !(state.logs && state.logs.length);
  if (!restoreRemote && remoteTime > localTime) {
    restoreRemote = await confirmDialog({
      title: 'Use the newer file?',
      message: 'The selected backup file is newer than the data on this device. Restore it?',
      confirmLabel: 'Restore newer file'
    });
  }
  linkedBackupHandle = handle;
  await storeLinkedBackupHandle(handle);
  if (restoreRemote) state = parsed.data;
  save();
  ensureCategoryColors();
  renderAll();
  setLinkedBackupStatus('connected');
  notify(
    restoreRemote ? 'Backup restored' : 'File relinked',
    restoreRemote
      ? 'The file was reconnected and its data restored.'
      : 'The file was reconnected. Your current data was kept and the file will now be updated.'
  );
}

async function reconnectLinkedBackupFile() {
  try {
    // Prefer the handle remembered earlier: after a browser restart it usually only needs a fresh permission.
    const remembered = linkedBackupHandle || (await getLinkedBackupHandle());
    if (remembered && typeof remembered.requestPermission === 'function') {
      const granted = await ensureReadWritePermission(remembered).then(
        () => true,
        () => false
      );
      if (granted) {
        await activateLinkedBackupHandle(remembered);
        return;
      }
    }
    // If the handle was lost (for example after reinstalling), the browser requires the user to pick the file again.
    if (typeof window.showOpenFilePicker !== 'function') {
      setLinkedBackupStatus('unsupported');
      notify('Not supported here', 'This browser cannot link a backup file. Use Import data to select a JSON copy.');
      return;
    }
    const [picked] = await window.showOpenFilePicker({ multiple: false, types: BACKUP_FILE_TYPES });
    await ensureReadWritePermission(picked);
    await activateLinkedBackupHandle(picked);
  } catch (error) {
    if (error && error.name === 'AbortError') return;
    console.error('TrackFlow backup reconnect failed:', error);
    notify('Could not relink', error.message || 'This backup file could not be reconnected.');
  }
}

/** Startup: ask the browser to keep storage, then pick up a previously linked file if permission is still granted. */
async function initializeLinkedBackup() {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') navigator.storage.persist().catch(() => {});
    linkedBackupHandle = await getLinkedBackupHandle();
    if (!linkedBackupHandle) {
      setLinkedBackupStatus('not-connected');
      return;
    }
    if (typeof linkedBackupHandle.queryPermission !== 'function') {
      setLinkedBackupStatus('unsupported');
      return;
    }
    if ((await linkedBackupHandle.queryPermission({ mode: 'readwrite' })) !== 'granted') {
      setLinkedBackupStatus('permission-needed');
      return;
    }
    const parsed = parseTrackFlowBackup(await (await linkedBackupHandle.getFile()).text());
    const remoteTime = Date.parse(parsed.data._lastModifiedAt || parsed.payload.updatedAt || parsed.payload.exportedAt || 0) || 0;
    const localTime = Date.parse(state._lastModifiedAt || 0) || 0;
    if (!hadLocalDataAtStartup || remoteTime > localTime) {
      state = parsed.data;
      save();
    } else await writeLinkedBackupSnapshot();
    setLinkedBackupStatus('connected');
  } catch (error) {
    console.warn('TrackFlow could not initialize linked backup:', error);
    setLinkedBackupStatus('permission-needed');
  }
}
