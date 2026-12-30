/**
 * simulator.ts — tipus del simulador (rols, mòduls, glossari, referències i
 * configuració). Els tipus viuen aquí perquè `src/config/simulatorConfig.ts`
 * sigui només dades i `verify-derivative.mjs` no hagi de duplicar-los.
 */

export type SimulatorRole = 'student_year1' | 'student_year2' | 'teacher';

/** Skins configurables del simulador (vegeu `src/lib/themePresets.ts`). */
export type SimulatorThemePreset =
  | 'teal'
  | 'clinical-blue'
  | 'pharmacy-emerald'
  | 'emergency-red'
  | 'slate';

export interface SimulatorTheme {
  /** Només canviar aquesta línia re-tematitza tot el derivat. */
  preset: SimulatorThemePreset;
  /** Nom del lloc de treball (p. ex. «Unitat Clínica»). */
  workplaceName: string;
  /** Etiqueta del torn (p. ex. «Torn de matí»). */
  shiftLabel: string;
}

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
   * Personalitza les etiquetes del peu i de la documentació (vegeu docs/adr/0002).
   */
  curriculumFramework: 'LOE' | 'LOGSE';
  /** Tema visual, lloc de treball i torn (opcional; per defecte, preset teal). */
  theme?: SimulatorTheme;
}
