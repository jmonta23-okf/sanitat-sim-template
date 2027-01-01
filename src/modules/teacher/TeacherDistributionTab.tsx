/**
 * TeacherDistributionTab.tsx — Pestanya 4 · Distribució i privadesa.
 *
 * · Importació JSON de casos/missions (compatible amb PAQUET_LLM_CASOS.md).
 * · Exportació del `ClassroomPack` (.json), de tots els recursos o només els
 *   revisats.
 * · Mapa local àlies↔NIA (CSV SAGA o edició manual), avís de PIN d'exemple,
 *   `DataSensitivityWarning` i Pànic RGPD global.
 */

import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Download, Map as MapIcon, Trash2 } from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';
import { db, type AliasNiaRow } from '../../lib/db';
import { csvCell, parseCsvRows } from '../../lib/exportSchema';
import { datedFilename, downloadText } from '../../lib/download';
import { DataSensitivityWarning } from '../../components/rgpd/DataSensitivityWarning';
import { PanicRgpdButton } from '../../components/rgpd/PanicRgpdButton';
import { teacherPinUsesFallback } from '../../lib/teacherSession';
import {
  addCustomCases,
  clearCustomCases,
  readCustomCases,
  subscribeCustomCases,
  type StoredCustomCases,
} from '../../lib/customCasesStore';
import { buildClassroomPack, parseCustomCasesJson } from '../../lib/customCasesSchema';
import { isHumanReviewed } from '../../lib/okfGovernance';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

function sortAliasRows(rows: AliasNiaRow[]): AliasNiaRow[] {
  return rows.sort((a, b) => a.alias.localeCompare(b.alias));
}

export default function TeacherDistributionTab() {
  const [aliasMap, setAliasMap] = useState<AliasNiaRow[]>([]);
  const [aliasInput, setAliasInput] = useState('');
  const [niaInput, setNiaInput] = useState('');
  const [aliasError, setAliasError] = useState<string | null>(null);
  const [customCases, setCustomCases] = useState<StoredCustomCases>(() => readCustomCases());
  const [customInput, setCustomInput] = useState('');
  const [customErrors, setCustomErrors] = useState<string[]>([]);
  const [customMessage, setCustomMessage] = useState<string | null>(null);
  const [packTitle, setPackTitle] = useState(`${simulatorConfig.shortName} · paquet d’aula`);
  const [packReviewedOnly, setPackReviewedOnly] = useState(false);
  const pinFallback = teacherPinUsesFallback();

  const loadAliasMap = useCallback(async () => {
    try {
      const rows = await db.aliasToNiaMap.toArray();
      setAliasMap(sortAliasRows(rows));
    } catch {
      setAliasMap([]);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeCustomCases(() => setCustomCases(readCustomCases()));
    return unsubscribe;
  }, []);

  useEffect(() => {
    let cancelled = false;
    db.aliasToNiaMap
      .toArray()
      .then((rows) => {
        if (!cancelled) setAliasMap(sortAliasRows(rows));
      })
      .catch(() => {
        if (!cancelled) setAliasMap([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const importCustomJson = (text: string) => {
    const res = parseCustomCasesJson(text, TODAY_ISO);
    if (!res.ok) {
      setCustomErrors(res.errors);
      setCustomMessage(null);
      return;
    }
    const next = addCustomCases(res.bundle);
    setCustomCases(next);
    setCustomErrors([]);
    setCustomMessage(
      `Importats ${res.bundle.aiAuditCases.length} casos i ${res.bundle.missions.length} missions personalitzats (només locals, pendents de revisió docent).`
    );
    setCustomInput('');
  };

  const handleCustomFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      importCustomJson(text);
    } catch {
      setCustomErrors(['No s’ha pogut llegir el fitxer.']);
      setCustomMessage(null);
    }
  };

  const wipeCustomCases = () => {
    clearCustomCases();
    setCustomCases(readCustomCases());
    setCustomErrors([]);
    setCustomMessage('Casos personalitzats locals esborrats.');
  };

  const addAliasEntry = async (e: FormEvent) => {
    e.preventDefault();
    const alias = aliasInput.trim().toUpperCase();
    const nia = niaInput.trim();
    if (alias.length < 2) {
      setAliasError('L’àlies ha de tenir com a mínim 2 caràcters.');
      return;
    }
    if (nia.length === 0) {
      setAliasError('Cal informar el NIA.');
      return;
    }
    await db.aliasToNiaMap.put({ alias, nia, updatedAt: new Date().toISOString() });
    setAliasInput('');
    setNiaInput('');
    setAliasError(null);
    await loadAliasMap();
  };

  const removeAliasEntry = async (alias: string) => {
    await db.aliasToNiaMap.delete(alias);
    await loadAliasMap();
  };

  const handleSagaCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const text = await file.text();
    const rows = parseCsvRows(text, ';');

    const entries: AliasNiaRow[] = [];
    rows.forEach((row, i) => {
      if (i === 0 && /nia/i.test(row.join(' ')) && /alias/i.test(row.join(' '))) return;
      const nia = (row[0] ?? '').trim();
      const alias = (row[1] ?? '').trim().toUpperCase();
      if (nia.length > 0 && alias.length >= 2) {
        entries.push({ alias, nia, updatedAt: new Date().toISOString() });
      }
    });

    if (entries.length === 0) {
      setAliasError('El CSV SAGA no té cap fila vàlida amb el format NIA;ALIAS.');
      return;
    }
    await db.aliasToNiaMap.bulkPut(entries);
    setAliasError(null);
    await loadAliasMap();
  };

  const exportAliasMap = () => {
    if (aliasMap.length === 0) return;
    // Totes les cel·les passen per csvCell (neutralitza fórmules CSV).
    const lines = [
      'NIA;ALIAS',
      ...aliasMap.map((r) => `${csvCell(r.nia)};${csvCell(r.alias)}`),
    ];
    downloadText(
      datedFilename('mapa_alias_nia', 'csv'),
      `\uFEFF${lines.join('\r\n')}\r\n`,
      'text/csv;charset=utf-8'
    );
  };

  const customMissions = customCases.missions ?? [];
  const totalCustomCount = customCases.aiAuditCases.length + customMissions.length;
  const reviewedCount =
    customCases.aiAuditCases.filter((c) => isHumanReviewed(c.provenance)).length +
    customMissions.filter((m) => isHumanReviewed(m.provenance)).length;
  const pendingCount = totalCustomCount - reviewedCount;

  const exportClassroomPack = () => {
    const selected = packReviewedOnly
      ? customCases.aiAuditCases.filter((c) => isHumanReviewed(c.provenance))
      : customCases.aiAuditCases;
    const selectedMissions = packReviewedOnly
      ? customMissions.filter((m) => isHumanReviewed(m.provenance))
      : customMissions;
    if (selected.length === 0 && selectedMissions.length === 0) {
      setCustomMessage(
        packReviewedOnly
          ? 'No hi ha cap cas ni missió revisats per incloure al paquet.'
          : 'No hi ha cap cas ni missió personalitzats per incloure al paquet.'
      );
      return;
    }
    const pack = buildClassroomPack(selected, {
      title: packTitle.trim() || `${simulatorConfig.shortName} · paquet d’aula`,
      cycleLabel: `${simulatorConfig.cycle} (${simulatorConfig.cycleCode})`,
      ...(selectedMissions.length > 0 ? { missions: selectedMissions } : {}),
    });
    downloadText(
      datedFilename(`paquet-aula_${pack.packId}`, 'json'),
      JSON.stringify(pack, null, 2),
      'application/json'
    );
    const pending =
      selected.filter((c) => !isHumanReviewed(c.provenance)).length +
      selectedMissions.filter((m) => !isHumanReviewed(m.provenance)).length;
    setCustomMessage(
      pending > 0
        ? `Paquet exportat amb ${selected.length} casos i ${selectedMissions.length} missions (${pending} pendents de revisió docent: al paquet hi constaran com a pendents).`
        : `Paquet exportat amb ${selected.length} casos i ${selectedMissions.length} missions revisats.`
    );
  };

  return (
    <div className="space-y-4" data-testid="teacher-distribution-tab">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Distribució i privadesa</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Importa i exporta recursos personalitzats, gestiona el mapa local àlies↔NIA i les
              mesures de privadesa d’aquest navegador.
            </p>
          </div>
          <PanicRgpdButton
            variant="global"
            className="flex items-center gap-1 rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
          />
        </div>
        <div className="mt-3">
          <DataSensitivityWarning extra="Els fitxers importats es guarden a sessionStorage d’aquesta pestanya i no surten cap enlloc. En equips compartits, fes servir un perfil de navegador per alumne." />
        </div>
        {pinFallback && (
          <div
            role="alert"
            className="mt-3 rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-xs font-bold text-amber-900"
          >
            ⚠️ PIN d’exemple actiu ({simulatorConfig.defaultTeacherPinFallback}): configura{' '}
            <code>VITE_TEACHER_PIN</code> abans d’usar-lo amb alumnat.
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Casos i missions personalitzats (només locals)
        </h4>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          Importa un fitxer .json o enganxa el JSON generat amb el{' '}
          <code>docs/PAQUET_LLM_CASOS.md</code>. Els casos es desen només en aquest navegador i
          arriben com a <strong>pendents de revisió docent</strong> fins que el docent els revisi a
          la Biblioteca.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
            Importa un .json de casos
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => void handleCustomFile(e)}
            />
          </label>
          {totalCustomCount > 0 && (
            <button
              type="button"
              onClick={wipeCustomCases}
              className="flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
            >
              <Trash2 size={12} aria-hidden="true" />
              Esborra els elements personalitzats ({totalCustomCount})
            </button>
          )}
        </div>

        <label htmlFor="custom-json" className="mt-3 block text-xs font-semibold text-slate-600">
          O enganxa el JSON aquí
        </label>
        <textarea
          id="custom-json"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          rows={4}
          placeholder='{ "cases": [ { "kind": "ai-audit", … } ] }'
          className="mt-1 w-full rounded-md border border-slate-300 p-2 font-mono text-xs focus:border-blue-600 focus:outline-none"
        />
        <div className="mt-2">
          <button
            type="button"
            disabled={customInput.trim() === ''}
            onClick={() => importCustomJson(customInput)}
            className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Valida i importa
          </button>
        </div>

        {customErrors.length > 0 && (
          <div role="alert" className="mt-2 rounded-md bg-red-50 p-3 text-sm text-red-700">
            <p className="font-bold">JSON no vàlid:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {customErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {customMessage && (
          <p role="status" className="mt-2 text-sm font-semibold text-emerald-700">
            {customMessage}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Circuit Docent → Alumne · Paquet d’aula
        </h4>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          1) Marca com a revisats els casos que vulguis publicar a la Biblioteca · 2) Exporta el
          paquet · 3) L’alumnat el carrega des de la pantalla d’activitats (sense PIN docent).
        </p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-xs font-semibold text-slate-600">
            Títol del paquet
            <input
              value={packTitle}
              onChange={(e) => setPackTitle(e.target.value)}
              maxLength={140}
              className="mt-0.5 block w-64 rounded-md border border-slate-300 px-2 py-1 text-sm focus:border-blue-600 focus:outline-none"
            />
          </label>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={packReviewedOnly}
              onChange={(e) => setPackReviewedOnly(e.target.checked)}
            />
            Només els casos revisats ({reviewedCount})
          </label>
          <button
            type="button"
            onClick={exportClassroomPack}
            className="flex items-center gap-1 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
          >
            <Download size={12} aria-hidden="true" /> Exportar paquet d’aula (.json)
          </button>
          {pendingCount > 0 && !packReviewedOnly && (
            <span className="text-xs font-semibold text-amber-700" role="status">
              Avís: {pendingCount === 1 ? '1 cas pendent' : `${pendingCount} casos pendents`} de
              revisió docent dins el paquet.
            </span>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
          <MapIcon size={13} aria-hidden="true" />
          Mapa opcional àlies↔NIA (només local del docent)
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          Serveix per relacionar el codi d’aula amb el Número d’Identificació de l’Alumne (NIA) sense identificar l’alumne pel nom
          als payloads. Es desa només en aquest navegador i no s’inclou mai a l’exportació de
          l’alumnat. <strong>No hi escriguis DNI ni cap dada identificativa en clar.</strong>
        </p>

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <form onSubmit={addAliasEntry} className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="alias-input" className="block text-xs font-semibold text-slate-600">
                Àlies
              </label>
              <input
                id="alias-input"
                value={aliasInput}
                onChange={(e) => setAliasInput(e.target.value)}
                placeholder="A01"
                maxLength={20}
                autoComplete="off"
                className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="nia-input" className="block text-xs font-semibold text-slate-600">
                NIA
              </label>
              <input
                id="nia-input"
                value={niaInput}
                onChange={(e) => setNiaInput(e.target.value)}
                placeholder="Codi intern"
                maxLength={20}
                autoComplete="off"
                className="w-32 rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
            >
              Afegir
            </button>
          </form>

          <label className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
            Importa CSV SAGA (NIA;ALIAS)
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={handleSagaCsv} />
          </label>

          {aliasMap.length > 0 && (
            <button
              type="button"
              onClick={exportAliasMap}
              className="flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download size={12} aria-hidden="true" /> Exporta el mapa (CSV)
            </button>
          )}
        </div>

        {aliasError && (
          <p role="alert" className="mt-2 text-xs font-semibold text-red-700">
            {aliasError}
          </p>
        )}

        {aliasMap.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th scope="col" className="px-2 py-1.5 font-semibold">
                    Àlies
                  </th>
                  <th scope="col" className="px-2 py-1.5 font-semibold">
                    NIA
                  </th>
                  <th scope="col" className="px-2 py-1.5 font-semibold">
                    Acció
                  </th>
                </tr>
              </thead>
              <tbody>
                {aliasMap.map((row) => (
                  <tr key={row.alias} className="border-t border-slate-100">
                    <td className="px-2 py-1.5 font-mono">{row.alias}</td>
                    <td className="px-2 py-1.5 font-mono">{row.nia}</td>
                    <td className="px-2 py-1.5">
                      <button
                        type="button"
                        onClick={() => removeAliasEntry(row.alias)}
                        aria-label={`Esborrar el mapa de ${row.alias}`}
                        className="rounded p-1 text-slate-600 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Ús compartit del dispositiu
        </h4>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          Els recursos personalitzats i el mapa àlies↔NIA es guarden només en aquest navegador.
          Per netejar-ho tot d’un cop, fes servir el botó <strong>Pànic RGPD</strong> d’aquesta
          pestanya o de la capçalera.
        </p>
      </div>
    </div>
  );
}
