import { describe, expect, it } from 'vitest';
import type { ActionLog } from '../exportSchema';
import { MODULE_COMPLETE_ACTION, computeEvidence, type ModuleDescriptor } from '../evidence';
import {
  BADGES,
  PERSISTENCE_MIN_ACTIONS,
  PRECISION_MIN_ACTIONS,
  evaluateBadges,
  getBadgeStatuses,
} from '../badges';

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
  ...over,
});

describe('computeEvidence', () => {
  it('calcula accions, errors, precisió i durada real per mòdul', () => {
    const logs: ActionLog[] = [
      log({ durationMs: 1000 }),
      log({ action: 'demo_check_2', timestamp: '2026-12-01T10:00:05.000Z', durationMs: 3000 }),
      {
        studentId: 'A01',
        moduleId: 'demo',
        action: 'demo_error',
        timestamp: '2026-12-01T10:00:10.000Z',
        isError: true,
      },
    ];
    const ev = computeEvidence(logs, MODULES);

    expect(ev.totalActions).toBe(3);
    expect(ev.totalErrors).toBe(1);
    expect(ev.accuracyPct).toBeCloseTo(66.7, 1);
    expect(ev.meanDurationMs).toBe(2000);
    expect(ev.modules).toHaveLength(2);

    const demo = ev.modules.find((m) => m.moduleId === 'demo');
    expect(demo?.actions).toBe(3);
    expect(demo?.errors).toBe(1);
    expect(demo?.students).toBe(1);
    expect(demo?.completed).toBe(false);

    const altre = ev.modules.find((m) => m.moduleId === 'altre');
    expect(altre?.actions).toBe(0);
    expect(altre?.accuracyPct).toBeNull();
    expect(altre?.meanDurationMs).toBeNull();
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
    expect(ev.accuracyPct).toBeNull();
    expect(ev.meanDurationMs).toBeNull();
  });
});

describe('evaluateBadges', () => {
  const baseEvidence = computeEvidence([], MODULES);

  it('cap insígnia sense evidència ni reflexió', () => {
    const unlocked = evaluateBadges({
      evidence: baseEvidence,
      logs: [],
      hasReflection: false,
    });
    expect(Object.values(unlocked).every((v) => v === false)).toBe(true);
  });

  it('primera evidència amb una sola acció', () => {
    const logs = [log()];
    const unlocked = evaluateBadges({
      evidence: computeEvidence(logs, MODULES),
      logs,
      hasReflection: false,
    });
    expect(unlocked['first-evidence']).toBe(true);
    expect(unlocked.persistence).toBe(false);
    expect(unlocked.reflection).toBe(false);
  });

  it('precisió exigeix el llindar d’accions i el 100 % sense errors', () => {
    const cleanLogs = Array.from({ length: PRECISION_MIN_ACTIONS }, (_, i) =>
      log({ timestamp: `2026-12-01T10:0${i}:00.000Z` })
    );
    expect(
      evaluateBadges({
        evidence: computeEvidence(cleanLogs, MODULES),
        logs: cleanLogs,
        hasReflection: false,
      }).precision
    ).toBe(true);

    const withError = [...cleanLogs, log({ isError: true, timestamp: '2026-12-01T10:59:00.000Z' })];
    expect(
      evaluateBadges({
        evidence: computeEvidence(withError, MODULES),
        logs: withError,
        hasReflection: false,
      }).precision
    ).toBe(false);
  });

  it('constància i reflexió amb les seves condicions', () => {
    const manyLogs = Array.from({ length: PERSISTENCE_MIN_ACTIONS }, (_, i) =>
      log({ timestamp: `2026-12-01T11:${String(i).padStart(2, '0')}:00.000Z` })
    );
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
