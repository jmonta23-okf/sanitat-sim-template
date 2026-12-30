/**
 * themePresets.ts — sistema pur de skins del simulador.
 *
 * Cada preset defineix tokens CSS (`--sim-*`) amb contrast WCAG 2.1 AA
 * verificat: text de capçalera sobre fons de capçalera, blanc sobre primari
 * i text fosc sobre primari suau (≥ 4,5:1). Un derivat es re-tematitza canviant
 * només `theme.preset` a `simulatorConfig.ts`.
 */

import type { SimulatorThemePreset } from '../types/simulator';

export interface ThemeTokens {
  primary: string;
  primaryHover: string;
  primarySoft: string;
  accent: string;
  headerBg: string;
  headerText: string;
  border: string;
}

export const THEME_PRESETS: Record<SimulatorThemePreset, ThemeTokens> = {
  teal: {
    primary: '#0f766e',
    primaryHover: '#115e59',
    primarySoft: '#ccfbf1',
    accent: '#14b8a6',
    headerBg: '#134e4a',
    headerText: '#f0fdfa',
    border: '#99f6e4',
  },
  'clinical-blue': {
    primary: '#1d4ed8',
    primaryHover: '#1e40af',
    primarySoft: '#dbeafe',
    accent: '#3b82f6',
    headerBg: '#1e3a8a',
    headerText: '#eff6ff',
    border: '#bfdbfe',
  },
  'pharmacy-emerald': {
    primary: '#047857',
    primaryHover: '#065f46',
    primarySoft: '#d1fae5',
    accent: '#10b981',
    headerBg: '#064e3b',
    headerText: '#ecfdf5',
    border: '#a7f3d0',
  },
  'emergency-red': {
    primary: '#b91c1c',
    primaryHover: '#991b1b',
    primarySoft: '#fee2e2',
    accent: '#ef4444',
    headerBg: '#7f1d1d',
    headerText: '#fef2f2',
    border: '#fecaca',
  },
  slate: {
    primary: '#334155',
    primaryHover: '#1e293b',
    primarySoft: '#e2e8f0',
    accent: '#64748b',
    headerBg: '#0f172a',
    headerText: '#f8fafc',
    border: '#cbd5e1',
  },
};

export const DEFAULT_THEME_PRESET: SimulatorThemePreset = 'teal';

export function resolveThemePreset(preset: SimulatorThemePreset | undefined): SimulatorThemePreset {
  return preset && preset in THEME_PRESETS ? preset : DEFAULT_THEME_PRESET;
}

export function themeTokens(preset: SimulatorThemePreset | undefined): ThemeTokens {
  return THEME_PRESETS[resolveThemePreset(preset)];
}

/** Variables CSS que s'apliquen a l'arrel de l'app. */
export function themeCssVariables(preset: SimulatorThemePreset | undefined): Record<string, string> {
  const t = themeTokens(preset);
  return {
    '--sim-primary': t.primary,
    '--sim-primary-hover': t.primaryHover,
    '--sim-primary-soft': t.primarySoft,
    '--sim-accent': t.accent,
    '--sim-header-bg': t.headerBg,
    '--sim-header-text': t.headerText,
    '--sim-border': t.border,
  };
}

function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** Lluminància relativa WCAG 2.x en sRGB. Retorna -1 si el color no és hex. */
export function relativeLuminance(hex: string): number {
  const rgb = parseHex(hex);
  if (!rgb) return -1;
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

/** Raó de contrast WCAG entre dos colors hex (ex. 5.2). */
export function contrastRatio(foreground: string, background: string): number {
  const l1 = relativeLuminance(foreground);
  const l2 = relativeLuminance(background);
  if (l1 < 0 || l2 < 0) return 0;
  const light = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (light + 0.05) / (dark + 0.05);
}
