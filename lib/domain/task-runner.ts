import 'server-only';

import { Agent, run } from '@openai/agents';

import { requireUser } from '@/lib/auth';
import { getAgent, getCurrentTeamId } from '@/lib/domain/agents';
import { getTask, type Task } from '@/lib/domain/tasks';
import { createAdminNhostClient } from '@/lib/nhost/server';

type RunRow = { id: string };

function taskPrompt(task: Task) {
  return `Aufgabe: ${task.title}\n\nArbeitsauftrag:\n${task.instructions || 'Kein zusätzlicher Arbeitsauftrag.'}`;
}

function runnerInstructions(systemPrompt: string) {
  return `${systemPrompt}\n\nSicherheitsrahmen für diesen Lauf:\n- Bearbeite ausschließlich die übergebene Aufgabe.\n- Du hast keine aktivierten Tools und darfst keine externen Aktionen behaupten.\n- Liefere ein klares, nachvollziehbares Ergebnis auf Deutsch.\n- Wenn Informationen fehlen, benenne sie konkret statt Annahmen als Fakten auszugeben.`;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 1000) : 'Unbekannter Fehler während des Agentenlaufs.';
}

async function addStep(input: { kind: 'queued' | 'planning' | 'model_response' | 'completed' | 'failed'; message: string; payload?: Record<string, unknown>; runId: string; sequence: number; teamId: string }) {
  const nhost = createAdminNhostClient();
  await nhost.graphql.request({
    query: 'mutation AddRunStep($object: run_steps_insert_input!) { insert_run_steps_one(object: $object) { id } }',
    variables: { object: { kind: input.kind, message: input.message, payload: input.payload ?? {}, run_id: input.runId, sequence: input.sequence, team_id: input.teamId } },
  });
}

export async function runTask(taskId: string) {
  await requireUser();
  const [nhost, teamId, task] = await Promise.all([Promise.resolve(createAdminNhostClient()), getCurrentTeamId(), getTask(taskId)]);
  if (!task) throw new Error('Aufgabe wurde nicht gefunden.');
  if (!task.agentId) throw new Error('Der Aufgabe ist noch kein Agent zugewiesen.');
  if (task.status === 'running') throw new Error('Diese Aufgabe läuft bereits.');

  const agent = await getAgent(task.agentId);
  if (!agent || !agent.isActive) throw new Error('Der zugewiesene Agent ist nicht verfügbar.');

  const runResult = await nhost.graphql.request<{ insert_task_runs_one: RunRow | null }>({
    query: 'mutation StartTaskRun($object: task_runs_insert_input!) { insert_task_runs_one(object: $object) { id } }',
    variables: { object: { agent_id: agent.id, started_at: new Date().toISOString(), status: 'running', task_id: task.id, team_id: teamId } },
  });
  const taskRun = runResult.body.data?.insert_task_runs_one;
  if (!taskRun) throw new Error('Lauf konnte nicht angelegt werden.');

  await nhost.graphql.request({
    query: 'mutation MarkTaskRunning($id: uuid!, $teamId: uuid!) { update_tasks(where: { id: { _eq: $id }, team_id: { _eq: $teamId } }, _set: { status: running, completed_at: null }) { affected_rows } }',
    variables: { id: task.id, teamId },
  });
  await addStep({ kind: 'queued', message: 'Lauf wurde sicher gestartet.', runId: taskRun.id, sequence: 0, teamId });
  await addStep({ kind: 'planning', message: `${agent.name} analysiert den Arbeitsauftrag.`, runId: taskRun.id, sequence: 1, teamId });

  try {
    const openAiAgent = new Agent({
      instructions: runnerInstructions(agent.systemPrompt),
      model: agent.model,
      modelSettings: { temperature: agent.temperature },
      name: agent.name,
    });
    const result = await run(openAiAgent, taskPrompt(task), { maxTurns: 1 });
    const output = typeof result.finalOutput === 'string' ? result.finalOutput.trim() : JSON.stringify(result.finalOutput);
    if (!output) throw new Error('Der Agent hat kein Ergebnis zurückgegeben.');
    const usage = result.rawResponses.reduce((total, response) => ({
      inputTokens: total.inputTokens + response.usage.inputTokens,
      outputTokens: total.outputTokens + response.usage.outputTokens,
    }), { inputTokens: 0, outputTokens: 0 });
    const completedAt = new Date().toISOString();

    await addStep({ kind: 'model_response', message: 'Der Agent hat ein Ergebnis geliefert.', payload: { output }, runId: taskRun.id, sequence: 2, teamId });
    await addStep({ kind: 'completed', message: 'Lauf erfolgreich abgeschlossen.', payload: usage, runId: taskRun.id, sequence: 3, teamId });
    await nhost.graphql.request({
      query: 'mutation CompleteTaskRun($runId: uuid!, $taskId: uuid!, $teamId: uuid!, $completedAt: timestamptz!, $inputTokens: Int!, $outputTokens: Int!, $result: jsonb!) { update_task_runs(where: { id: { _eq: $runId }, team_id: { _eq: $teamId } }, _set: { status: completed, completed_at: $completedAt, input_tokens: $inputTokens, output_tokens: $outputTokens, result: $result }) { affected_rows } update_tasks(where: { id: { _eq: $taskId }, team_id: { _eq: $teamId } }, _set: { status: completed, completed_at: $completedAt }) { affected_rows } }',
      variables: { completedAt, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, result: { output }, runId: taskRun.id, taskId: task.id, teamId },
    });
    return { output, runId: taskRun.id };
  } catch (error) {
    const message = errorMessage(error);
    const completedAt = new Date().toISOString();
    await addStep({ kind: 'failed', message: 'Der Agentenlauf ist fehlgeschlagen.', payload: { message }, runId: taskRun.id, sequence: 2, teamId });
    await nhost.graphql.request({
      query: 'mutation FailTaskRun($runId: uuid!, $taskId: uuid!, $teamId: uuid!, $completedAt: timestamptz!, $error: jsonb!) { update_task_runs(where: { id: { _eq: $runId }, team_id: { _eq: $teamId } }, _set: { status: failed, completed_at: $completedAt, error: $error }) { affected_rows } update_tasks(where: { id: { _eq: $taskId }, team_id: { _eq: $teamId } }, _set: { status: failed }) { affected_rows } }',
      variables: { completedAt, error: { message }, runId: taskRun.id, taskId: task.id, teamId },
    });
    throw new Error(message);
  }
}
