import { describe, expect, it, vi } from 'vitest';
import {
  SOUND_STORAGE_KEY,
  isClinicalSoundEnabled,
  playClinicalSound,
  setClinicalSoundEnabled,
  toggleClinicalSound,
} from '../clinicalAudio';

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

describe('clinicalAudio · OFF per defecte i persistència', () => {
  it('comença silenciat (OFF) i el toggle persisteix a localStorage', () => {
    const store = fakeStorage();
    vi.stubGlobal('window', { localStorage: store });
    expect(isClinicalSoundEnabled()).toBe(false);
    expect(toggleClinicalSound()).toBe(true);
    expect(store.map.get(SOUND_STORAGE_KEY)).toBe('1');
    expect(isClinicalSoundEnabled()).toBe(true);
    expect(toggleClinicalSound()).toBe(false);
    expect(store.map.get(SOUND_STORAGE_KEY)).toBe('0');
    setClinicalSoundEnabled(true);
    expect(isClinicalSoundEnabled()).toBe(true);
    vi.unstubAllGlobals();
  });

  it('sense AudioContext o sense window és un no-op segur', () => {
    const store = fakeStorage();
    store.setItem(SOUND_STORAGE_KEY, '1');
    vi.stubGlobal('window', { localStorage: store });
    expect(() => playClinicalSound('click')).not.toThrow();
    expect(() => playClinicalSound('success')).not.toThrow();
    expect(() => playClinicalSound('warning')).not.toThrow();
    expect(() => playClinicalSound('redLine')).not.toThrow();
    expect(() => playClinicalSound('unlock')).not.toThrow();
    vi.unstubAllGlobals();
    expect(isClinicalSoundEnabled()).toBe(false);
    expect(() => playClinicalSound('click')).not.toThrow();
  });

  it('amb el so desactivat no intenta crear cap context d’àudio', () => {
    const created = vi.fn();
    const store = fakeStorage();
    store.setItem(SOUND_STORAGE_KEY, '0');
    vi.stubGlobal('window', { localStorage: store, AudioContext: created });
    expect(() => playClinicalSound('success')).not.toThrow();
    expect(created).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
