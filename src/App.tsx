import { useEffect, useState, type ReactNode } from 'react';
import {
  BookOpen,
  ClipboardList,
  FlaskConical,
  GraduationCap,
  ScanSearch,
  ShieldCheck,
  UserCog,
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
import { LicenseFooter } from './components/shared/LicenseFooter';
import { TrustBadge } from './components/shared/TrustBadge';
import { templateReferenceProvenance } from './lib/sampleContent';
import DemoActivity from './modules/demo/DemoActivity';
import TeacherDashboard from './modules/teacher/TeacherDashboard';

type View = 'demo' | 'audit-ai' | 'debrief' | 'teacher';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

const ROLE_LABEL: Record<string, string> = {
  student_year1: 'Alumne · 1r curs',
  student_year2: 'Alumne · 2n curs',
  teacher: 'Docent',
};

export default function App() {
  const role = useAuthStore((s) => s.role);
  const studentId = useAuthStore((s) => s.studentId);
  const hasSelectedProfile = useAuthStore((s) => s.hasSelectedProfile);
  const isProfileModalOpen = useAuthStore((s) => s.isProfileModalOpen);
  const openProfileModal = useAuthStore((s) => s.openProfileModal);
  const restoreTeacherSession = useAuthStore((s) => s.restoreTeacherSession);

  const [view, setView] = useState<View>('demo');
  const [docsOpen, setDocsOpen] = useState(false);

  useEffect(() => {
    restoreTeacherSession();
  }, [restoreTeacherSession]);

  const isTeacher = role === 'teacher';
  const activeView: View = isTeacher ? 'teacher' : view === 'teacher' ? 'demo' : view;
  const showProfileModal = !hasSelectedProfile || isProfileModalOpen;

  const navButton = (target: View, label: string, icon: ReactNode) => {
    const active = activeView === target;
    return (
      <button
        key={target}
        type="button"
        onClick={() => setView(target)}
        aria-current={active ? 'page' : undefined}
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
          active ? 'bg-blue-700 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        {icon}
        {label}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <img src="/favicon.svg" alt="" width={32} height={32} className="rounded-lg" />
            <div>
              <p className="text-sm font-extrabold leading-tight text-slate-900">
                {simulatorConfig.name}
              </p>
              <p className="text-[11px] font-medium text-slate-400">
                v{simulatorConfig.version} · {simulatorConfig.cycleCode}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
              <ShieldCheck size={12} aria-hidden="true" />
              {ROLE_LABEL[role] ?? role}
            </span>
            <button
              type="button"
              onClick={() => setDocsOpen(true)}
              className="flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
            >
              <BookOpen size={12} aria-hidden="true" />
              Documentació
            </button>
            <button
              type="button"
              onClick={openProfileModal}
              className="flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
            >
              <UserCog size={12} aria-hidden="true" />
              Canviar de perfil
            </button>
            {!isTeacher && (
              <PanicRgpdButton className="flex items-center rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100" />
            )}
          </div>
        </div>

        <nav
          aria-label="Vistes del simulador"
          className="mx-auto flex max-w-5xl flex-wrap items-center gap-1 px-4 pb-2"
        >
          {isTeacher ? (
            navButton(
              'teacher',
              'Panell docent',
              <ClipboardList size={14} aria-hidden="true" />
            )
          ) : (
            <>
              {navButton('demo', 'Activitat d’exemple', <FlaskConical size={14} aria-hidden="true" />)}
              {navButton('audit-ai', 'Audita la IA', <ScanSearch size={14} aria-hidden="true" />)}
              {navButton('debrief', 'Resum i exportació', <GraduationCap size={14} aria-hidden="true" />)}
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-6">
        {activeView === 'demo' && (
          <RequireRole
            allowed={['student_year1', 'student_year2']}
            onGoHome={() => setView('debrief')}
            reason="L’activitat d’exemple és per a l’alumnat. Canvia de perfil."
          >
            <DemoActivity key={studentId} />
          </RequireRole>
        )}

        {activeView === 'audit-ai' && (
          <RequireRole
            allowed={['student_year1', 'student_year2']}
            onGoHome={() => setView('demo')}
            reason="«Audita la IA» és per a l’alumnat. Canvia de perfil."
          >
            <AuditAiStation />
          </RequireRole>
        )}

        {activeView === 'debrief' && (
          <RequireRole
            allowed={['student_year1', 'student_year2']}
            onGoHome={() => setView('demo')}
            reason="El resum de l’alumne és per a l’alumnat. Canvia de perfil."
          >
            <StudentDebrief key={studentId} />
          </RequireRole>
        )}

        {activeView === 'teacher' && (
          <RequireRole
            allowed={['teacher']}
            onGoHome={() => setView('demo')}
            reason="El panell docent requereix el rol Docent (PIN)."
          >
            <TeacherDashboard />
          </RequireRole>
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
