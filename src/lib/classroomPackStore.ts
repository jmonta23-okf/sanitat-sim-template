/**
 * classroomPackStore.ts — magatzem local del PAQUET D'AULA carregat per
 * l'alumnat. És independent dels esborranys del docent (`customCasesStore`):
 * l'alumne no necessita PIN per carregar el paquet que li ha compartit el
 * professor (Moodle/Classroom).
 */

import { STORAGE_PREFIX, simulatorConfig } from '../config/simulatorConfig';
import type { AiAuditCase } from './aiAuditEngine';

export interface StoredClassroomPack {
  packId: string;
  title: string;
  cycleLabel: string;
  createdAt: string;
  cases: AiAuditCase[];
}

const STORAGE_KEY = `${STORAGE_PREFIX}:classroom-pack:${simulatorConfig.id}`;
const CHANGE_EVENT = `${simulatorConfig.id}:classroom-pack-changed`;

function storageAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

/** Llegeix el paquet d'aula carregat (null si no n'hi ha). */
export function readClassroomPack(): StoredClassroomPack | null {
  if (!storageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const obj = parsed as Partial<StoredClassroomPack>;
    if (!Array.isArray(obj.cases) || typeof obj.title !== 'string') return null;
    return {
      packId: typeof obj.packId === 'string' ? obj.packId : 'pack',
      title: obj.title,
      cycleLabel: typeof obj.cycleLabel === 'string' ? obj.cycleLabel : '',
      createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : '',
      cases: obj.cases,
    };
  } catch {
    return null;
  }
}

function notify(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Desa el paquet d'aula i avisa les vistes obertes. */
export function writeClassroomPack(pack: StoredClassroomPack): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pack));
  } catch {
    /* quota exhaurida o mode privat: no trenquem l'activitat */
  }
  notify();
}

/** Esborra el paquet d'aula carregat. */
export function clearClassroomPack(): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* res a fer */
  }
  notify();
}

/** Subscripció als canvis del paquet d'aula. */
export function subscribeClassroomPack(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = () => listener();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}
