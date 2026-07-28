import { z } from 'zod';

export const agentRoleSchema = z.enum([
  'developer',
  'tester',
  'project_manager',
  'data_analyst',
  'production_planner',
  'ui_ux',
  'documentation',
]);

export const agentInputSchema = z.object({
  maxCostCents: z.number().int().min(0).max(100_000),
  maxRuntimeSeconds: z.number().int().min(30).max(86_400),
  maxTokens: z.number().int().min(256).max(2_000_000),
  model: z.string().min(1).max(120),
  name: z.string().trim().min(2).max(80),
  permissionMode: z.enum(['confirm-critical', 'restricted']),
  role: agentRoleSchema,
  systemPrompt: z.string().trim().min(20).max(20_000),
  temperature: z.number().min(0).max(2),
  toolIds: z.array(z.string().uuid()).max(20),
});

export type AgentInput = z.infer<typeof agentInputSchema>;
