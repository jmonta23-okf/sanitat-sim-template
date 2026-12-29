import { describe, expect, it } from 'vitest';
import {
  ExportPayloadV1Schema,
  REFLECTION_MAX,
  buildAggregatedCsv,
  createExportPayload,
  csvCell,
  dedupeLogs,
  dedupePayloads,
  mergePayloads,
  meanDurationMs,
  parseCsvLogs,
  parseCsvRows,
  parseExportJson,
  parseExportPayload,
  sanitizeStudentId,
  type ActionLog,
} from '../exportSchema';

const baseLog = (over: Partial<ActionLog> = {}): ActionLog => ({
  studentId: 'A01',
  moduleId: 'demo',
  action: 'demo_check',
  timestamp: '2026-12-01T10:00:00.000Z',
  durationMs: 1500,
  ...over,
});

describe('createExportPayload (v1)', () => {
  it('és anonimitzat per defecte: sense studentAlias i amb anonymized true', () => {
    const payload = createExportPayload({
      studentId: 'a01',
      studentAlias: 'Nom Real',
      logs: [baseLog()],
      exportedAt: '2026-12-01T10:05:00.000Z',
    });

    expect(payload.schemaVersion).toBe(1);
    expect(payload.studentId).toBe('A01');
    expect(payload.anonymized).toBe(true);
    expect('studentAlias' in payload).toBe(false);
    expect(payload.exportedAt).toBe('2026-12-01T10:05:00.000Z');
    expect(payload.logs).toHaveLength(1);
  });

  it('només inclou studentAlias si es desactiva expressament l’anonimització', () => {
    const payload = createExportPayload({
      studentId: 'A02',
      studentAlias: 'Nom Cognom',
      anonymized: false,
      logs: [],
    });
    expect(payload.anonymized).toBe(false);
    expect(payload.studentAlias).toBe('Nom Cognom');
  });

  it('deduplica els logs en construir el payload', () => {
    const payload = createExportPayload({
      studentId: 'A01',
      logs: [baseLog(), baseLog(), baseLog({ action: 'module_complete' })],
    });
    expect(payload.logs).toHaveLength(2);
  });
});

describe('ExportPayloadV1Schema', () => {
  const valid = {
    schemaVersion: 1,
    exportedAt: '2026-12-01T10:00:00.000Z',
    studentId: 'A01',
    logs: [],
  };

  it('accepta una reflexió de fins a 1.000 caràcters', () => {
    const res = ExportPayloadV1Schema.safeParse({
      ...valid,
      reflection: 'x'.repeat(REFLECTION_MAX),
    });
    expect(res.success).toBe(true);
  });

  it('rebutja una reflexió de més de 1.000 caràcters', () => {
    const res = ExportPayloadV1Schema.safeParse({
      ...valid,
      reflection: 'x'.repeat(REFLECTION_MAX + 1),
    });
    expect(res.success).toBe(false);
  });

  it('aplica anonymized=true si no s’informa', () => {
    const res = ExportPayloadV1Schema.safeParse(valid);
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.anonymized).toBe(true);
  });

  it('rebutja schemaVersion incorrecte i codi massa curt', () => {
    expect(ExportPayloadV1Schema.safeParse({ ...valid, schemaVersion: 2 }).success).toBe(false);
    expect(ExportPayloadV1Schema.safeParse({ ...valid, studentId: 'A' }).success).toBe(false);
  });
});

describe('parseExportJson / parseExportPayload', () => {
  it('rebutja fitxers corruptes o que no són objectes', () => {
    expect(parseExportJson('{').ok).toBe(false);
    expect(parseExportJson('[]').ok).toBe(false);
    expect(parseExportPayload(null).ok).toBe(false);
    expect(parseExportPayload('text').ok).toBe(false);
  });

  it('retorna errors llegibles per a un JSON vàlid però invàlid segons l’schema', () => {
    const res = parseExportJson(JSON.stringify({ schemaVersion: 1, studentId: 'A01' }));
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.join(' ')).toContain('exportedAt');
      expect(res.errors.join(' ')).toContain('logs');
    }
  });

  it('accepta un payload v1 complet', () => {
    const payload = createExportPayload({
      studentId: 'B07',
      logs: [baseLog({ studentId: 'B07' })],
      reflection: 'Reflexió de prova',
    });
    const res = parseExportJson(JSON.stringify(payload));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.payload.studentId).toBe('B07');
      expect(res.payload.reflection).toBe('Reflexió de prova');
    }
  });
});

describe('dedupeLogs i dedupePayloads', () => {
  it('dedupeLogs conserva la primera aparició', () => {
    const logs = [baseLog(), baseLog({ durationMs: 999 }), baseLog({ action: 'altra' })];
    const out = dedupeLogs(logs);
    expect(out).toHaveLength(2);
    expect(out[0].durationMs).toBe(1500);
  });

  it('dedupePayloads conserva l’exportació més recent per codi', () => {
    const old = createExportPayload({
      studentId: 'A01',
      logs: [],
      exportedAt: '2026-12-01T10:00:00.000Z',
    });
    const recent = createExportPayload({
      studentId: 'a01',
      logs: [baseLog()],
      exportedAt: '2026-12-02T10:00:00.000Z',
    });
    const out = dedupePayloads([old, recent]);
    expect(out).toHaveLength(1);
    expect(out[0].exportedAt).toBe('2026-12-02T10:00:00.000Z');
  });
});

describe('buildAggregatedCsv', () => {
  it('comença amb BOM UTF-8, fa servir ; i coma decimal', () => {
    const payload = createExportPayload({
      studentId: 'A01',
      logs: [
        baseLog({ durationMs: 1500 }),
        baseLog({ action: 'module_complete', durationMs: 2500, timestamp: '2026-12-01T10:01:00.000Z' }),
      ],
      reflection: 'M’ha costat la segona part',
      exportedAt: '2026-12-01T10:05:00.000Z',
    });

    const csv = buildAggregatedCsv([payload], new Date('2026-12-01T10:10:00.000Z'));

    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('Exportat;2026-12-01T10:10:00.000Z');
    expect(csv).toContain('Alumnes;1');
    expect(csv).toContain('Modul;Etiquetes;Intents;Errors;Precisio_%;Temps_mitja_s');
    expect(csv).toContain('demo;;1;0;100,0;1,5');
    expect(csv).toContain('Codi;Curs;Etiquetes;Intents;Errors;Reintents;Reflexio;Temps_mitja_s');
    expect(csv).not.toContain('NIA');
    expect(csv).toContain('A01;;;1;0;0;M’ha costat la segona part;1,5');
    expect(csv.split('\r\n').length).toBeGreaterThan(5);
  });

  it('amb includeNia=true afegeix la columna NIA (dada identificativa, opt-in)', () => {
    const payload = createExportPayload({
      studentId: 'A01',
      course: '1r curs',
      logs: [baseLog({ durationMs: 1500 })],
    });
    const csv = buildAggregatedCsv([payload], new Date('2026-12-01T10:10:00.000Z'), {
      niaByAlias: { A01: 'NIA-001' },
      includeNia: true,
    });
    expect(csv).toContain('Codi;NIA;Curs;Etiquetes;Intents;Errors;Reintents;Reflexio;Temps_mitja_s');
    expect(csv).toContain('A01;NIA-001;1r curs;;1;0;0;;1,5');
  });

  it('deixa el temps mitjà buit si cap log no porta durationMs', () => {
    const payload = createExportPayload({
      studentId: 'A02',
      logs: [
        {
          studentId: 'A02',
          moduleId: 'demo',
          action: 'demo_check',
          timestamp: '2026-12-01T10:00:00.000Z',
        },
      ],
    });
    const csv = buildAggregatedCsv([payload]);
    expect(csv).toContain('demo;;1;0;100,0;');
    expect(csv).toContain('A02;;;1;0;0;;');
  });
});

describe('utilitats numèriques', () => {
  it('meanDurationMs ignora logs sense durationMs', () => {
    expect(meanDurationMs([baseLog({ durationMs: 1000 }), baseLog({ action: 'b', durationMs: undefined })])).toBe(1000);
    const noDuration = { ...baseLog() };
    delete noDuration.durationMs;
    expect(meanDurationMs([noDuration])).toBeNull();
  });

  it('sanitizeStudentId accepta codis pseudonimitzats i rebutja noms i DNI/NIE', () => {
    expect(sanitizeStudentId(' a01 ')).toBe('A01');
    expect(sanitizeStudentId('hbd01')).toBe('HBD01');
    expect(sanitizeStudentId('G205')).toBe('G205');
    expect(sanitizeStudentId('12345678Z')).toBe('');
    expect(sanitizeStudentId('12345678-Z')).toBe('');
    expect(sanitizeStudentId('X1234567L')).toBe('');
    expect(sanitizeStudentId('Maria.Garcia')).toBe('');
    expect(sanitizeStudentId('Joan Marti')).toBe('');
    expect(sanitizeStudentId('')).toBe('');
  });
});

describe('CSV RFC-4180 quote-aware', () => {
  it('respecta ; i , dins de cometes i desescapa ""', () => {
    const rows = parseCsvRows(
      'a;"b; amb punt i coma";"c, amb coma";"d ""entre cometes"""\r\n1;2;3;4\r\n'
    );
    expect(rows).toEqual([
      ['a', 'b; amb punt i coma', 'c, amb coma', 'd "entre cometes"'],
      ['1', '2', '3', '4'],
    ]);
  });

  it('suporta salts de línia dins d’un camp entre cometes', () => {
    const rows = parseCsvRows('x;"línia 1\nlínia 2";y\n');
    expect(rows[0]).toEqual(['x', 'línia 1\nlínia 2', 'y']);
  });

  it('parseCsvLogs llegeix detalls amb ; i cometes', () => {
    const csv =
      'studentId;moduleId;action;timestamp;details\n' +
      'A01;demo;demo_procedure;2026-12-01T10:00:00.000Z;"ordre:contain;register ""x"""\n';
    const res = parseCsvLogs(csv);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.payloads[0].logs[0].details).toBe('ordre:contain;register "x"');
  });
});

describe('mergePayloads · col·lisions del mateix codi', () => {
  it('fusiona logs de dos fitxers del mateix alumne sense perdre’n cap i marca l’origen', () => {
    const first = createExportPayload({
      studentId: 'A01',
      exportedAt: '2026-12-01T10:00:00.000Z',
      logs: [baseLog({ durationMs: 1000 })],
    });
    const second = createExportPayload({
      studentId: 'A01',
      exportedAt: '2026-12-01T11:00:00.000Z',
      logs: [
        baseLog({ durationMs: 1000 }),
        baseLog({ action: 'demo_procedure', timestamp: '2026-12-01T10:30:00.000Z' }),
      ],
    });
    const merged = mergePayloads([first, second]);
    expect(merged.payloads).toHaveLength(1);
    expect(merged.payloads[0].logs).toHaveLength(2);
    expect(merged.payloads[0].logs.every((l) => l.origin)).toBe(true);
    expect(merged.payloads[0].logs.map((l) => l.origin)).toContain('2026-12-01T11:00:00.000Z');
    expect(merged.collisions).toHaveLength(1);
    expect(merged.collisions[0].studentId).toBe('A01');
    expect(merged.collisions[0].sources).toEqual([
      '2026-12-01T10:00:00.000Z',
      '2026-12-01T11:00:00.000Z',
    ]);
    expect(merged.collisions[0].addedLogs).toBe(1);
  });
});

describe('precisió amb 0 intents i etiquetes curriculars al CSV', () => {
  it('escriu — quan un mòdul no té intents avaluables (mai 0,0 %)', () => {
    const payload = createExportPayload({
      studentId: 'A09',
      logs: [
        baseLog({
          studentId: 'A09',
          action: 'module_complete',
          timestamp: '2026-12-01T10:00:00.000Z',
        }),
      ],
    });
    const csv = buildAggregatedCsv([payload]);
    expect(csv).toContain('demo;;0;0;—;');
    expect(csv).not.toContain('0,0 %');
  });

  it('afegeix la columna Etiquetes amb els curriculumTags dels logs', () => {
    const payload = createExportPayload({
      studentId: 'A01',
      logs: [
        baseLog({ curriculumTags: ['RA1'], durationMs: 1000 }),
        baseLog({
          action: 'demo_procedure',
          curriculumTags: ['RA1', 'RA2'],
          timestamp: '2026-12-01T10:30:00.000Z',
        }),
      ],
    });
    const csv = buildAggregatedCsv([payload]);
    expect(csv).toContain('demo;RA1 RA2;2;0;100,0;');
    expect(csv).toContain('A01;;RA1 RA2;2;0;0;;');
  });
});


describe('M10 · parseCsvLogs determinista i col·lisió només amb logs nous', () => {
  it('exportedAt surt del timestamp més recent dels logs (no del rellotge)', () => {
    const csv = [
      'studentId;moduleId;action;timestamp;durationMs;isError;details',
      'a01;demo;demo_check;2026-12-01T09:00:00.000Z;1200;false;primer',
      'a01;demo;demo_procedure;2026-12-01T10:30:00.000Z;1500;false;segon',
    ].join('\n');
    const res1 = parseCsvLogs(csv);
    const res2 = parseCsvLogs(csv);
    expect(res1.ok).toBe(true);
    if (!res1.ok || !res2.ok) return;
    expect(res1.payloads[0].exportedAt).toBe('2026-12-01T10:30:00.000Z');
    expect(res1.payloads[0]).toEqual(res2.payloads[0]);
  });

  it('re-importar el mateix fitxer (addedLogs 0) no marca col·lisió', () => {
    const payload = createExportPayload({
      studentId: 'A01',
      exportedAt: '2026-12-01T10:00:00.000Z',
      logs: [baseLog({ durationMs: 1000 })],
    });
    const merged = mergePayloads([payload, { ...payload, exportedAt: '2026-12-01T11:00:00.000Z' }]);
    expect(merged.payloads).toHaveLength(1);
    expect(merged.collisions).toHaveLength(0);
  });
});


describe('P1 · csvCell neutralitza fórmules amb espais o salts inicials', () => {
  it('neutralitza "\n=1+1" i " =1+1"', () => {
    expect(csvCell('\n=1+1')).toBe(`"'\n=1+1"`);
    expect(csvCell(' =1+1')).toBe("' =1+1");
    expect(csvCell('\t+SUM(A1)')).toBe("'\t+SUM(A1)");
    expect(csvCell('  @foo')).toBe("'  @foo");
  });

  it('parseExportPayload avisa d’un studentId sospitós però accepta ANONIM sense avís', () => {
    const suspicious = createExportPayload({
      studentId: 'A01',
      logs: [baseLog()],
      exportedAt: '2026-12-01T10:05:00.000Z',
    });
    const withBad = parseExportPayload({ ...suspicious, studentId: 'Maria.Garcia' });
    expect(withBad.ok).toBe(true);
    if (withBad.ok) expect(withBad.warnings.join(' ')).toContain('Maria.Garcia');

    const anon = parseExportPayload({ ...suspicious, studentId: 'ANONIM' });
    expect(anon.ok).toBe(true);
    if (anon.ok) expect(anon.warnings).toEqual([]);
  });
});
