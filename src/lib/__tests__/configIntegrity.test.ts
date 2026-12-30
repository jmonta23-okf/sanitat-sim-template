import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { simulatorConfig } from '../../config/simulatorConfig';
import { curriculumLabelsFor, validateSimulatorConfig } from '../curriculum';
import type { SimulatorConfig } from '../../types/simulator';
import { buildAnkiTsv } from '../glossaryAnki';
import { createExportPayload } from '../exportSchema';
import { isIsoDate, trustStatus } from '../okfGovernance';

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const SCAN_EXTENSIONS = new Set(['.ts', '.tsx', '.css', '.json', '.html', '.svg']);

function collectFiles(dir: string, skipTests: boolean): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === 'coverage') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (skipTests && entry === '__tests__') continue;
      out.push(...collectFiles(full, skipTests));
    } else if (SCAN_EXTENSIONS.has(extname(entry))) {
      out.push(full);
    }
  }
  return out;
}

/** Recursos externs o rastres que no poden quedar-se a la plantilla. */
const FORBIDDEN: { token: string; label: string; caseInsensitive?: boolean }[] = [
  { token: 'xtec', label: 'domini escolar', caseInsensitive: true },
  { token: '192.168.', label: 'IP privada' },
  { token: 'fonts.googleapis.com', label: 'Google Fonts externes', caseInsensitive: true },
  { token: 'fonts.gstatic.com', label: 'Google Fonts externes', caseInsensitive: true },
];

describe('configIntegrity: cap rastre extern ni IP privada', () => {
  const files = [
    ...collectFiles(join(ROOT, 'src'), true),
    ...collectFiles(join(ROOT, 'public'), false),
    join(ROOT, 'index.html'),
    join(ROOT, 'vite.config.ts'),
    join(ROOT, 'package.json'),
  ];

  it('hi ha fitxers per escanejar', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  for (const { token, label, caseInsensitive } of FORBIDDEN) {
    it(`0 aparicions de «${token}» (${label})`, () => {
      const needle = caseInsensitive ? token.toLowerCase() : token;
      const hits = files.filter((file) => {
        const text = readFileSync(file, 'utf8');
        const haystack = caseInsensitive ? text.toLowerCase() : text;
        return haystack.includes(needle);
      });
      expect(hits).toEqual([]);
    });
  }

  it('cap fitxer de codi no conté IPs privades de xarxa local', () => {
    const sources = collectFiles(join(ROOT, 'src'), true).map((f) => readFileSync(f, 'utf8'));
    const joined = sources.join('\n');
    expect(joined).not.toMatch(/192\.168\.\d+\.\d+/);
    expect(joined).not.toMatch(/fonts\.googleapis\.com/);
    expect(joined).not.toMatch(/fonts\.gstatic\.com/);
  });
});

describe('configIntegrity: invariants estructurals de simulatorConfig', () => {
  it('la configuració actual compleix tots els invariants', () => {
    expect(validateSimulatorConfig(simulatorConfig)).toEqual([]);
  });

  it('identitat amb camps no buits i format coherent', () => {
    for (const key of ['id', 'name', 'shortName', 'version', 'cycle', 'cycleCode'] as const) {
      expect(simulatorConfig[key].trim().length).toBeGreaterThan(0);
    }
    expect(simulatorConfig.id).toMatch(/^[a-z0-9-]+$/);
    expect(simulatorConfig.repoUrl.startsWith('https://')).toBe(true);
    expect(simulatorConfig.demoUrl.startsWith('https://')).toBe(true);
  });

  it('dates ISO reals', () => {
    expect(isIsoDate(simulatorConfig.dataReferenceDate)).toBe(true);
  });

  it('mòduls amb id, ruta i rols vàlids i sense ids repetits', () => {
    expect(simulatorConfig.modules.length).toBeGreaterThan(0);
    const ids = simulatorConfig.modules.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const mod of simulatorConfig.modules) {
      expect(mod.id.length).toBeGreaterThan(0);
      expect(mod.route.startsWith('/')).toBe(true);
      expect(mod.allowedRoles.length).toBeGreaterThan(0);
      expect(Array.isArray(mod.raTags)).toBe(true);
    }
  });

  it('glossari i referències no buits i amb esquema vàlid', () => {
    expect(simulatorConfig.glossaryTerms.length).toBeGreaterThan(0);
    for (const term of simulatorConfig.glossaryTerms) {
      expect(term.ca.length).toBeGreaterThan(1);
      expect(term.definition.length).toBeGreaterThan(20);
    }
    expect(simulatorConfig.sampleReferences.length).toBeGreaterThan(0);
    for (const ref of simulatorConfig.sampleReferences) {
      expect(ref.id.length).toBeGreaterThan(0);
      expect(ref.title.length).toBeGreaterThan(5);
      expect(ref.url?.startsWith('https://')).toBe(true);
    }
  });

  it('el marc curricular és LOE o LOGSE i té etiquetes', () => {
    expect(['LOE', 'LOGSE']).toContain(simulatorConfig.curriculumFramework);
    for (const framework of ['LOE', 'LOGSE'] as const) {
      const labels = curriculumLabelsFor(framework);
      expect(labels.unit.length).toBeGreaterThan(0);
      expect(labels.outcome.length).toBeGreaterThan(0);
      expect(labels.criteria.length).toBeGreaterThan(0);
    }
  });
});

describe('configIntegrity: UI visible de l’alumne sense sigles internes', () => {
  const footer = readFileSync(join(ROOT, 'src/components/shared/LicenseFooter.tsx'), 'utf8');
  const debrief = readFileSync(join(ROOT, 'src/components/shared/StudentDebrief.tsx'), 'utf8');

  it('el peu visible no mostra OIA, MIAE ni OKF (ho deixa per a NOTICE/docs/modal)', () => {
    expect(footer).not.toContain('OIA-');
    expect(footer).not.toContain('MIAE');
    expect(footer).not.toContain('OKF');
    expect(footer).toContain('suport d’IA sota supervisió humana');
    expect(footer).toContain('no incorpora cap sistema d’IA en temps d’execució');
  });

  it('la UI d’exportació parla de pseudonimització (codi/àlies), no d’anonimat', () => {
    expect(debrief.toLowerCase()).toContain('pseudonimitzat');
    expect(debrief.toLowerCase()).not.toContain('anonimitzat');
  });
});

describe('configIntegrity: package.json', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
    name: string;
    version: string;
    license: string;
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
    scripts: Record<string, string>;
  };

  it('llicència GPL-3.0-only i versió semàntica', () => {
    expect(pkg.license).toBe('GPL-3.0-only');
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/);
  });

  it('sense react-hook-form, three ni bindings de plataforma a dependencies', () => {
    const deps = Object.keys(pkg.dependencies);
    expect(deps).not.toContain('react-hook-form');
    expect(deps).not.toContain('three');
    expect(deps.some((d) => d.startsWith('@rolldown/binding'))).toBe(false);
    expect(deps.some((d) => d.startsWith('@rollup/rollup'))).toBe(false);
  });

  it('stack esperat present', () => {
    for (const dep of ['react', 'react-dom', 'dexie', 'zustand', 'zod', 'recharts', 'lucide-react']) {
      expect(pkg.dependencies[dep]).toBeTruthy();
    }
    for (const dep of ['vite', 'typescript', 'tailwindcss', '@tailwindcss/vite', 'vitest', 'eslint']) {
      expect(pkg.devDependencies[dep]).toBeTruthy();
    }
    expect(pkg.scripts.build).toBe('tsc -b && vite build');
  });
});

describe('configIntegrity: un simulador derivat fictici funciona igual', () => {
  const alt: SimulatorConfig = {
    id: 'tes-sim',
    name: 'TES-SIM · Cicle fictici',
    shortName: 'TES-SIM',
    version: '0.1.0',
    cycle: 'Cicle formatiu fictici',
    cycleCode: 'TES',
    legalFramework: 'Marc legal fictici',
    normativeReference: 'Norma de referència fictícia',
    dataReferenceDate: '2027-01-15',
    repoUrl: 'https://github.com/exemple/tes-sim',
    demoUrl: 'https://tes-sim.example.org',
    okfNodeId: 'TES-SIM-01',
    modules: [
      {
        id: 'm1',
        label: 'Mòdul 1',
        description: 'Mòdul de prova del derivat',
        route: '/m1',
        allowedRoles: ['student_year1'],
        raTags: ['RA1'],
      },
    ],
    glossaryTerms: [
      { ca: 'Terme de prova', definition: 'Definició prou llarga del terme de prova.' },
    ],
    sampleReferences: [
      {
        id: 'ref1',
        title: 'Referència oficial fictícia',
        publisher: 'Organisme fictici',
        year: '2027',
        url: 'https://example.org/ref1',
      },
    ],
    defaultTeacherPinFallback: '9876',
    curriculumFramework: 'LOE',
  };

  it('valida sense errors i admet un PIN diferent', () => {
    expect(validateSimulatorConfig(alt)).toEqual([]);
    expect(alt.defaultTeacherPinFallback).toBe('9876');
  });

  it('els helpers i esquemes funcionen amb el derivat', () => {
    const tsv = buildAnkiTsv(alt.glossaryTerms);
    expect(tsv.charCodeAt(0)).toBe(0xfeff);
    expect(tsv).toContain('Terme de prova');

    const payload = createExportPayload({
      studentId: 'B01',
      logs: [],
      simulator: { id: alt.id, version: alt.version },
    });
    expect(payload.simulator).toEqual({ id: 'tes-sim', version: '0.1.0' });

    const prov = {
      generated: { by: 'process:template-init', at: '2027-01-15' },
      staleAfter: '2027-06-30',
      sources: alt.sampleReferences,
    };
    expect(trustStatus(prov, '2027-01-15')).toBe('unverified');
    expect(curriculumLabelsFor('LOGSE')).toEqual({ unit: 'Crèdit', outcome: 'OT', criteria: 'IA' });
  });

  it('detecta configuracions trencades', () => {
    const broken: SimulatorConfig = {
      ...alt,
      id: 'Amb Espais',
      dataReferenceDate: '15/01/2027',
      demoUrl: 'http://insegur.example.org',
      defaultTeacherPinFallback: '1',
    };
    expect(validateSimulatorConfig(broken).length).toBeGreaterThanOrEqual(4);
  });
});
