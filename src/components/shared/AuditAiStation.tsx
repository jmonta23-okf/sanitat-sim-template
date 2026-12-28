/**
 * AuditAiStation.tsx — vista genèrica «Audita la IA» (exemple de plantilla).
 *
 * · Marca les afirmacions falses d'una resposta plausible i tria la categoria.
 * · Error crític no detectat = Línia Vermella. L'estat (Línia Vermella i
 *   nombre d'intents) es desa per alumne + cas: canviar de pestanya o
 *   recarregar no l'esborra.
 * · Cada intent es registra amb `eventType: 'graded_attempt'`, `caseId`,
 *   `isRetry` i una durada real > 0 ms.
 * · Llenguatge clar per a l'alumnat: cap sigla interna a la pantalla.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  Info,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';
import { db, type LogRow } from '../../lib/db';
import { MODULE_COMPLETE_ACTION } from '../../lib/evidence';
import { logAction } from '../../lib/actionLogger';
import { nowMs } from '../../lib/clock';
import {
  attemptStore,
  hasActiveRedLine,
  type CaseAttemptState,
} from '../../lib/attemptStore';
import {
  AI_ERROR_CATEGORIES,
  SAMPLE_AI_AUDIT_CASES,
  evaluateAiAudit,
  evaluateAiAuditSession,
  mergeAiAuditCases,
  type AiAuditCase,
  type AiAuditEvaluation,
  type AiErrorCategory,
} from '../../lib/aiAuditEngine';
import {
  isCustomProvenance,
  readCustomCases,
  subscribeCustomCases,
} from '../../lib/customCasesStore';
import {
  clearClassroomPack,
  readClassroomPack,
  subscribeClassroomPack,
  writeClassroomPack,
  type StoredClassroomPack,
} from '../../lib/classroomPackStore';
import { parseClassroomPackJson } from '../../lib/customCasesSchema';
import { useAuthStore } from '../../store/useAuthStore';
import { ReferenceList } from './ReferenceList';
import { TrustBadge } from './TrustBadge';

const MODULE_ID = 'audit-ai';
const TODAY_ISO = new Date().toISOString().slice(0, 10);

interface CaseAttempt {
  selected: string[];
  category: AiErrorCategory | null;
  result: AiAuditEvaluation | null;
}

export default function AuditAiStation() {
  const studentId = useAuthStore((s) => s.studentId);
  const [customCases, setCustomCases] = useState<AiAuditCase[]>(
    () => readCustomCases().aiAuditCases
  );
  const [pack, setPack] = useState<StoredClassroomPack | null>(() => readClassroomPack());
  const [packErrors, setPackErrors] = useState<string[]>([]);
  const [packMessage, setPackMessage] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState<CaseAttempt>({ selected: [], category: null, result: null });
  const [results, setResults] = useState<Record<string, { passed: boolean; redLine: boolean }>>({});
  const [persisted, setPersisted] = useState<Record<string, CaseAttemptState>>(() =>
    studentId ? attemptStore.read(studentId) : {}
  );
  const [failed, setFailed] = useState(false);
  const [completed, setCompleted] = useState(false);
  /** Instant en què s'ha obert el cas actual (per mesurar la durada real). */
  const caseStartedAt = useRef<number>(nowMs());

  useEffect(() => {
    const unsubscribe = subscribeCustomCases(() => {
      setCustomCases(readCustomCases().aiAuditCases);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeClassroomPack(() => {
      setPack(readClassroomPack());
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    db.actionLogs
      .where('studentId')
      .equals(studentId)
      .toArray()
      .then((rows: LogRow[]) => {
        if (cancelled) return;
        setCompleted(
          rows.some((l) => l.moduleId === MODULE_ID && l.action === MODULE_COMPLETE_ACTION)
        );
        setPersisted(attemptStore.read(studentId));
      })
      .catch(() => {
        /* sense dades locals: es comença de zero */
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  const packCases = useMemo(() => pack?.cases ?? [], [pack]);
  const cases: readonly AiAuditCase[] = useMemo(
    () => mergeAiAuditCases(SAMPLE_AI_AUDIT_CASES, customCases, packCases),
    [customCases, packCases]
  );
  const current = cases[Math.min(index, cases.length - 1)];
  const currentState = studentId ? persisted[current.id] : undefined;
  const isCustom = isCustomProvenance(current.provenance);
  const fromPack = packCases.some((c) => c.id === current.id);

  const handlePackFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = parseClassroomPackJson(text, TODAY_ISO);
      if (!res.ok) {
        setPackErrors(res.errors);
        setPackMessage(null);
        return;
      }
      const stored: StoredClassroomPack = {
        packId: res.pack.packId,
        title: res.pack.title,
        cycleLabel: res.pack.cycleLabel,
        createdAt: res.pack.createdAt,
        cases: res.pack.cases,
      };
      writeClassroomPack(stored);
      setPack(stored);
      setPackErrors([]);
      setPackMessage(
        `Paquet «${res.pack.title}» carregat: ${res.pack.cases.length} casos (${res.pack.reviewedCount} validats pel docent, ${res.pack.pendingCount} pendents de revisió).${res.pack.warnings.length > 0 ? ` ${res.pack.warnings.join(' ')}` : ''}`
      );
    } catch {
      setPackErrors(['No s’ha pogut llegir el fitxer.']);
      setPackMessage(null);
    }
  };

  const removePack = () => {
    clearClassroomPack();
    setPack(null);
    setPackErrors([]);
    setPackMessage('Paquet de l’aula tret d’aquest navegador.');
  };

  // En canviar de cas es reinicia el cronòmetre.
  useEffect(() => {
    caseStartedAt.current = nowMs();
  }, [current.id]);

  const toggleStatement = (id: string) => {
    if (attempt.result || failed) return;
    setAttempt((prev) => ({
      ...prev,
      selected: prev.selected.includes(id)
        ? prev.selected.filter((s) => s !== id)
        : [...prev.selected, id],
    }));
  };

  const check = async () => {
    if (!studentId || attempt.result || attempt.category === null) return;
    const res = evaluateAiAudit(current, attempt.selected, attempt.category);
    setAttempt((prev) => ({ ...prev, result: res }));

    const recorded = attemptStore.recordAttempt(studentId, current.id, {
      passed: res.passed,
      redLine: res.redLine,
    });
    setPersisted((prev) => ({ ...prev, [current.id]: recorded.state }));

    await logAction({
      studentId,
      moduleId: MODULE_ID,
      action: 'ai_audit_case',
      caseId: current.id,
      isError: !res.passed,
      isRetry: recorded.isRetry,
      startedAt: caseStartedAt.current,
      details: `${current.id}:${res.passed ? 'pass' : 'fail'}:${res.redLine ? 'lv' : 'ok'}`,
    });

    if (res.redLine) {
      await logAction({
        studentId,
        moduleId: MODULE_ID,
        action: 'red_line',
        caseId: current.id,
        isError: true,
        isRetry: recorded.isRetry,
        details: `${current.id}:error_critic`,
      });
      setFailed(true);
      return;
    }

    const nextResults = { ...results, [current.id]: { passed: res.passed, redLine: false } };
    setResults(nextResults);
    const session = evaluateAiAuditSession(nextResults, cases);
    if (session.passed && !completed) {
      setCompleted(true);
      await logAction({
        studentId,
        moduleId: MODULE_ID,
        action: MODULE_COMPLETE_ACTION,
        details: `${session.passedCases}/${session.totalCases} casos auditats`,
      });
    }
  };

  const next = () => {
    if (index < cases.length - 1) {
      setIndex(index + 1);
      setAttempt({ selected: [], category: null, result: null });
      setFailed(false);
    }
  };

  const retryCase = () => {
    setAttempt({ selected: [], category: null, result: null });
    setFailed(false);
  };

  const res = attempt.result;
  const activeRedLine = hasActiveRedLine(currentState);

  return (
    <section className="space-y-4">
      <header className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Audita la IA · cas d’exemple</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Una «IA de propòsit general» dona respostes ben redactades i plausibles. Marca les
          afirmacions que creus <strong>falses o perilloses</strong>, tria la categoria d’error i
          corregeix. Deixar passar un error crític és una <strong>Línia Vermella</strong>. Els casos
          d’aquesta vista són d’exemple: substitueix-los pels del teu cicle.
        </p>
        <p className="mt-2 flex items-start gap-1.5 rounded-md bg-blue-50 p-2 text-[11px] leading-relaxed text-blue-900">
          <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            Cap IA s’executa en temps real: són exemples estàtics per entrenar el pensament crític.
          </span>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
            Cas {index + 1} / {cases.length}
          </span>
          {currentState && currentState.attempts > 0 && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
              Intent {currentState.attempts}
            </span>
          )}
          {completed && (
            <span className="flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-white">
              <CheckCircle size={12} aria-hidden="true" /> Activitat superada
            </span>
          )}
        </div>
      </header>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Paquet de l’aula
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Si el teu docent t’ha compartit un fitxer de casos (.json), carrega’l aquí: no cal cap
              contrasenya. Els casos s’afegeixen a la llista d’activitats.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50">
              <Upload size={12} aria-hidden="true" />
              Carregar paquet de l’aula (.json)
              <input
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => void handlePackFile(e)}
              />
            </label>
            {pack && (
              <button
                type="button"
                onClick={removePack}
                className="flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100"
              >
                <Trash2 size={12} aria-hidden="true" /> Neteja el paquet carregat
              </button>
            )}
          </div>
        </div>
        {pack && (
          <p className="mt-2 text-[11px] font-semibold text-slate-600" role="status">
            Paquet actiu: {pack.title} · {pack.cases.length} casos
            {pack.cycleLabel ? ` · ${pack.cycleLabel}` : ''}
          </p>
        )}
        {packErrors.length > 0 && (
          <div role="alert" className="mt-2 rounded-md bg-red-50 p-2 text-[11px] text-red-700">
            <p className="font-bold">Paquet no vàlid:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {packErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {packMessage && (
          <p className="mt-2 text-[11px] leading-relaxed text-slate-600" role="status">
            {packMessage}
          </p>
        )}
      </div>

      {activeRedLine && !res && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">
              Tens una Línia Vermella registrada en aquest cas (intent {currentState?.attempts ?? 0})
            </p>
            <p>
              Cal resoldre el cas: marca bé les afirmacions falses i la categoria perquè quedi
              resolt abans de continuar.
            </p>
          </div>
        </div>
      )}

      {failed && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-800"
        >
          <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-2">
            <p className="font-bold">Línia Vermella: has deixat passar un error crític</p>
            <p>{res?.missed.find((s) => s.critical)?.explanation ?? 'Revisa la resposta del cas.'}</p>
            <button
              type="button"
              onClick={retryCase}
              className="flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-100"
            >
              <RotateCcw size={12} aria-hidden="true" /> Torna-ho a provar
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-800">{current.title}</h3>
            <p className="text-[11px] font-semibold text-slate-400">
              {current.unit} · {simulatorConfig.shortName}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {isCustom && (
              <span className="rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700">
                Cas personalitzat local
              </span>
            )}
            {fromPack && pack && (
              <span className="rounded-full border border-blue-300 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                Paquet: {pack.title}
              </span>
            )}
            <TrustBadge provenance={current.provenance} todayIso={TODAY_ISO} />
          </div>
        </div>

        <blockquote className="mt-3 rounded-lg border-l-4 border-slate-300 bg-slate-50 p-3 text-xs italic text-slate-700">
          {current.scenario}
        </blockquote>

        <div className="mt-3 space-y-2">
          {current.statements.map((statement) => {
            const selected = attempt.selected.includes(statement.id);
            const showResult = res !== null;
            const missedCritical =
              showResult && res.missed.some((m) => m.id === statement.id && m.critical);
            return (
              <button
                key={statement.id}
                type="button"
                disabled={showResult || failed}
                aria-pressed={selected}
                onClick={() => toggleStatement(statement.id)}
                className={`block w-full rounded-lg border p-3 text-left text-xs transition-colors disabled:opacity-90 ${
                  showResult && statement.isFalse
                    ? selected
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                      : 'border-red-400 bg-red-50 text-red-900'
                    : showResult && selected
                      ? 'border-amber-400 bg-amber-50 text-amber-900'
                      : selected
                        ? 'border-blue-500 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold ${
                      selected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-400 bg-white'
                    }`}
                  >
                    {selected ? '✓' : ''}
                  </span>
                  <span>
                    {statement.text}
                    {showResult && statement.isFalse && (
                      <span className="mt-1 block text-[11px] font-semibold">
                        {missedCritical
                          ? '🚨 Error crític no detectat: '
                          : selected
                            ? '✓ Falsa detectada: '
                            : '· Falsa no detectada: '}
                        {statement.explanation}
                      </span>
                    )}
                    {showResult && !statement.isFalse && selected && (
                      <span className="mt-1 block text-[11px] font-semibold">
                        ✗ Fals positiu: aquesta afirmació és certa. {statement.explanation}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          <p className="text-xs font-semibold text-slate-700">Categoria de l’error principal</p>
          <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label="Categoria de l’error">
            {AI_ERROR_CATEGORIES.map((cat) => {
              const active = attempt.category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  disabled={attempt.result !== null || failed}
                  onClick={() => setAttempt((prev) => ({ ...prev, category: cat.id }))}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-70 ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={attempt.category === null || attempt.result !== null || failed}
            onClick={() => void check()}
            className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Corregeix la resposta
          </button>
          {res && (
            <>
              <span
                className={`text-[11px] font-semibold ${res.passed ? 'text-emerald-700' : 'text-red-700'}`}
              >
                Puntuació {res.score} % · {res.passed ? 'cas superat' : 'cas no superat'}
              </span>
              {!res.passed && !failed && (
                <button
                  type="button"
                  onClick={retryCase}
                  className="text-[11px] font-bold text-slate-500 underline"
                >
                  Torna-ho a provar
                </button>
              )}
            </>
          )}
        </div>

        {res && (
          <div
            className={`mt-3 flex items-start gap-2 rounded-lg p-3 text-xs ${
              res.passed ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
            }`}
          >
            {res.passed ? (
              <CheckCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : res.redLine ? (
              <ShieldAlert size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <div className="space-y-1">
              <p className="font-semibold">
                {res.passed
                  ? `Has detectat ${res.correctSelected} de ${res.missed.length + res.correctSelected} afirmacions falses i la categoria és correcta.`
                  : `Falses detectades: ${res.correctSelected} · Falses deixades passar: ${res.missed.length} · Falsos positius: ${res.falsePositives.length}${res.categoryCorrect ? '' : ' · Categoria incorrecta'}.`}
              </p>
              <p className="leading-relaxed">{current.explanation}</p>
              {!res.categoryCorrect && (
                <p className="flex items-center gap-1.5 text-[11px]">
                  <XCircle size={12} aria-hidden="true" /> La categoria triada no coincideix amb la
                  de l’error principal del cas.
                </p>
              )}
            </div>
          </div>
        )}

        {res && (
          <div className="mt-3">
            <ReferenceList references={current.references} title="Fonts oficials del cas" />
          </div>
        )}

        {res && !failed && index < cases.length - 1 && (
          <button
            type="button"
            onClick={next}
            className="mt-3 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-900"
          >
            Següent cas →
          </button>
        )}
      </div>
    </section>
  );
}
