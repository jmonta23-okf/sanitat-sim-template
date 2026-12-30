/**
 * WorkstationBar.tsx — barra de consola clínica del torn.
 *
 * Esquerra: lloc de treball i torn. Centre (alumnat): rang professional,
 * barra d'XP, ratxa de seguretat i progrés del torn, derivats de logs reals.
 * Dreta: so WebAudio (OFF per defecte), Documentació i Canviar de perfil.
 */

import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  ShieldCheck,
  UserCog,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';
import { db, type LogRow } from '../../lib/db';
import { LOGS_UPDATED_EVENT } from '../../lib/actionLogger';
import { computeProgression, RANKS } from '../../lib/progression';
import { computeEvidence } from '../../lib/evidence';
import { getBadgeStatuses } from '../../lib/badges';
import { readReflection } from '../../lib/reflection';
import {
  isClinicalSoundEnabled,
  playClinicalSound,
  toggleClinicalSound,
} from '../../lib/clinicalAudio';
import { useAuthStore } from '../../store/useAuthStore';
import { ProgressionToast } from './ProgressionToast';

export interface WorkstationBarProps {
  onOpenDocs: () => void;
  onChangeProfile: () => void;
}

interface ToastState {
  title: string;
  message: string;
}

export function WorkstationBar({ onOpenDocs, onChangeProfile }: WorkstationBarProps) {
  const role = useAuthStore((s) => s.role);
  const studentId = useAuthStore((s) => s.studentId);
  const isStudent = role.startsWith('student');
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [soundOn, setSoundOn] = useState(() => isClinicalSoundEnabled());
  const [toast, setToast] = useState<ToastState | null>(null);
  const snapshot = useRef<{
    studentId: string;
    rankIndex: number;
    badges: Set<string>;
  } | null>(null);

  useEffect(() => {
    if (!isStudent || !studentId) return;
    let cancelled = false;
    const load = async () => {
      try {
        const rows = await db.actionLogs.where('studentId').equals(studentId).toArray();
        if (cancelled) return;
        const modules = simulatorConfig.modules.filter(
          (m) => m.allowedRoles.includes(role) && m.id !== 'debrief'
        );
        const prog = computeProgression(rows, modules);
        const badges = getBadgeStatuses({
          evidence: computeEvidence(rows, simulatorConfig.modules),
          logs: rows,
          hasReflection: readReflection(studentId).trim().length > 0,
        });
        const unlocked = badges.filter((b) => b.unlocked).map((b) => b.id);
        const rankIndex = RANKS.findIndex((r) => r.name === prog.rank);
        const prev = snapshot.current;
        if (prev && prev.studentId === studentId) {
          const newBadge = unlocked.find((id) => !prev.badges.has(id));
          if (rankIndex > prev.rankIndex) {
            setToast({
              title: `Nou rang: ${prog.rank}`,
              message: `Has passat a ${prog.rank} amb ${prog.xp} XP d’evidències reals.`,
            });
            playClinicalSound('unlock');
          } else if (newBadge) {
            const badge = badges.find((b) => b.id === newBadge);
            if (badge) {
              setToast({
                title: `Insígnia desbloquejada: ${badge.title}`,
                message: badge.description,
              });
              playClinicalSound('unlock');
            }
          }
        }
        snapshot.current = { studentId, rankIndex, badges: new Set(unlocked) };
        setLogs(rows);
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
  }, [isStudent, studentId, role]);

  const theme = simulatorConfig.theme;
  const studentModules = simulatorConfig.modules.filter(
    (m) => m.allowedRoles.includes(role) && m.id !== 'debrief'
  );
  const progression = computeProgression(logs, studentModules);

  const handleSound = () => {
    const next = toggleClinicalSound();
    setSoundOn(next);
    if (next) playClinicalSound('click');
  };

  const btnClass =
    'flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-bold transition-colors';

  return (
    <section
      data-testid="workstation-bar"
      aria-label="Barra de consola del torn"
      className="rounded-xl border px-3 py-2.5 shadow-sm"
      style={{
        backgroundColor: 'var(--sim-header-bg)',
        color: 'var(--sim-header-text)',
        borderColor: 'var(--sim-header-bg)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Esquerra */}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-xs font-extrabold">
            <Activity size={14} aria-hidden="true" />
            {simulatorConfig.shortName}
          </span>
          <span className="text-xs font-semibold">{theme?.workplaceName ?? 'Unitat Clínica'}</span>
          <span className="rounded-full border border-white/30 bg-white/10 px-2 py-0.5 text-xs font-bold">
            {theme?.shiftLabel ?? 'Torn de matí'}
          </span>
        </div>

        {/* Centre (alumnat) */}
        {isStudent && (
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <div className="min-w-[11rem] flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">
                  {progression.rank} · {progression.xp} XP
                </span>
                <span className="text-xs opacity-90">
                  {progression.nextRank ? `→ ${progression.nextRank}` : 'Rang màxim'}
                </span>
              </div>
              <div
                className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/25"
                role="progressbar"
                aria-label="Progrés de rang"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progression.rankProgressPct}
              >
                <div
                  className="sim-progress-fill h-full rounded-full"
                  style={{
                    width: `${progression.rankProgressPct}%`,
                    backgroundColor: 'var(--sim-accent)',
                  }}
                />
              </div>
            </div>
            <span className="flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2 py-0.5 font-semibold">
              <ShieldCheck size={12} aria-hidden="true" />
              {progression.safetyStreak} seguits sense error crític
            </span>
            <span className="rounded-full border border-white/25 bg-white/10 px-2 py-0.5 font-semibold">
              Progrés del torn: {progression.shiftCompleted}/{progression.shiftTotal}
            </span>
          </div>
        )}

        {/* Dreta */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={soundOn}
            onClick={handleSound}
            className={btnClass}
            style={{ borderColor: 'rgba(255,255,255,0.35)', color: 'var(--sim-header-text)' }}
          >
            {soundOn ? (
              <Volume2 size={12} aria-hidden="true" />
            ) : (
              <VolumeX size={12} aria-hidden="true" />
            )}
            So {soundOn ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={onOpenDocs}
            className={btnClass}
            style={{ borderColor: 'rgba(255,255,255,0.35)', color: 'var(--sim-header-text)' }}
          >
            <BookOpen size={12} aria-hidden="true" /> Documentació
          </button>
          <button
            type="button"
            onClick={onChangeProfile}
            className={btnClass}
            style={{ borderColor: 'rgba(255,255,255,0.35)', color: 'var(--sim-header-text)' }}
          >
            <UserCog size={12} aria-hidden="true" /> Canviar de perfil
          </button>
        </div>
      </div>

      {toast && (
        <div className="mt-2">
          <ProgressionToast
            title={toast.title}
            message={toast.message}
            onClose={() => setToast(null)}
          />
        </div>
      )}
    </section>
  );
}

export default WorkstationBar;
