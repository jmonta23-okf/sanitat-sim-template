/**
 * DemoActivity.tsx — activitat d'exemple procedimental (4 passos ordenables):
 * protocol davant una possible bretxa de dades. Cada comprovació registra una
 * evidència real amb durada, etiquetes curriculars (`raTags` del mòdul) i
 * intent persistent; en encertar l'ordre es completa el mòdul.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type FC } from 'react';
import { CheckCircle, ListOrdered, PlayCircle, RefreshCw, RotateCcw, XCircle } from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';
import { db, type LogRow } from '../../lib/db';
import { MODULE_COMPLETE_ACTION, computeEvidence } from '../../lib/evidence';
import { getBadgeStatuses } from '../../lib/badges';
import { logAction } from '../../lib/actionLogger';
import { nowMs } from '../../lib/clock';
import { attemptStore, type CaseAttemptState } from '../../lib/attemptStore';
import { readReflection } from '../../lib/reflection';
import { playClinicalSound } from '../../lib/clinicalAudio';
import { CaseShiftStrip } from '../../components/shared/CaseShiftStrip';
import {
  BREACH_ORDER,
  BREACH_STEPS,
  evaluateProcedure,
  type ProcedureEvaluation,
} from '../../lib/demoProcedure';
import { useAuthStore } from '../../store/useAuthStore';

const DEMO_MODULE_ID = 'demo';
const DEMO_CASE_ID = 'demo';

export const DemoActivity: FC = () => {
  const studentId = useAuthStore((s) => s.studentId);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [startedAt, setStartedAt] = useState<number>(() => nowMs());
  const [attemptState, setAttemptState] = useState<CaseAttemptState | undefined>(() =>
    studentId ? attemptStore.get(studentId, DEMO_CASE_ID) : undefined
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [evaluation, setEvaluation] = useState<ProcedureEvaluation | null>(null);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    if (!studentId) return;
    try {
      const rows = await db.actionLogs.where('studentId').equals(studentId).toArray();
      if (mounted.current) setLogs(rows);
    } catch {
      if (mounted.current) setLogs([]);
    }
  }, [studentId]);

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    db.actionLogs
      .where('studentId')
      .equals(studentId)
      .toArray()
      .then((rows) => {
        if (!cancelled) setLogs(rows);
      })
      .catch(() => {
        if (!cancelled) setLogs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  const stepById = (id: string) => BREACH_STEPS.find((s) => s.id === id);

  const pickStep = (id: string) => {
    if (busy || evaluation || selected.includes(id)) return;
    playClinicalSound('click');
    setSelected((prev) => [...prev, id]);
  };

  const removeStep = (id: string) => {
    if (busy || evaluation) return;
    playClinicalSound('click');
    setSelected((prev) => prev.filter((s) => s !== id));
  };

  const resetOrder = () => {
    if (evaluation) {
      setEvaluation(null);
      setStartedAt(nowMs());
    }
    playClinicalSound('click');
    setSelected([]);
  };

  const check = async () => {
    if (!studentId || busy || evaluation) return;
    const res = evaluateProcedure(selected);
    playClinicalSound(res.correct ? 'success' : 'warning');
    setEvaluation(res);
    setBusy(true);
    try {
      const recorded = attemptStore.recordAttempt(studentId, DEMO_CASE_ID, {
        passed: res.correct,
        redLine: false,
      });
      setAttemptState(recorded.state);
      await logAction({
        studentId,
        moduleId: DEMO_MODULE_ID,
        action: 'demo_procedure',
        caseId: DEMO_CASE_ID,
        isError: !res.correct,
        isRetry: recorded.isRetry,
        startedAt,
        details: `ordre:${selected.join('>')}`,
      });
      setStartedAt(nowMs());
      await reload();
      // El `module_complete` només es registra des del botó «Marca el mòdul com
      // a completat» (punt únic): així no es duplica mai.
    } finally {
      setBusy(false);
    }
  };

  const markComplete = async () => {
    if (!studentId || busy || evaluation?.correct !== true) return;
    setBusy(true);
    playClinicalSound('success');
    try {
      await logAction({
        studentId,
        moduleId: DEMO_MODULE_ID,
        action: MODULE_COMPLETE_ACTION,
        details: 'Activitat d’exemple completada',
      });
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const evidence = useMemo(() => computeEvidence(logs, simulatorConfig.modules), [logs]);
  const moduleCompleted =
    evidence.modules.find((m) => m.moduleId === DEMO_MODULE_ID)?.completed === true;
  const hasReflection = useMemo(
    () => (studentId ? readReflection(studentId).trim().length > 0 : false),
    [studentId]
  );
  const badges = useMemo(
    () => getBadgeStatuses({ evidence, logs, hasReflection }),
    [evidence, logs, hasReflection]
  );

  return (
    <section className="sim-card-enter space-y-4">
      <CaseShiftStrip
        key={DEMO_CASE_ID}
        caseLabel="Activitat d’exemple · possible bretxa de dades"
        status={
          evaluation
            ? evaluation.correct
              ? 'Cas superat'
              : 'Revisa l’ordre'
            : 'En curs'
        }
      />
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-800">
          Activitat d’exemple · Possible bretxa de dades
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          Has detectat un accés no autoritzat a dades de l’alumnat. Ordena els quatre passos del
          protocol d’actuació (RGPD art. 5.1.f i 33; LOPDGDD art. 5). Cada comprovació queda
          registrada com a evidència real amb la seva durada i les etiquetes curriculars del mòdul.
        </p>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Passos disponibles
            </h3>
            <ul className="mt-2 space-y-2">
              {BREACH_STEPS.filter((step) => !selected.includes(step.id)).map((step) => (
                <li key={step.id}>
                  <button
                    type="button"
                    data-testid={`demo-step-${step.id}`}
                    disabled={busy || evaluation !== null}
                    onClick={() => pickStep(step.id)}
                    className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <span className="font-semibold">{step.label}</span>
                    <span className="mt-0.5 block text-slate-600">{step.description}</span>
                  </button>
                </li>
              ))}
              {selected.length === BREACH_STEPS.length && (
                <li className="text-sm text-slate-600">Tots els passos són a l’ordre triat.</li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-slate-600">
              <ListOrdered size={13} aria-hidden="true" /> El teu ordre
            </h3>
            {selected.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">
                Tria els passos de l’esquerra en l’ordre correcte.
              </p>
            ) : (
              <ol className="mt-2 space-y-1.5">
                {selected.map((id, i) => {
                  const step = stepById(id);
                  return (
                    <li
                      key={id}
                      className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm"
                    >
                      <span className="font-semibold text-slate-700">
                        {i + 1}. {step?.label ?? id}
                      </span>
                      {!evaluation && (
                        <button
                          type="button"
                          onClick={() => removeStep(id)}
                          aria-label={`Treure el pas ${i + 1}`}
                          className="text-slate-600 hover:text-slate-800"
                        >
                          <RotateCcw size={12} aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="demo-check"
            disabled={busy || selected.length !== BREACH_ORDER.length || evaluation !== null}
            onClick={() => void check()}
            className="flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <CheckCircle size={14} aria-hidden="true" /> Comprova l’ordre
          </button>
          {evaluation && (
            <button
              type="button"
              disabled={busy}
              onClick={resetOrder}
              className="flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={14} aria-hidden="true" /> Torna-ho a provar
            </button>
          )}
          <button
            type="button"
            disabled={busy || !studentId || evaluation?.correct !== true || moduleCompleted}
            onClick={() => void markComplete()}
            className="flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
          >
            <PlayCircle size={14} aria-hidden="true" /> Marca el mòdul com a completat
          </button>
        </div>

        {evaluation && (
          <div
            role="status"
            className={`mt-3 flex items-start gap-2 rounded-lg p-3 text-sm ${
              evaluation.correct ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
            }`}
          >
            {evaluation.correct ? (
              <CheckCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <XCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <p className="font-semibold">{evaluation.message}</p>
          </div>
        )}

        <p className="mt-3 flex items-center gap-1 text-sm text-slate-600">
          <RefreshCw size={11} aria-hidden="true" />
          {logs.length} evidències registrades per al codi {studentId || '—'}
          {attemptState && attemptState.attempts > 0 && (
            <span> · {attemptState.attempts} intents</span>
          )}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-slate-700">Evidències del mòdul</h3>
        {evidence.modules
          .filter((m) => m.moduleId === DEMO_MODULE_ID)
          .map((mod) => (
            <div key={mod.moduleId} className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-600">Accions</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{mod.actions}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-600">Errors</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{mod.errors}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-600">Precisió</p>
                <p className="mt-1 text-lg font-bold text-emerald-700">
                  {mod.accuracyPct === null
                    ? '—'
                    : `${mod.accuracyPct.toFixed(1).replace('.', ',')} %`}
                </p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-600">Estat</p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {mod.completed ? 'Completat' : 'En curs'}
                </p>
              </div>
            </div>
          ))}

        <ul className="mt-4 flex flex-wrap gap-2">
          {badges.map((badge) => (
            <li
              key={badge.id}
              title={badge.description}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                badge.unlocked
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <span aria-hidden="true">{badge.icon}</span> {badge.title}
              {!badge.unlocked && ' · bloquejada'}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default DemoActivity;
