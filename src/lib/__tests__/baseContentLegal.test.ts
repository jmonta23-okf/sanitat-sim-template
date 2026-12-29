/**
 * baseContentLegal.test.ts — rigor jurídic LITERAL del contingut de la
 * plantilla base (RGPD / LOPDGDD). No s'executa al derivat temporal.
 */

import { describe, expect, it } from 'vitest';
import { contentAiAuditCases } from '../../content/cases';
import { contentReferences } from '../../content/references';
import { trustStatus } from '../okfGovernance';

const rgpd = contentReferences.find((r) => r.id === 'rgpd');
const lopdgdd = contentReferences.find((r) => r.id === 'lopdgdd');

describe('referències oficials (BOE/DOUE)', () => {
  it('el RGPD apunta al document DOUE-L-2016-80807 amb el títol literal i els articles citats', () => {
    expect(rgpd).toBeDefined();
    expect(rgpd?.url).toBe('https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807');
    expect(rgpd?.title.startsWith('Reglamento (UE) 2016/679 del Parlamento Europeo y del Consejo')).toBe(
      true
    );
    expect(rgpd?.note).toContain('5.1.a');
    expect(rgpd?.note).toContain('5.1.c');
    expect(rgpd?.note).toContain('5.1.e');
    expect(rgpd?.note).toContain('5.1.f');
    expect(rgpd?.note).toContain('art. 6');
    expect(rgpd?.note).toContain('art. 33');
  });

  it('la LOPDGDD apunta a l’art. 5 (Deber de confidencialidad) del BOE-A-2018-16673', () => {
    expect(lopdgdd).toBeDefined();
    expect(lopdgdd?.url).toBe('https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673#a5');
    expect(lopdgdd?.title).toBe(
      'Ley Orgánica 3/2018, de 5 de diciembre, de Protección de Datos Personales y garantía de los derechos digitales'
    );
    expect(lopdgdd?.note).toBe('Art. 5: Deber de confidencialidad.');
  });

  it('cap referència no cita l’art. 11 de la LOPDGDD com a difusió de dades', () => {
    for (const ref of contentReferences) {
      expect(ref.note ?? '').not.toContain('Art. 11');
    }
  });
});

describe('cas d’exemple (dades de l’alumnat)', () => {
  const sample = contentAiAuditCases[0];

  it('cita el RGPD art. 5.1.a/c/f, l’art. 6 i la LOPDGDD art. 5', () => {
    const text = JSON.stringify(sample);
    expect(text).toContain('5.1.a');
    expect(text).toContain('5.1.c');
    expect(text).toContain('5.1.f');
    expect(text).toContain('article 6');
    expect(text).toContain('LOPDGDD (art. 5)');
    expect(text).toContain('LO 3/2018');
  });

  it('ja no cita l’article 11 de la LOPDGDD', () => {
    expect(JSON.stringify(sample)).not.toContain('art. 11');
    expect(JSON.stringify(sample)).not.toContain('art. 11 de la LOPDGDD');
  });

  it('inclou una afirmació falsa sobre el deure de confidencialitat (art. 5.3)', () => {
    const confidential = sample.statements.find((s) => s.text.includes('deure de confidencialitat'));
    expect(confidential).toBeDefined();
    expect(confidential?.isFalse).toBe(true);
    expect(confidential?.explanation).toContain('apartat 3');
  });

  it('la procedència és honesta: unverified (sense verified inventat)', () => {
    expect(sample.provenance.verified).toBeUndefined();
    expect(trustStatus(sample.provenance, '2026-12-28')).toBe('unverified');
  });
});
