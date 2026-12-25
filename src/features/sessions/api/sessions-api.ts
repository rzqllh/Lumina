import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { Session, CreateSessionInput, UpdateSessionInput, SessionStatus } from '../types';

export async function fetchProjectSessions(
  workspaceId: string,
  projectId: string
): Promise<Session[]> {
  const args = apiArguments.fetchProjectSessions.parse([workspaceId, projectId]);
  return callDomain<Session[]>("fetchProjectSessions", args);
}

export async function createSession(input: CreateSessionInput): Promise<Session> {
  const args = apiArguments.createSession.parse([input]);
  return callDomain<Session>("createSession", args);
}

export async function updateSession(
  workspaceId: string,
  projectId: string,
  sessionId: string,
  input: UpdateSessionInput
): Promise<Session> {
  const args = apiArguments.updateSession.parse([workspaceId, projectId, sessionId, input]);
  return callDomain<Session>("updateSession", args);
}

export async function updateSessionStatus(
  workspaceId: string,
  projectId: string,
  sessionId: string,
  status: SessionStatus
): Promise<Session> {
  const args = apiArguments.updateSessionStatus.parse([workspaceId, projectId, sessionId, status]);
  return callDomain<Session>("updateSessionStatus", args);
}

export async function deleteSession(
  workspaceId: string,
  projectId: string,
  sessionId: string
): Promise<void> {
  const args = apiArguments.deleteSession.parse([workspaceId, projectId, sessionId]);
  await callDomain<void>("deleteSession", args);
}
