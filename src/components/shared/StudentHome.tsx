/**
 * StudentHome.tsx — pantalla d'inici orientadora de l'alumne.
 *
 * Després d'iniciar sessió com a alumne mostra una vista neta i calma:
 * · Què es treballa en aquest torn (lloc de treball + torn).
 * · Targeta «Següent pas recomanat» amb accés directe a la primera activitat
 *   pendent.
 * · Llista d'activitats amb objectiu d'aprenentatge, temps estimat (min),
 *   estat (Pendent / En curs / Completada / Incident crític) i botó d'entrada.
 *
 * Sense rànquings ni gamificació excessiva: la progressió continua discreta a
 * `WorkstationBar`.
 */

import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Compass } from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';
import { contentMissions } from '../../content/missions';
import { useAuthStore } from '../../store/useAuthStore';
import { db, type LogRow } from '../../lib/db';
import { MODULE_COMPLETE_ACTION } from '../../lib/evidence';
import { LOGS_UPDATED_EVENT } from '../../lib/actionLogger';
import { attemptStore, hasActiveRedLine } from '../../lib/attemptStore';
import { readMissionProgress } from '../../lib/missionProgress';
import { readClassroomPack, subscribeClassroomPack } from '../../lib/classroomPackStore';
import type { MissionDefinition } from '../../lib/missionEngine';

type ActivityStatus = 'Pendent' | 'En curs' | 'Completada' | 'Incident crític';

interface ActivityItem {
  id: string;
  title: string;
  objective: string;
  minutes: number;
  status: ActivityStatus;
  href: string;
  actionLabel: string;
}

const STATUS_STYLE: Record<ActivityStatus, string> = {
  Pendent: 'border-slate-300 bg-slate-50 text-slate-700',
  'En curs': 'border-blue-300 bg-blue-50 text-blue-800',
  Completada: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  'Incident crític': 'border-red-300 bg-red-50 text-red-800',
};

const MODULE_META: Record<string, { objective: string; minutes: number }> = {
  'audit-ai': {
    objective:
      'Detectar afirmacions falses o perilloses en una resposta d’IA i classificar l’error principal.',
    minutes: 8,
  },
  demo: {
    objective:
      'Practicar l’ordre d’actuació davant una possible bretxa de dades en quatre passos.',
    minutes: 6,
  },
  debrief: {
    objective:
      'Escriure una reflexió breu i exportar les evidències pseudonimitzades del torn.',
    minutes: 5,
  },
};

function missionStatus(studentId: string, missionId: string): ActivityStatus {
  const attempt = attemptStore.get(studentId, missionId);
  const progress = readMissionProgress(studentId, missionId);
  if (hasActiveRedLine(attempt) && !progress.completed) return 'Incident crític';
  if (progress.completed) return 'Completada';
  if (
    progress.index > 0 ||
    Object.keys(progress.results).length > 0 ||
    Object.keys(progress.answers).length > 0
  ) {
    return 'En curs';
  }
  return 'Pendent';
}

function missionHref(missionId: string): string {
  return `#/missions?missio=${encodeURIComponent(missionId)}`;
}

function actionLabelFor(status: ActivityStatus): string {
  if (status === 'Completada') return 'Tornar-hi';
  if (status === 'En curs' || status === 'Incident crític') return 'Continuar';
  return 'Entra';
}

export default function StudentHome() {
  const role = useAuthStore((s) => s.role);
  const studentId = useAuthStore((s) => s.studentId);
  const [pack, setPack] = useState(() => readClassroomPack());
  const [logs, setLogs] = useState<LogRow[]>([]);

  useEffect(() => subscribeClassroomPack(() => setPack(readClassroomPack())), []);

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    const load = async () => {
      try {
        const rows = await db.actionLogs.where('studentId').equals(studentId).toArray();
        if (!cancelled) setLogs(rows);
      } catch {
        if (!cancelled) setLogs([]);
      }
    };
    void load();
    const onUpdate = () => void load();
    window.addEventListener(LOGS_UPDATED_EVENT, onUpdate);
    return () => {
      cancelled = true;
      window.removeEventListener(LOGS_UPDATED_EVENT, onUpdate);
    };
  }, [studentId]);

  const missions: readonly MissionDefinition[] = useMemo(() => {
    const packMissions = pack?.missions ?? [];
    return packMissions.length > 0 ? packMissions : contentMissions;
  }, [pack]);

  const items: ActivityItem[] = useMemo(() => {
    const moduleStatus = (moduleId: string): ActivityStatus => {
      const rows = logs.filter((l) => l.moduleId === moduleId);
      if (rows.length === 0) return 'Pendent';
      const lastGraded = [...rows]
        .reverse()
        .find((l) => l.eventType === 'graded_attempt' || l.redLine === true);
      if (rows.some((l) => l.action === MODULE_COMPLETE_ACTION && !l.isError)) {
        return 'Completada';
      }
      if (lastGraded && lastGraded.redLine === true) return 'Incident crític';
      return 'En curs';
    };
    const list: ActivityItem[] = [];
    for (const mission of missions) {
      const status = missionStatus(studentId, mission.id);
      list.push({
        id: `missio-${mission.id}`,
        title: mission.title,
        objective:
          mission.learningObjective ??
          `Resoldre la missió «${mission.title}» amb tots els passos superats.`,
        minutes: mission.estimatedMinutes ?? 10,
        status,
        href: missionHref(mission.id),
        actionLabel: actionLabelFor(status),
      });
    }
    const studentModules = simulatorConfig.modules.filter(
      (m) => m.id !== 'inici' && m.allowedRoles.includes(role) && m.id !== 'missions'
    );
    for (const mod of studentModules) {
      const meta = MODULE_META[mod.id] ?? { objective: mod.description, minutes: 8 };
      const status = moduleStatus(mod.id);
      list.push({
        id: `modul-${mod.id}`,
        title: mod.label,
        objective: meta.objective,
        minutes: meta.minutes,
        status,
        href: `#${mod.route}`,
        actionLabel: actionLabelFor(status),
      });
    }
    return list;
  }, [missions, role, studentId, logs]);

  const nextRecommended =
    items.find((it) => it.status === 'Incident crític') ??
    items.find((it) => it.status === 'En curs') ??
    items.find((it) => it.status === 'Pendent') ??
    null;

  const workplace = simulatorConfig.theme?.workplaceName ?? 'Unitat Clínica';
  const shift = simulatorConfig.theme?.shiftLabel ?? 'Torn de matí';

  return (
    <section className="space-y-4" data-testid="student-home">
      <header className="sim-card-enter rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
          {workplace} · {shift}
        </p>
        <h2 className="mt-1 text-lg font-extrabold tracking-tight text-slate-900">
          Què treballaràs en aquest torn
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">
          Treballes a <strong>{workplace}</strong> durant el <strong>{shift.toLowerCase()}</strong>.
          Tens {items.length} activitats: comença per la recomanada i avança al teu ritme.
        </p>
      </header>

      {nextRecommended && (
        <div className="rounded-xl border-2 border-blue-200 bg-blue-50 p-5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-800">
            <Compass size={13} aria-hidden="true" /> Següent pas recomanat
          </p>
          <h3 className="mt-1 text-base font-bold text-slate-900">{nextRecommended.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">{nextRecommended.objective}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 text-xs font-semibold text-slate-600">
              <Clock size={12} aria-hidden="true" /> {nextRecommended.minutes} min
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-xs font-bold ${
                STATUS_STYLE[nextRecommended.status]
              }`}
            >
              {nextRecommended.status}
            </span>
          </div>
          <a
            href={nextRecommended.href}
            className="mt-3 inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-sm font-bold text-white hover:opacity-90"
            style={{ backgroundColor: 'var(--sim-primary)' }}
          >
            Comença aquí <ArrowRight size={14} aria-hidden="true" />
          </a>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Activitats del torn
        </h3>
        <ul className="mt-3 space-y-2.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 p-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-bold ${
                      STATUS_STYLE[item.status]
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{item.objective}</p>
                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-slate-600">
                  <Clock size={12} aria-hidden="true" /> Temps estimat: {item.minutes} min
                </p>
              </div>
              <a
                href={item.href}
                className="shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                aria-label={`${item.actionLabel}: ${item.title}`}
              >
                {item.actionLabel}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
