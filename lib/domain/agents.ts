import 'server-only';

import { requireUser } from '@/lib/auth';
import { agentRoleSchema, type AgentInput } from '@/lib/domain/agent-schema';
import type { Agent } from '@/lib/domain/types';
import { ensureAgentosSchemaTracked } from '@/lib/nhost/metadata';
import { createAdminNhostClient } from '@/lib/nhost/server';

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

export async function getCurrentTeamId() {
  await ensureAgentosSchemaTracked();
  const [nhost, user] = await Promise.all([Promise.resolve(createAdminNhostClient()), requireUser()]);
  const result = await nhost.graphql.request<{ team_members: Array<{ team_id: string }> }>({
    query: 'query CurrentTeam($userId: uuid!) { team_members(where: { user_id: { _eq: $userId } }, limit: 1) { team_id } }',
    variables: { userId: user.id },
  });
  const existingTeamId = result.body.data?.team_members[0]?.team_id;
  if (existingTeamId) return existingTeamId;

  const teamResult = await nhost.graphql.request<{ insert_teams_one: { id: string } | null }>({
    query: 'mutation CreatePersonalTeam($name: String!, $slug: String!, $userId: uuid!) { insert_teams_one(object: { name: $name, slug: $slug, created_by: $userId }) { id } }',
    variables: {
      name: 'Mein AgentOS',
      slug: `workspace-${user.id.replaceAll('-', '')}`,
      userId: user.id,
    },
  });
  const teamId = teamResult.body.data?.insert_teams_one?.id;
  if (!teamId) throw new Error('Personal team creation failed');

  await nhost.graphql.request({
    query: 'mutation AddTeamOwner($teamId: uuid!, $userId: uuid!) { insert_team_members_one(object: { team_id: $teamId, user_id: $userId, role: owner }) { id } }',
    variables: { teamId, userId: user.id },
  });
  return teamId;
}

export async function listAgents() {
  const [nhost, teamId] = await Promise.all([Promise.resolve(createAdminNhostClient()), getCurrentTeamId()]);
  const result = await nhost.graphql.request<{ agents: AgentRow[] }>({
    query: `query Agents($teamId: uuid!) { agents(where: { team_id: { _eq: $teamId } }, order_by: { name: asc }) { ${agentFields} } }`,
    variables: { teamId },
  });
  return (result.body.data?.agents ?? []).map(mapAgent);
}

export async function createAgent(input: AgentInput) {
  const [nhost, teamId] = await Promise.all([Promise.resolve(createAdminNhostClient()), getCurrentTeamId()]);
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
  const [nhost, teamId] = await Promise.all([Promise.resolve(createAdminNhostClient()), getCurrentTeamId()]);
  const result = await nhost.graphql.request<{ agents: AgentRow[] }>({
    query: `query Agent($id: uuid!, $teamId: uuid!) { agents(where: { id: { _eq: $id }, team_id: { _eq: $teamId } }, limit: 1) { ${agentFields} } }`,
    variables: { id: agentId, teamId },
  });
  const row = result.body.data?.agents[0] ?? null;
  return row ? mapAgent(row) : null;
}

export async function updateAgent(agentId: string, input: AgentInput) {
  const [nhost, teamId] = await Promise.all([Promise.resolve(createAdminNhostClient()), getCurrentTeamId()]);
  const result = await nhost.graphql.request<{ update_agents: { returning: AgentRow[] } }>({
    query: `mutation UpdateAgent($id: uuid!, $teamId: uuid!, $changes: agents_set_input!) { update_agents(where: { id: { _eq: $id }, team_id: { _eq: $teamId } }, _set: $changes) { returning { ${agentFields} } } }`,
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
      teamId,
    },
  });
  const row = result.body.data?.update_agents.returning[0] ?? null;
  return row ? mapAgent(row) : null;
}

export async function deleteAgent(agentId: string) {
  const [nhost, teamId] = await Promise.all([Promise.resolve(createAdminNhostClient()), getCurrentTeamId()]);
  const result = await nhost.graphql.request<{ delete_agents: { affected_rows: number } }>({
    query: 'mutation DeleteAgent($id: uuid!, $teamId: uuid!) { delete_agents(where: { id: { _eq: $id }, team_id: { _eq: $teamId } }) { affected_rows } }',
    variables: { id: agentId, teamId },
  });
  return (result.body.data?.delete_agents.affected_rows ?? 0) > 0;
}
