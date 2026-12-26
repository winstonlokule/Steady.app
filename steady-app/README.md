# STEADY app

Log routines, tasks and exercises, keep records, and watch your progress in charts.
Built as a website first (Expo + React Native + TypeScript), then the same code becomes the phone app.

## Run it on your computer
    npm install
    npx expo start        # press w for the website, or scan the QR code with Expo Go
    npm test              # plan rules and sync checks

## Put the website online (GitHub Pages)
1. Push this folder to the `main` branch of the `Steady.app` repository.
2. In the repository: Settings > Pages > Build and deployment > Source: **GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` builds and publishes it. The site address is
   `https://<your-username>.github.io/Steady.app/`.
If the repository is ever renamed, change `experiments.baseUrl` in `app.json` to match.

## Where your data lives
- Website: in the browser (IndexedDB), per browser and per address.
- Phone app: SQLite on the phone.
- To share data between devices: Settings > Sync, using a GitHub token with only the "gist" permission.
- To move data once: Settings > Backup, then Choose backup file on the other device.

## Layout
    App.tsx              tabs, saving, sync timing
    src/rules.ts         49-day cycle, scheduling, scores, units (no UI)
    src/seed.ts          the built-in STEADY plan and daily routines, plus the one-time update of older data
    src/store/           sqlite.ts (phone), sqlite.web.ts (website), preview.ts (single-file preview)
    src/screens/         Today, Plans, Progress, Settings
    src/backup.ts        backup, restore, import from the old STEADY page
    src/pickFile*.ts     choose a backup file
    src/sync.ts          GitHub Gist sync

## The built-in STEADY week
Day 1 Bodyweight A, 2 Weights A, 3 Holds A, 4 Bodyweight B, 5 Weights B, 6 Holds B, 7 Rest.
Planks (days 1, 3, 5) and the wall-lean seat (days 2, 4, 6) take turns. Jump rope, 200 reps, on days 1 and 4.
Every activity can be edited in the Plans tab.

## How it counts
- A STEADY plan repeats every 49 days from its latest start date. A rest week pauses the count.
- Each entry is sets × amount in reps, secs or mins, plus kg for weighted activities.
- Completion: Done = 1, Partial = 0.5, anything scheduled but not logged = 0.
- Editing an activity's days also changes how past days are scored.

## Not carried over from the old page yet
Daily timetables, work days and Kenyan public holidays, the reference guides.

## Checked
Website build served from the Pages path, clicked through in Chromium at phone width, light and dark.
The phone version (SQLite) has not been run on a device since the last changes.
