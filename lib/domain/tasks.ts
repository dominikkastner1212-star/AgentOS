import 'server-only';

import { requireUser } from '@/lib/auth';
import { getCurrentTeamId } from '@/lib/domain/agents';
import { taskInputSchema, type TaskInput } from '@/lib/domain/task-schema';
import { createAdminNhostClient } from '@/lib/nhost/server';

export type TaskStatus = 'backlog' | 'queued' | 'running' | 'blocked' | 'awaiting_approval' | 'completed' | 'failed' | 'cancelled';

export type Task = TaskInput & {
  createdAt: string;
  id: string;
  status: TaskStatus;
  teamId: string;
  updatedAt: string;
};

type TaskRow = {
  agent_id: string | null;
  created_at: string;
  id: string;
  instructions: string;
  priority: Task['priority'];
  status: TaskStatus;
  team_id: string;
  title: string;
  updated_at: string;
};

const taskFields = 'id team_id agent_id title instructions priority status created_at updated_at';

function mapTask(row: TaskRow): Task {
  return { agentId: row.agent_id, createdAt: row.created_at, id: row.id, instructions: row.instructions, priority: row.priority, status: row.status, teamId: row.team_id, title: row.title, updatedAt: row.updated_at };
}

export async function listTasks() {
  const [nhost, teamId] = await Promise.all([Promise.resolve(createAdminNhostClient()), getCurrentTeamId()]);
  const result = await nhost.graphql.request<{ tasks: TaskRow[] }>({
    query: `query Tasks($teamId: uuid!) { tasks(where: { team_id: { _eq: $teamId } }, order_by: { updated_at: desc }) { ${taskFields} } }`,
    variables: { teamId },
  });
  return (result.body.data?.tasks ?? []).map(mapTask);
}

export async function createTask(input: TaskInput) {
  const parsed = taskInputSchema.parse(input);
  const [nhost, teamId, user] = await Promise.all([Promise.resolve(createAdminNhostClient()), getCurrentTeamId(), requireUser()]);
  const result = await nhost.graphql.request<{ insert_tasks_one: TaskRow | null }>({
    query: `mutation CreateTask($object: tasks_insert_input!) { insert_tasks_one(object: $object) { ${taskFields} } }`,
    variables: { object: { agent_id: parsed.agentId, created_by: user.id, instructions: parsed.instructions, priority: parsed.priority, status: parsed.agentId ? 'queued' : 'backlog', team_id: teamId, title: parsed.title } },
  });
  const task = result.body.data?.insert_tasks_one;
  if (!task) throw new Error('Task creation failed');
  return mapTask(task);
}
