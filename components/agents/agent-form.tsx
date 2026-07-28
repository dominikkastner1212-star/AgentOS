'use client';

import { FormEvent, useState } from 'react';

const roles = [
  ['developer', 'Entwicklung'],
  ['tester', 'Test'],
  ['project_manager', 'Projektmanagement'],
  ['data_analyst', 'Datenanalyse'],
  ['production_planner', 'Produktionsplanung'],
  ['ui_ux', 'UI/UX'],
  ['documentation', 'Dokumentation'],
] as const;

export function AgentForm() {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    const form = new FormData(event.currentTarget);
    const response = await fetch('/api/agents', {
      body: JSON.stringify({
        maxCostCents: Number(form.get('maxCostCents')),
        maxRuntimeSeconds: Number(form.get('maxRuntimeSeconds')),
        maxTokens: Number(form.get('maxTokens')),
        model: form.get('model'),
        name: form.get('name'),
        permissionMode: 'confirm-critical',
        role: form.get('role'),
        systemPrompt: form.get('systemPrompt'),
        temperature: Number(form.get('temperature')),
        toolIds: [],
      }),
      headers: { 'content-type': 'application/json' },
      method: 'POST',
    });
    if (!response.ok) {
      setError('Der Agent konnte nicht gespeichert werden. Prüfe bitte die Angaben.');
      return;
    }
    event.currentTarget.reset();
    setSaved(true);
  }

  return <form className="agent-form" onSubmit={submit}>
    <div className="agent-form__grid">
      <label>Name<input defaultValue="Entwicklungs-Agent" name="name" required /></label>
      <label>Rolle<select defaultValue="developer" name="role">{roles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Modell<input defaultValue="gpt-5-mini" name="model" required /></label>
      <label>Temperatur<input defaultValue="0.2" max="2" min="0" name="temperature" step="0.1" type="number" /></label>
      <label>Token-Limit<input defaultValue="10000" min="256" name="maxTokens" type="number" /></label>
      <label>Kostenlimit (Cent)<input defaultValue="500" min="0" name="maxCostCents" type="number" /></label>
      <label>Laufzeit (Sek.)<input defaultValue="300" min="30" name="maxRuntimeSeconds" type="number" /></label>
    </div>
    <label>System-Prompt<textarea defaultValue="Implementiere kleine, nachvollziehbare und getestete Änderungen für die zugewiesene Aufgabe." name="systemPrompt" required rows={5} /></label>
    {error ? <p className="form-alert" role="alert">{error}</p> : null}
    {saved ? <p className="form-success" role="status">Agent wurde gespeichert.</p> : null}
    <button className="button button--primary" type="submit">Agent speichern</button>
  </form>;
}
