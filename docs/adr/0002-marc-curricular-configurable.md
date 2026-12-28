# ADR 0002 · Marc curricular configurable (LOE o LOGSE)

- **Estat:** acceptat
- **Data:** 2026-12-28
- **Context:** Sanitat-SIM Template (v1.1.0)

## Context

La mateixa capa comuna ha de servir per a cicles amb marcs curriculars diferents:

- **LOE**: `MP` (mòdul professional), `RA` (resultat d’aprenentatge), `CA` (criteri d’avaluació).
- **LOGSE**: `Crèdits`, `OT` (objectius terminals), `IA` (indicadors d’assoliment).

La resta de la plantilla (sessions, rols, RGPD, exportació, panell docent, motor d’auditoria) no
depèn d’aquestes sigles.

## Decisió

- `src/config/simulatorConfig.ts` té el camp **`curriculumFramework: 'LOE' | 'LOGSE'`** (per defecte
  `'LOE'`).
- Les etiquetes es resolen amb `curriculumLabels()`, que retorna `{ unit, outcome, criteria }`:
  - `LOE` → `Mòdul / RA / CA`
  - `LOGSE` → `Crèdit / OT / IA`
  El `LicenseFooter` les mostra i els mòduls continuen etiquetant els seus `raTags` amb la sigla
  del marc triat (p. ex. `['RA1']` o `['OT1']`).
- Els textos de la UI eviten sigles fixes quan no calen; els continguts de cada cicle s’adapten al
  fitxer de configuració i a les dades dels mòduls.

## Com canviar de marc

1. Edita `simulatorConfig.ts`: `curriculumFramework: 'LOGSE'`, `cycle`, `cycleCode`,
   `legalFramework`, `normativeReference` i els `raTags` dels mòduls (`OT1`, `IA1`…).
2. Substitueix el glossari i les referències d’exemple pels del cicle.
3. Actualitza el node OKF (`docs/OKF_NODE_TEMPLATE.md`) i la documentació.

## Conseqüències

- Un sol codi base serveix per a LOE i LOGSE sense duplicar capa comuna.
- El test `configIntegrity.test.ts` valida que el marc sigui un dels dos i que les etiquetes
  existeixin.
