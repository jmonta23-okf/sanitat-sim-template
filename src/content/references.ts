/**
 * references.ts — referències oficials d'exemple del cicle.
 *
 * Els continguts del simulador viuen a `src/content/`. El docent
 * desenvolupador els substitueix pels del seu cicle sense tocar la resta
 * del codi. Els ids són els que es fan servir a `cases.ts` i als JSON
 * importats (`referenceIds`).
 */

import type { OfficialReference } from '../config/simulatorConfig';

export const contentReferences: readonly OfficialReference[] = [
  {
    id: 'rgpd',
    title: 'Reglament (UE) 2016/679 (RGPD)',
    publisher: 'Diari Oficial de la Unió Europea',
    year: '2016',
    url: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj',
    note: 'Art. 5: principis de licitud, minimització i seguretat de les dades.',
  },
  {
    id: 'lopdgdd',
    title:
      'Llei Orgànica 3/2018, de Protecció de Dades Personals i garantia dels drets digitals',
    publisher: 'Boletín Oficial del Estado',
    year: '2018',
    url: 'https://www.boe.es/eli/es/lo/2018/12/05/3',
    note: 'Art. 11: difusió de dades personals.',
  },
];
