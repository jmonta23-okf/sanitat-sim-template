/**
 * glossary.ts — glossari d'exemple del cicle (3 termes mínims).
 * Substitueix-lo pel glossari del teu cicle.
 */

import type { GlossaryTerm } from '../config/simulatorConfig';

export const contentGlossary: readonly GlossaryTerm[] = [
  {
    ca: 'RGPD',
    es: 'RGPD',
    en: 'GDPR',
    definition:
      'Reglament (UE) 2016/679, relatiu a la protecció de les persones físiques pel que fa al tractament de dades personals. Fixa els principis de licitud, minimització i seguretat que també s’apliquen a les dades d’aula.',
  },
  {
    ca: 'RA (resultat d’aprenentatge)',
    es: 'RA (resultado de aprendizaje)',
    en: 'Learning outcome',
    definition:
      'Enunciat que descriu què ha de saber fer l’alumnat en acabar un mòdul. És la referència de la programació i de l’avaluació competencial.',
  },
  {
    ca: 'CA (criteri d’avaluació)',
    es: 'CA (criterio de evaluación)',
    en: 'Assessment criterion',
    definition:
      'Concreció observable del resultat d’aprenentatge: indica com s’ha de demostrar l’assoliment i amb quins indicis es pot valorar.',
  },
];
