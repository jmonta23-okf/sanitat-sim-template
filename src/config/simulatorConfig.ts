/**
 * simulatorConfig.ts — configuració del simulador (identitat, marc
 * curricular, mòduls i PIN docent per defecte).
 *
 * Els CONTINGUTS (casos, glossari, referències i documentació) viuen a
 * `src/content/`, desacoblats d'aquest fitxer. Un docent desenvolupador
 * adapta el simulador editant `simulatorConfig.ts` i `src/content/`; un
 * company docent no toca codi: importa/exporta un fitxer JSON de casos des
 * del panell docent.
 */

import { contentGlossary } from '../content/glossary';
import { contentReferences } from '../content/references';

export type SimulatorRole = 'student_year1' | 'student_year2' | 'teacher';

export interface SimulatorModuleConfig {
  /** Identificador curt i estable (sense accents ni espais). */
  id: string;
  /** Nom visible a la interfície. */
  label: string;
  /** Una frase que explica què s'hi treballa. */
  description: string;
  /** Ruta lògica de la vista (p. ex. `/demo`). */
  route: string;
  /** Rols que poden obrir el mòdul. */
  allowedRoles: SimulatorRole[];
  /** Etiquetes del marc curricular (RA1, OT1…). */
  raTags: string[];
}

export interface GlossaryTerm {
  /** Terme en català (obligatori). */
  ca: string;
  /** Equivalents opcionals en castellà i anglès. */
  es?: string;
  en?: string;
  /** Definició breu i autosuficient. */
  definition: string;
}

export interface OfficialReference {
  id: string;
  title: string;
  publisher: string;
  year: string;
  /** URL oficial (https). Pot quedar buida en fonts pròpies importades pel docent. */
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
  /**
   * Marc curricular del cicle: 'LOE' (MP / RA / CA) o 'LOGSE' (Crèdits / OT / IA).
   * La resta de la plantilla és agnòstica: només cal triar-lo aquí i etiquetar
   * els `raTags` dels mòduls segons el marc (vegeu docs/adr/0002).
   */
  curriculumFramework: 'LOE' | 'LOGSE';
}

/** Claus d'emmagatzematge local (poden quedar igual o prefixar-se amb l'`id`). */
export const STORAGE_PREFIX = 'sanitat-sim';

export const simulatorConfig: SimulatorConfig = {
  id: 'sanitat-sim-template',
  name: 'Sanitat-SIM Template',
  shortName: 'Sanitat-SIM',
  version: '1.2.1',
  cycle: 'Cicle formatiu d’exemple de la família sanitària',
  cycleCode: 'SIM-EXEMPLE',
  legalFramework:
    'LO 3/2022, de 31 de març, d’ordenació i integració de la Formació Professional',
  normativeReference:
    'RD 659/2023, de 18 de juliol, pel qual es desplega l’ordenació del Sistema de Formació Professional',
  dataReferenceDate: '2026-12-01',
  repoUrl: 'https://github.com/jmonta23-okf/sanitat-sim-template',
  demoUrl: 'https://sanitat-sim-template.jmonta23.workers.dev',
  okfNodeId: '<CICLE>-SIM-01',
  modules: [
    {
      id: 'demo',
      label: 'Activitat d’exemple',
      description:
        'Mòdul mínim per provar el flux complet: acció de l’alumne, registre local, resum i exportació.',
      route: '/demo',
      allowedRoles: ['student_year1', 'student_year2'],
      raTags: ['RA1'],
    },
    {
      id: 'audit-ai',
      label: 'Audita la IA (exemple)',
      description:
        'Motor genèric per auditar respostes plausibles d’una IA: marcar afirmacions falses, evitar falsos positius, classificar l’error i contrastar amb fonts oficials.',
      route: '/audita-la-ia',
      allowedRoles: ['student_year1', 'student_year2'],
      raTags: ['RA1'],
    },
    {
      id: 'teacher',
      label: 'Panell docent',
      description:
        'Importació dels JSON/CSV de l’alumnat, KPIs de classe, mapa local àlies↔NIA i exportació agregada.',
      route: '/teacher',
      allowedRoles: ['teacher'],
      raTags: [],
    },
  ],
  glossaryTerms: [...contentGlossary],
  sampleReferences: [...contentReferences],
  defaultTeacherPinFallback: '1234',
  curriculumFramework: 'LOE',
};

/** Etiquetes del marc curricular segons `curriculumFramework`. */
export const CURRICULUM_LABELS: Record<
  'LOE' | 'LOGSE',
  { unit: string; outcome: string; criteria: string }
> = {
  LOE: { unit: 'Mòdul', outcome: 'RA', criteria: 'CA' },
  LOGSE: { unit: 'Crèdit', outcome: 'OT', criteria: 'IA' },
};

/** Retorna les etiquetes d'un marc curricular concret ('LOE' o 'LOGSE'). */
export function curriculumLabelsFor(framework: 'LOE' | 'LOGSE'): {
  unit: string;
  outcome: string;
  criteria: string;
} {
  return CURRICULUM_LABELS[framework];
}

/** Retorna les etiquetes del marc curricular actiu. */
export function curriculumLabels(): { unit: string; outcome: string; criteria: string } {
  return curriculumLabelsFor(simulatorConfig.curriculumFramework);
}

/**
 * Valida els invariants estructurals d'una configuració (buit = correcta).
 * No fixa cap valor concret: serveix perquè qualsevol simulador derivat
 * (un altre id, cicle, marc curricular o PIN) pugui validar-se.
 */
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
    if (typeof value !== 'string' || value.trim().length === 0) {
      errors.push(`${key}: buit`);
    }
  }
  if (!/^[a-z0-9-]+$/.test(cfg.id)) errors.push('id: format (minúscules, xifres i guions)');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cfg.dataReferenceDate)) {
    errors.push('dataReferenceDate: cal una data ISO YYYY-MM-DD');
  }
  if (!cfg.repoUrl.startsWith('https://')) errors.push('repoUrl: cal https://');
  if (!cfg.demoUrl.startsWith('https://')) errors.push('demoUrl: cal https://');
  if (cfg.defaultTeacherPinFallback.trim().length < 4) {
    errors.push('defaultTeacherPinFallback: mínim 4 caràcters');
  }
  if (!['LOE', 'LOGSE'].includes(cfg.curriculumFramework)) {
    errors.push('curriculumFramework: LOE o LOGSE');
  }
  if (cfg.modules.length === 0) errors.push('modules: buit');
  for (const mod of cfg.modules) {
    if (!mod.id) errors.push('modules: id buit');
    if (!mod.label) errors.push(`modules:${mod.id}: label buit`);
    if (!mod.route.startsWith('/')) errors.push(`modules:${mod.id}: route ha de començar per /`);
    if (mod.allowedRoles.length === 0) errors.push(`modules:${mod.id}: sense rols`);
  }
  if (cfg.glossaryTerms.length === 0) errors.push('glossaryTerms: buit');
  for (const term of cfg.glossaryTerms) {
    if (!term.ca) errors.push('glossaryTerms: terme buit');
    if (term.definition.trim().length < 10) {
      errors.push(`glossaryTerms:${term.ca}: definició massa curta`);
    }
  }
  if (cfg.sampleReferences.length === 0) errors.push('sampleReferences: buit');
  for (const ref of cfg.sampleReferences) {
    if (!ref.id || !ref.title) errors.push('sampleReferences: id o títol buit');
    if (!ref.url || !ref.url.startsWith('https://')) errors.push(`sampleReferences:${ref.id}: cal https://`);
  }
  return errors;
}

/** Retorna la configuració d'un mòdul pel seu `id` (o `undefined`). */
export function findModule(moduleId: string): SimulatorModuleConfig | undefined {
  return simulatorConfig.modules.find((m) => m.id === moduleId);
}

/** Retorna una referència oficial pel seu `id` (o `undefined`). */
export function getReference(refId: string): OfficialReference | undefined {
  return simulatorConfig.sampleReferences.find((r) => r.id === refId);
}

/** Retorna les referències oficials d'una llista d'ids (les que existeixin). */
export function getReferences(refIds: readonly string[]): OfficialReference[] {
  return refIds
    .map((id) => getReference(id))
    .filter((ref): ref is OfficialReference => ref !== undefined);
}
