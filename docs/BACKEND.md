# Backend foundation

## Active backend: Neon Functions + Neon Postgres

Naghshino's API is deployed as a Neon Function on the existing Neon project, in the same Frankfurt region as the Postgres database.

- API source: `functions/naghshinoapi/index.mjs`
- Function slug: `naghshinoapi`
- Runtime: Node.js 24
- Invocation URL: `https://br-twilight-lake-bhoir9ql-naghshinoapi.compute.c-10.eu-central-1.aws.neon.tech/`
- Database: existing `naghshino` database; Neon injects the pooled `DATABASE_URL`.
- Authentication: private `ADMIN_TOKEN` deployment environment variable.

## Deployment status

The first deployment completed successfully in Neon (deployment ID 1). The public health endpoint is `/api/health`. The runtime deployment is confirmed; an external HTTP smoke test could not be completed from the development environment, so database connectivity should still be checked by opening that endpoint.

The private API token is stored as a Neon Function environment variable and is not committed to GitHub. Do not paste it into chat or commit it to the repository. Rotate it if it is exposed.

The source of truth for code remains GitHub. Changes to `functions/naghshinoapi/index.mjs` must be redeployed to Neon Functions; GitHub pushes do not automatically update the live function at this time.

## API surface

- `GET /api/health` — public database health check.
- `GET /api/agents` — enabled department roles (Bearer token).
- `GET /api/tasks`, `POST /api/tasks`, `PATCH /api/tasks/:id` — task queue.
- `POST /api/ceo/plan` — reserved; AI planning is not active yet.

All protected routes require `Authorization: Bearer <ADMIN_TOKEN>`. Payments, publishing, account changes, customer messages, and destructive operations must remain behind explicit owner approval.

## Frontend and AI status

The API is deployed, but the existing dashboard has not yet been wired to this endpoint. AI planning is deliberately disabled until a zero-cost model and quota are verified. The API currently manages agents and tasks; it does not autonomously execute tasks or external actions.

## Local Node.js setup

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set a long random `ADMIN_TOKEN`.
5. Run `npm start`.

The legacy local Node.js + SQLite server remains available for development. No Cloudflare Worker is part of the active deployment.
