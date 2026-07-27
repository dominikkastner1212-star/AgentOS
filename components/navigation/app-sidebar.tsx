'use client';

import { BookOpen, Bot, CheckCircle2, ClipboardList, LayoutDashboard } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

const navigation = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Heute' },
  { href: '/agents', icon: Bot, label: 'Agenten' },
  { href: '/tasks', icon: ClipboardList, label: 'Aufgaben' },
  { href: '/knowledge', icon: BookOpen, label: 'Wissensbasis' },
  { href: '/approvals', icon: CheckCircle2, label: 'Freigaben' },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="app-sidebar" aria-label="Hauptnavigation">
      <Link className="brand" href="/dashboard">
        <span className="brand-mark" aria-hidden="true">a</span>
        <span>agentos</span>
        <span className="brand-subtitle">hub</span>
      </Link>

      <nav className="sidebar-nav">
        <p className="sidebar-label">Arbeitsbereich</p>
        {navigation.map(({ href, icon: Icon, label }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(`${href}/`));

          return (
            <Link aria-current={active ? 'page' : undefined} className={`sidebar-link${active ? ' is-active' : ''}`} href={href} key={href}>
              <Icon aria-hidden="true" size={18} />
              <span>{label}</span>
              {label === 'Freigaben' ? <span className="sidebar-badge" aria-label="Keine neuen Freigaben">0</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-orbit" aria-hidden="true">
        <Image alt="" aria-hidden="true" height={76} src="/orbit-transparent.png" width={76} />
      </div>
    </aside>
  );
}
