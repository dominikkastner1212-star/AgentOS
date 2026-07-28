import type { AgentInput } from '@/lib/domain/agent-schema';

export type Agent = AgentInput & {
  createdAt: string;
  id: string;
  isActive: boolean;
  teamId: string;
  updatedAt: string;
};

export type DashboardSummary = {
  activeAgents: number;
  awaitingApprovals: number;
  runningTasks: number;
  todayCostCents: number;
};
