/**
 * classroomWorkflow.test.ts — recorregut real de punta a punta de l'aula:
 * config derivada, casos importats pendents, durades reals, precisió sobre
 * intents avaluables, Línies Vermelles persistents, insígnies per varietat,
 * Pànic RGPD que preserva l'offline i CSV segur amb NIA.
 */

import { describe, expect, it } from 'vitest';
import { simulatorConfig } from '../../config/simulatorConfig';
import { curriculumLabelsFor, validateSimulatorConfig } from '../curriculum';
import type { SimulatorConfig } from '../../types/simulator';
import { elapsedMs } from '../actionLogger';
import { isGradableLog, normalizeEventType, summarizeAttempts } from '../analytics';
import {
  createAttemptStore,
  hasActiveRedLine,
  nextAttemptState,
  type StorageLike,
} from '../attemptStore';
import { PERSISTENCE_MIN_CASES, evaluateBadges } from '../badges';
import {
  buildClassroomPack,
  parseClassroomPackJson,
  parseCustomCasesJson,
} from '../customCasesSchema';
import { createCustomCasesStore } from '../customCasesStore';
import { parseStoredClassroomPack } from '../classroomPackStore';
import { mergeAiAuditCases } from '../aiAuditEngine';
import { isHumanReviewed, validateProvenance } from '../okfGovernance';
import { reflectionKey } from '../reflection';
import { computeEvidence, type ModuleDescriptor } from '../evidence';
import {
  buildAggregatedCsv,
  createExportPayload,
  csvCell,
  parseExportJson,
  type ActionLog,
} from '../exportSchema';
import { TRUST_LABELS, trustStatus } from '../okfGovernance';
import { SAMPLE_AI_AUDIT_CASES } from '../aiAuditEngine';
import {
  APP_SHELL_CACHE_PREFIX,
  USER_DATA_CACHE_PREFIX,
  clearCachesSafe,
  executePanicRgpd,
  type PanicEnv,
} from '../panicRgpd';
import { buildAnkiTsv } from '../glossaryAnki';

const REF_ID = simulatorConfig.sampleReferences[0].id;

const MODULES: ModuleDescriptor[] = [
  { id: 'demo', label: 'Activitat d’exemple' },
  { id: 'audit-ai', label: 'Audita la IA' },
];

function makeStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

const log = (over: Partial<ActionLog> = {}): ActionLog => ({
  studentId: 'A01',
  moduleId: 'audit-ai',
  action: 'ai_audit_case',
  caseId: 'cas-1',
  timestamp: '2026-12-01T10:00:00.000Z',
  durationMs: 1200,
  ...over,
});

const importedCase = {
  kind: 'ai-audit',
  id: 'cas-importat-1',
  title: 'Cas importat sense revisar',
  unit: 'Unitat 1',
  scenario: 'Una IA de propòsit general respon amb una afirmació falsa i tres de certes.',
  category: 'seguretat',
  statements: [
    { text: 'Afirmació certa u.', isFalse: false, explanation: 'És certa perquè sí.' },
    { text: 'Afirmació falsa.', isFalse: true, critical: true, explanation: 'És falsa i perillosa.' },
    { text: 'Afirmació certa dos.', isFalse: false, explanation: 'És certa perquè també.' },
    { text: 'Afirmació certa tres.', isFalse: false, explanation: 'És certa perquè clar.' },
  ],
  explanation: 'Cal detectar l’afirmació falsa i classificar-la correctament.',
  referenceIds: [REF_ID],
};

describe('1 · un simulador derivat fictici no trenca res', () => {
  const alt: SimulatorConfig = {
    ...simulatorConfig,
    id: 'tes-sim',
    name: 'TES-SIM',
    shortName: 'TES',
    version: '0.1.0',
    cycle: 'Cicle fictici',
    cycleCode: 'TES',
    legalFramework: 'Marc legal fictici',
    normativeReference: 'Norma fictícia',
    dataReferenceDate: '2027-01-15',
    repoUrl: 'https://github.com/exemple/tes-sim',
    demoUrl: 'https://tes-sim.example.org',
    defaultTeacherPinFallback: '9876',
    curriculumFramework: 'LOGSE',
    modules: [
      {
        id: 'm1',
        label: 'Mòdul 1',
        description: 'Mòdul del derivat',
        route: '/m1',
        allowedRoles: ['student_year1'],
        raTags: ['OT1'],
      },
    ],
    glossaryTerms: [{ ca: 'Terme', definition: 'Definició prou llarga del terme.' }],
    sampleReferences: [
      {
        id: 'ref1',
        title: 'Referència fictícia',
        publisher: 'Organisme',
        year: '2027',
        url: 'https://example.org/ref1',
      },
    ],
  };

  it('valida el derivat i els helpers responen amb les seves dades', () => {
    expect(validateSimulatorConfig(alt)).toEqual([]);
    expect(curriculumLabelsFor(alt.curriculumFramework)).toEqual({
      unit: 'Crèdit',
      outcome: 'OT',
      criteria: 'IA',
    });
    const tsv = buildAnkiTsv(alt.glossaryTerms);
    expect(tsv).toContain('Terme');
    const payload = createExportPayload({
      studentId: 'B01',
      logs: [],
      simulator: { id: alt.id, version: alt.version },
    });
    expect(payload.simulator).toEqual({ id: 'tes-sim', version: '0.1.0' });
  });

  it('la configuració real de la plantilla també és vàlida', () => {
    expect(validateSimulatorConfig(simulatorConfig)).toEqual([]);
  });
});

describe('2 · un cas importat sense revisar queda pendent', () => {
  it('es valida però mostra «Pendent de revisió docent» (unverified)', () => {
    const res = parseCustomCasesJson(JSON.stringify({ cases: [importedCase] }), '2026-12-28');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const c = res.bundle.aiAuditCases[0];
    expect(c.provenance.verified).toBeUndefined();
    expect(trustStatus(c.provenance, '2026-12-28')).toBe('unverified');
    expect(TRUST_LABELS.unverified).toBe('⏳ Pendent de revisió docent');
  });

  it('encara que el JSON intenti falsificar human:, no compta com a revisat', () => {
    const forged = {
      ...importedCase,
      verified: { by: 'human:docent', at: '2026-12-28', scope: 'revisat' },
    };
    const res = parseCustomCasesJson(JSON.stringify({ cases: [forged] }), '2026-12-28');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const prov = res.bundle.aiAuditCases[0].provenance;
    expect(prov.verified).toBeUndefined();
    expect(trustStatus(prov, '2026-12-28')).toBe('unverified');
  });
});

describe('3 · durada real i precisió sobre intents avaluables', () => {
  it('el primer cas registrat mesura una durada > 0 ms', () => {
    expect(elapsedMs(1000, 1000)).toBe(1);
    expect(elapsedMs(1000, 1250)).toBe(250);
    expect(elapsedMs(1000, 900)).toBe(1);
  });

  it('els esdeveniments de sistema no compten com a intents avaluables', () => {
    expect(normalizeEventType({ action: 'module_complete' })).toBe('system_event');
    expect(normalizeEventType({ action: 'station_retry' })).toBe('system_event');
    expect(normalizeEventType({ action: 'ai_audit_case' })).toBe('graded_attempt');
    expect(normalizeEventType({ action: 'ai_audit_case', eventType: 'system_event' })).toBe(
      'system_event'
    );
    expect(isGradableLog({ action: 'module_complete' })).toBe(false);
  });

  it('1 fallada + 1 encert (reintent) dona exactament 50 %, no 60 %', () => {
    const logs: ActionLog[] = [
      log({ caseId: 'cas-1', isError: true, timestamp: '2026-12-01T10:00:00.000Z' }),
      log({ caseId: 'cas-1', isError: false, isRetry: true, timestamp: '2026-12-01T10:01:00.000Z' }),
      // esdeveniments de sistema que abans diluïen la nota
      log({ action: 'module_complete', caseId: undefined, timestamp: '2026-12-01T10:02:00.000Z' }),
      log({ action: 'station_retry', caseId: undefined, timestamp: '2026-12-01T10:03:00.000Z' }),
      log({ action: 'session_start', caseId: undefined, timestamp: '2026-12-01T09:59:00.000Z' }),
    ];
    const stats = summarizeAttempts(logs);
    expect(stats.gradedAttempts).toBe(2);
    expect(stats.gradedErrors).toBe(1);
    expect(stats.accuracyPct).toBe(50);
    expect(stats.retries).toBe(1);

    const ev = computeEvidence(logs, MODULES);
    expect(ev.accuracyPct).toBe(50);
    expect(ev.totalErrors).toBe(1);
    expect(ev.retries).toBe(1);
  });

  it('el reintent es marca isRetry i es conserva a l’exportació', () => {
    const payload = createExportPayload({
      studentId: 'A01',
      logs: [
        log({ caseId: 'cas-1', isError: true }),
        log({ caseId: 'cas-1', isError: false, isRetry: true, timestamp: '2026-12-01T10:01:00.000Z' }),
      ],
    });
    const retry = payload.logs.find((l) => l.isRetry === true);
    expect(retry).toBeDefined();
    expect(retry?.caseId).toBe('cas-1');
    const reimported = parseExportJson(JSON.stringify(payload));
    expect(reimported.ok).toBe(true);
    if (reimported.ok) {
      expect(reimported.payload.logs.filter((l) => l.isRetry === true)).toHaveLength(1);
    }
  });
});

describe('4 · la Línia Vermella i l’intent sobreviuen a canviar de pestanya', () => {
  it('nextAttemptState acumula intents i manté la LV fins resoldre-la', () => {
    const s1 = nextAttemptState(undefined, { passed: false, redLine: true }, '2026-12-01T10:00:00.000Z');
    expect(s1.attempts).toBe(1);
    expect(s1.redLineTriggered).toBe(true);
    expect(hasActiveRedLine(s1)).toBe(true);

    const s2 = nextAttemptState(s1, { passed: true, redLine: false }, '2026-12-01T10:01:00.000Z');
    expect(s2.attempts).toBe(2);
    expect(s2.redLineTriggered).toBe(true);
    expect(s2.redLineResolved).toBe(true);
    expect(hasActiveRedLine(s2)).toBe(false);
  });

  it('desmuntar i remuntar (nou magatzem sobre el mateix localStorage) conserva l’estat', () => {
    const storage = makeStorage();
    const firstVisit = createAttemptStore(storage);
    const r1 = firstVisit.recordAttempt('A01', 'cas-1', { passed: false, redLine: true });
    expect(r1.isRetry).toBe(false);
    expect(r1.attemptNumber).toBe(1);
    expect(r1.state.redLineTriggered).toBe(true);

    // Simula recàrrega / canvi de pestanya: es crea un magatzem nou amb el mateix storage
    const afterReload = createAttemptStore(storage);
    const persisted = afterReload.get('A01', 'cas-1');
    expect(persisted?.attempts).toBe(1);
    expect(hasActiveRedLine(persisted)).toBe(true);

    // Segon intent: reintent explícit i resolució de la LV
    const r2 = afterReload.recordAttempt('A01', 'cas-1', { passed: true, redLine: false });
    expect(r2.isRetry).toBe(true);
    expect(r2.attemptNumber).toBe(2);
    expect(hasActiveRedLine(r2.state)).toBe(false);
  });

  it('l’estat és per alumne: un altre codi no hereta la Línia Vermella', () => {
    const storage = makeStorage();
    const store = createAttemptStore(storage);
    store.recordAttempt('A01', 'cas-1', { passed: false, redLine: true });
    expect(store.get('A02', 'cas-1')).toBeUndefined();
  });
});

describe('5 · repetir el mateix cas no desbloqueja insígnies de varietat', () => {
  it('10 intents correctes del mateix casId no donen precisió ni constància', () => {
    const repeated: ActionLog[] = Array.from({ length: 10 }, (_, i) =>
      log({ caseId: 'mateix-cas', timestamp: `2026-12-01T10:${String(i).padStart(2, '0')}:00.000Z` })
    );
    const unlocked = evaluateBadges({
      evidence: computeEvidence(repeated, MODULES),
      logs: repeated,
      hasReflection: false,
    });
    expect(unlocked['first-evidence']).toBe(true);
    if (PERSISTENCE_MIN_CASES > 1) {
      expect(unlocked.precision).toBe(false);
      expect(unlocked.persistence).toBe(false);
    }
  });

  it('tres casos diferents i sense errors sí que desbloquegen precisió i constància', () => {
    const distinct: ActionLog[] = ['cas-1', 'cas-2', 'cas-3'].map((caseId, i) =>
      log({ caseId, timestamp: `2026-12-01T11:0${i}:00.000Z` })
    );
    const unlocked = evaluateBadges({
      evidence: computeEvidence(distinct, MODULES),
      logs: distinct,
      hasReflection: false,
    });
    expect(unlocked.precision).toBe(true);
    expect(unlocked.persistence).toBe(true);
  });

  it('una Línia Vermella bloqueja la precisió encara que els casos siguin diferents', () => {
    const logs: ActionLog[] = [
      log({ caseId: 'cas-1', timestamp: '2026-12-01T11:00:00.000Z' }),
      log({ caseId: 'cas-2', timestamp: '2026-12-01T11:01:00.000Z' }),
      log({ caseId: 'cas-3', timestamp: '2026-12-01T11:02:00.000Z' }),
      log({ caseId: 'cas-1', action: 'red_line', isError: true, timestamp: '2026-12-01T11:03:00.000Z' }),
    ];
    const unlocked = evaluateBadges({
      evidence: computeEvidence(logs, MODULES),
      logs,
      hasReflection: false,
    });
    expect(unlocked.precision).toBe(false);
  });
});

describe('6 · Pànic RGPD preserva l’offline i el CSV és segur', () => {
  it('clearCachesSafe esborra només les cachés de dades d’usuari, mai l’app-shell', async () => {
    const keys = [`${APP_SHELL_CACHE_PREFIX}abc123`, `${USER_DATA_CACHE_PREFIX}-tmp`, 'altra-cosa'];
    const deleted: string[] = [];
    const fakeCache = {
      keys: async () => [...keys],
      delete: async (key: string) => {
        deleted.push(key);
        return true;
      },
    };
    const removed = await clearCachesSafe([], fakeCache);
    expect(removed).toBe(1);
    expect(deleted).toEqual([`${USER_DATA_CACHE_PREFIX}-tmp`]);
    expect(deleted).not.toContain(`${APP_SHELL_CACHE_PREFIX}abc123`);
  });

  it('executePanicRgpd esborra les dades locals i conserva la caché del Service Worker', async () => {
    const deleted: string[] = [];
    const fakeCache = {
      keys: async () => [`${APP_SHELL_CACHE_PREFIX}offline-1`],
      delete: async (key: string) => {
        deleted.push(key);
        return true;
      },
    };
    const env: PanicEnv = {
      deleteDatabase: async () => undefined,
      clearLocalStorage: () => undefined,
      clearSessionStorage: () => undefined,
      clearCaches: () => clearCachesSafe([], fakeCache),
    };
    const report = await executePanicRgpd(env);
    expect(report.indexedDb).toBe(true);
    expect(report.localStorage).toBe(true);
    expect(report.sessionStorage).toBe(true);
    expect(report.cachesDeleted).toBe(0);
    expect(deleted).toEqual([]);
    expect(fakeCache.keys).toBeDefined();
  });

  it('csvCell neutralitza fórmules CSV (=, +, -, @, tabulador)', () => {
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('+SUM(A1)')).toBe("'+SUM(A1)");
    expect(csvCell('-2')).toBe("'-2");
    expect(csvCell('@foo')).toBe("'@foo");
    expect(csvCell('\tbar')).toBe("'\tbar");
    expect(csvCell('text normal')).toBe('text normal');
  });

  it('buildAggregatedCsv neutralitza =1+1 i resol la columna NIA des del mapa local', () => {
    const payload = createExportPayload({
      studentId: 'A01',
      course: '1r curs',
      reflection: '=1+1',
      logs: [log({ caseId: 'cas-1' })],
      exportedAt: '2026-12-01T10:05:00.000Z',
    });

    const withNia = buildAggregatedCsv([payload], new Date('2026-12-01T10:10:00.000Z'), {
      niaByAlias: { A01: 'NIA-001' },
      includeNia: true,
    });
    expect(withNia).toContain("'=1+1");
    expect(withNia).toContain('Codi;NIA;Curs;Etiquetes;Intents;Errors;Reintents;Reflexio;Temps_mitja_s');
    expect(withNia).toContain("A01;NIA-001;1r curs;;1;0;0;'=1+1;1,2");

    const withoutNia = buildAggregatedCsv([payload], new Date('2026-12-01T10:10:00.000Z'), {
      niaByAlias: { A01: 'NIA-001' },
    });
    expect(withoutNia).not.toContain('NIA-001');
    expect(withoutNia).toContain('Codi;Curs;Etiquetes;Intents;Errors;Reintents;Reflexio;Temps_mitja_s');
    expect(withoutNia).toContain("A01;1r curs;;1;0;0;'=1+1;1,2");
  });
});


describe('circuit complet Docent ↔ Alumne (paquet d’aula)', () => {
  it('1–3 · importar (unverified) → «He revisat aquest cas» → exportar paquet → alumne el carrega com a validat', () => {
    const storage = makeStorage();
    const store = createCustomCasesStore(storage, () => '2026-12-28T10:00:00.000Z');

    // 1. El docent importa un cas: queda pendent de revisió docent
    const imported = parseCustomCasesJson(JSON.stringify({ cases: [importedCase] }), '2026-12-28');
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    const afterImport = store.add(imported.bundle);
    const pending = afterImport.aiAuditCases[0];
    expect(trustStatus(pending.provenance, '2026-12-28')).toBe('unverified');
    expect(TRUST_LABELS.unverified).toBe('⏳ Pendent de revisió docent');

    // 2. El docent clica «He revisat aquest cas»
    const reviewed = store.review(pending.id, 'm.garcia');
    const reviewedCase = reviewed.aiAuditCases[0];
    expect(reviewedCase.provenance.verified?.by).toBe('human:m.garcia');
    expect(isHumanReviewed(reviewedCase.provenance)).toBe(true);
    expect(trustStatus(reviewedCase.provenance, '2026-12-28')).toBe('human-reviewed');
    expect(TRUST_LABELS['human-reviewed']).toBe('✓ Validat docent');

    // Si es re-importa el mateix cas, torna a quedar unverified
    const reimported = store.add(imported.bundle);
    expect(trustStatus(reimported.aiAuditCases[0].provenance, '2026-12-28')).toBe('unverified');

    // 3. Revisat de nou → exporta el paquet d'aula
    const reviewedAgain = store.review(pending.id, 'docent');
    const pack = buildClassroomPack(reviewedAgain.aiAuditCases, {
      title: 'Paquet de prova',
      createdAt: '2026-12-28T10:05:00.000Z',
    });
    expect(pack.schemaVersion).toBe(1);
    expect(pack.packId.startsWith('pack-paquet-de-prova-')).toBe(true);
    expect(pack.cases[0].review?.by).toBe('human:docent');

    // L'alumne el carrega (sense PIN): el cas apareix com a validat docent
    const loaded = parseClassroomPackJson(JSON.stringify(pack), '2026-12-28');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.pack.cases).toHaveLength(1);
    expect(loaded.pack.reviewedCount).toBe(1);
    expect(loaded.pack.pendingCount).toBe(0);
    expect(loaded.pack.warnings).toEqual([]);
    const studentCase = loaded.pack.cases[0];
    // El fitxer declara una revisió humana, però no s'ha pogut verificar localment:
    expect(trustStatus(studentCase.provenance, '2026-12-28')).toBe('declared-in-pack');
    expect(studentCase.provenance.verified?.by).toBe('declared:human:docent');
    expect(isHumanReviewed(studentCase.provenance)).toBe(false);
    expect(TRUST_LABELS['declared-in-pack']).toBe('📄 Revisió declarada al fitxer');

    // El cas apareix fusionat a la sessió de l'alumne
    const session = mergeAiAuditCases(SAMPLE_AI_AUDIT_CASES, [], loaded.pack.cases);
    expect(session.some((c) => c.id === pending.id)).toBe(true);
  });

  it('un paquet amb casos pendents avisa clarament i els deixa com a unverified', () => {
    const imported = parseCustomCasesJson(JSON.stringify({ cases: [importedCase] }), '2026-12-28');
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    const pendingCase = imported.bundle.aiAuditCases[0];
    const pack = buildClassroomPack([pendingCase], {
      title: 'Paquet pendent',
      createdAt: '2026-12-28T10:05:00.000Z',
    });
    expect(pack.cases[0].review).toBeUndefined();

    const loaded = parseClassroomPackJson(JSON.stringify(pack), '2026-12-28');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.pack.pendingCount).toBe(1);
    expect(loaded.pack.reviewedCount).toBe(0);
    expect(loaded.pack.warnings.join(' ')).toContain('pendent');
    expect(trustStatus(loaded.pack.cases[0].provenance, '2026-12-28')).toBe('unverified');
  });

  it('una signatura de revisió amb format invàlid es degrada a pendent', () => {
    const imported = parseCustomCasesJson(JSON.stringify({ cases: [importedCase] }), '2026-12-28');
    if (!imported.ok) throw new Error('cas de prova no vàlid');
    const pack = buildClassroomPack(imported.bundle.aiAuditCases, {
      title: 'Paquet manipulat',
      createdAt: '2026-12-28T10:05:00.000Z',
    });
    const tampered = JSON.parse(JSON.stringify(pack)) as {
      cases: { review?: unknown }[];
    };
    tampered.cases[0].review = { by: 'human:x', at: 'no-iso' };
    const loaded = parseClassroomPackJson(JSON.stringify(tampered), '2026-12-28');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(trustStatus(loaded.pack.cases[0].provenance, '2026-12-28')).toBe('unverified');
    expect(loaded.pack.warnings.join(' ')).toContain('signatura');

    tampered.cases[0].review = { by: 'docent-anonim', at: '2026-12-28' };
    const noPrefix = parseClassroomPackJson(JSON.stringify(tampered), '2026-12-28');
    expect(noPrefix.ok).toBe(true);
    if (noPrefix.ok) {
      expect(trustStatus(noPrefix.pack.cases[0].provenance, '2026-12-28')).toBe('unverified');
    }
  });

  it('rebutja un paquet amb esquema invàlid', () => {
    expect(parseClassroomPackJson('{ no és json', '2026-12-28').ok).toBe(false);
    expect(parseClassroomPackJson(JSON.stringify({ schemaVersion: 2, cases: [] }), '2026-12-28').ok).toBe(false);
  });
});

describe('circuit complet · Línia Vermella persistent, reintent i CSV final', () => {
  it('4 · després d’una Línia Vermella i un remuntatge, el reintent dona 50 % amb durada > 0', () => {
    const storage = makeStorage();
    const first = createAttemptStore(storage).recordAttempt('A07', 'cas-docent-1', {
      passed: false,
      redLine: true,
    });
    expect(first.isRetry).toBe(false);

    // Canvi de pestanya / recàrrega: nou magatzem sobre el mateix storage
    const remounted = createAttemptStore(storage);
    expect(hasActiveRedLine(remounted.get('A07', 'cas-docent-1'))).toBe(true);

    const retry = remounted.recordAttempt('A07', 'cas-docent-1', { passed: true, redLine: false });
    expect(retry.isRetry).toBe(true);
    expect(retry.attemptNumber).toBe(2);
    expect(hasActiveRedLine(retry.state)).toBe(false);

    const logs: ActionLog[] = [
      log({
        studentId: 'A07',
        caseId: 'cas-docent-1',
        isError: true,
        isRetry: false,
        durationMs: elapsedMs(1000, 1000),
      }),
      log({
        studentId: 'A07',
        caseId: 'cas-docent-1',
        isError: false,
        isRetry: true,
        durationMs: elapsedMs(2000, 3500),
        timestamp: '2026-12-01T10:01:00.000Z',
      }),
      log({
        studentId: 'A07',
        action: 'red_line',
        caseId: 'cas-docent-1',
        isError: true,
        timestamp: '2026-12-01T09:59:00.000Z',
      }),
      log({
        studentId: 'A07',
        action: 'module_complete',
        caseId: undefined,
        timestamp: '2026-12-01T10:02:00.000Z',
      }),
    ];
    expect(logs[0].durationMs).toBeGreaterThan(0);
    expect(logs[1].durationMs).toBe(1500);

    const ev = computeEvidence(logs, MODULES);
    expect(ev.gradedAttempts).toBe(2);
    expect(ev.accuracyPct).toBe(50);
    expect(ev.retries).toBe(1);
    expect(ev.redLines).toBe(1);
  });

  it('5 · l’alumne exporta, el docent importa i el CSV resol el NIA i neutralitza =CMD', () => {
    const payload = createExportPayload({
      studentId: 'A07',
      course: '1r curs',
      reflection: '=CMD',
      logs: [
        log({ studentId: 'A07', caseId: 'cas-docent-1', isError: true }),
        log({
          studentId: 'A07',
          caseId: 'cas-docent-1',
          isError: false,
          isRetry: true,
          timestamp: '2026-12-01T10:01:00.000Z',
        }),
      ],
      exportedAt: '2026-12-01T10:05:00.000Z',
    });

    const imported = parseExportJson(JSON.stringify(payload));
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;

    // Mapa local àlies↔NIA del docent (equivalent a aliasToNiaMap)
    const aliasToNiaMap: Record<string, string> = { A07: 'NIA-777' };
    const csv = buildAggregatedCsv([imported.payload], new Date('2026-12-01T10:10:00.000Z'), {
      niaByAlias: aliasToNiaMap,
      includeNia: true,
    });
    expect(csv).toContain('Codi;NIA;Curs;Etiquetes;Intents;Errors;Reintents;Reflexio;Temps_mitja_s');
    expect(csv).toContain("A07;NIA-777;1r curs;;2;1;1;'=CMD;1,2");
  });
});


describe('casos personalitzats: retirar revisió i esborrar cas', () => {
  it('review → unreview (torna a pendent) → remove (desapareix del magatzem)', () => {
    const store = createCustomCasesStore(makeStorage(), () => '2026-12-28T10:00:00.000Z');
    const base = SAMPLE_AI_AUDIT_CASES[0];
    store.add({ aiAuditCases: [base] });

    const reviewed = store.review(base.id, 'docent');
    expect(isHumanReviewed(reviewed.aiAuditCases[0].provenance)).toBe(true);
    expect(trustStatus(reviewed.aiAuditCases[0].provenance, '2026-12-28')).toBe('human-reviewed');

    const unreviewed = store.unreview(base.id);
    expect(unreviewed.aiAuditCases).toHaveLength(1);
    expect(unreviewed.aiAuditCases[0].provenance.verified).toBeUndefined();
    expect(trustStatus(unreviewed.aiAuditCases[0].provenance, '2026-12-28')).toBe('unverified');

    const removed = store.remove(base.id);
    expect(removed.aiAuditCases).toHaveLength(0);
    expect(store.read().aiAuditCases).toHaveLength(0);
  });
});


describe('M2 · validateProvenance accepta el resultat real de store.review()', () => {
  it('review() desa verified.at com a timestamp ISO i validateProvenance retorna []', () => {
    const store = createCustomCasesStore(makeStorage(), () => '2026-12-28T10:00:00.000Z');
    const base = SAMPLE_AI_AUDIT_CASES[0];
    store.add({ aiAuditCases: [base] });
    const reviewed = store.review(base.id, 'docent').aiAuditCases[0];
    expect(reviewed.provenance.verified?.at).toBe('2026-12-28T10:00:00.000Z');
    expect(validateProvenance(reviewed.provenance)).toEqual([]);
  });
});

describe('M8 · reflectionKey normalitza el codi d’alumne', () => {
  it('a01 i A01 fan servir la mateixa clau', () => {
    expect(reflectionKey('a01')).toBe(reflectionKey('A01'));
    expect(reflectionKey(' a01 ')).toBe(reflectionKey('A01'));
  });
});


describe('P1 · revalidació zod en llegir localStorage', () => {
  it('parseStoredClassroomPack degrada qualsevol verified human: i conserva declared:', () => {
    const base = SAMPLE_AI_AUDIT_CASES[0];
    const withHuman = {
      ...base,
      id: 'cas-human-fals',
      provenance: {
        ...base.provenance,
        verified: { by: 'human:docent', at: '2026-12-28', scope: 'revisió' },
      },
    };
    const withDeclared = {
      ...base,
      id: 'cas-declarat',
      provenance: {
        ...base.provenance,
        verified: {
          by: 'declared:human:docent',
          at: '2026-12-28',
          scope: 'revisió declarada al paquet',
        },
      },
    };
    const parsed = parseStoredClassroomPack({
      packId: 'pack-p1',
      title: 'Paquet P1',
      cycleLabel: 'Cicle',
      createdAt: '2026-12-28T10:00:00.000Z',
      cases: [withHuman, withDeclared, { id: 'corrupte' }],
    });
    expect(parsed).not.toBeNull();
    if (!parsed) return;
    expect(parsed.cases).toHaveLength(2);
    const human = parsed.cases.find((c) => c.id === 'cas-human-fals');
    const declared = parsed.cases.find((c) => c.id === 'cas-declarat');
    expect(human?.provenance.verified).toBeUndefined();
    expect(trustStatus(human!.provenance, '2026-12-28')).toBe('unverified');
    expect(declared?.provenance.verified?.by).toBe('declared:human:docent');
    expect(trustStatus(declared!.provenance, '2026-12-28')).toBe('declared-in-pack');
  });

  it('createCustomCasesStore descarta netament les entrades corruptes en llegir', () => {
    const storage = makeStorage();
    storage.setItem(
      `${simulatorConfig.id}:custom-cases`,
      JSON.stringify({ aiAuditCases: [SAMPLE_AI_AUDIT_CASES[0], { id: 'trencat' }, 42] })
    );
    const store = createCustomCasesStore(storage, () => '2026-12-28T10:00:00.000Z');
    const read = store.read();
    expect(read.aiAuditCases).toHaveLength(1);
    expect(read.aiAuditCases[0].id).toBe(SAMPLE_AI_AUDIT_CASES[0].id);
  });

  it('CustomSourceSchema rebutja URLs javascript: o sense amfitrió', () => {
    const base = {
      kind: 'ai-audit',
      id: 'cas-url',
      title: 'Cas URL perillosa',
      scenario: 'Escenari prou llarg per passar la validació mínima del cas.',
      category: 'normativa',
      statements: [
        { text: 'Afirmació certa u.', isFalse: false, explanation: 'Explicació certa u.' },
        { text: 'Afirmació falsa.', isFalse: true, critical: true, explanation: 'Explicació falsa.' },
        { text: 'Afirmació certa dos.', isFalse: false, explanation: 'Explicació certa dos.' },
        { text: 'Afirmació certa tres.', isFalse: false, explanation: 'Explicació certa tres.' },
      ],
      explanation: 'Explicació prou llarga del cas de prova.',
      sources: [
        {
          label: 'Font',
          organism: 'Organisme',
          citation: 'Citació',
          url: 'javascript:alert(1)',
        },
      ],
    };
    expect(parseCustomCasesJson(JSON.stringify({ cases: [base] }), '2026-12-28').ok).toBe(false);
    const noHost = { ...base, sources: [{ ...base.sources[0], url: 'https://' }] };
    expect(parseCustomCasesJson(JSON.stringify({ cases: [noHost] }), '2026-12-28').ok).toBe(false);
  });
});
