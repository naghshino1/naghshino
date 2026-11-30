# NEXORA AI Studio — Implementation Blueprint

**Status:** planning foundation  
**Branch:** `nexora-ai-studio`  
**Target:** phone-first AI services studio serving Iran and international clients.

## 1. Business model

NEXORA starts as a service studio, not a self-serve SaaS product. Initial offers:

1. Ecommerce content production (product copy, campaign concepts, social content).
2. Social media strategy and content calendars.
3. Lightweight ecommerce and lead-capture websites.
4. Sales and customer-support workflow automation, only where the client's systems and permissions support it.

Start with a narrow pilot offer and one case study. Do not promise revenue results or fully autonomous marketing.

## 2. Markets

Keep two distinct market configurations under one control room:

- **Iran:** Persian content, local business types, locally appropriate pricing and payment arrangements, local platform availability and legal review.
- **Global:** English content, USD-based proposals where appropriate, international ecommerce and independent brands, and destination-specific marketing/privacy rules.

Each prospect, campaign, content item, and proposal must carry a market field: `iran`, `global`, or `both`.

## 3. Agent roles

Use role-based agents orchestrated by one CEO/orchestrator. Roles are instructions and scoped tools, not separate always-on workers unless a scheduler/worker is actually deployed.

### Marketing
- Chief Marketing Agent: plans priorities, campaign briefs, and weekly reviews.
- Market Intelligence Agent: researches segments, competitors, and buyer needs.
- Lead Finder Agent: finds relevant businesses from public, permitted sources.
- Lead Scoring Agent: scores fit, need evidence, service match, and contact basis.
- Content Marketing Agent: produces bilingual content briefs, posts, and campaign assets.
- SEO Agent: researches keywords and drafts useful landing pages/articles.
- Social Media Agent: prepares channel-specific calendars and publishing packages.
- Outreach Agent: drafts personal, relevant messages; never sends bulk unsolicited messages.
- Sales Conversion Agent: qualifies replies, prepares proposals, and tracks follow-ups.

### Delivery and governance
- Delivery Agent: turns an approved scope into deliverables and milestones.
- QA Agent: checks accuracy, brand fit, language, rights, and brief compliance.
- CEO Agent: coordinates the queue and escalates decisions that require owner approval.

## 4. Customer acquisition workflow

1. Research a market segment and document why it is worth testing.
2. Find business prospects using public and permitted sources.
3. Store business-level information and source evidence in the CRM.
4. Score the prospect against a documented rubric.
5. Prepare a tailored sample or concise audit only when it is useful and truthful.
6. Draft an appropriate message or proposal.
7. Require owner approval before sending any commercial message.
8. Record replies, opt-outs, and next steps in the CRM.
9. Stop contact when asked; respect platform terms and destination-country marketing rules.

Do not scrape private profiles, bypass access controls, fabricate performance claims, or send automated mass DMs/email.

## 5. Core records and data model

Reuse existing owner-scoped tables only where their schema fits. Proposed additions require a reviewed migration before any deployment:

- `prospects`: business, market, source URL, evidence, fit score, status, contact basis, opt-out state.
- `campaigns`: market, channel, audience, objective, status, dates, owner approval.
- `content_assets`: channel, language, brief, draft, asset URL, review status, publication status.
- `proposals`: prospect, service package, scope, price/currency, expiry, approval status.
- `communications`: prospect, channel, draft, sent timestamp, reply status, opt-out.
- `service_packages`: offer, included work, exclusions, delivery time, pricing assumptions.

All owner data must remain protected by authentication and row-level security. Never put credentials in browser code, source control, task notes, or prompts.

## 6. Approval boundaries

Require explicit owner approval for:
- Sending email, DMs, proposals, or other customer messages.
- Publishing or scheduling public posts.
- Quoting final prices, accepting contracts, or making commitments.
- Payments, purchases, account changes, and destructive operations.
- Using customer assets or personal data beyond the documented purpose.

The agents may research, draft, classify, score, prepare, and recommend without taking those external actions.

## 7. Phone-first architecture

- Responsive web dashboard for mobile.
- Authenticated owner session.
- Central task queue and agent-run log.
- Model-provider adapter so free/low-cost providers can be swapped without rewriting workflows.
- Scheduled worker only after hosting, quotas, and reliability are verified.
- Retry limits, usage caps, error logs, and a manual pause switch.
- Exportable task and campaign records.

A ChatGPT app/plugin connection is not an API credential for the external NEXORA application. Gmail and monday.com integrations inside ChatGPT can be used by the assistant in this conversation; the NEXORA app needs its own provider-approved OAuth/API setup before it can access those services independently.

## 8. Rollout

### Phase A — Foundation
- Confirm final brand name and whether the existing Naghshino app is the codebase to extend.
- Audit the current auth, database schema, RLS, live function, and model provider.
- Keep production/main unchanged while building and testing in this branch.
- Align the CRM and operations workflow with the monday.com workspaces.

### Phase B — Controlled marketing MVP
- Add prospect intake and evidence/source tracking.
- Add lead scoring and bilingual campaign briefs.
- Generate content and outreach drafts.
- Add owner approval queue.
- Connect only one channel at a time, starting with email drafts.

### Phase C — Delivery MVP
- Add service packages, project templates, deliverable checklists, and QA.
- Run one internal pilot and one supervised client pilot.
- Measure time per delivery, revision rate, and conversion.

### Phase D — Automation
- Add scheduled research and reporting only after the manual workflow is reliable.
- Keep customer contact and public publishing gated behind approval.
- Set explicit provider usage caps and alerts.

## 9. Existing codebase audit note

The current repository contains an existing Naghshino AI Company OS dashboard and a deployed Neon Function. Before adapting it to NEXORA, reconcile the AI-provider configuration: the README/backend notes describe Cloudflare Workers AI, while the checked-in function source calls the OpenAI Chat Completions API using `OPENAI_API_KEY` and `gpt-4.1-mini`. Verify the deployed function version and secret configuration before changing or redeploying anything.

## 10. Definition of done for the first real MVP

- A prospect can be recorded with market, source, evidence, and contact basis.
- The system can produce a transparent fit score and explain it.
- A campaign brief and outreach draft can be generated in Persian or English.
- The owner can approve, edit, or reject the draft.
- No external message is sent and no post is published without approval.
- All actions are logged, and the system can be paused.
- A complete sample client package passes QA.
