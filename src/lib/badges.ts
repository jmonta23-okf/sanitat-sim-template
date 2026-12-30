/**
 * badges.ts — insígnies formatives derivades d'evidències reals.
 *
 * · Les insígnies de precisió i constància exigeixen **casos diferents**
 *   (`caseId` distints): repetir 10 vegades el mateix cas no les desbloqueja.
 * · La precisió es bloqueja si hi ha hagut cap Línia Vermella registrada.
 * · Els esdeveniments de sistema no compten com a intents.
 */

import type { ActionLog } from './exportSchema';
import type { EvidenceSummary } from './evidence';
import { gradableLogs, summarizeAttempts } from './analytics';
import { SAMPLE_AI_AUDIT_CASES } from './aiAuditEngine';

export type BadgeId = 'first-evidence' | 'precision' | 'persistence' | 'reflection' | 'shift-completed';

export interface BadgeDefinition {
  id: BadgeId;
  icon: string;
  title: string;
  description: string;
}

export interface BadgeStatus extends BadgeDefinition {
  unlocked: boolean;
}

/** Nombre de casos d'exemple disponibles (mai menys d'1). */
const AVAILABLE_CASES = Math.max(1, SAMPLE_AI_AUDIT_CASES.length);

/**
 * Nombre mínim de casos diferents per a la precisió: 3, ajustat al nombre de
 * casos disponibles perquè totes les insígnies es puguin assolir sense
 * importar casos externs.
 */
export const PRECISION_MIN_CASES = Math.min(3, AVAILABLE_CASES);
/** Nombre mínim de casos diferents per a la constància (ajustat als disponibles). */
export const PERSISTENCE_MIN_CASES = Math.min(3, AVAILABLE_CASES);

export const BADGES: readonly BadgeDefinition[] = [
  {
    id: 'first-evidence',
    icon: '🌱',
    title: 'Primera evidència',
    description: 'Ha registrat com a mínim un intent avaluable a l’activitat.',
  },
  {
    id: 'precision',
    icon: '🎯',
    title: 'Precisió',
    description: `${PRECISION_MIN_CASES} o més casos diferents amb el 100 % d’encert i cap Línia Vermella (llindar: ${PRECISION_MIN_CASES}).`,
  },
  {
    id: 'persistence',
    icon: '🔁',
    title: 'Constància',
    description: `${PERSISTENCE_MIN_CASES} o més casos diferents treballats (llindar: ${PERSISTENCE_MIN_CASES} casos diferents).`,
  },
  {
    id: 'reflection',
    icon: '🪞',
    title: 'Reflexió metacognitiva',
    description: 'Ha escrit una reflexió de tancament amb intents avaluables previs.',
  },
  {
    id: 'shift-completed',
    icon: '🏥',
    title: 'Torn completat',
    description: 'Ha superat una missió del torn sense cap Línia Vermella.',
  },
];

export interface BadgeContext {
  evidence: EvidenceSummary;
  logs: readonly ActionLog[];
  hasReflection: boolean;
}

/** Avalua les 4 insígnies sobre les evidències de l'alumne actiu. */
export function evaluateBadges(context: BadgeContext): Record<BadgeId, boolean> {
  const { logs, hasReflection } = context;
  const stats = summarizeAttempts(logs);
  const hasRedLine = logs.some((l) => l.action === 'red_line');

  return {
    'first-evidence': stats.gradedAttempts >= 1,
    precision:
      stats.gradedAttempts >= PRECISION_MIN_CASES &&
      stats.accuracyPct === 100 &&
      stats.distinctCases >= PRECISION_MIN_CASES &&
      !hasRedLine,
    persistence: stats.distinctCases >= PERSISTENCE_MIN_CASES,
    reflection: hasReflection && gradableLogs(logs).length >= 1,
    'shift-completed': logs.some(
      (l) =>
        l.action === 'mission_complete' &&
        !l.isError &&
        l.redLine !== true &&
        !(l.details ?? '').includes(':lv')
    ),
  };
}

/** Llista d'insígnies amb el seu estat per pintar-les a la interfície. */
export function getBadgeStatuses(context: BadgeContext): BadgeStatus[] {
  const unlocked = evaluateBadges(context);
  return BADGES.map((badge) => ({ ...badge, unlocked: unlocked[badge.id] }));
}
