/**
 * MissionRunnerStation.tsx — estació «MissionRunner» amb 5 mecàniques.
 *
 * Tot és accessible per clic i teclat (sense drag & drop): diàleg, seqüència,
 * classificació amb <select>, inspecció d'afirmacions i comprovació numèrica.
 * El progrés, les respostes i la Línia Vermella persisteixen per alumne.
 * El recompte d'intents és per missió completada (no per pas): una missió feta
 * a la primera registra `attempts === 1`. Si un pas falla, l'alumne pot
 * «Revisar i rectificar el pas» immediatament, conservant el 1r intent.
 */

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Info, RotateCcw, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { contentMissions } from '../../content/missions';
import { useAuthStore } from '../../store/useAuthStore';
import { logAction } from '../../lib/actionLogger';
import { elapsedMs } from '../../lib/actionLogger';
import { nowMs } from '../../lib/clock';
import { playClinicalSound } from '../../lib/clinicalAudio';
import {
  attemptStore,
  hasActiveRedLine,
  type CaseAttemptState,
} from '../../lib/attemptStore';
import {
  evaluateMissionRun,
  evaluateMissionStep,
  missionRevision,
  shuffledDialogueOptions,
  shuffledInspectStatements,
  shuffledSequenceItems,
  type MissionAnswer,
  type MissionDefinition,
  type MissionStep,
} from '../../lib/missionEngine';
import {
  dropStaleMissions,
  emptyMissionProgress,
  readMissionProgress,
  recordStepResult,
  rectifyStep,
  writeMissionProgress,
  type MissionProgressState,
} from '../../lib/missionProgress';
import {
  clearClassroomPack,
  readClassroomPack,
  subscribeClassroomPack,
  writeClassroomPack,
  type StoredClassroomPack,
} from '../../lib/classroomPackStore';
import { parseClassroomPackJson } from '../../lib/customCasesSchema';
import { TrustBadge } from './TrustBadge';
import { ShiftReportCard } from './ShiftReportCard';

const MODULE_ID = 'missions';
const TODAY_ISO = new Date().toISOString().slice(0, 10);
const TIER_LABEL: Record<MissionDefinition['tier'], string> = {
  bronze: 'Bronze',
  silver: 'Plata',
  gold: 'Or',
};

function hasAnswer(step: MissionStep, answer: MissionAnswer | undefined): boolean {
  if (!answer || answer.kind !== step.kind) return false;
  if (answer.kind === 'dialogue') return answer.optionId.length > 0;
  if (answer.kind === 'sequence') {
    return step.kind === 'sequence' && answer.order.length === step.items.length;
  }
  if (answer.kind === 'classify') {
    return (
      step.kind === 'classify' &&
      step.items.every((i) => Boolean(answer.assignments[i.id]))
    );
  }
  if (answer.kind === 'inspect') return true;
  return answer.value.trim().length > 0;
}

function initialMissionId(): string {
  if (typeof window === 'undefined') return contentMissions[0]?.id ?? '';
  const hash = window.location.hash;
  const q = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '';
  const requested = new URLSearchParams(q).get('missio');
  return requested ?? contentMissions[0]?.id ?? '';
}

interface MissionPlayerProps {
  mission: MissionDefinition;
  studentId: string;
  guided: boolean;
}

function MissionPlayer({ mission, studentId, guided }: MissionPlayerProps) {
  const revision = missionRevision(mission);
  const [progress, setProgress] = useState<MissionProgressState>(() =>
    dropStaleMissions(readMissionProgress(studentId, mission.id), [mission])
  );
  const [persisted, setPersisted] = useState<CaseAttemptState | undefined>(() =>
    attemptStore.get(studentId, mission.id)
  );
  const [startedAt, setStartedAt] = useState(() => nowMs());
  const [lastDuration, setLastDuration] = useState(0);
  const [lastIsRetry, setLastIsRetry] = useState(false);
  const [runIsRetry, setRunIsRetry] = useState(
    () => (attemptStore.get(studentId, mission.id)?.attempts ?? 0) > 0
  );
  const [lastRun, setLastRun] = useState<ReturnType<typeof evaluateMissionRun> | null>(null);

  useEffect(() => {
    writeMissionProgress(studentId, mission.id, progress);
  }, [studentId, mission.id, progress]);

  const save = (next: MissionProgressState) => {
    setProgress(next);
  };

  const safeIndex = Math.min(Math.max(progress.index, 0), Math.max(mission.steps.length - 1, 0));
  const step = mission.steps[safeIndex];
  const answer = progress.answers[step.id];
  const result = progress.results[step.id];
  const stepRecord = progress.steps[step.id];
  const activeRedLine = hasActiveRedLine(persisted) || progress.redLine;
  const reportRun = lastRun ?? evaluateMissionRun(mission, progress.results);
  const reportRedLine =
    reportRun.redLine || progress.firstRedLine || (activeRedLine && !reportRun.passed);
  const effectiveReportRun = {
    ...reportRun,
    redLine: reportRedLine,
    passed: reportRun.passed && !reportRedLine,
  };

  const updateAnswer = (nextAnswer: MissionAnswer) => {
    if (result) return;
    save({
      ...progress,
      index: safeIndex,
      answers: { ...progress.answers, [step.id]: nextAnswer },
      revs: { ...progress.revs, [mission.id]: revision },
    });
  };

  const check = async () => {
    if (!answer || result || !hasAnswer(step, answer)) return;
    const evaluation = evaluateMissionStep(step, answer);
    if (evaluation.redLine) playClinicalSound('redLine');
    else if (evaluation.passed) playClinicalSound('success');
    else playClinicalSound('warning');

    let next = recordStepResult(
      {
        ...progress,
        index: safeIndex,
        answers: { ...progress.answers, [step.id]: answer },
        revs: { ...progress.revs, [mission.id]: revision },
      },
      step.id,
      evaluation
    );
    const nextResults = next.results;
    const done = mission.steps.every((s) => Boolean(nextResults[s.id]));

    if (!done) {
      // Pas intermedi: NO es registra cap intent; només es marca la LV persistent.
      if (evaluation.redLine) {
        const marked = attemptStore.markRedLine(studentId, mission.id);
        setPersisted(marked.state);
      }
      save(next);
      return;
    }

    if (done && !progress.completed) {
      let run = evaluateMissionRun(mission, nextResults);
      const firstRedLine = next.firstRedLine;
      const incident = run.redLine || firstRedLine;
      run = { ...run, redLine: incident, passed: run.passed && !incident };
      // UN sol intent registrat en completar la missió.
      const recorded = attemptStore.recordAttempt(studentId, mission.id, {
        passed: run.passed && !run.redLine,
        redLine: run.redLine,
      });
      setPersisted(recorded.state);
      const duration = elapsedMs(startedAt);
      setLastDuration(duration);
      setLastIsRetry(runIsRetry);
      setLastRun(run);
      const rectifiedCount = Object.values(next.steps).filter((rec) => rec.rectified).length;
      await logAction({
        studentId,
        moduleId: MODULE_ID,
        action: 'mission_complete',
        caseId: mission.id,
        eventType: 'graded_attempt',
        isError: !run.passed,
        isRetry: runIsRetry,
        redLine: run.redLine,
        startedAt,
        details: `${mission.id}:${run.passed ? 'pass' : 'fail'}:${run.redLine ? 'lv' : 'ok'}${
          firstRedLine ? ':first-lv' : ''
        }${rectifiedCount > 0 ? `:rectified-${rectifiedCount}` : ''}`,
        // Mai no s'inventen etiquetes curriculars: si la missió no en declara, cap.
        curriculumTags: mission.curriculumTags ?? [],
      });
      next = { ...next, completed: true };
    }
    save(next);
  };

  /** Rectificació immediata del pas fallat (conserva el 1r intent). */
  const rectify = () => {
    if (!result || result.passed || progress.completed) return;
    playClinicalSound('click');
    save(rectifyStep(progress, step.id));
  };

  const nextStep = () => {
    if (!result || safeIndex >= mission.steps.length - 1) return;
    save({ ...progress, index: safeIndex + 1 });
  };

  const prevStep = () => {
    if (safeIndex <= 0) return;
    save({ ...progress, index: safeIndex - 1 });
  };

  const handleRepeat = () => {
    setLastRun(null);
    setLastDuration(0);
    setLastIsRetry(true);
    setRunIsRetry(true);
    setStartedAt(nowMs());
    setPersisted(attemptStore.get(studentId, mission.id));
    save({ ...emptyMissionProgress(), revs: { [mission.id]: revision } });
  };

  const dialogueOptions = useMemo(
    () => (step.kind === 'dialogue' ? shuffledDialogueOptions(step, studentId) : []),
    [step, studentId]
  );
  const sequenceItems = useMemo(
    () => (step.kind === 'sequence' ? shuffledSequenceItems(step, studentId) : []),
    [step, studentId]
  );
  const inspectStatements = useMemo(
    () => (step.kind === 'inspect' ? shuffledInspectStatements(step, studentId) : []),
    [step, studentId]
  );

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {TIER_LABEL[mission.tier]} · {mission.unit}
            </p>
            <h3 className="text-base font-bold text-slate-900">{mission.title}</h3>
          </div>
          <TrustBadge provenance={mission.provenance} todayIso={TODAY_ISO} />
        </div>
        <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-sm leading-relaxed text-slate-700">
          {mission.briefing}
        </p>
        {mission.learningObjective && (
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            <strong>Objectiu:</strong> {mission.learningObjective}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-bold text-slate-700">
            Pas {safeIndex + 1} de {mission.steps.length}
          </span>
          {persisted && persisted.attempts > 0 && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">
              Intents: {persisted.attempts}
            </span>
          )}
          <span className="text-slate-600">{step.kind}</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="sim-progress-fill h-full rounded-full"
            style={{
              width: `${Math.round(((safeIndex + (result ? 1 : 0)) / mission.steps.length) * 100)}%`,
              backgroundColor: 'var(--sim-primary)',
            }}
          />
        </div>
      </div>

      {activeRedLine && !effectiveReportRun.passed && (
        <div
          role="alert"
          className="sim-alert-once flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
        >
          <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p className="font-semibold">
            Tens una Línia Vermella activa en aquesta missió: cal resoldre-la amb un intent net (cap error crític i tots els passos superats).
          </p>
        </div>
      )}

      {progress.completed ? (
        <ShiftReportCard
          mission={mission}
          run={effectiveReportRun}
          stepResults={progress.results}
          stepRecords={progress.steps}
          firstRedLine={progress.firstRedLine}
          durationMs={lastDuration > 0 ? lastDuration : 1}
          isRetry={lastIsRetry}
          todayIso={TODAY_ISO}
          onRepeat={handleRepeat}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          {step.hintText && (
            <div className="mb-3">
              {guided ? (
                <aside className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-800">
                    Mode guiat · 1r curs
                  </p>
                  <p className="mt-1 leading-relaxed">{step.hintText}</p>
                </aside>
              ) : (
                <details className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                  <summary className="cursor-pointer font-semibold">
                    Veure pista (opcional)
                  </summary>
                  <p className="mt-1 leading-relaxed">{step.hintText}</p>
                </details>
              )}
            </div>
          )}

          {step.kind === 'dialogue' && (
            <div className="space-y-2 text-sm">
              <p className="rounded-lg bg-slate-50 p-2 text-slate-700">
                <strong>{step.speaker}</strong> · {step.speakerRole}
              </p>
              <p className="font-semibold text-slate-900">{step.prompt}</p>
              <div className="space-y-2">
                {dialogueOptions.map((option) => {
                  const selected = answer?.kind === 'dialogue' && answer.optionId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selected}
                      disabled={Boolean(result)}
                      onClick={() => updateAnswer({ kind: 'dialogue', optionId: option.id })}
                      className={`block w-full rounded-lg border p-3 text-left transition-colors ${
                        selected
                          ? 'border-blue-500 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {option.text}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step.kind === 'sequence' && (
            <div className="space-y-3 text-sm">
              <p className="font-semibold text-slate-900">{step.instruction}</p>
              <div className="grid gap-3 lg:grid-cols-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-600">Passos disponibles</p>
                  <ul className="mt-2 space-y-1.5">
                    {sequenceItems
                      .filter((item) => !(answer?.kind === 'sequence' && answer.order.includes(item.id)))
                      .map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            disabled={Boolean(result)}
                            onClick={() => {
                              playClinicalSound('click');
                              const order = answer?.kind === 'sequence' ? [...answer.order] : [];
                              updateAnswer({ kind: 'sequence', order: [...order, item.id] });
                            }}
                            className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-left font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                          >
                            {item.label}
                          </button>
                        </li>
                      ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-600">El teu ordre</p>
                  {answer?.kind === 'sequence' && answer.order.length > 0 ? (
                    <ol className="mt-2 space-y-1.5">
                      {answer.order.map((id, index) => {
                        const item = step.items.find((i) => i.id === id);
                        return (
                          <li
                            key={id}
                            className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5"
                          >
                            <span className="font-semibold text-slate-700">
                              {index + 1}. {item?.label ?? id}
                            </span>
                            {!result && (
                              <button
                                type="button"
                                aria-label={`Treure el pas ${index + 1}`}
                                onClick={() => {
                                  playClinicalSound('click');
                                  updateAnswer({
                                    kind: 'sequence',
                                    order: answer.order.filter((x) => x !== id),
                                  });
                                }}
                                className="text-slate-600 hover:text-slate-900"
                              >
                                <RotateCcw size={12} aria-hidden="true" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="mt-2 text-slate-600">Tria els passos de l’esquerra en l’ordre correcte.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {step.kind === 'classify' && (
            <div className="space-y-3 text-sm">
              <p className="font-semibold text-slate-900">{step.instruction}</p>
              <ul className="space-y-2">
                {step.items.map((item) => {
                  const value = answer?.kind === 'classify' ? (answer.assignments[item.id] ?? '') : '';
                  return (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5">
                      <label htmlFor={`classify-${mission.id}-${item.id}`} className="font-semibold text-slate-800">
                        {item.label}
                      </label>
                      <select
                        id={`classify-${mission.id}-${item.id}`}
                        value={value}
                        disabled={Boolean(result)}
                        onChange={(e) => {
                          const current =
                            answer?.kind === 'classify' ? { ...answer.assignments } : {};
                          current[item.id] = e.target.value;
                          updateAnswer({ kind: 'classify', assignments: current });
                        }}
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-800"
                      >
                        <option value="">Tria una cubeta…</option>
                        {step.buckets.map((bucket) => (
                          <option key={bucket.id} value={bucket.id}>
                            {bucket.label}
                          </option>
                        ))}
                      </select>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {step.kind === 'inspect' && (
            <div className="space-y-3 text-sm">
              <p className="font-semibold text-slate-900">{step.instruction}</p>
              <div className="rounded-lg border-l-4 border-slate-300 bg-slate-50 p-3 italic text-slate-700">
                <p className="not-italic font-bold text-slate-800">{step.documentTitle}</p>
                <p className="mt-1">{step.documentText}</p>
              </div>
              <div className="space-y-2">
                {inspectStatements.map((statement) => {
                  const selectedFalse =
                    answer?.kind === 'inspect' && answer.selectedFalseIds.includes(statement.id);
                  return (
                    <button
                      key={statement.id}
                      type="button"
                      aria-pressed={selectedFalse}
                      disabled={Boolean(result)}
                      onClick={() => {
                        playClinicalSound('click');
                        const current =
                          answer?.kind === 'inspect' ? [...answer.selectedFalseIds] : [];
                        updateAnswer({
                          kind: 'inspect',
                          selectedFalseIds: selectedFalse
                            ? current.filter((id) => id !== statement.id)
                            : [...current, statement.id],
                        });
                      }}
                      className={`block w-full rounded-lg border p-3 text-left transition-colors ${
                        selectedFalse
                          ? 'border-blue-500 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {statement.text}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step.kind === 'numeric_check' && (
            <div className="space-y-2 text-sm">
              <p className="font-semibold text-slate-900">{step.instruction}</p>
              <label htmlFor={`numeric-${mission.id}`} className="block font-semibold text-slate-700">
                {step.parameterLabel} {step.unit ? `(${step.unit})` : ''}
              </label>
              <input
                id={`numeric-${mission.id}`}
                type="text"
                inputMode="decimal"
                disabled={Boolean(result)}
                value={answer?.kind === 'numeric_check' ? answer.value : ''}
                onChange={(e) => updateAnswer({ kind: 'numeric_check', value: e.target.value })}
                className="w-40 rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
              />
              <p className="flex items-center gap-1 text-slate-600">
                <Info size={12} aria-hidden="true" /> Pots fer servir coma o punt decimal.
              </p>
            </div>
          )}

          {result && (
            <div
              role={result.redLine ? 'alert' : 'status'}
              aria-live={result.redLine ? 'assertive' : 'polite'}
              className={`mt-3 flex items-start gap-2 rounded-lg p-3 text-sm ${
                result.redLine
                  ? 'bg-red-50 text-red-900'
                  : result.passed
                    ? 'bg-emerald-50 text-emerald-900'
                    : 'bg-amber-50 text-amber-900'
              }`}
            >
              {result.passed ? (
                <CheckCircle2 size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="font-bold">
                  {result.redLine
                    ? 'Línia Vermella: error crític'
                    : result.passed
                      ? `Pas superat · ${result.scorePct} %`
                      : `Pas no superat · ${result.scorePct} %`}
                  {stepRecord?.rectified && result.passed ? ' · rectificat' : ''}
                </p>
                <p className="mt-0.5 leading-relaxed">{result.feedback}</p>
                {stepRecord?.firstResult && !stepRecord.firstResult.passed && (
                  <p className="mt-1 text-sm font-semibold">
                    1r intent:{' '}
                    {stepRecord.firstResult.redLine
                      ? 'Línia Vermella'
                      : `no superat (${stepRecord.firstResult.scorePct} %)`}
                    {stepRecord.rectified && result.passed ? ' → rectificació superada' : ''}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {safeIndex > 0 && (
              <button
                type="button"
                onClick={prevStep}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                ← Pas anterior
              </button>
            )}
            {!result && (
              <button
                type="button"
                disabled={!answer || !hasAnswer(step, answer)}
                onClick={() => void check()}
                className="rounded-md px-3 py-1.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: 'var(--sim-primary)' }}
              >
                Corregeix el pas
              </button>
            )}
            {result && !result.passed && (
              <button
                type="button"
                onClick={rectify}
                className="rounded-md border border-blue-300 bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-800 hover:bg-blue-100"
              >
                Revisar i rectificar el pas
              </button>
            )}
            {result && safeIndex < mission.steps.length - 1 && (
              <button
                type="button"
                onClick={nextStep}
                className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-bold text-white hover:bg-slate-900"
              >
                Següent pas →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function MissionRunnerStation() {
  const studentId = useAuthStore((s) => s.studentId);
  const role = useAuthStore((s) => s.role);
  const guided = role === 'student_year1';
  const [pack, setPack] = useState<StoredClassroomPack | null>(() => readClassroomPack());
  const [includeSamples, setIncludeSamples] = useState(false);
  const [packErrors, setPackErrors] = useState<string[]>([]);
  const [packMessage, setPackMessage] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>(() => initialMissionId());

  useEffect(() => {
    const unsubscribe = subscribeClassroomPack(() => setPack(readClassroomPack()));
    return unsubscribe;
  }, []);

  const packMissions = useMemo(() => pack?.missions ?? [], [pack]);
  const showSamples = packMissions.length === 0 || includeSamples;
  const missions: readonly MissionDefinition[] = useMemo(
    () =>
      showSamples
        ? [...packMissions, ...contentMissions.filter((m) => !packMissions.some((p) => p.id === m.id))]
        : packMissions,
    [showSamples, packMissions]
  );
  const mission = missions.find((m) => m.id === selectedId) ?? missions[0];

  const handlePackFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const parsed = parseClassroomPackJson(await file.text(), TODAY_ISO);
      if (!parsed.ok) {
        setPackErrors(parsed.errors);
        setPackMessage(null);
        return;
      }
      const stored: StoredClassroomPack = {
        packId: parsed.pack.packId,
        title: parsed.pack.title,
        cycleLabel: parsed.pack.cycleLabel,
        createdAt: parsed.pack.createdAt,
        cases: parsed.pack.cases,
        ...(parsed.pack.missions.length > 0 ? { missions: parsed.pack.missions } : {}),
      };
      writeClassroomPack(stored);
      setPack(stored);
      setIncludeSamples(false);
      setSelectedId(parsed.pack.missions[0]?.id ?? contentMissions[0]?.id ?? '');
      setPackErrors([]);
      setPackMessage(
        `Paquet «${parsed.pack.title}» carregat: ${parsed.pack.cases.length} casos i ${parsed.pack.missions.length} missions (${parsed.pack.reviewedCount} amb revisió declarada, ${parsed.pack.pendingCount} pendents).`
      );
    } catch {
      setPackErrors(['No s’ha pogut llegir el fitxer.']);
      setPackMessage(null);
    }
  };

  const removePack = () => {
    clearClassroomPack();
    setPack(null);
    setIncludeSamples(false);
    setSelectedId(contentMissions[0]?.id ?? '');
    setPackErrors([]);
    setPackMessage('Paquet de l’aula tret d’aquest navegador.');
  };

  if (!studentId || !mission) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
        Identifica’t com a alumne per començar una missió.
      </p>
    );
  }

  return (
    <section className="space-y-4">
      <header className="sim-card-enter rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Missions del torn · MissionRunner</h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          Cinc mecàniques interactives (diàleg, seqüència, classificació, inspecció i comprovació numèrica) sobre privadesa i documentació sanitària. Tot es pot respondre amb clic o teclat.
        </p>
      </header>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">Paquet de l’aula</h3>
            <p className="mt-0.5 text-sm text-slate-600">
              Si el teu docent ha compartit un paquet amb missions (.json), carrega’l aquí: no cal cap contrasenya.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
              <Upload size={12} aria-hidden="true" /> Carregar paquet de l’aula (.json)
              <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void handlePackFile(e)} />
            </label>
            {pack && (
              <button
                type="button"
                onClick={removePack}
                className="flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                <Trash2 size={12} aria-hidden="true" /> Neteja el paquet carregat
              </button>
            )}
          </div>
        </div>
        {pack && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold text-slate-600" role="status">
              Paquet actiu: {pack.title} · {(pack.cases?.length ?? 0) + (pack.missions?.length ?? 0)} elements
            </p>
            {packMissions.length > 0 && (
              <button
                type="button"
                aria-pressed={includeSamples}
                onClick={() => {
                  const next = !includeSamples;
                  setIncludeSamples(next);
                  setSelectedId(next ? (contentMissions[0]?.id ?? selectedId) : (packMissions[0]?.id ?? selectedId));
                }}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {includeSamples ? 'Veure només les missions del paquet' : 'Veure també les missions d’exemple'}
              </button>
            )}
          </div>
        )}
        {packErrors.length > 0 && (
          <div role="alert" className="mt-2 rounded-md bg-red-50 p-2 text-sm text-red-700">
            {packErrors.map((err) => (
              <p key={err}>{err}</p>
            ))}
          </div>
        )}
        {packMessage && (
          <p className="mt-2 text-sm text-slate-600" role="status">
            {packMessage}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Selector de missions">
        {missions.map((m) => {
          const active = m.id === mission.id;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedId(m.id)}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-bold ${
                active ? 'text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              style={active ? { backgroundColor: 'var(--sim-primary)', borderColor: 'var(--sim-primary)' } : undefined}
            >
              {TIER_LABEL[m.tier]} · {m.title}
            </button>
          );
        })}
      </div>

      <MissionPlayer
        key={`${studentId}:${mission.id}`}
        mission={mission}
        studentId={studentId}
        guided={guided}
      />
    </section>
  );
}
