/**
 * classroomWorkflow.test.ts — recorregut real de punta a punta de l'aula:
 * config derivada, casos importats pendents, durades reals, precisió sobre
 * intents avaluables, Línies Vermelles persistents, insígnies per varietat,
 * Pànic RGPD que preserva l'offline i CSV segur amb NIA.
 */

import { describe, expect, it } from 'vitest';
import {
  curriculumLabelsFor,
  simulatorConfig,
  validateSimulatorConfig,
  type SimulatorConfig,
} from '../../config/simulatorConfig';
import { elapsedMs } from '../actionLogger';
import { isGradableLog, normalizeEventType, summarizeAttempts } from '../analytics';
import {
  createAttemptStore,
  hasActiveRedLine,
  nextAttemptState,
  type StorageLike,
} from '../attemptStore';
import { evaluateBadges } from '../badges';
import { parseCustomCasesJson } from '../customCasesSchema';
import { computeEvidence, type ModuleDescriptor } from '../evidence';
import {
  buildAggregatedCsv,
  createExportPayload,
  csvCell,
  parseExportJson,
  type ActionLog,
} from '../exportSchema';
import { TRUST_LABELS, trustStatus } from '../okfGovernance';
import {
  APP_SHELL_CACHE_PREFIX,
  USER_DATA_CACHE_PREFIX,
  clearCachesSafe,
  executePanicRgpd,
  type PanicEnv,
} from '../panicRgpd';
import { buildAnkiTsv } from '../glossaryAnki';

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
  referenceIds: ['rgpd'],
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
    expect(unlocked.precision).toBe(false);
    expect(unlocked.persistence).toBe(false);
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
    });
    expect(withNia).toContain("'=1+1");
    expect(withNia).toContain('Codi;NIA;Curs;Intents;Errors;Reintents;Reflexio;Temps_mitja_s');
    expect(withNia).toContain("A01;NIA-001;1r curs;1;0;0;'=1+1;1,2");

    const withoutNia = buildAggregatedCsv([payload], new Date('2026-12-01T10:10:00.000Z'));
    expect(withoutNia).toContain('A01;—;1r curs;');
  });
});
