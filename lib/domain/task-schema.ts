import { z } from 'zod';

export const taskPrioritySchema = z.enum(['low', 'normal', 'high', 'urgent']);

export const taskInputSchema = z.object({
  agentId: z.string().uuid().nullable(),
  instructions: z.string().trim().max(12000).default(''),
  priority: taskPrioritySchema.default('normal'),
  title: z.string().trim().min(3).max(240),
});

export type TaskInput = z.infer<typeof taskInputSchema>;
