import { NextResponse } from 'next/server';

import { requireUser } from '@/lib/auth';
import { agentInputSchema } from '@/lib/domain/agent-schema';
import { deleteAgent, getAgent, updateAgent } from '@/lib/domain/agents';

type RouteContext = { params: Promise<{ agentId: string }> };

export async function GET(_: Request, { params }: RouteContext) {
  try {
    await requireUser();
    const agent = await getAgent((await params).agentId);
    return agent
      ? NextResponse.json({ agent })
      : NextResponse.json({ code: 'NOT_FOUND', message: 'Agent nicht gefunden.' }, { status: 404 });
  } catch {
    return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Anmeldung erforderlich.' }, { status: 401 });
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    await requireUser();
    const agent = await updateAgent((await params).agentId, agentInputSchema.parse(await request.json()));
    return agent
      ? NextResponse.json({ agent })
      : NextResponse.json({ code: 'NOT_FOUND', message: 'Agent nicht gefunden.' }, { status: 404 });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'Die Agentenkonfiguration ist ungültig.' }, { status: 400 });
    }
    return NextResponse.json({ code: 'AGENT_UPDATE_FAILED', message: 'Agent konnte nicht aktualisiert werden.' }, { status: 400 });
  }
}

export async function DELETE(_: Request, { params }: RouteContext) {
  try {
    await requireUser();
    const wasDeleted = await deleteAgent((await params).agentId);
    return wasDeleted
      ? new NextResponse(null, { status: 204 })
      : NextResponse.json({ code: 'NOT_FOUND', message: 'Agent nicht gefunden.' }, { status: 404 });
  } catch {
    return NextResponse.json({ code: 'AGENT_DELETE_FAILED', message: 'Agent konnte nicht gelöscht werden.' }, { status: 400 });
  }
}
