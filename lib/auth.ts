import 'server-only';

import type { User } from '@nhost/nhost-js/auth';
import { redirect } from 'next/navigation';

import { createServerNhostClient } from '@/lib/nhost/server';

export async function requireUser(): Promise<User> {
  const nhost = await createServerNhostClient();
  const session = nhost.getUserSession();

  if (!session?.accessToken || !session.refreshToken) {
    redirect('/login');
  }

  const refreshedSession = await nhost.refreshSession(60);

  if (!refreshedSession?.accessToken) {
    redirect('/login');
  }

  try {
    const response = await nhost.auth.getUser();
    return response.body;
  } catch {
    redirect('/login');
  }
}
