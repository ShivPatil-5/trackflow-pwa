# TrackFlow PWA — merged GitHub Pages build

This package merges the latest offline repository assets with the recent PWA updates.

## Publish to the existing GitHub Pages repository

1. Extract this ZIP.
2. Open the existing `trackflow-pwa` repository on GitHub.
3. Upload the contents of this folder to the repository root (not into a nested folder).
4. Replace files with matching names and commit to the existing Pages branch.
5. Wait for the Pages deployment to finish.

## Included updates

- Dark + Standard is the default for new installations.
- Existing saved theme/style preferences are preserved.
- Existing `trackflow.v1` local storage key is retained.
- State migration, last-good local recovery copy, JSON export/import, and linked JSON backup file support.
- The linked backup file is rewritten after app saves when the browser supports the File System Access API and permission is available.
- Existing offline icon artwork is retained: 152, 180, 192, and 512 pixel PNGs.
- The 152px and 180px Apple touch icon declarations from the offline HTML are retained.
- The About page keeps the creator, PWA repository, and LinkedIn links; the original Android/app repository link remains removed.
- Service-worker cache version is bumped so the updated app shell is installed.

## Backup limitations

TrackFlow keeps normal app data in browser-local storage. App code updates at the same origin do not intentionally clear that data. The optional linked JSON backup is a user-selected file. The app can remember its file handle in IndexedDB and may reconnect automatically if that handle and permission survive. Browser security does not permit silent access to arbitrary files: after reinstalling, clearing browser data, or losing the saved handle/permission, the user may need to choose **Reconnect existing file** or use **Restore backup** once. Keep a separate copy of the JSON backup in a safe location.

The linked-file feature requires a secure context (HTTPS) and browser support for the File System Access API. If unavailable, use Export backup and Restore backup.

## Verified About menu refresh (2026-12-18)

This build adds a visibly separated PROJECT section after **Add category**, a larger
About card with a forced two-line subtitle, a deterministic top-of-sheet reset, and
a visible build stamp in the About page. `index.html` and `sw.js` also use a new
versioned asset URL/cache name to reduce stale PWA asset issues. See `UPDATE-NOTES.txt`
for the exact publish steps and a safe cache-refresh procedure. The existing
`trackflow.v1` storage key is unchanged.
