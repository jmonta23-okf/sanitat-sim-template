/**
 * ProgressionToast.tsx — notificació discreta i no bloquejant de rang o
 * insígnia. Surt amb `role="status"`, es pot tancar i desapareix sola.
 */

import { useEffect } from 'react';
import { Award, X } from 'lucide-react';

export interface ProgressionToastProps {
  title: string;
  message: string;
  onClose: () => void;
}

export function ProgressionToast({ title, message, onClose }: ProgressionToastProps) {
  useEffect(() => {
    const id = window.setTimeout(onClose, 4500);
    return () => window.clearTimeout(id);
  }, [onClose]);

  return (
    <div
      role="status"
      className="sim-toast-in flex items-start gap-2 rounded-lg border border-slate-300 bg-white p-3 text-xs text-slate-900 shadow-lg"
      style={{ borderColor: 'var(--sim-border)' }}
    >
      <Award size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{title}</p>
        <p className="mt-0.5 text-slate-600">{message}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Tancar notificació"
        className="rounded p-0.5 text-slate-600 hover:text-slate-900"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

export default ProgressionToast;
