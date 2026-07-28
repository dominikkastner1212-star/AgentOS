import { NextResponse } from 'next/server';

import { requireUser } from '@/lib/auth';
import { agentInputSchema } from '@/lib/domain/agent-schema';
import { createAgent, listAgents } from '@/lib/domain/agents';

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json({ agents: await listAgents() });
  } catch {
    return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Anmeldung erforderlich.' }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    await requireUser();
    const input = agentInputSchema.parse(await request.json());
    return NextResponse.json({ agent: await createAgent(input) }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'Die Agentenkonfiguration ist ungültig.' }, { status: 400 });
    }

    return NextResponse.json({ code: 'AGENT_CREATE_FAILED', message: 'Agent konnte nicht erstellt werden.' }, { status: 400 });
  }
}
