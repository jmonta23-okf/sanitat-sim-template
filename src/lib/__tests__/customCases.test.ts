import { describe, expect, it } from 'vitest';
import { trustStatus } from '../okfGovernance';
import { simulatorConfig } from '../../config/simulatorConfig';
import { SAMPLE_AI_AUDIT_CASES } from '../aiAuditEngine';
import { buildClassroomPack, parseClassroomPackJson, parseCustomCasesJson } from '../customCasesSchema';

const REF_ID = simulatorConfig.sampleReferences[0].id;
const BUILTIN_ID = SAMPLE_AI_AUDIT_CASES[0].id;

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
  referenceIds: [REF_ID],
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
    expect(c.references.map((r) => r.id)).toEqual([REF_ID]);
    expect(c.provenance.verified).toBeUndefined();
    expect(c.provenance.staleAfter).toBe('2027-06-30');
    expect(trustStatus(c.provenance, TODAY)).toBe('unverified');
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
    if (res.ok) expect(res.bundle.aiAuditCases[0].unit).toBe(simulatorConfig.cycleCode);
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
    const res = parseCustomCasesJson(wrap([{ ...aiCase, id: BUILTIN_ID }]), TODAY);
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
    expect(p.verified).toBeUndefined();
    expect(p.generated.by.startsWith('process:')).toBe(true);
    expect(p.staleAfter).toBe('2027-06-30');
    expect(trustStatus(p, TODAY)).toBe('unverified');
  });
});


describe('fonts pròpies del docent (sources)', () => {
  const ownCase = {
    ...aiCase,
    id: 'cas-fonts-propies-1',
    referenceIds: undefined,
    sources: [
      {
        label: 'Guia de protecció de dades del centre',
        organism: 'Equip directiu',
        citation: 'Protocol intern 2026, apartat 3.2',
        url: 'https://example.org/protocol-dades',
      },
      { label: 'Norma interna', organism: 'Centre', citation: 'Circular 4/2026' },
    ],
  };

  it('accepta un cas només amb fonts pròpies (sense referenceIds)', () => {
    const res = parseCustomCasesJson(wrap([ownCase]), TODAY);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const refs = res.bundle.aiAuditCases[0].references;
    expect(refs).toHaveLength(2);
    expect(refs[0].title).toBe('Guia de protecció de dades del centre');
    expect(refs[0].publisher).toBe('Equip directiu');
    expect(refs[0].note).toBe('Protocol intern 2026, apartat 3.2');
    expect(refs[0].url).toBe('https://example.org/protocol-dades');
    expect(refs[1].url).toBeUndefined();
    expect(trustStatus(res.bundle.aiAuditCases[0].provenance, TODAY)).toBe('unverified');
  });

  it('rebutja una font pròpia amb URL que no sigui https', () => {
    const bad = {
      ...ownCase,
      sources: [{ ...ownCase.sources[0], url: 'http://example.org/insegur' }],
    };
    expect(parseCustomCasesJson(wrap([bad]), TODAY).ok).toBe(false);
  });

  it('rebutja un cas sense referenceIds ni sources', () => {
    const empty = { ...ownCase, referenceIds: undefined, sources: undefined };
    expect(parseCustomCasesJson(wrap([empty]), TODAY).ok).toBe(false);
  });

  it('les fonts pròpies viatgen al ClassroomPack i es declaren com a declared-in-pack', () => {
    const res = parseCustomCasesJson(wrap([ownCase]), TODAY);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const pack = buildClassroomPack(res.bundle.aiAuditCases, {
      title: 'Paquet fonts pròpies',
      createdAt: '2026-12-28T10:00:00.000Z',
    });
    const packCase = pack.cases[0];
    expect(packCase.referenceIds).toBeUndefined();
    expect(packCase.sources).toHaveLength(2);
    // El docent el revisa localment i l'exporta
    const reviewed = {
      ...res.bundle.aiAuditCases[0],
      provenance: {
        ...res.bundle.aiAuditCases[0].provenance,
        verified: { by: 'human:docent', at: '2026-12-28', scope: 'revisió docent' },
      },
    };
    const pack2 = buildClassroomPack([reviewed], {
      title: 'Paquet fonts pròpies revisat',
      createdAt: '2026-12-28T10:00:00.000Z',
    });
    const loaded = parseClassroomPackJson(JSON.stringify(pack2), TODAY);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.pack.cases[0].references).toHaveLength(2);
    expect(loaded.pack.cases[0].references[0].note).toBe('Protocol intern 2026, apartat 3.2');
    expect(trustStatus(loaded.pack.cases[0].provenance, TODAY)).toBe('declared-in-pack');
  });
});
