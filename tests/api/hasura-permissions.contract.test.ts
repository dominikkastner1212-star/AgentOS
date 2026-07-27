import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const projectRoot = process.cwd();
const schemaMigrationPath = path.join(
  projectRoot,
  'nhost/migrations/default/1710000000000_agentos_schema/up.sql',
);
const searchMigrationPath = path.join(
  projectRoot,
  'nhost/migrations/default/1710000001000_agentos_search/up.sql',
);
const agentsMetadataPath = path.join(
  projectRoot,
  'nhost/metadata/databases/default/tables/public_agents.yaml',
);
const knowledgeMetadataPath = path.join(
  projectRoot,
  'nhost/metadata/databases/default/tables/public_knowledge_chunks.yaml',
);
const profilesMetadataPath = path.join(
  projectRoot,
  'nhost/metadata/databases/default/tables/public_profiles.yaml',
);
const teamsMetadataPath = path.join(
  projectRoot,
  'nhost/metadata/databases/default/tables/public_teams.yaml',
);

async function readContractArtifact(filePath: string) {
  return readFile(filePath, 'utf8');
}

async function userGraphql(query: string) {
  const endpoint = process.env.NHOST_TEST_GRAPHQL_ENDPOINT;
  const accessToken = process.env.NHOST_TEST_USER_ACCESS_TOKEN;

  if (!endpoint || !accessToken) {
    throw new Error('Nhost GraphQL integration credentials are not configured.');
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${accessToken}`,
      'content-type': 'application/json',
      'x-hasura-role': 'user',
    },
    body: JSON.stringify({ query }),
  });

  return response.json() as Promise<{ data?: { agents?: Array<{ id: string }> }; errors?: unknown }>;
}

const hasIntegrationFixture = Boolean(
  process.env.NHOST_TEST_GRAPHQL_ENDPOINT
  && process.env.NHOST_TEST_USER_ACCESS_TOKEN
  && process.env.NHOST_TEST_AGENT_ID
  && process.env.NHOST_TEST_FOREIGN_AGENT_ID,
);

describe('Nhost schema and Hasura team-boundary contract', () => {
  it('defines the complete AgentOS data model with vector-capable knowledge tables', async () => {
    const schema = await readContractArtifact(schemaMigrationPath);

    for (const table of [
      'profiles',
      'teams',
      'team_members',
      'agents',
      'agent_tools',
      'tasks',
      'task_runs',
      'run_steps',
      'memories',
      'knowledge_sources',
      'knowledge_chunks',
      'approvals',
      'usage_records',
    ]) {
      expect(schema).toContain(`CREATE TABLE public.${table}`);
    }

    expect(schema).toContain('embedding vector(1536)');
    expect(schema).toContain('USING hnsw (embedding vector_cosine_ops)');
  });

  it('limits semantic search to the requested team, authenticated membership and a safe result range', async () => {
    const search = await readContractArtifact(searchMigrationPath);

    expect(search).toContain('CREATE FUNCTION public.search_knowledge(');
    expect(search).toContain('WHERE kc.team_id = p_team_id');
    expect(search).toContain("current_setting('hasura.user', true)");
    expect(search).toContain('LIMIT LEAST(GREATEST(p_limit, 1), 20)');
  });

  it('gives the user role team-scoped metadata permissions and limits profiles to the current user', async () => {
    const [agents, knowledgeChunks, profiles, teams] = await Promise.all([
      readContractArtifact(agentsMetadataPath),
      readContractArtifact(knowledgeMetadataPath),
      readContractArtifact(profilesMetadataPath),
      readContractArtifact(teamsMetadataPath),
    ]);

    expect(agents).toContain('role: user');
    expect(teams).toContain('name: team_members');
    expect(agents).toContain('members:');
    expect(agents).toContain('X-Hasura-User-Id');
    expect(knowledgeChunks).toContain('members:');
    expect(profiles).toContain('id:');
    expect(profiles).toContain('X-Hasura-User-Id');
    expect(`${agents}\n${knowledgeChunks}\n${profiles}`).not.toContain('role: anonymous');
  });

  it.skipIf(!hasIntegrationFixture)('returns the current team agent to a member', async () => {
    const result = await userGraphql('query { agents { id } }');

    expect(result.errors).toBeUndefined();
    expect(result.data?.agents).toContainEqual({ id: process.env.NHOST_TEST_AGENT_ID });
  });

  it.skipIf(!hasIntegrationFixture)('does not return an agent from another team', async () => {
    const result = await userGraphql('query { agents { id } }');

    expect(result.errors).toBeUndefined();
    expect(result.data?.agents).not.toContainEqual({ id: process.env.NHOST_TEST_FOREIGN_AGENT_ID });
  });
});
