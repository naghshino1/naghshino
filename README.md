# Naghshino AI Company OS

A Persian RTL, owner-supervised company control room.

## Zero-cost migration architecture (staged branch)

- Dashboard hosting: Neon Functions (Node.js 24), Frankfurt region.
- Authentication: Neon Managed Auth / Better Auth.
- Database: Neon Postgres with Row-Level Security on all six company tables.
- Browser data access: Neon Data API with owner JWT.
- AI inference: Cloudflare Workers AI REST API using the free Workers allocation; no OpenAI API or paid model provider is required.

## Existing live dashboard

https://br-twilight-lake-bhoir9ql-naghshinoapi.compute.c-10.eu-central-1.aws.neon.tech/

The zero-cost AI migration is staged on branch `zero-cost-cloudflare-ai`; the live Neon deployment has not yet been updated.

## Current capabilities

- Owner login and session restoration.
- Seven seeded agents with department instructions.
- Read and create company tasks in Postgres.
- CEO AI planning endpoint: generate up to eight proposed tasks from a business goal and save them to the task queue.
- Persian RTL responsive control-room UI.

## AI activation

The staged AI route uses Cloudflare Workers AI model `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. It does not call OpenAI and does not require a paid model subscription.

Set these two secrets in the Neon Function environment for `naghshinoapi`:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

Create a Cloudflare Workers AI API token from Cloudflare Dashboard → AI → Workers AI → Use REST API. The token needs Workers AI Read and Workers AI Edit permissions. Never paste the token into chat or commit it to GitHub.

Cloudflare documents 10,000 free Workers AI Neurons per day on Workers Free. When the daily free allocation is reached, further requests fail until the daily reset; this project must not be upgraded automatically. See the [Workers AI pricing page](https://developers.cloudflare.com/workers-ai/platform/pricing/).

## Current limitations

- The CEO creates task proposals; it does not autonomously execute external actions.
- Department agents are role definitions, not always-on background workers.
- No background task runner or external business integrations are active.
- Payments, publishing, customer messages, account changes, purchases, and destructive operations require explicit owner approval.

## Owner account setup

The owner account has been created in Neon Auth. Open the live dashboard, go to Settings, click **دریافت لینک تنظیم رمز**, follow the email instructions, set a password, then sign in.

## Source and deployment

- Dashboard source: `index.html`
- Neon Function entry point: `functions/naghshinoapi/index.mjs`
- Backend details: [docs/BACKEND.md](docs/BACKEND.md)

After merging the zero-cost branch, changes to either deployed source file must be redeployed to the Neon Function. Cloudflare Worker/Pages hosting and GitHub Pages are not part of the active deployment.

## Safety

Never commit passwords, database connection strings, Auth secrets, or bearer tokens. Keep RLS enabled. Require explicit owner approval before payments, publishing, sending customer messages, account changes, purchases, or destructive operations.
