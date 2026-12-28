/**
 * customCasesSchema.ts — importador local de casos «Audita la IA» (zod).
 *
 * Els JSON importats pel docent es validen amb zod i es desen NOMÉS en local.
 * Regla OKF v0.3: la procedència es FORÇA a `process:teacher-import-pending`
 * (encara que el JSON intenti dir `human:`): cap cas importat no compta com a
 * revisat per una persona fins que el docent titular el revisi.
 */

import { z } from 'zod';
import { getReferences, simulatorConfig, type OfficialReference } from '../config/simulatorConfig';
import {
  AI_ERROR_CATEGORIES,
  SAMPLE_AI_AUDIT_CASES,
  type AiAuditCase,
  type AiErrorCategory,
} from './aiAuditEngine';
import { importPendingProvenance, type OkfProvenance } from './okfGovernance';

const CATEGORY_IDS = AI_ERROR_CATEGORIES.map((c) => c.id) as [AiErrorCategory, ...AiErrorCategory[]];

const ReferenceIdsSchema = z.array(z.string().min(2).max(60)).min(1).max(6);

const CustomStatementSchema = z.object({
  text: z.string().min(5).max(500),
  isFalse: z.boolean(),
  critical: z.boolean().optional(),
  explanation: z.string().min(10).max(600),
});

const CustomAiAuditInputSchema = z
  .object({
    kind: z.literal('ai-audit'),
    id: z.string().min(3).max(60).regex(/^[a-z0-9-]+$/),
    title: z.string().min(5).max(140),
    unit: z.string().min(1).max(40).optional(),
    scenario: z.string().min(20).max(900),
    category: z.enum(CATEGORY_IDS),
    statements: z.array(CustomStatementSchema).length(4),
    explanation: z.string().min(20).max(900),
    referenceIds: ReferenceIdsSchema,
  })
  .refine(
    (c) => {
      const falseCount = c.statements.filter((s) => s.isFalse).length;
      return falseCount >= 1 && falseCount <= 2;
    },
    { message: 'Cal que hi hagi 1 o 2 afirmacions falses entre les 4.' }
  );

export const CustomCasesFileSchema = z.object({
  okf_version: z.string().optional(),
  cases: z.array(z.unknown()).min(1).max(50),
});

export interface CustomCasesBundle {
  aiAuditCases: AiAuditCase[];
}

export type CustomCasesParseResult =
  | { ok: true; bundle: CustomCasesBundle }
  | { ok: false; errors: string[] };

const issueToText = (issue: { path: ReadonlyArray<PropertyKey>; message: string }): string => {
  const camp = issue.path.length > 0 ? issue.path.map(String).join('.') : '(arrel)';
  return `${camp}: ${issue.message}`;
};

function resolveReferences(ids: readonly string[]): {
  references: OfficialReference[];
  missing: string[];
} {
  const references = getReferences(ids);
  const missing = ids.filter((id) => !references.some((r) => r.id === id));
  return { references, missing };
}

function buildProvenance(references: readonly OfficialReference[], todayIso: string): OkfProvenance {
  // SEMPRE process:teacher-import-pending (encara que el JSON digui human:).
  return importPendingProvenance(references, todayIso);
}

function buildCase(
  input: z.infer<typeof CustomAiAuditInputSchema>,
  references: readonly OfficialReference[],
  todayIso: string
): AiAuditCase {
  return {
    id: input.id,
    title: input.title,
    unit: input.unit ?? simulatorConfig.cycleCode,
    scenario: input.scenario,
    category: input.category,
    statements: input.statements.map((s, i) => ({
      id: `${input.id}-s${i + 1}`,
      text: s.text,
      isFalse: s.isFalse,
      ...(s.critical ? { critical: true } : {}),
      explanation: s.explanation,
    })),
    explanation: input.explanation,
    references: [...references],
    provenance: buildProvenance(references, todayIso),
  };
}

const BUILTIN_IDS = new Set<string>(SAMPLE_AI_AUDIT_CASES.map((c) => c.id));

/**
 * Valida un text JSON (fitxer o enganxat) amb un o més casos personalitzats.
 * Accepta `{ "cases": [ … ] }`, una llista `[ … ]` o un sol objecte de cas.
 */
export function parseCustomCasesJson(
  text: string,
  todayIso: string
): CustomCasesParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['El text no és un JSON vàlid.'] };
  }

  const container =
    data !== null &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    'cases' in (data as Record<string, unknown>)
      ? data
      : { cases: Array.isArray(data) ? data : [data] };

  const parsed = CustomCasesFileSchema.safeParse(container);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map(issueToText) };
  }

  const errors: string[] = [];
  const aiAuditCases: AiAuditCase[] = [];
  const seen = new Set<string>();

  parsed.data.cases.forEach((raw, index) => {
    const kind =
      raw !== null && typeof raw === 'object'
        ? (raw as Record<string, unknown>).kind
        : undefined;
    if (kind !== 'ai-audit') {
      errors.push(`Cas ${index + 1}: el camp "kind" ha de ser "ai-audit".`);
      return;
    }
    const validation = CustomAiAuditInputSchema.safeParse(raw);
    if (!validation.success) {
      for (const issue of validation.error.issues) {
        errors.push(`Cas ${index + 1}: ${issueToText(issue)}`);
      }
      return;
    }
    const item = validation.data;
    if (BUILTIN_IDS.has(item.id)) {
      errors.push(`id «${item.id}»: ja existeix un cas del simulador amb aquest identificador.`);
      return;
    }
    if (seen.has(item.id)) {
      errors.push(`id «${item.id}»: repetit dins el mateix fitxer.`);
      return;
    }
    seen.add(item.id);

    const { references, missing } = resolveReferences(item.referenceIds);
    if (missing.length > 0) {
      errors.push(
        `id «${item.id}»: referència desconeguda (${missing.join(', ')}). Consulta els ids vàlids al PAQUET_LLM_CASOS.md.`
      );
      return;
    }
    aiAuditCases.push(buildCase(item, references, todayIso));
  });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, bundle: { aiAuditCases } };
}
