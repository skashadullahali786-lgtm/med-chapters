# Med Chapters on Cloudflare Workers

This is a private first release. Cloudflare Access authenticates each request and the Worker verifies the Access token and checks an explicit editor email list. Everyone allowed into this release has editor access. Use a separate reader role before admitting general readers.

## Deploy from your Cloudflare account

1. Sign in with `npx wrangler login` and verify the intended account with `npx wrangler whoami`.
2. Enable Cloudflare Zero Trust in that account. Create a D1 database and a private R2 bucket. You can use `npx wrangler d1 create med-chapters` and `npx wrangler r2 bucket create med-chapters-private`.
3. Prepare the build with `node scripts/prepare-cloudflare.mjs <database-id> med-chapters med-chapters-private`.
4. Apply the schema with `npx wrangler d1 migrations apply DB --remote --config dist/server/wrangler.direct.json`. Deploy with `npx wrangler deploy --config dist/server/wrangler.direct.json --no-experimental-provision`. Both bindings point to existing resources. If the account has no `workers.dev` subdomain, Wrangler prompts to register one in an interactive terminal. The Worker denies requests until its Access configuration is set.
5. In the Worker’s Access tab, protect **All traffic** with an Allow policy listing your editor emails. Record the application Audience tag and the Zero Trust team URL, for example `https://your-team.cloudflareaccess.com`.
6. Set the following Worker variables in **Settings → Variables and Secrets**. Keep them in the dashboard or apply them with Wrangler secrets so rebuilding the generated configuration does not require embedding credentials in source.

   | Variable | Value |
   | --- | --- |
   | `MED_ACCESS_ISSUER` | Your HTTPS team URL, without a trailing slash |
   | `MED_ACCESS_AUDIENCE` | The Access application Audience tag |
   | `MED_EDITOR_EMAILS` | Comma-separated editor email addresses |

   To preserve dashboard-managed variables on later deploys, add `--keep-vars` to the deploy command.

7. Test that an anonymous browser is challenged and an authorized editor can read a topic, save progress, and open the editor. Confirm private sources and drafts require sign-in. Connect a custom domain after verifying that the Worker-wide Access policy also covers that domain.

New D1 and R2 resources begin empty. The build includes the sample article. Import existing articles and source files separately if needed. Existing progress uses Sites identity IDs. Cloudflare Access uses a different verified identity, so historical per-user progress requires an explicit identity mapping before import.

[Cloudflare Access for Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)

## Public reading and reader accounts (not live until the steps below are done)

The Worker now serves approved chapters to everyone, trimmed on the server by plan
(`lib/gating.ts`): visitors see the introduction and first two sections; free accounts see the
full notes, two questions and one case; Premium sees everything. Editors are identified only by a
verified Cloudflare Access token (header or `CF_Authorization` cookie) and every editorial API
still answers 401 without it. Identity headers sent by browsers are stripped.

Go-live order (each step needs the owner's approval):

1. Back up (`npm run backup`), then apply migration `0003_reader_accounts.sql` to production:
   `npx wrangler d1 migrations apply med-chapters --remote` (adds the `readers` table only).
2. Set secrets: `npx wrangler secret put MED_SESSION_SECRET` (40+ random characters),
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (Google Cloud OAuth client, redirect URIs
   `https://medchapters.in/auth/google/callback` and the workers.dev equivalent).
3. Deploy (`npm run deploy:production`). Access still protects the whole site, so nothing is
   public yet; check that editing still works.
4. In Zero Trust → Access → Applications → Med Chapters, change the application path to
   `/editor` only (keep "Cookie path attribute" OFF so the editor cookie works site-wide).
   The site becomes public; editors start at `/editor`.
5. When ready for search engines, remove `robots: noindex` in `app/layout.tsx`.

## Reader email-and-password accounts

Readers can create an account with name, email and password. The password only starts working
after they type the 6-digit code emailed to them, so nobody can claim someone else's address.
Passwords are stored as PBKDF2-SHA256 hashes; 8 wrong passwords lock the email for 15 minutes.

Go-live (owner's approval for each step):

1. Back up (`npm run backup`), then run only the new file on the live database (production does
   not track migrations, so do not use `migrations apply`):
   `npx wrangler d1 execute med-chapters --remote --file drizzle/0005_reader_passwords.sql`
   (CREATE TABLE IF NOT EXISTS `reader_passwords`; nothing else changes). If Wrangler cannot write
   its logs, prefix the command with `WRANGLER_LOG_PATH="$PWD/.wrangler/logs"`.
2. Create a free Resend account, add and verify the domain `medchapters.in` (Resend shows the DNS
   records to add in Cloudflare DNS), and create an API key.
3. `npx wrangler secret put RESEND_API_KEY --config dist/server/wrangler.direct.json` and
   `npx wrangler secret put MAIL_FROM --config dist/server/wrangler.direct.json`
   (value: `Med Chapters <noreply@medchapters.in>`).
4. Deploy. The email form appears on /signin once both secrets are set.

## Growth features: reminders, tests, coupons, dashboard (migration 0006)

Adds reminder emails (daily cron at 08:00 India time), the test builder and weekly grand test,
coupons, referral codes, a one-time free trial, reading stats for the owner dashboard, the
coverage map, search inside chapters, synced notes and the image quiz.

Go-live (owner's approval for each step):

1. Back up (`npm run backup`), then run only the new file on the live database:
   `WRANGLER_LOG_PATH="$PWD/.wrangler/logs" npx wrangler d1 execute med-chapters --remote --file drizzle/0006_growth_features.sql`
   It creates four new tables and adds one column (`payments.coupon`). Run it once: the
   ALTER TABLE line fails if repeated, which is harmless but shows an error.
2. Deploy (`npm run deploy:production`). The deploy also registers the daily cron trigger.
3. Optional settings (Workers & Pages → med-chapters → Settings → Variables):
   `TRIAL_DAYS` (default 7; `0` turns the free trial off) and `MAIL_DAILY_LIMIT`
   (default 90 reminder emails a day, under Resend's free 100/day; raise it on a paid plan).
4. Make coupons on Manage → Members → Coupons. Referral codes (starting with MC) are made
   automatically for each reader on their Progress page.

## Weekly backup and error alerts

- Every Sunday at 08:00 India time the Worker copies every database table to the private R2
  bucket under `backups/<date>/` (one JSON file per table plus `manifest.json`). The last 12
  weekly copies are kept; older ones are removed by the same job. Manage → Dashboard → Weekly
  backups lists them, downloads any file and has "Back up now".
- These copies live in the same Cloudflare account. Keep downloading an off-site copy now and
  then (`npm run backup` on the Mac, or the Dashboard downloads).
- Error alerts: set the plain variable `ALERT_EMAIL` (Workers & Pages → med-chapters → Settings →
  Variables) to the owner's email. Server errors, a failed backup or failed reminder run then
  send an email, at most one per kind every 30 minutes. Uses the same Resend sender.
