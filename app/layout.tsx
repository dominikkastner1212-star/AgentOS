import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'AgentOS Hub',
  description: 'Persönliches Operations-System für KI-Agenten.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
