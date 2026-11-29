# Naghshino Agent Architecture

## Project rule
Continue the existing Naghshino repository. Do not create a parallel company project. The operating budget is zero: no paid APIs, subscriptions, credits, or servers may be introduced.

## Verified infrastructure (2026-11-30)
- GitHub repository: `naghshino1/naghshino`, default branch `main`.
- Neon project: `naghshino`, region `aws-eu-central-1`.
- Neon default branch: `main`.
- The Neon database was empty before bootstrap. The initial schema and seven agent roles have now been created.
- The GitHub repository has a Persian RTL dashboard and a Node.js/SQLite prototype. The README explicitly states that agents are not yet live autonomous workers.
- No Neon Functions are deployed yet.

## Agent organization
- CEO / executive: turns owner goals into task plans and coordinates departments.
- Finance: budgets and reporting; no autonomous payments or banking.
- Marketing: audience research, campaigns, content calendar; publishing requires approval.
- Sales: product, funnel, order analysis; no unapproved pricing or commitments.
- Operations: workflows, follow-up, quality control.
- Research & Development: market, competitor, and technology research.
- Customer Support: classify requests and draft replies; sending requires approval.

## Database tables
- `agents`: department identities and instructions.
- `tasks`: persistent work queue, assignment, priority and status.
- `approvals`: owner approval gate for external or irreversible actions.
- `agent_runs`: execution lifecycle and JSON input/output.
- `audit_events`: append-only operational audit trail.
- `company_settings`: persistent configuration.

## Safety boundaries
The system may research, draft, classify, plan and prepare work autonomously. It must not send customer messages, publish content, spend money, change accounts, delete user data, or make external irreversible changes without explicit owner approval.

## Delivery sequence
1. Keep the existing dashboard and repository; do not rebuild them.
2. Implement a secure API adapter for Neon Postgres and validate owner authentication.
3. Connect CEO planning to a free/local model provider only after verifying a genuinely zero-cost route.
4. Implement queued department runs, retries, timeouts, audit events and approval gates.
5. Connect read-only research and content preparation workflows.
6. Add external publishing/sending only behind explicit approval and only where free official APIs permit it.
7. Deploy and verify availability, persistence, security and actual free-tier limits before calling the system always-on.

## Important deployment limitation
A free plan or a successful database connection does not by itself prove that background workers, scheduled execution, model inference, or 24/7 hosting are free. Verify each service's current limits before enabling it. Never put API keys or admin tokens in browser code or GitHub.
