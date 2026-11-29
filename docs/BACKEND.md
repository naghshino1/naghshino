# Backend foundation

## Active architecture

Naghshino now uses Neon for hosting, authentication, and data access. Cloudflare is retired from the active path.

- Dashboard: served as static HTML by Neon Function `naghshinoapi`.
- Function URL: `https://br-twilight-lake-bhoir9ql-naghshinoapi.compute.c-10.eu-central-1.aws.neon.tech/`
- Function runtime: Node.js 24; active deployment ID 3.
- Auth: Neon Managed Auth (Better Auth).
- Auth base URL: `https://ep-rapid-mode-bht5dwmf.neonauth.c-10.eu-central-1.aws.neon.tech/naghshino/auth`
- Database: Neon Postgres database `naghshino`.
- Data API: `https://ep-rapid-mode-bht5dwmf.apirest.c-10.eu-central-1.aws.neon.tech/naghshino/rest/v1`
- Data API allowed origin: the Neon Function origin above.

The function serves `index.html` and a small `/api/health` endpoint. The dashboard uses Neon Auth to obtain a short-lived JWT and calls the Data API directly. The function itself does not contain a database password or an application admin token.

## Owner account

The owner account was created in `neon_auth.user` for the email supplied by the owner. It currently has no password and has not yet completed email verification. The dashboard includes the password-reset request and completion flows. On first use, click **دریافت لینک تنظیم رمز**, follow the email, set a password, verify the email if prompted, then sign in.

Email/password authentication is enabled. Neon shared email delivery is configured. Email verification is currently not required; the password-reset link is sent to the owner mailbox.

## Database security

The Data API exposes only the `public` schema. Anonymous users have no table grants. The authenticated role has CRUD grants on the six company tables, with Row-Level Security enabled on each:

- `agents`
- `tasks`
- `approvals`
- `agent_runs`
- `audit_events`
- `company_settings`

Each table has one `FOR ALL` RLS policy that allows only the owner UUID. The policies use `auth.uid()`. Do not disable RLS, grant anonymous access, or add other owner IDs without an explicit owner decision.

## Current dashboard features

- Owner login and session restoration.
- Read enabled agents from Postgres.
- Read and create tasks in Postgres.
- Persian RTL dashboard and navigation.

## AI and automation status

CEO AI planning is not configured. Agent rows are role definitions, not autonomous workers. There is no background task runner, model connection, or external tool execution yet. Payments, public publishing, customer messages, account changes, and destructive operations must remain behind explicit owner approval.

## Deployment notes

The active Neon Function serves the dashboard. When `index.html` changes, redeploy `naghshinoapi` with an archive containing both `index.mjs` and `index.html`. The current function bundle has no third-party npm dependencies.

The repository remains the source of truth. Keep all credentials out of GitHub. The earlier attempt to bundle `@neondatabase/serverless` into a Neon Function failed and is not used; the current function is a dependency-free static host, while Neon Data API handles database access.

Legacy local Node.js + SQLite files remain for reference/development only. Cloudflare Worker, Cloudflare Pages Function, and GitHub Pages deployment files have been removed from the active repository path.
