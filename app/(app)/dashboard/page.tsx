import { OrbitGuide } from '@/components/orbit/orbit-guide';

export default function DashboardPage() {
  return (
    <section className="dashboard-welcome" aria-labelledby="dashboard-title">
      <div>
        <p className="eyebrow">Heute im Blick</p>
        <h1 id="dashboard-title">Dein Arbeitsbereich ist bereit.</h1>
        <p>Verbinde jetzt deine Agenten und erstelle die erste Aufgabe für dein Team.</p>
      </div>
      <OrbitGuide message="Ich bin bereit, sobald dein erster Agent eingerichtet ist." state="ready" />
    </section>
  );
}
