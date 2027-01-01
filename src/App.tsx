import { useEffect, useState, type CSSProperties, type FC, type ReactNode } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  GraduationCap,
  ScanSearch,
  ShieldCheck,
} from 'lucide-react';
import { simulatorConfig } from './config/simulatorConfig';
import { useAuthStore } from './store/useAuthStore';
import RoleSelectorModal from './components/auth/RoleSelectorModal';
import RequireRole from './components/auth/RequireRole';
import { PanicRgpdButton } from './components/rgpd/PanicRgpdButton';
import { DocumentationModal } from './components/shared/DocumentationModal';
import { PwaNotice } from './components/shared/PwaNotice';
import { ReferenceList } from './components/shared/ReferenceList';
import StudentDebrief from './components/shared/StudentDebrief';
import AuditAiStation from './components/shared/AuditAiStation';
import MissionRunnerStation from './components/shared/MissionRunnerStation';
import StudentHome from './components/shared/StudentHome';
import { LicenseFooter } from './components/shared/LicenseFooter';
import { WorkstationBar } from './components/shared/WorkstationBar';
import { LOGS_UPDATED_EVENT } from './lib/actionLogger';
import { db } from './lib/db';
import { MODULE_COMPLETE_ACTION } from './lib/evidence';
import { themeCssVariables } from './lib/themePresets';
import { TrustBadge } from './components/shared/TrustBadge';
import { templateReferenceProvenance } from './lib/sampleContent';
import DemoActivity from './modules/demo/DemoActivity';
import TeacherDashboard from './modules/teacher/TeacherDashboard';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

const ROLE_LABEL: Record<string, string> = {
  student_year1: 'Alumne · 1r curs',
  student_year2: 'Alumne · 2n curs',
  teacher: 'Docent',
};

/** Vistes disponibles per `id` de mòdul (les rutes i la navegació surten de `modules[]`). */
const MODULE_VIEWS: Record<string, FC> = {
  inici: StudentHome,
  demo: DemoActivity,
  'audit-ai': AuditAiStation,
  missions: MissionRunnerStation,
  debrief: StudentDebrief,
  teacher: TeacherDashboard,
};

const MODULE_ICONS: Record<string, ReactNode> = {
  inici: <BookOpen size={14} aria-hidden="true" />,
  demo: <FlaskConical size={14} aria-hidden="true" />,
  'audit-ai': <ScanSearch size={14} aria-hidden="true" />,
  missions: <ClipboardList size={14} aria-hidden="true" />,
  debrief: <GraduationCap size={14} aria-hidden="true" />,
  teacher: <ClipboardList size={14} aria-hidden="true" />,
};

function routeFromHash(): string {
  const hash = typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : '';
  // La ruta pot portar paràmetres (p. ex. `#/missions?missio=...`).
  return hash.split('?')[0] ?? '';
}

function initialModuleId(role: string): string {
  const route = routeFromHash();
  const byRoute = simulatorConfig.modules.find((m) => m.route === route);
  if (byRoute && byRoute.allowedRoles.includes(role as never)) return byRoute.id;
  return simulatorConfig.modules.find((m) => m.allowedRoles.includes(role as never))?.id ?? '';
}

export default function App() {
  const role = useAuthStore((s) => s.role);
  const studentId = useAuthStore((s) => s.studentId);
  const hasSelectedProfile = useAuthStore((s) => s.hasSelectedProfile);
  const isProfileModalOpen = useAuthStore((s) => s.isProfileModalOpen);
  const openProfileModal = useAuthStore((s) => s.openProfileModal);
  const restoreTeacherSession = useAuthStore((s) => s.restoreTeacherSession);

  const [view, setView] = useState<string>(() => initialModuleId(role));
  const [docsOpen, setDocsOpen] = useState(false);
  const [completedModules, setCompletedModules] = useState<Set<string>>(() => new Set());
  const themeStyle = themeCssVariables(simulatorConfig.theme?.preset) as CSSProperties;

  useEffect(() => {
    if (!studentId || role === 'teacher') return;
    let cancelled = false;
    const load = async () => {
      try {
        const rows = await db.actionLogs.where('studentId').equals(studentId).toArray();
        if (cancelled) return;
        setCompletedModules(
          new Set(
            rows
              .filter((l) => l.action === MODULE_COMPLETE_ACTION && !l.isError)
              .map((l) => l.moduleId)
          )
        );
      } catch {
        if (!cancelled) setCompletedModules(new Set());
      }
    };
    void load();
    const onUpdate = () => void load();
    window.addEventListener(LOGS_UPDATED_EVENT, onUpdate);
    return () => {
      cancelled = true;
      window.removeEventListener(LOGS_UPDATED_EVENT, onUpdate);
    };
  }, [studentId, role]);

  useEffect(() => {
    restoreTeacherSession();
  }, [restoreTeacherSession]);

  // Navegació DINÀMICA: només els mòduls permesos pel rol actiu.
  const allowedModules = simulatorConfig.modules.filter((m) => m.allowedRoles.includes(role));
  const activeModule =
    allowedModules.find((m) => m.id === view) ?? allowedModules[0] ?? undefined;
  const ActiveView = activeModule ? MODULE_VIEWS[activeModule.id] : undefined;
  const homeId = allowedModules[0]?.id ?? '';
  const showProfileModal = !hasSelectedProfile || isProfileModalOpen;

  useEffect(() => {
    if (!activeModule) return;
    document.title = `${activeModule.label} · ${simulatorConfig.name}`;
    if (typeof window !== 'undefined' && routeFromHash() !== activeModule.route) {
      window.history.replaceState(null, '', `#${activeModule.route}`);
    }
  }, [activeModule]);

  // Botons Enrere / Endavant del navegador (i enllaços amb hash).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromLocation = () => {
      const moduleId = initialModuleId(role);
      if (moduleId) setView(moduleId);
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, [role]);

  const goTo = (moduleId: string) => {
    const target = simulatorConfig.modules.find((m) => m.id === moduleId);
    if (target && typeof window !== 'undefined') {
      const nextHash = `#${target.route}`;
      if (window.location.hash !== nextHash) {
        // pushState: cada canvi de mòdul crea una entrada d'història real.
        window.history.pushState({ moduleId }, '', nextHash);
      }
    }
    setView(moduleId);
  };

  const navButton = (moduleId: string, label: string, icon: ReactNode) => {
    const active = activeModule?.id === moduleId;
    return (
      <button
        key={moduleId}
        type="button"
        onClick={() => goTo(moduleId)}
        aria-current={active ? 'page' : undefined}
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
          active ? 'text-white shadow' : 'text-slate-700 hover:bg-slate-100'
        }`}
        style={active ? { backgroundColor: 'var(--sim-primary)' } : undefined}
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: active ? '#ffffff' : 'var(--sim-primary)' }}
        />
        {icon}
        {label}
        {completedModules.has(moduleId) && (
          <CheckCircle2 size={12} aria-hidden="true" />
        )}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50" style={themeStyle}>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <img src="/favicon.svg" alt="" width={32} height={32} className="rounded-lg" />
            <div>
              <p className="text-sm font-extrabold leading-tight text-slate-900">
                {simulatorConfig.name}
              </p>
              <p className="text-xs font-medium text-slate-600">
                v{simulatorConfig.version} · {simulatorConfig.cycleCode}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
              <ShieldCheck size={12} aria-hidden="true" />
              {ROLE_LABEL[role] ?? role}
            </span>
            {role !== 'teacher' && (
              <PanicRgpdButton className="flex items-center rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100" />
            )}
          </div>
        </div>

        <nav
          aria-label="Vistes del simulador"
          className="mx-auto flex max-w-5xl flex-wrap items-center gap-1 px-4 pb-2"
        >
          {allowedModules.map((m) =>
            navButton(m.id, m.label, MODULE_ICONS[m.id] ?? <BookOpen size={14} aria-hidden="true" />)
          )}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-6">
        {hasSelectedProfile && (
          <div className="mb-4">
            <WorkstationBar
              onOpenDocs={() => setDocsOpen(true)}
              onChangeProfile={openProfileModal}
            />
          </div>
        )}
        {activeModule && (
          <div className="mb-3">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              {activeModule.label}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">{activeModule.description}</p>
          </div>
        )}

        {activeModule && ActiveView && (
          <RequireRole
            allowed={activeModule.allowedRoles}
            onGoHome={() => goTo(homeId)}
            reason={`El mòdul «${activeModule.label}» no està disponible per al teu perfil. Canvia de perfil.`}
          >
            <div key={`${activeModule.id}-${studentId}`}>
              <ActiveView />
            </div>
          </RequireRole>
        )}

        {activeModule && !ActiveView && (
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
            El mòdul «{activeModule.label}» està declarat a <code>simulatorConfig.modules</code> però
            encara no té cap vista associada a <code>App.tsx</code>.
          </p>
        )}

        <div className="mt-6 space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-end">
              <TrustBadge provenance={templateReferenceProvenance} todayIso={TODAY_ISO} />
            </div>
            <ReferenceList references={simulatorConfig.sampleReferences} />
          </div>
          <LicenseFooter />
        </div>
      </main>

      <PwaNotice />

      {showProfileModal && <RoleSelectorModal />}

      <DocumentationModal open={docsOpen} onClose={() => setDocsOpen(false)} />
    </div>
  );
}
