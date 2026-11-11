# Environment checklist

`.env.example` contains placeholders only and is deliberately tracked. Real `.env*`, `.dev.vars*`, keys and tool state are ignored. Configure actual secrets in the relevant platform's secret manager; never in Git or client-exposed variables.

| Name/binding | Current implementation | Requirement |
| --- | --- | --- |
| `DB` | Cloudflare D1 runtime binding | Required on Worker; an object, not a URL/env string |
| `BUCKET` | Private R2 runtime binding | Required for source/figure operations |
| `ASSETS` | Built Cloudflare asset binding | Worker authenticates before asset access |
| `MED_ACCESS_ISSUER` | Verified Access team URL | Current production auth; issuer allowlist is enforced |
| `MED_ACCESS_AUDIENCE` | Verified Access app audience | Current production auth |
| `RESEND_API_KEY`, `MAIL_FROM` | Resend key and sender (e.g. `Med Chapters <noreply@medchapters.in>`) for reader sign-up and password-reset codes | Email-and-password sign-in stays hidden until both are set |
| `MED_EDITOR_EMAILS` | Explicit editor email allowlist | Everyone admitted currently has editor access |
| `MED_CHAPTERS_DIRECT` | Build-time flag in prepare script | Selects production Worker auth; not a Vercel runtime switch |
| `CONNECTORS` | Optional starter service/local preview context | No implemented Med Chapters requirement for a paid connector |
| `CLOUDFLARE_ACCOUNT_ID` | CLI target selection | Administrative context, not authentication by itself |
| `CLOUDFLARE_API_TOKEN` | Optional CLI/server credential | Least privilege; no real value included; existing Mac uses protected OAuth login |
| `CLOUDFLARE_D1_DATABASE_ID` | Proposed administrative value | Current prepare script takes resource IDs as positional arguments instead |
| `D1_GATEWAY_URL`, `D1_GATEWAY_TOKEN` | Proposed future adapter names | Not implemented; staging-only until approval |
| `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Proposed future S3 adapter names | Not implemented; scoped private staging credentials |
| `APP_ORIGIN`, `AUTH_ISSUER`, `AUTH_CLIENT_ID`, `AUTH_CLIENT_SECRET`, `AUTH_SESSION_SECRET` | Proposed future native session config | Not implemented; provider/callback/session design must be completed |
| `MED_TEST_ORIGIN` | Acceptance test base URL | Local/staging only; must never target production for mutating tests |

No `NEXT_PUBLIC_*` secret is required. No paid ChatGPT/Claude/Gemini API key is required. Do not copy starter mock-auth headers or cookies into a Vercel production environment. Record the configured production secret **names**, Access application/policy and owner identity mapping in a private operations vault; do not export secret values into a repository report.
