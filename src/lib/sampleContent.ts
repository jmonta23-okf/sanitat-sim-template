/**
 * sampleContent.ts — procedència de les dades d'exemple de la plantilla.
 *
 * Les referències d'exemple encara no han estat revisades per una persona:
 * la procedència és `unverified` (només `generated`), de manera que la
 * interfície mostra «⏳ Pendent de revisió docent».
 */

import { simulatorConfig } from '../config/simulatorConfig';
import { unverifiedProvenance, type OkfProvenance } from './okfGovernance';

/** Procedència de les referències d'exemple (pendent de revisió docent). */
export const templateReferenceProvenance: OkfProvenance = unverifiedProvenance(
  simulatorConfig.sampleReferences
);
