'use client';

import { FormEvent, useState } from 'react';

type TaskAgent = { id: string; name: string };

export function TaskForm({ agents }: { agents: TaskAgent[] }) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    const form = new FormData(event.currentTarget);
    const agentId = String(form.get('agentId') ?? '');
    const response = await fetch('/api/tasks', {
      body: JSON.stringify({
        agentId: agentId || null,
        instructions: form.get('instructions'),
        priority: form.get('priority'),
        title: form.get('title'),
      }),
      headers: { 'content-type': 'application/json' },
      method: 'POST',
    });

    if (!response.ok) {
      setError('Die Aufgabe konnte nicht gespeichert werden. Bitte versuche es erneut.');
      return;
    }
    event.currentTarget.reset();
    setSaved(true);
    window.location.reload();
  }

  return <form className="task-form" onSubmit={submit}>
    <label>Titel<input name="title" placeholder="Zum Beispiel: Login-Seite auf Fehler prüfen" required /></label>
    <label>Zuständiger Agent<select defaultValue="" name="agentId"><option value="">Noch nicht zuweisen</option>{agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select></label>
    <label>Priorität<select defaultValue="normal" name="priority"><option value="low">Niedrig</option><option value="normal">Normal</option><option value="high">Hoch</option><option value="urgent">Dringend</option></select></label>
    <label>Arbeitsauftrag<textarea name="instructions" placeholder="Was soll der Agent konkret erledigen?" rows={5} /></label>
    {error ? <p className="form-alert" role="alert">{error}</p> : null}
    {saved ? <p className="form-success" role="status">Aufgabe gespeichert und eingeplant.</p> : null}
    <button className="button button--primary" type="submit">Aufgabe erstellen</button>
  </form>;
}
