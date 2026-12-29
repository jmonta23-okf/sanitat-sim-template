/**
 * contentLegal.test.ts — invariants estructurals genèrics del contingut
 * (vàlids per a la plantilla base i per a qualsevol simulador derivat).
 *
 * Les comprovacions literals de les cites RGPD/LOPDGDD de la plantilla base
 * viuen a `baseContentLegal.test.ts` (que `verify-derivative.mjs` retira al
 * derivat temporal).
 */

import { describe, expect, it } from 'vitest';
import { contentAiAuditCases } from '../../content/cases';
import { contentReferences } from '../../content/references';
import { trustStatus } from '../okfGovernance';

describe('referències oficials · invariants estructurals', () => {
  it('hi ha referències amb id únic, títol, organisme, any i URL https', () => {
    expect(contentReferences.length).toBeGreaterThan(0);
    const ids = new Set<string>();
    for (const ref of contentReferences) {
      expect(ref.id.length).toBeGreaterThan(0);
      expect(ids.has(ref.id), ref.id).toBe(false);
      ids.add(ref.id);
      expect(ref.title.trim().length).toBeGreaterThan(5);
      expect(ref.publisher.trim().length).toBeGreaterThan(0);
      expect(ref.year.trim().length).toBeGreaterThan(0);
      expect(ref.url?.startsWith('https://'), ref.id).toBe(true);
    }
  });
});

describe('casos d’exemple · invariants estructurals', () => {
  it('cada cas té 4 afirmacions, 1–2 falses, explicació, fonts i procedència honesta', () => {
    expect(contentAiAuditCases.length).toBeGreaterThan(0);
    for (const c of contentAiAuditCases) {
      expect(c.statements, c.id).toHaveLength(4);
      const falseCount = c.statements.filter((s) => s.isFalse).length;
      expect(falseCount, c.id).toBeGreaterThanOrEqual(1);
      expect(falseCount, c.id).toBeLessThanOrEqual(2);
      expect(c.explanation.trim().length, c.id).toBeGreaterThan(10);
      expect(c.references.length, c.id).toBeGreaterThan(0);
      for (const st of c.statements) {
        expect(st.text.trim().length, `${c.id}:${st.id}`).toBeGreaterThan(5);
        expect(st.explanation.trim().length, `${c.id}:${st.id}`).toBeGreaterThan(5);
      }
      for (const ref of c.references) {
        if (ref.url) expect(ref.url.startsWith('https://'), ref.id).toBe(true);
      }
      expect(c.provenance.verified, c.id).toBeUndefined();
      expect(trustStatus(c.provenance, '2026-12-28'), c.id).toBe('unverified');
    }
  });
});
