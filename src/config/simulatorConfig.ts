/**
 * simulatorConfig.ts — DADES de configuració del simulador (identitat, marc
 * curricular, mòduls i PIN docent per defecte). Els tipus són a
 * `src/types/simulator.ts` i els helpers a `src/lib/curriculum.ts`.
 *
 * Els CONTINGUTS (casos, glossari, referències i documentació) viuen a
 * `src/content/`, desacoblats d'aquest fitxer. Un docent desenvolupador
 * adapta el simulador editant `simulatorConfig.ts` i `src/content/`; un
 * company docent no toca codi: importa/exporta un fitxer JSON de casos des
 * del panell docent.
 */

import { contentGlossary } from '../content/glossary';
import { contentReferences } from '../content/references';
import type { SimulatorConfig } from '../types/simulator';

/** Identificador base del simulador: deriva STORAGE_PREFIX, la caché del SW i la BD. */
const SIMULATOR_ID = 'sanitat-sim-template';

/** Claus d'emmagatzematge local: es deriven de l'`id` del simulador. */
export const STORAGE_PREFIX = SIMULATOR_ID;

export const simulatorConfig: SimulatorConfig = {
  id: SIMULATOR_ID,
  name: 'Sanitat-SIM Template',
  shortName: 'Sanitat-SIM',
  version: '2.1.0',
  cycle: 'Cicle formatiu d’exemple de la família sanitària',
  cycleCode: 'SIM-EXEMPLE',
  legalFramework:
    'LO 3/2022, de 31 de març, d’ordenació i integració de la Formació Professional',
  normativeReference:
    'RD 659/2023, de 18 de juliol, pel qual es desplega l’ordenació del Sistema de Formació Professional',
  dataReferenceDate: '2026-12-01',
  repoUrl: 'https://github.com/jmonta23-okf/sanitat-sim-template',
  demoUrl: 'https://sanitat-sim-template.jmonta23.workers.dev',
  okfNodeId: '<CICLE>-SIM-01',
  modules: [
    {
      id: 'inici',
      label: 'Inici del torn',
      description:
        'Pantalla d’inici orientadora: què treballaràs en aquest torn, següent pas recomanat i activitats amb el seu objectiu i temps estimat.',
      route: '/inici',
      allowedRoles: ['student_year1', 'student_year2'],
      raTags: [],
    },
    {
      id: 'demo',
      label: 'Activitat d’exemple',
      description:
        'Mòdul mínim per provar el flux complet: acció de l’alumne, registre local, resum i exportació.',
      route: '/demo',
      allowedRoles: ['student_year1', 'student_year2'],
      raTags: ['RA1'],
    },
    {
      id: 'audit-ai',
      label: 'Audita la IA (exemple)',
      description:
        'Motor genèric per auditar respostes plausibles d’una IA: marcar afirmacions falses, evitar falsos positius, classificar l’error i contrastar amb fonts oficials.',
      route: '/audita-la-ia',
      allowedRoles: ['student_year1', 'student_year2'],
      raTags: ['RA1'],
    },
    {
      id: 'missions',
      label: 'Missions del torn',
      description:
        'MissionRunner: cinc mecàniques interactives en JSON (diàleg, seqüència, classificació, inspecció i comprovació numèrica) amb Informe de Torn.',
      route: '/missions',
      allowedRoles: ['student_year1', 'student_year2'],
      raTags: ['RA1', 'RA2'],
    },
    {
      id: 'debrief',
      label: 'Resum i exportació',
      description:
        'Resum de les evidències de l’alumne, reflexió metacognitiva i exportació del JSON pseudonimitzat.',
      route: '/resum',
      allowedRoles: ['student_year1', 'student_year2'],
      raTags: ['RA1'],
    },
    {
      id: 'teacher',
      label: 'Panell docent',
      description:
        'Importació dels JSON/CSV de l’alumnat, KPIs de classe, mapa local àlies↔NIA i exportació agregada.',
      route: '/teacher',
      allowedRoles: ['teacher'],
      raTags: [],
    },
  ],
  glossaryTerms: [...contentGlossary],
  sampleReferences: [...contentReferences],
  defaultTeacherPinFallback: '1234',
  curriculumFramework: 'LOE',
  theme: {
    preset: 'clinical-blue',
    workplaceName: 'Unitat Clínica',
    shiftLabel: 'Torn de matí',
  },
};
