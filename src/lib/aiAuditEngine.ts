/**
 * aiAuditEngine.ts — motor genèric «Audita la IA».
 *
 * Mecànica pura (sense React ni IndexedDB) per auditar respostes plausibles
 * d'una «IA de propòsit general»: 4 afirmacions clicables per cas (1–2 falses),
 * categoria d'error, puntuació, falsos positius i Línia Vermella si es deixa
 * passar un error crític.
 *
 * Aquesta plantilla porta 3 casos d'exemple genèrics (substituïbles pels
 * casos del teu cicle). Cap IA s'executa en temps real (OIA-29).
 */

import type { OfficialReference } from '../types/simulator';
import { contentAiAuditCases } from '../content/cases';
import type { OkfProvenance } from './okfGovernance';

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

/** Casos d'exemple (viuen a `src/content/cases.ts`; substituïbles pel cicle). */
export const SAMPLE_AI_AUDIT_CASES: readonly AiAuditCase[] = contentAiAuditCases;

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

/**
 * Combina llistes de casos per id (les últimes sobreescriuen les anteriors).
 * S'usa per fusionar casos d'exemple, esborranys del docent i paquet d'aula.
 */
export function mergeAiAuditCases(
  ...lists: readonly (readonly AiAuditCase[])[]
): AiAuditCase[] {
  const byId = new Map<string, AiAuditCase>();
  for (const list of lists) {
    for (const c of list) byId.set(c.id, c);
  }
  return [...byId.values()];
}

/** Cert si un cas es pot donar per superat segons l'estat de Línia Vermella. */
export function isCaseResolved(
  wasActiveRedLine: boolean,
  evaluation: Pick<AiAuditEvaluation, 'passed' | 'score'>
): boolean {
  return wasActiveRedLine ? evaluation.passed && evaluation.score === 100 : evaluation.passed;
}


/** Hash FNV-1a de 32 bits (estable entre navegadors i recàrregues). */
function hashSeed(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Barreja determinista de les afirmacions d'un cas per alumne.
 *
 * Fisher-Yates amb llavor derivada de `studentId + ':' + caseId`: la mateixa
 * alumna veu sempre el mateix ordre en recarregar, però la posició de la falsa
 * no és sempre la primera ni igual entre alumnes. Retorna una còpia (mai
 * modifica l'original) amb tots els ítems, sense pèrdues ni duplicats.
 */
export function shuffleStatementsForStudent(
  statements: readonly AiAuditStatement[],
  studentId: string,
  caseId: string
): AiAuditStatement[] {
  const out = [...statements];
  let state = hashSeed(`${studentId.trim().toUpperCase()}:${caseId}`) || 0x9e3779b9;
  const nextRandom = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRandom() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Revisió estable del contingut d'un cas: canvia si el docent en modifica el
 * text, les afirmacions, la categoria o les fonts. S'usa per invalidar el
 * progrés vell d'un mateix `id` quan arriba un paquet actualitzat.
 */
export function caseRevision(caseData: AiAuditCase): string {
  const payload = JSON.stringify({
    id: caseData.id,
    unit: caseData.unit,
    scenario: caseData.scenario,
    category: caseData.category,
    statements: caseData.statements.map((s) => ({
      id: s.id,
      text: s.text,
      isFalse: s.isFalse,
      critical: s.critical === true,
      explanation: s.explanation,
    })),
    explanation: caseData.explanation,
    references: caseData.references.map((r) => r.id),
  });
  return hashSeed(payload).toString(16).padStart(8, '0');
}

/** Cert si algun cas del mapa té una Línia Vermella sense resoldre. */
export function hasPendingRedLineInMap(
  persisted: Readonly<Record<string, { redLineTriggered: boolean; redLineResolved: boolean }>>
): boolean {
  return Object.values(persisted).some((s) => s.redLineTriggered && !s.redLineResolved);
}

/**
 * Cert si la sessió es pot donar per completada: cap Línia Vermella activa al
 * mapa persistent (inclòs el cas actual) i prou casos superats segons
 * `evaluateAiAuditSession`.
 */
export function canCompleteAuditSession(
  results: Readonly<Record<string, { passed: boolean; redLine: boolean }>>,
  cases: readonly AiAuditCase[],
  persisted: Readonly<Record<string, { redLineTriggered: boolean; redLineResolved: boolean }>>
): boolean {
  if (hasPendingRedLineInMap(persisted)) return false;
  return evaluateAiAuditSession(results, cases).passed;
}

/** Etiqueta llegible d'una categoria d'error. */
export function categoryLabel(category: AiErrorCategory): string {
  return CATEGORY_LABEL[category];
}
