/**
 * missionProgress.ts — progrés persistent de missions per alumne + missió.
 *
 * Desa respostes en curs, resultats per pas, revisió del contingut (`revs`),
 * Línia Vermella persistent (també sincronitzada amb `attemptStore.ts`) i el
 * cicle de retroacció formativa: per cada pas es guarda el **primer resultat**
 * (`firstResult`, immutable un cop registrat) i el **resultat actual**
 * (`result`, darrer intent o rectificació), amb `rectified` quan el primer
 * intent no va superar el pas i el darrer sí.
 */

import { STORAGE_PREFIX, simulatorConfig } from '../config/simulatorConfig';
import type {
  MissionAnswer,
  MissionDefinition,
  MissionStepResult,
} from './missionEngine';
import { missionRevision } from './missionEngine';

/** Registre d'un pas: 1r intent (immutable) + resultat actual/rectificat. */
export interface MissionStepRecord {
  firstResult: MissionStepResult;
  result: MissionStepResult;
  /** Cert si el 1r intent no va passar i el resultat actual sí. */
  rectified?: boolean;
}

export interface MissionProgressState {
  index: number;
  answers: Record<string, MissionAnswer>;
  /** Resultat actual (últim intent) de cada pas. */
  results: Record<string, MissionStepResult>;
  /** Per pas: 1r intent immutable + resultat actual + rectificació. */
  steps: Record<string, MissionStepRecord>;
  redLine: boolean;
  /** Cert si el PRIMER intent d'algun pas va ser Línia Vermella (honestedat clínica). */
  firstRedLine: boolean;
  completed: boolean;
  revs: Record<string, string>;
}

export function emptyMissionProgress(): MissionProgressState {
  return {
    index: 0,
    answers: {},
    results: {},
    steps: {},
    redLine: false,
    firstRedLine: false,
    completed: false,
    revs: {},
  };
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

function isStepResult(value: unknown): value is MissionStepResult {
  if (value === null || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.passed === 'boolean' &&
    typeof v.redLine === 'boolean' &&
    typeof v.scorePct === 'number' &&
    typeof v.feedback === 'string'
  );
}

function readStepRecords(value: unknown): Record<string, MissionStepRecord> {
  const out: Record<string, MissionStepRecord> = {};
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const [stepId, raw] of Object.entries(value as Record<string, unknown>)) {
    if (raw === null || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;
    if (!isStepResult(rec.firstResult) || !isStepResult(rec.result)) continue;
    out[stepId] = {
      firstResult: rec.firstResult,
      result: rec.result,
      ...(rec.rectified === true ? { rectified: true } : {}),
    };
  }
  return out;
}

function readResults(value: unknown): Record<string, MissionStepResult> {
  const out: Record<string, MissionStepResult> = {};
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const [stepId, raw] of Object.entries(value as Record<string, unknown>)) {
    if (isStepResult(raw)) out[stepId] = raw;
  }
  return out;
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
    const steps = readStepRecords(obj.steps);
    return {
      index: typeof obj.index === 'number' && obj.index >= 0 ? Math.floor(obj.index) : 0,
      answers:
        obj.answers && typeof obj.answers === 'object' && !Array.isArray(obj.answers)
          ? (obj.answers as Record<string, MissionAnswer>)
          : {},
      results: readResults(obj.results),
      steps,
      redLine: obj.redLine === true,
      firstRedLine:
        obj.firstRedLine === true ||
        Object.values(steps).some((rec) => rec.firstResult.redLine === true),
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
 * Registra l'avaluació d'un pas:
 * · El PRIMER resultat es desa a `firstResult` i ja no es modifica mai més.
 * · `result` i `results[stepId]` guarden el darrer intent (o rectificació).
 * · `rectified` és cert si el 1r intent no va passar i el resultat actual sí.
 * · `firstRedLine` queda marcat per sempre si el 1r intent va ser Línia Vermella.
 */
export function recordStepResult(
  state: MissionProgressState,
  stepId: string,
  evaluation: MissionStepResult
): MissionProgressState {
  const previous = state.steps[stepId];
  const firstResult = previous ? previous.firstResult : evaluation;
  const rectified = !firstResult.passed && evaluation.passed;
  const record: MissionStepRecord = {
    firstResult,
    result: evaluation,
    ...(rectified ? { rectified: true } : {}),
  };
  return {
    ...state,
    results: { ...state.results, [stepId]: evaluation },
    steps: { ...state.steps, [stepId]: record },
    redLine: state.redLine || evaluation.redLine,
    firstRedLine: state.firstRedLine || firstResult.redLine,
  };
}

/**
 * Prepara la rectificació immediata d'un pas: esborra la resposta i el
 * resultat actual perquè l'alumne el pugui tornar a intentar, però conserva
 * `firstResult` (i, per tant, `firstRedLine` i la marca de rectificació).
 */
export function rectifyStep(state: MissionProgressState, stepId: string): MissionProgressState {
  const results = { ...state.results };
  delete results[stepId];
  const answers = { ...state.answers };
  delete answers[stepId];
  return { ...state, results, answers };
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
