import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { Task, CreateTaskInput, UpdateTaskInput, TaskStatus } from '../types';

export async function fetchProjectTasks(workspaceId: string, projectId: string): Promise<Task[]> {
  const args = apiArguments.fetchProjectTasks.parse([workspaceId, projectId]);
  return callDomain<Task[]>("fetchProjectTasks", args);
}

export async function createTask(input: CreateTaskInput): Promise<Task> {
  const args = apiArguments.createTask.parse([input]);
  return callDomain<Task>("createTask", args);
}

export async function updateTask(
  workspaceId: string,
  projectId: string,
  taskId: string,
  input: UpdateTaskInput
): Promise<Task> {
  const args = apiArguments.updateTask.parse([workspaceId, projectId, taskId, input]);
  return callDomain<Task>("updateTask", args);
}

export async function toggleTaskStatus(
  workspaceId: string,
  projectId: string,
  taskId: string,
  currentStatus: TaskStatus
): Promise<Task> {
  const args = apiArguments.toggleTaskStatus.parse([workspaceId, projectId, taskId, currentStatus]);
  return callDomain<Task>("toggleTaskStatus", args);
}

export async function deleteTask(
  workspaceId: string,
  projectId: string,
  taskId: string
): Promise<void> {
  const args = apiArguments.deleteTask.parse([workspaceId, projectId, taskId]);
  await callDomain<void>("deleteTask", args);
}
