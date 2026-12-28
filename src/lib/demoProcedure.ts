/**
 * demoProcedure.ts — mini-activitat procedimental d'exemple (4 passos).
 *
 * Protocol d'actuació en detectar una possible bretxa de dades personals
 * (RGPD art. 5.1.f i art. 33; LOPDGDD art. 5).
 */

export interface ProcedureStep {
  id: string;
  label: string;
  description: string;
}

/** Ordre correcte dels passos. */
export const BREACH_ORDER: readonly string[] = ['contain', 'register', 'notify', 'document'];

/** Passos mostrats en ordre barrejat (perquè l'alumnat els ordeni). */
export const BREACH_STEPS: readonly ProcedureStep[] = [
  {
    id: 'notify',
    label: '3 · Notificar direcció i el DPD del centre',
    description: 'Avisar la direcció i el delegat de protecció de dades per valorar el risc.',
  },
  {
    id: 'document',
    label: '4 · Documentar mesures i tancar l’incident',
    description: 'Registrar la causa, les mesures preses i la valoració final.',
  },
  {
    id: 'contain',
    label: '1 · Contenir i aturar la difusió',
    description: 'Retirar l’accés o el suport afectat i evitar que les dades segueixin exposades.',
  },
  {
    id: 'register',
    label: '2 · Registrar hora, abast i dades afectades',
    description: 'Anotar quan s’ha detectat, què ha passat i a qui afecta.',
  },
];

export interface ProcedureEvaluation {
  correct: boolean;
  /** Nombre de passos en la posició correcta. */
  positionHits: number;
  message: string;
}

/** Avalua l'ordre triat per l'alumnat (funció pura). */
export function evaluateProcedure(selected: readonly string[]): ProcedureEvaluation {
  if (selected.length !== BREACH_ORDER.length) {
    return {
      correct: false,
      positionHits: 0,
      message: `Cal ordenar els ${BREACH_ORDER.length} passos abans de comprovar.`,
    };
  }
  let positionHits = 0;
  for (let i = 0; i < BREACH_ORDER.length; i += 1) {
    if (selected[i] === BREACH_ORDER[i]) positionHits += 1;
  }
  const correct = positionHits === BREACH_ORDER.length;
  return {
    correct,
    positionHits,
    message: correct
      ? 'Ordre correcte: primer es conté la difusió, després es registra, es notifica i es documenta.'
      : `Ordre incorrecte (${positionHits}/${BREACH_ORDER.length} passos a lloc). Primer cal contenir la difusió i després registrar, notificar i documentar.`,
  };
}
