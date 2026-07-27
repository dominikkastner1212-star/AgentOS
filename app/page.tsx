import Link from 'next/link';
import Image from 'next/image';

export default function HomePage() {
  return (
    <main className="auth-page">
      <section className="auth-panel">
        <p className="eyebrow">AgentOS Hub</p>
        <div className="auth-copy">
          <h1>Deine Agenten. Klar koordiniert.</h1>
          <p>AgentOS Hub bringt Aufgaben, Freigaben, Wissen und KI-Agenten in einen nachvollziehbaren Arbeitsfluss.</p>
        </div>
        <Link className="button button--ink" href="/login">
          Zum Arbeitsbereich
        </Link>
      </section>
      <aside className="auth-aside" aria-label="Orbit, der AgentOS-Begleiter">
        <div className="auth-aside__copy">
          <p className="eyebrow">Der Überblick bleibt bei dir</p>
          <h2>Gut begleitet durch jeden Lauf.</h2>
        </div>
        <div className="auth-orbit-card">
          <Image alt="Orbit, der AgentOS-Begleiter" height={260} priority src="/orbit-transparent.png" width={260} />
          <span>Ich halte die Fäden zusammen.</span>
        </div>
      </aside>
    </main>
  );
}
