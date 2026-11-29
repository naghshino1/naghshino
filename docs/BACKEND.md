# Backend foundation

## Current architecture

Naghshino is being moved away from Cloudflare to the existing Neon project in Frankfurt.

- Frontend: static Persian dashboard in `index.html`.
- Frontend hosting: GitHub Pages workflow at `.github/workflows/deploy.yml`.
- Authentication: Neon Managed Auth (Better Auth), email + password, OTP email verification.
- Database: Neon Postgres database `naghshino`.
- Browser data access: Neon Data API (PostgREST-compatible).
- Owner identity: the owner account is provisioned in `neon_auth.user`; the browser checks that the signed-in email is the configured owner.
- Authorization: PostgreSQL RLS is enabled on all six company tables. The authenticated role has CRUD grants, but policies permit access only to the owner UUID. Anonymous role has no table grants.

## Neon endpoints

- Auth base URL: `https://ep-rapid-mode-bht5dwmf.neonauth.c-10.eu-central-1.aws.neon.tech/naghshino/auth`
- Data API URL: `https://ep-rapid-mode-bht5dwmf.apirest.c-10.eu-central-1.aws.neon.tech/naghshino/rest/v1`
- Data API exposed schema: `public`
- Allowed browser origin: `https://naghshino1.github.io`

Do not add database connection strings, Auth secrets, passwords, or bearer tokens to GitHub. The browser obtains a short-lived JWT from Neon Auth and sends it to the Data API; PostgreSQL enforces RLS.

## Owner login setup

The owner user has been created, but does not yet have a password. Open the dashboard, use **دریافت لینک تنظیم رمز**, and follow the email sent by Neon Auth. The dashboard implements the password-reset completion flow. Email verification is required before sign-in.

Neon Auth currently allows sign-up at the provider level. This does not grant company data access: RLS policies on every company table are restricted to the owner UUID. Do not relax those policies.

## Tables protected by RLS

- `agents`
- `tasks`
- `approvals`
- `agent_runs`
- `audit_events`
- `company_settings`

Each table has an owner-only `FOR ALL` policy using `auth.uid()`. Re-check policies and grants before exposing additional tables or roles through the Data API.

## Hosting status and one-time setup

GitHub Pages deployment is configured in the repository workflow. GitHub currently rejects automatic Pages enablement because the repository Actions token cannot create the Pages site. One-time owner action required:

1. Open repository Settings → Pages.
2. Under Build and deployment, select **GitHub Actions** as the source.
3. Save. The next push should run the deployment workflow.

Expected project URL: `https://naghshino1.github.io/naghshino/`.

## AI and automation status

CEO AI planning is not connected yet. The dashboard currently supports owner login and task/agent data access. It does not autonomously execute tasks or external actions. Payments, publishing, customer messages, account changes, and destructive operations must remain behind explicit owner approval.

## Neon Function note

A Neon Function named `naghshinoapi` was attempted, but its deployment failed because the direct ZIP bundle did not include the `@neondatabase/serverless` dependency. It is not the active API path and must not be described as healthy or used by the dashboard. The Data API is the current browser data path.

## Legacy development files

The old local Node.js + SQLite server and retired Cloudflare-specific files remain in the repository for reference only. They are not the active production backend. Do not restore the old Cloudflare Worker or token-in-browser flow.
