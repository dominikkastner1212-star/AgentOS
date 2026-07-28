import { AgentForm } from '@/components/agents/agent-form';
import { OrbitGuide } from '@/components/orbit/orbit-guide';
import { listAgents } from '@/lib/domain/agents';
import type { Agent } from '@/lib/domain/types';

export default async function AgentsPage() {
  let agents: Agent[] = [];
  let setupMissing = false;
  try {
    agents = await listAgents();
  } catch {
    setupMissing = true;
  }

  return <section className="agents-page" aria-labelledby="agents-title">
    <header className="agents-page__header">
      <div><p className="eyebrow">Agentenverwaltung</p><h1 id="agents-title">Dein Agententeam</h1><p>Lege klare Rollen, Grenzen und Arbeitsaufträge fest.</p></div>
      <OrbitGuide message={setupMissing ? 'Die Nhost-Datenbasis wird noch eingerichtet. Deine Oberfläche bleibt bereit.' : agents.length ? `${agents.length} Agenten sind für dein Team verfügbar.` : 'Lege deinen ersten spezialisierten Agenten an.'} state={setupMissing ? 'attention' : agents.length ? 'success' : 'ready'} />
    </header>
    <div className="agents-page__grid">
      <section className="agent-list" aria-label="Vorhandene Agenten"><h2>Agenten</h2>{setupMissing ? <p className="empty-state">Die Agenten-Datenbank wird noch mit deinem Nhost-Projekt verbunden. Bis dahin können noch keine Agenten gespeichert werden.</p> : agents.length ? <ul>{agents.map((agent) => <li key={agent.id}><strong>{agent.name}</strong><span>{agent.role.replaceAll('_', ' ')}</span><span>{agent.isActive ? 'Aktiv' : 'Pausiert'}</span></li>)}</ul> : <p className="empty-state">Noch keine Agenten. Starte rechts mit einem klar abgegrenzten Spezialisten.</p>}</section>
      <section className="agent-editor"><h2>Neuen Agenten anlegen</h2><AgentForm /></section>
    </div>
  </section>;
}
