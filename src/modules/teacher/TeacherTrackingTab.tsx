/**
 * TeacherTrackingTab.tsx — Pestanya 1 · Seguiment de l'aula.
 *
 * · Importador múltiple .json/.csv amb validació zod i deduplicació per codi.
 * · KPIs reals de classe i gràfic coherent (mateix denominador: ESTRICTAMENT
 *   `graded_attempt` — Correctes, Errors, Línies Vermelles i Reintents;
 *   sense barrejar `system_event`).
 * · Diagnòstic per alumne i evolució «1r intent → final» (rectificació, LV).
 * · Exportació CSV agregada (csvCell, `—` sense dades, NIA opt-in).
 */

import { useMemo, useState, type ChangeEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileUp, Trash2, Users } from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';
import { db } from '../../lib/db';
import {
  buildAggregatedCsv,
  mergePayloads,
  meanDurationMs,
  parseCsvLogs,
  parseExportJson,
  type ExportPayloadV1,
} from '../../lib/exportSchema';
import {
  buildDiagnosticRows,
  gradableLogs,
  summarizeAttempts,
} from '../../lib/analytics';
import {
  clearImportedPayloads,
  readImportedPayloads,
  writeImportedPayloads,
} from '../../lib/teacherSessions';
import { computeEvidence } from '../../lib/evidence';
import { datedFilename, downloadText } from '../../lib/download';
import { DataSensitivityWarning } from '../../components/rgpd/DataSensitivityWarning';

function formatMeanDuration(ms: number | null): string {
  if (ms === null) return '—';
  return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
}

function formatPct(value: number | null): string {
  if (value === null) return '—';
  return `${value.toFixed(1).replace('.', ',')} %`;
}

function outcomeText(passed: boolean, redLine: boolean, error: boolean): string {
  if (redLine) return 'Línia Vermella';
  if (passed) return 'Superat';
  if (error) return 'Error';
  return 'No superat';
}

export default function TeacherTrackingTab() {
  const [rawPayloads, setRawPayloads] = useState<ExportPayloadV1[]>(() => readImportedPayloads());
  const [errors, setErrors] = useState<string[]>([]);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [includeNiaCsv, setIncludeNiaCsv] = useState(false);

  const merged = useMemo(() => mergePayloads(rawPayloads), [rawPayloads]);
  const payloads = merged.payloads;
  const collisions = merged.collisions;
  const allLogs = useMemo(() => payloads.flatMap((p) => p.logs), [payloads]);
  const evidence = useMemo(
    () => computeEvidence(allLogs, simulatorConfig.modules),
    [allLogs]
  );
  const meanMs = useMemo(() => meanDurationMs(gradableLogs(allLogs)), [allLogs]);
  const graded = useMemo(() => gradableLogs(allLogs), [allLogs]);

  // Mateix denominador per a totes les barres: només intents avaluables.
  const chartData = useMemo(() => {
    const moduleIds = [...new Set(graded.map((l) => l.moduleId))];
    return moduleIds
      .map((id) => {
        const logs = graded.filter((l) => l.moduleId === id);
        const errs = logs.filter((l) => l.isError === true).length;
        const lvs = logs.filter((l) => l.redLine === true).length;
        const retries = logs.filter((l) => l.isRetry === true).length;
        const correct = logs.filter((l) => l.isError !== true && l.redLine !== true).length;
        const label = simulatorConfig.modules.find((m) => m.id === id)?.label ?? id;
        return {
          name: label,
          correctes: correct,
          errors: errs,
          liniesVermelles: lvs,
          reintents: retries,
          intents: logs.length,
        };
      })
      .filter((d) => d.intents > 0);
  }, [graded]);

  const diagnosticRows = useMemo(() => buildDiagnosticRows(allLogs), [allLogs]);

  const reflections = useMemo(
    () => payloads.filter((p) => (p.reflection ?? '').trim().length > 0),
    [payloads]
  );

  const tagStats = useMemo(() => {
    const tags = [...new Set(graded.flatMap((l) => l.curriculumTags ?? []))].sort();
    return tags.map((tag) => {
      const tagLogs = graded.filter((l) => (l.curriculumTags ?? []).includes(tag));
      return { tag, stats: summarizeAttempts(tagLogs) };
    });
  }, [graded]);

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length === 0) return;

    const incoming: ExportPayloadV1[] = [];
    const newErrors: string[] = [];
    const newWarnings: string[] = [];

    for (const file of files) {
      let text: string;
      try {
        text = await file.text();
      } catch {
        newErrors.push(`${file.name}: no s’ha pogut llegir el fitxer.`);
        continue;
      }
      if (file.name.toLowerCase().endsWith('.csv')) {
        const res = parseCsvLogs(text);
        if (res.ok) incoming.push(...res.payloads);
        else newErrors.push(`${file.name}: ${res.errors.join(' · ')}`);
      } else {
        const res = parseExportJson(text);
        if (res.ok) {
          incoming.push(res.payload);
          for (const w of res.warnings) newWarnings.push(`${file.name}: ${w}`);
        } else {
          newErrors.push(`${file.name}: ${res.errors.join(' · ')}`);
        }
      }
    }

    setErrors(newErrors);
    setImportWarnings(newWarnings);
    if (incoming.length > 0) {
      setRawPayloads((prev) => {
        const next = [...prev, ...incoming];
        writeImportedPayloads(next);
        return next;
      });
    }
  };

  const handleExportCsv = async () => {
    if (payloads.length === 0) return;
    const niaByAlias: Record<string, string> = {};
    if (includeNiaCsv) {
      try {
        const rows = await db.aliasToNiaMap.toArray();
        for (const row of rows) niaByAlias[row.alias.trim().toUpperCase()] = row.nia;
      } catch {
        /* sense mapa local: el CSV surt sense NIA */
      }
    }
    downloadText(
      datedFilename('resum_classe', 'csv'),
      buildAggregatedCsv(
        payloads,
        new Date(),
        includeNiaCsv ? { niaByAlias, includeNia: true } : {}
      ),
      'text/csv;charset=utf-8'
    );
  };

  const clearView = () => {
    setRawPayloads([]);
    clearImportedPayloads();
    setErrors([]);
    setConfirmClear(false);
  };

  return (
    <div className="space-y-4" data-testid="teacher-tracking-tab">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Seguiment de l’aula</h3>
            <p className="mt-0.5 text-sm font-medium text-slate-600">
              {payloads.length > 0
                ? `${payloads.length} alumnes · ${allLogs.length} accions`
                : 'Importa els JSON/CSV de l’alumnat per veure les mètriques de classe'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {payloads.length > 0 && (
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                className="flex items-center gap-1 rounded border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Download size={12} aria-hidden="true" />
                Exporta el CSV agregat
              </button>
            )}
            {payloads.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex items-center gap-1 rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                <Trash2 size={12} aria-hidden="true" />
                Netejar dades importades
              </button>
            )}
            {confirmClear && (
              <span className="flex items-center gap-1 text-xs font-bold text-red-700">
                Segur?
                <button
                  type="button"
                  onClick={clearView}
                  className="rounded bg-red-600 px-2 py-1 text-white hover:bg-red-700"
                >
                  Sí, buida
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded border border-slate-300 px-2 py-1 text-slate-600"
                >
                  No
                </button>
              </span>
            )}
          </div>
        </div>

        <div className="mt-4">
          <DataSensitivityWarning extra="Els fitxers importats es guarden a sessionStorage d’aquesta pestanya i no surten cap enlloc. En equips compartits, fes servir un perfil de navegador per alumne." />
        </div>

        {payloads.length > 0 && (
          <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={includeNiaCsv}
              onChange={(e) => setIncludeNiaCsv(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              Incloure columna NIA del mapa local — <strong>dada personal identificativa</strong>{' '}
              (per defecte el CSV surt sense NIA).
            </span>
          </label>
        )}

        <label
          htmlFor="teacher-files"
          className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-sm font-semibold text-slate-600 hover:border-blue-400 hover:bg-blue-50"
        >
          <FileUp size={16} aria-hidden="true" />
          Selecciona fitxers .json (un per alumne) i/o .csv d’accions
          <input
            id="teacher-files"
            type="file"
            accept=".json,.csv,application/json,text/csv"
            multiple
            className="sr-only"
            onChange={handleFiles}
          />
        </label>

        {errors.length > 0 && (
          <div role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">
            <p className="font-bold">Fitxers amb errors de validació:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {importWarnings.length > 0 && (
          <div
            role="status"
            className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
          >
            <p className="font-bold">Avisos en els codis d’alumne importats:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {importWarnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {collisions.length > 0 && (
          <div
            role="alert"
            data-testid="collision-warning"
            className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
          >
            <p className="font-bold">
              Avís de col·lisió: s’han fusionat sessions del mateix codi (no s’ha descartat cap fitxer).
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {collisions.map((c) => (
                <li key={c.studentId}>
                  <span className="font-semibold">{c.studentId}</span>: {c.sources.length} fitxers
                  d’origen ({c.sources.join(', ')}) · {c.addedLogs} logs afegits.
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {payloads.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-1 text-xs uppercase tracking-wide text-slate-600">
                <Users size={12} aria-hidden="true" /> Alumnes
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{payloads.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs uppercase tracking-wide text-slate-600">Intents avaluables</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{graded.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs uppercase tracking-wide text-slate-600">Precisió</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {formatPct(evidence.accuracyPct)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs uppercase tracking-wide text-slate-600">Temps mitjà</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {formatMeanDuration(meanMs)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4" data-testid="tracking-chart">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Intents avaluables per mòdul
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Mateix denominador per a totes les barres: només intents avaluables (sense
              esdeveniments de sistema).
            </p>
            {chartData.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">No hi ha intents avaluables per representar.</p>
            ) : (
              <div className="mt-2 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="correctes" name="Correctes" fill="#15803d" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="errors" name="Errors" fill="#b91c1c" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="liniesVermelles" name="Línies Vermelles" fill="#c2410c" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="reintents" name="Reintents" fill="#0369a1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {diagnosticRows.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4" data-testid="diagnostic-list">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                Diagnòstic per alumne · evolució 1r intent → final
              </h3>
              <ul className="space-y-1.5">
                {diagnosticRows.map((row) => (
                  <li key={`${row.studentId}-${row.moduleId}-${row.caseId}`}>
                    <details className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm">
                      <summary className="cursor-pointer font-semibold text-slate-800">
                        {row.studentId} · {row.tag} · {row.activity} ·{' '}
                        {outcomeText(row.firstPassed, row.firstRedLine, row.firstError)} →{' '}
                        {outcomeText(row.finalPassed, row.finalRedLine, !row.finalPassed)}
                        {row.rectified ? ' (rectificat)' : ''}
                      </summary>
                      <dl className="mt-1.5 grid grid-cols-1 gap-1 text-sm text-slate-700 sm:grid-cols-2">
                        <div>
                          <dt className="inline font-semibold">1r intent: </dt>
                          <dd className="inline">
                            {outcomeText(row.firstPassed, row.firstRedLine, row.firstError)}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline font-semibold">Darrer intent: </dt>
                          <dd className="inline">
                            {row.finalRedLine
                              ? 'Línia Vermella'
                              : row.finalPassed
                                ? row.rectified
                                  ? 'Superat (rectificació)'
                                  : 'Superat'
                                : 'No superat'}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline font-semibold">Línia Vermella: </dt>
                          <dd className="inline">{row.redLine ? 'Sí' : 'No'}</dd>
                        </div>
                        <div>
                          <dt className="inline font-semibold">Reintents: </dt>
                          <dd className="inline">{row.retries}</dd>
                        </div>
                      </dl>
                    </details>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tagStats.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4" data-testid="tag-breakdown">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                Desglossament per etiqueta curricular
              </h3>
              <ul className="space-y-1.5 text-sm">
                {tagStats.map(({ tag, stats }) => (
                  <li
                    key={tag}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-3 py-1.5"
                  >
                    <span className="font-bold text-slate-700">{tag}</span>
                    <span className="text-slate-600">
                      {stats.gradedAttempts} intents · {stats.gradedErrors} errors ·{' '}
                      {stats.gradedAttempts === 0
                        ? '—'
                        : `${(stats.accuracyPct ?? 0).toFixed(1).replace('.', ',')} %`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {reflections.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                Reflexions lliurades ({reflections.length})
              </h3>
              <div className="space-y-2">
                {reflections.map((p) => (
                  <details
                    key={p.studentId}
                    className="rounded border border-slate-200 p-2 text-sm"
                  >
                    <summary className="cursor-pointer font-semibold text-slate-700">
                      Reflexió de {p.studentId} — per a revisió docent humana
                    </summary>
                    <p className="mt-2 whitespace-pre-wrap leading-relaxed text-slate-600">
                      {p.reflection}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
