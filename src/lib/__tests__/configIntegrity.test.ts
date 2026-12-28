import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { curriculumLabels, simulatorConfig } from '../../config/simulatorConfig';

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

/** Rastres que NO poden quedar-se a la plantilla (vegeu el README). */
const FORBIDDEN: { token: string; label: string; caseInsensitive?: boolean }[] = [
  { token: 'FARMA', label: 'restes del simulador de farmàcia' },
  { token: 'ODONTO', label: 'restes del simulador d’odontologia' },
  { token: 'SIS-DAS', label: 'restes del simulador SIS-DAS' },
  { token: 'xtec', label: 'domini xtec', caseInsensitive: true },
  { token: '192.168.', label: 'IP interna' },
  { token: 'fonts.googleapis.com', label: 'Google Fonts externes', caseInsensitive: true },
  { token: 'jmonta23-pixel', label: 'usuari antic de GitHub', caseInsensitive: true },
  { token: '@rolldown/binding', label: 'binding de plataforma' },
  { token: 'TCAI', label: 'restes d’un simulador derivat' },
  { token: 'Decret 203/1997', label: 'normativa LOGSE específica' },
  { token: 'Decret 27/1999', label: 'normativa específica de residus' },
  { token: 'Odontograma', label: 'contingut específic odontològic', caseInsensitive: true },
  { token: 'Spaulding', label: 'contingut específic d’esterilització', caseInsensitive: true },
];

describe('configIntegrity: cap resta dels simuladors anteriors', () => {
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

  it('cap fitxer de codi conté Google Fonts ni IPs internes', () => {
    const sources = collectFiles(join(ROOT, 'src'), true).map((f) => readFileSync(f, 'utf8'));
    const joined = sources.join('\n');
    expect(joined).not.toMatch(/fonts\.googleapis\.com/);
    expect(joined).not.toMatch(/fonts\.gstatic\.com/);
    expect(joined).not.toMatch(/192\.168\.\d+\.\d+/);
  });
});

describe('configIntegrity: simulatorConfig', () => {
  it('identitat bàsica completa', () => {
    expect(simulatorConfig.id).toBe('sanitat-sim-template');
    expect(simulatorConfig.version).toBe('1.1.0');
    expect(simulatorConfig.okfNodeId.endsWith('-SIM-01')).toBe(true);
    expect(simulatorConfig.dataReferenceDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(simulatorConfig.repoUrl.startsWith('https://github.com/')).toBe(true);
    expect(simulatorConfig.demoUrl.startsWith('https://')).toBe(true);
  });

  it('mòduls amb id, ruta i rols', () => {
    expect(simulatorConfig.modules.length).toBeGreaterThanOrEqual(2);
    for (const mod of simulatorConfig.modules) {
      expect(mod.id.length).toBeGreaterThan(0);
      expect(mod.route.startsWith('/')).toBe(true);
      expect(mod.allowedRoles.length).toBeGreaterThan(0);
      expect(Array.isArray(mod.raTags)).toBe(true);
    }
    expect(simulatorConfig.modules.some((m) => m.id === 'demo')).toBe(true);
  });

  it('glossari mínim de 3 termes amb definició', () => {
    expect(simulatorConfig.glossaryTerms).toHaveLength(3);
    for (const term of simulatorConfig.glossaryTerms) {
      expect(term.ca.length).toBeGreaterThan(1);
      expect(term.definition.length).toBeGreaterThan(20);
    }
  });

  it('1–2 referències oficials amb URL https', () => {
    expect(simulatorConfig.sampleReferences.length).toBeGreaterThanOrEqual(1);
    expect(simulatorConfig.sampleReferences.length).toBeLessThanOrEqual(2);
    for (const ref of simulatorConfig.sampleReferences) {
      expect(ref.url.startsWith('https://')).toBe(true);
      expect(ref.title.length).toBeGreaterThan(5);
    }
  });

  it('PIN docent per defecte 1234', () => {
    expect(simulatorConfig.defaultTeacherPinFallback).toBe('1234');
  });

  it('el marc curricular és configurable (LOE o LOGSE)', () => {
    expect(['LOE', 'LOGSE']).toContain(simulatorConfig.curriculumFramework);
    const labels = curriculumLabels();
    expect(labels.unit.length).toBeGreaterThan(0);
    expect(labels.outcome.length).toBeGreaterThan(0);
    expect(labels.criteria.length).toBeGreaterThan(0);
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

  it('metadades i llicència GPL-3.0-only', () => {
    expect(pkg.name).toBe('sanitat-sim-template');
    expect(pkg.version).toBe('1.1.0');
    expect(pkg.license).toBe('GPL-3.0-only');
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
