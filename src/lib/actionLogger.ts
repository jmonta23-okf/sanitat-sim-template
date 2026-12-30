/**
 * actionLogger.ts — registre d'accions amb `eventType` explícit i durada real.
 *
 * Sempre mesura una durada > 0 ms (encara que l'acció es faci dins el mateix
 * mil·lisegon en què es va obrir el cas): `elapsedMs` retorna com a mínim 1.
 */

import { db, type LogRow } from './db';
import { nowMs } from './clock';
import { SYSTEM_ACTIONS, type EventType } from './analytics';
import { findModule } from './curriculum';

/** Esdeveniment de finestra perquè la barra de consola refresqui el progrés. */
export const LOGS_UPDATED_EVENT = 'sim:logs-updated';

export interface LogActionInput {
  studentId: string;
  moduleId: string;
  action: string;
  caseId?: string;
  details?: string;
  isError?: boolean;
  isRetry?: boolean;
  eventType?: EventType;
  /** Etiquetes curriculars (per defecte, les `raTags` del mòdul). */
  curriculumTags?: string[];
  /** Cert si l'intent ha disparat una Línia Vermella. */
  redLine?: boolean;
  /** Identificador d'origen (sessions fusionades). */
  origin?: string;
  /** Instant d'inici (ms) des del qual es mesura la durada. */
  startedAt?: number;
}

/** Durada en ms amb un mínim d'1 ms (mai 0 ms per a un intent real). */
export function elapsedMs(startedAt: number, now: number = nowMs()): number {
  return Math.max(1, now - startedAt);
}

/** Desa un registre a `actionLogs` amb el seu tipus d'esdeveniment. */
export async function logAction(input: LogActionInput): Promise<LogRow> {
  const now = nowMs();
  const eventType: EventType =
    input.eventType ?? (SYSTEM_ACTIONS.includes(input.action) ? 'system_event' : 'graded_attempt');
  const tags =
    input.curriculumTags ?? findModule(input.moduleId)?.raTags ?? [];
  const entry: LogRow = {
    studentId: input.studentId,
    moduleId: input.moduleId,
    action: input.action,
    timestamp: new Date(now).toISOString(),
    eventType,
    ...(input.caseId ? { caseId: input.caseId } : {}),
    ...(tags.length > 0 ? { curriculumTags: [...tags] } : {}),
    ...(input.origin ? { origin: input.origin } : {}),
    ...(input.startedAt !== undefined ? { durationMs: elapsedMs(input.startedAt, now) } : {}),
    ...(input.isError !== undefined ? { isError: input.isError } : {}),
    ...(input.isRetry !== undefined ? { isRetry: input.isRetry } : {}),
    ...(input.redLine !== undefined ? { redLine: input.redLine } : {}),
    ...(input.details !== undefined ? { details: input.details } : {}),
  };
  await db.actionLogs.add(entry);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(LOGS_UPDATED_EVENT));
  return entry;
}
