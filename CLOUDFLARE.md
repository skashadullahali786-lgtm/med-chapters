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
