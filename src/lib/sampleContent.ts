/**
 * sampleContent.ts — procedència OKF v0.3 de les dades d'exemple de la plantilla.
 * Substitueix-la pels casos i referències reals del teu cicle.
 */

import { simulatorConfig } from '../config/simulatorConfig';
import { auditProvenance, type OkfProvenance } from './okfGovernance';

/** Procedència de les referències d'exemple (verificació automàtica inicial). */
export const templateReferenceProvenance: OkfProvenance = auditProvenance(
  simulatorConfig.sampleReferences
);
