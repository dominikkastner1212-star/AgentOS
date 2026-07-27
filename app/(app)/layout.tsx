import type { ReactNode } from 'react';
import { Bell, Plus } from 'lucide-react';
import Link from 'next/link';

import { AppSidebar } from '@/components/navigation/app-sidebar';
import { requireUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const name = user.displayName || user.email || 'Dominik';

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">Zum Inhalt springen</a>
      <AppSidebar />
      <div className="app-content">
        <header className="app-topbar">
          <div className="topbar-status" aria-label="Systemstatus">
            <span className="status-dot" aria-hidden="true" />
            Alles läuft rund
          </div>
          <div className="topbar-actions">
            <button className="icon-button" type="button" aria-label="Benachrichtigungen">
              <Bell aria-hidden="true" size={19} />
            </button>
            <Link className="button button--ink" href="/tasks">
              <Plus aria-hidden="true" size={18} />
              Neue Aufgabe
            </Link>
            <div className="user-avatar" aria-label={`Angemeldet als ${name}`} title={name}>
              {name.slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>
        <main className="app-main" id="main-content">{children}</main>
      </div>
    </div>
  );
}
