import { describe, expect, it } from 'vitest';
import { computeProgression, RANKS } from '../progression';
import type { ActionLog } from '../exportSchema';

const log = (over: Partial<ActionLog> = {}): ActionLog => ({
  studentId: 'A01',
  moduleId: 'audit-ai',
  action: 'ai_audit_case',
  caseId: 'cas-1',
  timestamp: '2026-12-01T10:00:00.000Z',
  eventType: 'graded_attempt',
  ...over,
});

describe('progression · XP honesta', () => {
  it('estat buit: 0 XP, Incorporació, ratxa 0 i torn 0/N', () => {
    const p = computeProgression([], [{ id: 'demo' }, { id: 'audit-ai' }]);
    expect(p).toEqual({
      xp: 0,
      rank: 'Incorporació',
      nextRank: 'Pràctiques guiades',
      rankProgressPct: 0,
      safetyStreak: 0,
      bestSafetyStreak: 0,
      shiftCompleted: 0,
      shiftTotal: 2,
    });
  });

  it('system_event = 0 XP i no altera la ratxa', () => {
    const p = computeProgression([
      log({ action: 'module_complete', eventType: 'system_event' }),
      log({ action: 'session_start', eventType: 'system_event' }),
      log({ action: 'session_end', eventType: 'system_event' }),
    ]);
    expect(p.xp).toBe(0);
    expect(p.safetyStreak).toBe(0);
  });

  it('1a vegada encertat = 100 XP; reintent encertat = 50 XP; error sense LV = 10 XP', () => {
    expect(computeProgression([log({ isError: false, isRetry: false })]).xp).toBe(100);
    expect(computeProgression([log({ isError: false, isRetry: true })]).xp).toBe(50);
    expect(computeProgression([log({ isError: true, isRetry: false, details: 'cas-1:fail:ok' })]).xp).toBe(10);
  });

  it('Línia Vermella = 0 XP i reinicia la ratxa (preserva bestSafetyStreak)', () => {
    const p = computeProgression([
      log({ timestamp: '2026-12-01T10:00:00.000Z', caseId: 'c1' }),
      log({ timestamp: '2026-12-01T10:01:00.000Z', caseId: 'c2' }),
      log({
        timestamp: '2026-12-01T10:02:00.000Z',
        caseId: 'c3',
        isError: true,
        details: 'c3:fail:lv',
      }),
      log({
        timestamp: '2026-12-01T10:02:00.000Z',
        action: 'red_line',
        eventType: 'system_event',
        caseId: 'c3',
      }),
      log({ timestamp: '2026-12-01T10:03:00.000Z', caseId: 'c3', isError: false, isRetry: true }),
    ]);
    expect(p.xp).toBe(250);
    expect(p.safetyStreak).toBe(1);
    expect(p.bestSafetyStreak).toBe(2);
  });

  it('system_event entremig no reinicia la ratxa', () => {
    const p = computeProgression([
      log({ timestamp: '2026-12-01T10:00:00.000Z', caseId: 'c1' }),
      log({ timestamp: '2026-12-01T10:01:00.000Z', action: 'module_complete', eventType: 'system_event' }),
      log({ timestamp: '2026-12-01T10:02:00.000Z', caseId: 'c2' }),
    ]);
    expect(p.safetyStreak).toBe(2);
    expect(p.bestSafetyStreak).toBe(2);
  });
});

describe('progression · rangs, barra i torn', () => {
  const passLogs = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      log({
        timestamp: `2026-12-01T10:${String(i).padStart(2, '0')}:00.000Z`,
        caseId: `cas-${i}`,
        isError: false,
        isRetry: false,
      })
    );

  it('llindars de rang: 0, 150, 350 i 600 XP', () => {
    expect(RANKS.map((r) => [r.name, r.minXp])).toEqual([
      ['Incorporació', 0],
      ['Pràctiques guiades', 150],
      ['Suport de guàrdia', 350],
      ['Referent de torn', 600],
    ]);
    expect(computeProgression(passLogs(1)).rank).toBe('Incorporació');
    expect(computeProgression([...passLogs(1), log({ isError: false, isRetry: true, timestamp: '2026-12-01T11:00:00.000Z', caseId: 'r' })]).rank).toBe(
      'Pràctiques guiades'
    );
    expect(computeProgression(passLogs(4)).rank).toBe('Suport de guàrdia');
    expect(computeProgression(passLogs(6)).rank).toBe('Referent de torn');
  });

  it('nextRank i rankProgressPct coherents', () => {
    const p = computeProgression(passLogs(3));
    expect(p.xp).toBe(300);
    expect(p.rank).toBe('Pràctiques guiades');
    expect(p.nextRank).toBe('Suport de guàrdia');
    expect(p.rankProgressPct).toBe(75);
    const max = computeProgression(passLogs(6));
    expect(max.nextRank).toBeNull();
    expect(max.rankProgressPct).toBe(100);
  });

  it('shiftCompleted compta module_complete sense error dels mòduls indicats', () => {
    const p = computeProgression(
      [
        log({ moduleId: 'demo', action: 'module_complete', eventType: 'system_event', isError: false }),
        log({ moduleId: 'audit-ai', action: 'module_complete', eventType: 'system_event', isError: true }),
        log({ moduleId: 'other', action: 'module_complete', eventType: 'system_event', isError: false }),
      ],
      [{ id: 'demo' }, { id: 'audit-ai' }, { id: 'debrief' }]
    );
    expect(p.shiftCompleted).toBe(1);
    expect(p.shiftTotal).toBe(3);
  });
});
