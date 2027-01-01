/**
 * TeacherDashboard.tsx — panell de control docent modular en 4 espais.
 *
 * · Pestanya 1 · Seguiment de l'aula (`TeacherTrackingTab`).
 * · Pestanya 2 · Biblioteca de recursos (`TeacherLibraryTab`).
 * · Pestanya 3 · Editor Visual no-code (`VisualMissionEditor`).
 * · Pestanya 4 · Distribució i privadesa (`TeacherDistributionTab`).
 *
 * Pestanyes accessibles (role="tablist"/"tab"/"tabpanel", fletxes esquerra i
 * dreta, aria-selected i aria-controls).
 */

import { useRef, useState, type KeyboardEvent } from 'react';
import { simulatorConfig } from '../../config/simulatorConfig';
import { teacherPinUsesFallback } from '../../lib/teacherSession';
import TeacherTrackingTab from './TeacherTrackingTab';
import TeacherLibraryTab from './TeacherLibraryTab';
import VisualMissionEditor from './VisualMissionEditor';
import TeacherDistributionTab from './TeacherDistributionTab';

type TabId = 'tracking' | 'library' | 'editor' | 'distribution';

const TABS: { id: TabId; label: string }[] = [
  { id: 'tracking', label: 'Seguiment de l’aula' },
  { id: 'library', label: 'Biblioteca de recursos' },
  { id: 'editor', label: 'Editor Visual' },
  { id: 'distribution', label: 'Distribució i privadesa' },
];

export const TeacherDashboard = () => {
  const [activeTab, setActiveTab] = useState<TabId>('tracking');
  const tabRefs = useRef<Record<TabId, HTMLButtonElement | null>>({
    tracking: null,
    library: null,
    editor: null,
    distribution: null,
  });
  const pinFallback = teacherPinUsesFallback();

  const focusTab = (id: TabId) => {
    setActiveTab(id);
    tabRefs.current[id]?.focus();
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (index + delta + TABS.length) % TABS.length;
    focusTab(TABS[nextIndex].id);
  };

  return (
    <section className="space-y-4" data-teacher-dashboard>
      {pinFallback && (
        <div
          role="alert"
          className="rounded-xl border-2 border-amber-400 bg-amber-50 p-3 text-xs font-bold text-amber-900"
        >
          ⚠️ PIN d’exemple actiu ({simulatorConfig.defaultTeacherPinFallback}): configura{' '}
          <code>VITE_TEACHER_PIN</code> abans d’usar-lo amb alumnat.
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
          Panell de control docent
        </h2>
        <p className="mt-0.5 text-sm font-medium text-slate-600">
          Seguiment de l’aula, biblioteca de recursos, editor visual no-code i distribució amb
          privadesa per disseny.
        </p>

        <div
          role="tablist"
          aria-label="Espais del panell docent"
          className="mt-4 flex flex-wrap gap-1.5"
        >
          {TABS.map((tab, index) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`teacher-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`teacher-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => onTabKeyDown(e, index)}
                className={`rounded-md border px-3 py-1.5 text-sm font-bold transition-colors ${
                  active
                    ? 'border-blue-700 bg-blue-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {index + 1}. {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={`teacher-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`teacher-tab-${activeTab}`}
        tabIndex={0}
        className="outline-none"
      >
        {activeTab === 'tracking' && <TeacherTrackingTab />}
        {activeTab === 'library' && <TeacherLibraryTab />}
        {activeTab === 'editor' && <VisualMissionEditor />}
        {activeTab === 'distribution' && <TeacherDistributionTab />}
      </div>
    </section>
  );
};

export default TeacherDashboard;
