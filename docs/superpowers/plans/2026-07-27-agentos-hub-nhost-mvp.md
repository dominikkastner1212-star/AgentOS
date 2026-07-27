# AgentOS Hub Nhost MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a production-near personal AgentOS backed by Nhost Cloud, with authenticated agent operations, controlled multi-agent runs, knowledge retrieval, approvals and the approved Orbit dashboard.

**Architecture:** The Next.js App Router application uses Nhost Auth, Storage and Hasura GraphQL. Versioned Nhost SQL migrations define PostgreSQL, pgvector and database functions; versioned Hasura metadata defines relationships, roles and team-scoped permissions. A separate Railway worker uses a server-only Nhost admin secret, OpenAI Agents SDK and a policy gate to process queued runs.

**Tech Stack:** Next.js 16, TypeScript, React 19, `@nhost/nhost-js`, Hasura GraphQL, Nhost PostgreSQL with pgvector, OpenAI Agents SDK, Zod, Vitest, Playwright, pnpm and Railway.

## Global Constraints

- Keep all application work inside `agentos-hub/` on branch `codex/agentos-hub-mvp`.
- Use `pnpm`; retain the committed `pnpm-lock.yaml` as the only dependency lockfile.
- Connect to the confirmed Nhost project only with `NEXT_PUBLIC_NHOST_SUBDOMAIN=bdteldypylaspmshvuth` and `NEXT_PUBLIC_NHOST_REGION=eu-central-1`.
- Never expose `NHOST_ADMIN_SECRET`, a database password or `OPENAI_API_KEY` to browser code or `NEXT_PUBLIC_` variables.
- Browser data access must use authenticated Hasura GraphQL requests; Hasura permissions enforce the team boundary.
- Treat external, write and critical tools as approval-required unless the saved agent policy explicitly allows the request.
- Enforce agent runtime, input-token, output-token and cost limits before tool execution and after each model response.
- Preserve the approved light Orbit visual system: lime green is a contextual signature color only.
- Keep Next.js and the worker independent and document both start commands.

## Planned File Structure

```text
agentos-hub/
  app/(auth)/login/page.tsx
  app/(app)/layout.tsx
  app/(app)/dashboard/page.tsx
  app/(app)/agents/page.tsx
  app/(app)/agents/[agentId]/page.tsx
  app/(app)/tasks/page.tsx
  app/(app)/tasks/[taskId]/page.tsx
  app/(app)/approvals/page.tsx
  app/(app)/knowledge/page.tsx
  app/api/agents/route.ts
  app/api/agents/[agentId]/route.ts
  app/api/tasks/route.ts
  app/api/tasks/[taskId]/start/route.ts
  app/api/approvals/[approvalId]/route.ts
  app/api/knowledge/upload/route.ts
  components/orbit/orbit-guide.tsx
  components/dashboard/operations-dashboard.tsx
  components/agents/agent-form.tsx
  components/tasks/task-form.tsx
  components/tasks/run-timeline.tsx
  components/knowledge/source-upload.tsx
  lib/env.ts
  lib/nhost/browser.ts
  lib/nhost/server.ts
  lib/domain/*.ts
  lib/orchestration/*.ts
  lib/knowledge/*.ts
  lib/realtime/use-task-events.ts
  worker/index.ts
  worker/run-task.ts
  worker/tools/*.ts
  nhost/migrations/default/*/up.sql
  nhost/metadata/databases/default/tables/*.yaml
  nhost/seeds/default/*.sql
  tests/unit/*.test.ts
  tests/api/*.test.ts
  tests/e2e/*.spec.ts
  README.md
  railway.toml
```

---

### Task 1: Replace Supabase configuration with the Nhost client foundation

**Files:**
- Modify: `package.json`, `pnpm-lock.yaml`, `.env.example`, `lib/env.ts`, `tests/unit/env.test.ts`
- Create: `lib/nhost/browser.ts`, `lib/nhost/server.ts`, `tests/unit/nhost-config.test.ts`
- Remove: `supabase/config.toml`

**Interfaces:**
- Produces `parsePublicEnv(input): { NEXT_PUBLIC_NHOST_SUBDOMAIN: string; NEXT_PUBLIC_NHOST_REGION: string }`.
- Produces `createBrowserNhostClient()` and `createServerNhostClient()`.

- [ ] **Step 1: Write the failing Nhost environment tests**

```ts
import { describe, expect, it } from 'vitest';
import { parsePublicEnv } from '@/lib/env';

describe('parsePublicEnv', () => {
  it('accepts a Nhost subdomain and AWS region', () => {
    expect(parsePublicEnv({ NEXT_PUBLIC_NHOST_SUBDOMAIN: 'bdteldypylaspmshvuth', NEXT_PUBLIC_NHOST_REGION: 'eu-central-1' }))
      .toEqual({ NEXT_PUBLIC_NHOST_SUBDOMAIN: 'bdteldypylaspmshvuth', NEXT_PUBLIC_NHOST_REGION: 'eu-central-1' });
  });

  it('rejects an invalid region', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_NHOST_SUBDOMAIN: 'bdteldypylaspmshvuth', NEXT_PUBLIC_NHOST_REGION: 'berlin' }))
      .toThrow('NEXT_PUBLIC_NHOST_REGION');
  });
});
```

- [ ] **Step 2: Run the test to confirm the old Supabase implementation fails**

Run: `pnpm test -- tests/unit/env.test.ts`

Expected: FAIL because the schema still expects Supabase variables.

- [ ] **Step 3: Install Nhost and remove obsolete dependencies**

Run:

```powershell
pnpm remove @supabase/ssr @supabase/supabase-js supabase
pnpm add @nhost/nhost-js
```

Set `.env.example` to the following exact variable groups:

```dotenv
NEXT_PUBLIC_NHOST_SUBDOMAIN=bdteldypylaspmshvuth
NEXT_PUBLIC_NHOST_REGION=eu-central-1
NHOST_ADMIN_SECRET=
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
AGENTOS_WORKER_POLL_INTERVAL_MS=1000
```

`NHOST_ADMIN_SECRET` must be commented as server/worker-only.

- [ ] **Step 4: Implement validated client factories**

```ts
import { z } from 'zod';

const publicEnvSchema = z.object({
  NEXT_PUBLIC_NHOST_SUBDOMAIN: z.string().regex(/^[a-z0-9]+$/),
  NEXT_PUBLIC_NHOST_REGION: z.enum(['eu-central-1']),
});

export function parsePublicEnv(input: unknown) {
  return publicEnvSchema.parse(input);
}
```

`lib/nhost/browser.ts` creates `createClient({ subdomain, region })`. `lib/nhost/server.ts` creates a server client with a cookie-backed session storage adapter; it must not configure an admin session. Delete the empty local `supabase/` directory only after confirming it contains no user-authored files.

- [ ] **Step 5: Verify the foundation**

Run: `pnpm test -- tests/unit/env.test.ts tests/unit/nhost-config.test.ts && pnpm lint && pnpm build`

Expected: all commands exit 0.

- [ ] **Step 6: Commit the Nhost foundation**

Run: `git add package.json pnpm-lock.yaml .env.example lib tests supabase && git commit -m "chore: configure Nhost clients"`

### Task 2: Add versioned Nhost schema, vector search and Hasura permissions

**Files:**
- Create: `nhost/migrations/default/1710000000000_agentos_schema/up.sql`
- Create: `nhost/migrations/default/1710000001000_agentos_search/up.sql`
- Create: `nhost/metadata/databases/default/tables/public_agents.yaml`, `public_tasks.yaml`, `public_task_runs.yaml`, `public_run_steps.yaml`, `public_approvals.yaml`, `public_knowledge_chunks.yaml`
- Create: `tests/api/hasura-permissions.contract.test.ts`

**Interfaces:**
- Produces all required tables: `profiles`, `teams`, `team_members`, `agents`, `agent_tools`, `tasks`, `task_runs`, `run_steps`, `memories`, `knowledge_sources`, `knowledge_chunks`, `approvals`, `usage_records`.
- Produces `search_knowledge(p_team_id uuid, p_embedding vector(1536), p_limit integer)`.
- Produces Hasura `user` role permissions limited by `x-hasura-user-id` and team membership.

- [ ] **Step 1: Write failing same-team and foreign-team contract tests**

```ts
it('returns the current team agent to a member', async () => {
  const result = await fixture.userGraphql('query { agents { id } }');
  expect(result.data.agents).toContainEqual({ id: fixture.agentId });
});

it('does not return an agent from another team', async () => {
  const result = await fixture.userGraphql('query { agents { id } }');
  expect(result.data.agents).not.toContainEqual({ id: fixture.foreignAgentId });
});
```

- [ ] **Step 2: Run the contract tests before applying migrations**

Run: `pnpm test -- tests/api/hasura-permissions.contract.test.ts`

Expected: FAIL because the GraphQL schema and fixture queries do not exist.

- [ ] **Step 3: Write the core SQL migration**

The migration starts with:

```sql
SET ROLE postgres;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TYPE public.task_status AS ENUM ('backlog', 'queued', 'running', 'blocked', 'awaiting_approval', 'completed', 'failed', 'cancelled');
CREATE TYPE public.run_status AS ENUM ('queued', 'running', 'completed', 'failed', 'cancelled');
CREATE TYPE public.approval_status AS ENUM ('pending', 'approved', 'rejected', 'expired');
```

Create UUID primary keys, `created_at` and `updated_at` timestamps, foreign keys and check constraints. Every team-owned table carries `team_id`. `agents` stores prompt, model, temperature, tool policy and numeric limits. `memories` and `knowledge_chunks` use `embedding vector(1536)`. Add HNSW cosine indexes for both embedding columns.

- [ ] **Step 4: Add search SQL and Hasura metadata**

Implement the stable SQL function:

```sql
CREATE FUNCTION public.search_knowledge(
  p_team_id uuid,
  p_embedding vector(1536),
  p_limit integer DEFAULT 8
)
RETURNS TABLE (chunk_id uuid, source_id uuid, content text, similarity double precision)
LANGUAGE sql STABLE AS $$
  SELECT kc.id, kc.source_id, kc.content, 1 - (kc.embedding <=> p_embedding)
  FROM public.knowledge_chunks kc
  WHERE kc.team_id = p_team_id
  ORDER BY kc.embedding <=> p_embedding
  LIMIT LEAST(GREATEST(p_limit, 1), 20);
$$;
```

Track every table and function in Hasura metadata. For every `user` role select, insert, update and delete permission, join `team_members` where `user_id` equals `X-Hasura-User-Id`. Restrict `profiles` to the current user. Do not create an anonymous application-data role.

- [ ] **Step 5: Apply migrations to Nhost and execute contracts**

Run from WSL2 or the deployment runner after `nhost login`:

```bash
nhost init --remote
nhost config apply --subdomain bdteldypylaspmshvuth --yes
```

Then run: `pnpm test -- tests/api/hasura-permissions.contract.test.ts`

Expected: the member sees its team data; the foreign team row is absent.

- [ ] **Step 6: Commit data model and permissions**

Run: `git add nhost tests/api && git commit -m "feat: add Nhost agentos schema"`

### Task 3: Implement authentication, protected routes and the Orbit app shell

**Files:**
- Create: `app/(auth)/login/page.tsx`, `app/(auth)/login/login-form.tsx`, `app/auth/verify/route.ts`, `middleware.ts`
- Create: `app/(app)/layout.tsx`, `components/navigation/app-sidebar.tsx`, `components/orbit/orbit-guide.tsx`
- Create: `public/orbit-transparent.png`, `tests/e2e/auth.spec.ts`
- Modify: `app/globals.css`, `app/page.tsx`, `app/layout.tsx`

**Interfaces:**
- Produces `requireUser()` for server pages and route handlers.
- Produces `<OrbitGuide state="ready" | "attention" | "success" message={string} />`.

- [ ] **Step 1: Write the failing authentication browser test**

```ts
test('redirects a visitor from dashboard to login', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
});
```

- [ ] **Step 2: Confirm it fails**

Run: `pnpm test:e2e -- tests/e2e/auth.spec.ts`

Expected: FAIL because the dashboard route is not protected.

- [ ] **Step 3: Implement Nhost email/password session flow**

Use the server Nhost client to validate the session and redirect anonymous users. Login calls `nhost.auth.signInEmailPassword`, displays typed errors and requests a server refresh after success. `app/auth/verify/route.ts` accepts `refreshToken`, calls `nhost.auth.refreshToken`, and redirects to `/dashboard`. Add `http://localhost:3000` to Nhost Allowed Redirect URLs before testing email verification.

Build the responsive sidebar, top actions and Orbit guide using the approved light surface, dark ink and contextual lime tokens. Copy the approved transparent mascot image into `public/orbit-transparent.png`.

- [ ] **Step 4: Run the auth and visual checks**

Run: `pnpm lint && pnpm test:e2e -- tests/e2e/auth.spec.ts && pnpm build`

Expected: logged-out navigation redirects and the production build completes.

- [ ] **Step 5: Commit authentication and shell**

Run: `git add app components lib middleware.ts public tests/e2e && git commit -m "feat: add Nhost auth and Orbit shell"`

### Task 4: Build GraphQL domain clients, agent CRUD and the operations dashboard

**Files:**
- Create: `lib/domain/types.ts`, `lib/domain/agent-schema.ts`, `lib/domain/agents.ts`, `lib/domain/dashboard.ts`
- Create: `app/api/agents/route.ts`, `app/api/agents/[agentId]/route.ts`
- Create: `app/(app)/dashboard/page.tsx`, `app/(app)/agents/page.tsx`, `app/(app)/agents/[agentId]/page.tsx`
- Create: `components/dashboard/operations-dashboard.tsx`, `components/agents/agent-form.tsx`
- Create: `tests/unit/agent-schema.test.ts`, `tests/api/agents-route.test.ts`

**Interfaces:**
- Produces `agentInputSchema` and `DashboardSummary`.
- Produces authenticated `GET|POST /api/agents` and `PATCH|DELETE /api/agents/:agentId`.

- [ ] **Step 1: Write failing validation and inaccessible-agent tests**

```ts
it('rejects an agent without a system prompt', () => {
  expect(() => agentInputSchema.parse({ name: 'Dev', role: 'developer' })).toThrow('systemPrompt');
});

it('returns 404 for a foreign agent', async () => {
  const response = await apiAs(fixture.user).patch(`/api/agents/${fixture.foreignAgentId}`);
  expect(response.status).toBe(404);
});
```

- [ ] **Step 2: Confirm the tests fail**

Run: `pnpm test -- tests/unit/agent-schema.test.ts tests/api/agents-route.test.ts`

Expected: FAIL because schema and routes do not exist.

- [ ] **Step 3: Implement GraphQL-backed agent operations**

Validate each payload with Zod and use the server Nhost session for GraphQL mutations. Return 404 when Hasura returns no accessible record. The editor exposes name, role, system prompt, model, temperature, tool list, permission mode, runtime, token and cost limits. The dashboard fetches agents, current runs, approvals and same-day usage in parallel and renders cards, a live work list and Orbit status without synthetic data once the user is authenticated.

- [ ] **Step 4: Verify agent management**

Run: `pnpm test -- tests/unit/agent-schema.test.ts tests/api/agents-route.test.ts && pnpm build`

Expected: malformed agents are rejected; team boundaries return 404.

- [ ] **Step 5: Commit agent operations**

Run: `git add app components lib tests && git commit -m "feat: add GraphQL agent operations"`

### Task 5: Add tasks, runs, audit events and realtime subscriptions

**Files:**
- Create: `lib/domain/tasks.ts`, `lib/realtime/use-task-events.ts`
- Create: `app/api/tasks/route.ts`, `app/api/tasks/[taskId]/start/route.ts`
- Create: `app/(app)/tasks/page.tsx`, `app/(app)/tasks/[taskId]/page.tsx`
- Create: `components/tasks/task-form.tsx`, `components/tasks/run-timeline.tsx`
- Create: `tests/unit/task-state.test.ts`, `tests/api/task-start-route.test.ts`

**Interfaces:**
- Produces `transitionTask(current, next)`.
- Produces `enqueueTaskRun(taskId, actorId): Promise<{ runId: string }>`.
- Produces team-scoped GraphQL subscriptions for tasks, task runs, run steps and approvals.

- [ ] **Step 1: Write failing state-machine tests**

```ts
it('allows a queued task to run', () => {
  expect(transitionTask('queued', 'running')).toBe('running');
});

it('rejects restarting a completed task', () => {
  expect(() => transitionTask('completed', 'running')).toThrow('completed');
});
```

- [ ] **Step 2: Confirm failure**

Run: `pnpm test -- tests/unit/task-state.test.ts tests/api/task-start-route.test.ts`

Expected: FAIL because no state machine or queue route exists.

- [ ] **Step 3: Implement task lifecycle and timeline**

Create task forms with title, instructions, priority, assignee, parent and dependencies. The start route verifies the authenticated user, inserts a `queued` `task_runs` row, updates the task atomically and appends an initial `run_steps` event. Render event history from GraphQL and subscribe to same-team changes; unsubscribe on unmount. An invalid lifecycle change returns `{ code: 'INVALID_TASK_TRANSITION', message }` with HTTP 409.

- [ ] **Step 4: Verify lifecycle behavior**

Run: `pnpm test -- tests/unit/task-state.test.ts tests/api/task-start-route.test.ts && pnpm build`

Expected: valid starts return 202; terminal tasks cannot restart.

- [ ] **Step 5: Commit tasks and realtime**

Run: `git add app components lib tests && git commit -m "feat: add live task operations"`

### Task 6: Implement policy-gated multi-agent orchestration and approvals

**Files:**
- Create: `lib/orchestration/types.ts`, `lib/orchestration/policy.ts`, `lib/orchestration/manager-plan.ts`
- Create: `worker/index.ts`, `worker/run-task.ts`, `worker/tools/http.ts`, `worker/tools/database.ts`, `worker/tools/knowledge.ts`
- Create: `app/api/approvals/[approvalId]/route.ts`, `app/(app)/approvals/page.tsx`
- Create: `tests/unit/policy.test.ts`, `tests/unit/manager-plan.test.ts`, `tests/api/approval-route.test.ts`

**Interfaces:**
- Produces `evaluateToolCall(request, policy): PolicyDecision`.
- Produces `validateManagerPlan(value, availableAgents): DelegationPlan`.
- Produces `runQueuedTask(runId): Promise<void>`.

- [ ] **Step 1: Write failing policy and delegation tests**

```ts
it('requires approval for an external POST', () => {
  expect(evaluateToolCall(
    { category: 'external', method: 'POST', url: 'https://api.example.test/releases' },
    readOnlyPolicy,
  )).toEqual({ kind: 'approval_required', reason: 'external write requires approval' });
});

it('rejects delegation outside the current team', () => {
  expect(() => validateManagerPlan({ tasks: [{ title: 'x', agentId: foreignAgentId }] }, teamAgents))
    .toThrow('not available to this team');
});
```

- [ ] **Step 2: Confirm failure**

Run: `pnpm test -- tests/unit/policy.test.ts tests/unit/manager-plan.test.ts tests/api/approval-route.test.ts`

Expected: FAIL because policy, planner and approval route do not exist.

- [ ] **Step 3: Implement safe runner and tool set**

The worker polls queued runs using the server-only Nhost admin session. It locks one run, validates agent activation and every limit, persists a `running` step, then invokes the OpenAI Agent. HTTP tools accept only HTTPS allowlisted hosts, redact credentials from logs and enforce a timeout. Database tools accept only named, parameterized read templates. Knowledge tools call `search_knowledge`.

When a policy decision requires approval, insert an immutable `approvals` payload, change task state to `awaiting_approval` and stop. An approved decision requeues the run; a rejected decision cancels it. Normalize every unexpected error to `{ code, message, retryable }` before writing the final run step.

- [ ] **Step 4: Implement manager delegation**

Require the project-manager agent to return JSON containing `summary` and `tasks[]` with `title`, `instructions`, `agentId`, `priority` and `dependsOn`. Validate output with Zod and confirm every agent belongs to the same team. Insert valid child tasks in one transaction. Model output may never grant tool permissions or raise limits.

- [ ] **Step 5: Verify controlled execution**

Run: `pnpm test -- tests/unit/policy.test.ts tests/unit/manager-plan.test.ts tests/api/approval-route.test.ts`

Expected: external writes pause for approval; foreign delegations fail; only a team member can decide an approval.

- [ ] **Step 6: Commit orchestration**

Run: `git add app lib worker tests && git commit -m "feat: add policy gated agent runner"`

### Task 7: Add knowledge ingestion, semantic memory and retrieval UI

**Files:**
- Create: `lib/knowledge/chunk.ts`, `lib/knowledge/embeddings.ts`, `lib/knowledge/search.ts`
- Create: `app/api/knowledge/upload/route.ts`, `app/(app)/knowledge/page.tsx`
- Create: `components/knowledge/source-upload.tsx`, `components/knowledge/search-results.tsx`
- Create: `tests/unit/chunk.test.ts`, `tests/unit/knowledge-search.test.ts`, `tests/api/knowledge-upload-route.test.ts`

**Interfaces:**
- Produces `chunkText(text, options): KnowledgeChunkDraft[]`.
- Produces `searchKnowledge(teamId, query, limit): Promise<KnowledgeMatch[]>`.
- Produces `ingestKnowledgeSource(sourceId): Promise<void>` in the worker.

- [ ] **Step 1: Write failing chunking and authorization tests**

```ts
it('keeps the configured overlap between chunks', () => {
  const chunks = chunkText('a'.repeat(1300), { maxCharacters: 800, overlap: 100 });
  expect(chunks).toHaveLength(2);
  expect(chunks[1].content).toHaveLength(600);
});

it('rejects uploads without a session', async () => {
  expect((await unauthenticatedApi.post('/api/knowledge/upload')).status).toBe(401);
});
```

- [ ] **Step 2: Confirm failure**

Run: `pnpm test -- tests/unit/chunk.test.ts tests/unit/knowledge-search.test.ts tests/api/knowledge-upload-route.test.ts`

Expected: FAIL because the endpoint and ingestion functions do not exist.

- [ ] **Step 3: Implement storage and semantic retrieval**

Accept text, Markdown, PDF and DOCX files up to 15 MB. Store source metadata and its Nhost Storage path before queueing worker extraction. Normalize text, chunk at 800 characters with 100-character overlap, create OpenAI embeddings and write `knowledge_chunks`. Query embeddings call `search_knowledge`; UI results include source title, excerpt and similarity only after the GraphQL team permission succeeds. Store selected durable decisions in `memories` through the same team-scoped retrieval path.

- [ ] **Step 4: Verify ingestion and search**

Run: `pnpm test -- tests/unit/chunk.test.ts tests/unit/knowledge-search.test.ts tests/api/knowledge-upload-route.test.ts`

Expected: chunking is deterministic, anonymous upload is denied and foreign-team knowledge is absent.

- [ ] **Step 5: Commit knowledge capabilities**

Run: `git add app components lib tests && git commit -m "feat: add semantic knowledge base"`

### Task 8: Seed the demo, document deployment and run full verification

**Files:**
- Create: `nhost/seeds/default/1710000002000_agentos_demo.sql`, `scripts/seed-demo.ts`
- Create: `tests/e2e/demo-workflow.spec.ts`, `tests/e2e/approval-flow.spec.ts`
- Create: `README.md`, `railway.toml`, `docs/apache-reverse-proxy.conf`
- Modify: `.env.example`, `package.json`

**Interfaces:**
- Produces `seedDemo(teamId, ownerId): Promise<{ rootTaskId: string }>`.
- Produces a deterministic `Release 1.8 vorbereiten` demo flow.

- [ ] **Step 1: Write failing end-to-end workflow tests**

```ts
test('shows delegated specialist tasks', async ({ page }) => {
  await loginAsDemoUser(page);
  await page.getByRole('button', { name: 'Demo-Workflow starten' }).click();
  await expect(page.getByText('Entwickler-Agent')).toBeVisible();
  await expect(page.getByText('Test-Agent')).toBeVisible();
  await expect(page.getByText('Dokumentations-Agent')).toBeVisible();
});

test('requires approval before a staging API write', async ({ page }) => {
  await loginAsDemoUser(page);
  await page.goto('/approvals');
  await page.getByRole('button', { name: 'Freigeben' }).click();
  await expect(page.getByText('Genehmigt')).toBeVisible();
});
```

- [ ] **Step 2: Confirm the workflow tests fail**

Run: `pnpm test:e2e -- tests/e2e/demo-workflow.spec.ts tests/e2e/approval-flow.spec.ts`

Expected: FAIL because no seeded workflow or approval action exists.

- [ ] **Step 3: Implement deterministic seed data and demo workflow**

Seed developer, test, project-manager, data-analysis, production-planning, UI/UX and documentation agents. The project manager creates the release root task and child tasks for developer, test and documentation. The developer path emits a policy-gated Staging API POST so that the approval queue is populated. Seeded usage records are fixed fixtures; production records use actual returned model usage.

- [ ] **Step 4: Write operations documentation**

README documents Nhost project configuration, allowed redirect URLs, applying migrations, seeding, starting Next.js and worker, test commands and environment variables. `railway.toml` defines the worker start command. `docs/apache-reverse-proxy.conf` keeps `ProxyRequests Off`, proxies `/agentos/` to the Node service and lists `proxy_module`, `proxy_http_module` and `proxy_wstunnel_module` prerequisites. State that the existing Apache/PHP process is a reverse proxy, not the Node worker runtime.

- [ ] **Step 5: Run the full verification suite**

Run:

```powershell
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
```

Expected: lint, unit/API tests, production build and end-to-end scenarios exit 0.

- [ ] **Step 6: Commit the MVP**

Run: `git add . && git commit -m "feat: complete AgentOS Hub Nhost MVP"`

## Plan Self-Review

- Coverage: Tasks 1 through 8 implement Nhost configuration, schema and permissions, authentication, dashboard, agent CRUD, task lifecycle, GraphQL realtime, manager delegation, policy-gated tools, approvals, semantic knowledge, demo data, tests and deployment documentation.
- Scope: Every task produces a testable vertical increment; no task depends on browser-accessible secrets.
- Consistency: `agentInputSchema`, `transitionTask`, `PolicyDecision`, `DelegationPlan`, `searchKnowledge` and `runQueuedTask` are defined before their consumers.
- Safety: Team access is enforced by Hasura permissions and checked again by server routes and the worker policy gate.
