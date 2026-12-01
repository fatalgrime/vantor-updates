# Vantor Updates

A Next.js App Router application with TypeScript, Material UI, Neon PostgreSQL, Drizzle ORM, and a custom NextAuth credentials login. Public changelogs require no account. The repository runs in an explicitly labeled sample-content mode without database credentials; staff writes are disabled until configured. The production seed adds companies and an administrator, **not sample announcements**.

## Run locally

Requires Node.js 22 or later and npm.

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
```

Edit `.env.local`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string with SSL enabled. Server only. |
| `NEXTAUTH_URL` | Canonical application URL, initially `http://localhost:3000`. |
| `NEXTAUTH_SECRET` | A cryptographically random secret, at least 32 bytes. |
| `SEED_ADMIN_EMAIL` | Email for the first super administrator. |
| `SEED_ADMIN_PASSWORD` | Initial password, at least 12 characters and at most 72 UTF-8 bytes. |
| `CRON_SECRET` | Shared server-only secret for the optional Discord delivery worker. |
| `DISCORD_LOG_ENCRYPTION_KEY` | Optional stable encryption secret for Discord webhook URLs. Defaults to `NEXTAUTH_SECRET`. |
| `DISCORD_LOG_INCLUDE_EMAILS` | Optional. Set to `true` only when registered email addresses are authorized for the configured Discord channel. |

Generate a secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` and paste it directly into `.env.local`. Never commit credentials. No environment variable is prefixed `NEXT_PUBLIC_`.

For a fresh database, apply the committed migration and seed:

```powershell
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

Open `http://localhost:3000`. Sign in at `/login` with the seeded account. Super Administrators can change the initial password under Administration → Staff → edit account → Reset password. Remove the seed password from your deployment environment. Re-running the seed never changes an existing user's password. Use `npm.cmd run db:migrate` on a fresh database so it installs the search extension and function as well as the tables.

To explore the public design without Neon, leave `DATABASE_URL` unset. Sample mode is read only and does not expose a demo administrator or pretend to persist content. A configured database failure shows an error; it does not silently substitute samples.

Changing `SEED_ADMIN_EMAIL` in `.env.local` does not rename a database account. To rename an existing administrator, edit its email under Administration → Staff. To create a separate administrator for a new seed email, run `npm.cmd run db:seed` again.

## Content workflow

- Add or edit an update from the staff portal. The Markdown editor includes formatting tools, side-by-side preview, fullscreen, and Markdown file import and export. Unsaved changes can be recovered in the same browser and account. The preview uses the same renderer as the public detail page.
- Upload, paste, or drop still PNG, JPEG, and WebP images up to 3 MB and 16 megapixels. Uploads are decoded and saved in PostgreSQL as optimized WebP images with a maximum edge of 2400 pixels. Markdown receives a stable `/api/assets/…` URL. Use **Insert → Manage images** to edit alternative text and captions or remove an image from the update. Draft images are available to authorized staff and become public when an image is displayed in a published update or used as a company logo. Company icons use Next.js image optimization to download cached thumbnails at the displayed size and preload the matching image rather than the full upload. Original company logos are cached privately in the browser for one day, and optimized thumbnails also use the image cache; replacing a logo creates a new asset URL. Other asset responses use `no-store` so removing the last public reference takes effect on subsequent requests. Previously downloaded files and cached logos cannot be recalled.
- Save a draft, publish immediately, or schedule for a future time. Dates entered in the editor use your browser's local time and are stored as timezone-aware timestamps. Public dates use UTC for consistency.
- Scheduled updates are selected by publication timestamp on every public request, including direct detail URLs and the sitemap. No cron job is needed. Their stored status remains `scheduled` after release; the dashboard displays them as published when due.
- The homepage lists every company with its latest published update, followed by recent updates in chronological order. Company changelogs keep pinned entries first. Featured entries have a small text label. Search and company/category/date filters remain available.
- Manage company name, slug, description, initials, logo, and accent color in Companies. The selected color styles each company's header, buttons, update border, and filter focus states, with readable accents for light and dark themes. Changing a slug changes its public URL; existing links will need updating.
- Activity records include entry snapshots before and after changes and retain deletion snapshots. Administrative actions are recorded with actor and timestamp. Staff can filter visible activity by outcome, company, and UTC date and load older records.
- Public search filters and ranks published updates in PostgreSQL and fetches one page of results at a time. The migration enables the PostgreSQL `pg_trgm` extension for the search index.

Content supports headings, emphasis, lists, links, tables, highlighted code, and uploaded images. Vantor also renders `++underlined text++` and GitHub-style callouts such as `> [!NOTE]`. An uploaded image on its own line can display its Markdown title as a caption. Raw HTML is displayed as text. Upload images through the editor to display them on Vantor.

## Permissions

| Role | Access |
| --- | --- |
| Super administrator | All companies, users, and content; add companies and assign all roles. |
| Company administrator | Publish, schedule, delete, and manage branding for assigned companies. Manage editor/viewer accounts whose entire access is within their assigned companies. |
| Editor | Create and edit drafts for assigned companies; preview and upload images. Administrators review and publish. |
| Viewer | Read published content. No administrative access. |

Company administrators cannot edit accounts shared with a company outside their own access or grant administrator roles. Staff accounts can be disabled rather than deleted, preserving attribution. Permission checks run on the server for every mutation. Password hashes are excluded from client props. Updating an account invalidates existing sessions, and users cannot remove their own administrator access.

## Automated Discord logs

Sign in as `admin@updates.vantor.group` with the Super Administrator role and save the incoming webhook under **Administration → Discord logs**. The previous `DISCORD_LOG_WEBHOOK_URL` environment setting is retired. The panel stores the URL encrypted and shows delivery status without revealing the saved URL. Keep the encryption secret stable between instances. If you rotate it, save the URL again.

For a long-running Node host, set `CRON_SECRET` for the web server and run `npm run discord:worker` as a supervised process with the same secret. The worker polls the local server. Set `DISCORD_WORKER_ORIGIN` on the worker if the server is listening elsewhere. On a serverless host, schedule a GET to `/api/cron/discord-logs` with `Authorization: Bearer <CRON_SECRET>` using the host's scheduler instead. The delivery interval follows the scheduler.

Only new events after configuration are queued. Discord messages batch up to six individually formatted event embeds, each with an event ID and allowlisted context. Staff names and sign-in usernames come from the actor’s account. Registered addresses require the optional server setting above. The branded avatar and footer icon use the public HTTPS `NEXTAUTH_URL`. The queue uses a database lease, Discord rate-limit headers, and exponential backoff. A batch with an unconfirmed outcome is counted in the panel and excluded from retries to avoid duplicate posts. Replacing or removing a webhook clears its queued events.

## Authentication and password management

NextAuth handles credentials, CSRF protection, and encrypted HTTP-only session cookies. Passwords use bcrypt with cost 12. Authentication checks reload the user and memberships so role changes take effect immediately. Unchecked Remember me limits server access to one day; checked limits it to 30 days. The underlying NextAuth cookie can remain for 30 days, but server access expires at the chosen limit.

Login attempts are rate limited per normalized login email in the database, across instances (10 attempts per 15 minutes). Email addresses remain account identifiers; the application sends no email and requires no delivery-service configuration.

Super Administrators reset existing staff passwords in Administration → Staff → edit account. Enter a new password and confirm it, then save. Passwords are validated and hashed with bcrypt, the reset is audited without storing the password in the log, and all previous sessions are invalidated. Company administrators can set initial credentials when creating an assigned staff account, but cannot reset existing passwords. Staff without Super Administrator access should contact a Super Administrator.

Signed-in users can change their password or generate a recovery access key under Preferences → Manage Sign-In Options. Changing the password requires the current password. Generating a key requires an active session and starts a 24-hour cooldown enforced by Neon across devices. Save the key when it is generated. Only its SHA-256 hash is stored. Generating a new key replaces the previous key. To recover an account, select Forgot Password? on the login page and enter the sign-in email, saved key, and a new password. A successful reset consumes the key and revokes existing sessions. A password change also revokes existing sessions. An administrator reset, account disablement, or sign-in email change invalidates the active recovery key.

### Existing installations

Run `npm.cmd run db:migrate` before starting the updated app. The recovery migration adds two nullable columns to `users`. Existing credentials and records are preserved. The earlier migration removes the retired email reset-token table. The application requires no delivery-service environment variables.

## Build and deploy

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd start
```

With the production server running in sample mode, `npm.cmd run test:smoke` checks the public routes, security response headers, the protected dashboard redirect, and missing-update status codes. It assumes the database is unset and the included sample content is active.

After building, `npm.cmd run test:production` starts an isolated production server on an available loopback port, runs the smoke suite, and stops that server. It overrides the database connection with sample mode and disables the Discord worker endpoint's secret, so it never uses the configured database or sends Discord messages. Checks also cover company 404s, missing assets, the brand logo, and production scripts and styles.

Run `npm.cmd run check:production-env` in the deployment environment before release. It checks the PostgreSQL URL, public HTTPS origin, and secret lengths without printing credentials. Local HTTP configuration intentionally fails this production-only check. The check does not open a database connection or change secrets; use a cryptographically random secret with at least 32 bytes for authentication and, when enabled, the Discord scheduler.

The public feed omits author and internal asset metadata, builds its keyword index once per data change, and defers keyword filtering while typing. It still loads the published feed into the browser to support local filters; large archives should move those filters and pagination to server queries before rollout at that scale. Public content and announcement snapshots use a 60-second server cache, invalidated immediately after staff edits. Scheduled publication timestamps are checked on each request against the cached candidates, so a scheduled release does not wait for cache expiry. Direct database edits outside this app can take up to a cache refresh to appear. The sitemap queries only slugs and update timestamps.

Public links prefetch their full destination when hovered, focused, or touched, rather than requesting every visible link in the background. Navigation uses a slim progress bar and inline content placeholders that leave the navbar usable. The footer animation loads only near the viewport and reuses its background and logo images on idle frames; individual block rendering is reserved for interaction effects. It pauses offscreen or in hidden tabs and respects reduced-motion preferences. Use `npm start` after a production build when evaluating speed; `npm run dev` also compiles changed pages and includes development instrumentation.

Deploy to a host supporting the **Node.js Next.js runtime**, such as Vercel or a Node server. Configure the server-side environment variables, use an HTTPS `NEXTAUTH_URL`, run `db:migrate` as a release step, and run the seed once from a secure environment. `npm start` listens on the host's configured `PORT`. This project is not a static export and must not be deployed to static-only hosting. The Sites Cloudflare Worker packaging flow does not directly accept a native Next.js Node build; the requested Next.js stack is preserved here.

Apply migration `0010_account_sessions_and_announcement_types` before deploying the account and announcement changes. Staff with a sign-in cookie issued before this release must sign in again so the site can create a revocable session. Session locations show the approximate country when Vercel supplies it. Other hosts show the location as unavailable.

Before a public release, verify the production database and secret configuration, take a database backup, and check the signed-in flows on the deployed HTTPS origin. If enabled, verify the deployed Discord schedule and a delivery to the authorized channel. Review the published Terms and Privacy Policy against the operator's actual practices, including retention and Discord sharing. Measure performance against the deployed URL and its production data.

Back up Neon before applying production migrations. The application does not need a background scheduler. Fonts load from Google Fonts with local sans-serif fallbacks; self-host Montserrat if your deployment disallows external fonts.

## Project map

- `app/`: public routes, authenticated administration, server actions, auth and image route handlers.
- `components/`: MUI theme, responsive UI, Markdown renderer, staff editor and management dialogs.
- `lib/schema.ts`: companies, users, memberships, entries, activity snapshots, login rate limits, and assets.
- `lib/auth.ts`: credentials authentication, sessions, and distributed attempt limits.
- `lib/policy.ts`: shared authorization/publication predicates.
- `drizzle/`: generated SQL migration and migration metadata.
- `scripts/seed.ts`: idempotent initial company and super administrator setup.
- `tests/`: permission and scheduled-publication boundary tests.

Live Neon persistence, administrative password changes, and authenticated browser workflows require your database and authentication configuration; they cannot be verified in sample mode.

The production dependency audit is clean. The upstream Drizzle migration tooling currently brings four moderate development-only advisory findings through its legacy esbuild loader. That loader is used for CLI configuration, and its vulnerable development-server API is not used by this application. Do not run `npm audit fix --force`, which proposes an incompatible older Drizzle Kit release.
