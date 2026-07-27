import Link from 'next/link';
import Image from 'next/image';

import { LoginForm } from './login-form';

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

const errorMessages: Record<string, string> = {
  'invalid-link': 'Der Anmeldelink ist ungültig oder abgelaufen. Bitte melde dich erneut an.',
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const errorMessage = params.error ? errorMessages[params.error] : undefined;

  return (
    <main className="auth-page">
      <section className="auth-panel" aria-labelledby="login-title">
        <Link className="brand brand--auth" href="/" aria-label="AgentOS Hub Startseite">
          <span className="brand-mark" aria-hidden="true">a</span>
          <span>agentos</span>
          <span className="brand-subtitle">hub</span>
        </Link>

        <div className="auth-copy">
          <p className="eyebrow">Persönlicher Arbeitsbereich</p>
          <h1 id="login-title">Willkommen zurück.</h1>
          <p>Orbit bringt dich zurück zu deinen Aufgaben, Freigaben und Agenten.</p>
        </div>

        {errorMessage ? <p className="form-alert" role="alert">{errorMessage}</p> : null}
        <LoginForm />
      </section>

      <aside className="auth-aside" aria-label="AgentOS Überblick">
        <div className="auth-aside__copy">
          <p className="eyebrow">AgentOS Hub</p>
          <h2>Ein ruhiger Blick auf alles, was läuft.</h2>
          <p>Deine Agenten arbeiten nachvollziehbar. Orbit zeigt, wo deine Aufmerksamkeit gebraucht wird.</p>
        </div>
        <div className="auth-orbit-card">
          <Image alt="Orbit, der AgentOS-Begleiter" height={260} priority src="/orbit-transparent.png" width={260} />
          <span>Ich behalte den Überblick.</span>
        </div>
      </aside>
    </main>
  );
}
