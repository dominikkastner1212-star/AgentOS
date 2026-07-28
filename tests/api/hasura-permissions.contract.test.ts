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
const teamMembersMetadataPath = path.join(
  projectRoot,
  'nhost/metadata/databases/default/tables/public_team_members.yaml',
);
const tasksMetadataPath = path.join(
  projectRoot,
  'nhost/metadata/databases/default/tables/public_tasks.yaml',
);
const taskRunsMetadataPath = path.join(
  projectRoot,
  'nhost/metadata/databases/default/tables/public_task_runs.yaml',
);
const runStepsMetadataPath = path.join(
  projectRoot,
  'nhost/metadata/databases/default/tables/public_run_steps.yaml',
);
const approvalsMetadataPath = path.join(
  projectRoot,
  'nhost/metadata/databases/default/tables/public_approvals.yaml',
);
const knowledgeSourcesMetadataPath = path.join(
  projectRoot,
  'nhost/metadata/databases/default/tables/public_knowledge_sources.yaml',
);

async function readContractArtifact(filePath: string) {
  return readFile(filePath, 'utf8');
}

function tableBody(schema: string, table: string) {
  const match = schema.match(new RegExp(`CREATE TABLE public\\.${table}\\s*\\(([\\s\\S]*?)\\n\\);`));

  if (!match) {
    throw new Error(`Missing CREATE TABLE body for ${table}.`);
  }

  return match[1];
}

function normalizedColumns(columns: string) {
  return columns.split(',').map((column) => column.trim()).join(', ');
}

function hasMatchingUniqueKey(tableDefinition: string, columns: string) {
  const normalized = normalizedColumns(columns).replaceAll('(', '\\(').replaceAll(')', '\\)');
  return new RegExp(`(?:PRIMARY KEY|UNIQUE)\\s*\\(${normalized}\\)`).test(tableDefinition);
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
  it('defines the complete AgentOS data model with fixed-size embedding arrays for Nhost Cloud', async () => {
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

    expect(schema).toContain('embedding real[] NOT NULL CHECK (cardinality(embedding) = 1536)');
    expect(schema).not.toContain('CREATE EXTENSION IF NOT EXISTS vector');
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

  it('uses valid composite foreign-key targets and prevents cross-team task parents', async () => {
    const schema = await readContractArtifact(schemaMigrationPath);

    expect(schema).toContain('UNIQUE (team_id, id)');
    expect(schema).toContain('FOREIGN KEY (team_id, parent_task_id) REFERENCES public.tasks(team_id, id)');
    expect(schema).toContain('CREATE OR REPLACE FUNCTION public.detach_child_tasks()');
    expect(schema).toContain('FOREIGN KEY (team_id, parent_task_id) REFERENCES public.tasks(team_id, id) ON DELETE RESTRICT');
    expect(schema).not.toContain('parent_task_id uuid REFERENCES public.tasks(id)');
  });

  it('gives every composite foreign key a matching composite unique target', async () => {
    const schema = await readContractArtifact(schemaMigrationPath);
    const compositeForeignKeys = [...schema.matchAll(
      /FOREIGN KEY\s*\(([^)]+)\)\s*REFERENCES\s+public\.([a-z_]+)\s*\(([^)]+)\)/g,
    )];

    expect(compositeForeignKeys.length).toBeGreaterThan(0);

    for (const [, localColumns, targetTable, targetColumns] of compositeForeignKeys) {
      const localColumnCount = normalizedColumns(localColumns).split(',').length;

      if (localColumnCount > 1) {
        expect(
          hasMatchingUniqueKey(tableBody(schema, targetTable), targetColumns),
          `${targetTable} must expose a unique key for (${normalizedColumns(targetColumns)})`,
        ).toBe(true);
      }
    }
  });

  it('maps Hasura collection relationships with both team and record identifiers', async () => {
    const [agents, sources, tasks, runs] = await Promise.all([
      readContractArtifact(agentsMetadataPath),
      readContractArtifact(knowledgeSourcesMetadataPath),
      readContractArtifact(tasksMetadataPath),
      readContractArtifact(taskRunsMetadataPath),
    ]);

    for (const metadata of [agents, sources, tasks, runs]) {
      expect(metadata).toContain('manual_configuration:');
      expect(metadata).toContain('team_id: team_id');
    }
  });

  it('limits operational writes to administrators and keeps worker-owned run state server-side', async () => {
    const [agents, tasks, runs, steps, approvals, members] = await Promise.all([
      readContractArtifact(agentsMetadataPath),
      readContractArtifact(tasksMetadataPath),
      readContractArtifact(taskRunsMetadataPath),
      readContractArtifact(runStepsMetadataPath),
      readContractArtifact(approvalsMetadataPath),
      readContractArtifact(teamMembersMetadataPath),
    ]);

    for (const metadata of [agents, tasks, approvals]) {
      expect(metadata).toContain('_in: [owner, admin]');
    }

    expect(runs).not.toContain('insert_permissions:');
    expect(runs).not.toContain('update_permissions:');
    expect(steps).not.toContain('insert_permissions:');
    expect(steps).not.toContain('update_permissions:');
    expect(members).toMatch(/role:\s*\n\s*_eq: owner/);
    expect(members).toMatch(/user_id:\s*\n\s*_neq: X-Hasura-User-Id/);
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
