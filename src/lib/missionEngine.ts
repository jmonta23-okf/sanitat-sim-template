/**
 * missionEngine.ts — motor pur `MissionRunner` amb 5 mecàniques en JSON.
 *
 * Sense React ni DOM: totes les funcions són pures i testables. Les opcions,
 * passos i afirmacions es barregen deterministament per alumne amb
 * `deterministicShuffle.ts`. Qualsevol pas es pot respondre amb clic o teclat.
 */

import type { OfficialReference } from '../types/simulator';
import type { OkfProvenance } from './okfGovernance';
import { hashString, shuffleForStudent } from './deterministicShuffle';

export type MissionTier = 'bronze' | 'silver' | 'gold';

export interface DialogueOption {
  id: string;
  text: string;
  isCorrect: boolean;
  redLine?: boolean;
  feedback: string;
}

export interface DialogueStep {
  id: string;
  kind: 'dialogue';
  speaker: string;
  speakerRole: string;
  prompt: string;
  options: readonly DialogueOption[];
  hintText?: string;
}

export interface SequenceItem {
  id: string;
  label: string;
}

export interface SequenceStep {
  id: string;
  kind: 'sequence';
  instruction: string;
  items: readonly SequenceItem[];
  correctOrder: readonly string[];
  redLineOnError?: boolean;
  explanation: string;
  hintText?: string;
}

export interface ClassifyBucket {
  id: string;
  label: string;
}

export interface ClassifyItem {
  id: string;
  label: string;
  correctBucketId: string;
  redLineIfWrong?: boolean;
  explanation: string;
}

export interface ClassifyStep {
  id: string;
  kind: 'classify';
  instruction: string;
  buckets: readonly ClassifyBucket[];
  items: readonly ClassifyItem[];
  hintText?: string;
}

export interface InspectStatement {
  id: string;
  text: string;
  isFalse: boolean;
  critical?: boolean;
  explanation: string;
}

export interface InspectStep {
  id: string;
  kind: 'inspect';
  instruction: string;
  documentTitle: string;
  documentText: string;
  statements: readonly InspectStatement[];
  explanation: string;
  hintText?: string;
}

export interface NumericCheckStep {
  id: string;
  kind: 'numeric_check';
  instruction: string;
  parameterLabel: string;
  unit: string;
  expectedValue: number;
  tolerance: number;
  redLineIfOutOfRange?: boolean;
  explanation: string;
  hintText?: string;
}

export type MissionStep =
  | DialogueStep
  | SequenceStep
  | ClassifyStep
  | InspectStep
  | NumericCheckStep;

export type CognitiveLevel =
  | 'recordar'
  | 'comprendre'
  | 'aplicar'
  | 'analitzar'
  | 'avaluar';

export interface MissionDefinition {
  id: string;
  title: string;
  unit: string;
  tier: MissionTier;
  briefing: string;
  curriculumTags?: string[];
  /** Objectiu d'aprenentatge visible per a l'alumnat. */
  learningObjective?: string;
  /** Nivell cognitiu (taxonomia revisada de Bloom). */
  cognitiveLevel?: CognitiveLevel;
  /** Temps estimat de realització en minuts. */
  estimatedMinutes?: number;
  /** Llindar d'aprovació (0–100; per defecte 70). */
  passThresholdPct?: number;
  /** Passos indispensables: si un no es supera, la missió no s'aprova. */
  requiredStepIds?: string[];
  steps: readonly MissionStep[];
  references: readonly OfficialReference[];
  provenance: OkfProvenance;
}

export type MissionAnswer =
  | { kind: 'dialogue'; optionId: string }
  | { kind: 'sequence'; order: readonly string[] }
  | { kind: 'classify'; assignments: Readonly<Record<string, string>> }
  | { kind: 'inspect'; selectedFalseIds: readonly string[] }
  | { kind: 'numeric_check'; value: string };

export interface MissionStepResult {
  passed: boolean;
  redLine: boolean;
  scorePct: number;
  feedback: string;
}

export interface MissionRunResult {
  passed: boolean;
  redLine: boolean;
  scorePct: number;
  passedSteps: number;
  totalSteps: number;
  /** Llindar d'aprovació aplicat (per defecte 70). */
  thresholdPct: number;
  /** Passos indispensables no superats. */
  requiredFailed: string[];
}

const EMPTY_RESULT = (feedback: string): MissionStepResult => ({
  passed: false,
  redLine: false,
  scorePct: 0,
  feedback,
});

/** Avalua un pas concret amb la resposta de l'alumnat. */
export function evaluateMissionStep(step: MissionStep, answer: MissionAnswer): MissionStepResult {
  if (answer.kind !== step.kind) return EMPTY_RESULT('Resposta no vàlida per a aquest pas.');

  switch (step.kind) {
    case 'dialogue': {
      if (answer.kind !== 'dialogue') return EMPTY_RESULT('Tria una opció.');
      const option = step.options.find((o) => o.id === answer.optionId);
      if (!option) return EMPTY_RESULT('Tria una opció vàlida.');
      return {
        passed: option.isCorrect,
        redLine: !option.isCorrect && option.redLine === true,
        scorePct: option.isCorrect ? 100 : 0,
        feedback: option.feedback,
      };
    }
    case 'sequence': {
      if (answer.kind !== 'sequence') return EMPTY_RESULT('Ordena els passos.');
      const hits = step.correctOrder.filter((id, i) => answer.order[i] === id).length;
      const passed = answer.order.length === step.correctOrder.length && hits === step.correctOrder.length;
      return {
        passed,
        redLine: !passed && step.redLineOnError === true,
        scorePct: passed ? 100 : Math.round((hits / Math.max(1, step.correctOrder.length)) * 100),
        feedback: passed ? `Ordre correcte. ${step.explanation}` : `Ordre incorrecte (${hits}/${step.correctOrder.length} passos a lloc). ${step.explanation}`,
      };
    }
    case 'classify': {
      if (answer.kind !== 'classify') return EMPTY_RESULT('Assigna cada element a una cubeta.');
      const wrong = step.items.filter((item) => answer.assignments[item.id] !== item.correctBucketId);
      const scorePct = Math.round(((step.items.length - wrong.length) / Math.max(1, step.items.length)) * 100);
      const redLine = wrong.some((item) => item.redLineIfWrong === true);
      const feedback =
        wrong.length === 0
          ? 'Classificació correcta.'
          : wrong.map((item) => item.explanation).join(' ');
      return { passed: wrong.length === 0, redLine, scorePct, feedback };
    }
    case 'inspect': {
      if (answer.kind !== 'inspect') return EMPTY_RESULT('Marca les afirmacions falses.');
      const selected = new Set(answer.selectedFalseIds);
      const falseStatements = step.statements.filter((s) => s.isFalse);
      const trueStatements = step.statements.filter((s) => !s.isFalse);
      const missed = falseStatements.filter((s) => !selected.has(s.id));
      const falsePositives = trueStatements.filter((s) => selected.has(s.id));
      const raw = falseStatements.length === 0 ? 0 : ((falseStatements.length - missed.length) / falseStatements.length) * 100;
      const scorePct = Math.max(0, Math.round(raw - falsePositives.length * 25));
      const redLine = missed.some((s) => s.critical === true);
      const passed = missed.length === 0 && falsePositives.length === 0;
      return {
        passed,
        redLine,
        scorePct: passed ? 100 : scorePct,
        feedback: `${passed ? 'Auditoria correcta.' : `Falses deixades passar: ${missed.length} · Falsos positius: ${falsePositives.length}.`} ${step.explanation}`,
      };
    }
    case 'numeric_check': {
      if (answer.kind !== 'numeric_check') return EMPTY_RESULT('Escriu un número.');
      const normalized = answer.value.trim().replace(',', '.');
      const value = Number(normalized);
      if (normalized === '' || !Number.isFinite(value)) {
        return EMPTY_RESULT('Escriu un número vàlid (pots fer servir coma o punt decimal).');
      }
      const diff = Math.abs(value - step.expectedValue);
      const passed = diff <= step.tolerance + 1e-9;
      return {
        passed,
        redLine: !passed && step.redLineIfOutOfRange === true,
        scorePct: passed ? 100 : 0,
        feedback: passed
          ? step.explanation
          : `Valor fora de tolerància (esperat ${step.expectedValue}${step.unit ? ` ${step.unit}` : ''} ± ${step.tolerance}). ${step.explanation}`,
      };
    }
  }
}

/** Llindar d'aprovació efectiu d'una missió (0–100, per defecte 70). */
export function missionPassThreshold(mission: MissionDefinition): number {
  const raw = mission.passThresholdPct;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 70;
  return Math.min(100, Math.max(0, raw));
}

/**
 * Avalua la missió sencera: tots els passos intentats, 0 Línies Vermelles,
 * `scorePct >= passThresholdPct` (per defecte 70 %) i tots els
 * `requiredStepIds` superats.
 */
export function evaluateMissionRun(
  mission: MissionDefinition,
  stepResults: Readonly<Record<string, MissionStepResult>>
): MissionRunResult {
  const totalSteps = mission.steps.length;
  let attempted = 0;
  let passedSteps = 0;
  let redLine = false;
  let scoreSum = 0;
  for (const step of mission.steps) {
    const r = stepResults[step.id];
    if (!r) continue;
    attempted += 1;
    scoreSum += r.scorePct;
    if (r.passed) passedSteps += 1;
    if (r.redLine) redLine = true;
  }
  const scorePct = totalSteps === 0 ? 0 : Math.round(scoreSum / totalSteps);
  const allAttempted = attempted === totalSteps;
  const thresholdPct = missionPassThreshold(mission);
  const requiredFailed = (mission.requiredStepIds ?? []).filter(
    (id) => stepResults[id]?.passed !== true
  );
  const passed =
    allAttempted && !redLine && scorePct >= thresholdPct && requiredFailed.length === 0;
  return { passed, redLine, scorePct, passedSteps, totalSteps, thresholdPct, requiredFailed };
}

/** Empremta estable del contingut avaluable (invalida respostes velles). */
export function missionRevision(mission: MissionDefinition): string {
  const payload = JSON.stringify({
    id: mission.id,
    title: mission.title,
    unit: mission.unit,
    tier: mission.tier,
    briefing: mission.briefing,
    curriculumTags: mission.curriculumTags ?? [],
    learningObjective: mission.learningObjective ?? '',
    cognitiveLevel: mission.cognitiveLevel ?? '',
    estimatedMinutes: mission.estimatedMinutes ?? 0,
    passThresholdPct: mission.passThresholdPct ?? 70,
    requiredStepIds: mission.requiredStepIds ?? [],
    steps: mission.steps,
    references: mission.references.map((r) => r.id),
  });
  return hashString(payload).toString(16).padStart(8, '0');
}

/** Barreja les opcions d'un diàleg de manera estable per alumne. */
export function shuffledDialogueOptions(
  step: DialogueStep,
  studentId: string
): DialogueOption[] {
  return shuffleForStudent(step.options, studentId, `${step.id}:dialogue`);
}

/** Barreja els elements d'una seqüència de manera estable per alumne. */
export function shuffledSequenceItems(
  step: SequenceStep,
  studentId: string
): SequenceItem[] {
  return shuffleForStudent(step.items, studentId, `${step.id}:sequence`);
}

/** Barreja les afirmacions d'un inspect de manera estable per alumne. */
export function shuffledInspectStatements(
  step: InspectStep,
  studentId: string
): InspectStatement[] {
  return shuffleForStudent(step.statements, studentId, `${step.id}:inspect`);
}
