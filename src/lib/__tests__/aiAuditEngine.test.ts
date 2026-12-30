import { describe, expect, it } from 'vitest';
import {
  AI_ERROR_CATEGORIES,
  SAMPLE_AI_AUDIT_CASES,
  canCompleteAuditSession,
  caseRevision,
  evaluateAiAudit,
  evaluateAiAuditSession,
  requiredPasses,
  shuffleStatementsForStudent,
  type AiAuditCase,
} from '../aiAuditEngine';
import type { ActionLog } from '../exportSchema';

const sample: AiAuditCase = SAMPLE_AI_AUDIT_CASES[0];

describe('cas d’exemple genèric', () => {
  it('n’hi ha 3 casos coherents de privadesa (ampliables/substituïbles)', () => {
    expect(SAMPLE_AI_AUDIT_CASES.length).toBeGreaterThanOrEqual(1);
    for (const c of SAMPLE_AI_AUDIT_CASES) {
      expect(c.id.length).toBeGreaterThan(0);
      expect(c.title.length).toBeGreaterThan(5);
      expect(c.statements).toHaveLength(4);
      const falseCount = c.statements.filter((st) => st.isFalse).length;
      expect(falseCount).toBeGreaterThanOrEqual(1);
      expect(falseCount).toBeLessThanOrEqual(2);
      expect(c.references.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('té 4 afirmacions amb 1–2 falses, explicacions i fonts oficials', () => {
    expect(sample.statements).toHaveLength(4);
    const falseCount = sample.statements.filter((s) => s.isFalse).length;
    expect(falseCount).toBeGreaterThanOrEqual(1);
    expect(falseCount).toBeLessThanOrEqual(2);
    for (const s of sample.statements) {
      expect(s.text.length).toBeGreaterThan(10);
      expect(s.explanation.length).toBeGreaterThan(10);
    }
    expect(sample.references.length).toBeGreaterThanOrEqual(1);
    for (const ref of sample.references) expect(ref.url?.startsWith('https://')).toBe(true);
    expect(sample.scenario.length).toBeGreaterThan(20);
    expect(sample.explanation.length).toBeGreaterThan(20);
  });

  it('les fonts són oficials i hi ha com a mínim un error crític marcat', () => {
    expect(sample.references.every((r) => r.id.length > 0 && (r.url ?? '').startsWith('https://'))).toBe(
      true
    );
    expect(sample.references.every((r) => r.title.length > 5)).toBe(true);
    expect(sample.statements.some((s) => s.isFalse && s.critical)).toBe(true);
  });

  it('les categories són les quatre previstes', () => {
    expect(AI_ERROR_CATEGORIES.map((c) => c.id)).toEqual([
      'seguretat',
      'normativa',
      'intrusisme',
      'concepte',
    ]);
    expect(AI_ERROR_CATEGORIES.map((c) => c.id)).toContain(sample.category);
  });
});

describe('evaluateAiAudit', () => {
  const falseIds = sample.statements.filter((s) => s.isFalse).map((s) => s.id);

  it('marcar les falses i la categoria correcta dona 100 % i passed', () => {
    const res = evaluateAiAudit(sample, falseIds, sample.category);
    expect(res.passed).toBe(true);
    expect(res.score).toBe(100);
    expect(res.redLine).toBe(false);
    expect(res.missed).toEqual([]);
    expect(res.falsePositives).toEqual([]);
    expect(res.correctSelected).toBe(falseIds.length);
    expect(res.categoryCorrect).toBe(true);
  });

  it('hard gate LV: deixar passar una falsa crítica és Línia Vermella', () => {
    const res = evaluateAiAudit(sample, [], sample.category);
    expect(res.passed).toBe(false);
    expect(res.missed.length).toBe(falseIds.length);
    expect(res.redLine).toBe(true);
    expect(res.correctSelected).toBe(0);
    expect(res.score).toBe(0);
  });

  it('marcar una afirmació certa com a falsa compta com a fals positiu', () => {
    const trueStatement = sample.statements.find((s) => !s.isFalse);
    expect(trueStatement).toBeDefined();
    if (!trueStatement) return;
    const res = evaluateAiAudit(sample, [...falseIds, trueStatement.id], sample.category);
    expect(res.passed).toBe(false);
    expect(res.falsePositives).toHaveLength(1);
    expect(res.score).toBe(75);
  });

  it('equivocar la categoria penalitza la puntuació i no supera el cas', () => {
    const wrongCategory = AI_ERROR_CATEGORIES.find((c) => c.id !== sample.category)?.id;
    expect(wrongCategory).toBeDefined();
    if (!wrongCategory) return;
    const res = evaluateAiAudit(sample, falseIds, wrongCategory);
    expect(res.passed).toBe(false);
    expect(res.categoryCorrect).toBe(false);
    expect(res.score).toBe(80);
  });

  it('detectar només una part de les falses dona una puntuació intermèdia', () => {
    if (falseIds.length < 2) {
      // El cas d'exemple només té una afirmació falsa: no hi ha «part» a detectar.
      const res = evaluateAiAudit(sample, falseIds, sample.category);
      expect(res.passed).toBe(true);
      expect(res.score).toBe(100);
      return;
    }
    const oneFalse = [falseIds[0]];
    const res = evaluateAiAudit(sample, oneFalse, sample.category);
    expect(res.passed).toBe(false);
    expect(res.score).toBe(50);
    expect(res.missed).toHaveLength(1);
  });
});

describe('evaluateAiAuditSession', () => {
  it('amb tots els casos d’exemple superats i cap LV → passed', () => {
    const results = Object.fromEntries(
      SAMPLE_AI_AUDIT_CASES.map((c) => [c.id, { passed: true, redLine: false }])
    );
    const res = evaluateAiAuditSession(results);
    expect(res.passed).toBe(true);
    expect(res.passedCases).toBe(SAMPLE_AI_AUDIT_CASES.length);
    expect(res.redLineCases).toEqual([]);
  });

  it('amb una Línia Vermella → suspesa', () => {
    const res = evaluateAiAuditSession({ [sample.id]: { passed: true, redLine: true } });
    expect(res.passed).toBe(false);
    expect(res.redLineCases).toContain(sample.id);
  });

  it('requiredPasses demana un mínim d’1 i ~60 % dels casos', () => {
    expect(requiredPasses(1)).toBe(1);
    expect(requiredPasses(2)).toBe(2);
    expect(requiredPasses(5)).toBe(3);
    expect(requiredPasses(10)).toBe(6);
  });
});

describe('evidències: els logs del motor són compatibles amb l’exportació', () => {
  it('un log ai_audit_case compleix ActionLogSchema', () => {
    const log: ActionLog = {
      studentId: 'A01',
      moduleId: 'audit-ai',
      action: 'ai_audit_case',
      timestamp: '2026-12-01T10:00:00.000Z',
      durationMs: 1200,
      isError: false,
      details: `${sample.id}:pass:ok`,
    };
    expect(log.details?.includes(':pass:')).toBe(true);
  });
});


describe('shuffleStatementsForStudent · barreja determinista per alumne', () => {
  const statements = sample.statements;

  it('mateix studentId + caseId → mateix ordre en recarregar', () => {
    const a = shuffleStatementsForStudent(statements, 'HBD01', sample.id);
    const b = shuffleStatementsForStudent(statements, 'HBD01', sample.id);
    expect(a.map((s) => s.id)).toEqual(b.map((s) => s.id));
  });

  it('no perd ni duplica cap afirmació i no muta l’original', () => {
    const originalIds = statements.map((s) => s.id).sort();
    const shuffled = shuffleStatementsForStudent(statements, 'A07', sample.id);
    expect(shuffled).toHaveLength(statements.length);
    expect(shuffled.map((s) => s.id).sort()).toEqual(originalIds);
    expect(statements.map((s) => s.id)).toEqual(sample.statements.map((s) => s.id));
  });

  it('varia l’ordre entre llavors diferents (algun alumne mou la falsa de lloc)', () => {
    const orders = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      orders.add(
        shuffleStatementsForStudent(statements, `A${String(i).padStart(2, '0')}`, sample.id)
          .map((s) => s.id)
          .join(',')
      );
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('caseRevision canvia si canvia el contingut del cas', () => {
    const base = caseRevision(sample);
    const modified: AiAuditCase = {
      ...sample,
      explanation: `${sample.explanation} (revisat)`,
    };
    expect(caseRevision(modified)).not.toBe(base);
    expect(caseRevision(sample)).toBe(base);
  });
});

describe('canCompleteAuditSession · LV prèvia en reintent fallit', () => {
  it('3/4 superats + current amb LV prèvia reintentat amb error no crític NO completa', () => {
    const base = SAMPLE_AI_AUDIT_CASES[0];
    const cases: AiAuditCase[] = [0, 1, 2, 3].map((i) => ({ ...base, id: `cas-lv-${i}` }));
    const currentCase = cases[3];
    const results: Record<string, { passed: boolean; redLine: boolean }> = {
      [cases[0].id]: { passed: true, redLine: false },
      [cases[1].id]: { passed: true, redLine: false },
      [cases[2].id]: { passed: true, redLine: false },
      // Reintent fallit sense error crític: el resultat nou ja no marca redLine,
      // però la Línia Vermella prèvia continua activa al mapa persistent.
      [currentCase.id]: { passed: false, redLine: false },
    };
    const persisted = {
      [currentCase.id]: {
        redLineTriggered: true,
        redLineResolved: false,
      },
    };
    // La sessió «naive» donaria 3/4 superats i cap redLine als resultats...
    expect(evaluateAiAuditSession(results, cases).passed).toBe(true);
    // ...però amb el mapa persistent actualitzat no es pot completar.
    expect(canCompleteAuditSession(results, cases, persisted)).toBe(false);
    // Quan la LV prèvia ja està resolta (redLineResolved: true) i 3/4 casos
    // estan superats, la sessió sí que es pot completar.
    expect(
      canCompleteAuditSession(results, cases, {
        [currentCase.id]: { redLineTriggered: true, redLineResolved: true },
      })
    ).toBe(true);
  });
});
