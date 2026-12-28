/**
 * curriculum.ts — funcions pures del marc curricular i de la configuració.
 *
 * Els tipus són a `src/types/simulator.ts` i les dades a
 * `src/config/simulatorConfig.ts`; aquí hi ha els helpers que els fan servir.
 */

import { simulatorConfig } from '../config/simulatorConfig';
import type {
  OfficialReference,
  SimulatorConfig,
  SimulatorModuleConfig,
} from '../types/simulator';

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

/** Retorna les etiquetes del marc curricular configurat al simulador. */
export function curriculumLabels(): { unit: string; outcome: string; criteria: string } {
  return curriculumLabelsFor(simulatorConfig.curriculumFramework);
}

/** Valida una configuració de simulador; retorna els errors (buit = correcta). */
export function validateSimulatorConfig(cfg: SimulatorConfig): string[] {
  const errors: string[] = [];
  if (!cfg.id || cfg.id.trim().length === 0) errors.push('id: buit');
  if (!cfg.name || cfg.name.trim().length === 0) errors.push('name: buit');
  if (!cfg.shortName || cfg.shortName.trim().length === 0) errors.push('shortName: buit');
  if (!cfg.version || cfg.version.trim().length === 0) errors.push('version: buit');
  if (!cfg.cycle || cfg.cycle.trim().length === 0) errors.push('cycle: buit');
  if (!cfg.cycleCode || cfg.cycleCode.trim().length === 0) errors.push('cycleCode: buit');
  if (!/^[a-z0-9-]+$/.test(cfg.id)) errors.push('id: només minúscules, xifres i guionets');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cfg.dataReferenceDate)) {
    errors.push('dataReferenceDate: format YYYY-MM-DD');
  }
  if (!cfg.repoUrl.startsWith('https://')) errors.push('repoUrl: cal https://');
  if (!cfg.demoUrl.startsWith('https://')) errors.push('demoUrl: cal https://');
  if (!cfg.okfNodeId || cfg.okfNodeId.trim().length === 0) errors.push('okfNodeId: buit');
  if (!['LOE', 'LOGSE'].includes(cfg.curriculumFramework)) {
    errors.push('curriculumFramework: ha de ser LOE o LOGSE');
  }
  if (!/^\d{4,}$/.test(cfg.defaultTeacherPinFallback)) {
    errors.push('defaultTeacherPinFallback: cal un PIN de 4+ xifres');
  }

  if (cfg.modules.length === 0) errors.push('modules: buit');
  const moduleIds = new Set<string>();
  for (const mod of cfg.modules) {
    if (!mod.id || moduleIds.has(mod.id)) errors.push(`modules:${mod.id}: id buit o repetit`);
    moduleIds.add(mod.id);
    if (!mod.label || mod.label.trim().length === 0) errors.push(`modules:${mod.id}: label buit`);
    if (!mod.route.startsWith('/')) errors.push(`modules:${mod.id}: route ha de començar per /`);
    if (mod.allowedRoles.length === 0) errors.push(`modules:${mod.id}: allowedRoles buit`);
    if (!Array.isArray(mod.raTags)) errors.push(`modules:${mod.id}: raTags ha de ser llista`);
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

/** Retorna les referències oficials corresponents als ids donats (les que existeixen). */
export function getReferences(refIds: readonly string[]): OfficialReference[] {
  return refIds
    .map((id) => getReference(id))
    .filter((ref): ref is OfficialReference => ref !== undefined);
}
