# Harta Accesibilității

A mobile accessibility map (an app and a public website) for people with mobility disabilities in Chișinău, Moldova,
built with the NGO MOTIVAȚIE for a Minerva University capstone (Marinela Vodă, advisor
Prof. Volkan). Users find places and see verified accessibility information; registered
users submit assessments of existing places; MOTIVAȚIE reviewers verify every submission
before anything is published. MOTIVAȚIE owns the app, code and data at handover (May 2027).

The author is new to web development. Explain what you do and why, in plain words.

## Read before working

- `docs/decisions.md` — every product and technical decision. **It wins over the PRD**
  where they disagree (the PRD in Google Docs is partly outdated).
- `docs/criteria-and-rules.md` — the 9 criteria, scoring rules, publishing rule, photos.
- `docs/architecture/` — use case, component, sequence and database diagrams (PlantUML).
  The diagrams are the design the code must follow.
- `web/src/db/schema.ts` — the database schema (source of truth for tables).

## Stack

| Part | Technology |
|---|---|
| Mobile app (public) | React Native + Expo, TypeScript, MapLibre (`@maplibre/maplibre-react-native`), Romanian/English |
| Public website + review dashboard + backend | One Next.js app (App Router, TypeScript) on Cloudflare Workers via OpenNext (`@opennextjs/cloudflare`): public pages at `/`, dashboard at `/dashboard`, API at `/api` |
| API for the mobile app | Next.js route handlers under `/api/...` (no Hono, no server actions for mobile) |
| Database | Cloudflare D1 (SQLite) with Drizzle ORM; migrations via drizzle-kit + wrangler |
| Photos | Cloudflare R2, private bucket, short-lived signed URLs |
| Auth | Better Auth (email, Google, Apple), roles: `user`, `reviewer`, `admin` |
| Maps / places | OpenStreetMap: tiles from a tile provider, places imported via Overpass, Nominatim only for admin address lookup |
| Scheduled jobs | Cron Trigger via an OpenNext custom worker |

## Hard rules — never break these

1. **Every API route and every dashboard server action calls `requireRole(...)` first,**
   before reading or writing data. Do not rely on Next.js middleware alone for authorization.
2. **Public routes return only approved data**: current assessments and places with a
   `published_level`. Pending, rejected or hidden data is never public.
3. **Only the approval step publishes.** Only it may change `assessments.is_current` or
   the copied fields on `places` (`published_level`, `has_designated_parking`, `last_verified_at`).
   Admin edits go through the same code path.
4. **Multi-step writes use one D1 batch** (`db.batch([...])`). D1 has no interactive transactions:
   compute everything first, then send one batch.
5. **Every change writes a `change_log` row in the same batch** as the change.
6. **Scoring (rules now, ML later) only writes suggestions**, never published data.
7. **Users cannot create places.** They assess existing places (imported from OpenStreetMap).
   Only admins add a missing place.
8. **Never commit secrets.** Use `.env` / `.dev.vars` and wrangler secrets.
9. **Schema changes go through `schema.ts` + a new migration.** Never edit an applied migration.

## How to work with me

- **Plan first** for anything bigger than a small fix: say which files change and why,
  check it against the diagrams, then wait for my OK.
- **Small steps.** One feature or one table group at a time. Commit after each working step.
- **Explain the code** you write: what each new file does, and anything surprising.
- **Ask before adding a dependency** and say why it's needed.
- **Write tests** for permissions and publishing rules (e.g. an anonymous user can't see
  a pending submission). Run them before saying something is done.
- **If code and diagrams disagree,** stop and tell me. Don't silently change the design.
  When we change the design, update `docs/decisions.md` and the affected diagram.
- Prefer simple, readable code over clever code. MOTIVAȚIE's future volunteer must understand it.

## Repository layout

```
mobile/          Expo app
web/             Next.js app: public website pages + dashboard pages + /api routes + server code
  src/db/        schema.ts, client, queries
  src/server/    requireRole, domain services, rules scoring, change logger, notifications
  drizzle/       migrations (generated; never edit an applied one)
  seed/          sample data for local development only
  test/          check_rules.py (database constraints), auth tests, access-check.sh
  scripts/       make-admin, osm-import (OpenStreetMap import; run with wrangler)
scripts/         MOTIVAȚIE migration (later)
docs/            decisions, criteria, diagrams
```

## Useful commands

Run these from `web/`. Node is installed with fnm: if `node`/`npm` isn't found, run
`eval "$(fnm env)"` first.

- `npm run dev` — the dashboard locally (plain Next.js)
- `npm run preview` — build and run locally in the Workers runtime (closest to production)
- `npm run deploy` — build and deploy to Cloudflare Workers
- `npm run db:generate -- --name <change>` — new migration from schema changes
- `npm run db:migrate:local` — apply migrations to the local D1 database
- `npm run db:seed:local` — load the sample data into the local D1 database
- `npm run db:reset:local` — wipe the local database, then migrate and seed again (stop `npm run dev` first,
  or restart it afterwards: it keeps the deleted database file open)
- `npm run db:check` — verify database constraints against the migrations (Python 3)
- `npm test` — unit tests (roles, passwords, CSV export, change descriptions, scoring rules, approval plan,
  place form checks, places list filters, overview limits, translations, OpenStreetMap import, assessment submissions)
- `npm run demo:data [-- --remove] [--remote]` — add (or remove) ~150 MADE-UP ratings on real places so the map has
  something to show before MOTIVAȚIE's data arrives. Ids start with `demo_`; the map shows a "demo data" banner
  while any exist. Never leave them on the live site once real data is in.
- `bash test/access-check.sh` — signs in as each sample role and checks which dashboard pages
  open (needs `npm run dev` running and the local sample data; local only)
- `npm run make-admin -- <email> [--remote]` — make an existing account admin (first admin only)
- `npm run osm:import [-- --remote] [--apply] [--fresh]` — import/refresh places of Chișinău from OpenStreetMap.
  Without `--apply` it only prints what would change. The download is saved in `web/.osm-cache/` for 24 h.

Local sign-in: after `npm run db:reset:local`, admin@example.com, reviewer@example.com and
ana@example.com have the test password in `seed/dev-accounts.mts` (local database only).

Settings: copy `web/.dev.vars.example` to `web/.dev.vars`. On the live site, secrets are set
with `npx wrangler secret put BETTER_AUTH_SECRET` (and `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`).

## Known gotchas

- Keep `cacheComponents` off in `next.config.ts`: with OpenNext on Workers it makes
  requests hang (opennextjs/opennextjs-cloudflare#1450, #1464).
- Passwords are hashed by `web/src/server/password.ts` (PBKDF2), not Better Auth's default
  scrypt, which is too slow for the Workers free plan.
- `requireRole()` reads the role from the database on every call; a dashboard layout check alone
  isn't enough because layouts don't re-run on every navigation. Each page calls it too.
- Better Auth rate-limits sign-in in production builds (counter resets after 10 quiet seconds).
- Approving, rejecting and admin edits of an assessment live in `web/src/server/review.ts`; the decision
  logic is pure in `approval-plan.ts` (`planApproval`, and `planAdminEdit` which reuses it) and the rules in
  `src/lib/scoring.ts` (shared with the browser). The answer inputs are shared too: `src/components/criterion-fields.tsx`. Drizzle's
  `db.run(sql)` can't go in a `db.batch`; use a query builder (insert/update) with `sql` values.
- Inside `db.batch`, a select that joins two tables with same-named columns (e.g. `places.name` and
  `categories.name`) is read wrongly ("undefined is not valid JSON"). Run that query outside the batch.
- Forms with a `<select>` that can come back with an error: submit them with `onSubmit` +
  `startTransition(() => action(formData))`, not `action={...}`. React resets the form after an
  action, which jumps the select back to its first option (see `places/place-form.tsx`).
- Managing places lives in `web/src/server/places-admin.ts` (writes) and `src/lib/place-input.ts`
  (form checks, pure). It never touches the published fields (hard rule 3).
- Dashboard texts: Romanian by default, English via the RO/EN toggle (`lang` cookie). Server pages use
  `const t = await getT()` (`src/server/lang.ts`), client components `const t = useT()`; both call
  `t("English text")`, which looks the Romanian up in `src/lib/i18n.ts` and falls back to English. Dates:
  `formatDate(date, t.lang)`. Database labels (`{ro, en}`): `t.pick(label)`. Counts: `t.n(3, "place")`.
  Error messages thrown on the server are English keys too; actions wrap them with `t(error.message)`.
- The OpenStreetMap import: decisions in `src/lib/osm-import.ts` (pure, tested), network and SQL in
  `scripts/osm-import.mts`. Categories come from the `categories.osm_tags` column, so changing a category's tags
  changes what the next import brings in. The SQL file runs statement by statement (too big for one batch):
  if a run stops halfway, run it again. Overpass is often "at capacity": the script retries and uses a mirror.
- The public map (`src/components/public-map.tsx`) loads MapLibre inside `useEffect`, so it never reaches the
  server bundle. MapLibre 6 needs its worker file served by the site: `scripts/copy-map-worker.mts` copies it to
  `public/maplibre-gl-worker.mjs` before `npm run dev` and `npm run build` (not committed). MapLibre's CSS makes
  the map box `position: relative`; it sits inside an absolutely positioned box to fill the page.
- Public pages read only through `src/server/public-places.ts` (`listMapPlaces`, `getPublicPlace`,
  `findPlaceByOsm`, `searchPublicPlaces`): active places, and the current assessment only when the place has a
  published level (hard rule 2). The map calls the server through `src/app/actions.ts`: public server actions,
  deliberately without `requireRole()` because they only read public data; every input is checked.
- Signing in: the sign-in/sign-up pages redirect once a session exists (`landingPageFor` in
  `src/lib/after-sign-in.ts`), so the form only refreshes the page. Link to sign-in with `signInLink(page)` to
  come back afterwards; `safeNext` refuses addresses outside this site. Account deletion: `src/server/account.ts`.
- "Assess this place": page `src/app/places/[id]/assess/`, saving in `src/server/submissions.ts`, the pure part in
  `src/server/submission-plan.ts` (tested in `test/submission.test.mts`). It only creates a pending submission;
  the review page approves it like any other. The way in from the map is `src/app/assess/` ("Places near me" via
  `placesNear` in `src/app/actions.ts`, or search); a person's own list is `listMySubmissions` (account page).
- Sign-up asks first name, last name, username (rules in `src/lib/username.ts`, shared with the browser). Better
  Auth's username plugin stores it (`users.username` lower case, `display_username` as typed) and adds
  `/api/auth/sign-in/username`. The `before` hook in `src/server/auth.ts` re-checks sign-up fields and blocks
  changing them through `/api/auth/update-user`. Accounts missing them go to `/account/complete` (`src/server/profile.ts`)
  before assessing (`profileIsComplete`). Local sample: ion@example.com has no username, to try that page.
- Photos: R2 bucket bound as `PHOTOS` (`getCloudflareContext().env.PHOTOS`; simulated locally by `npm run dev`).
  Rules in `src/lib/photo-rules.ts` (shared with the browser), saving in `src/server/submissions.ts`, viewing only
  through `src/app/photos/[id]/route.ts` (checks access per photo). Server actions accept up to 40 MB
  (`next.config.ts`) because the photos travel with the form. The sample data's photo rows have no files (404).
