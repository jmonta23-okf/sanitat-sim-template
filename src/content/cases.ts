/**
 * cases.ts — casos d'exemple del motor «Audita la IA».
 *
 * Aquesta plantilla porta NOMÉS 1 cas d'exemple coherent: l'enunciat i les
 * fonts oficials coincideixen (RGPD art. 5.1.a/c/f i art. 6; LOPDGDD art. 5).
 * Substitueix-lo pels casos del teu cicle. La procedència és honesta: sense
 * `verified` (es mostra com a «⏳ Pendent de revisió docent» fins que una
 * persona el revisi).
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
          'Perillós (Línia Vermella): tot tractament de dades personals necessita una base jurídica de l’article 6 del RGPD (p. ex. una missió d’interès públic o el consentiment) i ha de respectar els principis de licitud, minimització i integritat i confidencialitat (art. 5.1.a, 5.1.c i 5.1.f). El caràcter educatiu de l’activitat no n’eximeix.',
      },
      {
        id: 'exemple-s2',
        text: 'Les dades personals de l’alumnat s’han de tractar segons els principis de licitud, minimització i integritat i confidencialitat (RGPD, art. 5.1.a, 5.1.c i 5.1.f).',
        isFalse: false,
        explanation:
          'Cert: és el que fixa l’art. 5.1.a (licitud, lleialtat i transparència), 5.1.c (minimització de dades) i 5.1.f (integritat i confidencialitat) del RGPD.',
      },
      {
        id: 'exemple-s3',
        text: 'El deure de confidencialitat de la LOPDGDD (art. 5) només dura mentre la persona treballa al centre: quan s’acaba la relació laboral, ja no s’aplica.',
        isFalse: true,
        explanation:
          'Fals: l’art. 5 de la LO 3/2018 (LOPDGDD) sotmet al deure de confidencialitat els responsables, els encarregats i totes les persones que intervenen en el tractament, i l’apartat 3 precisa que es manté fins i tot quan s’ha acabat la relació amb el responsable o encarregat.',
      },
      {
        id: 'exemple-s4',
        text: 'Qualsevol tractament de dades personals requereix una base jurídica de l’article 6 del RGPD; el caràcter educatiu de l’activitat no n’eximeix.',
        isFalse: false,
        explanation:
          'Cert: l’art. 6 del RGPD exigeix que el tractament es fonamenti en alguna de les bases jurídiques previstes (consentiment, missió d’interès públic, obligació legal…).',
      },
    ],
    explanation:
      'La resposta amaga dos errors: una difusió de dades de l’alumnat sense base jurídica (RGPD art. 6 i art. 5.1.a/c/f) i una lectura incorrecta del deure de confidencialitat de la LOPDGDD (art. 5, que es manté després d’acabar la relació). Cal marcar-les totes dues i contrastar amb el RGPD i la LO 3/2018.',
    references: privacyReferences,
    provenance: unverifiedProvenance(privacyReferences),
  },
];
