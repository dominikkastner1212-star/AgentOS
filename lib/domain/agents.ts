import 'server-only';

import { agentRoleSchema, type AgentInput } from '@/lib/domain/agent-schema';
import type { Agent } from '@/lib/domain/types';
import { createServerNhostClient } from '@/lib/nhost/server';

type AgentRow = {
  created_at: string;
  id: string;
  is_active: boolean;
  max_cost_cents: number;
  max_runtime_seconds: number;
  max_output_tokens: number;
  model: string;
  name: string;
  tool_policy: { mode?: string } | null;
  role: string;
  system_prompt: string;
  team_id: string;
  temperature: number;
  updated_at: string;
};

const agentFields = `id team_id name role system_prompt model temperature max_runtime_seconds max_output_tokens max_cost_cents tool_policy is_active created_at updated_at`;

function mapAgent(row: AgentRow): Agent {
  return {
    createdAt: row.created_at,
    id: row.id,
    isActive: row.is_active,
    maxCostCents: row.max_cost_cents,
    maxRuntimeSeconds: row.max_runtime_seconds,
    maxTokens: row.max_output_tokens,
    model: row.model,
    name: row.name,
    permissionMode: row.tool_policy?.mode === 'restricted' ? 'restricted' : 'confirm-critical',
    role: agentRoleSchema.parse(row.role),
    systemPrompt: row.system_prompt,
    teamId: row.team_id,
    temperature: row.temperature,
    toolIds: [],
    updatedAt: row.updated_at,
  };
}

async function currentTeamId() {
  const nhost = await createServerNhostClient();
  const result = await nhost.graphql.request<{ team_members: Array<{ team_id: string }> }>({
    query: 'query CurrentTeam { team_members(limit: 1) { team_id } }',
  });
  const teamId = result.body.data?.team_members[0]?.team_id;
  if (!teamId) throw new Error('No team membership found');
  return teamId;
}

export async function listAgents() {
  const nhost = await createServerNhostClient();
  const result = await nhost.graphql.request<{ agents: AgentRow[] }>({
    query: `query Agents { agents(order_by: { name: asc }) { ${agentFields} } }`,
  });
  return (result.body.data?.agents ?? []).map(mapAgent);
}

export async function createAgent(input: AgentInput) {
  const [nhost, teamId] = await Promise.all([createServerNhostClient(), currentTeamId()]);
  const result = await nhost.graphql.request<{ insert_agents_one: AgentRow | null }>({
    query: `mutation CreateAgent($object: agents_insert_input!) { insert_agents_one(object: $object) { ${agentFields} } }`,
    variables: {
      object: {
        max_cost_cents: input.maxCostCents,
        max_runtime_seconds: input.maxRuntimeSeconds,
        max_output_tokens: input.maxTokens,
        model: input.model,
        name: input.name,
        tool_policy: { mode: input.permissionMode },
        role: input.role,
        system_prompt: input.systemPrompt,
        team_id: teamId,
        temperature: input.temperature,
      },
    },
  });
  const row = result.body.data?.insert_agents_one;
  if (!row) throw new Error('Agent creation failed');
  return mapAgent(row);
}

export async function getAgent(agentId: string) {
  const nhost = await createServerNhostClient();
  const result = await nhost.graphql.request<{ agents_by_pk: AgentRow | null }>({
    query: `query Agent($id: uuid!) { agents_by_pk(id: $id) { ${agentFields} } }`,
    variables: { id: agentId },
  });
  const row = result.body.data?.agents_by_pk;
  return row ? mapAgent(row) : null;
}

export async function updateAgent(agentId: string, input: AgentInput) {
  const nhost = await createServerNhostClient();
  const result = await nhost.graphql.request<{ update_agents_by_pk: AgentRow | null }>({
    query: `mutation UpdateAgent($id: uuid!, $changes: agents_set_input!) { update_agents_by_pk(pk_columns: { id: $id }, _set: $changes) { ${agentFields} } }`,
    variables: {
      changes: {
        max_cost_cents: input.maxCostCents,
        max_runtime_seconds: input.maxRuntimeSeconds,
        max_output_tokens: input.maxTokens,
        model: input.model,
        name: input.name,
        tool_policy: { mode: input.permissionMode },
        role: input.role,
        system_prompt: input.systemPrompt,
        temperature: input.temperature,
      },
      id: agentId,
    },
  });
  const row = result.body.data?.update_agents_by_pk;
  return row ? mapAgent(row) : null;
}

export async function deleteAgent(agentId: string) {
  const nhost = await createServerNhostClient();
  const result = await nhost.graphql.request<{ delete_agents_by_pk: { id: string } | null }>({
    query: 'mutation DeleteAgent($id: uuid!) { delete_agents_by_pk(id: $id) { id } }',
    variables: { id: agentId },
  });
  return result.body.data?.delete_agents_by_pk !== null;
}
