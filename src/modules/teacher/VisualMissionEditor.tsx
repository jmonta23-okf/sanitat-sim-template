/**
 * VisualMissionEditor.tsx — Pestanya 3 · Editor Visual no-code.
 *
 * Formulari guiat en català per crear o editar una Missió (les 5 mecàniques:
 * dialogue, sequence, classify, inspect, numeric_check) o un Cas «Audita la
 * IA» SENSE tocar JSON. Valida amb zod, mostra una previsualització ràpida i
 * desa a `customCasesStore` sempre com a `unverified` (pendent de revisió
 * docent) fins que el docent el revisi a la Biblioteca.
 */

import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, Plus, Save, Trash2 } from 'lucide-react';
import { contentReferences } from '../../content/references';
import { AI_ERROR_CATEGORIES, type AiErrorCategory } from '../../lib/aiAuditEngine';
import {
  aiAuditCaseToInput,
  missionDefinitionToInput,
  validateVisualAiAuditInput,
  validateVisualMissionInput,
} from '../../lib/customCasesSchema';
import {
  addCustomCases,
  readCustomCases,
  subscribeCustomCases,
  type StoredCustomCases,
} from '../../lib/customCasesStore';
import type { MissionStep } from '../../lib/missionEngine';
import { useEffect } from 'react';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

type EditorKind = 'mission' | 'ai-audit';
type StepKind = MissionStep['kind'];

const STEP_KINDS: { id: StepKind; label: string }[] = [
  { id: 'dialogue', label: 'Diàleg (tria una opció)' },
  { id: 'sequence', label: 'Seqüència (ordena passos)' },
  { id: 'classify', label: 'Classificació (cubetes)' },
  { id: 'inspect', label: 'Inspecció (afirmacions falses)' },
  { id: 'numeric_check', label: 'Comprovació numèrica' },
];

interface OptionDraft {
  id: string;
  text: string;
  isCorrect: boolean;
  redLine: boolean;
  feedback: string;
}
interface PairDraft {
  id: string;
  label: string;
}
interface ClassifyItemDraft {
  id: string;
  label: string;
  correctBucketId: string;
  redLineIfWrong: boolean;
  explanation: string;
}
interface StatementDraft {
  id: string;
  text: string;
  isFalse: boolean;
  critical: boolean;
  explanation: string;
}
interface StepDraft {
  id: string;
  kind: StepKind;
  hintText: string;
  speaker: string;
  speakerRole: string;
  prompt: string;
  options: OptionDraft[];
  instruction: string;
  items: PairDraft[];
  redLineOnError: boolean;
  explanation: string;
  buckets: PairDraft[];
  classifyItems: ClassifyItemDraft[];
  documentTitle: string;
  documentText: string;
  statements: StatementDraft[];
  parameterLabel: string;
  unit: string;
  expectedValue: string;
  tolerance: string;
  redLineIfOutOfRange: boolean;
}
interface SourceDraft {
  label: string;
  organism: string;
  citation: string;
  url: string;
}

function emptyStep(kind: StepKind, index: number): StepDraft {
  const n = index + 1;
  return {
    id: `pas-${n}`,
    kind,
    hintText: '',
    speaker: '',
    speakerRole: '',
    prompt: '',
    options:
      kind === 'dialogue'
        ? [
            { id: 'opcio-1', text: '', isCorrect: true, redLine: false, feedback: '' },
            { id: 'opcio-2', text: '', isCorrect: false, redLine: false, feedback: '' },
          ]
        : [],
    instruction: '',
    items: kind === 'sequence' ? [{ id: 'item-1', label: '' }, { id: 'item-2', label: '' }] : [],
    redLineOnError: false,
    explanation: '',
    buckets:
      kind === 'classify'
        ? [{ id: 'cubeta-1', label: '' }, { id: 'cubeta-2', label: '' }]
        : [],
    classifyItems:
      kind === 'classify'
        ? [
            { id: 'el-1', label: '', correctBucketId: 'cubeta-1', redLineIfWrong: false, explanation: '' },
            { id: 'el-2', label: '', correctBucketId: 'cubeta-2', redLineIfWrong: false, explanation: '' },
          ]
        : [],
    documentTitle: '',
    documentText: '',
    statements:
      kind === 'inspect'
        ? [
            { id: 'af-1', text: '', isFalse: false, critical: false, explanation: '' },
            { id: 'af-2', text: '', isFalse: true, critical: false, explanation: '' },
          ]
        : [],
    parameterLabel: '',
    unit: '',
    expectedValue: '',
    tolerance: '0',
    redLineIfOutOfRange: false,
  };
}

interface CaseStatementDraft {
  text: string;
  isFalse: boolean;
  critical: boolean;
  explanation: string;
}

const EMPTY_CASE_STATEMENTS = (): CaseStatementDraft[] => [
  { text: '', isFalse: false, critical: false, explanation: '' },
  { text: '', isFalse: true, critical: false, explanation: '' },
  { text: '', isFalse: false, critical: false, explanation: '' },
  { text: '', isFalse: false, critical: false, explanation: '' },
];

function parseTags(value: string): string[] {
  return value
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

function toNumberOrUndefined(value: string): number | undefined {
  const v = value.trim().replace(',', '.');
  if (v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function buildStep(draft: StepDraft): { step?: MissionStep; error?: string } {
  const hint = draft.hintText.trim();
  const withHint = <T extends object>(obj: T): T & { hintText?: string } =>
    hint.length > 0 ? { ...obj, hintText: hint } : obj;
  if (draft.kind === 'dialogue') {
    return {
      step: withHint({
        id: draft.id,
        kind: 'dialogue' as const,
        speaker: draft.speaker,
        speakerRole: draft.speakerRole,
        prompt: draft.prompt,
        options: draft.options.map((o) => ({
          id: o.id,
          text: o.text,
          isCorrect: o.isCorrect,
          ...(o.redLine ? { redLine: true } : {}),
          feedback: o.feedback,
        })),
      }),
    };
  }
  if (draft.kind === 'sequence') {
    return {
      step: withHint({
        id: draft.id,
        kind: 'sequence' as const,
        instruction: draft.instruction,
        items: draft.items.map((i) => ({ id: i.id, label: i.label })),
        correctOrder: draft.items.map((i) => i.id),
        ...(draft.redLineOnError ? { redLineOnError: true } : {}),
        explanation: draft.explanation,
      }),
    };
  }
  if (draft.kind === 'classify') {
    return {
      step: withHint({
        id: draft.id,
        kind: 'classify' as const,
        instruction: draft.instruction,
        buckets: draft.buckets.map((b) => ({ id: b.id, label: b.label })),
        items: draft.classifyItems.map((it) => ({
          id: it.id,
          label: it.label,
          correctBucketId: it.correctBucketId,
          ...(it.redLineIfWrong ? { redLineIfWrong: true } : {}),
          explanation: it.explanation,
        })),
      }),
    };
  }
  if (draft.kind === 'inspect') {
    return {
      step: withHint({
        id: draft.id,
        kind: 'inspect' as const,
        instruction: draft.instruction,
        documentTitle: draft.documentTitle,
        documentText: draft.documentText,
        statements: draft.statements.map((st) => ({
          id: st.id,
          text: st.text,
          isFalse: st.isFalse,
          ...(st.critical ? { critical: true } : {}),
          explanation: st.explanation,
        })),
        explanation: draft.explanation,
      }),
    };
  }
  const expected = toNumberOrUndefined(draft.expectedValue);
  const tolerance = toNumberOrUndefined(draft.tolerance);
  if (expected === undefined) return { error: `Pas «${draft.id}»: el valor esperat ha de ser un número.` };
  if (tolerance === undefined) return { error: `Pas «${draft.id}»: la tolerància ha de ser un número.` };
  return {
    step: withHint({
      id: draft.id,
      kind: 'numeric_check' as const,
      instruction: draft.instruction,
      parameterLabel: draft.parameterLabel,
      unit: draft.unit,
      expectedValue: expected,
      tolerance,
      ...(draft.redLineIfOutOfRange ? { redLineIfOutOfRange: true } : {}),
      explanation: draft.explanation,
    }),
  };
}

function missionDraftFromInput(input: Record<string, unknown>): {
  fields: {
    id: string;
    title: string;
    unit: string;
    tier: 'bronze' | 'silver' | 'gold';
    briefing: string;
    learningObjective: string;
    cognitiveLevel: string;
    estimatedMinutes: string;
    curriculumTags: string;
    passThresholdPct: string;
    requiredStepIds: string[];
  };
  steps: StepDraft[];
  referenceIds: string[];
  sources: SourceDraft[];
} {
  const str = (v: unknown): string => (typeof v === 'string' ? v : '');
  const stepsRaw = Array.isArray(input.steps) ? input.steps : [];
  const steps: StepDraft[] = stepsRaw.map((raw, i) => {
    const s = (raw ?? {}) as Record<string, unknown>;
    const kind = (typeof s.kind === 'string' ? s.kind : 'dialogue') as StepKind;
    const base = emptyStep(kind, i);
    base.id = str(s.id) || base.id;
    base.hintText = str(s.hintText);
    base.speaker = str(s.speaker);
    base.speakerRole = str(s.speakerRole);
    base.prompt = str(s.prompt);
    base.instruction = str(s.instruction);
    base.explanation = str(s.explanation);
    base.redLineOnError = s.redLineOnError === true;
    base.documentTitle = str(s.documentTitle);
    base.documentText = str(s.documentText);
    base.parameterLabel = str(s.parameterLabel);
    base.unit = str(s.unit);
    base.expectedValue = typeof s.expectedValue === 'number' ? String(s.expectedValue) : '';
    base.tolerance = typeof s.tolerance === 'number' ? String(s.tolerance) : '0';
    base.redLineIfOutOfRange = s.redLineIfOutOfRange === true;
    if (Array.isArray(s.options)) {
      base.options = s.options.map((oRaw, j) => {
        const o = (oRaw ?? {}) as Record<string, unknown>;
        return {
          id: str(o.id) || `opcio-${j + 1}`,
          text: str(o.text),
          isCorrect: o.isCorrect === true,
          redLine: o.redLine === true,
          feedback: str(o.feedback),
        };
      });
    }
    if (Array.isArray(s.items)) {
      base.items = s.items.map((iRaw, j) => {
        const it = (iRaw ?? {}) as Record<string, unknown>;
        return { id: str(it.id) || `item-${j + 1}`, label: str(it.label) };
      });
      // Respecta l'ordre correcte si existeix.
      if (Array.isArray(s.correctOrder)) {
        const order = s.correctOrder.filter((x): x is string => typeof x === 'string');
        base.items.sort((a, b) => {
          const ia = order.indexOf(a.id);
          const ib = order.indexOf(b.id);
          return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        });
      }
    }
    if (Array.isArray(s.buckets)) {
      base.buckets = s.buckets.map((bRaw, j) => {
        const b = (bRaw ?? {}) as Record<string, unknown>;
        return { id: str(b.id) || `cubeta-${j + 1}`, label: str(b.label) };
      });
    }
    if (Array.isArray(s.items) && kind === 'classify') {
      base.classifyItems = s.items.map((itRaw, j) => {
        const it = (itRaw ?? {}) as Record<string, unknown>;
        return {
          id: str(it.id) || `el-${j + 1}`,
          label: str(it.label),
          correctBucketId: str(it.correctBucketId),
          redLineIfWrong: it.redLineIfWrong === true,
          explanation: str(it.explanation),
        };
      });
    }
    if (Array.isArray(s.statements)) {
      base.statements = s.statements.map((stRaw, j) => {
        const st = (stRaw ?? {}) as Record<string, unknown>;
        return {
          id: str(st.id) || `af-${j + 1}`,
          text: str(st.text),
          isFalse: st.isFalse === true,
          critical: st.critical === true,
          explanation: str(st.explanation),
        };
      });
    }
    return base;
  });
  const refs = Array.isArray(input.referenceIds)
    ? input.referenceIds.filter((r): r is string => typeof r === 'string')
    : [];
  const sources: SourceDraft[] = Array.isArray(input.sources)
    ? input.sources.map((sRaw) => {
        const s = (sRaw ?? {}) as Record<string, unknown>;
        return {
          label: str(s.label),
          organism: str(s.organism),
          citation: str(s.citation),
          url: str(s.url),
        };
      })
    : [];
  return {
    fields: {
      id: str(input.id),
      title: str(input.title),
      unit: str(input.unit),
      tier:
        input.tier === 'silver' || input.tier === 'gold' ? input.tier : 'bronze',
      briefing: str(input.briefing),
      learningObjective: str(input.learningObjective),
      cognitiveLevel: str(input.cognitiveLevel),
      estimatedMinutes: typeof input.estimatedMinutes === 'number' ? String(input.estimatedMinutes) : '',
      curriculumTags: Array.isArray(input.curriculumTags)
        ? input.curriculumTags.filter((t): t is string => typeof t === 'string').join(', ')
        : '',
      passThresholdPct:
        typeof input.passThresholdPct === 'number' ? String(input.passThresholdPct) : '',
      requiredStepIds: Array.isArray(input.requiredStepIds)
        ? input.requiredStepIds.filter((t): t is string => typeof t === 'string')
        : [],
    },
    steps,
    referenceIds: refs,
    sources,
  };
}

function caseDraftFromInput(input: Record<string, unknown>): {
  fields: {
    id: string;
    title: string;
    unit: string;
    scenario: string;
    category: AiErrorCategory;
    explanation: string;
  };
  statements: CaseStatementDraft[];
  referenceIds: string[];
  sources: SourceDraft[];
} {
  const str = (v: unknown): string => (typeof v === 'string' ? v : '');
  const statementsRaw = Array.isArray(input.statements) ? input.statements : [];
  const statements: CaseStatementDraft[] = statementsRaw.map((sRaw) => {
    const s = (sRaw ?? {}) as Record<string, unknown>;
    return {
      text: str(s.text),
      isFalse: s.isFalse === true,
      critical: s.critical === true,
      explanation: str(s.explanation),
    };
  });
  while (statements.length < 4) statements.push({ text: '', isFalse: false, critical: false, explanation: '' });
  const category =
    AI_ERROR_CATEGORIES.find((c) => c.id === input.category)?.id ?? AI_ERROR_CATEGORIES[0].id;
  const refs = Array.isArray(input.referenceIds)
    ? input.referenceIds.filter((r): r is string => typeof r === 'string')
    : [];
  const sources: SourceDraft[] = Array.isArray(input.sources)
    ? input.sources.map((sRaw) => {
        const s = (sRaw ?? {}) as Record<string, unknown>;
        return {
          label: str(s.label),
          organism: str(s.organism),
          citation: str(s.citation),
          url: str(s.url),
        };
      })
    : [];
  return {
    fields: {
      id: str(input.id),
      title: str(input.title),
      unit: str(input.unit),
      scenario: str(input.scenario),
      category,
      explanation: str(input.explanation),
    },
    statements: statements.slice(0, 4),
    referenceIds: refs,
    sources,
  };
}

export default function VisualMissionEditor() {
  const [kind, setKind] = useState<EditorKind>('mission');
  const [custom, setCustom] = useState<StoredCustomCases>(() => readCustomCases());
  const [message, setMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Camps comuns de missió
  const [missionId, setMissionId] = useState('missio-nova');
  const [title, setTitle] = useState('');
  const [unit, setUnit] = useState('Unitat 1');
  const [tier, setTier] = useState<'bronze' | 'silver' | 'gold'>('bronze');
  const [briefing, setBriefing] = useState('');
  const [learningObjective, setLearningObjective] = useState('');
  const [cognitiveLevel, setCognitiveLevel] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('10');
  const [curriculumTags, setCurriculumTags] = useState('');
  const [passThresholdPct, setPassThresholdPct] = useState('70');
  const [requiredStepIds, setRequiredStepIds] = useState<string[]>([]);
  const [steps, setSteps] = useState<StepDraft[]>(() => [emptyStep('dialogue', 0)]);

  // Camps de cas «Audita la IA»
  const [caseId, setCaseId] = useState('cas-nou');
  const [caseTitle, setCaseTitle] = useState('');
  const [caseUnit, setCaseUnit] = useState('Unitat 1');
  const [scenario, setScenario] = useState('');
  const [category, setCategory] = useState<AiErrorCategory>(AI_ERROR_CATEGORIES[0].id);
  const [caseExplanation, setCaseExplanation] = useState('');
  const [caseStatements, setCaseStatements] = useState<CaseStatementDraft[]>(EMPTY_CASE_STATEMENTS);

  // Fonts
  const [referenceIds, setReferenceIds] = useState<string[]>([]);
  const [sources, setSources] = useState<SourceDraft[]>([]);

  useEffect(() => subscribeCustomCases(() => setCustom(readCustomCases())), []);

  const customMissions = useMemo(() => custom.missions ?? [], [custom]);
  const editOptions = useMemo(
    () => [
      ...customMissions.map((m) => ({ key: `mission:${m.id}`, label: `Missió · ${m.title}` })),
      ...custom.aiAuditCases.map((c) => ({ key: `ai-audit:${c.id}`, label: `Cas · ${c.title}` })),
    ],
    [custom, customMissions]
  );

  const loadExisting = (key: string) => {
    if (key === '') return;
    const [type, ...rest] = key.split(':');
    const id = rest.join(':');
    if (type === 'mission') {
      const mission = customMissions.find((m) => m.id === id);
      if (!mission) return;
      const loaded = missionDraftFromInput(missionDefinitionToInput(mission));
      setKind('mission');
      setMissionId(loaded.fields.id);
      setTitle(loaded.fields.title);
      setUnit(loaded.fields.unit);
      setTier(loaded.fields.tier);
      setBriefing(loaded.fields.briefing);
      setLearningObjective(loaded.fields.learningObjective);
      setCognitiveLevel(loaded.fields.cognitiveLevel);
      setEstimatedMinutes(loaded.fields.estimatedMinutes);
      setCurriculumTags(loaded.fields.curriculumTags);
      setPassThresholdPct(loaded.fields.passThresholdPct);
      setRequiredStepIds(loaded.fields.requiredStepIds);
      setSteps(loaded.steps.length > 0 ? loaded.steps : [emptyStep('dialogue', 0)]);
      setReferenceIds(loaded.referenceIds);
      setSources(loaded.sources);
      setMessage(`Missió «${mission.title}» carregada a l’editor. En desar-la tornarà a quedar pendent de revisió docent.`);
      setErrors([]);
    } else if (type === 'ai-audit') {
      const aiCase = custom.aiAuditCases.find((c) => c.id === id);
      if (!aiCase) return;
      const loaded = caseDraftFromInput(aiAuditCaseToInput(aiCase));
      setKind('ai-audit');
      setCaseId(loaded.fields.id);
      setCaseTitle(loaded.fields.title);
      setCaseUnit(loaded.fields.unit);
      setScenario(loaded.fields.scenario);
      setCategory(loaded.fields.category);
      setCaseExplanation(loaded.fields.explanation);
      setCaseStatements(loaded.statements);
      setReferenceIds(loaded.referenceIds);
      setSources(loaded.sources);
      setMessage(`Cas «${aiCase.title}» carregat a l’editor. En desar-lo tornarà a quedar pendent de revisió docent.`);
      setErrors([]);
    }
  };

  const resetForm = () => {
    setTitle('');
    setBriefing('');
    setLearningObjective('');
    setCognitiveLevel('');
    setEstimatedMinutes('10');
    setCurriculumTags('');
    setPassThresholdPct('70');
    setRequiredStepIds([]);
    setSteps([emptyStep('dialogue', 0)]);
    setCaseTitle('');
    setScenario('');
    setCaseExplanation('');
    setCaseStatements(EMPTY_CASE_STATEMENTS());
    setReferenceIds([]);
    setSources([]);
    setMessage(null);
    setErrors([]);
    setPreviewOpen(false);
  };

  const updateStep = (index: number, patch: Partial<StepDraft>) => {
    setSteps((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };
  const moveStep = (index: number, delta: number) => {
    setSteps((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };
  const addStep = (stepKind: StepKind) => {
    setSteps((prev) => [...prev, emptyStep(stepKind, prev.length)]);
  };
  const removeStep = (index: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  };

  const sourcesPayload = (): { label: string; organism: string; citation: string; url?: string }[] =>
    sources
      .filter((s) => s.label.trim() !== '' || s.citation.trim() !== '')
      .map((s) => ({
        label: s.label.trim(),
        organism: s.organism.trim(),
        citation: s.citation.trim(),
        ...(s.url.trim() !== '' ? { url: s.url.trim() } : {}),
      }));

  const buildPayload = (): { payload?: Record<string, unknown>; error?: string } => {
    const src = sourcesPayload();
    if (kind === 'mission') {
      const built: MissionStep[] = [];
      for (const draft of steps) {
        const result = buildStep(draft);
        if (!result.step) return { error: result.error ?? 'Pas no vàlid.' };
        built.push(result.step);
      }
      const payload: Record<string, unknown> = {
        kind: 'mission',
        id: missionId.trim().toLowerCase(),
        title: title.trim(),
        unit: unit.trim() || undefined,
        tier,
        briefing: briefing.trim(),
        ...(learningObjective.trim() ? { learningObjective: learningObjective.trim() } : {}),
        ...(cognitiveLevel ? { cognitiveLevel } : {}),
        ...(toNumberOrUndefined(estimatedMinutes) !== undefined
          ? { estimatedMinutes: toNumberOrUndefined(estimatedMinutes) }
          : {}),
        ...(parseTags(curriculumTags).length > 0
          ? { curriculumTags: parseTags(curriculumTags) }
          : {}),
        ...(toNumberOrUndefined(passThresholdPct) !== undefined
          ? { passThresholdPct: toNumberOrUndefined(passThresholdPct) }
          : {}),
        ...(requiredStepIds.length > 0 ? { requiredStepIds } : {}),
        steps: built,
        ...(referenceIds.length > 0 ? { referenceIds } : {}),
        ...(src.length > 0 ? { sources: src } : {}),
      };
      return { payload };
    }
    const payload: Record<string, unknown> = {
      kind: 'ai-audit',
      id: caseId.trim().toLowerCase(),
      title: caseTitle.trim(),
      ...(caseUnit.trim() ? { unit: caseUnit.trim() } : {}),
      scenario: scenario.trim(),
      category,
      statements: caseStatements.map((st) => ({
        text: st.text.trim(),
        isFalse: st.isFalse,
        ...(st.critical ? { critical: true } : {}),
        explanation: st.explanation.trim(),
      })),
      explanation: caseExplanation.trim(),
      ...(referenceIds.length > 0 ? { referenceIds } : {}),
      ...(src.length > 0 ? { sources: src } : {}),
    };
    return { payload };
  };

  const handleSave = () => {
    const built = buildPayload();
    if (!built.payload) {
      setErrors([built.error ?? 'Revisa el formulari.']);
      setMessage(null);
      return;
    }
    const res =
      kind === 'mission'
        ? validateVisualMissionInput(built.payload, TODAY_ISO)
        : validateVisualAiAuditInput(built.payload, TODAY_ISO);
    if (!res.ok) {
      setErrors(res.errors);
      setMessage(null);
      return;
    }
    addCustomCases(res.bundle);
    setCustom((prev) => readCustomCases() ?? prev);
    setErrors([]);
    setMessage(
      kind === 'mission'
        ? 'Missió desada com a pendent de revisió docent (unverified). Revisa-la a la Biblioteca per validar-la.'
        : 'Cas desat com a pendent de revisió docent (unverified). Revisa’l a la Biblioteca per validar-lo.'
    );
  };

  const previewSummary = (): string[] => {
    if (kind === 'mission') {
      return [
        `Missió «${title || '(sense títol)'}» · ${tier === 'bronze' ? 'Bronze' : tier === 'silver' ? 'Plata' : 'Or'} · ${unit}`,
        `Briefing: ${briefing || '(buit)'}`,
        ...steps.map((s, i) => `Pas ${i + 1} (${s.kind}): ${s.id}`),
      ];
    }
    return [
      `Cas «${caseTitle || '(sense títol)'}» · ${category}`,
      `Escenari: ${scenario || '(buit)'}`,
      ...caseStatements.map((st, i) => `Afirmació ${i + 1}: ${st.isFalse ? 'falsa' : 'certa'} — ${st.text || '(buit)'}`),
    ];
  };

  return (
    <div className="space-y-4" data-testid="teacher-editor-tab">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-base font-bold text-slate-900">Editor Visual</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          Crea o edita una missió (les 5 mecàniques) o un cas «Audita la IA» sense tocar JSON. Tot
          el que es desa queda <strong>pendent de revisió docent</strong> fins que el revisis a la
          Biblioteca.
        </p>

        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-slate-600">
            Tipus de recurs
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as EditorKind)}
              className="mt-1 block rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="mission">Missió</option>
              <option value="ai-audit">Cas «Audita la IA»</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Editar un element existent
            <select
              value=""
              onChange={(e) => loadExisting(e.target.value)}
              className="mt-1 block max-w-xs rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="">— Nou des de zero —</option>
              {editOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        {kind === 'mission' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-600">
                Identificador (minúscules, guions)
                <input
                  value={missionId}
                  onChange={(e) => setMissionId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Títol
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Unitat
                <input
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Nivell
                <select
                  value={tier}
                  onChange={(e) => setTier(e.target.value as 'bronze' | 'silver' | 'gold')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                >
                  <option value="bronze">Bronze</option>
                  <option value="silver">Plata</option>
                  <option value="gold">Or</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-600 sm:col-span-2">
                Briefing (situació inicial)
                <textarea
                  value={briefing}
                  onChange={(e) => setBriefing(e.target.value)}
                  rows={2}
                  className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600 sm:col-span-2">
                Objectiu d’aprenentatge
                <input
                  value={learningObjective}
                  onChange={(e) => setLearningObjective(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Nivell cognitiu
                <select
                  value={cognitiveLevel}
                  onChange={(e) => setCognitiveLevel(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                >
                  <option value="">— Opcional —</option>
                  <option value="recordar">Recordar</option>
                  <option value="comprendre">Comprendre</option>
                  <option value="aplicar">Aplicar</option>
                  <option value="analitzar">Analitzar</option>
                  <option value="avaluar">Avaluar</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Temps estimat (min)
                <input
                  value={estimatedMinutes}
                  onChange={(e) => setEstimatedMinutes(e.target.value)}
                  inputMode="numeric"
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Etiquetes curriculars (separades per coma, opcionals)
                <input
                  value={curriculumTags}
                  onChange={(e) => setCurriculumTags(e.target.value)}
                  placeholder="RA1, RA2"
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Llindar d’aprovació (%)
                <input
                  value={passThresholdPct}
                  onChange={(e) => setPassThresholdPct(e.target.value)}
                  inputMode="numeric"
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </label>
            </div>

            {steps.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Passos indispensables (requiredStepIds)
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {steps.map((s) => {
                    const checked = requiredStepIds.includes(s.id);
                    return (
                      <label key={s.id} className="flex items-center gap-1 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setRequiredStepIds((prev) =>
                              e.target.checked
                                ? [...prev, s.id]
                                : prev.filter((id) => id !== s.id)
                            );
                          }}
                        />
                        {s.id}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Passos ({steps.length})
                </h4>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Tipus de pas nou"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) addStep(e.target.value as StepKind);
                      e.target.value = '';
                    }}
                    className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                  >
                    <option value="">+ Afegeix un pas…</option>
                    {STEP_KINDS.map((sk) => (
                      <option key={sk.id} value={sk.id}>
                        {sk.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {steps.map((step, index) => (
                <div key={`${step.id}-${index}`} className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-800">
                      Pas {index + 1} · {STEP_KINDS.find((s) => s.id === step.kind)?.label}
                    </p>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Pujar el pas ${index + 1}`}
                        onClick={() => moveStep(index, -1)}
                        className="rounded border border-slate-300 p-1 text-slate-600 hover:bg-slate-50"
                      >
                        <ArrowUp size={12} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Baixar el pas ${index + 1}`}
                        onClick={() => moveStep(index, 1)}
                        className="rounded border border-slate-300 p-1 text-slate-600 hover:bg-slate-50"
                      >
                        <ArrowDown size={12} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Esborrar el pas ${index + 1}`}
                        onClick={() => removeStep(index)}
                        className="rounded border border-red-300 bg-red-50 p-1 text-red-700 hover:bg-red-100"
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-slate-600">
                      Id del pas
                      <input
                        value={step.id}
                        onChange={(e) => updateStep(index, { id: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-600">
                      Pista (hintText, opcional)
                      <input
                        value={step.hintText}
                        onChange={(e) => updateStep(index, { hintText: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                      />
                    </label>
                  </div>

                  {step.kind === 'dialogue' && (
                    <div className="mt-2 space-y-2">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold text-slate-600">
                          Qui parla
                          <input
                            value={step.speaker}
                            onChange={(e) => updateStep(index, { speaker: e.target.value })}
                            className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                          />
                        </label>
                        <label className="text-xs font-semibold text-slate-600">
                          Rol de qui parla
                          <input
                            value={step.speakerRole}
                            onChange={(e) => updateStep(index, { speakerRole: e.target.value })}
                            className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                          />
                        </label>
                      </div>
                      <label className="block text-xs font-semibold text-slate-600">
                        Pregunta
                        <textarea
                          value={step.prompt}
                          onChange={(e) => updateStep(index, { prompt: e.target.value })}
                          rows={2}
                          className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm"
                        />
                      </label>
                      <div className="space-y-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-600">Opcions</p>
                        {step.options.map((opt, oi) => (
                          <div key={oi} className="rounded border border-slate-200 p-2">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                              <input
                                aria-label={`Id de l’opció ${oi + 1}`}
                                value={opt.id}
                                onChange={(e) => {
                                  const copy = [...step.options];
                                  copy[oi] = { ...opt, id: e.target.value };
                                  updateStep(index, { options: copy });
                                }}
                                placeholder="id"
                                className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                              />
                              <input
                                aria-label={`Text de l’opció ${oi + 1}`}
                                value={opt.text}
                                onChange={(e) => {
                                  const copy = [...step.options];
                                  copy[oi] = { ...opt, text: e.target.value };
                                  updateStep(index, { options: copy });
                                }}
                                placeholder="text"
                                className="rounded-md border border-slate-300 px-2 py-1 text-sm sm:col-span-2"
                              />
                            </div>
                            <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <input
                                aria-label={`Retroacció de l’opció ${oi + 1}`}
                                value={opt.feedback}
                                onChange={(e) => {
                                  const copy = [...step.options];
                                  copy[oi] = { ...opt, feedback: e.target.value };
                                  updateStep(index, { options: copy });
                                }}
                                placeholder="retroacció explicativa"
                                className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                              />
                              <div className="flex flex-wrap items-center gap-3 text-sm">
                                <label className="flex items-center gap-1">
                                  <input
                                    type="checkbox"
                                    checked={opt.isCorrect}
                                    onChange={(e) => {
                                      const copy = [...step.options];
                                      copy[oi] = { ...opt, isCorrect: e.target.checked };
                                      updateStep(index, { options: copy });
                                    }}
                                  />
                                  Correcta
                                </label>
                                <label className="flex items-center gap-1">
                                  <input
                                    type="checkbox"
                                    checked={opt.redLine}
                                    onChange={(e) => {
                                      const copy = [...step.options];
                                      copy[oi] = { ...opt, redLine: e.target.checked };
                                      updateStep(index, { options: copy });
                                    }}
                                  />
                                  Línia Vermella
                                </label>
                                <button
                                  type="button"
                                  aria-label={`Esborrar l’opció ${oi + 1}`}
                                  onClick={() =>
                                    updateStep(index, {
                                      options: step.options.filter((_, j) => j !== oi),
                                    })
                                  }
                                  className="text-slate-600 hover:text-red-700"
                                >
                                  <Trash2 size={12} aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateStep(index, {
                              options: [
                                ...step.options,
                                { id: `opcio-${step.options.length + 1}`, text: '', isCorrect: false, redLine: false, feedback: '' },
                              ],
                            })
                          }
                          className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Plus size={12} aria-hidden="true" /> Afegeix una opció
                        </button>
                      </div>
                    </div>
                  )}

                  {(step.kind === 'sequence' || step.kind === 'classify' || step.kind === 'inspect' || step.kind === 'numeric_check') && (
                    <label className="mt-2 block text-xs font-semibold text-slate-600">
                      Instrucció
                      <input
                        value={step.instruction}
                        onChange={(e) => updateStep(index, { instruction: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                      />
                    </label>
                  )}

                  {step.kind === 'sequence' && (
                    <div className="mt-2 space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Passos en l’ordre correcte (ordena amb les fletxes)
                      </p>
                      {step.items.map((it, ii) => (
                        <div key={ii} className="flex items-center gap-2">
                          <input
                            aria-label={`Id del pas ${ii + 1} de la seqüència`}
                            value={it.id}
                            onChange={(e) => {
                              const copy = [...step.items];
                              copy[ii] = { ...it, id: e.target.value };
                              updateStep(index, { items: copy });
                            }}
                            className="w-28 rounded-md border border-slate-300 px-2 py-1 text-sm"
                          />
                          <input
                            aria-label={`Etiqueta del pas ${ii + 1} de la seqüència`}
                            value={it.label}
                            onChange={(e) => {
                              const copy = [...step.items];
                              copy[ii] = { ...it, label: e.target.value };
                              updateStep(index, { items: copy });
                            }}
                            className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm"
                          />
                          <button
                            type="button"
                            aria-label={`Pujar l’element ${ii + 1}`}
                            onClick={() => {
                              if (ii === 0) return;
                              const copy = [...step.items];
                              [copy[ii - 1], copy[ii]] = [copy[ii], copy[ii - 1]];
                              updateStep(index, { items: copy });
                            }}
                            className="rounded border border-slate-300 p-1"
                          >
                            <ArrowUp size={12} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Esborrar l’element ${ii + 1}`}
                            onClick={() =>
                              updateStep(index, { items: step.items.filter((_, j) => j !== ii) })
                            }
                            className="text-slate-600 hover:text-red-700"
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateStep(index, {
                            items: [...step.items, { id: `item-${step.items.length + 1}`, label: '' }],
                          })
                        }
                        className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-bold"
                      >
                        <Plus size={12} aria-hidden="true" /> Afegeix un element
                      </button>
                      <label className="flex items-center gap-1.5 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={step.redLineOnError}
                          onChange={(e) => updateStep(index, { redLineOnError: e.target.checked })}
                        />
                        Línia Vermella si l’ordre és incorrecte
                      </label>
                    </div>
                  )}

                  {step.kind === 'classify' && (
                    <div className="mt-2 space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-600">Cubetes</p>
                      {step.buckets.map((b, bi) => (
                        <div key={bi} className="flex items-center gap-2">
                          <input
                            aria-label={`Id de la cubeta ${bi + 1}`}
                            value={b.id}
                            onChange={(e) => {
                              const copy = [...step.buckets];
                              copy[bi] = { ...b, id: e.target.value };
                              updateStep(index, { buckets: copy });
                            }}
                            className="w-28 rounded-md border border-slate-300 px-2 py-1 text-sm"
                          />
                          <input
                            aria-label={`Etiqueta de la cubeta ${bi + 1}`}
                            value={b.label}
                            onChange={(e) => {
                              const copy = [...step.buckets];
                              copy[bi] = { ...b, label: e.target.value };
                              updateStep(index, { buckets: copy });
                            }}
                            className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm"
                          />
                          <button
                            type="button"
                            aria-label={`Esborrar la cubeta ${bi + 1}`}
                            onClick={() =>
                              updateStep(index, { buckets: step.buckets.filter((_, j) => j !== bi) })
                            }
                            className="text-slate-600 hover:text-red-700"
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateStep(index, {
                            buckets: [...step.buckets, { id: `cubeta-${step.buckets.length + 1}`, label: '' }],
                          })
                        }
                        className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-bold"
                      >
                        <Plus size={12} aria-hidden="true" /> Afegeix una cubeta
                      </button>

                      <p className="text-xs font-bold uppercase tracking-wider text-slate-600">Elements</p>
                      {step.classifyItems.map((it, ii) => (
                        <div key={ii} className="rounded border border-slate-200 p-2">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <input
                              aria-label={`Id de l’element ${ii + 1}`}
                              value={it.id}
                              onChange={(e) => {
                                const copy = [...step.classifyItems];
                                copy[ii] = { ...it, id: e.target.value };
                                updateStep(index, { classifyItems: copy });
                              }}
                              placeholder="id"
                              className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                            />
                            <input
                              aria-label={`Text de l’element ${ii + 1}`}
                              value={it.label}
                              onChange={(e) => {
                                const copy = [...step.classifyItems];
                                copy[ii] = { ...it, label: e.target.value };
                                updateStep(index, { classifyItems: copy });
                              }}
                              placeholder="text"
                              className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                            />
                            <select
                              aria-label={`Cubeta correcta de l’element ${ii + 1}`}
                              value={it.correctBucketId}
                              onChange={(e) => {
                                const copy = [...step.classifyItems];
                                copy[ii] = { ...it, correctBucketId: e.target.value };
                                updateStep(index, { classifyItems: copy });
                              }}
                              className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                            >
                              <option value="">Tria la cubeta…</option>
                              {step.buckets.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.label || b.id}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <input
                              aria-label={`Explicació de l’element ${ii + 1}`}
                              value={it.explanation}
                              onChange={(e) => {
                                const copy = [...step.classifyItems];
                                copy[ii] = { ...it, explanation: e.target.value };
                                updateStep(index, { classifyItems: copy });
                              }}
                              placeholder="explicació"
                              className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm"
                            />
                            <label className="flex items-center gap-1 text-sm">
                              <input
                                type="checkbox"
                                checked={it.redLineIfWrong}
                                onChange={(e) => {
                                  const copy = [...step.classifyItems];
                                  copy[ii] = { ...it, redLineIfWrong: e.target.checked };
                                  updateStep(index, { classifyItems: copy });
                                }}
                              />
                              Línia Vermella
                            </label>
                            <button
                              type="button"
                              aria-label={`Esborrar l’element ${ii + 1}`}
                              onClick={() =>
                                updateStep(index, {
                                  classifyItems: step.classifyItems.filter((_, j) => j !== ii),
                                })
                              }
                              className="text-slate-600 hover:text-red-700"
                            >
                              <Trash2 size={12} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateStep(index, {
                            classifyItems: [
                              ...step.classifyItems,
                              {
                                id: `el-${step.classifyItems.length + 1}`,
                                label: '',
                                correctBucketId: step.buckets[0]?.id ?? '',
                                redLineIfWrong: false,
                                explanation: '',
                              },
                            ],
                          })
                        }
                        className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-bold"
                      >
                        <Plus size={12} aria-hidden="true" /> Afegeix un element
                      </button>
                    </div>
                  )}

                  {step.kind === 'inspect' && (
                    <div className="mt-2 space-y-2">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold text-slate-600">
                          Títol del document
                          <input
                            value={step.documentTitle}
                            onChange={(e) => updateStep(index, { documentTitle: e.target.value })}
                            className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                          />
                        </label>
                        <label className="text-xs font-semibold text-slate-600">
                          Text del document
                          <input
                            value={step.documentText}
                            onChange={(e) => updateStep(index, { documentText: e.target.value })}
                            className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                          />
                        </label>
                      </div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-600">Afirmacions</p>
                      {step.statements.map((st, si) => (
                        <div key={si} className="rounded border border-slate-200 p-2">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <input
                              aria-label={`Id de l’afirmació ${si + 1}`}
                              value={st.id}
                              onChange={(e) => {
                                const copy = [...step.statements];
                                copy[si] = { ...st, id: e.target.value };
                                updateStep(index, { statements: copy });
                              }}
                              placeholder="id"
                              className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                            />
                            <input
                              aria-label={`Text de l’afirmació ${si + 1}`}
                              value={st.text}
                              onChange={(e) => {
                                const copy = [...step.statements];
                                copy[si] = { ...st, text: e.target.value };
                                updateStep(index, { statements: copy });
                              }}
                              placeholder="text"
                              className="rounded-md border border-slate-300 px-2 py-1 text-sm sm:col-span-2"
                            />
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <input
                              aria-label={`Explicació de l’afirmació ${si + 1}`}
                              value={st.explanation}
                              onChange={(e) => {
                                const copy = [...step.statements];
                                copy[si] = { ...st, explanation: e.target.value };
                                updateStep(index, { statements: copy });
                              }}
                              placeholder="explicació"
                              className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm"
                            />
                            <label className="flex items-center gap-1 text-sm">
                              <input
                                type="checkbox"
                                checked={st.isFalse}
                                onChange={(e) => {
                                  const copy = [...step.statements];
                                  copy[si] = { ...st, isFalse: e.target.checked };
                                  updateStep(index, { statements: copy });
                                }}
                              />
                              Falsa
                            </label>
                            <label className="flex items-center gap-1 text-sm">
                              <input
                                type="checkbox"
                                checked={st.critical}
                                onChange={(e) => {
                                  const copy = [...step.statements];
                                  copy[si] = { ...st, critical: e.target.checked };
                                  updateStep(index, { statements: copy });
                                }}
                              />
                              Crítica
                            </label>
                            <button
                              type="button"
                              aria-label={`Esborrar l’afirmació ${si + 1}`}
                              onClick={() =>
                                updateStep(index, {
                                  statements: step.statements.filter((_, j) => j !== si),
                                })
                              }
                              className="text-slate-600 hover:text-red-700"
                            >
                              <Trash2 size={12} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateStep(index, {
                            statements: [
                              ...step.statements,
                              {
                                id: `af-${step.statements.length + 1}`,
                                text: '',
                                isFalse: false,
                                critical: false,
                                explanation: '',
                              },
                            ],
                          })
                        }
                        className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-bold"
                      >
                        <Plus size={12} aria-hidden="true" /> Afegeix una afirmació
                      </button>
                    </div>
                  )}

                  {step.kind === 'numeric_check' && (
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="text-xs font-semibold text-slate-600">
                        Paràmetre
                        <input
                          value={step.parameterLabel}
                          onChange={(e) => updateStep(index, { parameterLabel: e.target.value })}
                          className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-600">
                        Unitat
                        <input
                          value={step.unit}
                          onChange={(e) => updateStep(index, { unit: e.target.value })}
                          className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-600">
                        Valor esperat
                        <input
                          value={step.expectedValue}
                          onChange={(e) => updateStep(index, { expectedValue: e.target.value })}
                          inputMode="decimal"
                          className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-600">
                        Tolerància
                        <input
                          value={step.tolerance}
                          onChange={(e) => updateStep(index, { tolerance: e.target.value })}
                          inputMode="decimal"
                          className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={step.redLineIfOutOfRange}
                          onChange={(e) => updateStep(index, { redLineIfOutOfRange: e.target.checked })}
                        />
                        Línia Vermella si el valor queda fora de tolerància
                      </label>
                    </div>
                  )}

                  {(step.kind === 'sequence' || step.kind === 'inspect' || step.kind === 'numeric_check') && (
                    <label className="mt-2 block text-xs font-semibold text-slate-600">
                      Explicació / retroacció
                      <textarea
                        value={step.explanation}
                        onChange={(e) => updateStep(index, { explanation: e.target.value })}
                        rows={2}
                        className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm"
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-600">
                Identificador (minúscules, guions)
                <input
                  value={caseId}
                  onChange={(e) => setCaseId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Títol
                <input
                  value={caseTitle}
                  onChange={(e) => setCaseTitle(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Unitat
                <input
                  value={caseUnit}
                  onChange={(e) => setCaseUnit(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Categoria d’error
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AiErrorCategory)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                >
                  {AI_ERROR_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-600 sm:col-span-2">
                Escenari
                <textarea
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value)}
                  rows={2}
                  className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600 sm:col-span-2">
                Explicació
                <textarea
                  value={caseExplanation}
                  onChange={(e) => setCaseExplanation(e.target.value)}
                  rows={2}
                  className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm"
                />
              </label>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Afirmacions (exactament 4; 1 o 2 falses)
              </p>
              {caseStatements.map((st, i) => (
                <div key={i} className="rounded border border-slate-200 p-2">
                  <div className="flex flex-wrap gap-2">
                    <input
                      aria-label={`Text de l’afirmació ${i + 1}`}
                      value={st.text}
                      onChange={(e) => {
                        const copy = [...caseStatements];
                        copy[i] = { ...st, text: e.target.value };
                        setCaseStatements(copy);
                      }}
                      placeholder={`Afirmació ${i + 1}`}
                      className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm"
                    />
                    <label className="flex items-center gap-1 text-sm">
                      <input
                        type="checkbox"
                        checked={st.isFalse}
                        onChange={(e) => {
                          const copy = [...caseStatements];
                          copy[i] = { ...st, isFalse: e.target.checked };
                          setCaseStatements(copy);
                        }}
                      />
                      Falsa
                    </label>
                    <label className="flex items-center gap-1 text-sm">
                      <input
                        type="checkbox"
                        checked={st.critical}
                        onChange={(e) => {
                          const copy = [...caseStatements];
                          copy[i] = { ...st, critical: e.target.checked };
                          setCaseStatements(copy);
                        }}
                      />
                      Crítica
                    </label>
                  </div>
                  <input
                    aria-label={`Explicació de l’afirmació ${i + 1}`}
                    value={st.explanation}
                    onChange={(e) => {
                      const copy = [...caseStatements];
                      copy[i] = { ...st, explanation: e.target.value };
                      setCaseStatements(copy);
                    }}
                    placeholder="explicació de l’afirmació"
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Fonts oficials
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {contentReferences.map((ref) => {
              const checked = referenceIds.includes(ref.id);
              return (
                <label key={ref.id} className="flex items-center gap-1 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setReferenceIds((prev) =>
                        e.target.checked ? [...prev, ref.id] : prev.filter((id) => id !== ref.id)
                      )
                    }
                  />
                  {ref.id}
                </label>
              );
            })}
          </div>
          <div className="mt-2 space-y-2">
            <p className="text-xs font-semibold text-slate-600">Fonts pròpies (URL https://)</p>
            {sources.map((src, i) => (
              <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                <input
                  aria-label={`Etiqueta de la font pròpia ${i + 1}`}
                  value={src.label}
                  onChange={(e) => {
                    const copy = [...sources];
                    copy[i] = { ...src, label: e.target.value };
                    setSources(copy);
                  }}
                  placeholder="etiqueta"
                  className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                />
                <input
                  aria-label={`Organisme de la font pròpia ${i + 1}`}
                  value={src.organism}
                  onChange={(e) => {
                    const copy = [...sources];
                    copy[i] = { ...src, organism: e.target.value };
                    setSources(copy);
                  }}
                  placeholder="organisme"
                  className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                />
                <input
                  aria-label={`Cita de la font pròpia ${i + 1}`}
                  value={src.citation}
                  onChange={(e) => {
                    const copy = [...sources];
                    copy[i] = { ...src, citation: e.target.value };
                    setSources(copy);
                  }}
                  placeholder="cita"
                  className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                />
                <div className="flex items-center gap-1">
                  <input
                    aria-label={`URL de la font pròpia ${i + 1}`}
                    value={src.url}
                    onChange={(e) => {
                      const copy = [...sources];
                      copy[i] = { ...src, url: e.target.value };
                      setSources(copy);
                    }}
                    placeholder="https://…"
                    className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm"
                  />
                  <button
                    type="button"
                    aria-label={`Esborrar la font pròpia ${i + 1}`}
                    onClick={() => setSources((prev) => prev.filter((_, j) => j !== i))}
                    className="text-slate-600 hover:text-red-700"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setSources((prev) => [...prev, { label: '', organism: '', citation: '', url: '' }])
              }
              className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-bold text-slate-700 hover:bg-white"
            >
              <Plus size={12} aria-hidden="true" /> Afegeix una font pròpia
            </button>
          </div>
        </div>

        {errors.length > 0 && (
          <div role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">
            <p className="font-bold">No s’ha pogut desar (valida els camps):</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {message && (
          <p role="status" className="mt-3 text-sm font-semibold text-emerald-700">
            {message}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1 rounded-md bg-blue-700 px-3 py-1.5 text-sm font-bold text-white hover:bg-blue-800"
          >
            <Save size={13} aria-hidden="true" /> Desar (queda pendent de revisió)
          </button>
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            aria-expanded={previewOpen}
            className="flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            <Eye size={13} aria-hidden="true" /> Previsualització
          </button>
          <button
            type="button"
            onClick={resetForm}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Neteja el formulari
          </button>
        </div>

        {previewOpen && (
          <div
            data-testid="editor-preview"
            className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-blue-800">Previsualització</p>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
              {previewSummary().map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
