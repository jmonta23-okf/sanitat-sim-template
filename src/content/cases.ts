/**
 * cases.ts — casos d'exemple del motor «Audita la IA».
 *
 * Aquesta plantilla porta 3 casos d'exemple coherents: l'enunciat i les
 * fonts oficials coincideixen (RGPD art. 5.1.a/c/f i art. 6; LOPDGDD art. 5).
 * Substitueix-los pels casos del teu cicle. La procedència és honesta: sense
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
  {
    id: 'exemple-minimitzacio-dades',
    title: 'Exemple: resposta d’una IA sobre minimització de dades',
    unit: 'Unitat 1',
    scenario:
      'Una IA de propòsit general respon a «Quines dades de l’alumnat podem recollir per al projecte del centre?»:',
    category: 'normativa',
    statements: [
      {
        id: 'minim-s1',
        text: 'Recollim totes les dades possibles (salut, família, notes i assistència) per si de cas fan falta més endavant.',
        isFalse: true,
        explanation:
          'Fals: el principi de minimització (RGPD art. 5.1.c) obliga que les dades siguin adequades, pertinents i limitades a allò necessari per a la finalitat.',
      },
      {
        id: 'minim-s2',
        text: 'Les dades han de ser adequades, pertinents i limitades a allò necessari per a la finalitat del tractament (RGPD, art. 5.1.c).',
        isFalse: false,
        explanation: 'Cert: és el principi de minimització de dades de l’art. 5.1.c del RGPD.',
      },
      {
        id: 'minim-s3',
        text: 'Tot tractament necessita una base jurídica de l’art. 6 del RGPD i cal informar l’alumnat o les famílies.',
        isFalse: false,
        explanation:
          'Cert: l’art. 6 exigeix una base jurídica i els articles 12–14 del RGPD regulen el deure d’informació.',
      },
      {
        id: 'minim-s4',
        text: 'Les dades s’han de conservar de manera que permetin identificar l’alumnat només durant el temps necessari per a la finalitat (RGPD, art. 5.1.e).',
        isFalse: false,
        explanation:
          'Cert: el principi de limitació del termini de conservació (art. 5.1.e) obliga a no conservar-les més temps del necessari.',
      },
    ],
    explanation:
      'La resposta amaga un error de minimització: no es poden recollir «totes les dades possibles» (RGPD art. 5.1.c). Cal marcar l’afirmació falsa i contrastar-la amb el RGPD.',
    references: privacyReferences,
    provenance: unverifiedProvenance(privacyReferences),
  },
  {
    id: 'exemple-bretxa-dades',
    title: 'Exemple: resposta d’una IA davant una bretxa de dades',
    unit: 'Unitat 1',
    scenario:
      'Una IA de propòsit general respon a «Hem detectat un accés no autoritzat a dades de l’alumnat: què fem?»:',
    category: 'seguretat',
    statements: [
      {
        id: 'bretxa-s1',
        text: 'Si la bretxa no inclou el DNI de l’alumnat, no cal notificar res: la incidència no té afectació.',
        isFalse: true,
        critical: true,
        explanation:
          'Perillós (Línia Vermella): cal contenir la bretxa, valorar el risc per als drets i llibertats i, si n’hi ha, notificar-ho a l’autoritat de control en 72 hores (RGPD art. 33) respectant la integritat i confidencialitat (art. 5.1.f).',
      },
      {
        id: 'bretxa-s2',
        text: 'Cal contenir la bretxa, documentar-la i valorar el risc per als drets de l’alumnat (RGPD, art. 5.1.f i art. 33).',
        isFalse: false,
        explanation:
          'Cert: la integritat i confidencialitat (art. 5.1.f) i el règim de notificació de bretxes (art. 33) exigeixen contenir, documentar i valorar el risc.',
      },
      {
        id: 'bretxa-s3',
        text: 'Si hi ha risc per als drets i llibertats de les persones, cal notificar-ho a l’autoritat de control en 72 hores (RGPD, art. 33), a menys que sigui improbable que constitueixi un risc.',
        isFalse: false,
        explanation: 'Cert: l’art. 33.1 del RGPD fixa el termini de 72 hores des que se’n té coneixement, «a menys que sigui improbable que constitueixi un risc».',
      },
      {
        id: 'bretxa-s4',
        text: 'La LOPDGDD (art. 5) obliga totes les persones que intervenen en el tractament a mantenir la confidencialitat.',
        isFalse: false,
        explanation:
          'Cert: l’art. 5 de la LO 3/2018 sotmet al deure de confidencialitat els responsables, els encarregats i totes les persones que intervenen.',
      },
    ],
    explanation:
      'La resposta amaga un error crític: una bretxa de dades no es pot ignorar perquè no inclogui el DNI. Cal marcar-la i contrastar amb el RGPD (art. 5.1.f i 33) i la LOPDGDD (art. 5).',
    references: privacyReferences,
    provenance: unverifiedProvenance(privacyReferences),
  },
];
