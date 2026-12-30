/**
 * sprintBHelpers.test.ts — progrés persistent d'«Audita la IA», resolució
 * estricta de Línies Vermelles i sessions del docent a sessionStorage.
 */

import { describe, expect, it, vi } from 'vitest';
import {
  auditProgressKey,
  emptyAuditProgress,
  readAuditProgress,
  writeAuditProgress,
} from '../auditProgress';
import { isCaseResolved } from '../aiAuditEngine';
import { STORAGE_PREFIX, simulatorConfig } from '../../config/simulatorConfig';
import {
  TEACHER_SESSIONS_KEY,
  clearImportedPayloads,
  readImportedPayloads,
  writeImportedPayloads,
} from '../teacherSessions';
import { createExportPayload } from '../exportSchema';

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

describe('auditProgress · progrés persistent per alumne', () => {
  it('desa i recupera el cas en curs, les seleccions i els superats', () => {
    const store = fakeStorage();
    vi.stubGlobal('window', { localStorage: store });
    const state = {
      index: 1,
      attempts: { 'cas-1': { selected: ['s1'], category: 'normativa', submitted: false } },
      results: { 'cas-1': { passed: true, redLine: false } },
      passedCases: ['cas-1'],
      revs: {},
    };
    writeAuditProgress('A01', state);
    expect(store.map.get(auditProgressKey('A01'))).toBeTruthy();
    expect(readAuditProgress('A01')).toEqual(state);
    expect(auditProgressKey('A01')).toBe(
      `${STORAGE_PREFIX}:audit-progress:${simulatorConfig.id}:A01`
    );
    vi.unstubAllGlobals();
  });

  it('retorna un estat buit si no hi ha res o està corromput', () => {
    const store = fakeStorage();
    vi.stubGlobal('window', { localStorage: store });
    expect(readAuditProgress('A02')).toEqual(emptyAuditProgress());
    store.setItem(auditProgressKey('A02'), '{ no és json');
    expect(readAuditProgress('A02')).toEqual(emptyAuditProgress());
    vi.unstubAllGlobals();
  });

  it('saneja revs: ignora arrays i valors no textuals', () => {
    const store = fakeStorage();
    vi.stubGlobal('window', { localStorage: store });
    store.setItem(
      auditProgressKey('A03'),
      JSON.stringify({ index: 'x', revs: ['no', 'array'] })
    );
    expect(readAuditProgress('A03').revs).toEqual({});
    store.setItem(
      auditProgressKey('A03'),
      JSON.stringify({ revs: { ok: 'abc12345', num: 42, nul: null } })
    );
    expect(readAuditProgress('A03').revs).toEqual({ ok: 'abc12345' });
    vi.unstubAllGlobals();
  });
});

describe('isCaseResolved · Línia Vermella estricta', () => {
  it('sense LV n’hi ha prou amb passed', () => {
    expect(isCaseResolved(false, { passed: true, score: 100 })).toBe(true);
    expect(isCaseResolved(false, { passed: false, score: 50 })).toBe(false);
  });

  it('amb LV activa cal un 100 % (cap reintent parcial no resol el cas)', () => {
    expect(isCaseResolved(true, { passed: false, score: 50 })).toBe(false);
    expect(isCaseResolved(true, { passed: false, score: 80 })).toBe(false);
    expect(isCaseResolved(true, { passed: true, score: 100 })).toBe(true);
    expect(isCaseResolved(true, { passed: true, score: 75 })).toBe(false);
  });
});

describe('teacherSessions · sessions importades a sessionStorage', () => {
  it('desa, valida i esborra els payloads importats del docent', () => {
    const store = fakeStorage();
    vi.stubGlobal('window', { sessionStorage: store });
    const payload = createExportPayload({
      studentId: 'A01',
      exportedAt: '2026-12-01T10:00:00.000Z',
      logs: [
        {
          studentId: 'A01',
          moduleId: 'demo',
          action: 'demo_procedure',
          timestamp: '2026-12-01T10:00:00.000Z',
        },
      ],
    });
    writeImportedPayloads([payload]);
    expect(store.map.has(TEACHER_SESSIONS_KEY)).toBe(true);
    const restored = readImportedPayloads();
    expect(restored).toHaveLength(1);
    expect(restored[0].studentId).toBe('A01');
    clearImportedPayloads();
    expect(readImportedPayloads()).toEqual([]);
    vi.unstubAllGlobals();
  });

  it('ignora contingut corromput', () => {
    const store = fakeStorage();
    vi.stubGlobal('window', { sessionStorage: store });
    store.setItem(TEACHER_SESSIONS_KEY, '{ no és json');
    expect(readImportedPayloads()).toEqual([]);
    vi.unstubAllGlobals();
  });
});
