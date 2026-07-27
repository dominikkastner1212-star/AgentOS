import { z } from 'zod';

const publicEnvSchema = z.object({
  NHOST_SUBDOMAIN: z.string().regex(/^[a-z0-9]+$/),
  NHOST_REGION: z.literal('eu-central-1'),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function parsePublicEnv(input: unknown): PublicEnv {
  return publicEnvSchema.parse(input);
}
