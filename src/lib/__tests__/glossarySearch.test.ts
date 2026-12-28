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
  it('troba el mateix terme amb majúscules o accents diferents', () => {
    const a = filterGlossaryTerms(terms, 'rgpd');
    const b = filterGlossaryTerms(terms, 'RGPD');
    const c = filterGlossaryTerms(terms, '  RgPd ');
    expect(a.map((t) => t.ca)).toEqual(['RGPD']);
    expect(b.map((t) => t.ca)).toEqual(['RGPD']);
    expect(c.map((t) => t.ca)).toEqual(['RGPD']);
  });

  it('cerca també dins les definicions i els equivalents', () => {
    expect(filterGlossaryTerms(terms, 'resultado de aprendizaje').length).toBe(1);
    expect(filterGlossaryTerms(terms, 'AVALUACIO').some((t) => t.ca.startsWith('CA'))).toBe(true);
    expect(filterGlossaryTerms(terms, 'learning outcome').length).toBe(1);
    expect(filterGlossaryTerms(terms, 'minimitzacio').length).toBe(1);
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
    expect(matchesGlossaryTerm(terms[0], 'reglament')).toBe(true);
    expect(matchesGlossaryTerm(terms[0], 'inexistent')).toBe(false);
  });
});
