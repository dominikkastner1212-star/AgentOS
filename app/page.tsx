import Link from 'next/link';

export default function HomePage() {
  return (
    <main style={{ display: 'grid', minHeight: '100vh', placeItems: 'center', padding: 24 }}>
      <section style={{ maxWidth: 560, textAlign: 'center' }}>
        <p style={{ color: '#159f10', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          AgentOS Hub
        </p>
        <h1 style={{ fontSize: 42, letterSpacing: '-0.04em', margin: '12px 0' }}>Deine Agenten. Klar koordiniert.</h1>
        <p style={{ color: '#647064', lineHeight: 1.6 }}>
          AgentOS Hub bringt Aufgaben, Freigaben, Wissen und KI-Agenten in einen nachvollziehbaren Arbeitsfluss.
        </p>
        <Link href="/login" style={{ display: 'inline-block', background: '#182219', borderRadius: 10, color: '#fff', fontWeight: 700, marginTop: 20, padding: '12px 16px', textDecoration: 'none' }}>
          Anmelden
        </Link>
      </section>
    </main>
  );
}
