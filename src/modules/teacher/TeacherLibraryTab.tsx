/**
 * TeacherLibraryTab.tsx — Pestanya 2 · Biblioteca de recursos.
 *
 * Totes les missions i casos (base + personalitzats locals) amb detall complet
 * dins `<details>`, `TrustBadge`, i per als personalitzats: «He revisat»,
 * «Retirar revisió» i «Esborrar». Els elements base de la plantilla són de
 * només lectura (es substitueixen editant `src/content/`).
 */

import { useEffect, useState } from 'react';
import { CheckCircle, Trash2, Undo2 } from 'lucide-react';
import { contentMissions } from '../../content/missions';
import { SAMPLE_AI_AUDIT_CASES } from '../../lib/aiAuditEngine';
import { TrustBadge } from '../../components/shared/TrustBadge';
import { ReferenceList } from '../../components/shared/ReferenceList';
import {
  readCustomCases,
  removeCustomCase,
  removeCustomMission,
  reviewCustomCase,
  reviewCustomMission,
  subscribeCustomCases,
  unreviewCustomCase,
  unreviewCustomMission,
  type StoredCustomCases,
} from '../../lib/customCasesStore';
import { isHumanReviewed } from '../../lib/okfGovernance';
import type { MissionStep } from '../../lib/missionEngine';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

function MissionStepSummary({ step }: { step: MissionStep }) {
  if (step.kind === 'dialogue') {
    return (
      <div>
        <p className="font-semibold text-slate-700">Diàleg · {step.speaker} ({step.speakerRole})</p>
        <p>{step.prompt}</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          {step.options.map((o) => (
            <li key={o.id}>
              {o.isCorrect ? '✓ Correcta' : '✗ Incorrecta'}
              {o.redLine ? ' · Línia Vermella' : ''}: {o.text}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (step.kind === 'sequence') {
    return (
      <div>
        <p className="font-semibold text-slate-700">Seqüència</p>
        <p>{step.instruction}</p>
        <p className="mt-1">
          Ordre correcte: {step.correctOrder.map((id) => step.items.find((i) => i.id === id)?.label ?? id).join(' → ')}
        </p>
      </div>
    );
  }
  if (step.kind === 'classify') {
    return (
      <div>
        <p className="font-semibold text-slate-700">Classificació</p>
        <p>{step.instruction}</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          {step.items.map((item) => (
            <li key={item.id}>
              {item.label} → {step.buckets.find((b) => b.id === item.correctBucketId)?.label ?? item.correctBucketId}
              {item.redLineIfWrong ? ' · Línia Vermella si falla' : ''}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (step.kind === 'inspect') {
    return (
      <div>
        <p className="font-semibold text-slate-700">Inspecció · {step.documentTitle}</p>
        <p className="italic">{step.documentText}</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          {step.statements.map((st) => (
            <li key={st.id}>
              {st.isFalse ? '✗ Falsa' : '✓ Certa'}
              {st.critical ? ' · error crític' : ''}: {st.text}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div>
      <p className="font-semibold text-slate-700">Comprovació numèrica</p>
      <p>{step.instruction}</p>
      <p className="mt-1">
        {step.parameterLabel}: {step.expectedValue} {step.unit} (± {step.tolerance})
      </p>
    </div>
  );
}

export default function TeacherLibraryTab() {
  const [customCases, setCustomCases] = useState<StoredCustomCases>(() => readCustomCases());
  const [reviewer, setReviewer] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeCustomCases(() => setCustomCases(readCustomCases()));
    return unsubscribe;
  }, []);

  const customMissions = customCases.missions ?? [];
  const reviewerId = reviewer.trim() === '' ? 'docent' : reviewer;

  const markReviewed = (caseId: string) => {
    setCustomCases(reviewCustomCase(caseId, reviewerId));
    setMessage(`Cas «${caseId}» marcat com a validat docent.`);
  };
  const unmarkReviewed = (caseId: string) => {
    setCustomCases(unreviewCustomCase(caseId));
    setMessage(`Revisió retirada del cas «${caseId}»: torna a estar pendent de revisió docent.`);
  };
  const deleteCustomCase = (caseId: string) => {
    setCustomCases(removeCustomCase(caseId));
    setMessage(`Cas «${caseId}» esborrat dels casos personalitzats locals.`);
  };
  const markMissionReviewed = (missionId: string) => {
    setCustomCases(reviewCustomMission(missionId, reviewerId));
    setMessage(`Missió «${missionId}» marcada com a validada docent.`);
  };
  const unmarkMissionReviewed = (missionId: string) => {
    setCustomCases(unreviewCustomMission(missionId));
    setMessage(`Revisió retirada de la missió «${missionId}»: torna a estar pendent.`);
  };
  const deleteCustomMission = (missionId: string) => {
    setCustomCases(removeCustomMission(missionId));
    setMessage(`Missió «${missionId}» esborrada dels elements personalitzats locals.`);
  };

  return (
    <div className="space-y-4" data-testid="teacher-library-tab">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-base font-bold text-slate-900">Biblioteca de recursos</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          Missions i casos «Audita la IA» de la base de la plantilla i dels elements personalitzats
          locals. Els recursos personalitzats arriben com a <strong>pendents de revisió docent</strong>{' '}
          fins que els reviseu.
        </p>
        <label className="mt-3 block text-xs font-semibold text-slate-600">
          Identificador o inicials del revisor (opcional)
          <input
            value={reviewer}
            onChange={(e) => setReviewer(e.target.value)}
            placeholder="docent"
            maxLength={40}
            className="mt-1 block w-48 rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
          />
        </label>
        {message && (
          <p role="status" className="mt-2 text-sm font-semibold text-emerald-700">
            {message}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Recursos base de la plantilla (només lectura)
        </h4>
        <ul className="mt-2 space-y-1.5">
          {contentMissions.map((m) => (
            <li key={`base-mission-${m.id}`} className="rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-sm">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="font-semibold text-slate-800">{m.title}</span>{' '}
                    <span className="text-xs text-slate-600">· Missió base · {m.id}</span>
                  </span>
                  <TrustBadge provenance={m.provenance} todayIso={TODAY_ISO} />
                </summary>
                <div className="mt-2 space-y-2 border-t border-slate-200 pt-2 text-sm leading-relaxed text-slate-600">
                  <p><strong className="text-slate-700">Briefing:</strong> {m.briefing}</p>
                  {m.steps.map((step) => (
                    <div key={step.id} className="rounded border border-slate-200 bg-white p-2">
                      <MissionStepSummary step={step} />
                    </div>
                  ))}
                  <ReferenceList references={m.references} title="Fonts de la missió" />
                </div>
              </details>
            </li>
          ))}
          {SAMPLE_AI_AUDIT_CASES.map((c) => (
            <li key={`base-case-${c.id}`} className="rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-sm">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="font-semibold text-slate-800">{c.title}</span>{' '}
                    <span className="text-xs text-slate-600">· Audita la IA base · {c.id}</span>
                  </span>
                  <TrustBadge provenance={c.provenance} todayIso={TODAY_ISO} />
                </summary>
                <div className="mt-2 space-y-2 border-t border-slate-200 pt-2 text-sm leading-relaxed text-slate-600">
                  <p><strong className="text-slate-700">Escenari:</strong> {c.scenario}</p>
                  <ul className="space-y-1.5">
                    {c.statements.map((st) => (
                      <li
                        key={st.id}
                        className={`rounded border p-1.5 ${
                          st.isFalse ? 'border-red-200 bg-red-50 text-red-900' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <p className="font-semibold">
                          {st.isFalse ? '✗ Falsa' : '✓ Certa'}
                          {st.critical ? ' · error crític' : ''}: {st.text}
                        </p>
                        <p className="mt-0.5 text-slate-600">{st.explanation}</p>
                      </li>
                    ))}
                  </ul>
                  <ReferenceList references={c.references} title="Fonts del cas" />
                </div>
              </details>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Recursos personalitzats locals ({customCases.aiAuditCases.length + customMissions.length})
        </h4>
        {(customCases.aiAuditCases.length + customMissions.length) === 0 && (
          <p className="mt-2 text-sm text-slate-600">
            Encara no hi ha cap recurs personalitzat. Crea’n un amb l’Editor Visual o importa un
            fitxer JSON a la pestanya «Distribució i privadesa».
          </p>
        )}
        {customCases.aiAuditCases.length > 0 && (
          <ul className="mt-2 space-y-1.5">
            {customCases.aiAuditCases.map((c) => (
              <li
                key={`audit-${c.id}`}
                className="rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-sm"
              >
                <details className="group">
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-semibold text-slate-800">{c.title}</span>{' '}
                      <span className="text-xs text-slate-600">· Audita la IA · {c.id}</span>
                    </span>
                    <TrustBadge provenance={c.provenance} todayIso={TODAY_ISO} />
                  </summary>
                  <div className="mt-2 space-y-2 border-t border-slate-200 pt-2 text-sm leading-relaxed text-slate-600">
                    <p>
                      <strong className="text-slate-700">Escenari:</strong> {c.scenario}
                    </p>
                    <ul className="space-y-1.5">
                      {c.statements.map((st) => (
                        <li
                          key={st.id}
                          className={`rounded border p-1.5 ${
                            st.isFalse
                              ? 'border-red-200 bg-red-50 text-red-900'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <p className="font-semibold">
                            {st.isFalse ? '✗ Falsa' : '✓ Certa'}
                            {st.critical ? ' · error crític' : ''}: {st.text}
                          </p>
                          <p className="mt-0.5 text-slate-600">{st.explanation}</p>
                        </li>
                      ))}
                    </ul>
                    <p>
                      <strong className="text-slate-700">Explicació:</strong> {c.explanation}
                    </p>
                    <div>
                      <ReferenceList references={c.references} title="Fonts del cas" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!isHumanReviewed(c.provenance) && (
                        <button
                          type="button"
                          onClick={() => markReviewed(c.id)}
                          className="flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          <CheckCircle size={11} aria-hidden="true" />
                          He revisat aquest cas
                        </button>
                      )}
                      {isHumanReviewed(c.provenance) && (
                        <button
                          type="button"
                          onClick={() => unmarkReviewed(c.id)}
                          className="flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100"
                        >
                          <Undo2 size={11} aria-hidden="true" />
                          Retirar revisió
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteCustomCase(c.id)}
                        className="flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2 py-1 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        <Trash2 size={11} aria-hidden="true" />
                        Esborrar cas
                      </button>
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}

        {customMissions.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {customMissions.map((m) => (
              <li key={`mission-${m.id}`} className="rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-sm">
                <details className="group">
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-semibold text-slate-800">{m.title}</span>{' '}
                      <span className="text-xs text-slate-600">· Missió · {m.id}</span>
                    </span>
                    <TrustBadge provenance={m.provenance} todayIso={TODAY_ISO} />
                  </summary>
                  <div className="mt-2 space-y-2 border-t border-slate-200 pt-2 text-sm leading-relaxed text-slate-600">
                    <p><strong className="text-slate-700">Briefing:</strong> {m.briefing}</p>
                    {m.learningObjective && (
                      <p><strong className="text-slate-700">Objectiu:</strong> {m.learningObjective}</p>
                    )}
                    {m.steps.map((step) => (
                      <div key={step.id} className="rounded border border-slate-200 bg-white p-2">
                        <MissionStepSummary step={step} />
                      </div>
                    ))}
                    <div>
                      <ReferenceList references={m.references} title="Fonts de la missió" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!isHumanReviewed(m.provenance) && (
                        <button
                          type="button"
                          onClick={() => markMissionReviewed(m.id)}
                          className="flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          <CheckCircle size={11} aria-hidden="true" /> He revisat aquesta missió
                        </button>
                      )}
                      {isHumanReviewed(m.provenance) && (
                        <button
                          type="button"
                          onClick={() => unmarkMissionReviewed(m.id)}
                          className="flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100"
                        >
                          <Undo2 size={11} aria-hidden="true" /> Retirar revisió
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteCustomMission(m.id)}
                        className="flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2 py-1 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        <Trash2 size={11} aria-hidden="true" /> Esborrar missió
                      </button>
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
