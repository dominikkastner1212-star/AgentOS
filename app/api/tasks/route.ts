import { NextResponse } from 'next/server';

import { requireUser } from '@/lib/auth';
import { taskInputSchema } from '@/lib/domain/task-schema';
import { createTask, listTasks } from '@/lib/domain/tasks';

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json({ tasks: await listTasks() });
  } catch {
    return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Anmeldung erforderlich.' }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    await requireUser();
    return NextResponse.json({ task: await createTask(taskInputSchema.parse(await request.json())) }, { status: 201 });
  } catch (error) {
    console.error('Task creation failed', error);
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'Die Aufgabenangaben sind ungültig.' }, { status: 400 });
    }
    return NextResponse.json({ code: 'TASK_CREATE_FAILED', message: 'Aufgabe konnte nicht erstellt werden.' }, { status: 400 });
  }
}
