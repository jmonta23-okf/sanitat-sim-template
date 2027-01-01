/**
 * ShiftReportCard.tsx — «Informe de Torn» en completar una missió.
 *
 * Mostra l'estat del torn, puntuació, durada real, XP coherent amb
 * `progression.ts`, desglossament pas a pas, fonts oficials i TrustBadge.
 */

import { AlertTriangle, CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import type {
  MissionDefinition,
  MissionRunResult,
  MissionStep,
  MissionStepResult,
} from '../../lib/missionEngine';
import type { MissionStepRecord } from '../../lib/missionProgress';
import { ReferenceList } from './ReferenceList';
import { TrustBadge } from './TrustBadge';

export interface ShiftReportCardProps {
  mission: MissionDefinition;
  run: MissionRunResult;
  stepResults: Readonly<Record<string, MissionStepResult>>;
  /** Per pas: 1r intent immutable, resultat/rectificació i `rectified`. */
  stepRecords?: Readonly<Record<string, MissionStepRecord>>;
  /** Cert si el primer intent d'algun pas va ser Línia Vermella. */
  firstRedLine?: boolean;
  durationMs: number;
  isRetry: boolean;
  todayIso: string;
  onRepeat: () => void;
}

const STEP_KIND_LABEL: Record<MissionStep['kind'], string> = {
  dialogue: 'Conversa',
  sequence: 'Seqüència',
  classify: 'Classificació',
  inspect: 'Revisió',
  numeric_check: 'Càlcul / Paràmetre',
};

function xpEarned(run: MissionRunResult, isRetry: boolean): number {
  if (run.redLine) return 0;
  if (run.passed) return isRetry ? 50 : 100;
  return 10;
}

function outcomeLabel(r: MissionStepResult): string {
  if (r.redLine) return 'Línia Vermella';
  if (r.passed) return `superat (${r.scorePct} %)`;
  return `no superat (${r.scorePct} %)`;
}

export function ShiftReportCard({
  mission,
  run,
  stepResults,
  stepRecords,
  firstRedLine = false,
  durationMs,
  isRetry,
  todayIso,
  onRepeat,
}: ShiftReportCardProps) {
  const status = run.redLine
    ? 'Incident crític de seguretat'
    : run.passed
      ? 'Resolt satisfactòriament'
      : 'Cal repàs';
  const xp = xpEarned(run, isRetry);
  const seconds = (Math.max(1, durationMs) / 1000).toFixed(1).replace('.', ',');

  return (
    <section
      data-testid="shift-report"
      className="sim-card-enter space-y-3 rounded-xl border border-slate-200 bg-white p-5"
      style={{ borderColor: 'var(--sim-border)' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Informe de Torn
          </p>
          <h3 className="text-base font-bold text-slate-900">{mission.title}</h3>
          <p className="text-xs text-slate-600">
            {mission.unit} · {mission.tier === 'bronze' ? 'Bronze' : mission.tier === 'silver' ? 'Plata' : 'Or'}
          </p>
        </div>
        <TrustBadge provenance={mission.provenance} todayIso={todayIso} />
      </div>

      <div
        role="status"
        className={`flex items-start gap-2 rounded-lg p-3 text-sm ${
          run.redLine
            ? 'bg-red-50 text-red-900'
            : run.passed
              ? 'bg-emerald-50 text-emerald-900'
              : 'bg-amber-50 text-amber-900'
        }`}
      >
        {run.redLine ? (
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        ) : run.passed ? (
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        ) : (
          <XCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        )}
        <div>
          <p className="font-bold">{status}</p>
          <p className="mt-0.5">
            Puntuació {run.scorePct} % · {run.passedSteps}/{run.totalSteps} passos superats
          </p>
          {firstRedLine && (
            <p className="mt-1 font-semibold">
              Incident crític al 1r intent: la Línia Vermella queda registrada encara que després s’hagi rectificat.
            </p>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
          <dt className="font-semibold text-slate-600">Durada real</dt>
          <dd className="mt-0.5 flex items-center gap-1 font-bold text-slate-900">
            <Clock size={12} aria-hidden="true" /> {seconds} s
          </dd>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
          <dt className="font-semibold text-slate-600">XP obtingut</dt>
          <dd className="mt-0.5 font-bold text-slate-900">{xp} XP</dd>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
          <dt className="font-semibold text-slate-600">Torn</dt>
          <dd className="mt-0.5 font-bold text-slate-900">{status}</dd>
        </div>
      </dl>

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Desglossament pas a pas
        </h4>
        <ol className="mt-2 space-y-2">
          {mission.steps.map((step, index) => {
            const r = stepResults[step.id];
            const record = stepRecords?.[step.id];
            return (
              <li
                key={step.id}
                className={`rounded-lg border p-2.5 text-sm ${
                  !r
                    ? 'border-slate-200 bg-slate-50 text-slate-700'
                    : r.redLine
                      ? 'border-red-300 bg-red-50 text-red-900'
                      : r.passed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-amber-300 bg-amber-50 text-amber-900'
                }`}
              >
                <p className="font-bold">
                  Pas {index + 1} · {STEP_KIND_LABEL[step.kind]}
                  {r ? ` · ${r.scorePct} %` : ' · no respost'}
                </p>
                {record && (
                  <p className="mt-0.5 font-semibold">
                    1r intent: {outcomeLabel(record.firstResult)}
                    {record.rectified
                      ? ` → rectificat: ${outcomeLabel(record.result)}`
                      : record.result !== record.firstResult
                        ? ` · darrer intent: ${outcomeLabel(record.result)}`
                        : ''}
                  </p>
                )}
                {r && <p className="mt-0.5 leading-relaxed">{r.feedback}</p>}
              </li>
            );
          })}
        </ol>
      </div>

      <ReferenceList references={mission.references} title="Fonts oficials de la missió" />

      <button
        type="button"
        onClick={onRepeat}
        className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-bold text-white hover:opacity-90"
        style={{ backgroundColor: 'var(--sim-primary)' }}
      >
        <RotateCcw size={13} aria-hidden="true" /> Repetir missió
      </button>
    </section>
  );
}

export default ShiftReportCard;
