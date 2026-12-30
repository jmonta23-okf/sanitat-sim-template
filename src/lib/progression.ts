/**
 * progression.ts — motor pur de progressió honesta.
 *
 * Només compta evidències reals (`graded_attempt`): els esdeveniments de
 * sistema valen 0 XP, una Línia Vermella val 0 XP i reinicia la ratxa de
 * seguretat. Els rangs són professionals i adults (sense rànquings entre
 * companys ni punts per clicar botons).
 */

import type { ActionLog } from './exportSchema';
import { MODULE_COMPLETE_ACTION } from './evidence';
import { normalizeEventType } from './analytics';

export interface ProfessionalRank {
  name: string;
  minXp: number;
}

export const RANKS: readonly ProfessionalRank[] = [
  { name: 'Incorporació', minXp: 0 },
  { name: 'Pràctiques guiades', minXp: 150 },
  { name: 'Suport de guàrdia', minXp: 350 },
  { name: 'Referent de torn', minXp: 600 },
];

export interface Progression {
  xp: number;
  rank: string;
  nextRank: string | null;
  rankProgressPct: number;
  safetyStreak: number;
  bestSafetyStreak: number;
  shiftCompleted: number;
  shiftTotal: number;
}

export interface ProgressionModule {
  id: string;
  label?: string;
}

/** XP d'aquest intent avaluable; 0 per a Línia Vermella o esdeveniment de sistema. */
function xpForLog(log: ActionLog): number {
  if (log.action === 'red_line') return 0;
  if (log.redLine === true) return 0;
  if (normalizeEventType(log) === 'system_event') return 0;
  const isRedLineAttempt =
    log.isError === true && (log.details ?? '').includes(':lv');
  if (isRedLineAttempt) return 0;
  if (log.isError === true) return 10;
  if (log.isRetry === true) return 50;
  return 100;
}

function isRedLineLog(log: ActionLog): boolean {
  if (log.action === 'red_line') return true;
  if (log.redLine === true) return true;
  return log.isError === true && (log.details ?? '').includes(':lv');
}

/** Rank corresponent a un XP donat. */
export function rankForXp(xp: number): ProfessionalRank {
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (xp >= rank.minXp) current = rank;
  }
  return current;
}

/** Calcula la progressió de l'alumne a partir dels seus registres reals. */
export function computeProgression(
  logs: readonly ActionLog[],
  modules: readonly ProgressionModule[] = []
): Progression {
  // Ordre cronològic estable (els logs de Dexie ja solen arribar ordenats,
  // però els imports poden venir desordenats).
  const sorted = logs
    .map((log, index) => ({ log, index }))
    .sort((a, b) => {
      const byTime = a.log.timestamp.localeCompare(b.log.timestamp);
      return byTime !== 0 ? byTime : a.index - b.index;
    })
    .map((item) => item.log);

  let xp = 0;
  let safetyStreak = 0;
  let bestSafetyStreak = 0;

  for (const log of sorted) {
    if (log.action === 'red_line' || log.redLine === true) {
      safetyStreak = 0;
      if (normalizeEventType(log) === 'system_event') continue;
    }
    if (normalizeEventType(log) === 'system_event') continue;
    const isRedLine = isRedLineLog(log);
    xp += xpForLog(log);
    if (isRedLine) {
      safetyStreak = 0;
      continue;
    }
    safetyStreak += 1;
    bestSafetyStreak = Math.max(bestSafetyStreak, safetyStreak);
  }

  const rankIndex = RANKS.findIndex((r) => r.name === rankForXp(xp).name);
  const rank = RANKS[rankIndex];
  const next = RANKS[rankIndex + 1] ?? null;
  const span = next ? next.minXp - rank.minXp : 0;
  const rankProgressPct = next
    ? Math.max(0, Math.min(100, Math.round(((xp - rank.minXp) / span) * 100)))
    : 100;

  const shiftCompleted = modules.filter((m) =>
    sorted.some(
      (l) =>
        l.moduleId === m.id &&
        l.action === MODULE_COMPLETE_ACTION &&
        !l.isError
    )
  ).length;

  return {
    xp,
    rank: rank.name,
    nextRank: next ? next.name : null,
    rankProgressPct,
    safetyStreak,
    bestSafetyStreak,
    shiftCompleted,
    shiftTotal: modules.length,
  };
}
