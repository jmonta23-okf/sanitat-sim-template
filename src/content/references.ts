/**
 * references.ts — referències oficials d'exemple del cicle.
 *
 * Els continguts del simulador viuen a `src/content/`. El docent
 * desenvolupador els substitueix pels del seu cicle sense tocar la resta
 * del codi. Els ids són els que es fan servir a `cases.ts` i als JSON
 * importats (`referenceIds`).
 *
 * Els títols i les URLs coincideixen literalment amb el BOE/DOUE:
 *  · DOUE-L-2016-80807 (RGPD, DOUE L 119, 4.5.2016)
 *  · BOE-A-2018-16673 (LOPDGDD, BOE núm. 294, 6.12.2018)
 *  · BOE-A-2002-22188 (Llei 41/2002, BOE núm. 274, 15.11.2002)
 */

import type { OfficialReference } from '../types/simulator';

export const contentReferences: readonly OfficialReference[] = [
  {
    id: 'rgpd',
    title:
      'Reglamento (UE) 2016/679 del Parlamento Europeo y del Consejo, de 27 de abril de 2016, relativo a la protección de las personas físicas en lo que respecta al tratamiento de datos personales y a la libre circulación de estos datos y por el que se deroga la Directiva 95/46/CE (Reglamento general de protección de datos)',
    publisher: 'Boletín Oficial del Estado (DOUE L 119, 4.5.2016)',
    year: '2016',
    url: 'https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807',
    note: 'Art. 4.5: definició de pseudonimització; art. 5.1.a, 5.1.c, 5.1.e i 5.1.f: licitud, minimització, limitació del termini de conservació i integritat i confidencialitat; art. 6: licitud del tractament; art. 33: notificació de bretxes de seguretat.',
  },
  {
    id: 'llei-41-2002',
    title:
      'Ley 41/2002, de 14 de noviembre, básica reguladora de la autonomía del paciente y de derechos y obligaciones en materia de información y documentación clínica',
    publisher: 'Boletín Oficial del Estado',
    year: '2002',
    url: 'https://www.boe.es/buscar/act.php?id=BOE-A-2002-22188',
    note: 'Arts. 2, 5, 7 i 17: autonomia de la persona pacient, informació clínica, deure de custòdia i confidencialitat i conservació de la documentació clínica.',
  },
  {
    id: 'lopdgdd',
    title:
      'Ley Orgánica 3/2018, de 5 de diciembre, de Protección de Datos Personales y garantía de los derechos digitales',
    publisher: 'Boletín Oficial del Estado',
    year: '2018',
    url: 'https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673#a5',
    note: 'Art. 5: Deber de confidencialidad.',
  },
];
