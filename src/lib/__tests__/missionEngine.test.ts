import { describe, expect, it } from 'vitest';
import {
  evaluateMissionRun,
  evaluateMissionStep,
  missionRevision,
  shuffledDialogueOptions,
  type MissionDefinition,
  type MissionStepResult,
} from '../missionEngine';
import { dropStaleMissions, emptyMissionProgress } from '../missionProgress';
import { shuffleForStudent } from '../deterministicShuffle';
import { computeProgression } from '../progression';
import { createAttemptStore, hasActiveRedLine, type StorageLike } from '../attemptStore';
import type { ActionLog } from '../exportSchema';
import { contentMissions } from '../../content/missions';

const dialogueStep: MissionDefinition['steps'][number] = {
  id: 'd1',
  kind: 'dialogue',
  speaker: 'Persona',
  speakerRole: 'Usuària',
  prompt: 'Què fas?',
  options: [
    { id: 'a', text: 'Opció correcta', isCorrect: true, feedback: 'Molt bé' },
    { id: 'b', text: 'Opció perillosa', isCorrect: false, redLine: true, feedback: 'Error crític' },
  ],
};
const sequenceStep: MissionDefinition['steps'][number] = {
  id: 's1',
  kind: 'sequence',
  instruction: 'Ordena',
  items: [
    { id: 'x', label: 'X' },
    { id: 'y', label: 'Y' },
    { id: 'z', label: 'Z' },
  ],
  correctOrder: ['x', 'y', 'z'],
  redLineOnError: true,
  explanation: 'Explicació',
};
const classifyStep: MissionDefinition['steps'][number] = {
  id: 'c1',
  kind: 'classify',
  instruction: 'Classifica',
  buckets: [
    { id: 'ok', label: 'Vàlid' },
    { id: 'no', label: 'Prohibit' },
  ],
  items: [
    { id: 'i1', label: 'A01', correctBucketId: 'ok', explanation: 'Codi vàlid' },
    { id: 'i2', label: '12345678Z', correctBucketId: 'no', redLineIfWrong: true, explanation: 'És un DNI' },
  ],
};
const inspectStep: MissionDefinition['steps'][number] = {
  id: 'n1',
  kind: 'inspect',
  instruction: 'Inspecciona',
  documentTitle: 'Nota',
  documentText: 'Text de la nota',
  statements: [
    { id: 'st1', text: 'Falsa crítica', isFalse: true, critical: true, explanation: 'Falsa' },
    { id: 'st2', text: 'Certa u', isFalse: false, explanation: 'Certa' },
    { id: 'st3', text: 'Certa dos', isFalse: false, explanation: 'Certa' },
  ],
  explanation: 'Cal detectar la falsa',
};
const numericStep: MissionDefinition['steps'][number] = {
  id: 'v1',
  kind: 'numeric_check',
  instruction: 'Calcula',
  parameterLabel: 'Percentatge',
  unit: '%',
  expectedValue: 80,
  tolerance: 0.5,
  redLineIfOutOfRange: true,
  explanation: '12/15 = 80 %',
};

const mission: MissionDefinition = {
  id: 'missio-test',
  title: 'Missió de prova',
  unit: 'Unitat 1',
  tier: 'bronze',
  briefing: 'Briefing de prova prou llarg.',
  steps: [dialogueStep, sequenceStep, classifyStep, inspectStep, numericStep],
  references: contentMissions[0].references,
  provenance: contentMissions[0].provenance,
};

describe('missionEngine · 5 mecàniques', () => {
  it('dialogue: correcta passa, incorrecta amb redLine dispara Línia Vermella', () => {
    expect(evaluateMissionStep(dialogueStep, { kind: 'dialogue', optionId: 'a' })).toMatchObject({
      passed: true,
      redLine: false,
      scorePct: 100,
    });
    expect(evaluateMissionStep(dialogueStep, { kind: 'dialogue', optionId: 'b' })).toMatchObject({
      passed: false,
      redLine: true,
      scorePct: 0,
    });
  });

  it('sequence: ordre correcte passa; incorrecte amb redLineOnError és Línia Vermella', () => {
    expect(evaluateMissionStep(sequenceStep, { kind: 'sequence', order: ['x', 'y', 'z'] })).toMatchObject({
      passed: true,
      scorePct: 100,
    });
    expect(evaluateMissionStep(sequenceStep, { kind: 'sequence', order: ['z', 'x', 'y'] })).toMatchObject({
      passed: false,
      redLine: true,
    });
  });

  it('classify: tot correcte passa; error en ítem crític és Línia Vermella', () => {
    expect(
      evaluateMissionStep(classifyStep, {
        kind: 'classify',
        assignments: { i1: 'ok', i2: 'no' },
      })
    ).toMatchObject({ passed: true, redLine: false, scorePct: 100 });
    expect(
      evaluateMissionStep(classifyStep, {
        kind: 'classify',
        assignments: { i1: 'ok', i2: 'ok' },
      })
    ).toMatchObject({ passed: false, redLine: true, scorePct: 50 });
  });

  it('inspect: detecta falsa; fals positiu penalitza; ometre crítica és LV', () => {
    expect(
      evaluateMissionStep(inspectStep, { kind: 'inspect', selectedFalseIds: ['st1'] })
    ).toMatchObject({ passed: true, redLine: false, scorePct: 100 });
    const fp = evaluateMissionStep(inspectStep, {
      kind: 'inspect',
      selectedFalseIds: ['st1', 'st2'],
    });
    expect(fp.passed).toBe(false);
    expect(fp.scorePct).toBe(75);
    expect(
      evaluateMissionStep(inspectStep, { kind: 'inspect', selectedFalseIds: [] })
    ).toMatchObject({ passed: false, redLine: true, scorePct: 0 });
  });

  it('numeric_check: accepta coma i punt, tolerància i èpsilon 0.1+0.2', () => {
    expect(evaluateMissionStep(numericStep, { kind: 'numeric_check', value: '80' }).passed).toBe(true);
    expect(evaluateMissionStep(numericStep, { kind: 'numeric_check', value: '80,5' }).passed).toBe(true);
    expect(evaluateMissionStep(numericStep, { kind: 'numeric_check', value: '79.5' }).passed).toBe(true);
    expect(evaluateMissionStep(numericStep, { kind: 'numeric_check', value: '81' })).toMatchObject({
      passed: false,
      redLine: true,
    });
    const epsilonStep: MissionDefinition['steps'][number] = {
      ...numericStep,
      expectedValue: 0.3,
      tolerance: 0,
      redLineIfOutOfRange: false,
    };
    expect(
      evaluateMissionStep(epsilonStep, { kind: 'numeric_check', value: String(0.1 + 0.2) }).passed
    ).toBe(true);
    expect(
      evaluateMissionStep(epsilonStep, { kind: 'numeric_check', value: '0,5' }).passed
    ).toBe(false);
  });

  it('opcions de diàleg barrejades deterministament per alumne', () => {
    const a = shuffledDialogueOptions(dialogueStep as never, 'A01').map((o) => o.id);
    const b = shuffledDialogueOptions(dialogueStep as never, 'A01').map((o) => o.id);
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual(['a', 'b']);
  });
});

describe('missionEngine · avaluació de la missió, revisió i shuffle', () => {
  const ok = (scorePct = 100): MissionStepResult => ({
    passed: true,
    redLine: false,
    scorePct,
    feedback: 'bé',
  });

  it('evaluateMissionRun exigeix tots els passos, 0 LV i >= 70 %', () => {
    const all = Object.fromEntries(mission.steps.map((s) => [s.id, ok(100)]));
    expect(evaluateMissionRun(mission, all)).toMatchObject({
      passed: true,
      redLine: false,
      scorePct: 100,
      passedSteps: 5,
      totalSteps: 5,
    });
    const missing = { ...all };
    delete missing.v1;
    expect(evaluateMissionRun(mission, missing).passed).toBe(false);
    const lv = { ...all, n1: { passed: false, redLine: true, scorePct: 80, feedback: 'lv' } };
    expect(evaluateMissionRun(mission, lv)).toMatchObject({ passed: false, redLine: true });
    const low = Object.fromEntries(
      mission.steps.map((s) => [s.id, { ...ok(50), passed: false }])
    );
    expect(evaluateMissionRun(mission, low).passed).toBe(false);
  });

  it('missionRevision canvia i dropStaleMissions descarta respostes velles', () => {
    const rev = missionRevision(mission);
    expect(rev).toMatch(/^[0-9a-f]{8}$/);
    expect(missionRevision({ ...mission, title: 'Altre títol' })).not.toBe(rev);
    const saved = {
      ...emptyMissionProgress(),
      index: 2,
      answers: { d1: { kind: 'dialogue' as const, optionId: 'a' } },
      redLine: true,
      completed: true,
      revs: { [mission.id]: 'revella' },
    };
    const dropped = dropStaleMissions(saved, [mission]);
    expect(dropped.answers).toEqual({});
    expect(dropped.completed).toBe(false);
    expect(dropped.redLine).toBe(false);
    expect(dropped.revs[mission.id]).toBe(rev);
    const fresh = { ...saved, revs: { [mission.id]: rev } };
    expect(dropStaleMissions(fresh, [mission])).toBe(fresh);
  });

  it('shuffleForStudent és determinista, preserva ítems i varia entre llavors', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    expect(shuffleForStudent(items, 'A01', 'x')).toEqual(shuffleForStudent(items, 'A01', 'x'));
    expect([...shuffleForStudent(items, 'A01', 'x')].sort()).toEqual(items);
    const orders = new Set(
      Array.from({ length: 20 }, (_, i) => shuffleForStudent(items, `A${i}`, 'x').join(''))
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it('progression llegeix redLine explícit abans del fallback :lv', () => {
    const log = (over: Partial<ActionLog> = {}): ActionLog => ({
      studentId: 'A01',
      moduleId: 'missions',
      action: 'mission_complete',
      timestamp: '2026-12-01T10:00:00.000Z',
      eventType: 'graded_attempt',
      ...over,
    });
    const p = computeProgression([
      log({ caseId: 'm1' }),
      log({ caseId: 'm2', isError: true, redLine: true, details: 'm2:fail' }),
      log({ caseId: 'm3' }),
    ]);
    expect(p.xp).toBe(200);
    expect(p.safetyStreak).toBe(1);
    expect(p.bestSafetyStreak).toBe(1);
  });
});


describe('attemptStore · Línia Vermella multi-pas', () => {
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

  it('Pas 1 amb LV → Pas 2 encertat (missió encara incompleta) conserva la LV activa', () => {
    const store = createAttemptStore(memoryStorage());
    store.recordAttempt('A01', mission.id, { passed: false, redLine: true });
    expect(hasActiveRedLine(store.get('A01', mission.id))).toBe(true);
    // Pas 2 encertat però la missió no està completa: passed=false (done && run.passed)
    const afterStep2 = store.recordAttempt('A01', mission.id, {
      passed: false,
      redLine: false,
    });
    expect(afterStep2.state.attempts).toBe(2);
    expect(hasActiveRedLine(afterStep2.state)).toBe(true);
    // En completar la missió amb èxit net, la LV es resol
    const final = store.recordAttempt('A01', mission.id, { passed: true, redLine: false });
    expect(hasActiveRedLine(final.state)).toBe(false);
  });
});
