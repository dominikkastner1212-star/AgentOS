import { OrbitGuide } from '@/components/orbit/orbit-guide';
import { RunTaskButton } from '@/components/tasks/run-task-button';
import { TaskForm } from '@/components/tasks/task-form';
import { listAgents } from '@/lib/domain/agents';
import { listTaskRuns, listTasks } from '@/lib/domain/tasks';

const statusLabels = { awaiting_approval: 'Freigabe nötig', backlog: 'Offen', blocked: 'Blockiert', cancelled: 'Abgebrochen', completed: 'Erledigt', failed: 'Fehlgeschlagen', queued: 'Eingeplant', running: 'Läuft' } as const;

export default async function TasksPage() {
  const [agents, tasks, runs] = await Promise.all([listAgents(), listTasks(), listTaskRuns()]);
  const latestRunByTask = new Map(runs.map((run) => [run.taskId, run]));

  return <section className="tasks-page" aria-labelledby="tasks-title">
    <header className="tasks-page__header">
      <div><p className="eyebrow">Aufgabensteuerung</p><h1 id="tasks-title">Arbeit klar verteilen.</h1><p>Erstelle Aufgaben, setze Prioritäten und übergib sie an dein Agententeam.</p></div>
      <OrbitGuide message={tasks.length ? `${tasks.filter((task) => task.status === 'queued' || task.status === 'running').length} Aufgaben sind gerade im Fluss.` : 'Lege die erste Aufgabe für dein neues Team an.'} state={tasks.length ? 'success' : 'ready'} />
    </header>
    <div className="tasks-page__grid">
      <section className="task-list">
        <h2>Deine Aufgaben</h2>
        {tasks.length ? <ul>{tasks.map((task) => {
          const latestRun = latestRunByTask.get(task.id);
          return <li key={task.id}>
            <div><strong>{task.title}</strong><p>{task.instructions || 'Kein zusätzlicher Arbeitsauftrag.'}</p>{latestRun?.output ? <p className="task-result"><b>Ergebnis:</b> {latestRun.output}</p> : null}{latestRun?.error?.message ? <p className="task-result task-result--error"><b>Fehler:</b> {latestRun.error.message}</p> : null}</div>
            <div className="task-meta"><span className={`task-status task-status--${task.status}`}>{statusLabels[task.status]}</span><span>{task.priority === 'urgent' ? 'Dringend' : task.priority === 'high' ? 'Hoch' : task.priority === 'low' ? 'Niedrig' : 'Normal'}</span>{task.agentId && (task.status === 'queued' || task.status === 'failed') ? <RunTaskButton taskId={task.id} /> : null}</div>
          </li>;
        })}</ul> : <p className="empty-state">Noch keine Aufgaben. Erstelle rechts den ersten klaren Auftrag.</p>}
      </section>
      <section className="task-editor"><h2>Neue Aufgabe</h2><TaskForm agents={agents.map(({ id, name }) => ({ id, name }))} /></section>
    </div>
  </section>;
}
