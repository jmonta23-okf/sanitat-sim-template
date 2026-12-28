import { describe, expect, it } from 'vitest';
import { simulatorConfig } from '../../config/simulatorConfig';
import { filterGlossaryTerms, matchesGlossaryTerm, normalizeSearchText } from '../glossarySearch';

const terms = simulatorConfig.glossaryTerms;

describe('normalizeSearchText', () => {
  it('passa a minúscules i treu accents (NFD)', () => {
    expect(normalizeSearchText('  RADIACIÓ  ')).toBe('radiacio');
    expect(normalizeSearchText('Àèìòù')).toBe('aeiou');
    expect(normalizeSearchText('Criteri d’avaluació')).toBe('criteri d’avaluacio');
  });
});

describe('filterGlossaryTerms', () => {
  const first = terms[0];

  it('troba el mateix terme amb majúscules o espais diferents', () => {
    const a = filterGlossaryTerms(terms, first.ca.toLowerCase());
    const b = filterGlossaryTerms(terms, first.ca.toUpperCase());
    const c = filterGlossaryTerms(terms, `  ${first.ca} `);
    expect(a.some((t) => t.ca === first.ca)).toBe(true);
    expect(b.some((t) => t.ca === first.ca)).toBe(true);
    expect(c.some((t) => t.ca === first.ca)).toBe(true);
  });

  it('cerca també dins les definicions i els equivalents', () => {
    const word = first.definition.split(/\s+/).find((w) => w.length >= 6) ?? first.definition;
    expect(filterGlossaryTerms(terms, word).length).toBeGreaterThanOrEqual(1);
    if (first.es) expect(filterGlossaryTerms(terms, first.es).some((t) => t.ca === first.ca)).toBe(true);
  });

  it('amb consulta buida retorna tots els termes (còpia)', () => {
    const all = filterGlossaryTerms(terms, '');
    expect(all).toHaveLength(terms.length);
    expect(all).not.toBe(terms);
  });

  it('retorna buit si no hi ha cap coincidència', () => {
    expect(filterGlossaryTerms(terms, 'zzzz-no-existeix')).toEqual([]);
  });

  it('matchesGlossaryTerm és coherent amb el filtre', () => {
    expect(matchesGlossaryTerm(terms[0], terms[0].ca)).toBe(true);
    expect(matchesGlossaryTerm(terms[0], 'zzzz-inexistent')).toBe(false);
  });
});
