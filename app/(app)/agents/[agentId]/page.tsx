import { notFound } from 'next/navigation';

import { AgentDetailActions } from '@/components/agents/agent-detail-actions';
import { OrbitGuide } from '@/components/orbit/orbit-guide';
import { getAgent } from '@/lib/domain/agents';

export default async function AgentDetailPage({ params }: { params: Promise<{ agentId: string }> }) {
  const agent = await getAgent((await params).agentId);
  if (!agent) notFound();

  return <section className="agents-page" aria-labelledby="agent-title">
    <header className="agents-page__header"><div><p className="eyebrow">{agent.role.replaceAll('_', ' ')}</p><h1 id="agent-title">{agent.name}</h1><p>{agent.isActive ? 'Aktiv und für neue Aufgaben verfügbar.' : 'Pausiert – übernimmt keine neuen Aufgaben.'}</p></div><OrbitGuide message="Hier definierst du Rolle, Grenzen und Arbeitsweise dieses Agenten." state="attention" /></header>
    <section className="agent-editor"><h2>Konfiguration</h2><AgentDetailActions agent={agent} /></section>
  </section>;
}
