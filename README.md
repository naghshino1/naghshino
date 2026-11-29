# Naghshino AI Company OS

A Persian RTL, owner-supervised company control room.

## Live architecture

- Dashboard hosting: Neon Functions (Node.js 24), in the same Frankfurt region as the database.
- Authentication: Neon Managed Auth / Better Auth, email + password with OTP verification.
- Database: Neon Postgres.
- Browser data access: Neon Data API.
- Security: PostgreSQL Row-Level Security on all six company tables; only the owner account can read or modify company data.

## Live dashboard

https://br-twilight-lake-bhoir9ql-naghshinoapi.compute.c-10.eu-central-1.aws.neon.tech/

## Current capabilities

- Owner login and session restoration.
- Owner-only access to the seven seeded agents.
- Read and create company tasks in Postgres.
- Persian RTL responsive control-room UI.

## Current limitations

- CEO AI planning is not connected yet.
- Department agents are defined in the database but do not run autonomously.
- No background task runner, external integrations, or automatic publishing/payment actions are active.
- Sensitive or irreversible actions must require explicit owner approval.

## Owner account setup

The owner account has been created in Neon Auth. It does not yet have a password. Open the live dashboard, go to Settings, click **دریافت لینک تنظیم رمز**, and follow the email instructions. Verify the email when prompted, then sign in.

## Source and deployment

- Dashboard source: `index.html`
- Neon Function entry point: `functions/naghshinoapi/index.mjs`
- Backend status and security details: [docs/BACKEND.md](docs/BACKEND.md)

Changes to `index.html` must be redeployed to the Neon Function so the hosted page receives the new version. The retired Cloudflare Worker/Pages code and GitHub Pages workflow are not part of the active deployment.

## Safety

Never commit passwords, database connection strings, Auth secrets, or bearer tokens. PostgreSQL RLS must remain enabled on all company tables. Require explicit owner approval before payments, publishing, sending customer messages, account changes, or destructive operations.
