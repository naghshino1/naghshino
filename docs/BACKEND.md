# Backend foundation

Naghshino currently contains two backend paths:

- **Cloudflare Worker + Neon (recommended zero-budget path):** `worker/index.js` exposes the API and stores company data in the existing Neon Postgres database. Deployment is configured through GitHub Actions.
- **Legacy Node.js + SQLite:** `server/index.js` remains available for local development and deployments to a Node.js host with persistent disk.

## Cloudflare Worker deployment

The workflow `.github/workflows/deploy-worker.yml` deploys the Worker on relevant pushes to `main`, or by manual dispatch. It requires these GitHub Actions repository secrets:

- `CLOUDFLARE_API_TOKEN` — token permitted to deploy Workers and manage Worker secrets.
- `DATABASE_URL` — the Neon Postgres connection string for the existing `naghshino` database.
- `ADMIN_TOKEN` — a long, random API bearer token.

Set the non-secret `CLOUDFLARE_ACCOUNT_ID` as a GitHub Actions repository variable. The workflow transfers `DATABASE_URL` and `ADMIN_TOKEN` to Cloudflare as Worker secrets before deploying. Never commit these values to the repository, put them in `wrangler.toml`, or expose them in frontend JavaScript.

After deployment, verify `/api/health` reports a successful database connection, then call protected endpoints with `Authorization: Bearer <ADMIN_TOKEN>`.

### AI planning

The Worker has a Cloudflare Workers AI binding named `AI`, but no model is selected in configuration yet. AI planning must not be described as active until a currently available model and its free quota are verified and `AI_MODEL` is configured. The CEO planner only proposes and saves tasks; it does not execute external actions.

## Local Node.js setup

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set a long random `ADMIN_TOKEN`.
5. To enable local AI planning, set `AI_API_KEY`, `AI_MODEL`, and optionally `AI_BASE_URL`.
6. Run `npm start`.

The Node server binds to `127.0.0.1` by default. Configure a trusted reverse proxy and HTTPS before remote access. Set `HOST=0.0.0.0` only behind an appropriately secured host/proxy.

## API surface

- `GET /api/health` — public health and configuration status.
- `GET /api/agents` — department roles (Bearer token).
- `GET /api/tasks`, `POST /api/tasks`, `PATCH /api/tasks/:id` — task queue.
- `POST /api/ceo/plan` — ask the configured model to propose and save tasks.
- `POST /api/approvals`, `POST /api/approvals/:id/decision` — human approval queue (legacy Node API).
- `GET /api/audit` — recent audit log (legacy Node API).

All protected routes require `Authorization: Bearer <ADMIN_TOKEN>`. Payments, publishing, account changes, customer messages, and destructive operations must remain behind explicit owner approval.

## Current deployment status

The Worker source, Wrangler configuration, and GitHub Actions workflow are committed. This does **not** mean the Worker is deployed: deployment will remain pending until the three repository secrets and one repository variable are configured and the workflow succeeds. No deployment or paid service is claimed by this document.
