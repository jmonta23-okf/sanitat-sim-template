/**
 * simulatorConfig.ts — FITXER ÚNIC D'ADAPTACIÓ del simulador.
 *
 * Quan es crea un simulador nou a partir d'aquesta plantilla (p. ex. `EL-TEU-SIM`),
 * tot el que canvia d'un centre/cicle a un altre es concentra aquí:
 * identitat, marc normatiu, mòduls, glossari, referències i PIN docent per defecte.
 * La resta de `src/` és capa comuna reutilitzable i no s'ha de tocar si no cal.
 */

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
  /** Etiquetes de resultats d'aprenentatge associats (RA1, RA2…). */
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
  url: string;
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

/** Claus d'emmagatzematge local (es poden deixar igual o prefixar amb l'`id`). */
export const STORAGE_PREFIX = 'sanitat-sim';

export const simulatorConfig: SimulatorConfig = {
  id: 'sanitat-sim-template',
  name: 'Sanitat-SIM Template',
  shortName: 'Sanitat-SIM',
  version: '1.1.0',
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
  glossaryTerms: [
    {
      ca: 'RGPD',
      es: 'RGPD',
      en: 'GDPR',
      definition:
        'Reglament (UE) 2016/679, relatiu a la protecció de les persones físiques pel que fa al tractament de dades personals. Fixa els principis de licitud, minimització i seguretat que també s’apliquen a les dades d’aula.',
    },
    {
      ca: 'RA (resultat d’aprenentatge)',
      es: 'RA (resultado de aprendizaje)',
      en: 'Learning outcome',
      definition:
        'Enunciat que descriu què ha de saber fer l’alumnat en acabar un mòdul. És la referència de la programació i de l’avaluació competencial.',
    },
    {
      ca: 'CA (criteri d’avaluació)',
      es: 'CA (criterio de evaluación)',
      en: 'Assessment criterion',
      definition:
        'Concreció observable del resultat d’aprenentatge: indica com s’ha de demostrar l’assoliment i amb quins indicis es pot valorar.',
    },
  ],
  sampleReferences: [
    {
      id: 'rgpd',
      title: 'Reglament (UE) 2016/679 (RGPD)',
      publisher: 'Diari Oficial de la Unió Europea',
      year: '2016',
      url: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj',
      note: 'Norma base de protecció de dades personals a la UE.',
    },
    {
      id: 'lopdgdd',
      title:
        'Llei Orgànica 3/2018, de Protecció de Dades Personals i garantia dels drets digitals',
      publisher: 'Boletín Oficial del Estado',
      year: '2018',
      url: 'https://www.boe.es/eli/es/lo/2018/12/05/3',
      note: 'Desplega i completa el RGPD a l’Estat espanyol.',
    },
  ],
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

/** Retorna les etiquetes del marc curricular actiu. */
export function curriculumLabels(): { unit: string; outcome: string; criteria: string } {
  return CURRICULUM_LABELS[simulatorConfig.curriculumFramework];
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
