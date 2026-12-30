/**
 * customCasesStore.ts — emmagatzematge NOMÉS LOCAL dels casos personalitzats
 * del docent (esborranys, revisió humana i paquets). La clau inclou
 * `simulatorConfig.id` perquè cada simulador tingui el seu espai.
 */

import { simulatorConfig } from '../config/simulatorConfig';
import type { AiAuditCase } from './aiAuditEngine';
import type { MissionDefinition } from './missionEngine';
import { nowMs } from './clock';
import { IMPORT_PENDING_BY, type OkfProvenance } from './okfGovernance';
import {
  StoredAiAuditCaseSchema,
  StoredMissionSchema,
  toAiAuditCase,
  toMissionDefinition,
} from './customCasesSchema';

export interface StoredCustomCases {
  aiAuditCases: AiAuditCase[];
  missions?: MissionDefinition[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const STORAGE_KEY = `${simulatorConfig.id}:custom-cases`;
const CHANGE_EVENT = `${simulatorConfig.id}:custom-cases-changed`;

const EMPTY: StoredCustomCases = { aiAuditCases: [], missions: [] };

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function defaultStorage(): StorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    /* mode privat o sense accés: es fa servir memòria */
  }
  return memoryStorage();
}

/** Normalitza l'identificador del revisor (per defecte `docent`). */
export function sanitizeReviewerId(reviewerId: string): string {
  const clean = reviewerId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return clean.length > 0 ? clean : 'docent';
}

/** Cert si una procedència correspon a un cas personalitzat local (importat o revisat). */
export function isCustomProvenance(provenance: OkfProvenance): boolean {
  return (
    provenance.generated.by === IMPORT_PENDING_BY ||
    provenance.verified?.by === IMPORT_PENDING_BY
  );
}

export interface CustomCasesStore {
  read(): StoredCustomCases;
  write(bundle: StoredCustomCases): void;
  add(added: StoredCustomCases): StoredCustomCases;
  /** Marca un cas com a revisat per una persona (`human:<id>`). */
  review(caseId: string, reviewerId?: string): StoredCustomCases;
  /** Retira la revisió humana d'un cas (torna a quedar pendent de revisió). */
  unreview(caseId: string): StoredCustomCases;
  /** Esborra un cas personalitzat pel seu id. */
  remove(caseId: string): StoredCustomCases;
  /** Revisa una missió personalitzada localment (`human:<id>`). */
  reviewMission(missionId: string, reviewerId?: string): StoredCustomCases;
  /** Retira la revisió humana d'una missió. */
  unreviewMission(missionId: string): StoredCustomCases;
  /** Esborra una missió personalitzada pel seu id. */
  removeMission(missionId: string): StoredCustomCases;
  clear(): void;
  subscribe(listener: () => void): () => void;
}

/**
 * Crea un magatzem de casos personalitzats sobre un StorageLike.
 * `nowIso` permet injectar el rellotge als tests.
 */
export function createCustomCasesStore(
  storage: StorageLike,
  nowIso: () => string = () => new Date(nowMs()).toISOString(),
  notify: () => void = () => undefined
): CustomCasesStore {
  const read = (): StoredCustomCases => {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return { ...EMPTY };
      const parsed: unknown = JSON.parse(raw);
      if (parsed === null || typeof parsed !== 'object') return { ...EMPTY };
      const obj = parsed as Partial<StoredCustomCases>;
      const rawCases = Array.isArray(obj.aiAuditCases) ? obj.aiAuditCases : [];
      const valid: AiAuditCase[] = [];
      for (const item of rawCases) {
        const res = StoredAiAuditCaseSchema.safeParse(item);
        if (res.success) valid.push(toAiAuditCase(res.data));
      }
      const validMissions: MissionDefinition[] = [];
      for (const item of Array.isArray(obj.missions) ? obj.missions : []) {
        const res = StoredMissionSchema.safeParse(item);
        if (res.success) validMissions.push(toMissionDefinition(res.data));
      }
      return { aiAuditCases: valid, missions: validMissions };
    } catch {
      return { ...EMPTY };
    }
  };

  const write = (bundle: StoredCustomCases): void => {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(bundle));
    } catch {
      /* quota exhaurida o mode privat: no trenquem l'activitat */
    }
    notify();
  };

  return {
    read,
    write,
    add: (added) => {
      const current = read();
      const merge = new Map(current.aiAuditCases.map((c) => [c.id, c]));
      // Els casos re-importats substitueixen l'esborrany anterior (tornen a
      // quedar pendents de revisió: la procedència ve del JSON importat).
      for (const c of added.aiAuditCases) merge.set(c.id, c);
      const missionMerge = new Map(
        (current.missions ?? []).map((m) => [m.id, m])
      );
      for (const m of added.missions ?? []) missionMerge.set(m.id, m);
      const next: StoredCustomCases = {
        aiAuditCases: [...merge.values()],
        missions: [...missionMerge.values()],
      };
      write(next);
      return next;
    },
    review: (caseId, reviewerId = 'docent') => {
      const by = `human:${sanitizeReviewerId(reviewerId)}`;
      const at = nowIso();
      const current = read();
      const next: StoredCustomCases = {
        aiAuditCases: current.aiAuditCases.map((c) =>
          c.id === caseId
            ? {
                ...c,
                provenance: {
                  ...c.provenance,
                  verified: { by, at, scope: 'revisió docent (panell docent)' },
                },
              }
            : c
        ),
        missions: current.missions ?? [],
      };
      write(next);
      return next;
    },
    unreview: (caseId) => {
      const current = read();
      const next: StoredCustomCases = {
        aiAuditCases: current.aiAuditCases.map((c) => {
          if (c.id !== caseId) return c;
          const rest = { ...c.provenance };
          delete rest.verified;
          return { ...c, provenance: rest };
        }),
        missions: current.missions ?? [],
      };
      write(next);
      return next;
    },
    remove: (caseId) => {
      const current = read();
      const next: StoredCustomCases = {
        aiAuditCases: current.aiAuditCases.filter((c) => c.id !== caseId),
        missions: current.missions ?? [],
      };
      write(next);
      return next;
    },
    reviewMission: (missionId, reviewerId = 'docent') => {
      const by = `human:${sanitizeReviewerId(reviewerId)}`;
      const at = nowIso();
      const current = read();
      const next: StoredCustomCases = {
        aiAuditCases: current.aiAuditCases,
        missions: (current.missions ?? []).map((m) =>
          m.id === missionId
            ? {
                ...m,
                provenance: {
                  ...m.provenance,
                  verified: { by, at, scope: 'revisió docent (panell docent)' },
                },
              }
            : m
        ),
      };
      write(next);
      return next;
    },
    unreviewMission: (missionId) => {
      const current = read();
      const next: StoredCustomCases = {
        aiAuditCases: current.aiAuditCases,
        missions: (current.missions ?? []).map((m) => {
          if (m.id !== missionId) return m;
          const rest = { ...m.provenance };
          delete rest.verified;
          return { ...m, provenance: rest };
        }),
      };
      write(next);
      return next;
    },
    removeMission: (missionId) => {
      const current = read();
      const next: StoredCustomCases = {
        aiAuditCases: current.aiAuditCases,
        missions: (current.missions ?? []).filter((m) => m.id !== missionId),
      };
      write(next);
      return next;
    },
    clear: () => {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        /* res a fer */
      }
      notify();
    },
    subscribe: (listener) => {
      if (typeof window === 'undefined') return () => undefined;
      const handler = () => listener();
      window.addEventListener(CHANGE_EVENT, handler);
      window.addEventListener('storage', handler);
      return () => {
        window.removeEventListener(CHANGE_EVENT, handler);
        window.removeEventListener('storage', handler);
      };
    },
  };
}

function dispatchChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

const defaultStore = createCustomCasesStore(defaultStorage(), undefined, dispatchChange);

/** Llegeix el paquet local de casos personalitzats (mai llança). */
export function readCustomCases(): StoredCustomCases {
  return defaultStore.read();
}

/** Desa el paquet sencer i avisa les vistes obertes. */
export function writeCustomCases(bundle: StoredCustomCases): void {
  defaultStore.write(bundle);
}

/** Afegeix casos (substitueix els que tinguin el mateix id). */
export function addCustomCases(added: StoredCustomCases): StoredCustomCases {
  return defaultStore.add(added);
}

/** Marca un cas com a validat docent → TrustBadge «✓ Validat docent». */
export function reviewCustomCase(caseId: string, reviewerId = 'docent'): StoredCustomCases {
  return defaultStore.review(caseId, reviewerId);
}

/** Retira la revisió humana d'un cas → torna a «Pendent de revisió docent». */
export function unreviewCustomCase(caseId: string): StoredCustomCases {
  return defaultStore.unreview(caseId);
}

/** Esborra un cas personalitzat local pel seu id. */
export function removeCustomCase(caseId: string): StoredCustomCases {
  return defaultStore.remove(caseId);
}

/** Marca una missió com a validada pel docent. */
export function reviewCustomMission(missionId: string, reviewerId = 'docent'): StoredCustomCases {
  return defaultStore.reviewMission(missionId, reviewerId);
}

/** Retira la revisió humana d'una missió. */
export function unreviewCustomMission(missionId: string): StoredCustomCases {
  return defaultStore.unreviewMission(missionId);
}

/** Esborra una missió personalitzada local. */
export function removeCustomMission(missionId: string): StoredCustomCases {
  return defaultStore.removeMission(missionId);
}

/** Esborra tots els casos personalitzats locals. */
export function clearCustomCases(): void {
  defaultStore.clear();
}

/** Subscripció als canvis (perquè les vistes es refresquin en directe). */
export function subscribeCustomCases(listener: () => void): () => void {
  return defaultStore.subscribe(listener);
}
