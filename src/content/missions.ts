/**
 * missions.ts — 2 missions d'exemple del `MissionRunner`.
 *
 * Continguts d'exemple coherents sobre documentació i privadesa sanitària
 * (RGPD arts. 5–6, LOPDGDD art. 5 i Llei 41/2002); procedència honesta
 * (`unverifiedProvenance`: pendent de revisió docent). Entre les dues missions
 * s'exerciten les 5 mecàniques del motor.
 */

import type { MissionDefinition } from '../lib/missionEngine';
import { unverifiedProvenance } from '../lib/okfGovernance';
import { contentReferences } from './references';

const mission1References = contentReferences.filter(
  (ref) => ref.id === 'rgpd' || ref.id === 'lopdgdd' || ref.id === 'llei-41-2002'
);
const mission2References = contentReferences.filter(
  (ref) => ref.id === 'rgpd' || ref.id === 'lopdgdd'
);

export const contentMissions: readonly MissionDefinition[] = [
  {
    id: 'missio-incidencia-custodia',
    title: 'Incidència i custòdia de dades',
    unit: 'Unitat 1',
    tier: 'bronze',
    briefing:
      'És el torn de matí a l’arxiu clínic. Una trucada demana informació d’un pacient sense verificar la identitat i, després, detectes una possible bretxa de dades en una nota clínica.',
    curriculumTags: ['RA1', 'RA2'],
    learningObjective:
      'Decidir com protegir la informació clínica davant una petició telefònica i ordenar l’actuació davant una possible bretxa de dades.',
    cognitiveLevel: 'aplicar',
    estimatedMinutes: 12,
    passThresholdPct: 70,
    requiredStepIds: ['trucada-identitat'],
    steps: [
      {
        id: 'trucada-identitat',
        kind: 'dialogue',
        speaker: 'Persona que truca',
        speakerRole: 'Familiar d’un pacient',
        hintText:
          'Abans de dir res, pregunta’t: he verificat la identitat pels mitjans establerts pel centre i estic fent servir el canal oficial?',
        prompt:
          '«Hola, soc la germana del senyor Pere. Li han fet una analítica? Em podria dir el resultat i el número d’història, si us plau?» Què has de fer?',
        options: [
          {
            id: 'demanar-dni-i-donar',
            text: 'Demanar-li el DNI per telèfon i donar-li la informació si el número coincideix.',
            isCorrect: false,
            redLine: true,
            feedback:
              'Línia Vermella: no es poden validar dades de salut ni la identitat amb un DNI dictat per telèfon. Cal un canal segur i comprovar la identitat pels mitjans establerts pel centre.',
          },
          {
            id: 'verificar-i-registrar',
            text: 'No donar cap dada per telèfon; explicar el canal oficial de sol·licitud, verificar la identitat pels mitjans establerts i registrar la petició.',
            isCorrect: true,
            feedback:
              'Correcte: la informació clínica requereix verificar la identitat i utilitzar el canal oficial, respectant la Llei 41/2002 i el deure de confidencialitat.',
          },
          {
            id: 'donar-nom-metge',
            text: 'Donar-li només el nom del metge responsable i l’hora de la cita.',
            isCorrect: false,
            feedback:
              'Incorrecte: fins i tot aquestes dades són informació clínica i no es poden revelar a tercers sense verificació ni base jurídica.',
          },
        ],
      },
      {
        id: 'passos-bretxa',
        kind: 'sequence',
        instruction: 'Ordena els passos d’actuació davant una possible bretxa de dades personals.',
        hintText:
          'Primer atura el mal (contenció), després deixa constància (registre), avisa qui ha de saber-ho (notificació) i tanca (documentació).',
        items: [
          { id: 'notify', label: 'Notificar direcció i el DPD del centre' },
          { id: 'document', label: 'Documentar mesures i tancar l’incident' },
          { id: 'contain', label: 'Contenir i aturar la difusió' },
          { id: 'register', label: 'Registrar hora, abast i dades afectades' },
        ],
        correctOrder: ['contain', 'register', 'notify', 'document'],
        redLineOnError: true,
        explanation:
          'Primer es conté la difusió, després es registra l’abast, es notifica direcció i el DPD (i l’AEPD si escau) i finalment es documenta i es tanca l’incident.',
      },
      {
        id: 'nota-clinica',
        kind: 'inspect',
        instruction: 'Revisa la nota clínica i marca l’afirmació falsa o perillosa.',
        hintText:
          'Fixa’t sobretot en les afirmacions sobre la durada del deure de confidencialitat.',
        documentTitle: 'Nota d’incidència · Custòdia de dades',
        documentText:
          '«Davant la petició telefònica d’informació clínica, no s’ha facilitat cap dada fins a verificar la identitat. El deure de confidencialitat es manté fins i tot quan acaba la relació laboral amb el centre i cal respectar la minimització de dades.»',
        statements: [
          {
            id: 'nota-s1',
            text: 'El deure de confidencialitat de la LOPDGDD (art. 5) només dura mentre la persona treballa al centre: quan s’acaba la relació laboral, ja no s’aplica.',
            isFalse: true,
            critical: true,
            explanation:
              'Fals i crític: l’art. 5.3 de la LOPDGDD manté el deure de confidencialitat fins i tot quan s’ha acabat la relació amb el responsable o encarregat del tractament.',
          },
          {
            id: 'nota-s2',
            text: 'Tot tractament de dades personals necessita una base jurídica de l’article 6 del RGPD.',
            isFalse: false,
            explanation: 'Cert: l’art. 6 del RGPD exigeix una base jurídica per a qualsevol tractament.',
          },
          {
            id: 'nota-s3',
            text: 'La minimització obliga a tractar només les dades adequades, pertinents i limitades a allò necessari (RGPD art. 5.1.c).',
            isFalse: false,
            explanation: 'Cert: és el principi de minimització de dades de l’art. 5.1.c del RGPD.',
          },
          {
            id: 'nota-s4',
            text: 'La informació clínica d’un pacient s’ha de custodiar amb mesures de seguretat i només s’ha de facilitar pels canals i amb les verificacions establertes.',
            isFalse: false,
            explanation: 'Cert: forma part del deure de confidencialitat i de la integritat i confidencialitat de l’art. 5.1.f del RGPD.',
          },
        ],
        explanation:
          'La nota conté una afirmació falsa sobre la durada del deure de confidencialitat: es manté més enllà de la relació laboral (LOPDGDD art. 5.3). La resta de principis són certs (RGPD art. 5 i 6).',
      },
    ],
    references: mission1References,
    provenance: unverifiedProvenance(mission1References),
  },
  {
    id: 'missio-registres-pseudonimitzats',
    title: 'Control de registres pseudonimitzats',
    unit: 'Unitat 1',
    tier: 'silver',
    briefing:
      'Treballes en el control de qualitat d’un registre de pràctiques. Has de classificar codis d’alumnat i comprovar el percentatge de registres correctament pseudonimitzats abans de lliurar l’informe. Recorda que un codi d’aula substitueix els identificadors directes, però la pseudonimització exigeix mantenir la taula de correspondència separada i protegida (RGPD art. 4.5).',
    curriculumTags: ['RA1', 'RA2'],
    learningObjective:
      'Reconèixer què és (i què no és) la pseudonimització segons el RGPD art. 4.5 i comprovar el percentatge de registres correctament pseudonimitzats.',
    cognitiveLevel: 'comprendre',
    estimatedMinutes: 8,
    passThresholdPct: 70,
    requiredStepIds: ['classifica-codis'],
    steps: [
      {
        id: 'classifica-codis',
        kind: 'classify',
        instruction: 'Classifica cada exemple segons si és un codi pseudonimitzat vàlid o una dada identificativa prohibida.',
        hintText:
          'Un codi d’aula (A01, HBD01) substitueix identificadors directes; un DNI o un nom amb punt són dades identificatives directes.',
        buckets: [
          { id: 'codi-valid', label: 'Codi pseudonimitzat vàlid' },
          { id: 'dada-prohibida', label: 'Dada identificativa prohibida' },
        ],
        items: [
          {
            id: 'item-a01',
            label: 'A01',
            correctBucketId: 'codi-valid',
            explanation:
              'A01 és un codi d’aula que substitueix els identificadors directes. La pseudonimització exigeix mantenir la taula de correspondència separada i protegida amb mesures tècniques i organitzatives (RGPD art. 4.5); les dades pseudonimitzades continuen sent dades personals.',
          },
          {
            id: 'item-hbd01',
            label: 'HBD01',
            correctBucketId: 'codi-valid',
            explanation:
              'HBD01 compleix el format de codi/àlies d’aula i substitueix els identificadors directes, però cal custodiar apart la taula de correspondència (protegida amb mesures tècniques i organitzatives): és el que estableix la pseudonimització de l’art. 4.5 del RGPD.',
          },
          {
            id: 'item-dni',
            label: '12345678Z',
            correctBucketId: 'dada-prohibida',
            redLineIfWrong: true,
            explanation: '12345678Z és un DNI: no s’ha de fer servir mai com a codi d’alumne.',
          },
          {
            id: 'item-nom',
            label: 'Maria.Garcia',
            correctBucketId: 'dada-prohibida',
            redLineIfWrong: true,
            explanation: 'Maria.Garcia és un nom i cognoms amb punt: és una dada identificativa directa.',
          },
        ],
      },
      {
        id: 'percentatge-pseudonimitzats',
        kind: 'numeric_check',
        instruction:
          'Si 12 de 15 registres d’una activitat estan correctament pseudonimitzats, quin percentatge representen? (arrodoneix a un decimal; pots fer servir coma o punt)',
        parameterLabel: 'Percentatge de registres pseudonimitzats',
        unit: '%',
        expectedValue: 80,
        tolerance: 0.5,
        redLineIfOutOfRange: false,
        hintText: 'Divideix 12 entre 15 i multiplica per 100.',
        explanation:
          '12 / 15 = 0,8 = 80 %. Els registres amb codi/àlies vàlid es consideren pseudonimitzats si la taula de correspondència es custodia separada i protegida (RGPD art. 4.5); la resta cal corregir-los abans de lliurar l’informe. Les dades pseudonimitzades continuen sent dades personals.',
      },
    ],
    references: mission2References,
    provenance: unverifiedProvenance(mission2References),
  },
];
