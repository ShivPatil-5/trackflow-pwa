/*
 * Persistent state: loading, migration and saving.
 * Data lives in localStorage under STORAGE_KEY. Every save also keeps the previous good copy under
 * STORAGE_BACKUP_KEY, so one failed or interrupted write can never wipe the user's records.
 */

const defaultState = () => ({
  settings: { ...DEFAULT_SETTINGS },
  categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
  accounts: DEFAULT_ACCOUNTS.map((a) => ({ ...a })),
  logs: [] // { id, type: 'income' | 'expense' | 'transfer', amount, categoryId, accountId, toAccountId, note, date: 'YYYY-MM-DD', time: 'HH:MM' }
});

/** Brings stored data up to the current schema. Records are never discarded: unknown fields are kept and missing ones get defaults. */
function migrateStoredState(raw) {
  const defaults = defaultState();
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const migrated = { ...defaults, ...source };
  const savedSettings = source.settings && typeof source.settings === 'object' ? source.settings : {};
  migrated.settings = { ...defaults.settings, ...savedSettings };
  if (!CURRENCIES.includes(migrated.settings.currency)) migrated.settings.currency = DEFAULT_SETTINGS.currency;
  if (!['light', 'dark'].includes(migrated.settings.theme)) migrated.settings.theme = DEFAULT_SETTINGS.theme;
  if (!['light', 'liquid'].includes(migrated.settings.glass)) migrated.settings.glass = DEFAULT_SETTINGS.glass;
  if (!Number.isFinite(Number(migrated.settings.decimals))) migrated.settings.decimals = DEFAULT_SETTINGS.decimals;
  migrated.settings.decimals = Math.min(3, Math.max(0, Number(migrated.settings.decimals)));
  migrated.categories = Array.isArray(source.categories) ? source.categories : defaults.categories;
  migrated.accounts = Array.isArray(source.accounts) ? source.accounts : defaults.accounts;
  migrated.logs = Array.isArray(source.logs) ? source.logs : defaults.logs;
  migrated._schemaVersion = STORAGE_SCHEMA_VERSION;
  if (typeof migrated._lastModifiedAt !== 'string') migrated._lastModifiedAt = new Date().toISOString();
  return migrated;
}

let lastGoodSerializedState = null; // what is currently stored, kept as the recovery copy for the next save
let localStateWasFound = false;

/** Reads the saved state. If the main record cannot be parsed, the recovery copy is used and the damaged record is kept aside. */
function loadStoredState() {
  let primaryRaw = null,
    backupRaw = null;
  try {
    primaryRaw = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    console.error('TrackFlow storage read failed:', error);
  }
  try {
    backupRaw = localStorage.getItem(STORAGE_BACKUP_KEY);
  } catch (error) {
    console.error('TrackFlow backup read failed:', error);
  }

  for (const [raw, source] of [
    [primaryRaw, 'primary'],
    [backupRaw, 'backup']
  ]) {
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;
      lastGoodSerializedState = raw;
      localStateWasFound = true;
      if (source === 'backup' && primaryRaw) {
        try {
          localStorage.setItem(STORAGE_CORRUPT_KEY, primaryRaw);
        } catch (_) {
          /* best effort */
        }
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

/** Writes the state to storage. Returns false (after telling the user) if the device refused the write. */
function save() {
  try {
    state._lastModifiedAt = new Date().toISOString();
    const serialized = JSON.stringify({ ...state, _schemaVersion: STORAGE_SCHEMA_VERSION });
    if (lastGoodSerializedState && lastGoodSerializedState !== serialized) {
      try {
        localStorage.setItem(STORAGE_BACKUP_KEY, lastGoodSerializedState);
      } catch (backupError) {
        console.warn('TrackFlow could not refresh its recovery copy:', backupError);
      }
    }
    localStorage.setItem(STORAGE_KEY, serialized);
    lastGoodSerializedState = serialized;
    queueLinkedBackupWrite(serialized);
    return true;
  } catch (error) {
    console.error('TrackFlow could not save local data:', error);
    notify(
      'Could not save',
      'TrackFlow could not store your latest changes on this device. Download your data from Settings while storage is available.'
    );
    return false;
  }
}
