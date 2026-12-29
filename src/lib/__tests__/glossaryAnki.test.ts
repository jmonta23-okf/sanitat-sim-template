import { describe, expect, it } from 'vitest';
import { simulatorConfig } from '../../config/simulatorConfig';
import { ANKI_FILENAME, ankiFront, buildAnkiTsv, sanitizeAnkiCell } from '../glossaryAnki';

const terms = simulatorConfig.glossaryTerms;

describe('sanitizeAnkiCell', () => {
  it('col·lapsa tabuladors i salts de línia a un espai', () => {
    expect(sanitizeAnkiCell('línia 1\nlínia 2\tamb tab')).toBe('línia 1 línia 2 amb tab');
    expect(sanitizeAnkiCell('  espais   dobles  ')).toBe('espais dobles');
  });
});

describe('ankiFront', () => {
  it('inclou els equivalents en castellà i anglès si hi són', () => {
    const front = ankiFront({
      ca: 'Terme',
      es: 'Término',
      en: 'Term',
      definition: 'Definició prou llarga del terme.',
    });
    expect(front).toContain('Terme');
    expect(front).toContain('Término');
    expect(front).toContain('Term');
    expect(ankiFront({ ca: 'Sense equivalents', definition: 'Definició prou llarga.' })).toBe(
      'Sense equivalents'
    );
  });
});

describe('buildAnkiTsv', () => {
  it('comença amb BOM UTF-8', () => {
    expect(buildAnkiTsv(terms).charCodeAt(0)).toBe(0xfeff);
  });

  it('genera una línia per terme amb exactament 2 columnes separades per tabulador', () => {
    const tsv = buildAnkiTsv(terms);
    const lines = tsv.slice(1).split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(terms.length);
    for (const line of lines) {
      expect(line.split('\t')).toHaveLength(2);
      expect(line).not.toContain('\r');
    }
  });

  it('cap cel·la no conté salts de línia ni tabuladors interns', () => {
    const messy = [
      { ca: 'Terme\namb salt', definition: 'Definició\tamb tabulador\ni salt de línia.' },
    ];
    const tsv = buildAnkiTsv(messy);
    const lines = tsv.slice(1).split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(1);
    expect(lines[0].split('\t')).toHaveLength(2);
  });

  it('el nom del fitxer deriva de simulatorConfig.id', () => {
    expect(ANKI_FILENAME).toBe(`${simulatorConfig.id}-glossari-anki.tsv`);
  });

  it('exporta tots els termes del glossari', () => {
    const lines = buildAnkiTsv(terms).slice(1).split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(terms.length);
  });
});


describe('sanitizeAnkiCell · fórmules', () => {
  it('neutralitza =, +, - i @', () => {
    expect(sanitizeAnkiCell('=1+1')).toBe("'=1+1");
    expect(sanitizeAnkiCell(' +SUM(A1) ')).toBe("'+SUM(A1)");
    expect(sanitizeAnkiCell('-2')).toBe("'-2");
    expect(sanitizeAnkiCell('@foo')).toBe("'@foo");
  });
});
