/*
 * TrackFlow configuration.
 * Everything a maintainer is likely to change lives here: identity, defaults, behaviour switches and timings.
 * Loaded first; nothing in this file touches the page.
 */

const APP_NAME = 'TrackFlow';

/** Release number shown in About. It also names the offline cache: bump it whenever you publish a new build. */
const APP_VERSION = '1.2.0';
const BUILD_DATE = '2026-12-19';

/** Creator details and links shown on the About page. Leave a link empty ('') to show it as "not added yet". */
const PROJECT_INFO = {
  creatorName: 'Shiv Patil',
  creatorRole: 'Creator & developer',
  repositoryUrl: 'https://github.com/ShivPatil-5/trackflow-pwa',
  linkedinUrl: 'https://www.linkedin.com/in/shiv-patil-13b14242b/'
};

/** Back button / back gesture. false: it only closes open screens and returns to Records, so it never closes the app by accident. */
const BACK_AT_HOME_EXITS_APP = false;

/** Animation timings in milliseconds. */
const MOTION = {
  countUp: 900, // balances counting up
  tabGlide: 480 // tap on a tab: glide between pages
};

/* ---------- Storage ----------
   STORAGE_KEY must never change between releases: it is how an installed app finds its data. */
const STORAGE_KEY = 'trackflow.v1';
const STORAGE_BACKUP_KEY = 'trackflow.backup.v1'; // previous good copy, used if the main record is damaged
const STORAGE_CORRUPT_KEY = 'trackflow.corrupt.v1'; // damaged record kept aside for inspection
const STORAGE_SCHEMA_VERSION = 3;

/* ---------- Defaults for a fresh install ---------- */
const CURRENCY_NAMES = { INR: 'Indian Rupee', USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound', JPY: 'Japanese Yen', AED: 'UAE Dirham' };
const CURRENCIES = Object.keys(CURRENCY_NAMES);

const DEFAULT_SETTINGS = { currency: 'INR', theme: 'dark', decimals: 2, glass: 'light' };

const DEFAULT_CATEGORIES = [
  { id: 'food', name: 'Food', icon: 'food', type: 'expense' },
  { id: 'transport', name: 'Transport', icon: 'car', type: 'expense' },
  { id: 'rent', name: 'Rent', icon: 'home', type: 'expense' },
  { id: 'shopping', name: 'Shopping', icon: 'bag', type: 'expense' },
  { id: 'bills', name: 'Bills', icon: 'bolt', type: 'expense' },
  { id: 'health', name: 'Health', icon: 'health', type: 'expense' },
  { id: 'fun', name: 'Fun', icon: 'fun', type: 'expense' },
  { id: 'salary', name: 'Salary', icon: 'job', type: 'income' },
  { id: 'gift', name: 'Gift', icon: 'gift', type: 'income' }
];

const DEFAULT_ACCOUNTS = [
  { id: 'gpay', name: 'GPay', icon: 'phone', balance: 0 },
  { id: 'phonepe', name: 'PhonePe', icon: 'phone', balance: 0 },
  { id: 'bank', name: 'Bank account', icon: 'bank', balance: 0 },
  { id: 'cash', name: 'Cash', icon: 'cash', balance: 0 },
  { id: 'savings', name: 'Savings', icon: 'pig', balance: 0 }
];

/** Colours for category badges: fixed for the built-in ones, a rotating palette for custom ones. */
const CATEGORY_COLORS = {
  food: '#C62828',
  transport: '#283593',
  rent: '#6A1B9A',
  shopping: '#EF6C00',
  bills: '#455A64',
  health: '#D84315',
  fun: '#4527A0',
  salary: '#2E7D32',
  gift: '#00695C'
};
const EXTRA_CATEGORY_COLORS = ['#AD1457', '#00695C', '#EF6C00', '#4527A0', '#2E7D32', '#283593'];
