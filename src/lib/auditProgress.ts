/**
 * auditProgress.ts — progrés de treball de «Audita la IA» persistent per
 * alumne (en localStorage). Canviar de vista o recarregar no perd el cas en
 * curs, les afirmacions marcades ni els casos superats.
 */

import { STORAGE_PREFIX, simulatorConfig } from '../config/simulatorConfig';

export interface AuditCaseDraft {
  selected: string[];
  category: string | null;
  submitted: boolean;
}

export interface AuditProgressState {
  index: number;
  attempts: Record<string, AuditCaseDraft>;
  results: Record<string, { passed: boolean; redLine: boolean }>;
  passedCases: string[];
  /** Revisió del contingut del cas (`caseRevision`) per invalidar progrés vell. */
  revs: Record<string, string>;
}

export function emptyAuditProgress(): AuditProgressState {
  return { index: 0, attempts: {}, results: {}, passedCases: [], revs: {} };
}

/** Clau de `localStorage` del progrés d'un alumne (també l'usa el Pànic RGPD). */
export function auditProgressKey(studentId: string): string {
  return `${STORAGE_PREFIX}:audit-progress:${simulatorConfig.id}:${studentId.trim().toUpperCase()}`;
}

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Llegeix el progrés desat (o un estat buit si no n'hi ha o està corromput). */
export function readAuditProgress(studentId: string): AuditProgressState {
  const ls = storage();
  if (!ls || !studentId) return emptyAuditProgress();
  try {
    const raw = ls.getItem(auditProgressKey(studentId));
    if (!raw) return emptyAuditProgress();
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object') return emptyAuditProgress();
    const obj = parsed as Partial<AuditProgressState>;
    const revs: Record<string, string> = {};
    if (obj.revs && typeof obj.revs === 'object' && !Array.isArray(obj.revs)) {
      for (const [key, value] of Object.entries(obj.revs)) {
        if (typeof value === 'string') revs[key] = value;
      }
    }
    return {
      index: typeof obj.index === 'number' && obj.index >= 0 ? Math.floor(obj.index) : 0,
      attempts:
        obj.attempts && typeof obj.attempts === 'object'
          ? (obj.attempts as Record<string, AuditCaseDraft>)
          : {},
      results:
        obj.results && typeof obj.results === 'object'
          ? (obj.results as Record<string, { passed: boolean; redLine: boolean }>)
          : {},
      passedCases: Array.isArray(obj.passedCases)
        ? obj.passedCases.filter((c): c is string => typeof c === 'string')
        : [],
      revs,
    };
  } catch {
    return emptyAuditProgress();
  }
}

/** Desa el progrés de l'alumne. */
export function writeAuditProgress(studentId: string, state: AuditProgressState): void {
  const ls = storage();
  if (!ls || !studentId) return;
  try {
    ls.setItem(auditProgressKey(studentId), JSON.stringify(state));
  } catch {
    /* quota exhaurida o mode privat: el progrés queda només en memòria */
  }
}
