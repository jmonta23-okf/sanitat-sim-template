/**
 * badges.ts — insígnies formatives derivades d'evidències reals.
 *
 * Cada insígnia descriu una conducta observable (constància, precisió,
 * reflexió) i es desbloqueja només amb dades de `actionLogs` + reflexió.
 * No hi ha insígnies per «clicar»: si no hi ha evidència, no es desbloqueja.
 */

import type { ActionLog } from './exportSchema';
import type { EvidenceSummary } from './evidence';

export type BadgeId = 'first-evidence' | 'precision' | 'persistence' | 'reflection';

export interface BadgeDefinition {
  id: BadgeId;
  icon: string;
  title: string;
  description: string;
}

export interface BadgeStatus extends BadgeDefinition {
  unlocked: boolean;
}

/** Llindars (purs, exportats per als tests). */
export const PRECISION_MIN_ACTIONS = 5;
export const PERSISTENCE_MIN_ACTIONS = 10;

export const BADGES: readonly BadgeDefinition[] = [
  {
    id: 'first-evidence',
    icon: '🌱',
    title: 'Primera evidència',
    description: 'Ha registrat com a mínim una acció real a l’activitat.',
  },
  {
    id: 'precision',
    icon: '🎯',
    title: 'Precisió',
    description: `Cinc accions o més amb el 100 % sense errors (llindar: ${PRECISION_MIN_ACTIONS}).`,
  },
  {
    id: 'persistence',
    icon: '🔁',
    title: 'Constància',
    description: `Deu accions o més registrades (llindar: ${PERSISTENCE_MIN_ACTIONS}).`,
  },
  {
    id: 'reflection',
    icon: '🪞',
    title: 'Reflexió metacognitiva',
    description: 'Ha escrit una reflexió de tancament amb evidències prèvies.',
  },
];

export interface BadgeContext {
  evidence: EvidenceSummary;
  logs: readonly ActionLog[];
  hasReflection: boolean;
}

/** Avalua les 4 insígnies sobre les evidències de l'alumne actiu. */
export function evaluateBadges(context: BadgeContext): Record<BadgeId, boolean> {
  const { evidence, logs, hasReflection } = context;

  return {
    'first-evidence': evidence.totalActions >= 1,
    precision:
      evidence.totalActions >= PRECISION_MIN_ACTIONS && evidence.accuracyPct === 100,
    persistence: evidence.totalActions >= PERSISTENCE_MIN_ACTIONS,
    reflection: hasReflection && logs.length >= 1,
  };
}

/** Llista d'insígnies amb el seu estat per pintar-les a la interfície. */
export function getBadgeStatuses(context: BadgeContext): BadgeStatus[] {
  const unlocked = evaluateBadges(context);
  return BADGES.map((badge) => ({ ...badge, unlocked: unlocked[badge.id] }));
}
