'use client';

import { FormEvent, useState } from 'react';

import type { Agent } from '@/lib/domain/types';

export function AgentDetailActions({ agent }: { agent: Agent }) {
  const [message, setMessage] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/agents/${agent.id}`, {
      body: JSON.stringify({
        maxCostCents: Number(form.get('maxCostCents')),
        maxRuntimeSeconds: Number(form.get('maxRuntimeSeconds')),
        maxTokens: Number(form.get('maxTokens')),
        model: form.get('model'),
        name: form.get('name'),
        permissionMode: agent.permissionMode,
        role: agent.role,
        systemPrompt: form.get('systemPrompt'),
        temperature: Number(form.get('temperature')),
        toolIds: [],
      }),
      headers: { 'content-type': 'application/json' },
      method: 'PATCH',
    });
    setMessage(response.ok ? 'Änderungen gespeichert.' : 'Änderungen konnten nicht gespeichert werden.');
  }

  async function remove() {
    if (!window.confirm(`„${agent.name}“ wirklich löschen?`)) return;
    const response = await fetch(`/api/agents/${agent.id}`, { method: 'DELETE' });
    if (response.ok) window.location.assign('/agents');
    else setMessage('Der Agent konnte nicht gelöscht werden.');
  }

  return <form className="agent-form" onSubmit={save}>
    <div className="agent-form__grid">
      <label>Name<input defaultValue={agent.name} name="name" required /></label>
      <label>Modell<input defaultValue={agent.model} name="model" required /></label>
      <label>Temperatur<input defaultValue={agent.temperature} max="2" min="0" name="temperature" step="0.1" type="number" /></label>
      <label>Token-Limit<input defaultValue={agent.maxTokens} min="256" name="maxTokens" type="number" /></label>
      <label>Kostenlimit (Cent)<input defaultValue={agent.maxCostCents} min="0" name="maxCostCents" type="number" /></label>
      <label>Laufzeit (Sek.)<input defaultValue={agent.maxRuntimeSeconds} min="30" name="maxRuntimeSeconds" type="number" /></label>
    </div>
    <label>System-Prompt<textarea defaultValue={agent.systemPrompt} name="systemPrompt" required rows={7} /></label>
    {message ? <p className="form-success" role="status">{message}</p> : null}
    <div className="agent-detail-actions"><button className="button button--primary" type="submit">Änderungen speichern</button><button className="button button--danger" onClick={remove} type="button">Agent löschen</button></div>
  </form>;
}
