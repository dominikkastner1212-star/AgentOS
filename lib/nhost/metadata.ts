import 'server-only';

const agentosTableNames = [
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
] as const;

type MetadataExport = {
  sources?: Array<{
    tables?: Array<{ table?: { name?: string; schema?: string } }>;
  }>;
  metadata?: {
    sources?: Array<{
      tables?: Array<{ table?: { name?: string; schema?: string } }>;
    }>;
  };
};

let schemaTrackingPromise: Promise<void> | null = null;

function metadataUrl() {
  const subdomain = process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN;
  const region = process.env.NEXT_PUBLIC_NHOST_REGION;

  if (!subdomain || !region) {
    throw new Error('Nhost public configuration is incomplete.');
  }

  return `https://${subdomain}.hasura.${region}.nhost.run/v1/metadata`;
}

function adminHeaders() {
  const adminSecret = process.env.NHOST_ADMIN_SECRET;
  if (!adminSecret) {
    throw new Error('NHOST_ADMIN_SECRET is required for server-side data operations.');
  }

  return {
    'content-type': 'application/json',
    'x-hasura-admin-secret': adminSecret,
  };
}

async function metadataRequest<T>(body: unknown): Promise<T> {
  const response = await fetch(metadataUrl(), {
    body: JSON.stringify(body),
    cache: 'no-store',
    headers: adminHeaders(),
    method: 'POST',
  });

  const rawPayload = await response.text();
  let payload: T | { error?: string; message?: string } | null = null;
  try {
    payload = rawPayload ? JSON.parse(rawPayload) : null;
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const message = payload && typeof payload === 'object'
      ? ('message' in payload ? payload.message : 'error' in payload ? payload.error : null)
      : null;
    const detail = message ?? rawPayload.slice(0, 300);
    throw new Error(`Nhost metadata request failed (${response.status})${detail ? `: ${detail}` : ''}`);
  }

  return payload as T;
}

async function trackAgentosTables() {
  const exported = await metadataRequest<MetadataExport>({ args: {}, type: 'export_metadata' });
  const trackedTables = new Set(
    (exported.sources ?? exported.metadata?.sources)
      ?.flatMap((source) => source.tables ?? [])
      .filter((entry) => entry.table?.schema === 'public')
      .map((entry) => entry.table?.name)
      .filter((name): name is string => Boolean(name)) ?? [],
  );
  const missingTableNames = agentosTableNames.filter((tableName) => !trackedTables.has(tableName));

  if (missingTableNames.length === 0) return;

  await metadataRequest({
    args: missingTableNames.map((tableName) => ({
      args: { source: 'default', table: { name: tableName, schema: 'public' } },
      type: 'pg_track_table',
    })),
    type: 'bulk',
  });
}

/** Tracks the fixed AgentOS schema once, using the server-only Nhost admin secret. */
export function ensureAgentosSchemaTracked() {
  if (!schemaTrackingPromise) {
    schemaTrackingPromise = trackAgentosTables().catch((error) => {
      schemaTrackingPromise = null;
      throw error;
    });
  }

  return schemaTrackingPromise;
}
