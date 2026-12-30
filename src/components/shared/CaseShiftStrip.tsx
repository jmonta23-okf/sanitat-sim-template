/**
 * CaseShiftStrip.tsx — franja neta «Cas entrant / Torn» amb estat del cas i
 * toggle DUA opcional per amagar el cronòmetre visual. La durada real es
 * continua registrant internament per a l'avaluació.
 */

import { useEffect, useState } from 'react';
import { Clock, Eye, EyeOff } from 'lucide-react';
import { nowMs } from '../../lib/clock';

export interface CaseShiftStripProps {
  caseLabel: string;
  status: string;
}

function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CaseShiftStrip({ caseLabel, status }: CaseShiftStripProps) {
  const [openedAt] = useState(() => nowMs());
  const [now, setNow] = useState(() => nowMs());
  const [hideTimer, setHideTimer] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(nowMs()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
      style={{ borderColor: 'var(--sim-border)' }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="rounded-full px-2 py-0.5 font-bold text-white"
          style={{ backgroundColor: 'var(--sim-primary)' }}
        >
          Cas entrant
        </span>
        <span className="font-semibold text-slate-800">{caseLabel}</span>
        <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-slate-700">
          {status}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!hideTimer && (
          <span className="flex items-center gap-1 font-mono text-slate-700" aria-live="off">
            <Clock size={12} aria-hidden="true" /> {formatElapsed(now - openedAt)}
          </span>
        )}
        <button
          type="button"
          aria-pressed={hideTimer}
          onClick={() => setHideTimer((v) => !v)}
          className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          {hideTimer ? (
            <Eye size={12} aria-hidden="true" />
          ) : (
            <EyeOff size={12} aria-hidden="true" />
          )}
          {hideTimer ? 'Mostrar cronòmetre visual' : 'Amagar cronòmetre visual'}
        </button>
      </div>
    </div>
  );
}

export default CaseShiftStrip;
