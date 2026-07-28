import { z } from 'zod';

const refreshTokenSchema = z.string().uuid();

export function safePostLoginPath(input: unknown): string {
  if (typeof input !== 'string' || !input.startsWith('/') || input.startsWith('//')) {
    return '/dashboard';
  }

  return input;
}

export function parseSessionHandoff(input: unknown): { refreshToken: string; next: string } {
  const value = z.object({
    next: z.unknown().optional(),
    refreshToken: refreshTokenSchema,
  }).parse(input);

  return { refreshToken: value.refreshToken, next: safePostLoginPath(value.next) };
}
