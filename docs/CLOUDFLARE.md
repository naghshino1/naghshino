# Cloudflare Pages deployment

The static site is published from the repository root. The Pages Function in `functions/api/[[path]].js` adds an API at `/api/*`; it requires a Cloudflare D1 database binding named `DB`.

## One-time Cloudflare setup

1. In Cloudflare Dashboard, open **Workers & Pages** and select the `naghshino` Pages project.
2. Create a D1 database named `naghshino-db`.
4. In the Pages project's **Settings → Functions → D1 database bindings**, bind variable name `DB` to that database.
5. Add these server-side variables under **Settings → Variables and Secrets**:
   - `ADMIN_TOKEN`: a long random secret (Secret).
   - `AI`: Workers AI binding (required for AI planning).
   - `AI_MODEL`: optional Workers AI model identifier; defaults to `@cf/meta/llama-3.1-8b-instruct`.
6. Open the D1 database's **Console** and run the SQL files in order: `migrations/0001_initial.sql`, then `migrations/0002_approvals.sql`.
7. Trigger a new Pages deployment.

The API health check is `/api/health`. Authenticated endpoints use `Authorization: Bearer <ADMIN_TOKEN>`: `GET /api/agents`, `GET/POST /api/tasks`, `PATCH /api/tasks/:id`, `POST /api/ceo/plan`, `GET/POST /api/approvals`, `POST /api/approvals/:id/decision`, and `GET /api/audit`.

## Important

- The Pages Function is a server-side API; do not put `ADMIN_TOKEN` in HTML, browser storage, or Git.
- Workers AI is accessed through the `AI` binding; no external model-provider API key is used by this implementation.
- A D1 database ID is specific to the Cloudflare account and must be supplied by the account owner. The placeholder in `wrangler.toml` must be replaced before Wrangler-based deployment/migrations.
- AI planning is disabled until the owner configures the Workers AI binding. Check Cloudflare's current Workers AI quotas and pricing before relying on sustained usage.
- The approval queue is persisted in D1. Only an authenticated owner token can create, review, approve, or reject approval requests.
- Apply every migration exactly once and in numeric order before using endpoints that depend on its tables.
- This is an MVP planning API, not a fully autonomous agent team. External actions remain out of scope and require explicit owner approval.
