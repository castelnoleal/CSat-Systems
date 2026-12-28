# Working on this repository

Two apps live here. **CSatS** (`orbit/`) is encrypted and is not edited here. **AttendEase: Shifter** (`shifter/`) is edited in `shifter/src`.

## Changing Shifter

1. Edit files in `shifter/src` only, and commit to `main` (or open a pull request and merge it).
2. GitHub builds the app, opens it in Chrome and tests it (`.github/workflows/shifter.yml`). If that passes, it is released.
3. Every open copy of Shifter reloads itself within a few minutes, once nobody is typing. If the test fails, the old version stays live.

Never edit `shifter/live`, `shifter/version.txt`, `shifter/app.enc`, `shifter/config.enc`, `orbit/`, or the branches `shifter-data` and `csats-data`.

**This repository is public.** Never put names, EIDs, schedules, passwords, tokens or keys in the code, comments or commit messages. Real people, the starting password and the first schedule are in `app.enc`, encrypted, and arrive as `window.SHIFTER_SEED`.

## Where things are

| File in `shifter/src` | What it holds |
|---|---|
| `page.html` | The page and the starting animation. Keep the `/*MARKERS*/` |
| `style.css` | The look. Colours are variables at the top, one set for light and one for dark |
| `js/03-data.js` | Records (`{v, u}`: value and time), saving on the device, undo |
| `js/04-people.js` to `06-tasks.js` | Roles and access, shifts and their colours, tasks |
| `js/07-screens.js` | Every screen: admin home, Schedule, Tasks, Requests, People, and the employee's Today, My week, Notes, Message |
| `js/08-sheets.js` | Pop-up sheets and Settings |
| `js/09-export.js` | Pictures, CSV and calendar files. The layout copies the team's sample sheets |
| `js/10b-excel.js` | Excel exports. The schedule uses the same cells as the picture. The roster export starts from the real uploaded workbook and changes only cells that differ: keep every sheet, column, formula and style |
| `js/10-roster.js`, `13-csats.js` | Roster files, and the employee roster shared with CSatS. The latest uploaded file wins in both. Only roster records and their upload stamp are ever written to `csats-data`, and only by `Csats.push`; share nothing else |
| `js/11-signin.js` | EID and password. No `auth` record means the starting password. `RESET_AT` resets everyone in a release. `Owner`: the admin version is a separate file, only the owner has it, and it opens without a password. Password resets are in Settings, not on Home |
| `js/12-sound.js`, `14-alarms.js` | Click sounds and alarms |
| `js/15-sync.js` | Shared data on the `shifter-data` branch, and self-updating. A message only counts as sent once `Sync.sent(m)` is true. Deleted messages stay deleted, and `Sync.squash` clears them from older versions |
| `js/16-actions.js` | What each button does: `data-a="name"` runs `A.name` |

The files in `js/` are joined in order inside one block, so they share names. Plain JavaScript, no framework.

## Keep these

- Phone first (390 px wide), then desktop. Sticky-note look in light and dark, and the starting animation.
- Change records only through `put()`, so they save, sync and can be undone. Do not rename stored fields: phones already hold data.
- Only ultra admins may change access. People marked `quiet` never show an access badge; keep it that way.
- The task is called **Request GC**, exactly.

Try a change: `node shifter/build.mjs`, then `npm i --no-save --prefix shifter playwright-core@1 && node shifter/test.mjs`.
