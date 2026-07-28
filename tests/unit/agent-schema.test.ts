import { describe, expect, it } from 'vitest';

import { agentInputSchema } from '@/lib/domain/agent-schema';

describe('agent input validation', () => {
  it('rejects an agent without a system prompt', () => {
    expect(() => agentInputSchema.parse({
      name: 'Entwickler',
      role: 'developer',
    })).toThrow('systemPrompt');
  });

  it('accepts a bounded agent configuration', () => {
    expect(agentInputSchema.parse({
      maxCostCents: 500,
      maxRuntimeSeconds: 300,
      maxTokens: 10_000,
      model: 'gpt-5-mini',
      name: 'Entwickler',
      permissionMode: 'confirm-critical',
      role: 'developer',
      systemPrompt: 'Implementiere kleine, getestete Änderungen.',
      temperature: 0.2,
      toolIds: [],
    }).name).toBe('Entwickler');
  });
});
