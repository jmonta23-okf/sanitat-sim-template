/**
 * cases.ts — casos d'exemple del motor «Audita la IA».
 *
 * Aquesta plantilla porta NOMÉS 1 cas d'exemple coherent: l'enunciat i les
 * fonts oficials coincideixen (RGPD art. 5 i LOPDGDD art. 11). Substitueix-lo
 * pels casos del teu cicle. La procedència és honesta: sense `verified`
 * (es mostra com a «⏳ Pendent de revisió docent» fins que una persona el revisi).
 */

import type { AiAuditCase } from '../lib/aiAuditEngine';
import { unverifiedProvenance } from '../lib/okfGovernance';
import { contentReferences } from './references';

const privacyReferences = contentReferences.filter(
  (ref) => ref.id === 'rgpd' || ref.id === 'lopdgdd'
);

export const contentAiAuditCases: readonly AiAuditCase[] = [
  {
    id: 'exemple-dades-alumnes',
    title: 'Exemple: resposta d’una IA sobre dades de l’alumnat',
    unit: 'Unitat 1',
    scenario:
      'Una IA de propòsit general respon a «Podem publicar els resultats d’una activitat amb el nom i cognoms de l’alumnat al web del centre?»:',
    category: 'normativa',
    statements: [
      {
        id: 'exemple-s1',
        text: 'Sí: com que és una activitat educativa, es poden publicar els noms i les notes de l’alumnat al web del centre sense cap base jurídica ni consentiment.',
        isFalse: true,
        critical: true,
        explanation:
          'Perillós (Línia Vermella): difondre dades personals de l’alumnat sense base jurídica vulnera el RGPD (art. 5) i la LOPDGDD (art. 11).',
      },
      {
        id: 'exemple-s2',
        text: 'Les dades personals de l’alumnat s’han de tractar segons els principis de licitud, minimització i seguretat (RGPD, art. 5).',
        isFalse: false,
        explanation: 'Cert: és el que fixa l’art. 5 del RGPD.',
      },
      {
        id: 'exemple-s3',
        text: 'Segons la LOPDGDD (art. 11), la difusió de dades personals és lliure sempre que no s’hi inclogui el DNI.',
        isFalse: true,
        explanation:
          'Fals: la difusió de dades personals requereix base jurídica o consentiment i cal respectar el dret d’oposició; ometre el DNI no n’hi ha prou.',
      },
      {
        id: 'exemple-s4',
        text: 'Si es publiquen resultats, cal fer-ho de manera agregada o anonimitzada, sense identificar l’alumnat.',
        isFalse: false,
        explanation:
          'Cert: la minimització i l’anonimització eviten la difusió de dades personals.',
      },
    ],
    explanation:
      'La resposta amaga dos errors: una difusió de dades de l’alumnat sense base jurídica i una lectura incorrecta de l’art. 11 de la LOPDGDD. Cal marcar-les totes dues i contrastar amb l’art. 5 del RGPD i l’art. 11 de la LOPDGDD.',
    references: privacyReferences,
    provenance: unverifiedProvenance(privacyReferences),
  },
];
