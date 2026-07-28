import { NextResponse } from 'next/server';

import { requireUser } from '@/lib/auth';
import { runTask } from '@/lib/domain/task-runner';

type RouteContext = { params: Promise<{ taskId: string }> };

export async function POST(_: Request, { params }: RouteContext) {
  try {
    await requireUser();
    const { taskId } = await params;
    return NextResponse.json(await runTask(taskId));
  } catch (error) {
    console.error('Task run failed', error);
    return NextResponse.json({ code: 'TASK_RUN_FAILED', message: error instanceof Error ? error.message : 'Aufgabe konnte nicht gestartet werden.' }, { status: 400 });
  }
}
