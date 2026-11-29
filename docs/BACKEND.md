# Backend foundation

## Selected backend: Neon Functions + Neon Postgres

Naghshino's API is moving to **Neon Functions**, deployed on the same Neon project and Frankfurt region as the existing Postgres database. This removes Cloudflare from the runtime architecture and avoids a second hosting account.

- API source: `functions/naghshinoapi/index.mjs`
- Function slug: `naghshinoapi`
- Database: existing `naghshino` database; Neon injects `DATABASE_URL` automatically.
- Runtime: Node.js 24.
- Deployment workflow: `.github/workflows/deploy-neon-function.yml`

Neon Functions is included in Neon's Free plan with monthly allowances. Usage beyond free allowances may be billed, so usage must be monitored and the project must remain within the free limits for the zero-budget requirement.

## One-time GitHub setup

Add exactly two GitHub Actions repository secrets:

- `NEON_API_KEY` — preferably a project-scoped Neon API key with access to this project.
- `ADMIN_TOKEN` — a long random bearer token used by the Naghshino API.

Do not paste either value into chat or commit them to the repository. The workflow links the existing project and deploys the function when its source changes.

After deployment, check the function's `/api/health` endpoint. Protected endpoints require `Authorization: Bearer <ADMIN_TOKEN>`.

## API surface

- `GET /api/health` — public database health check.
- `GET /api/agents` — enabled department roles (Bearer token).
- `GET /api/tasks`, `POST /api/tasks`, `PATCH /api/tasks/:id` — task queue.
- `POST /api/ceo/plan` — reserved; AI planning is not active until a zero-cost model and quota are verified.

All protected routes require `Authorization: Bearer <ADMIN_TOKEN>`. Payments, publishing, account changes, customer messages, and destructive operations must remain behind explicit owner approval.

## Local Node.js setup

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set a long random `ADMIN_TOKEN`.
5. Run `npm start`.

The legacy local Node.js + SQLite server remains available for development. The old Cloudflare Worker files are retained temporarily as migration history but are no longer the deployment target.

## Deployment status

The Neon Functions source and GitHub Actions workflow are committed. **The function is not yet deployed**: GitHub repository secrets are private settings that cannot be written through the available GitHub file tools. No Cloudflare Worker has been deployed and no paid service has been used.
