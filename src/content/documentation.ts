/**
 * documentation.ts — continguts de les 4 pestanyes de documentació
 * (guia ràpida, manual de l'estudiant, guia docent i glossari).
 * Llenguatge clar per a l'alumnat: el detall normatiu viu a NOTICE.md i docs/.
 */

import { simulatorConfig } from '../config/simulatorConfig';
import type { DocBlock, DocTab } from '../components/shared/DocumentationModal';

export const defaultDocumentationTabs: readonly DocTab[] = [
  {
    id: 'guia',
    title: 'Guia ràpida',
    subtitle: 'Com funciona el simulador en tres minuts',
    blocks: [
      {
        heading: 'Què és aquest simulador',
        paragraphs: [
          `${simulatorConfig.name} és un simulador web local per practicar continguts del cicle ${simulatorConfig.cycleCode}. Funciona sense connexió i no envia dades a cap servidor.`,
          'Cada mòdul registra les accions reals de l’alumnat com a evidències: el resum final i les insígnies surten d’aquestes evidències, no de clics ornamentals.',
        ],
      },
      {
        heading: 'Flux de treball',
        bullets: [
          'Entra amb un codi o àlies d’alumne (A01, A02…), mai amb el nom real ni el DNI.',
          'Fes l’activitat del mòdul: cada acció queda registrada localment (IndexedDB).',
          'Obre el resum, escriu la reflexió metacognitiva i exporta el JSON pseudonimitzat (amb el codi/àlies).',
          'El docent importa els JSON/CSV al panell docent, que valida amb zod i deduplica.',
        ],
      },
    ],
  },
  {
    id: 'manual',
    title: 'Manual de l’estudiant',
    subtitle: 'Ús diari, privadesa i resolució de problemes',
    blocks: [
      {
        heading: 'Privadesa de les dades',
        paragraphs: [
          'Tot es guarda al navegador: la base de dades local (IndexedDB), el perfil d’alumne i la reflexió. L’exportació és pseudonimitzada per defecte (només codi/àlies); si el docent relaciona el codi amb un NIA, deixa de ser anònima i passa a ser dada personal identificativa.',
          'Si necessites esborrar dades, fes servir el botó «Pànic RGPD»: demana escriure ESBORRAR. Des de la vista d’alumne esborra només les teves dades (accions, reflexió, intents i perfil) sense tocar els casos personalitzats del docent ni el paquet de l’aula; l’esborrat total del navegador (IndexedDB, localStorage i sessionStorage) és només per al docent, des del seu panell. La còpia offline de l’aplicació es conserva perquè puguis continuar treballant sense xarxa.',
        ],
      },
      {
        heading: 'Si alguna cosa no va',
        bullets: [
          'Si no apareix la versió nova, usa el botó «Actualitza» de l’avís inferior.',
          'Si has canviat de codi d’alumne, les evidències anteriors queden associades al codi antic.',
          'El PIN docent és només un bloqueig d’UX: no protegeix dades sensibles.',
        ],
      },
    ],
  },
  {
    id: 'docent',
    title: 'Guia docent',
    subtitle: 'Panell docent, avaluació i RGPD',
    blocks: [
      {
        heading: 'Panell docent',
        paragraphs: [
          'El panell importa fitxers .json (un per alumne) i .csv d’accions. Cada fitxer es valida amb zod, s’informa dels errors de format i els payloads del mateix codi es fusionen deduplicant logs idèntics i avisant de col·lisions.',
          'Els KPIs de precisió i errors només compten els intents avaluables: els esdeveniments de sistema (completar un mòdul o reiniciar una activitat) no alteren el percentatge. El temps mitjà només es calcula amb registres que informin durationMs; si cap no en porta, es mostra «—».',
        ],
      },
      {
        heading: 'Avaluació per evidències',
        bullets: [
          'Les evidències surten dels registres reals de l’alumnat (intents, errors, durada i reintents).',
          'Les insígnies són formatives i orientatives: no substitueixen l’avaluació del docent.',
          'El mapa àlies↔NIA és opcional i local del docent; no s’exporta mai amb els payloads de l’alumnat. El CSV agregat surt SENSE columna NIA per defecte; si el docent l’activa expressament, el CSV passa a contenir dada personal identificativa.',
          'Els casos personalitzats importats queden pendents de revisió docent fins que el docent titular els valida.',
        ],
      },
    ],
  },
  {
    id: 'glossari',
    title: 'Glossari',
    subtitle: 'Termes clau del simulador',
    kind: 'glossary',
  },
];

export type { DocBlock };
