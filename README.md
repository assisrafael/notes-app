# Notes

A local-first markdown note-taking single-page app. Notes live in your browser, work offline and can be installed as a PWA. Built with the software factory.

## Features

- **Markdown**: write notes in markdown and see a rendered, sanitized preview.
- **Folders**: organize notes in nested folders and move a note between them from the editor.
- **Tags**: add tags to notes and filter the list by tag.
- **Search**: full-text search across your notes.
- **Backup**: export all data to a JSON file and import it again (see below).
- **Offline**: after the first visit the app works without a network connection.

## Stack

Svelte 5, TypeScript, Vite, IndexedDB for storage, [marked](https://marked.js.org/) and DOMPurify for markdown, MiniSearch for search, `vite-plugin-pwa` for the service worker and manifest. Tests use Vitest, Testing Library and fake-indexeddb.

## Getting started

Requires Node.js and npm.

```sh
npm install
npm run dev
```

## Scripts

| Script                 | What it does                                      |
| ---------------------- | ------------------------------------------------- |
| `npm run dev`          | Start the Vite dev server                         |
| `npm run build`        | Build the production app into `dist/`             |
| `npm run preview`      | Serve the production build locally                |
| `npm test`             | Run the tests once (`npm run test:watch` watches) |
| `npm run lint`         | Lint with ESLint                                  |
| `npm run format`       | Format all files with Prettier                    |
| `npm run format:check` | Check formatting without changing files           |
| `npm run typecheck`    | Type-check Svelte and TypeScript                  |

## Data storage and backup

All notes and folders are stored in your browser's IndexedDB. Nothing is sent to a server. This means:

- Data is tied to one browser profile and origin. It is not synced across devices.
- Clearing site data, or browser storage eviction, deletes your notes.

To keep your notes safe, use **Export** in the toolbar to download a backup (`notes-backup-<timestamp>.json`) regularly. Use **Import** to restore from such a file, for example in another browser or after clearing data.

## Install as a PWA and use offline

1. Build and serve the app over HTTPS (or `localhost`): `npm run build && npm run preview`.
2. Open it once in a supporting browser (Chrome, Edge, Safari) so the service worker caches the app.
3. Use the browser's install option (the install icon in the address bar, or "Add to Home Screen" on mobile).

Once loaded, the app and your data are available offline, both in the browser and as an installed app. The service worker updates itself when a new version is deployed.
