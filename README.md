# UnitTrove — Unit Pocket Guide

A zero-dependency, mobile-first static web app prototype for making **local, non-clinical unit information** easier to find during a shift.

The starter cards are prompts, not real workplace directions. Replace them with information verified and approved by your team. The app is not a clinical reference or a replacement for workplace policies.

## What it does

- Search questions and answers, or filter by Equipment, Contacts, Facilities, and Everyday.
- Add, edit, and remove short guide cards.
- Add equipment names to a saved dropdown and record equipment or facility locations.
- Equipment options are created by the user and saved on this device; no inventory is prefilled.
- Use role-based contact details and category-specific prompts when adding or editing guides.
- Save guide content only in the current browser's local storage.
- Cache the app shell for offline use after the first successful load.
- Keep the implementation static: no accounts, server, analytics, external APIs, or dependencies.

## Run locally

Use a local web server (service workers do not work from a `file://` URL):

```sh
python3 -m http.server 8080
```

Open <http://localhost:8080>. To run the unit tests, use Node.js:

```sh
npm test
```

`npm test` prints one row per test file (shown by filename) and a total row. Uncovered branch locations appear in the matching test file's row. It enforces a 100% test pass threshold. Green indicates passing tests, red indicates test failure or a missed pass threshold, and yellow marks uncovered branches without failing the test run. Set `NO_COLOR=1` to disable ANSI colors or `FORCE_COLOR=1` to force them. No test framework dependency is required.

## Publish for free

The app can be hosted as static files on GitHub Pages or another static host. Serve it over HTTPS for installability and service-worker support. No build step is required.

## Privacy and safe use

- Entries remain in this browser on this device; there is no sync or cloud backup.
- Anyone with access to the same browser profile/device may be able to view locally saved entries. Clear the browser's site data before sharing or returning a device.
- Do not enter patient information, passwords, personal contact details, confidential material, or unapproved workplace content.
- Use only current information approved for sharing by the relevant team. Keep clinical guidance in its official source.
- The app does not verify local content, provide clinical recommendations, or determine what is safe for a particular patient or worker.

## Current limitations

- Local storage is device- and browser-specific. Export/import and team sync are not included.
- Offline mode becomes available only after the app has loaded successfully online once.
- Browser storage can be cleared by the user or browser. Keep a separate approved source of truth for important operational content.
- No real workplace information should be used in a public demo or test environment.

## Project files

| File | Purpose |
|---|---|
| `index.html` | Accessible app shell and entry form |
| `app.js` | Rendering, local persistence, and interactions |
| `guide-core.js` | Search, validation, categories, and starter prompts |
| `styles.css` | Responsive mobile-first design |
| `sw.js` | Offline app-shell cache |
| `tests/guide-core.test.js` | Focused unit tests |
| `package.json` | ES module mode and test command; no dependencies |
| `tools/tabular-reporter.js` | Colored test results, uncovered branches, and pass-rate status |
| `manifest.webmanifest`, `icon.svg` | Installable web app metadata |
