# Backend foundation

## Active architecture

Naghshino uses Neon for dashboard hosting, authentication, and data access. Cloudflare is used only as an external inference API for Workers AI; no Cloudflare Worker or Pages hosting is active.

- Dashboard: static Persian RTL app served by Neon Function `naghshinoapi`.
- Function URL: `https://br-twilight-lake-bhoir9ql-naghshinoapi.compute.c-10.eu-central-1.aws.neon.tech/`
- Function runtime: Node.js 24; active deployment ID 5.
- Auth: Neon Managed Auth (Better Auth).
- Database: Neon Postgres database `naghshino`.
- Data API: Neon Data API with short-lived owner JWTs.
- AI provider: Cloudflare Workers AI REST API, model `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.

The function serves `index.html`, `/api/health`, and the authenticated `POST /api/ai/plan` endpoint. The AI endpoint verifies the supplied Neon JWT against the owner-only `agents` table before calling Cloudflare Workers AI. The Cloudflare Account ID and API token are read only from Neon Function environment secrets (`CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`); they are never sent to the browser, written to Postgres, or committed to GitHub. Do not log these values.

## Owner account

The owner account was created in Neon Auth for the email supplied by the owner. The owner still needs to set its password through the dashboard's **دریافت لینک تنظیم رمز** flow. Email verification is currently not required. New sign-ups are disabled.

## Database security

The Data API exposes only the `public` schema. Anonymous users have no table grants. The authenticated role has CRUD grants on the six company tables, with Row-Level Security enabled on each:

- `agents`
- `tasks`
- `approvals`
- `agent_runs`
- `audit_events`
- `company_settings`

Each table has one `FOR ALL` RLS policy that allows only the owner UUID. The policies use `auth.uid()`. Do not disable RLS, grant anonymous access, or add other owner IDs.

## Current dashboard features

- Owner login and session restoration.
- Read enabled agents from Postgres.
- Read and create tasks in Postgres.
- CEO AI planning endpoint that converts a business goal into up to eight proposed tasks and stores them in Postgres.
- CEO run record written to `agent_runs`.
- Persian RTL responsive dashboard.

## AI setup and limits

This branch replaces the paid OpenAI inference call with Cloudflare Workers AI model `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. It does not require an OpenAI API key or a paid model subscription.

Before AI planning can run after deployment, configure these secrets in the Neon Function environment for `naghshinoapi`:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

Create the token in Cloudflare Dashboard → AI → Workers AI → Use REST API. Use the Workers AI API token template or a custom token with Workers AI Read and Workers AI Edit permissions. Never paste the token into chat or commit it to GitHub.

Cloudflare documents a free allocation of 10,000 Neurons per day on Workers Free. Requests beyond the daily free allocation fail until the daily reset; this project must not automatically upgrade or enable paid billing. Model access and limits can change, so monitor the Workers AI usage page.

**Deployment status:** these changes are staged on branch `zero-cost-cloudflare-ai`. The live Neon Function has not been redeployed by this change. The live dashboard will continue using its existing deployment until the branch is merged and the Neon Function is redeployed.

The AI route creates task proposals only; it does not execute external actions. The seven department records are role definitions, not always-on background workers. There is not yet a background task runner. Payments, public publishing, customer messages, account changes, purchases, and destructive operations must remain behind explicit owner approval.

## Deployment notes

When `index.html` or `functions/naghshinoapi/index.mjs` changes, redeploy `naghshinoapi` with an archive containing both files. The function has no third-party npm dependencies.

Keep credentials out of GitHub. PostgreSQL RLS must remain enabled. Legacy local Node.js + SQLite files remain for reference/development only. Cloudflare Worker, Cloudflare Pages Function, and GitHub Pages hosting files are not part of the active deployment.
