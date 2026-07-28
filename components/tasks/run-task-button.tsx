'use client';

import { useState } from 'react';

export function RunTaskButton({ taskId }: { taskId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  async function startTask() {
    setError(null);
    setIsRunning(true);
    const response = await fetch(`/api/tasks/${taskId}/run`, { method: 'POST' });
    if (!response.ok) {
      const body = await response.json().catch(() => null) as { message?: string } | null;
      setError(body?.message ?? 'Der Agentenlauf konnte nicht gestartet werden.');
      setIsRunning(false);
      return;
    }
    window.location.reload();
  }

  return <div className="task-run-action"><button className="button button--primary" disabled={isRunning} onClick={startTask} type="button">{isRunning ? 'Agent arbeitet …' : 'Jetzt starten'}</button>{error ? <p className="form-alert" role="alert">{error}</p> : null}</div>;
}
