/**
 * classroomPackStore.ts — magatzem local del PAQUET D'AULA carregat per
 * l'alumnat. És independent dels esborranys del docent (`customCasesStore`):
 * l'alumne no necessita PIN per carregar el paquet que li ha compartit el
 * professor (Moodle/Classroom).
 */

import { z } from 'zod';
import { STORAGE_PREFIX, simulatorConfig } from '../config/simulatorConfig';
import type { AiAuditCase } from './aiAuditEngine';
import type { MissionDefinition } from './missionEngine';
import {
  StoredAiAuditCaseSchema,
  StoredMissionSchema,
  toAiAuditCase,
  toMissionDefinition,
} from './customCasesSchema';

export interface StoredClassroomPack {
  packId: string;
  title: string;
  cycleLabel: string;
  createdAt: string;
  cases: AiAuditCase[];
  missions?: MissionDefinition[];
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

const StoredClassroomPackSchema = z.object({
  packId: z.string().min(1).max(80),
  title: z.string().min(3).max(140),
  cycleLabel: z.string().max(120),
  createdAt: z.string().max(40),
  cases: z.array(z.unknown()).max(100).optional(),
  missions: z.array(z.unknown()).max(100).optional(),
});

/**
 * Revalida el paquet llegit de `localStorage` amb zod cas a cas. Garanteix que
 * cap `verified.by` no surti amb prefix `human:` (només `declared:` es conserva;
 * qualsevol altra verificació es degrada a `unverified`).
 */
export function parseStoredClassroomPack(raw: unknown): StoredClassroomPack | null {
  const header = StoredClassroomPackSchema.safeParse(raw);
  if (!header.success) return null;
  const cases: AiAuditCase[] = [];
  for (const rawCase of header.data.cases ?? []) {
    const parsed = StoredAiAuditCaseSchema.safeParse(rawCase);
    if (!parsed.success) continue;
    const item = toAiAuditCase(parsed.data);
    if (item.provenance.verified && !item.provenance.verified.by.startsWith('declared:')) {
      const rest = { ...item.provenance };
      delete rest.verified;
      item.provenance = rest;
    }
    cases.push(item);
  }
  const missions: MissionDefinition[] = [];
  for (const rawMission of header.data.missions ?? []) {
    const parsed = StoredMissionSchema.safeParse(rawMission);
    if (!parsed.success) continue;
    const item = toMissionDefinition(parsed.data);
    if (item.provenance.verified && !item.provenance.verified.by.startsWith('declared:')) {
      const rest = { ...item.provenance };
      delete rest.verified;
      item.provenance = rest;
    }
    missions.push(item);
  }
  if (cases.length === 0 && missions.length === 0) return null;
  return {
    packId: header.data.packId,
    title: header.data.title,
    cycleLabel: header.data.cycleLabel,
    createdAt: header.data.createdAt,
    cases,
    ...(missions.length > 0 ? { missions } : {}),
  };
}

/** Llegeix el paquet d'aula carregat (null si no n'hi ha o és invàlid). */
export function readClassroomPack(): StoredClassroomPack | null {
  if (!storageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return parseStoredClassroomPack(JSON.parse(raw));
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
