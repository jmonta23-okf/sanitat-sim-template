import { describe, expect, it } from 'vitest';
import { simulatorConfig } from '../../config/simulatorConfig';
import {
  IMPORT_PENDING_BY,
  STALE_AFTER_COURSE_2026_27,
  TEMPLATE_VERIFIED_BY,
  TRUST_LABELS,
  auditProvenance,
  importPendingProvenance,
  isIsoDate,
  trustStatus,
  unverifiedProvenance,
  validateProvenance,
  type OkfProvenance,
} from '../okfGovernance';
import { templateReferenceProvenance } from '../sampleContent';
import { SAMPLE_AI_AUDIT_CASES } from '../aiAuditEngine';

const ref = {
  id: 'rgpd',
  title: 'Reglament (UE) 2016/679 (RGPD)',
  publisher: 'DOUE',
  year: '2016',
  url: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj',
};

const base: OkfProvenance = {
  generated: { by: 'process:template-init', at: '2026-12-28' },
  verified: { by: TEMPLATE_VERIFIED_BY, at: '2026-12-28', scope: 'contrast oficial' },
  staleAfter: '2027-06-30',
  sources: [ref],
};

describe('data ISO', () => {
  it('accepta dates reals i rebutja format o dates impossibles', () => {
    expect(isIsoDate('2027-06-30')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('30-06-2027')).toBe(false);
    expect(isIsoDate('2027-13-01')).toBe(false);
  });
});

describe('trustStatus (OKF v0.3)', () => {
  it('només és human-reviewed amb prefix human: i vigent', () => {
    const human: OkfProvenance = {
      ...base,
      verified: { ...base.verified!, by: 'human:docent-titular' },
    };
    expect(trustStatus(human, '2026-12-28')).toBe('human-reviewed');
    expect(trustStatus(human, '2027-06-30')).toBe('human-reviewed');
    expect(trustStatus(human, '2027-07-01')).toBe('stale');
  });

  it('process:template-init és machine-confirmed i mai human-reviewed', () => {
    expect(trustStatus(base, '2026-12-28')).toBe('machine-confirmed');
    expect(trustStatus(base, '2027-06-30')).toBe('machine-confirmed');
    expect(trustStatus(base, '2027-07-01')).toBe('stale');
  });

  it('sense verified és unverified', () => {
    const noVerified: OkfProvenance = {
      generated: base.generated,
      staleAfter: base.staleAfter,
      sources: base.sources,
    };
    expect(trustStatus(noVerified, '2026-12-28')).toBe('unverified');
  });

  it('té etiquetes llegibles per als quatre estats', () => {
    expect(TRUST_LABELS['human-reviewed']).toContain('Validat docent');
    expect(TRUST_LABELS['machine-confirmed']).toContain('Comprovació automàtica');
    expect(TRUST_LABELS.stale).toContain('Caducat');
    expect(TRUST_LABELS.unverified).toContain('Pendent');
  });
});

describe('procedència de les dades d’exemple de la plantilla', () => {
  it('auditProvenance usa process:template-init per defecte', () => {
    const p = auditProvenance([ref]);
    expect(p.verified?.by).toBe(TEMPLATE_VERIFIED_BY);
    expect(p.verified?.by.startsWith('human:')).toBe(false);
    expect(p.staleAfter).toBe(STALE_AFTER_COURSE_2026_27);
    expect(validateProvenance(p)).toEqual([]);
  });

  it('les referències d’exemple estan pendents de revisió docent (unverified)', () => {
    expect(validateProvenance(templateReferenceProvenance)).toEqual([]);
    expect(templateReferenceProvenance.verified).toBeUndefined();
    expect(templateReferenceProvenance.sources.map((r) => r.id)).toEqual(
      simulatorConfig.sampleReferences.map((r) => r.id)
    );
    expect(trustStatus(templateReferenceProvenance, '2026-12-28')).toBe('unverified');
  });

  it('els casos d’exemple d’Audita la IA també estan pendents de revisió', () => {
    for (const c of SAMPLE_AI_AUDIT_CASES) {
      expect(validateProvenance(c.provenance)).toEqual([]);
      expect(c.provenance.verified).toBeUndefined();
      expect(c.provenance.staleAfter).toBe(STALE_AFTER_COURSE_2026_27);
      expect(c.provenance.sources.length).toBeGreaterThanOrEqual(1);
      expect(trustStatus(c.provenance, '2026-12-28')).toBe('unverified');
    }
  });

  it('importPendingProvenance no afegeix cap verified (queda pendent de revisió)', () => {
    const p = importPendingProvenance([ref], '2026-12-30');
    expect(p.verified).toBeUndefined();
    expect(p.generated.by).toBe(IMPORT_PENDING_BY);
    expect(validateProvenance(p)).toEqual([]);
    expect(trustStatus(p, '2026-12-30')).toBe('unverified');
  });

  it('unverifiedProvenance només té generated i es mostra com a pendent', () => {
    const p = unverifiedProvenance([ref]);
    expect(p.verified).toBeUndefined();
    expect(trustStatus(p, '2026-12-28')).toBe('unverified');
    expect(TRUST_LABELS.unverified).toBe('⏳ Pendent de revisió docent');
  });

  it('validateProvenance detecta errors en una procedència trencada', () => {
    const broken: OkfProvenance = {
      generated: { by: '', at: '2026-99-99' },
      verified: { by: 'human:x', at: 'avui', scope: '' },
      staleAfter: 'no-iso',
      sources: [],
    };
    expect(validateProvenance(broken).length).toBeGreaterThanOrEqual(5);
  });

  it('validateProvenance rebutja prefixos d’actor desconeguts, dates invertides i fonts duplicades', () => {
    const base = auditProvenance([ref]);
    const badPrefix: OkfProvenance = {
      ...base,
      generated: { by: 'robot:algu', at: '2026-12-28' },
      verified: { by: 'algu', at: '2026-12-28', scope: 'revisió' },
    };
    expect(validateProvenance(badPrefix)).toContain('generated.by:format');
    expect(validateProvenance(badPrefix)).toContain('verified.by:format');

    const inverted: OkfProvenance = { ...base, staleAfter: '2026-01-01' };
    expect(validateProvenance(inverted)).toContain('staleAfter:before-generated');

    const duplicated: OkfProvenance = { ...base, sources: [ref, ref] };
    expect(validateProvenance(duplicated)).toContain(`sources:${ref.id}:duplicate`);

    // Una revisió declarada dins un paquet (declared:human:...) és format vàlid
    const declared: OkfProvenance = {
      ...base,
      verified: { by: 'declared:human:docent', at: '2026-12-28', scope: 'paquet' },
    };
    expect(validateProvenance(declared)).toEqual([]);
  });
});
