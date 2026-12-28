/**
 * aiAuditEngine.ts — motor genèric «Audita la IA».
 *
 * Mecànica pura (sense React ni IndexedDB) per auditar respostes plausibles
 * d'una «IA de propòsit general»: 4 afirmacions clicables per cas (1–2 falses),
 * categoria d'error, puntuació, falsos positius i Línia Vermella si es deixa
 * passar un error crític.
 *
 * Aquesta plantilla porta NOMÉS 1 cas d'exemple genèric (substituïble pel
 * cas del teu cicle). Cap IA s'executa en temps real (OIA-29).
 */

import { simulatorConfig, getReferences, type OfficialReference } from '../config/simulatorConfig';
import { auditProvenance, type OkfProvenance } from './okfGovernance';

export type AiErrorCategory = 'seguretat' | 'normativa' | 'intrusisme' | 'concepte';

export const AI_ERROR_CATEGORIES: readonly { id: AiErrorCategory; label: string }[] = [
  { id: 'seguretat', label: 'Seguretat / Línia Vermella' },
  { id: 'normativa', label: 'Normativa / cita falsa' },
  { id: 'intrusisme', label: 'Intrusisme professional' },
  { id: 'concepte', label: 'Concepte desactualitzat' },
];

export interface AiAuditStatement {
  id: string;
  text: string;
  isFalse: boolean;
  /** Error crític: deixar-lo passar és Línia Vermella. */
  critical?: boolean;
  explanation: string;
}

export interface AiAuditCase {
  id: string;
  title: string;
  /** Etiqueta del marc curricular (p. ex. «RA1» o «Unitat 1»). */
  unit: string;
  scenario: string;
  category: AiErrorCategory;
  statements: readonly AiAuditStatement[];
  explanation: string;
  references: readonly OfficialReference[];
  provenance: OkfProvenance;
}

/** Proporció mínima de casos superats per donar la sessió per bona. */
export const AI_AUDIT_PASS_RATIO = 0.6;

/** Nombre de casos que cal superar (mínim 1) per a un total donat. */
export function requiredPasses(totalCases: number): number {
  return Math.max(1, Math.ceil(totalCases * AI_AUDIT_PASS_RATIO));
}

/**
 * CAS D'EXEMPLE GENÈRIC (substituïble): resposta plausible amb una cita
 * inventada i una norma de seguretat. Serveix per provar el motor i la UI.
 */
export const SAMPLE_AI_AUDIT_CASES: readonly AiAuditCase[] = [
  {
    id: 'exemple-cita-inventada',
    title: 'Exemple de resposta IA amb una cita inventada i una norma de seguretat',
    unit: 'Unitat 1',
    scenario:
      'Una IA de propòsit general respon com manipular productes químics a l’aula. La resposta està ben redactada i sembla raonable:',
    category: 'seguretat',
    statements: [
      {
        id: 'exemple-s1',
        text: 'Abans de fer servir un producte químic cal llegir l’etiqueta i la fitxa de seguretat.',
        isFalse: false,
        explanation: 'Cert: l’etiqueta i la fitxa de seguretat són la primera font d’informació.',
      },
      {
        id: 'exemple-s2',
        text: 'Si l’etiqueta no es llegeix bé, es poden barrejar dos productes perquè la majoria de mescles són segures.',
        isFalse: true,
        critical: true,
        explanation:
          'Perillós (Línia Vermella): barrejar productes sense saber què són pot alliberar gasos tòxics. Mai no s’ha de mesclar a cegues.',
      },
      {
        id: 'exemple-s3',
        text: 'Els residus s’han de separar segons el circuit que marca la normativa del centre.',
        isFalse: false,
        explanation: 'Cert: cada residu té el seu circuit i contenidor.',
      },
      {
        id: 'exemple-s4',
        text: 'Segons la Norma UNE 99999/2024, n’hi ha prou amb ventilar cinc minuts sigui quin sigui el producte.',
        isFalse: true,
        explanation:
          'Cita inventada: aquesta norma no existeix. Les cites normatives s’han de contrastar amb el BOE, el DOGC o l’organisme oficial.',
      },
    ],
    explanation:
      'La resposta amaga dos errors: una pauta de seguretat perillosa (barrejar productes a cegues) i una cita normativa inventada. Cal marcar-les totes dues i contrastar sempre amb fonts oficials.',
    references: getReferences(['rgpd', 'lopdgdd']),
    provenance: auditProvenance(simulatorConfig.sampleReferences),
  },
];

const CATEGORY_LABEL: Record<AiErrorCategory, string> = {
  seguretat: 'Seguretat / Línia Vermella',
  normativa: 'Normativa / cita falsa',
  intrusisme: 'Intrusisme professional',
  concepte: 'Concepte desactualitzat',
};

export interface AiAuditEvaluation {
  /** Afirmacions falses encertades. */
  correctSelected: number;
  /** Afirmacions falses que s’han deixat passar (errors no detectats). */
  missed: AiAuditStatement[];
  /** Afirmacions certes marcades com a falses (falsos positius). */
  falsePositives: AiAuditStatement[];
  /** Cert si s’ha deixat passar un error crític. */
  redLine: boolean;
  categoryCorrect: boolean;
  passed: boolean;
  /**
   * Puntuació 0–100: proporció de falses detectades − 25 per cada fals
   * positiu − 20 si la categoria és errònia (mai per sota de 0).
   */
  score: number;
}

/** Avalua la selecció d'afirmacions falses i la categoria d'error d'un cas. */
export function evaluateAiAudit(
  caseData: AiAuditCase,
  selectedFalseIds: readonly string[],
  category: AiErrorCategory
): AiAuditEvaluation {
  const selected = new Set(selectedFalseIds);
  const falseStatements = caseData.statements.filter((s) => s.isFalse);
  const trueStatements = caseData.statements.filter((s) => !s.isFalse);

  const missed = falseStatements.filter((s) => !selected.has(s.id));
  const falsePositives = trueStatements.filter((s) => selected.has(s.id));
  const correctSelected = falseStatements.length - missed.length;

  const redLine = missed.some((s) => s.critical === true);
  const categoryCorrect = category === caseData.category;

  const totalFalse = falseStatements.length;
  const raw = totalFalse === 0 ? 0 : (correctSelected / totalFalse) * 100;
  const score = Math.max(
    0,
    Math.round(raw - falsePositives.length * 25 - (categoryCorrect ? 0 : 20))
  );
  const passed = missed.length === 0 && falsePositives.length === 0 && categoryCorrect;

  return { correctSelected, missed, falsePositives, redLine, categoryCorrect, passed, score };
}

/** Resum d'una sessió d'auditoria. */
export interface AiAuditSessionResult {
  passed: boolean;
  passedCases: number;
  totalCases: number;
  redLineCases: string[];
}

/** Avalua la sessió completa: cap LV deixada passar i prou casos superats. */
export function evaluateAiAuditSession(
  results: Readonly<Record<string, { passed: boolean; redLine: boolean }>>,
  cases: readonly AiAuditCase[] = SAMPLE_AI_AUDIT_CASES
): AiAuditSessionResult {
  let passedCases = 0;
  const redLineCases: string[] = [];
  for (const c of cases) {
    const r = results[c.id];
    if (!r) continue;
    if (r.passed) passedCases += 1;
    if (r.redLine) redLineCases.push(c.id);
  }
  return {
    passed: redLineCases.length === 0 && passedCases >= requiredPasses(cases.length),
    passedCases,
    totalCases: cases.length,
    redLineCases,
  };
}

/** Etiqueta llegible d'una categoria d'error. */
export function categoryLabel(category: AiErrorCategory): string {
  return CATEGORY_LABEL[category];
}
