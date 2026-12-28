import { describe, expect, it } from 'vitest';
import type { ActionLog } from '../exportSchema';
import { MODULE_COMPLETE_ACTION, computeEvidence, type ModuleDescriptor } from '../evidence';
import {
  BADGES,
  PERSISTENCE_MIN_CASES,
  PRECISION_MIN_CASES,
  evaluateBadges,
  getBadgeStatuses,
} from '../badges';
import { SAMPLE_AI_AUDIT_CASES } from '../aiAuditEngine';

const MODULES: ModuleDescriptor[] = [
  { id: 'demo', label: 'Activitat d’exemple' },
  { id: 'altre', label: 'Altre mòdul' },
];

const log = (over: Partial<ActionLog> = {}): ActionLog => ({
  studentId: 'A01',
  moduleId: 'demo',
  action: 'demo_check',
  timestamp: '2026-12-01T10:00:00.000Z',
  durationMs: 1000,
  caseId: 'cas-1',
  ...over,
});

describe('computeEvidence', () => {
  it('calcula intents avaluables, errors, precisió i durada real per mòdul', () => {
    const logs: ActionLog[] = [
      log({ durationMs: 1000 }),
      log({ action: 'demo_check_2', caseId: 'cas-2', timestamp: '2026-12-01T10:00:05.000Z', durationMs: 3000 }),
      {
        studentId: 'A01',
        moduleId: 'demo',
        action: 'demo_error',
        caseId: 'cas-3',
        timestamp: '2026-12-01T10:00:10.000Z',
        isError: true,
      },
    ];
    const ev = computeEvidence(logs, MODULES);

    expect(ev.totalActions).toBe(3);
    expect(ev.gradedAttempts).toBe(3);
    expect(ev.totalErrors).toBe(1);
    expect(ev.accuracyPct).toBeCloseTo(66.7, 1);
    expect(ev.meanDurationMs).toBe(2000);
    expect(ev.distinctCases).toBe(3);
    expect(ev.modules).toHaveLength(2);

    const demo = ev.modules.find((m) => m.moduleId === 'demo');
    expect(demo?.actions).toBe(3);
    expect(demo?.gradedAttempts).toBe(3);
    expect(demo?.errors).toBe(1);
    expect(demo?.students).toBe(1);
    expect(demo?.completed).toBe(false);

    const altre = ev.modules.find((m) => m.moduleId === 'altre');
    expect(altre?.actions).toBe(0);
    expect(altre?.accuracyPct).toBeNull();
    expect(altre?.meanDurationMs).toBeNull();
  });

  it('els esdeveniments de sistema no compten per a la precisió ni els errors', () => {
    const logs: ActionLog[] = [
      log({ caseId: 'c1' }),
      log({ action: MODULE_COMPLETE_ACTION, caseId: undefined, durationMs: undefined }),
      log({ action: 'station_retry', caseId: undefined, durationMs: undefined }),
    ];
    const ev = computeEvidence(logs, MODULES);
    expect(ev.totalActions).toBe(3);
    expect(ev.gradedAttempts).toBe(1);
    expect(ev.totalErrors).toBe(0);
    expect(ev.accuracyPct).toBe(100);
    expect(ev.modules.find((m) => m.moduleId === 'demo')?.completed).toBe(true);
  });

  it('marca el mòdul com a completat només amb una acció module_complete sense error', () => {
    const logs = [
      log({ action: MODULE_COMPLETE_ACTION }),
      log({ moduleId: 'altre', action: MODULE_COMPLETE_ACTION, isError: true }),
    ];
    const ev = computeEvidence(logs, MODULES);
    expect(ev.modules.find((m) => m.moduleId === 'demo')?.completed).toBe(true);
    expect(ev.modules.find((m) => m.moduleId === 'altre')?.completed).toBe(false);
    expect(ev.completedModules).toBe(1);
  });

  it('afegeix mòduls presents als logs i no declarats', () => {
    const ev = computeEvidence([log({ moduleId: 'desconegut' })], MODULES);
    expect(ev.modules.map((m) => m.moduleId)).toContain('desconegut');
  });

  it('sense logs retorna zeros i nulls', () => {
    const ev = computeEvidence([], MODULES);
    expect(ev.totalActions).toBe(0);
    expect(ev.gradedAttempts).toBe(0);
    expect(ev.accuracyPct).toBeNull();
    expect(ev.meanDurationMs).toBeNull();
  });
});

describe('evaluateBadges', () => {
  const baseEvidence = computeEvidence([], MODULES);

  const distinctCleanLogs = (n: number): ActionLog[] =>
    Array.from({ length: n }, (_, i) =>
      log({ caseId: `cas-${i + 1}`, timestamp: `2026-12-01T10:0${i}:00.000Z` })
    );

  it('cap insígnia sense evidència ni reflexió', () => {
    const unlocked = evaluateBadges({
      evidence: baseEvidence,
      logs: [],
      hasReflection: false,
    });
    expect(Object.values(unlocked).every((v) => v === false)).toBe(true);
  });

  it('primera evidència amb un sol intent avaluable', () => {
    const logs = [log()];
    const unlocked = evaluateBadges({
      evidence: computeEvidence(logs, MODULES),
      logs,
      hasReflection: false,
    });
    expect(unlocked['first-evidence']).toBe(true);
    if (PERSISTENCE_MIN_CASES > 1) expect(unlocked.persistence).toBe(false);
    expect(unlocked.reflection).toBe(false);
  });

  it('precisió exigeix casos diferents, 100 % i cap Línia Vermella', () => {
    const cleanLogs = distinctCleanLogs(PRECISION_MIN_CASES);
    expect(
      evaluateBadges({
        evidence: computeEvidence(cleanLogs, MODULES),
        logs: cleanLogs,
        hasReflection: false,
      }).precision
    ).toBe(true);

    const withError = [
      ...cleanLogs,
      log({ caseId: 'cas-9', isError: true, timestamp: '2026-12-01T10:59:00.000Z' }),
    ];
    expect(
      evaluateBadges({
        evidence: computeEvidence(withError, MODULES),
        logs: withError,
        hasReflection: false,
      }).precision
    ).toBe(false);

    const withRedLine = [
      ...cleanLogs,
      log({ caseId: undefined, action: 'red_line', isError: true, timestamp: '2026-12-01T10:58:00.000Z' }),
    ];
    expect(
      evaluateBadges({
        evidence: computeEvidence(withRedLine, MODULES),
        logs: withRedLine,
        hasReflection: false,
      }).precision
    ).toBe(false);
  });

  it('constància i reflexió amb les seves condicions', () => {
    const manyLogs = distinctCleanLogs(PERSISTENCE_MIN_CASES);
    const unlocked = evaluateBadges({
      evidence: computeEvidence(manyLogs, MODULES),
      logs: manyLogs,
      hasReflection: true,
    });
    expect(unlocked.persistence).toBe(true);
    expect(unlocked.reflection).toBe(true);

    expect(
      evaluateBadges({
        evidence: computeEvidence([], MODULES),
        logs: [],
        hasReflection: true,
      }).reflection
    ).toBe(false);
  });

  it('repetir el mateix cas no desbloqueja les insígnies de varietat', () => {
    const repeated = Array.from({ length: 10 }, (_, i) =>
      log({ caseId: 'mateix-cas', timestamp: `2026-12-01T10:${String(i).padStart(2, '0')}:00.000Z` })
    );
    const unlocked = evaluateBadges({
      evidence: computeEvidence(repeated, MODULES),
      logs: repeated,
      hasReflection: false,
    });
    if (PRECISION_MIN_CASES > 1) expect(unlocked.precision).toBe(false);
    if (PERSISTENCE_MIN_CASES > 1) expect(unlocked.persistence).toBe(false);
  });

  it('getBadgeStatuses retorna una entrada per insígnia amb unlocked', () => {
    const statuses = getBadgeStatuses({
      evidence: baseEvidence,
      logs: [],
      hasReflection: false,
    });
    expect(statuses).toHaveLength(BADGES.length);
    expect(statuses.every((s) => typeof s.unlocked === 'boolean')).toBe(true);
  });
});

describe('insígnies assolibles amb el contingut d’exemple', () => {
  it('totes les insígnies es desbloquegen sense importar cap cas extern', () => {
    const logs: ActionLog[] = SAMPLE_AI_AUDIT_CASES.map((c, i) =>
      log({
        moduleId: 'audit-ai',
        action: 'ai_audit_case',
        caseId: c.id,
        timestamp: `2026-12-01T10:${String(i).padStart(2, '0')}:00.000Z`,
      })
    );
    const unlocked = evaluateBadges({
      evidence: computeEvidence(logs, MODULES),
      logs,
      hasReflection: true,
    });
    expect(unlocked['first-evidence']).toBe(true);
    expect(unlocked.precision).toBe(true);
    expect(unlocked.persistence).toBe(true);
    expect(unlocked.reflection).toBe(true);
  });

  it('el llindar s’ajusta quan hi ha menys casos disponibles', () => {
    expect(PRECISION_MIN_CASES).toBeLessThanOrEqual(SAMPLE_AI_AUDIT_CASES.length);
    expect(PERSISTENCE_MIN_CASES).toBeLessThanOrEqual(SAMPLE_AI_AUDIT_CASES.length);
  });
});
