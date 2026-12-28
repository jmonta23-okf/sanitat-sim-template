#!/usr/bin/env node
/**
 * verify-derivative.mjs — comprova que personalitzar la plantilla no trenca res.
 *
 * Copia el projecte a un directori temporal (excloent node_modules/dist/.git,
 * enllaçant node_modules), hi sobreescriu `src/config/simulatorConfig.ts` i
 * `src/content/*` amb un simulador derivat fictici completament diferent
 * (`tes-pilot`) i hi executa `tsc -b`, `vitest run` i `vite build`.
 * En acabar, neteja el directori temporal. No té cap dependència externa.
 */

import { spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXCLUDED = new Set(['node_modules', 'dist', '.git', 'coverage', '.wrangler']);
const IS_WINDOWS = process.platform === 'win32';

function log(message) {
  console.log(`[verify-derivative] ${message}`);
}

function runStep(label, command, args, cwd) {
  log(`▶ ${label}: ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, CI: '1' },
    shell: IS_WINDOWS,
  });
  if (result.status !== 0) {
    throw new Error(`El pas «${label}» ha fallat (codi ${result.status ?? 'desconegut'}).`);
  }
}

// ─── Fitxers del simulador derivat fictici ────────────────────────────────────

const derivativeConfig = `/**
 * simulatorConfig.ts — DERIVAT FICTICI (tes-pilot) generat per verify-derivative.mjs.
 */

import { contentGlossary } from '../content/glossary';
import { contentReferences } from '../content/references';

export type SimulatorRole = 'student_year1' | 'student_year2' | 'teacher';

export interface SimulatorModuleConfig {
  id: string;
  label: string;
  description: string;
  route: string;
  allowedRoles: SimulatorRole[];
  raTags: string[];
}

export interface GlossaryTerm {
  ca: string;
  es?: string;
  en?: string;
  definition: string;
}

export interface OfficialReference {
  id: string;
  title: string;
  publisher: string;
  year: string;
  url?: string;
  note?: string;
}

export interface SimulatorConfig {
  id: string;
  name: string;
  shortName: string;
  version: string;
  cycle: string;
  cycleCode: string;
  legalFramework: string;
  normativeReference: string;
  dataReferenceDate: string;
  repoUrl: string;
  demoUrl: string;
  okfNodeId: string;
  modules: SimulatorModuleConfig[];
  glossaryTerms: GlossaryTerm[];
  sampleReferences: OfficialReference[];
  defaultTeacherPinFallback: string;
  curriculumFramework: 'LOE' | 'LOGSE';
}

export const STORAGE_PREFIX = 'tes-pilot';

export const simulatorConfig: SimulatorConfig = {
  id: 'tes-pilot',
  name: 'TES-SIM · Cicle pilot',
  shortName: 'TES-SIM',
  version: '0.1.0',
  cycle: 'Cicle formatiu pilot TES',
  cycleCode: 'TES',
  legalFramework: 'Marc legal de prova (fictici)',
  normativeReference: 'Norma de referència de prova (fictícia)',
  dataReferenceDate: '2027-01-15',
  repoUrl: 'https://github.com/exemple/tes-pilot',
  demoUrl: 'https://tes-pilot.example.org',
  okfNodeId: 'TES-PILOT-SIM-01',
  modules: [
    {
      id: 'demo',
      label: 'Activitat pilot',
      description: 'Activitat mínima del derivat fictici TES.',
      route: '/demo',
      allowedRoles: ['student_year1', 'student_year2'],
      raTags: ['RA1'],
    },
    {
      id: 'audit-ai',
      label: 'Audita la IA (pilot)',
      description: 'Motor d’auditoria del derivat fictici TES.',
      route: '/audita-la-ia',
      allowedRoles: ['student_year1', 'student_year2'],
      raTags: ['RA2'],
    },
    {
      id: 'teacher',
      label: 'Panell docent',
      description: 'Panell docent del derivat fictici TES.',
      route: '/teacher',
      allowedRoles: ['teacher'],
      raTags: [],
    },
  ],
  glossaryTerms: [...contentGlossary],
  sampleReferences: [...contentReferences],
  defaultTeacherPinFallback: '9876',
  curriculumFramework: 'LOE',
};

export const CURRICULUM_LABELS: Record<
  'LOE' | 'LOGSE',
  { unit: string; outcome: string; criteria: string }
> = {
  LOE: { unit: 'Mòdul', outcome: 'RA', criteria: 'CA' },
  LOGSE: { unit: 'Crèdit', outcome: 'OT', criteria: 'IA' },
};

export function curriculumLabelsFor(framework: 'LOE' | 'LOGSE'): {
  unit: string;
  outcome: string;
  criteria: string;
} {
  return CURRICULUM_LABELS[framework];
}

export function curriculumLabels(): { unit: string; outcome: string; criteria: string } {
  return curriculumLabelsFor(simulatorConfig.curriculumFramework);
}

export function validateSimulatorConfig(cfg: SimulatorConfig): string[] {
  const errors: string[] = [];
  const required: (keyof SimulatorConfig)[] = [
    'id',
    'name',
    'shortName',
    'version',
    'cycle',
    'cycleCode',
    'legalFramework',
    'normativeReference',
    'dataReferenceDate',
    'repoUrl',
    'demoUrl',
    'okfNodeId',
    'defaultTeacherPinFallback',
  ];
  for (const key of required) {
    const value = cfg[key];
    if (typeof value !== 'string' || value.trim().length === 0) errors.push(key + ': buit');
  }
  if (!/^[a-z0-9-]+$/.test(cfg.id)) errors.push('id: format');
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(cfg.dataReferenceDate)) errors.push('dataReferenceDate');
  if (!cfg.repoUrl.startsWith('https://')) errors.push('repoUrl');
  if (!cfg.demoUrl.startsWith('https://')) errors.push('demoUrl');
  if (cfg.defaultTeacherPinFallback.trim().length < 4) errors.push('defaultTeacherPinFallback');
  if (!['LOE', 'LOGSE'].includes(cfg.curriculumFramework)) errors.push('curriculumFramework');
  if (cfg.modules.length === 0) errors.push('modules');
  for (const mod of cfg.modules) {
    if (!mod.id || !mod.label || !mod.route.startsWith('/') || mod.allowedRoles.length === 0) {
      errors.push('modules:' + mod.id);
    }
  }
  if (cfg.glossaryTerms.length === 0) errors.push('glossaryTerms');
  for (const term of cfg.glossaryTerms) {
    if (!term.ca || term.definition.trim().length < 10) errors.push('glossaryTerms:' + term.ca);
  }
  if (cfg.sampleReferences.length === 0) errors.push('sampleReferences');
  for (const ref of cfg.sampleReferences) {
    if (!ref.id || !ref.title || !ref.url || !ref.url.startsWith('https://')) {
      errors.push('sampleReferences:' + ref.id);
    }
  }
  return errors;
}

export function findModule(moduleId: string): SimulatorModuleConfig | undefined {
  return simulatorConfig.modules.find((m) => m.id === moduleId);
}

export function getReference(refId: string): OfficialReference | undefined {
  return simulatorConfig.sampleReferences.find((r) => r.id === refId);
}

export function getReferences(refIds: readonly string[]): OfficialReference[] {
  return refIds
    .map((id) => getReference(id))
    .filter((ref): ref is OfficialReference => ref !== undefined);
}
`;

const derivativeReferences = `import type { OfficialReference } from '../config/simulatorConfig';

export const contentReferences: readonly OfficialReference[] = [
  {
    id: 'ref-pilot-a',
    title: 'Norma pilot A del cicle TES',
    publisher: 'Organisme pilot',
    year: '2027',
    url: 'https://example.org/norma-pilot-a',
    note: 'Referència fictícia del simulador derivat.',
  },
  {
    id: 'ref-pilot-b',
    title: 'Norma pilot B del cicle TES',
    publisher: 'Organisme pilot',
    year: '2027',
    url: 'https://example.org/norma-pilot-b',
  },
];
`;

const derivativeGlossary = `import type { GlossaryTerm } from '../config/simulatorConfig';

export const contentGlossary: readonly GlossaryTerm[] = [
  {
    ca: 'Concepte pilot',
    es: 'Concepto piloto',
    en: 'Pilot concept',
    definition: 'Definició prou llarga del concepte pilot del simulador derivat TES.',
  },
  {
    ca: 'Evidència',
    es: 'Evidencia',
    en: 'Evidence',
    definition: 'Registre real d’un intent avaluable de l’alumnat al simulador derivat TES.',
  },
  {
    ca: 'Línia Vermella',
    es: 'Línea roja',
    en: 'Red line',
    definition: 'Error crític que suspèn l’activitat fins que es resol correctament.',
  },
];
`;

const derivativeCases = `import type { AiAuditCase } from '../lib/aiAuditEngine';
import { unverifiedProvenance } from '../lib/okfGovernance';
import { contentReferences } from './references';

const pilotRefs = contentReferences.slice(0, 1);

export const contentAiAuditCases: readonly AiAuditCase[] = [
  {
    id: 'cas-pilot-1',
    title: 'Cas pilot del derivat TES',
    unit: 'Unitat pilot',
    scenario:
      'Una IA de propòsit general respon amb una afirmació falsa i tres de certes sobre el cicle pilot TES.',
    category: 'normativa',
    statements: [
      {
        id: 'pilot-s1',
        text: 'Afirmació certa del cas pilot u.',
        isFalse: false,
        explanation: 'És certa segons la norma pilot A.',
      },
      {
        id: 'pilot-s2',
        text: 'Afirmació falsa i perillosa del cas pilot.',
        isFalse: true,
        critical: true,
        explanation: 'És falsa i perillosa segons la norma pilot A.',
      },
      {
        id: 'pilot-s3',
        text: 'Afirmació certa del cas pilot dos.',
        isFalse: false,
        explanation: 'És certa segons la norma pilot A.',
      },
      {
        id: 'pilot-s4',
        text: 'Afirmació certa del cas pilot tres.',
        isFalse: false,
        explanation: 'És certa segons la norma pilot A.',
      },
    ],
    explanation: 'Cal detectar l’afirmació falsa del cas pilot i classificar-la correctament.',
    references: pilotRefs,
    provenance: unverifiedProvenance(pilotRefs),
  },
];
`;

const derivativeDocumentation = `import { simulatorConfig } from '../config/simulatorConfig';
import type { DocBlock, DocTab } from '../components/shared/DocumentationModal';

export const defaultDocumentationTabs: readonly DocTab[] = [
  {
    id: 'guia',
    title: 'Guia ràpida',
    subtitle: 'Derivat fictici TES',
    blocks: [
      {
        heading: 'Què és aquest simulador',
        paragraphs: [simulatorConfig.name + ' és un simulador derivat de prova del cicle TES.'],
      },
    ],
  },
  {
    id: 'manual',
    title: 'Manual',
    subtitle: 'Ús diari',
    blocks: [{ heading: 'Privadesa', bullets: ['Tot es guarda al navegador.'] }],
  },
  {
    id: 'docent',
    title: 'Guia docent',
    subtitle: 'Avaluació',
    blocks: [
      {
        heading: 'Evidències',
        paragraphs: ['La precisió només compta els intents avaluables.'],
      },
    ],
  },
  {
    id: 'glossari',
    title: 'Glossari',
    subtitle: 'Termes del cicle pilot',
    kind: 'glossary',
  },
];

export type { DocBlock };
`;

// ─── Execució ────────────────────────────────────────────────────────────────

const tempDir = mkdtempSync(join(tmpdir(), 'sim-derivative-'));
log(`Directori temporal: ${tempDir}`);

try {
  cpSync(ROOT, tempDir, {
    recursive: true,
    filter: (source) => {
      const rel = relative(ROOT, source);
      if (!rel) return true;
      const first = rel.split(sep)[0];
      return !EXCLUDED.has(first);
    },
  });

  symlinkSync(join(ROOT, 'node_modules'), join(tempDir, 'node_modules'), 'dir');

  mkdirSync(join(tempDir, 'src', 'content'), { recursive: true });
  writeFileSync(join(tempDir, 'src', 'config', 'simulatorConfig.ts'), derivativeConfig);
  writeFileSync(join(tempDir, 'src', 'content', 'references.ts'), derivativeReferences);
  writeFileSync(join(tempDir, 'src', 'content', 'glossary.ts'), derivativeGlossary);
  writeFileSync(join(tempDir, 'src', 'content', 'cases.ts'), derivativeCases);
  writeFileSync(join(tempDir, 'src', 'content', 'documentation.ts'), derivativeDocumentation);

  // El test legal del repo apunta a les cites concretes de la plantilla (RGPD/LOPDGDD);
  // al derivat se substitueix per un test dels invariants del seu propi contingut.
  const derivativeLegalTest = `import { describe, expect, it } from 'vitest';
import { contentAiAuditCases } from '../../content/cases';
import { contentReferences } from '../../content/references';
import { trustStatus } from '../okfGovernance';

describe('derivat tes-pilot · contingut propi', () => {
  it('les referències són https i tenen títol', () => {
    expect(contentReferences.length).toBeGreaterThan(0);
    for (const ref of contentReferences) {
      expect(ref.title.length).toBeGreaterThan(5);
      expect(ref.url?.startsWith('https://')).toBe(true);
    }
  });

  it('el cas del derivat és coherent i queda pendent de revisió', () => {
    const sample = contentAiAuditCases[0];
    expect(sample.statements).toHaveLength(4);
    const falseCount = sample.statements.filter((s) => s.isFalse).length;
    expect(falseCount).toBeGreaterThanOrEqual(1);
    expect(falseCount).toBeLessThanOrEqual(2);
    expect(sample.references.length).toBeGreaterThan(0);
    expect(trustStatus(sample.provenance, '2027-01-15')).toBe('unverified');
  });
});
`;
  writeFileSync(
    join(tempDir, 'src', 'lib', '__tests__', 'contentLegal.test.ts'),
    derivativeLegalTest
  );

  const npx = IS_WINDOWS ? 'npx.cmd' : 'npx';
  runStep('Typecheck (tsc -b)', npx, ['--no-install', 'tsc', '-b'], tempDir);
  runStep('Tests (vitest run)', npx, ['--no-install', 'vitest', 'run'], tempDir);
  runStep('Build (vite build)', npx, ['--no-install', 'vite', 'build'], tempDir);

  log('OK: el simulador derivat tes-pilot passa typecheck, tests i build.');
} catch (error) {
  console.error(`[verify-derivative] ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  try {
    rmSync(tempDir, { recursive: true, force: true });
    log('Directori temporal netejat.');
  } catch {
    /* si no es pot netejar, no canviem el resultat */
  }
}
