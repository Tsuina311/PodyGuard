# PodyGuard

Live matchmaking for casual multiplayer tabletop events (first game: Magic: The Gathering Commander).

Plan a game night with your playgroup, share guest RSVP links and calendar
downloads, and carry an optional pregame agreement into your event. Hosts can
preview pods and see compatibility, repeat opponents and waiting explanations.
See [Game-night planning and reliability checks](docs/GAME_NIGHTS.md).

## Stack

- **Web:** React, TypeScript, Vite (local)
- **Server:** Node.js, TypeScript, Fastify (local)
- **Database:** remote managed PostgreSQL via `DATABASE_URL` + Drizzle ORM
- **Tooling:** Yarn workspaces

## Architecture (development)

```
React/Vite (localhost)
  → Fastify/Node (localhost)
    → remote managed PostgreSQL (DATABASE_URL)
```

Do **not** run PostgreSQL or Docker for this repository. Database credentials stay in local environment variables and are never committed.

Use **separate** development and production databases.

## Prerequisites

- Node.js 22+
- Yarn 3.8+
- A managed PostgreSQL development database (Neon, Supabase Postgres, Railway, RDS, etc.)

## Quick start

For commit/push checks, browser failure reports, the isolated demo account and
the read-only admin console, see [Developer testing](docs/DEVELOPER_TESTING.md).
On Windows PowerShell this clone also supports `./yarn.cmd` when Yarn is not
installed globally (for example `./yarn.cmd test:e2e:ui`).

```bash
# Install dependencies
yarn install

# Configure remote DB credentials (never commit this file)
cp apps/server/.env.example apps/server/.env
# Edit apps/server/.env and set DATABASE_URL

# Apply schema migrations to the development database
yarn db:migrate

# Run API (health: http://localhost:3001/health)
yarn dev:server

# Run web app (http://localhost:5173)
yarn dev:web

# Phone on the same Wi‑Fi: hot-reloads after each save
yarn dev:phone
# …with API too:
yarn dev:phone --with-api
```

If `DATABASE_URL` is missing, the server exits with a setup message. It will not try to discover or start a local database.

## Deploy a test release

The player-facing site is a static build on **GitHub Pages** (always on). The
API, database, and live updates stay on **Render** (free instances sleep when
idle). Pages starts waking the API while the app downloads. Quick games and
local Limited stay usable during startup. The connection notice leaves the
page interactive, including event setup and QR join preparation.

Host event saves one unfinished setup per account on the device (one shared
guest draft for signed-out hosts). Resume or discard it under Host event.
Invitation details are included, but host PINs and credentials are excluded.
While disconnected, select **Create when connected** and leave the setup
screen open. PodyGuard retries this request when the server is ready. If the
browser closes, reopen the app and enter the same PIN to recover the request.
The server checks the request key, original settings, account and PIN before
returning the same event. Only share the code after the host desk opens.
Scheduled invitations and joining still need a live server.
Returning players can reopen saved seats once the server verifies them.
Quick Play can reuse the previous local setup and recently selected commanders.
Card artwork and new searches can still require a network connection.

After confirming a result offline, leave the tracker open or reopen the same
game on the controlling device. The tracker sends the winning state before
finishing the game. A device that lost control cannot replay the result.
Unsynced participant actions stay with their saved seat. A failed action can
be retried or explicitly discarded without dropping the rest of the queue.
Older unscoped actions require review because their original game is unknown.

Deploy the API and migration `0043_event_creation_keys` before the web client.
Old clients can continue using `POST /events`. New clients use
`POST /events/create-once` and never fall back to a second creation request
on the old endpoint.

Opening the app without internet requires a previous online visit and the
browser's cached shell. Clearing site data removes drafts and offline data.

A scheduled GitHub Action (`Keep API awake`) pings `/health` on a best-effort
cron (nominally every ten minutes). **GitHub scheduled workflows are not a
guarantee** — observed gaps regularly exceed Render’s ~15-minute idle sleep
window, so cold starts still happen. Open phones also share one keepalive among
themselves (storage), so a full table does not multiply the traffic.

For alpha testing, configure a true external uptime monitor (UptimeRobot,
Better Stack, cron-job.org, etc.) against `https://<api-host>/health` with an
interval comfortably under 15 minutes (for example every 5–10 minutes). Do not
rely on GitHub Actions alone to keep Render awake.

Share and print the GitHub Pages URL, not the Render URL. Event links look like
`https://<user>.github.io/PodyGuard/?join=ABC123`. Legacy `#/e/ABC123` links
still open the same join screen.

If a phone cannot join, open `/#/connectivity` on that phone for a privacy-safe
layer check (API, realtime polling, websocket, storage).

## Release version

The app displays the release assigned to its build. The Connectivity screen
also shows the commit, so you can identify the exact deployment. After a squash
merge to `main`, GitHub Actions increments the last release and tags the squash
commit. Pages and Render use the tag for the commit they build. A tag records
the assigned version. The deployment status shows when that build actually went
live.

### Choose a release label

| Bump | Use when | GitHub label |
| --- | --- | --- |
| Patch | Fixes, polish, reliability, or internal work | Optional `release:patch` |
| Minor | Players or hosts gain a backward-compatible capability | `release:minor` |
| Major | Existing clients, sessions, or saved data require a breaking change | `release:major` |

Choose the label before merging. The PR check reports the selected bump. A PR
without a release label uses patch. If several release labels are present, the
highest bump takes precedence. Labels added or removed after merging have no
effect on the release. The root `VERSION` is a fallback for local builds.

### GitHub repository setup

- In **Settings → General → Pull Requests**, enable squash merging and disable
  merge commits and rebase merging.
- Create `release:patch`, `release:minor`, and `release:major` in **Issues → Labels**.
- Allow GitHub Actions to create `podyguard-v*` tags. Use the existing CI checks
  for merge protection.
- If your Render service uses a manually configured build command, match the
  command in `render.yaml` so it reads the assigned release tag.

### 1. API on Render

The included `render.yaml` is the shortest API path:

1. Create a separate production PostgreSQL database and copy its pooled
   `DATABASE_URL`.
2. In Render, create a **Blueprint** from this repository.
3. Enter `DATABASE_URL` when prompted. Render generates and preserves
   `PARTICIPANT_SESSION_SECRET`.
4. Create a private GitHub repository for in-app feedback. Give a fine-grained
   token access only to that repository with **Issues: Read and write**, then
   enter it as `GITHUB_FEEDBACK_TOKEN` and enter `OWNER/REPOSITORY` as
   `GITHUB_FEEDBACK_REPO`. Add the issue labels `type:bug`, `type:ux`,
   `type:idea`, `type:question`, and `source:in-app` to that repository.
5. Deploy. The start command applies committed migrations before accepting
   traffic (Render reserves its dedicated pre-deploy command for paid services).
6. Open `/health` on the Render URL and confirm `ok` and `database: "up"`.

Render still serves a copy of the web app as a fallback. That copy sleeps with
the API, so it is the wrong link for players.

For any other Node host, use the same commands and environment:

```bash
# Build
corepack enable
yarn install --immutable
yarn build

# Start
NODE_ENV=production yarn db:migrate
NODE_ENV=production yarn workspace @podyguard/server start
```

Required production variables on the API host:

- `DATABASE_URL`: production PostgreSQL connection string.
- `PARTICIPANT_SESSION_SECRET`: a long random value, stable across deploys.
- `GITHUB_FEEDBACK_TOKEN`: server-only fine-grained token for the private
  feedback repository.
- `GITHUB_FEEDBACK_REPO`: private repository in `OWNER/REPOSITORY` form.
- `NODE_ENV=production`.

### 2. Always-on site on GitHub Pages

1. In the GitHub repo: **Settings → Pages → Source: GitHub Actions**.
2. **Settings → Secrets and variables → Actions → Variables**:
   - `API_ORIGIN` — Render origin, no trailing slash
     (`https://podyguard.onrender.com`)
   - `PUBLIC_SITE_URL` — **required for correct player QR codes**, usually
     `https://tsuina311.github.io/PodyGuard` (or your custom domain). This is
     baked into the web build as `VITE_PUBLIC_ORIGIN`. Production builds refuse
     to emit player QR codes without a safe public origin.
3. Push to `main`. The Pages workflow builds the web app pointed at that API
   and publishes it. CI also runs a Pages-shaped production web build so a
   broken Pages typecheck cannot stay invisible.

Until `API_ORIGIN` is set, the Pages workflow fails on purpose so a site is
never published that cannot reach the API.

When Render is on a paid always-on plan, keep this split or serve everything
from Render again. The wake screen only appears when `/api/health` fails.

## Install on a phone

The web app ships a manifest, icons, and a service worker, so a deployed release
installs to a home screen and runs without browser chrome — no URL bar stealing
the short side of a phone, and no tab to lose a match behind.

- **iPhone:** Safari, Share, *Add to Home Screen*.
- **Android:** Chrome, menu, *Install app*.

Both require HTTPS, which GitHub Pages has and a LAN dev address does not, so
install from the Pages URL rather than from `yarn dev`.

While the game tracker is open it asks the browser for landscape and fullscreen.
Chrome grants both; WebKit implements neither the orientation lock nor the
manifest's `orientation`, so an iPhone shows a hint to turn the phone instead.

## Workspace scripts

| Script | Description |
|--------|-------------|
| `yarn dev:phone` | Vite on LAN with phone HMR; optional `--with-api` |
| `yarn typecheck` | Typecheck all packages |
| `yarn test:e2e` | Build web + Playwright e2e (memory API, no DB) |
| `yarn test` | Run tests in all packages |
| `yarn test:matching` | Matching engine unit, property, and oracle tests |
| `yarn simulate:matching` | Seeded snapshot + event-loop simulation report |
| `yarn benchmark:matching` | Matcher timing report |
| `yarn simulation:run --scenario NORMAL_FRIDAY_40 --seed 1` | Reproduce one simulated event night |
| `yarn simulation:benchmark --runs 1000` | Benchmark all 23 event-night scenarios and write JSON/CSV artifacts |
| `yarn simulation:sweep --runs 100 --seed-start 1` | Sweep queue-v2 grace periods on one paired scenario/seed grid and write the grace report |
| `yarn simulation:benchmark --runs 1000 --save-baseline queue-v2-alpha` | Same benchmark, then save a compact committed baseline |
| `yarn simulation:compare` | Compare the legacy baseline with the latest compatible artifact (or rerun it) |
| `yarn simulation:compare --baseline legacy-v1 --candidate queue-v2-grace-120s-maxwait-600s` | Side-by-side committed baseline history |
| `yarn simulation:test` | Simulation unit and property tests |
| `yarn simulation:test:heavy` | Simulation matcher baseline and heavier property tests |
| `yarn db:generate` | Generate Drizzle migrations from schema (committed to repo) |
| `yarn db:migrate` | Apply migrations to the database in `DATABASE_URL` |

## Monorepo layout

```
apps/web          Player + organiser UI
apps/server       Fastify API + persistence
packages/shared   Shared types and enums
packages/matching Matchmaking engine + test laboratory
packages/simulation Seeded event-night simulation, benchmarks, and reports
```

See [docs/ROUND_MODE.md](docs/ROUND_MODE.md) for **ROLLING vs synchronized ROUNDS**
operation mode (host / player / display UX and product boundaries), and
[docs/ORCHESTRATION_PATHS.md](docs/ORCHESTRATION_PATHS.md) for how ROLLING,
legacy tournament, Limited, and ROUNDS share the table claim ledger.

Simulation benchmark artifacts are written under the gitignored
`artifacts/simulation/` directory. See
[`packages/simulation/README.md`](packages/simulation/README.md) for metrics,
baseline comparison, and reproducibility details.

Physical Booster Draft, Pick-Two Draft, and Sealed event architecture,
lifecycles, API routes, and MVP boundaries are documented in
[`LIMITED_EVENTS.md`](LIMITED_EVENTS.md).
