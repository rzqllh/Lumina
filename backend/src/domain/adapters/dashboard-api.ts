import { apiArguments } from "../../../../src/features/dashboard/schemas/api.schema";
import type { AttentionItem, TodayItem, WorkspaceSummaryMetrics, CalendarEvent } from "../../../../src/features/dashboard/types";
import type { Project } from "../../../../src/features/projects/types/project-types";
import type { Session } from "../../../../src/features/sessions/types";
import type { Deliverable } from "../../../../src/features/deliverables/types";
import type { Payment } from "../../../../src/features/finance/types";
import { calculateFinancialSummary } from "../../../../src/features/finance/utils/financial-calculations";
import type { Task } from "../../../../src/features/project-workflow/types";
import type { ProjectService } from "../../../../src/features/project-pricing/types/project-pricing-types";
import type { TrustedDataClient } from "../../db/repository";

export function createDashboardApi(repository: TrustedDataClient) {
  async function fetchWorkspaceDashboardData(workspaceId: string, todayStr: string): Promise<{
    activeProjects: (Project & { client?: { display_name?: string } })[];
    attentionItems: AttentionItem[];
    todayItems: TodayItem[];
    upcomingSessions: Session[];
    metrics: WorkspaceSummaryMetrics;
  }> {
    apiArguments.fetchWorkspaceDashboardData.parse([workspaceId, todayStr]);

    // 1. Fetch active & draft projects
    const { data: rawProjects, error: projError } = await repository
      .from('projects')
      .select('*, client:clients(display_name)')
      .eq('workspace_id', workspaceId)
      .in('status', ['active', 'draft'])
      .order('updated_at', { ascending: false });

    if (projError) throw projError;
    const activeProjects = (rawProjects || []) as (Project & {
      client?: { display_name?: string };
    })[];
    const activeProjectIds = activeProjects.map((p) => p.id);

    if (activeProjectIds.length === 0) {
      return {
        activeProjects: [],
        attentionItems: [],
        todayItems: [],
        upcomingSessions: [],
        metrics: {
          activeProjectsCount: 0,
          unpaidReceivablesTotal: 0,
          receivedRevenueTotal: 0,
          sessionsScheduledThisMonth: 0,
        },
      };
    }

    // 2. Fetch payments, sessions, deliverables, tasks, and project services in parallel
    const [paymentsRes, sessionsRes, deliverablesRes, tasksRes, servicesRes] = await Promise.all([
      repository
        .from('payments')
        .select('*, project:projects(title)')
        .eq('workspace_id', workspaceId)
        .in('project_id', activeProjectIds),
      repository
        .from('sessions')
        .select('*, project:projects(title)')
        .eq('workspace_id', workspaceId)
        .in('project_id', activeProjectIds)
        .order('date', { ascending: true }),
      repository
        .from('deliverables')
        .select('*, project:projects(title)')
        .eq('workspace_id', workspaceId)
        .in('project_id', activeProjectIds),
      repository
        .from('tasks')
        .select('*, project:projects(title)')
        .eq('workspace_id', workspaceId)
        .in('project_id', activeProjectIds)
        .eq('status', 'open'),
      repository
        .from('project_services')
        .select('*')
        .eq('workspace_id', workspaceId)
        .in('project_id', activeProjectIds),
    ]);

    for (const response of [paymentsRes, sessionsRes, deliverablesRes, tasksRes, servicesRes]) {
      if (response.error) throw new Error('Workspace overview data is unavailable. Please retry.');
    }

    const payments = (paymentsRes.data || []) as (Payment & { project?: { title?: string } })[];
    const sessions = (sessionsRes.data || []) as (Session & { project?: { title?: string } })[];
    const deliverables = (deliverablesRes.data || []) as (Deliverable & {
      project?: { title?: string };
    })[];
    const tasks = (tasksRes.data || []) as (Task & { project?: { title?: string } })[];
    const services = (servicesRes.data || []) as ProjectService[];

    // 3. Compute Needs Attention Items
    const attentionItems: AttentionItem[] = [];

    // Overdue payments
    for (const pay of payments) {
      if (pay.status === 'pending' && pay.due_date < todayStr) {
        attentionItems.push({
          id: `pay-${pay.id}`,
          type: 'overdue_payment',
          title: pay.label || `${pay.type.toUpperCase()} Payment`,
          subtitle: `Overdue since ${pay.due_date}`,
          dueDate: pay.due_date,
          projectId: pay.project_id,
          projectTitle: pay.project?.title || 'Active Project',
          amount: pay.amount,
          severity: 'high',
        });
      }
    }

    // Overdue deliverables or revision requests
    for (const del of deliverables) {
      if (del.status === 'revision_requested') {
        attentionItems.push({
          id: `rev-${del.id}`,
          type: 'revision_requested',
          title: del.label,
          subtitle: 'Client requested revisions',
          dueDate: del.deadline || todayStr,
          projectId: del.project_id,
          projectTitle: del.project?.title || 'Active Project',
          severity: 'high',
        });
      } else if (del.status !== 'approved' && del.deadline && del.deadline < todayStr) {
        attentionItems.push({
          id: `del-${del.id}`,
          type: 'overdue_deliverable',
          title: del.label,
          subtitle: `Delivery target missed (${del.deadline})`,
          dueDate: del.deadline,
          projectId: del.project_id,
          projectTitle: del.project?.title || 'Active Project',
          severity: 'high',
        });
      }
    }

    // Overdue tasks
    for (const task of tasks) {
      if (task.due_date && task.due_date < todayStr) {
        attentionItems.push({
          id: `task-${task.id}`,
          type: 'overdue_task',
          title: task.title,
          subtitle: `Task deadline missed (${task.due_date})`,
          dueDate: task.due_date,
          projectId: task.project_id,
          projectTitle: task.project?.title || 'Active Project',
          severity: 'medium',
        });
      }
    }

    // 4. Compute Today Items
    const todayItems: TodayItem[] = [];

    // Today sessions
    for (const ses of sessions) {
      if (ses.date === todayStr && ses.status !== 'cancelled') {
        const timeStr =
          ses.start_time && ses.end_time
            ? `${ses.start_time.slice(0, 5)} - ${ses.end_time.slice(0, 5)}`
            : ses.start_time
              ? `Call time: ${ses.start_time.slice(0, 5)}`
              : undefined;

        todayItems.push({
          id: `ses-${ses.id}`,
          type: 'session',
          title: ses.title,
          subtitle: ses.type.replace('_', ' ').toUpperCase(),
          timeOrStatus: timeStr,
          projectId: ses.project_id,
          projectTitle: ses.project?.title || 'Active Project',
          sessionType: ses.type,
          location: ses.location || undefined,
        });
      }
    }

    // Today tasks
    for (const task of tasks) {
      if (task.due_date === todayStr) {
        todayItems.push({
          id: `task-${task.id}`,
          type: 'task',
          title: task.title,
          subtitle: 'Due Today',
          projectId: task.project_id,
          projectTitle: task.project?.title || 'Active Project',
          isCompleted: task.status === 'done',
        });
      }
    }

    // Today payments
    for (const pay of payments) {
      if (pay.due_date === todayStr && pay.status === 'pending') {
        todayItems.push({
          id: `pay-${pay.id}`,
          type: 'payment',
          title: pay.label || `${pay.type.toUpperCase()} Payment`,
          subtitle: 'Payment Expected Today',
          projectId: pay.project_id,
          projectTitle: pay.project?.title || 'Active Project',
          amount: pay.amount,
        });
      }
    }

    // 5. Compute Upcoming Sessions (Next 14 Days)
    const horizon = new Date(todayStr + 'T00:00:00Z');
    horizon.setUTCDate(horizon.getUTCDate() + 14);
    const endDate = horizon.toISOString().slice(0, 10);
    const upcomingSessions = sessions.filter((s) => s.date >= todayStr && s.date < endDate && s.status === 'scheduled');

    // 6. Compute Metrics using canonical finance calculations
    let unpaidReceivablesTotal = 0;
    let receivedRevenueTotal = 0;

    for (const project of activeProjects) {
      const projServices = services.filter((s) => s.project_id === project.id);
      const projPayments = payments.filter((p) => p.project_id === project.id);

      const projFinance = calculateFinancialSummary({
        services: projServices,
        payments: projPayments,
      });

      unpaidReceivablesTotal += projFinance.remainingBalance;
      receivedRevenueTotal += projFinance.totalPaid;
    }

    const currentMonthPrefix = todayStr.slice(0, 7); // YYYY-MM
    const sessionsScheduledThisMonth = sessions.filter(
      (s) => s.date.startsWith(currentMonthPrefix) && s.status !== 'cancelled'
    ).length;

    return {
      activeProjects,
      attentionItems,
      todayItems,
      upcomingSessions,
      metrics: {
        activeProjectsCount: activeProjects.length,
        unpaidReceivablesTotal,
        receivedRevenueTotal,
        sessionsScheduledThisMonth,
      },
    };
  }

  async function fetchWorkspaceCalendarEvents(workspaceId: string): Promise<CalendarEvent[]> {
    apiArguments.fetchWorkspaceCalendarEvents.parse([workspaceId]);
    const [sessionsRes, deliverablesRes, paymentsRes] = await Promise.all([
      repository.from('sessions').select('*, project:projects(title)').eq('workspace_id', workspaceId),
      repository
        .from('deliverables')
        .select('*, project:projects(title)')
        .eq('workspace_id', workspaceId)
        .not('deadline', 'is', null),
      repository.from('payments').select('*, project:projects(title)').eq('workspace_id', workspaceId),
    ]);

    for (const response of [sessionsRes, deliverablesRes, paymentsRes]) {
      if (response.error) throw new Error('Calendar data is unavailable. Please retry.');
    }

    const events: CalendarEvent[] = [];

    const sessions = (sessionsRes.data || []) as (Session & { project?: { title?: string } })[];
    const deliverables = (deliverablesRes.data || []) as (Deliverable & {
      project?: { title?: string };
    })[];
    const payments = (paymentsRes.data || []) as (Payment & { project?: { title?: string } })[];

    // 1. Sessions
    for (const s of sessions) {
      const timeStr =
        s.start_time && s.end_time
          ? `${s.start_time.slice(0, 5)} - ${s.end_time.slice(0, 5)}`
          : s.start_time
            ? `Call: ${s.start_time.slice(0, 5)}`
            : undefined;

      events.push({
        id: `ses-${s.id}`,
        type: 'session',
        date: s.date,
        time: timeStr,
        title: s.title,
        projectId: s.project_id,
        projectTitle: s.project?.title || 'Project',
        status: s.status,
        location: s.location || undefined,
        detail: s.type.replace('_', ' ').toUpperCase(),
      });
    }

    // 2. Deliverables
    for (const d of deliverables) {
      if (d.deadline) {
        events.push({
          id: `del-${d.id}`,
          type: 'deliverable',
          date: d.deadline,
          title: d.label,
          projectId: d.project_id,
          projectTitle: d.project?.title || 'Project',
          status: d.status,
          detail: d.type_label || 'DELIVERABLE',
        });
      }
    }

    // 3. Payments
    for (const p of payments) {
      events.push({
        id: `pay-${p.id}`,
        type: 'payment',
        date: p.due_date,
        title: p.label || `${p.type.charAt(0).toUpperCase() + p.type.slice(1)} Payment`,
        projectId: p.project_id,
        projectTitle: p.project?.title || 'Project',
        status: p.status,
        amount: p.amount,
        detail: p.status === 'paid' ? 'Paid' : 'Due',
      });
    }

    return events.sort((a, b) => a.date.localeCompare(b.date));
  }
  return { fetchWorkspaceDashboardData, fetchWorkspaceCalendarEvents };
}
