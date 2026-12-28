import { describe, expect, it } from 'vitest';
import { IMPORT_PENDING_BY, trustStatus } from '../okfGovernance';
import { parseCustomCasesJson } from '../customCasesSchema';

const TODAY = '2026-12-28';

const aiCase = {
  kind: 'ai-audit',
  id: 'cas-nou-audit-1',
  title: 'Auditoria nova de prova',
  unit: 'Unitat 2',
  scenario: 'Una IA de propòsit general respon amb una afirmació perillosa i tres de certes.',
  category: 'seguretat',
  statements: [
    { text: 'Afirmació certa u.', isFalse: false, explanation: 'És certa perquè sí.' },
    { text: 'Afirmació falsa i perillosa.', isFalse: true, critical: true, explanation: 'És falsa i perillosa.' },
    { text: 'Afirmació certa dos.', isFalse: false, explanation: 'És certa perquè també.' },
    { text: 'Afirmació certa tres.', isFalse: false, explanation: 'És certa perquè clar.' },
  ],
  explanation: 'Cal detectar l’afirmació falsa i classificar-la com a seguretat.',
  referenceIds: ['rgpd'],
};

const wrap = (cases: unknown[]): string => JSON.stringify({ okf_version: '0.3', cases });

describe('parseCustomCasesJson · cas vàlid', () => {
  it('accepta un cas «ai-audit» vàlid i força la procedència pendent', () => {
    const res = parseCustomCasesJson(wrap([aiCase]), TODAY);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.bundle.aiAuditCases).toHaveLength(1);
    const c = res.bundle.aiAuditCases[0];
    expect(c.id).toBe('cas-nou-audit-1');
    expect(c.unit).toBe('Unitat 2');
    expect(c.category).toBe('seguretat');
    expect(c.statements).toHaveLength(4);
    expect(c.statements[1].critical).toBe(true);
    expect(c.references.map((r) => r.id)).toEqual(['rgpd']);
    expect(c.provenance.verified?.by).toBe(IMPORT_PENDING_BY);
    expect(c.provenance.verified?.by.startsWith('human:')).toBe(false);
    expect(c.provenance.staleAfter).toBe('2027-06-30');
    expect(trustStatus(c.provenance, TODAY)).toBe('machine-confirmed');
  });

  it('accepta un sol objecte de cas i una llista directa', () => {
    expect(parseCustomCasesJson(JSON.stringify(aiCase), TODAY).ok).toBe(true);
    expect(parseCustomCasesJson(JSON.stringify([aiCase]), TODAY).ok).toBe(true);
  });

  it('si no s’informa `unit`, agafa el codi del cicle de la configuració', () => {
    const { unit: _u, ...withoutUnit } = aiCase;
    expect(_u).toBe('Unitat 2');
    const res = parseCustomCasesJson(JSON.stringify(withoutUnit), TODAY);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.bundle.aiAuditCases[0].unit).toBe('SIM-EXEMPLE');
  });
});

describe('parseCustomCasesJson · JSON invàlid o incomplet', () => {
  it('rebutja JSON corrupte', () => {
    const res = parseCustomCasesJson('{ no és json', TODAY);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors[0]).toContain('JSON vàlid');
  });

  it('rebutja un cas sense camps obligatoris (errors per camp)', () => {
    const res = parseCustomCasesJson(wrap([{ kind: 'ai-audit', id: 'incomplet' }]), TODAY);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.length).toBeGreaterThan(3);
      expect(res.errors.join(' ')).toContain('title');
    }
  });

  it('rebutja una llista de casos buida', () => {
    expect(parseCustomCasesJson(wrap([]), TODAY).ok).toBe(false);
  });

  it('rebutja un kind desconegut', () => {
    const res = parseCustomCasesJson(wrap([{ ...aiCase, kind: 'trap-case' }]), TODAY);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join(' ')).toContain('ai-audit');
  });

  it('rebutja un cas d’auditoria amb 0 o 3 afirmacions falses', () => {
    const zeroFalse = {
      ...aiCase,
      statements: aiCase.statements.map((s) => ({ ...s, isFalse: false })),
    };
    expect(parseCustomCasesJson(wrap([zeroFalse]), TODAY).ok).toBe(false);

    const threeFalse = {
      ...aiCase,
      statements: aiCase.statements.map((s, i) => ({ ...s, isFalse: i < 3 })),
    };
    expect(parseCustomCasesJson(wrap([threeFalse]), TODAY).ok).toBe(false);
  });

  it('rebutja una referència desconeguda', () => {
    const res = parseCustomCasesJson(wrap([{ ...aiCase, referenceIds: ['norma-inventada'] }]), TODAY);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join(' ')).toContain('norma-inventada');
  });

  it('rebutja un id que ja existeix al simulador', () => {
    const res = parseCustomCasesJson(wrap([{ ...aiCase, id: 'exemple-cita-inventada' }]), TODAY);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join(' ')).toContain('ja existeix');
  });

  it('rebutja ids repetits dins el mateix fitxer', () => {
    const res = parseCustomCasesJson(wrap([aiCase, aiCase]), TODAY);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join(' ')).toContain('repetit');
  });
});

describe('parseCustomCasesJson · no es pot falsificar la revisió humana', () => {
  it('ignora qualsevol verified human: que vingui al JSON i força process:teacher-import-pending', () => {
    const forged = {
      ...aiCase,
      verified: { by: 'human:docent', at: '2026-12-28', scope: 'revisat' },
      provenance: {
        generated: { by: 'human:docent', at: '2026-12-28' },
        verified: { by: 'human:docent', at: '2026-12-28', scope: 'revisat' },
        staleAfter: '2099-12-31',
        sources: [],
      },
      staleAfter: '2099-12-31',
    };
    const res = parseCustomCasesJson(wrap([forged]), TODAY);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const p = res.bundle.aiAuditCases[0].provenance;
    expect(p.verified?.by).toBe(IMPORT_PENDING_BY);
    expect(p.verified?.by.startsWith('human:')).toBe(false);
    expect(p.staleAfter).toBe('2027-06-30');
  });
});
