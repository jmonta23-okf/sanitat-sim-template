/**
 * missionProgress.ts — progrés persistent de missions per alumne + missió.
 *
 * Desa respostes en curs, resultats per pas, revisió del contingut (`revs`) i
 * Línia Vermella persistent (també sincronitzada amb `attemptStore.ts`).
 */

import { STORAGE_PREFIX, simulatorConfig } from '../config/simulatorConfig';
import type {
  MissionAnswer,
  MissionDefinition,
  MissionStepResult,
} from './missionEngine';
import { missionRevision } from './missionEngine';

export interface MissionProgressState {
  index: number;
  answers: Record<string, MissionAnswer>;
  results: Record<string, MissionStepResult>;
  redLine: boolean;
  completed: boolean;
  revs: Record<string, string>;
}

export function emptyMissionProgress(): MissionProgressState {
  return { index: 0, answers: {}, results: {}, redLine: false, completed: false, revs: {} };
}

export function missionProgressKey(studentId: string, missionId: string): string {
  return `${STORAGE_PREFIX}:mission-progress:${simulatorConfig.id}:${studentId.trim().toUpperCase()}:${missionId}`;
}

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Llegeix el progrés desat (o un estat buit si no n'hi ha o és invàlid). */
export function readMissionProgress(studentId: string, missionId: string): MissionProgressState {
  const ls = storage();
  if (!ls || !studentId || !missionId) return emptyMissionProgress();
  try {
    const raw = ls.getItem(missionProgressKey(studentId, missionId));
    if (!raw) return emptyMissionProgress();
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return emptyMissionProgress();
    }
    const obj = parsed as Partial<MissionProgressState>;
    const revs: Record<string, string> = {};
    if (obj.revs && typeof obj.revs === 'object' && !Array.isArray(obj.revs)) {
      for (const [key, value] of Object.entries(obj.revs)) {
        if (typeof value === 'string') revs[key] = value;
      }
    }
    return {
      index: typeof obj.index === 'number' && obj.index >= 0 ? Math.floor(obj.index) : 0,
      answers:
        obj.answers && typeof obj.answers === 'object' && !Array.isArray(obj.answers)
          ? (obj.answers as Record<string, MissionAnswer>)
          : {},
      results:
        obj.results && typeof obj.results === 'object' && !Array.isArray(obj.results)
          ? (obj.results as Record<string, MissionStepResult>)
          : {},
      redLine: obj.redLine === true,
      completed: obj.completed === true,
      revs,
    };
  } catch {
    return emptyMissionProgress();
  }
}

export function writeMissionProgress(
  studentId: string,
  missionId: string,
  state: MissionProgressState
): void {
  const ls = storage();
  if (!ls || !studentId || !missionId) return;
  try {
    ls.setItem(missionProgressKey(studentId, missionId), JSON.stringify(state));
  } catch {
    /* quota exhaurida o mode privat: el progrés queda en memòria */
  }
}

/**
 * Si la missió ha canviat de contingut respecte de la revisió desada, descarta
 * respostes, resultats i Línia Vermella antics (l'empremta nova queda a `revs`).
 */
export function dropStaleMissions(
  state: MissionProgressState,
  missions: readonly MissionDefinition[]
): MissionProgressState {
  for (const mission of missions) {
    const rev = missionRevision(mission);
    const saved = state.revs[mission.id];
    if (saved !== undefined && saved !== rev) {
      return { ...emptyMissionProgress(), revs: { [mission.id]: rev } };
    }
  }
  return state;
}
