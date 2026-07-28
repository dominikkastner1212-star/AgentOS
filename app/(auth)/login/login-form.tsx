'use client';

import { FetchError } from '@nhost/nhost-js/fetch';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { FormEvent, useState } from 'react';

import { createBrowserNhostClient } from '@/lib/nhost/browser';

function getLoginError(error: unknown) {
  if (error instanceof FetchError && error.status === 401) return 'E-Mail-Adresse oder Passwort stimmen nicht.';
  if (error instanceof FetchError && error.status >= 500) return 'Die Anmeldung ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.';
  return 'Die Anmeldung konnte nicht abgeschlossen werden. Bitte versuche es erneut.';
}

export function LoginForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '').trim();
    const password = String(formData.get('password') ?? '');
    if (!email || !password) { setError('Bitte gib deine E-Mail-Adresse und dein Passwort ein.'); return; }

    setIsSubmitting(true);
    try {
      const nhost = createBrowserNhostClient();
      const response = isSignUp
        ? await nhost.auth.signUpEmailPassword({ email, password, options: { redirectTo: window.location.origin } })
        : await nhost.auth.signInEmailPassword({ email, password });
      const refreshToken = response.body.session?.refreshToken;
      if (!refreshToken) {
        setNotice(isSignUp ? 'Konto angelegt. Bitte bestätige jetzt die E-Mail von Nhost und melde dich danach an.' : 'Für dieses Konto ist ein weiterer Anmeldeschritt erforderlich.');
        return;
      }
      const handoff = await fetch('/auth/verify', { body: JSON.stringify({ refreshToken }), headers: { 'content-type': 'application/json' }, method: 'POST' });
      if (!handoff.ok) { setError('Die sichere Sitzungsübergabe ist fehlgeschlagen. Bitte melde dich erneut an.'); return; }
      const result = await handoff.json() as { redirectTo: string };
      window.location.assign(result.redirectTo);
    } catch (submitError) { setError(getLoginError(submitError)); } finally { setIsSubmitting(false); }
  }

  return <form className="login-form" onSubmit={onSubmit} noValidate>
    <div className="field-group"><label htmlFor="email">E-Mail-Adresse</label><input autoComplete="email" id="email" name="email" required type="email" /></div>
    <div className="field-group"><label htmlFor="password">Passwort</label><input autoComplete={isSignUp ? 'new-password' : 'current-password'} id="password" name="password" required type="password" /></div>
    {error ? <p className="form-alert" role="alert">{error}</p> : null}
    {notice ? <p className="form-success" role="status">{notice}</p> : null}
    <button className="button button--primary" disabled={isSubmitting} type="submit">{isSubmitting ? <LoaderCircle aria-hidden="true" className="spin" size={18} /> : <ArrowRight aria-hidden="true" size={18} />}{isSubmitting ? 'Bitte warten …' : isSignUp ? 'Konto erstellen' : 'Anmelden'}</button>
    <button className="auth-mode-toggle" disabled={isSubmitting} onClick={() => { setError(null); setNotice(null); setIsSignUp((current) => !current); }} type="button">{isSignUp ? 'Ich habe bereits ein Konto' : 'Neues Konto erstellen'}</button>
  </form>;
}
