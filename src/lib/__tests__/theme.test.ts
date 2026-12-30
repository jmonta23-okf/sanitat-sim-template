import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME_PRESET,
  THEME_PRESETS,
  contrastRatio,
  relativeLuminance,
  resolveThemePreset,
  themeCssVariables,
  themeTokens,
} from '../themePresets';

describe('themePresets · contrast WCAG 2.1 AA', () => {
  const presets = Object.entries(THEME_PRESETS);

  it('hi ha els 5 presets previstos', () => {
    expect(presets.map(([id]) => id).sort()).toEqual(
      ['clinical-blue', 'emergency-red', 'pharmacy-emerald', 'slate', 'teal'].sort()
    );
  });

  it.each(presets)('%s: headerText/headerBg, #ffffff/primary i #0f172a/primarySoft ≥ 4,5:1', (_id, t) => {
    expect(contrastRatio(t.headerText, t.headerBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#ffffff', t.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#0f172a', t.primarySoft)).toBeGreaterThanOrEqual(4.5);
  });

  it('contrastRatio sRGB és correcte en extrems i colors invàlids', () => {
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 2);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(relativeLuminance('no-hex')).toBe(-1);
    expect(contrastRatio('no-hex', '#000000')).toBe(0);
  });

  it('tokens CSS i preset per defecte', () => {
    expect(resolveThemePreset(undefined)).toBe(DEFAULT_THEME_PRESET);
    expect(themeTokens('slate').primary).toBe(THEME_PRESETS.slate.primary);
    expect(Object.keys(themeCssVariables('teal'))).toEqual([
      '--sim-primary',
      '--sim-primary-hover',
      '--sim-primary-soft',
      '--sim-accent',
      '--sim-header-bg',
      '--sim-header-text',
      '--sim-border',
    ]);
  });
});
