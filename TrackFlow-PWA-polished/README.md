# TrackFlow

A private, offline-first expense tracker that runs in the browser and installs like an app. No account, no server, no tracking: everything is stored on your device.

<p>
  <img src="docs/screenshots/dark-1-records.png" width="19%" alt="Records">
  <img src="docs/screenshots/dark-3-analytics.png" width="19%" alt="Analytics">
  <img src="docs/screenshots/dark-5-summary-compare.png" width="19%" alt="Summary compare">
  <img src="docs/screenshots/dark-7-composer.png" width="19%" alt="Add log">
  <img src="docs/screenshots/light-1-records.png" width="19%" alt="Light theme">
</p>

## Features

**Records**
- Income, expenses and transfers between accounts, each with date, time and note.
- Browse month by month; entries are grouped by day, newest first.
- Tap a log to edit it; the add-log screen opens with its values filled in.
- Calculator keypad for amounts (`+ − × ÷`), custom date calendar and time wheels.

**Wallets**
- Any number of accounts (cash, banks, UPI wallets, savings). Adjust a balance, rename or remove an account.

**Analytics and Summary**
- Monthly donut chart and per-category totals.
- Summary screen: follow one category across a year (trend line), or compare several categories and months side by side. Every default and custom category is available.

**Categories**
- Built-in categories plus your own, each with an icon (34 to choose from).

**Settings**
- Currency (INR, USD, EUR, GBP, JPY, AED), decimal places (0–3), dark / light theme, UI style (Liquid Glass or Standard).

**Data safety**
- Download data / Import data (JSON), or link an auto-saving backup file (Chromium browsers).
- Saved data is migrated between versions, and every save keeps the previous good copy as a recovery point.

**App behaviour**
- Works fully offline after the first visit and installs to the home screen.
- Back button / gesture closes the top-most screen first, then returns to Records.
- Home-screen shortcut "Add log" (`./?action=add`).
- Respects the system "reduce motion" setting.

## Using it

Open the site, then use the browser menu: **Install app** (Chrome, Edge, Android) or **Add to Home Screen** (Safari). Updates are picked up automatically the next time you open the app while online.

Your data lives in this browser's storage. Clearing site data or uninstalling removes it, so use **Settings → Download data** now and then.

## Project structure

```
index.html              page shell
manifest.webmanifest    install metadata and the "Add log" shortcut
sw.js                   service worker (offline support, network-first)
css/app.css             one stylesheet, organised into sections
js/
  config.js             everything meant to be edited: version, links, defaults, timings
  icons.js              inline SVG icon set
  storage.js            load / migrate / save with recovery copy
  backup.js             download, import and linked backup file
  utils.js              formatting, dates, count-up loop, helpers
  glass.js              liquid-glass refraction filter
  ui.js                 sheets, dropdown, dialogs, toast, back button
  screens.js            Records, Wallets, Analytics
  composer.js           add / edit log, date and time pickers
  accounts.js           adjust, rename, remove, add account
  settings.js           Settings and About
  summary.js            Summary screen and charts
  navigation.js         tabs, swiping, month switch
  main.js               startup
icons/                  app icons
```

There is no build step. Scripts are plain files loaded in order from `index.html`; `main.js` must stay last.

## Configuration

Edit `js/config.js`:

| Setting | Purpose |
| --- | --- |
| `APP_VERSION`, `BUILD_DATE` | Shown in About. `APP_VERSION` also names the offline cache. |
| `PROJECT_INFO` | Creator name and the GitHub / LinkedIn links on the About page. |
| `BACK_AT_HOME_EXITS_APP` | `false`: Back never closes the app by accident. `true`: a second Back exits. |
| `MOTION` | Count-up and tab-glide durations (ms). |
| `DEFAULT_SETTINGS`, `DEFAULT_CATEGORIES`, `DEFAULT_ACCOUNTS` | What a fresh install starts with. |
| `CURRENCY_NAMES` | Currencies offered in Settings. |

Colours, glass and spacing are CSS variables in the *Design tokens* section of `css/app.css`.

## Deploying (GitHub Pages)

1. Put these files at the root of the repository (keep the `js`, `css` and `icons` folders).
2. **Settings → Pages**: deploy from the `main` branch, root folder.
3. Open the published address over HTTPS.

## Releasing a new version

1. Change `APP_VERSION` (and `BUILD_DATE`) in `js/config.js`.
2. If you add a file, list it in `APP_SHELL` in `sw.js` and in `index.html`.
3. Commit and push. Installed apps fetch the new files on their next online launch; saved data is kept.

Never change `STORAGE_KEY` in `config.js`: it is how an installed app finds its data.

## Performance

- Animations use transform and opacity so they run on the compositor and follow the display's refresh rate (60 / 90 / 120 Hz).
- One shared animation-frame loop drives every number count-up; one click listener per page instead of one per row.
- Blur is only used on small fixed bars; the "Standard" UI style avoids the refraction filter entirely.

Measured against the previous build with scripted interactions and a 4× slowed CPU: startup script time ‑52 %, tab switching ‑62 %, month switching ‑69 %, opening the Summary ‑50 %. Real frame rates depend on the device.

## Limits

- No cloud sync; moving between devices means Download data → Import data.
- The linked backup file needs the File System Access API (Chromium browsers). Download / Import work everywhere.
- Data is stored per browser and per address.

## Author

Made by [Shiv Patil](https://www.linkedin.com/in/shiv-patil-13b14242b/). Source: <https://github.com/ShivPatil-5/trackflow-pwa>.
