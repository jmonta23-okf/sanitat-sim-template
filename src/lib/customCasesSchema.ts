/**
 * customCasesSchema.ts — importador local de casos «Audita la IA» (zod).
 *
 * Els JSON importats pel docent es validen amb zod i es desen NOMÉS en local.
 * Regla OKF v0.3: la procedència es FORÇA a `process:teacher-import-pending`
 * (encara que el JSON intenti dir `human:`): cap cas importat no compta com a
 * revisat per una persona fins que el docent titular el revisi.
 */

import { z } from 'zod';
import { simulatorConfig } from '../config/simulatorConfig';
import type { OfficialReference } from '../types/simulator';
import { getReferences } from './curriculum';
import { contentMissions } from '../content/missions';
import {
  AI_ERROR_CATEGORIES,
  SAMPLE_AI_AUDIT_CASES,
  type AiAuditCase,
  type AiErrorCategory,
} from './aiAuditEngine';
import type { MissionDefinition, MissionStep } from './missionEngine';
import {
  IMPORT_PENDING_BY,
  courseEndIso,
  importPendingProvenance,
  isValidIsoTimestamp,
  type OkfProvenance,
} from './okfGovernance';

const CATEGORY_IDS = AI_ERROR_CATEGORIES.map((c) => c.id) as [AiErrorCategory, ...AiErrorCategory[]];

const ReferenceIdsSchema = z.array(z.string().min(2).max(60)).min(1).max(6);

/** Font pròpia aportada pel docent dins d'un cas importat. */
const CustomSourceSchema = z.object({
  label: z.string().min(2).max(120),
  organism: z.string().min(2).max(120),
  citation: z.string().min(2).max(240),
  url: z
    .string()
    .max(300)
    .refine(
      (u) => {
        try {
          const parsed = new URL(u);
          return parsed.protocol === 'https:' && parsed.hostname.length > 0;
        } catch {
          return false;
        }
      },
      { message: 'La URL ha de ser https:// vàlida amb nom d’amfitrió' }
    )
    .optional(),
});

const CustomStatementSchema = z.object({
  text: z.string().min(5).max(500),
  isFalse: z.boolean(),
  critical: z.boolean().optional(),
  explanation: z.string().min(10).max(600),
});

export const CustomAiAuditInputSchema = z
  .object({
    kind: z.literal('ai-audit'),
    id: z.string().min(3).max(60).regex(/^[a-z0-9-]+$/),
    title: z.string().min(5).max(140),
    unit: z.string().min(1).max(40).optional(),
    scenario: z.string().min(20).max(900),
    category: z.enum(CATEGORY_IDS),
    statements: z.array(CustomStatementSchema).length(4),
    explanation: z.string().min(20).max(900),
    /** Referències del simulador per id (opcional si s'aporten `sources` pròpies). */
    referenceIds: ReferenceIdsSchema.optional(),
    /** Fonts pròpies completes: { label, organism, citation, url? }. */
    sources: z.array(CustomSourceSchema).min(1).max(6).optional(),
  })
  .refine(
    (c) => {
      const falseCount = c.statements.filter((s) => s.isFalse).length;
      return falseCount >= 1 && falseCount <= 2;
    },
    { message: 'Cal que hi hagi 1 o 2 afirmacions falses entre les 4.' }
  )
  .refine((c) => (c.referenceIds?.length ?? 0) + (c.sources?.length ?? 0) >= 1, {
    message: 'Cal almenys una referència (`referenceIds`) o una font pròpia (`sources`).',
  });

export const CustomCasesFileSchema = z.object({
  okf_version: z.string().optional(),
  cases: z.array(z.unknown()).max(50).optional(),
  missions: z.array(z.unknown()).max(50).optional(),
});

export interface CustomCasesBundle {
  aiAuditCases: AiAuditCase[];
  missions: MissionDefinition[];
}

export type CustomMission = MissionDefinition;

export type CustomCasesParseResult =
  | { ok: true; bundle: CustomCasesBundle }
  | { ok: false; errors: string[] };

const issueToText = (issue: { path: ReadonlyArray<PropertyKey>; message: string }): string => {
  const camp = issue.path.length > 0 ? issue.path.map(String).join('.') : '(arrel)';
  return `${camp}: ${issue.message}`;
};

function resolveReferences(
  ids: readonly string[] = [],
  sources: readonly { label: string; organism: string; citation: string; url?: string }[] = [],
  caseId = 'cas'
): {
  references: OfficialReference[];
  missing: string[];
} {
  const references = getReferences(ids);
  const missing = ids.filter((id) => !references.some((r) => r.id === id));
  const ownRefs: OfficialReference[] = sources.map((src, i) => ({
    id: `own-${caseId}-${i + 1}`,
    title: src.label,
    publisher: src.organism,
    year: '',
    ...(src.url ? { url: src.url } : {}),
    note: src.citation,
  }));
  return { references: [...references, ...ownRefs], missing };
}

function buildProvenance(references: readonly OfficialReference[], todayIso: string): OkfProvenance {
  // SEMPRE process:teacher-import-pending (encara que el JSON digui human:).
  return importPendingProvenance(references, todayIso);
}

export interface HumanReview {
  by: string;
  at: string;
}

const HUMAN_BY_PATTERN = /^human:[A-Za-z0-9._-]{1,40}$/;

/** Cert si una revisió té format vàlid: `human:<id>` i data ISO real. */
export function isValidHumanReview(review: unknown): review is HumanReview {
  if (review === null || typeof review !== 'object') return false;
  const by = (review as Record<string, unknown>).by;
  const at = (review as Record<string, unknown>).at;
  return (
    typeof by === 'string' &&
    HUMAN_BY_PATTERN.test(by) &&
    typeof at === 'string' &&
    isValidIsoTimestamp(at)
  );
}

/**
 * Procedència d'un cas que viatja dins un `ClassroomPack` amb una revisió
 * humana declarada: es marca com a `declared:` (estat 'declared-in-pack',
 * «📄 Revisió declarada al fitxer»), NO com a `human:` local. Només el propi
 * docent, des del seu navegador, pot atorgar `human:` («✓ Validat docent»).
 */
function declaredProvenance(
  references: readonly OfficialReference[],
  review: HumanReview
): OkfProvenance {
  // La data de procedència es normalitza a YYYY-MM-DD (l'esquema OKF accepta
  // dates ISO); l'instant complet queda al camp `at` del paquet.
  const at = review.at.slice(0, 10);
  return {
    generated: { by: IMPORT_PENDING_BY, at },
    verified: {
      by: `declared:${review.by}`,
      at,
      scope: 'revisió declarada al paquet d’aula (no verificada localment)',
    },
    staleAfter: courseEndIso(at),
    sources: [...references],
  };
}

function buildCase(
  input: z.infer<typeof CustomAiAuditInputSchema>,
  references: readonly OfficialReference[],
  todayIso: string,
  review: HumanReview | null = null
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
    provenance: review
      ? declaredProvenance(references, review)
      : buildProvenance(references, todayIso),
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
    ('cases' in (data as Record<string, unknown>) ||
      'missions' in (data as Record<string, unknown>))
      ? data
      : { cases: Array.isArray(data) ? data : [data] };

  const parsed = CustomCasesFileSchema.safeParse(container);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map(issueToText) };
  }
  const rawCases = parsed.data.cases ?? [];
  const rawMissions = parsed.data.missions ?? [];
  if (rawCases.length === 0 && rawMissions.length === 0) {
    return { ok: false, errors: ['Cal almenys un cas o una missió.'] };
  }

  const errors: string[] = [];
  const aiAuditCases: AiAuditCase[] = [];
  const missions: MissionDefinition[] = [];
  const seen = new Set<string>();

  rawCases.forEach((raw, index) => {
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

    const { references, missing } = resolveReferences(
      item.referenceIds ?? [],
      item.sources ?? [],
      item.id
    );
    if (missing.length > 0) {
      errors.push(
        `id «${item.id}»: referència desconeguda (${missing.join(', ')}). Consulta els ids vàlids al PAQUET_LLM_CASOS.md.`
      );
      return;
    }
    aiAuditCases.push(buildCase(item, references, todayIso));
  });

  rawMissions.forEach((raw, index) => {
    const validation = CustomMissionInputSchema.safeParse(raw);
    if (!validation.success) {
      for (const issue of validation.error.issues) {
        errors.push(`Missió ${index + 1}: ${issueToText(issue)}`);
      }
      return;
    }
    const item = validation.data;
    if (BUILTIN_MISSION_IDS.has(item.id)) {
      errors.push(`id «${item.id}»: ja existeix una missió del simulador amb aquest identificador.`);
      return;
    }
    if (seen.has(item.id)) {
      errors.push(`id «${item.id}»: repetit dins el mateix fitxer.`);
      return;
    }
    seen.add(item.id);
    const { references, missing } = resolveReferences(
      item.referenceIds ?? [],
      item.sources ?? [],
      item.id
    );
    if (missing.length > 0) {
      errors.push(
        `id «${item.id}»: referència desconeguda (${missing.join(', ')}). Consulta els ids vàlids al PAQUET_LLM_CASOS.md.`
      );
      return;
    }
    missions.push(buildMission(item, references, todayIso, null));
  });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, bundle: { aiAuditCases, missions } };
}


// ─── Paquet d'aula (ClassroomPack v1) ─────────────────────────────────────────

export const ClassroomPackV1Schema = z.object({
  schemaVersion: z.literal(1),
  packId: z.string().min(3).max(80).regex(/^[a-z0-9-]+$/),
  title: z.string().min(3).max(140),
  createdAt: z.string().min(1).max(40),
  cycleLabel: z.string().min(2).max(120),
  cases: z.array(z.unknown()).max(100).optional(),
  missions: z.array(z.unknown()).max(100).optional(),
});

export interface ClassroomPackCase {
  kind: 'ai-audit';
  id: string;
  title: string;
  unit: string;
  scenario: string;
  category: AiErrorCategory;
  statements: {
    text: string;
    isFalse: boolean;
    critical?: boolean;
    explanation: string;
  }[];
  explanation: string;
  referenceIds?: string[];
  sources?: { label: string; organism: string; citation: string; url?: string }[];
  review?: HumanReview;
}

export interface ClassroomPackMission {
  kind: 'mission';
  id: string;
  title: string;
  unit?: string;
  tier: 'bronze' | 'silver' | 'gold';
  briefing: string;
  curriculumTags?: string[];
  learningObjective?: string;
  cognitiveLevel?: 'recordar' | 'comprendre' | 'aplicar' | 'analitzar' | 'avaluar';
  estimatedMinutes?: number;
  passThresholdPct?: number;
  requiredStepIds?: string[];
  steps: MissionStep[];
  referenceIds?: string[];
  sources?: { label: string; organism: string; citation: string; url?: string }[];
  review?: HumanReview;
}

export interface ClassroomPackV1 {
  schemaVersion: 1;
  packId: string;
  title: string;
  createdAt: string;
  cycleLabel: string;
  cases: ClassroomPackCase[];
  missions?: ClassroomPackMission[];
}

export interface BuildClassroomPackOptions {
  title: string;
  cycleLabel?: string;
  packId?: string;
  createdAt?: string;
  missions?: readonly MissionDefinition[];
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/**
 * Construeix un paquet d'aula a partir dels casos del docent. Només els casos
 * amb revisió humana (`verified.by: human:...`) porten el camp `review`; la
 * resta viatgen sense revisió (l'alumne els veurà com a pendents).
 */
export function buildClassroomPack(
  cases: readonly AiAuditCase[],
  options: BuildClassroomPackOptions
): ClassroomPackV1 {
  const createdAt = options.createdAt ?? new Date().toISOString();
  const packId =
    options.packId ??
    `pack-${slugify(options.title) || 'aula'}-${createdAt.slice(0, 10).replace(/[^0-9-]/g, '') || 'avui'}`;
  return {
    schemaVersion: 1,
    packId,
    title: options.title,
    createdAt,
    cycleLabel: options.cycleLabel ?? simulatorConfig.cycle,
    cases: cases.map((c) => {
      const review =
        c.provenance.verified?.by.startsWith('human:') === true
          ? { by: c.provenance.verified.by, at: c.provenance.verified.at }
          : undefined;
      const configRefs = c.references.filter((r) => !r.id.startsWith('own-'));
      const ownSources = c.references
        .filter((r) => r.id.startsWith('own-'))
        .map((r) => ({
          label: r.title,
          organism: r.publisher,
          citation: r.note ?? r.title,
          ...(r.url ? { url: r.url } : {}),
        }));
      return {
        kind: 'ai-audit' as const,
        id: c.id,
        title: c.title,
        unit: c.unit,
        scenario: c.scenario,
        category: c.category,
        statements: c.statements.map((st) => ({
          text: st.text,
          isFalse: st.isFalse,
          ...(st.critical ? { critical: true } : {}),
          explanation: st.explanation,
        })),
        explanation: c.explanation,
        ...(configRefs.length > 0 ? { referenceIds: configRefs.map((r) => r.id) } : {}),
        ...(ownSources.length > 0 ? { sources: ownSources } : {}),
        ...(review ? { review } : {}),
      };
    }),
    ...(options.missions && options.missions.length > 0
      ? {
          missions: options.missions.map((m) => {
            const review =
              m.provenance.verified?.by.startsWith('human:') === true
                ? { by: m.provenance.verified.by, at: m.provenance.verified.at }
                : undefined;
            const configRefs = m.references.filter((r) => !r.id.startsWith('own-'));
            const ownSources = m.references
              .filter((r) => r.id.startsWith('own-'))
              .map((r) => ({
                label: r.title,
                organism: r.publisher,
                citation: r.note ?? r.title,
                ...(r.url ? { url: r.url } : {}),
              }));
            return {
              kind: 'mission' as const,
              id: m.id,
              title: m.title,
              unit: m.unit,
              tier: m.tier,
              briefing: m.briefing,
              ...(m.curriculumTags ? { curriculumTags: [...m.curriculumTags] } : {}),
              ...(m.learningObjective ? { learningObjective: m.learningObjective } : {}),
              ...(m.cognitiveLevel ? { cognitiveLevel: m.cognitiveLevel } : {}),
              ...(m.estimatedMinutes ? { estimatedMinutes: m.estimatedMinutes } : {}),
              ...(m.passThresholdPct !== undefined ? { passThresholdPct: m.passThresholdPct } : {}),
              ...(m.requiredStepIds && m.requiredStepIds.length > 0
                ? { requiredStepIds: [...m.requiredStepIds] }
                : {}),
              steps: [...m.steps],
              ...(configRefs.length > 0 ? { referenceIds: configRefs.map((r) => r.id) } : {}),
              ...(ownSources.length > 0 ? { sources: ownSources } : {}),
              ...(review ? { review } : {}),
            };
          }),
        }
      : {}),
  };
}

export interface ParsedClassroomPack {
  packId: string;
  title: string;
  cycleLabel: string;
  createdAt: string;
  cases: AiAuditCase[];
  missions: MissionDefinition[];
  reviewedCount: number;
  pendingCount: number;
  warnings: string[];
}

export type ClassroomPackParseResult =
  | { ok: true; pack: ParsedClassroomPack }
  | { ok: false; errors: string[] };

type ReviewReading = { kind: 'none' } | { kind: 'valid'; review: HumanReview } | { kind: 'invalid' };

/** Llegeix la revisió d'un cas del paquet (`review` o `provenance.verified`). */
function readReview(raw: Record<string, unknown>): ReviewReading {
  const candidates: unknown[] = [];
  if (raw.review !== undefined) candidates.push(raw.review);
  const prov = raw.provenance;
  if (prov !== null && typeof prov === 'object') {
    const verified = (prov as Record<string, unknown>).verified;
    if (verified !== undefined) candidates.push(verified);
  }

  let invalid = false;
  for (const candidate of candidates) {
    if (candidate === null || typeof candidate !== 'object') {
      invalid = true;
      continue;
    }
    const by = (candidate as Record<string, unknown>).by;
    if (typeof by === 'string' && by.startsWith('human:')) {
      if (isValidHumanReview(candidate)) return { kind: 'valid', review: candidate };
      invalid = true;
    }
    // Un `by` que no és human: (p. ex. process:) s'ignora: queda pendent.
  }
  return invalid ? { kind: 'invalid' } : { kind: 'none' };
}

/**
 * Valida un paquet d'aula (JSON de fitxer o enganxat) amb zod.
 * · Els casos amb `review` vàlid (`human:<id>` + data ISO) es conserven com a
 *   revisió docent (`human-reviewed`).
 * · Els que no porten revisió o la porten amb format invàlid queden `unverified`
 *   (pendents) i s'afegeix un avís clar.
 */
export function parseClassroomPackJson(
  text: string,
  todayIso: string
): ClassroomPackParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['El text no és un JSON vàlid.'] };
  }

  const schemaRes = ClassroomPackV1Schema.safeParse(data);
  if (!schemaRes.success) {
    return { ok: false, errors: schemaRes.error.issues.map(issueToText) };
  }
  const header = schemaRes.data;
  const rawCases = header.cases ?? [];
  const rawMissions = header.missions ?? [];
  if (rawCases.length === 0 && rawMissions.length === 0) {
    return { ok: false, errors: ['El paquet ha d’incloure almenys un cas o una missió.'] };
  }

  const errors: string[] = [];
  const warnings: string[] = [];
  const cases: AiAuditCase[] = [];
  const missions: MissionDefinition[] = [];
  const seen = new Set<string>();
  let reviewedCount = 0;
  let pendingCount = 0;

  rawCases.forEach((raw, index) => {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      errors.push(`Cas ${index + 1}: no és un objecte vàlid.`);
      return;
    }
    const record = raw as Record<string, unknown>;
    if (record.kind !== 'ai-audit') {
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
      errors.push(`id «${item.id}»: repetit dins el mateix paquet.`);
      return;
    }
    seen.add(item.id);

    const { references, missing } = resolveReferences(
      item.referenceIds ?? [],
      item.sources ?? [],
      item.id
    );
    if (missing.length > 0) {
      errors.push(`id «${item.id}»: referència desconeguda (${missing.join(', ')}).`);
      return;
    }

    const reviewReading = readReview(record);
    if (reviewReading.kind === 'invalid') {
      warnings.push(
        `Cas «${item.id}»: la signatura de revisió no és vàlida; queda pendent de revisió docent.`
      );
    }
    const review = reviewReading.kind === 'valid' ? reviewReading.review : null;
    if (review) reviewedCount += 1;
    else pendingCount += 1;

    cases.push(buildCase(item, references, todayIso, review));
  });

  rawMissions.forEach((raw, index) => {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      errors.push(`Missió ${index + 1}: no és un objecte vàlid.`);
      return;
    }
    const record = raw as Record<string, unknown>;
    const validation = CustomMissionInputSchema.safeParse(raw);
    if (!validation.success) {
      for (const issue of validation.error.issues) {
        errors.push(`Missió ${index + 1}: ${issueToText(issue)}`);
      }
      return;
    }
    const item = validation.data;
    if (BUILTIN_MISSION_IDS.has(item.id)) {
      errors.push(`id «${item.id}»: ja existeix una missió del simulador amb aquest identificador.`);
      return;
    }
    if (seen.has(item.id)) {
      errors.push(`id «${item.id}»: repetit dins el mateix paquet.`);
      return;
    }
    seen.add(item.id);
    const { references, missing } = resolveReferences(
      item.referenceIds ?? [],
      item.sources ?? [],
      item.id
    );
    if (missing.length > 0) {
      errors.push(`id «${item.id}»: referència desconeguda (${missing.join(', ')}).`);
      return;
    }
    const reviewReading = readReview(record);
    if (reviewReading.kind === 'invalid') {
      warnings.push(
        `Missió «${item.id}»: la signatura de revisió no és vàlida; queda pendent de revisió docent.`
      );
    }
    const review = reviewReading.kind === 'valid' ? reviewReading.review : null;
    if (review) reviewedCount += 1;
    else pendingCount += 1;
    missions.push(buildMission(item, references, todayIso, review));
  });

  if (errors.length > 0) return { ok: false, errors };
  if (pendingCount > 0) {
    warnings.push(
      `El paquet inclou ${pendingCount === 1 ? '1 element pendent' : `${pendingCount} elements pendents`} de revisió docent: es mostraran com a pendents fins que el docent els validi.`
    );
  }
  return {
    ok: true,
    pack: {
      packId: header.packId,
      title: header.title,
      cycleLabel: header.cycleLabel,
      createdAt: header.createdAt,
      cases,
      missions,
      reviewedCount,
      pendingCount,
      warnings,
    },
  };
}


// ─── Esquema dels casos JA PARSES desats a localStorage ──────────────────────

const StoredReferenceSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(400),
  publisher: z.string().max(200),
  year: z.string().max(20),
  url: z.string().max(300).optional(),
  note: z.string().max(600).optional(),
});

const StoredStatementSchema = z.object({
  id: z.string().min(1).max(100),
  text: z.string().min(5).max(500),
  isFalse: z.boolean(),
  critical: z.boolean().optional(),
  explanation: z.string().min(10).max(600),
});

const StoredProvenanceSchema = z.object({
  generated: z.object({ by: z.string().min(1).max(120), at: z.string().min(1).max(40) }),
  verified: z
    .object({
      by: z.string().min(1).max(160),
      at: z.string().min(1).max(40),
      scope: z.string().min(1).max(300),
    })
    .optional(),
  staleAfter: z.string().min(1).max(40),
  sources: z.array(StoredReferenceSchema),
});

/** Valida un `AiAuditCase` ja construït llegit de `localStorage`. */
export const StoredAiAuditCaseSchema = z.object({
  id: z.string().min(3).max(60),
  title: z.string().min(1).max(200),
  unit: z.string().max(80),
  scenario: z.string().min(10).max(900),
  category: z.enum(CATEGORY_IDS),
  statements: z.array(StoredStatementSchema).length(4),
  explanation: z.string().min(10).max(900),
  references: z.array(StoredReferenceSchema),
  provenance: StoredProvenanceSchema,
});

/** Converteix un cas validat per zod al tipus intern `AiAuditCase`. */
export function toAiAuditCase(data: z.infer<typeof StoredAiAuditCaseSchema>): AiAuditCase {
  return {
    id: data.id,
    title: data.title,
    unit: data.unit,
    scenario: data.scenario,
    category: data.category,
    statements: data.statements.map((st) => ({
      id: st.id,
      text: st.text,
      isFalse: st.isFalse,
      ...(st.critical ? { critical: true } : {}),
      explanation: st.explanation,
    })),
    explanation: data.explanation,
    references: data.references.map((r) => ({
      id: r.id,
      title: r.title,
      publisher: r.publisher,
      year: r.year,
      ...(r.url ? { url: r.url } : {}),
      ...(r.note ? { note: r.note } : {}),
    })),
    provenance: {
      generated: data.provenance.generated,
      ...(data.provenance.verified ? { verified: data.provenance.verified } : {}),
      staleAfter: data.provenance.staleAfter,
      sources: data.provenance.sources.map((r) => ({
        id: r.id,
        title: r.title,
        publisher: r.publisher,
        year: r.year,
        ...(r.url ? { url: r.url } : {}),
        ...(r.note ? { note: r.note } : {}),
      })),
    },
  };
}


// ─── Missions personalitzades (MissionRunner) ────────────────────────────────

const DialogueOptionSchema = z.object({
  id: z.string().min(1).max(80),
  text: z.string().min(3).max(500),
  isCorrect: z.boolean(),
  redLine: z.boolean().optional(),
  feedback: z.string().min(5).max(600),
});

const HintTextSchema = z.string().min(2).max(400).optional();

const DialogueStepSchema = z.object({
  id: z.string().min(2).max(80),
  kind: z.literal('dialogue'),
  speaker: z.string().min(2).max(120),
  speakerRole: z.string().min(2).max(120),
  prompt: z.string().min(5).max(900),
  options: z.array(DialogueOptionSchema).min(2).max(6),
  hintText: HintTextSchema,
});

const SequenceStepSchema = z.object({
  id: z.string().min(2).max(80),
  kind: z.literal('sequence'),
  instruction: z.string().min(5).max(500),
  items: z.array(z.object({ id: z.string().min(1).max(80), label: z.string().min(2).max(240) })).min(2).max(10),
  correctOrder: z.array(z.string().min(1).max(80)).min(2).max(10),
  redLineOnError: z.boolean().optional(),
  explanation: z.string().min(10).max(900),
  hintText: HintTextSchema,
});

const ClassifyStepSchema = z.object({
  id: z.string().min(2).max(80),
  kind: z.literal('classify'),
  instruction: z.string().min(5).max(500),
  buckets: z.array(z.object({ id: z.string().min(1).max(60), label: z.string().min(2).max(120) })).min(2).max(6),
  items: z.array(
    z.object({
      id: z.string().min(1).max(80),
      label: z.string().min(1).max(240),
      correctBucketId: z.string().min(1).max(60),
      redLineIfWrong: z.boolean().optional(),
      explanation: z.string().min(5).max(600),
    })
  ).min(2).max(12),
  hintText: HintTextSchema,
});

const InspectStepSchema = z.object({
  id: z.string().min(2).max(80),
  kind: z.literal('inspect'),
  instruction: z.string().min(5).max(500),
  documentTitle: z.string().min(2).max(200),
  documentText: z.string().min(10).max(1200),
  statements: z.array(
    z.object({
      id: z.string().min(1).max(80),
      text: z.string().min(5).max(500),
      isFalse: z.boolean(),
      critical: z.boolean().optional(),
      explanation: z.string().min(10).max(600),
    })
  ).min(2).max(6),
  explanation: z.string().min(10).max(900),
  hintText: HintTextSchema,
});

const NumericCheckStepSchema = z.object({
  id: z.string().min(2).max(80),
  kind: z.literal('numeric_check'),
  instruction: z.string().min(5).max(500),
  parameterLabel: z.string().min(2).max(160),
  unit: z.string().max(40),
  expectedValue: z.number(),
  tolerance: z.number().nonnegative(),
  redLineIfOutOfRange: z.boolean().optional(),
  explanation: z.string().min(10).max(900),
  hintText: HintTextSchema,
});

export const MissionStepSchema = z.discriminatedUnion('kind', [
  DialogueStepSchema,
  SequenceStepSchema,
  ClassifyStepSchema,
  InspectStepSchema,
  NumericCheckStepSchema,
]);

export const CustomMissionInputSchema = z
  .object({
    kind: z.literal('mission'),
    id: z.string().min(3).max(60).regex(/^[a-z0-9-]+$/),
    title: z.string().min(5).max(140),
    unit: z.string().min(1).max(80).optional(),
    tier: z.enum(['bronze', 'silver', 'gold']),
    briefing: z.string().min(20).max(900),
    curriculumTags: z.array(z.string().min(1).max(40)).max(8).optional(),
    learningObjective: z.string().min(5).max(300).optional(),
    cognitiveLevel: z
      .enum(['recordar', 'comprendre', 'aplicar', 'analitzar', 'avaluar'])
      .optional(),
    estimatedMinutes: z.number().int().min(1).max(240).optional(),
    passThresholdPct: z.number().min(0).max(100).optional(),
    requiredStepIds: z.array(z.string().min(1).max(80)).max(12).optional(),
    steps: z.array(MissionStepSchema).min(1).max(12),
    referenceIds: ReferenceIdsSchema.optional(),
    sources: z.array(CustomSourceSchema).min(1).max(6).optional(),
  })
  .refine((m) => (m.referenceIds?.length ?? 0) + (m.sources?.length ?? 0) >= 1, {
    message: 'Cal almenys una referència (`referenceIds`) o una font pròpia (`sources`).',
  })
  .refine(
    (m) => (m.requiredStepIds ?? []).every((id) => m.steps.some((step) => step.id === id)),
    { message: 'Cada pas indispensable ha de correspondre a un `id` de pas existent.' }
  );

function buildMission(
  input: z.infer<typeof CustomMissionInputSchema>,
  references: readonly OfficialReference[],
  todayIso: string,
  review: HumanReview | null
): MissionDefinition {
  return {
    id: input.id,
    title: input.title,
    unit: input.unit ?? simulatorConfig.cycleCode,
    tier: input.tier,
    briefing: input.briefing,
    ...(input.curriculumTags ? { curriculumTags: [...input.curriculumTags] } : {}),
    ...(input.learningObjective ? { learningObjective: input.learningObjective } : {}),
    ...(input.cognitiveLevel ? { cognitiveLevel: input.cognitiveLevel } : {}),
    ...(input.estimatedMinutes ? { estimatedMinutes: input.estimatedMinutes } : {}),
    ...(input.passThresholdPct !== undefined ? { passThresholdPct: input.passThresholdPct } : {}),
    ...(input.requiredStepIds && input.requiredStepIds.length > 0
      ? { requiredStepIds: [...input.requiredStepIds] }
      : {}),
    steps: input.steps as MissionStep[],
    references: [...references],
    provenance: review
      ? declaredProvenance(references, review)
      : buildProvenance(references, todayIso),
  };
}

const BUILTIN_MISSION_IDS = new Set<string>(
  contentMissions.map((m) => m.id)
);

/** Valida una missió ja construïda llegida de `localStorage`. */
export const StoredMissionSchema = z.object({
  id: z.string().min(3).max(60),
  title: z.string().min(1).max(200),
  unit: z.string().max(80),
  tier: z.enum(['bronze', 'silver', 'gold']),
  briefing: z.string().min(10).max(900),
  curriculumTags: z.array(z.string().min(1).max(40)).max(8).optional(),
  learningObjective: z.string().min(5).max(300).optional(),
  cognitiveLevel: z
    .enum(['recordar', 'comprendre', 'aplicar', 'analitzar', 'avaluar'])
    .optional(),
  estimatedMinutes: z.number().int().min(1).max(240).optional(),
  passThresholdPct: z.number().min(0).max(100).optional(),
  requiredStepIds: z.array(z.string().min(1).max(80)).max(12).optional(),
  steps: z.array(MissionStepSchema).min(1).max(12),
  references: z.array(StoredReferenceSchema),
  provenance: StoredProvenanceSchema,
});

/** Converteix una missió validada per zod al tipus intern `MissionDefinition`. */
export function toMissionDefinition(
  data: z.infer<typeof StoredMissionSchema>
): MissionDefinition {
  return {
    id: data.id,
    title: data.title,
    unit: data.unit,
    tier: data.tier,
    briefing: data.briefing,
    ...(data.curriculumTags ? { curriculumTags: [...data.curriculumTags] } : {}),
    ...(data.learningObjective ? { learningObjective: data.learningObjective } : {}),
    ...(data.cognitiveLevel ? { cognitiveLevel: data.cognitiveLevel } : {}),
    ...(data.estimatedMinutes ? { estimatedMinutes: data.estimatedMinutes } : {}),
    ...(data.passThresholdPct !== undefined ? { passThresholdPct: data.passThresholdPct } : {}),
    ...(data.requiredStepIds && data.requiredStepIds.length > 0
      ? { requiredStepIds: [...data.requiredStepIds] }
      : {}),
    steps: data.steps as MissionStep[],
    references: data.references.map((r) => ({
      id: r.id,
      title: r.title,
      publisher: r.publisher,
      year: r.year,
      ...(r.url ? { url: r.url } : {}),
      ...(r.note ? { note: r.note } : {}),
    })),
    provenance: {
      generated: data.provenance.generated,
      ...(data.provenance.verified ? { verified: data.provenance.verified } : {}),
      staleAfter: data.provenance.staleAfter,
      sources: data.provenance.sources.map((r) => ({
        id: r.id,
        title: r.title,
        publisher: r.publisher,
        year: r.year,
        ...(r.url ? { url: r.url } : {}),
        ...(r.note ? { note: r.note } : {}),
      })),
    },
  };
}


// ─── Editor Visual no-code: helpers de conversió i validació ─────────────────

export interface VisualSourceInput {
  label: string;
  organism: string;
  citation: string;
  url?: string;
}

function splitReferences(references: readonly OfficialReference[]): {
  referenceIds: string[];
  sources: VisualSourceInput[];
} {
  const referenceIds = references.filter((r) => !r.id.startsWith('own-')).map((r) => r.id);
  const sources = references
    .filter((r) => r.id.startsWith('own-'))
    .map((r) => ({
      label: r.title,
      organism: r.publisher,
      citation: r.note ?? r.title,
      ...(r.url ? { url: r.url } : {}),
    }));
  return { referenceIds, sources };
}

/**
 * Converteix una missió ja construïda (per exemple, una de personalitzada que
 * el docent vol editar) en l'entrada de `CustomMissionInputSchema`, sense JSON
 * manual. És el pont entre la Biblioteca i l'Editor Visual.
 */
export function missionDefinitionToInput(mission: MissionDefinition): Record<string, unknown> {
  const { referenceIds, sources } = splitReferences(mission.references);
  return {
    kind: 'mission',
    id: mission.id,
    title: mission.title,
    unit: mission.unit,
    tier: mission.tier,
    briefing: mission.briefing,
    ...(mission.curriculumTags ? { curriculumTags: [...mission.curriculumTags] } : {}),
    ...(mission.learningObjective ? { learningObjective: mission.learningObjective } : {}),
    ...(mission.cognitiveLevel ? { cognitiveLevel: mission.cognitiveLevel } : {}),
    ...(mission.estimatedMinutes ? { estimatedMinutes: mission.estimatedMinutes } : {}),
    ...(mission.passThresholdPct !== undefined ? { passThresholdPct: mission.passThresholdPct } : {}),
    ...(mission.requiredStepIds && mission.requiredStepIds.length > 0
      ? { requiredStepIds: [...mission.requiredStepIds] }
      : {}),
    steps: mission.steps.map((step) => ({ ...step })),
    ...(referenceIds.length > 0 ? { referenceIds } : {}),
    ...(sources.length > 0 ? { sources } : {}),
  };
}

/** Converteix un cas «Audita la IA» construït en l'entrada `CustomAiAuditInputSchema`. */
export function aiAuditCaseToInput(aiCase: AiAuditCase): Record<string, unknown> {
  const { referenceIds, sources } = splitReferences(aiCase.references);
  return {
    kind: 'ai-audit',
    id: aiCase.id,
    title: aiCase.title,
    unit: aiCase.unit,
    scenario: aiCase.scenario,
    category: aiCase.category,
    statements: aiCase.statements.map((st) => ({
      text: st.text,
      isFalse: st.isFalse,
      ...(st.critical ? { critical: true } : {}),
      explanation: st.explanation,
    })),
    explanation: aiCase.explanation,
    ...(referenceIds.length > 0 ? { referenceIds } : {}),
    ...(sources.length > 0 ? { sources } : {}),
  };
}

/**
 * Valida l'esborrany d'una Missió creat a l'Editor Visual amb zod i el
 * converteix en `MissionDefinition` amb procedència `unverified` (pendent de
 * revisió docent). No escriu res: el consumidor decideix desar-lo.
 */
export function validateVisualMissionInput(
  input: unknown,
  todayIso: string
): CustomCasesParseResult {
  const parsed = CustomMissionInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map(issueToText) };
  }
  return parseCustomCasesJson(JSON.stringify({ missions: [input] }), todayIso);
}

/** Valida l'esborrany d'un Cas «Audita la IA» de l'Editor Visual amb zod. */
export function validateVisualAiAuditInput(
  input: unknown,
  todayIso: string
): CustomCasesParseResult {
  const parsed = CustomAiAuditInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map(issueToText) };
  }
  return parseCustomCasesJson(JSON.stringify({ cases: [input] }), todayIso);
}
