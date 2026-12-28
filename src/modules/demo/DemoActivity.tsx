/**
 * DemoActivity.tsx — pàgina d'exemple mínima per provar el flux sencer:
 * acció de l'alumne → log a Dexie → StudentDebrief → export → TeacherDashboard.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type FC } from 'react';
import { CheckCircle, PlayCircle, RefreshCw, XCircle } from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';
import { db, type LogRow } from '../../lib/db';
import { MODULE_COMPLETE_ACTION, computeEvidence } from '../../lib/evidence';
import { getBadgeStatuses } from '../../lib/badges';
import { logAction } from '../../lib/actionLogger';
import { nowMs } from '../../lib/clock';
import { attemptStore, type CaseAttemptState } from '../../lib/attemptStore';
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

  const recordAttempt = async (details: string, isError: boolean) => {
    if (!studentId || busy) return;
    setBusy(true);
    try {
      const recorded = attemptStore.recordAttempt(studentId, DEMO_CASE_ID, {
        passed: !isError,
        redLine: false,
      });
      setAttemptState(recorded.state);
      await logAction({
        studentId,
        moduleId: DEMO_MODULE_ID,
        action: 'demo_check',
        caseId: DEMO_CASE_ID,
        isError,
        isRetry: recorded.isRetry,
        startedAt,
        details,
      });
      setStartedAt(nowMs());
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const markComplete = async () => {
    if (!studentId || busy) return;
    setBusy(true);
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

  const evidence = useMemo(
    () => computeEvidence(logs, simulatorConfig.modules),
    [logs]
  );

  const badges = useMemo(
    () => getBadgeStatuses({ evidence, logs, hasReflection: false }),
    [evidence, logs]
  );

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-800">Activitat d’exemple</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Aquest mòdul és el mínim per comprovar que tota la capa comuna funciona: cada botó
          registra una evidència real amb la seva durada. Substitueix-lo pel mòdul del teu
          simulador quan creïs el projecte nou.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || !studentId}
            onClick={() => void recordAttempt('Resposta correcta a l’activitat d’exemple', false)}
            className="flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <CheckCircle size={14} aria-hidden="true" />
            Respon correctament
          </button>
          <button
            type="button"
            disabled={busy || !studentId}
            onClick={() => void recordAttempt('Resposta amb error a l’activitat d’exemple', true)}
            className="flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
          >
            <XCircle size={14} aria-hidden="true" />
            Respon amb error (simulat)
          </button>
          <button
            type="button"
            disabled={busy || !studentId}
            onClick={() => void markComplete()}
            className="flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
          >
            <PlayCircle size={14} aria-hidden="true" />
            Marca el mòdul com a completat
          </button>
        </div>

        <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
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
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Accions</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{mod.actions}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Errors</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{mod.errors}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Precisió</p>
                <p className="mt-1 text-lg font-bold text-emerald-700">
                  {mod.accuracyPct === null
                    ? '—'
                    : `${mod.accuracyPct.toFixed(1).replace('.', ',')} %`}
                </p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Estat</p>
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
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                badge.unlocked
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-400'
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
