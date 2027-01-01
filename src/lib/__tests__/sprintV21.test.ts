/**
 * sprintV21.test.ts — invariants de la v2.1.0:
 * · markRedLine no incrementa intents; missió de 3 passos a la primera = 1 intent.
 * · passThresholdPct i requiredStepIds a evaluateMissionRun.
 * · Rectificació de pas: firstResult/firstRedLine immutables i rectified.
 * · Helpers de l'Editor Visual (validació zod + procedència unverified).
 * · Diagnòstic 1r intent → final coherent (només graded_attempt).
 */

import { describe, expect, it } from 'vitest';
import { createAttemptStore, type StorageLike } from '../attemptStore';
import {
  evaluateMissionRun,
  evaluateMissionStep,
  type MissionDefinition,
  type MissionStepResult,
} from '../missionEngine';
import {
  emptyMissionProgress,
  recordStepResult,
  rectifyStep,
} from '../missionProgress';
import {
  validateVisualAiAuditInput,
  validateVisualMissionInput,
} from '../customCasesSchema';
import { buildDiagnosticRows } from '../analytics';
import { simulatorConfig } from '../../config/simulatorConfig';
import { trustStatus } from '../okfGovernance';
import type { ActionLog } from '../exportSchema';

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

const REF_ID = simulatorConfig.sampleReferences[0].id;
const TODAY = '2026-12-31';

function threeStepMission(): MissionDefinition {
  const step = (id: string) => ({
    id,
    kind: 'dialogue' as const,
    speaker: 'Persona',
    speakerRole: 'Familiar',
    prompt: 'Què fas?',
    options: [
      { id: 'ok', text: 'Opció correcta', isCorrect: true, feedback: 'Correcte.' },
      { id: 'lv', text: 'Opció crítica', isCorrect: false, redLine: true, feedback: 'Línia Vermella.' },
      { id: 'no', text: 'Opció incorrecta', isCorrect: false, feedback: 'Incorrecte.' },
    ],
  });
  return {
    id: 'missio-3-passos',
    title: 'Missió de tres passos',
    unit: 'Unitat 1',
    tier: 'bronze',
    briefing: 'Briefing prou llarg per a la prova.',
    steps: [step('p1'), step('p2'), step('p3')],
    references: simulatorConfig.sampleReferences.filter((r) => r.id === REF_ID),
    provenance: {
      generated: { by: 'process:test', at: TODAY },
      staleAfter: '2027-06-30',
      sources: [],
    },
  };
}

/** Simula el flux de `MissionRunnerStation.check()` pas a pas. */
function runMission(
  mission: MissionDefinition,
  studentId: string,
  answers: ('ok' | 'lv' | 'no')[],
  store = createAttemptStore(memoryStorage())
) {
  let progress = emptyMissionProgress();
  for (let i = 0; i < mission.steps.length; i += 1) {
    const step = mission.steps[i];
    if (step.kind !== 'dialogue') continue;
    const evaluation = evaluateMissionStep(step, { kind: 'dialogue', optionId: answers[i] });
    progress = recordStepResult(progress, step.id, evaluation);
    const done = mission.steps.every((s) => Boolean(progress.results[s.id]));
    if (!done) {
      if (evaluation.redLine) store.markRedLine(studentId, mission.id);
      continue;
    }
    if (!progress.completed) {
      let run = evaluateMissionRun(mission, progress.results);
      const incident = run.redLine || progress.firstRedLine;
      run = { ...run, redLine: incident, passed: run.passed && !incident };
      store.recordAttempt(studentId, mission.id, {
        passed: run.passed && !run.redLine,
        redLine: run.redLine,
      });
      progress = { ...progress, completed: true };
    }
  }
  return store.get(studentId, mission.id);
}

describe('attemptStore · markRedLine i recompte d’intents', () => {
  it('markRedLine activa la Línia Vermella persistent SENSE incrementar attempts', () => {
    const store = createAttemptStore(memoryStorage());
    const marked = store.markRedLine('A01', 'cas-1');
    expect(marked.state.attempts).toBe(0);
    expect(marked.state.redLineTriggered).toBe(true);
    expect(marked.state.redLineResolved).toBe(false);
    expect(marked.attemptNumber).toBe(0);
  });

  it('una missió de 3 passos feta a la primera registra attempts === 1', () => {
    const store = createAttemptStore(memoryStorage());
    const state = runMission(threeStepMission(), 'A01', ['ok', 'ok', 'ok'], store);
    expect(state?.attempts).toBe(1);
    expect(state?.lastPassed).toBe(true);
    expect(state?.redLineTriggered).toBe(false);
  });

  it('una Línia Vermella en un pas intermedi no compta com a intent fins a completar', () => {
    const store = createAttemptStore(memoryStorage());
    const mission = threeStepMission();
    const afterFirst = runMission(mission, 'A02', ['lv', 'ok', 'ok'], store);
    expect(afterFirst?.attempts).toBe(1);
    expect(afterFirst?.redLineTriggered).toBe(true);
    expect(afterFirst?.lastPassed).toBe(false);
  });
});

describe('missionEngine · passThresholdPct i requiredStepIds', () => {
  const mission = threeStepMission();
  const ok = (scorePct = 100): MissionStepResult => ({
    passed: true,
    redLine: false,
    scorePct,
    feedback: 'bé',
  });
  const fail = (scorePct: number): MissionStepResult => ({
    passed: false,
    redLine: false,
    scorePct,
    feedback: 'no',
  });

  it('un llindar personalitzat més alt reprova una mitjana que amb 70 % hauria passat', () => {
    const results = { p1: ok(100), p2: ok(100), p3: fail(50) }; // mitjana 83,3 → 83
    expect(evaluateMissionRun(mission, results).scorePct).toBe(83);
    expect(evaluateMissionRun(mission, results).passed).toBe(true);
    const strict: MissionDefinition = { ...mission, passThresholdPct: 90 };
    const run = evaluateMissionRun(strict, results);
    expect(run.thresholdPct).toBe(90);
    expect(run.passed).toBe(false);
  });

  it('un pas indispensable fallat reprova encara que la mitjana sigui ≥ 70 %', () => {
    const results = { p1: ok(100), p2: ok(100), p3: fail(75) }; // mitjana 92
    const required: MissionDefinition = { ...mission, requiredStepIds: ['p3'] };
    const run = evaluateMissionRun(required, results);
    expect(run.scorePct).toBeGreaterThanOrEqual(70);
    expect(run.requiredFailed).toEqual(['p3']);
    expect(run.passed).toBe(false);
    const clean = evaluateMissionRun(required, { p1: ok(100), p2: ok(100), p3: ok(90) });
    expect(clean.passed).toBe(true);
    expect(clean.requiredFailed).toEqual([]);
  });

  it('una Línia Vermella continua reprovant sempre', () => {
    const results = {
      p1: ok(100),
      p2: ok(100),
      p3: { passed: false, redLine: true, scorePct: 100, feedback: 'lv' },
    };
    expect(evaluateMissionRun(mission, results).passed).toBe(false);
  });
});

describe('missionProgress · rectificació immediata del pas', () => {
  it('conserva firstResult i firstRedLine i marca rectified: true', () => {
    const failed: MissionStepResult = {
      passed: false,
      redLine: true,
      scorePct: 0,
      feedback: 'Línia Vermella',
    };
    const passed: MissionStepResult = {
      passed: true,
      redLine: false,
      scorePct: 100,
      feedback: 'Correcte',
    };
    let state = emptyMissionProgress();
    state = recordStepResult(state, 'p1', failed);
    expect(state.firstRedLine).toBe(true);
    expect(state.steps.p1.firstResult).toEqual(failed);
    expect(state.steps.p1.rectified).toBeUndefined();

    state = rectifyStep(state, 'p1');
    expect(state.results.p1).toBeUndefined();
    expect(state.steps.p1.firstResult).toEqual(failed);
    expect(state.firstRedLine).toBe(true);

    state = recordStepResult(state, 'p1', passed);
    expect(state.steps.p1.firstResult).toEqual(failed);
    expect(state.steps.p1.result).toEqual(passed);
    expect(state.steps.p1.rectified).toBe(true);
    expect(state.firstRedLine).toBe(true);
    expect(state.results.p1).toEqual(passed);
  });

  it('un pas superat a la primera no queda marcat com a rectificat', () => {
    const ok: MissionStepResult = { passed: true, redLine: false, scorePct: 100, feedback: 'bé' };
    const state = recordStepResult(emptyMissionProgress(), 'p1', ok);
    expect(state.steps.p1.rectified).toBeUndefined();
    expect(state.firstRedLine).toBe(false);
  });
});

describe('Editor Visual · esquema i helpers', () => {
  const missionInput = {
    kind: 'mission',
    id: 'missio-editor-1',
    title: 'Missió creada des de l’editor visual',
    unit: 'Unitat 2',
    tier: 'silver',
    briefing: 'Briefing prou llarg creat amb el formulari guiat de l’editor.',
    curriculumTags: ['RA1'],
    learningObjective: 'Aplicar el procediment correcte.',
    cognitiveLevel: 'aplicar',
    estimatedMinutes: 9,
    passThresholdPct: 80,
    requiredStepIds: ['pas-1'],
    steps: [
      {
        id: 'pas-1',
        kind: 'dialogue',
        speaker: 'Persona',
        speakerRole: 'Familiar',
        prompt: 'Què has de fer?',
        hintText: 'Pensa en la verificació de la identitat.',
        options: [
          { id: 'a', text: 'Verificar la identitat', isCorrect: true, feedback: 'Correcte.' },
          { id: 'b', text: 'Donar dades per telèfon', isCorrect: false, redLine: true, feedback: 'Línia Vermella.' },
        ],
      },
    ],
    referenceIds: [REF_ID],
  };

  it('valida una missió de l’editor i la deixa unverified (pendent de revisió)', () => {
    const res = validateVisualMissionInput(missionInput, TODAY);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const m = res.bundle.missions[0];
    expect(m.passThresholdPct).toBe(80);
    expect(m.requiredStepIds).toEqual(['pas-1']);
    expect(m.learningObjective).toBe('Aplicar el procediment correcte.');
    expect(m.estimatedMinutes).toBe(9);
    expect(m.provenance.verified).toBeUndefined();
    expect(trustStatus(m.provenance, TODAY)).toBe('unverified');
  });

  it('rebutja un pas indispensable que no existeix i un llindar fora de 0–100', () => {
    expect(
      validateVisualMissionInput({ ...missionInput, requiredStepIds: ['inexistent'] }, TODAY).ok
    ).toBe(false);
    expect(
      validateVisualMissionInput({ ...missionInput, passThresholdPct: 120 }, TODAY).ok
    ).toBe(false);
  });

  it('valida un cas «Audita la IA» de l’editor i rebutja’n un sense cap afirmació falsa', () => {
    const aiInput = {
      kind: 'ai-audit',
      id: 'cas-editor-1',
      title: 'Cas creat des de l’editor visual',
      unit: 'Unitat 2',
      scenario: 'Una IA respon amb una afirmació falsa i tres de certes sobre protecció de dades.',
      category: 'normativa',
      statements: [
        { text: 'Afirmació certa u.', isFalse: false, explanation: 'És certa segons la font.' },
        { text: 'Afirmació falsa.', isFalse: true, critical: true, explanation: 'És falsa segons la font.' },
        { text: 'Afirmació certa dos.', isFalse: false, explanation: 'És certa segons la font.' },
        { text: 'Afirmació certa tres.', isFalse: false, explanation: 'És certa segons la font.' },
      ],
      explanation: 'Cal detectar l’afirmació falsa i classificar-la com a normativa.',
      referenceIds: [REF_ID],
    };
    const ok = validateVisualAiAuditInput(aiInput, TODAY);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.bundle.aiAuditCases[0].provenance.verified).toBeUndefined();
    }
    const bad = {
      ...aiInput,
      statements: aiInput.statements.map((s) => ({ ...s, isFalse: false })),
    };
    expect(validateVisualAiAuditInput(bad, TODAY).ok).toBe(false);
  });
});

describe('analytics · diagnòstic 1r intent → final', () => {
  const log = (over: Partial<ActionLog>): ActionLog => ({
    studentId: 'A01',
    moduleId: 'missions',
    action: 'mission_complete',
    timestamp: '2026-12-01T10:00:00.000Z',
    eventType: 'graded_attempt',
    ...over,
  });

  it('ignora els system_event i distingeix 1r intent fallat de rectificació final', () => {
    const rows = buildDiagnosticRows([
      log({ timestamp: '2026-12-01T09:00:00.000Z', eventType: 'system_event', action: 'session_start' }),
      log({
        timestamp: '2026-12-01T10:00:00.000Z',
        caseId: 'missio-1',
        isError: true,
        redLine: true,
        curriculumTags: ['RA1'],
      }),
      log({
        timestamp: '2026-12-01T10:05:00.000Z',
        caseId: 'missio-1',
        isRetry: true,
        curriculumTags: ['RA1'],
      }),
    ]);
    expect(rows).toHaveLength(1);
    const row = rows[0];
    expect(row.firstRedLine).toBe(true);
    expect(row.finalPassed).toBe(true);
    expect(row.rectified).toBe(true);
    expect(row.tag).toBe('RA1');
    expect(row.retries).toBe(1);
  });
});
