/**
 * deterministicShuffle.ts — hash FNV-1a i barreja determinista estable.
 *
 * Mateixa llavor (`studentId` + `seedKey`) → mateix ordre en recarregar;
 * llavors diferents → ordres diferents. No muta l'original.
 */

export function hashString(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Fisher-Yates determinista per alumne i clau de llavor. */
export function shuffleForStudent<T>(
  items: readonly T[],
  studentId: string,
  seedKey: string
): T[] {
  const out = [...items];
  let state = hashString(`${studentId.trim().toUpperCase()}:${seedKey}`) || 0x9e3779b9;
  const nextRandom = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRandom() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
