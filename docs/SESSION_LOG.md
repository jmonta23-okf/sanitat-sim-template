# SESSION_LOG — Sanitat-SIM Template

Registre de les sessions de treball del repositori. Cada entrada indica què s'ha
fet, què s'ha verificat i què queda obert.

---

## Sessió 1 · 2026-12-28 · Creació de la plantilla base (v1.0.0)

**Objectiu:** destil·lar en un mini-repositori net i zero-domini la capa comuna ja
provada dels simuladors sanitaris del centre (sessió, rols, RGPD, exportació zod,
panell docent, documentació accessible, PWA) i deixar una pàgina d'exemple que
permeti provar el flux sencer.

### Què s'ha creat

- **Stack:** React 19, Vite 8, TypeScript ~6.0, Tailwind CSS 4 (`@tailwindcss/vite`), Dexie 4, Zustand 5, Zod 4, Recharts, lucide-react, Vitest 5, ESLint 10. Sense `react-hook-form`, sense `three`, sense bindings de plataforma a `dependencies`.
- **`src/config/simulatorConfig.ts`:** fitxer únic d'adaptació (`id`, `name`, `version`, `cycle`, `cycleCode`, marc legal, `okfNodeId` `<CICLE>-SIM-01`, `modules[]`, `glossaryTerms` amb 3 termes, `sampleReferences` amb 2 fonts oficials, `defaultTeacherPinFallback`).
- **Sessió i rols:** `useAuthStore` (alumne a `localStorage`; sessió docent separada a `sessionStorage`), `RoleSelectorModal` (codi/àlies `A01…`, rebuig d'espais i DNI/NIE, avís de no posar el nom real; PIN docent amb avís que és bloqueig d'UX), `RequireRole`.
- **RGPD:** `panicRgpd.ts` + `PanicRgpdButton` (2 passos, escriure `ESBORRAR`), `exportSchema.ts` (zod v1, anonimització per defecte, `dedupeLogs`, CSV agregat amb BOM + `;` + coma decimal), `reflection.ts`, `DataSensitivityWarning`, `db.ts` (Dexie v1: `actionLogs`, `aliasToNiaMap`).
- **Docent i pedagogia:** `TeacherDashboard` (importació múltiple `.json`/`.csv`, validació zod, dedupe, KPIs, Recharts, `<details>` de reflexions, mapa opcional àlies↔NIA amb CSV SAGA `NIA;ALIAS`, export CSV agregat), `StudentDebrief` (resum, reflexió ≤ 1.000 caràcters, export anonimitzat), `DocumentationModal` (4 pestanyes configurables + glossari cercable NFD), `ReferenceList`, `PwaNotice`, `useDialogA11y`, `:focus-visible` global, `evidence.ts` i `badges.ts`.
- **Exemple:** `src/modules/demo/DemoActivity.tsx` (acció → Dexie → `StudentDebrief` → export → `TeacherDashboard`).
- **Tests base:** `panicRgpd`, `exportSchema`, `glossarySearch`, `evidenceAndBadges`, `configIntegrity` (0 restes d'altres simuladors, dominis, IPs internes o Google Fonts).
- **Documentació i CI:** `README.md` (5 passos), `CONTRIBUTING.md`, `AGENTS.md`, `NOTICE.md` (art. 50 RIA, RGPD, art. 32 TRLPI), `LICENSE` (GPL-3.0), `LICENSE-CONTENT.md` (CC BY-SA 4.0), `docs/OKF_NODE_TEMPLATE.md` (node OKF + matriu de 5 criteris), `docs/SESSION_LOG.md`, plantilles d'issue i workflow CI (Node 22, `contents: read`).

### Verificacions

- `npx tsc -b` → 0 errors.
- `npm run lint` → 0 errors i 0 warnings.
- `npm test` → tots els tests en verd.
- `npm run build` → `dist/` < 1 MB amb `dist/sw.js` generat per `sanitatSimServiceWorker()`.

### Oberts / següents passos

- Publicar la demo a Cloudflare Workers (canviar `"name"` a `wrangler.jsonc`).
- Substituir `DemoActivity` pel primer mòdul real en el simulador derivat.
- Auditoria formal d'accessibilitat (axe/Lighthouse) pendent.

---

## Sessió 2 · 2026-12-28 · Sprint v1.1.0 — retroport OKF v0.3, MIAE v2.1, Flashcards/Anki, Factor Montse i motor «Audita la IA»

**Objectiu:** retroportar a la plantilla les peces genèriques del sprint v1.1.0 sense arrossegar
cap domini específic (ni restes de cap simulador derivat).

### Què s’ha creat

- **Governança OKF v0.3** (`src/lib/okfGovernance.ts`, `src/components/shared/TrustBadge.tsx`,
  `src/lib/sampleContent.ts`): `OkfProvenance` (`generated`, `verified`, `staleAfter`, `sources`),
  `trustStatus()` (`human-reviewed` només amb prefix `human:` / `machine-confirmed` / `stale` /
  `unverified`), `validateProvenance()`, `auditProvenance()` (per defecte
  `process:template-init`) i `importPendingProvenance()`. Connectat a les referències d’exemple i
  al cas d’exemple d’«Audita la IA».
- **Bundle OKF**: `index.md` (`okf_version: "0.3"`), `docs/adr/0001-zero-ia-runtime.md`,
  `0002-marc-curricular-configurable.md` (LOE ↔ LOGSE via `curriculumFramework`) i
  `0003-offline-pwa-wrangler.md`. `NOTICE.md`, `LicenseFooter.tsx` i `docs/OKF_NODE_TEMPLATE.md`
  amb **MIAE v2.1** (Nivell 4 dev / Nivell 0 alumne) i els camps `okf_trust`/`stale_after`.
- **Flashcards + Anki**: `src/lib/glossaryAnki.ts` (TSV 2 columnes + BOM UTF-8, nom
  `<simulatorConfig.id>-glossari-anki.tsv`) i commutador Llista/Targetes amb «Encara no la sé» al
  `DocumentationModal`.
- **Motor «Audita la IA» genèric**: `src/lib/aiAuditEngine.ts` (avaluació pura, categories,
  falsos positius, Línia Vermella, sessió) + `src/components/shared/AuditAiStation.tsx` amb **1 cas
  d’exemple** substituïble, `TrustBadge`, `ReferenceList` i `logAction` a Dexie.
- **Factor Montse genèric**: `customCasesSchema.ts` (zod, força `process:teacher-import-pending`
  fins i tot si el JSON diu `human:`), `customCasesStore.ts` (clau localStorage amb
  `simulatorConfig.id`), bloc «Casos personalitzats» al `TeacherDashboard` amb
  `DataSensitivityWarning`, i `docs/PAQUET_LLM_CASOS.md` agnòstic de cicle.
- **Tests**: `okfGovernance.test.ts`, `customCases.test.ts`, `glossaryAnki.test.ts`,
  `aiAuditEngine.test.ts`; `configIntegrity.test.ts` ampliat amb **0 restes** de `TCAI`, `FARMA`,
  `ODONTO`, `SIS-DAS`, normativa LOGSE específica, `Odontograma`, `Spaulding`, `xtec`, `192.168.`
  i `fonts.googleapis.com`.

### Verificacions

- `npx tsc -b` → 0 errors.
- `npm run lint` → 0 errors i 0 warnings.
- `npm test` → 9 fitxers / 100 tests en verd.
- `npm run build` → `dist/` < 1 MB, `dist/sw.js` regenerat.
- Versió **1.1.0** a `package.json`, `package-lock.json`, `simulatorConfig.ts` i aquest registre.

### Oberts / següents passos

- Substituir el cas d’exemple d’«Audita la IA» i el glossari pels del cicle nou.
- Revisió docent de les referències d’exemple per passar de `machine-confirmed` a `human-reviewed`.

---

## Sessió 3 · 2026-12-28 · Sprint v1.2.0 (fases 0, 1 i 2) — plantilla real, avaluació fiable, offline/CSV segurs

**Objectiu:** fer la plantilla realment reutilitzable, separar continguts de configuració, corregir la
credibilitat documental i blindar l’avaluació, l’offline i l’exportació CSV.

### Què s’ha fet

- **Fase 0 · credibilitat**: `importPendingProvenance()` deixa `verified: undefined` (els casos
  importats es mostren «⏳ Pendent de revisió docent», mai «Revisió automàtica»); nou
  `unverifiedProvenance()`; `auditProvenance()` només per a comprovacions deterministes reals.
  Cas d’exemple coherent (dades de l’alumnat) amb **RGPD art. 5** i **LOPDGDD art. 11** i procedència
  `unverified`. `NOTICE.md` amb el **Reglament (UE) 2026/1744** (Digital Omnibus on AI):
  Annex III (educació) ajornat al 2/12/2027; art. 5, 4 i 50 ja vigents. `README.md` i `AGENTS.md`
  nets: dos perfils (docent desenvolupador vs company docent), sense rutes privades ni afirmacions
  exagerades.
- **Fase 1 · plantilla real**: `src/content/` amb `cases.ts`, `glossary.ts`, `references.ts` i
  `documentation.ts`; `simulatorConfig.ts` només configuració + `validateSimulatorConfig()` /
  `curriculumLabelsFor()`. `configIntegrity.test.ts` reescrit amb invariants genèrics i test de
  configuració derivada fictícia (`tes-sim`, `TES`, LOGSE, PIN propi).
- **Fase 2 · avaluació fiable i seguretat**: `analytics.ts` (`graded_attempt` vs `system_event`,
  fallback per a imports antics), `actionLogger.ts` (durada mínima 1 ms), `attemptStore.ts`
  (intents i Línies Vermelles persistents per alumne+cas, `isRetry`), insígnies per `caseId`
  diferents i bloquejades per Línies Vermelles, `panicRgpd` preserva l’app-shell del Service
  Worker, `PwaNotice` no recarrega a la primera visita, `csvCell` neutralitza fórmules i
  `buildAggregatedCsv` resol la columna **NIA** des del mapa àlies↔NIA.
- **Tests**: nou `classroomWorkflow.test.ts` (recorregut d’aula de punta a punta); total 10 fitxers / 115 tests.

### Part 2 (fase 3) · circuit docent complet i derivat al CI

- **Revisió humana real**: botó **«He revisat aquest cas»** al panell docent (identificador/inicials
  opcionals, per defecte `docent`) → `verified: { by: 'human:<id>', at }` → TrustBadge «✓ Validat
  docent»; re-importar el cas el torna a `unverified`.
- **`ClassroomPackV1Schema`** a `customCasesSchema.ts`: exportació del paquet d'aula des del panell
  docent (tots o només revisats, amb avís si hi ha pendents) i càrrega per l'alumne **sense PIN**
  des de la pantalla d'activitats (`classroomPackStore.ts`, etiqueta del paquet i estat de revisió).
  Signatures de revisió invàlides es degraden a pendent amb avís.
- **`scripts/verify-derivative.mjs`** + `npm run verify:derivative` + pas al CI: copia el projecte a
  un temporal, hi instal·la un derivat fictici (`tes-pilot`, `TES`, `LOE`, PIN `9876`, nous mòduls,
  glossari, referències, cas i documentació) i hi executa `tsc -b`, `vitest run` i `vite build`.
- **Tests**: `classroomWorkflow.test.ts` ampliat amb el circuit complet Docent ↔ Alumne (import →
  revisió → paquet → alumne; Línia Vermella persistent + reintent 50 %; exportació → CSV amb NIA i
  `=CMD` neutralitzat) i tests despentinats de continguts del cicle concret.
- **Docs**: `README.md` i `docs/PAQUET_LLM_CASOS.md` amb el circuit de 3 passos.

### Verificacions

- `npx tsc -b` → 0 errors.
- `npm run lint` → 0 errors i 0 warnings.
- `npm test` → 10 fitxers / 121 tests en verd.
- `npm run build` → OK (`dist/` < 1 MB, `dist/sw.js` regenerat).
- `npm run verify:derivative` → 100 % en verd (tsc + tests + build del derivat `tes-pilot`).
