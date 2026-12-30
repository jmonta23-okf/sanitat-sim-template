/**
 * clinicalAudio.ts — àudio procedural WebAudio, 0 KB d'assets externs.
 *
 * Silenciat per defecte (OFF) i persistit a localStorage. Segur en SSR, Node
 * i Playwright: si no existeix `AudioContext`, no fa res i no llança mai.
 */

import { STORAGE_PREFIX } from '../config/simulatorConfig';

export type ClinicalSound = 'click' | 'success' | 'warning' | 'redLine' | 'unlock';

export const SOUND_STORAGE_KEY = `${STORAGE_PREFIX}:sound`;

interface Tone {
  frequency: number;
  start: number;
  duration: number;
  gain: number;
  type: OscillatorType;
}

const PATTERNS: Record<ClinicalSound, readonly Tone[]> = {
  click: [{ frequency: 620, start: 0, duration: 0.05, gain: 0.04, type: 'sine' }],
  success: [
    { frequency: 523.25, start: 0, duration: 0.11, gain: 0.05, type: 'sine' },
    { frequency: 659.25, start: 0.1, duration: 0.11, gain: 0.05, type: 'sine' },
    { frequency: 783.99, start: 0.2, duration: 0.18, gain: 0.05, type: 'sine' },
  ],
  warning: [
    { frequency: 440, start: 0, duration: 0.12, gain: 0.05, type: 'triangle' },
    { frequency: 440, start: 0.18, duration: 0.12, gain: 0.05, type: 'triangle' },
  ],
  redLine: [
    { frequency: 196, start: 0, duration: 0.22, gain: 0.07, type: 'triangle' },
    { frequency: 130.81, start: 0.2, duration: 0.34, gain: 0.07, type: 'triangle' },
  ],
  unlock: [
    { frequency: 392, start: 0, duration: 0.14, gain: 0.05, type: 'sine' },
    { frequency: 523.25, start: 0.12, duration: 0.14, gain: 0.05, type: 'sine' },
    { frequency: 659.25, start: 0.24, duration: 0.24, gain: 0.05, type: 'sine' },
  ],
};

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Cert si el so clínic està activat (per defecte, OFF). */
export function isClinicalSoundEnabled(): boolean {
  try {
    return storage()?.getItem(SOUND_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Desa l'estat del so (només si hi ha localStorage disponible). */
export function setClinicalSoundEnabled(enabled: boolean): void {
  try {
    storage()?.setItem(SOUND_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    /* quota o mode privat: l'estat queda només en memòria de la sessió */
  }
}

/** Canvia ON/OFF i retorna el nou estat. */
export function toggleClinicalSound(): boolean {
  const next = !isClinicalSoundEnabled();
  setClinicalSoundEnabled(next);
  return next;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const w = window as Window & { webkitAudioContext?: typeof AudioContext };
    const Ctor = window.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;
    return new Ctor();
  } catch {
    return null;
  }
}

let sharedContext: AudioContext | null = null;

/** Reprodueix un so curt si el so està activat; si no, no-op silenciós. */
export function playClinicalSound(kind: ClinicalSound): void {
  if (!isClinicalSoundEnabled()) return;
  try {
    if (!sharedContext) sharedContext = getAudioContext();
    const ctx = sharedContext;
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    const base = ctx.currentTime + 0.01;
    for (const tone of PATTERNS[kind]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tone.type;
      osc.frequency.setValueAtTime(tone.frequency, base + tone.start);
      const startAt = base + tone.start;
      const endAt = startAt + tone.duration;
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(tone.gain, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, endAt);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(endAt + 0.03);
    }
  } catch {
    /* cap error visible si el navegador bloqueja o tanca el context */
  }
}
