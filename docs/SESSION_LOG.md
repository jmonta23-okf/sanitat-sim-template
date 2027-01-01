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


---

## Sessió 5 · 2026-12-28 · Sprint A (v1.2.1) — rigor legal, SW Cloudflare, revisió fiable, pseudonimització i pànic separat

**Objectiu:** corregir les mancances crítiques de la plantilla abans del Sprint B (Playwright i mòduls dinàmics).

### Què s’ha fet

- **Cas d’exemple i cites** (`src/content/cases.ts`, `references.ts`): eliminada la cita falsa de
  l’art. 11 LOPDGDD; el cas nou contrasta **RGPD art. 5.1.a, 5.1.c, 5.1.f i art. 6** amb
  **LOPDGDD (LO 3/2018) art. 5** (*Deber de confidencialidad*, BOE-A-2018-16673#a5) i el RGPD amb la
  URL i el títol literals del BOE (DOUE-L-2016-80807). Procedència honesta: `unverified`.
- **Service Worker** (`src/lib/swSource.ts`, `vite.config.ts`): precache de `'/'` i mai
  `'/index.html'`; el fallback de navegació fa servir `caches.match('/')` i refà les respostes amb
  `redirected === true` (`new Response(...)`) per evitar ERR_FAILED darrere Cloudflare.
- **Revisió humana real** (`TeacherDashboard`, `customCasesSchema.ts`, `TrustBadge.tsx`):
  vista desplegable amb escenari, afirmacions, falses, explicacions i fonts; el botó «He revisat
  aquest cas» és dins del detall. Fonts pròpies del docent (`sources: [{ label, organism, citation,
  url? }]`) amb `referenceIds` opcional. Revisions d’un `ClassroomPack` extern → estat
  **`declared-in-pack`** («📄 Revisió declarada al fitxer»), mai «Validat docent».
- **Pseudonimització honesta**: substitució d’«anonimitzat» per «pseudonimitzat (codi/àlies)» a UI,
  exportació i docs; el CSV agregat surt **sense NIA per defecte** i la columna NIA és opt-in
  (dada personal identificativa).
- **PIN docent**: avís vermell/ambre a `RoleSelectorModal` i `TeacherDashboard` si s’usa el PIN
  d’exemple (`VITE_TEACHER_PIN` no definit).
- **Pànic RGPD separat**: alumne → només les seves dades (`executeStudentPanic`); esborrat total del
  navegador (`executePanicRgpd`) només dins el panell docent. Sempre es preserva la caché app-shell.
- **UI sense sigles internes**: `LicenseFooter` en llenguatge clar («desenvolupat amb suport d’IA
  sota supervisió humana» i «sense IA en execució»); les sigles OIA/MIAE/OKF queden a `NOTICE.md`,
  `docs/` i el modal.
- **Documentació**: `NOTICE.md` (Pànic, `unverified`, citació completa de les *Orientacions* 2026,
  CC BY 4.0), `README.md`, `index.md` (v1.2.1), `docs/PAQUET_LLM_CASOS.md` i `AGENTS.md` alineats
  amb el codi; honestedat sobre `modules[]` (Sprint B) i `curriculumFramework` (etiquetes).
- **Tests nous**: `contentLegal.test.ts`, `serviceWorker.test.ts`, fonts pròpies i
  `declared-in-pack` a `customCases.test.ts`, pànic alumne vs global a `panicRgpd.test.ts`, i
  comprovació de UI sense sigles a `configIntegrity.test.ts`.

### Verificacions

- `npx tsc -b` → 0 errors.
- `npm run lint` → 0 errors i 0 warnings.
- `npm test` → 12 fitxers / 142 tests en verd.
- `npm run build` → OK (`dist/` < 1 MB, `dist/sw.js` precacheja `'/'` i no `'/index.html'`).
- Versió **1.2.1** a `package.json`, `package-lock.json`, `simulatorConfig.ts`, `index.md`.


---

## Sessió 6 · 2026-12-28 · Sprint B (v1.3.0) — bugs funcionals, `modules[]` real, AA i Playwright

**Objectiu:** tancar els 8 bugs funcionals detectats, fer real la navegació des de `modules[]`,
complir WCAG 2.1 AA bàsic i afegir Playwright E2E al CI.

### Què s'ha fet

- **Bugs funcionals:** precisió `—` amb 0 intents (`exportSchema.ts`); fusió de col·lisions de
  fitxers del mateix codi amb `origin` i avís visible (`mergePayloads` + `TeacherDashboard`);
  parser CSV RFC-4180 quote-aware (`parseCsvRows`) usat per `parseCsvLogs` i pel CSV SAGA;
  pseudonimització estricta (`studentCode.ts`, `sanitizeStudentId`); insígnies amb llindar
  `Math.min(3, availableCases)` + 2 casos d'exemple nous de privadesa (3 en total, totes les
  insígnies assolibles); progrés d'«Audita la IA» persistent (`auditProgress.ts`); Línia Vermella
  estricta (`isCaseResolved`: només 100 % resol un cas amb LV activa); sessions del docent a
  `sessionStorage` (`teacherSessions.ts`); `defaultStudentPanicEnv` neteja també el progrés
  d'auditoria i **conserva** el `classroom-pack` (botó propi «Neteja el paquet carregat»).
- **Tipus i helpers:** `src/types/simulator.ts`, `src/lib/curriculum.ts`; `simulatorConfig.ts` queda
  com a dades pures (els derivats ja no dupliquen tipus ni lògica).
- **Navegació dinàmica i demo real:** `App.tsx` genera nav/rutes/rols/títol des de `modules[]`
  (mòdul `debrief` afegit); `DemoActivity` és una activitat procedimental de 4 passos (*bretxa de
  dades*) amb durada real, feedback, `attemptStore` i `curriculumTags`; `actionLogger` adjunta els
  `raTags` del mòdul; el panell docent mostra el desglossament per etiqueta i el CSV inclou
  `Etiquetes`.
- **Accessibilitat AA:** `text-[10px]`/`text-[11px]` → `text-xs`; `text-slate-400` →
  `text-slate-600`; focus trap real (`Tab`/`Shift+Tab`) a `useDialogA11y`.
- **Playwright E2E:** `@playwright/test` (devDependency), `playwright.config.ts`,
  `scripts/serve-dist.mjs` (simula `308 /index.html → /`), `tests/e2e/classroom.spec.ts` (primera
  visita sense autorecàrrega del SW, pseudonimització estricta, flux complet docent→alumne amb
  fonts pròpies, Línia Vermella persistent, CSV segur, Pànic alumne en offline sense ERR_FAILED);
  `vitest.config.ts` exclou `tests/e2e`; pas nou al CI.
- **Tests nous:** `contentLegal`, `serviceWorker`, `studentCode`, `sprintBHelpers` i ampliacions a
  `exportSchema`, `evidenceAndBadges`, `classroomWorkflow`.

### Verificacions

- `npx tsc -b` → 0 errors.
- `npm run lint` → 0 errors i 0 warnings.
- `npm test` → 14 fitxers / 160 tests en verd.
- `npm run build` → OK (`dist/` < 1 MB).
- `npm run verify:derivative` → OK.
- `npm run test:e2e` → 3 tests en verd amb Chromium local
  (`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH (binari de Chromium local)`).
- Versió **1.3.0** a `package.json`, `package-lock.json`, `simulatorConfig.ts`, `index.md`.


---

## Sessió 7 · 2026-12-29 · Decisions humanes post-Sprint B (v1.3.1)

**Objectiu:** aplicar les 5 decisions confirmades per Josep i tancar les verificacions
abans de fusionar/pujar.

### Què s'ha fet

- **`DemoActivity`:** el botó «Marca el mòdul com a completat» queda desactivat fins que
  `evaluation?.correct === true` (també al guard de `markComplete`).
- **`AuditAiStation`:** l'alumnat només veu `SAMPLE_AI_AUDIT_CASES + packCases`; els
  esborranys locals del docent (`customCases`) ja no s'hi fusionen (només viatgen dins el
  `ClassroomPack` exportat).
- **`TeacherDashboard` + `customCasesStore`:** botons individuals «Retirar revisió»
  (`unreviewCustomCase`, torna a `unverified`) i «Esborrar cas» (`removeCustomCase`);
  `meanDurationMs` només amb `gradableLogs`; `exportAliasMap` amb `csvCell` (anti-fórmules).
- **`NOTICE.md`:** redacció exacta RIA + Reglament (UE) 2026/1744 amb les quatre fites:
  art. 4/5 2/02/2025 · art. 50 2/08/2026 · Annex III 2/12/2027 · Annex I 2/08/2028.
- **Icones PNG:** `public/icon-{192,512}.png` i `icon-maskable-{192,512}.png` generades
  amb `scripts/generate-icons.py` (Pillow, eina de desenvolupament; zero dependències de
  runtime); `manifest.json` i `index.html` actualitzats.
- **Governança i accessibilitat:** `validateProvenance` valida prefixos d'actor
  (`human:`/`process:`/`declared:`), `staleAfter` ≥ `generated.at` i fonts duplicades;
  `PanicRgpdButton` fa servir `useDialogA11y` (focus trap real `Tab`/`Shift+Tab` + Escape +
  retorn del focus); contrast AA al modal fosc de Documentació (`text-slate-300/400`,
  `placeholder-slate-400`).
- **Tests:** +2 tests (`unreview`/`remove` del magatzem i `validateProvenance` estricte);
  E2E ampliat amb el guard de «Completat», «Retirar revisió» i «Esborrar cas».

### Verificacions

- `npx tsc -b` → 0 errors.
- `npm run lint` → 0 errors / 0 warnings.
- `npm test` → 14 fitxers / 162 tests en verd.
- `npm run build` → OK (`dist/` 1.019.759 bytes = 0,97 MB; `sw.js` `a9378e9f5e86`, 14 fitxers precachejats).
- `npm run verify:derivative` → OK (157 tests al derivat `tes-pilot`).
- `npm run test:e2e` → 3 tests en verd amb Chromium local.
- Versió **1.3.1** a `package.json`, `package-lock.json`, `simulatorConfig.ts`, `index.md`.


---

## Sessió 8 · 2026-12-29 · Completament M2/M5/M7/M8/M9/M10/M11 (v1.3.1)

- **M2:** `validateProvenance` valida `verified.at` amb `isValidIsoTimestamp`; test amb el
  resultat real de `store.review()` → `[]`.
- **M5:** català corregit (`No pugis`, `no hi posis`, `als payloads`).
- **M7:** `RoleSelectorModal` botó tancar `hover:text-slate-900`; ticks de Recharts a 12 px.
- **M8:** `reflectionKey()` normalitza `trim().toUpperCase()` + test `'a01'` = `'A01'`.
- **M9:** `DemoActivity` llegeix `readReflection(studentId)` per a la insígnia de reflexió.
- **M10:** `parseCsvLogs` calcula `exportedAt` determinista (timestamp més recent dels logs);
  `mergePayloads` només marca col·lisió si `addedLogs > 0`; JSDoc de `'ANONIM'`.
- **M11:** documentació del Pànic (alumne vs global), «3 casos» a `cases.ts`/`aiAuditEngine.ts`,
  «pseudonimitzada» a `exportSchema.ts`/ADR 0003, `LICENSE-CONTENT.md` amb «versió vigent».

Verificacions: `tsc -b` 0 · lint 0/0 · Vitest 14 fitxers / 166 tests · build 0,97 MB ·
derivat OK (161 tests) · E2E 3/3.


---

## Sessió 9 · 2026-12-29 · Sprint v1.3.2 — P1/P2 de l'auditoria independent

- **P1.1 Pànic:** `defaultPanicEnv` propaga `errors` de `deleteIndexedDbSafe`/`clearCachesSafe` i
  llança en cas de fallada; `defaultStudentPanicEnv` esborra logs amb cerca insensible a
  majúscules; tests reals dels camins d'error.
- **P1.2 CSV:** `csvCell` neutralitza fórmules amb espais/salts inicials; `sanitizeAnkiCell` també.
- **P1.3 Codis:** `DNI_OR_NIE` admet `-`/`_`; es rebutgen 8–9 dígits (telèfons);
  `parseExportPayload` retorna avisos per codis sospitosos sense trencar `'ANONIM'`.
- **P1.4 Stores:** `readClassroomPack` revalida amb zod cas a cas i degrada qualsevol `human:`
  a `unverified`; `customCasesStore` descarta entrades corruptes; `ReferenceList` només http(s);
  `CustomSourceSchema` valida URL amb `new URL` i amfitrió.
- **P1.5 Demo:** el `module_complete` només es registra des del botó (sense duplicats).
- **P1.6 Governança:** `courseEndIso()` per a `staleAfter` dinàmic; `isValidIsoTimestamp` rebutja
  rollover (2026-02-31).
- **P1.7 AA i textos:** contrast en fons clars, `TrustBadge` sense `opacity-70`,
  `DataSensitivityWarning` al resum de l'alumne, NIA opt-in clar, RIA 2026/1744 i TRLPI 13/32.
- **P1.8 Tests:** `contentLegal` genèric + `baseContentLegal` literal (retirat al derivat);
  E2E amb `pageerror`, F5 docent, xip `declared-in-pack`, «← Cas anterior» i esborrany local invisible.
- **P2:** derivabilitat de `STORAGE_PREFIX`/`CACHE_PREFIX`/BD des de l'`id`, NIA a `db.ts`/panell,
  cites art. 5.1.e/33 i literalitat art. 33.1, català i pluralització real, botó anterior i
  `Shift+Tab` des del contenidor del diàleg.


---

## Sessió · v1.3.3 — Circuit d'aula, pack-only, barreja determinista i micro-bugs

- **Pegat circuit d'aula:** `auditProgress.revs` (revisions del contingut per cas, sanejat a `readAuditProgress`), invalidació del progrés d'un mateix `id` quan el paquet canvia el cas; `restart()` només neteja estat transitori i no estampa `revs` amb un `current` obsolet; `canCompleteAuditSession` comprova `hasPendingRedLineInMap(nextPersisted)` abans de registrar `module_complete` (test 3/4 superats + LV prèvia en reintent fallit).
- **Pack-only:** amb un `ClassroomPack` carregat, l'alumne només veu els casos del paquet; interruptor «Veure també els casos d'exemple» per afegir els 3 d'exemple (en treure el paquet tornen sols).
- **Barreja determinista:** `shuffleStatementsForStudent(statements, studentId, caseId)` (Fisher-Yates amb hash FNV-1a) a `aiAuditEngine.ts`, aplicat en renderitzar les afirmacions; test de determinisme, integritat i variació entre llavors.
- **DemoActivity:** passos sense números «1 ·»… «4 ·» als botons (el número només surt a la cua triada); «Marca el mòdul com a completat» segueix desactivat fins `evaluation?.correct === true` i amb `module_complete` en un sol punt.
- **E2E:** paquet d'1 cas → `Cas 1 / 1`; botó «Veure també els casos d'exemple» → `Cas 1 / 4`; comprovació que els botons de `DemoActivity` no porten «1 ·».
- **Docs:** `NOTICE.md` amb la citació completa de les *Orientacions* (1a edició setembre 2026, publicada el 10/12/2026, handle 20.500.12694/8382), `README.md` sense rutes privades, `AGENTS.md` amb `dist/ < 1,5 MB`.

Verificacions: `tsc -b` 0 · lint 0/0 · Vitest 15 fitxers / 187 tests · build OK · `verify:derivative` OK · E2E 3/3.


---

## Sessió · v2.0.0-alpha.1 — Workstation Shell, skins configurables, game feel i WebAudio

- **Skins (`themePresets.ts` + `theme` a `SimulatorConfig`):** 5 presets (teal, clinical-blue, pharmacy-emerald, emergency-red, slate) amb tokens `--sim-*` aplicats a l’arrel (`themeCssVariables`), contrast WCAG AA verificat amb funció real sRGB (`theme.test.ts`). El derivat `tes-pilot` de `verify-derivative.mjs` usa `emergency-red` + «Central d’Emergències» / «Guàrdia de nit».
- **Progrés honest (`progression.ts`):** XP només d’intents avaluables (1a = 100, reintent = 50, error sense LV = 10, LV = 0, system_event = 0), rangs adults (Incorporació, Pràctiques guiades, Suport de guàrdia, Referent de torn), ratxa de seguretat (`safetyStreak`/`bestSafetyStreak`) i progrés del torn; tests a `progression.test.ts`.
- **WebAudio (`clinicalAudio.ts`):** sintetitzador natiu sense assets, OFF per defecte i persistit (`${STORAGE_PREFIX}:sound`), 5 sons discrets (`click`, `success`, `warning`, `redLine`, `unlock`), no-op segur sense `AudioContext`; tests a `clinicalAudio.test.ts`.
- **WorkstationBar + ProgressionToast + CaseShiftStrip:** barra de consola clínica amb lloc/torn, rang + barra XP animada, ratxa, progrés del torn, so ON/OFF accessible i Documentació/Canviar perfil; toast no bloquejant de rang/insígnia; franja «Cas entrant» amb toggle DUA «Amagar cronòmetre visual» a `DemoActivity` i `AuditAiStation` (la durada interna es continua registrant).
- **Micro-interaccions (`src/index.css`):** `sim-card-enter`, `sim-alert-once` (una sola vegada), `sim-toast-in` i transició de la barra d’XP, totes dins `@media (prefers-reduced-motion: no-preference)`.
- **E2E:** comprovacions de WorkstationBar, so OFF→ON persistent a F5, ratxa 0 després de LV, 150 XP → «Pràctiques guiades» i 2 seguits, i `prefers-reduced-motion` amb `animationName: none` (4 tests).
- **Versió 2.0.0-alpha.1** a `package.json`, `package-lock.json`, `simulatorConfig.ts`, `index.md` i aquest registre.

Verificacions: `tsc -b` 0 · lint 0/0 · Vitest 18 fitxers / 206 tests · build OK · `verify:derivative` OK · E2E 4/4.


---

## Sessió · v2.0.0-alpha.2 — MissionRunner (5 mecàniques) + Informe de Torn

- **Motor pur (`missionEngine.ts` + `deterministicShuffle.ts`):** unió discriminada `MissionStep` amb `dialogue`, `sequence`, `classify`, `inspect` i `numeric_check`; barreja determinista compartida amb `AuditAiStation`; `evaluateMissionStep`, `evaluateMissionRun` (tots els passos, 0 LV, ≥ 70 %) i `missionRevision`. `numeric_check` accepta coma/punt i tolerància amb èpsilon `1e-9`.
- **Persistència (`missionProgress.ts`):** progrés, respostes, resultats, revisió (`revs` + `dropStaleMissions`) i Línia Vermella persistent via `attemptStore.ts`.
- **`ActionLog.redLine` explícit:** afegit a `exportSchema.ts` i `actionLogger.ts`; `progression.ts` el comprova primer (fallback `:lv` i `red_line`).
- **UI (`MissionRunnerStation.tsx` + `ShiftReportCard.tsx`):** nou mòdul `missions`; selector de missions amb pack-only + «Veure també les missions d’exemple»; 5 mecàniques accessibles per clic/teclat (<select> a classify, sense drag & drop); TrustBadge, progrés Pas X de Y, feedback, WebAudio, animacions respectant `prefers-reduced-motion`; «Informe de Torn» amb estat, %, durada real, XP, desglossament, ReferenceList, TrustBadge, `mission_complete` avaluable i botó «Repetir missió» (`isRetry`).
- **Contingut (`src/content/missions.ts`):** 2 missions exemple (Bronze «Incidència i custòdia de dades» i Plata «Control de registres pseudonimitzats») amb les 5 mecàniques i `unverifiedProvenance` honesta.
- **Pack i docent:** `ClassroomPackV1Schema` i `classroomPackStore` accepten `missions?` (compatibles amb paquets només de casos); `customCasesSchema`/`customCasesStore`/`TeacherDashboard` importen, mostren el detall complet dels passos, revisen («He revisat aquesta missió»), permeten retirar/esborrar i exporten el paquet amb missions; `declared-in-pack` en arribar a l’alumne. `docs/PAQUET_LLM_CASOS.md` documenta els 5 tipus de pas.
- **Insígnia:** «Torn completat» (1 missió superada sense Línia Vermella).
- **Tests:** `missionEngine.test.ts`, ampliació de `baseContentLegal.test.ts` (`describe.skipIf(!isBase)`), `verify-derivative.mjs` amb missió pilot pròpia, E2E amb missió completa fins a l’Informe de Torn i comprovació de `mission_complete` al CSV.
- **Versió 2.0.0-alpha.2** a `package.json`, `package-lock.json`, `simulatorConfig.ts`, `index.md` i aquest registre.

Verificacions: `tsc -b` 0 · lint 0/0 · Vitest 19 fitxers / 221 tests · build OK · `verify:derivative` OK · E2E 4/4.


---

## Sessió · v2.0.0 — Tancament estable (merge `feat/v2-workstation-shell`)

- **Integrat a `main`:** Workstation Shell (`WorkstationBar`, `ProgressionToast`, `CaseShiftStrip`, `progression.ts`, `clinicalAudio.ts`, `themePresets.ts` amb 5 presets AA), MissionRunner (5 mecàniques, `deterministicShuffle.ts`, `missionProgress.ts`, `missions.ts` amb 2 missions, `MissionRunnerStation.tsx`, `ShiftReportCard.tsx`) i missions al `ClassroomPack`/panell docent.
- **Versió estable 2.0.0** a `package.json`, `package-lock.json`, `simulatorConfig.ts`, `index.md`, `README.md` i aquest registre; `README.md` i `index.md` alineats amb WorkstationBar (Rang, XP, Ratxa, Progrés del torn, So OFF per defecte), els 5 presets de `theme` i MissionRunner/Informe de Torn.
- **Verificacions finals:** `tsc -b` 0 · lint 0/0 · Vitest 19 fitxers / 221 tests · build OK (`dist/` < 1,5 MB) · `verify:derivative` OK · Playwright E2E 4/4.



---

## Sessió · v2.1.0 — Fiabilitat, retroacció formativa, pantalla d’inici, panell docent en 4 espais i Editor Visual (branca `feat/v2.1-pedagogy-and-editor`)

- **Fiabilitat (Bloc A):** `attemptStore.markRedLine(studentId, caseId)` activa la Línia Vermella persistent sense incrementar `attempts`; a `MissionRunnerStation` els passos intermedis no criden `recordAttempt` i la missió completa en registra un de sol → missió de 3 passos a la primera = `attempts === 1`. `src/content/references.ts` afegeix la **Llei 41/2002** (BOE-A-2002-22188) vinculada a la Missió 1; la Missió 2 i `RoleSelectorModal` corregeixen la pseudonimització segons el **RGPD art. 4.5** (taula de correspondència separada i protegida; dades pseudonimitzades = dades personals). Fora fallback curricular silenciós (`mission.curriculumTags ?? []`). `MissionDefinition` admet `passThresholdPct` (0–100, per defecte 70) i `requiredStepIds`; `evaluateMissionRun()` exigeix tots els passos intentats, 0 LV, `scorePct >= passThresholdPct` i tots els passos indispensables superats.
- **Pedagogia (Bloc B):** `missionProgress.ts` guarda per pas `firstResult` (immutable), `result` (últim intent/rectificació), `rectified` i `firstRedLine`; `MissionRunnerStation` ofereix «Revisar i rectificar el pas» i `ShiftReportCard` distingeix 1r intent vs rectificat (i l’incident crític del 1r intent encara que s’hagi rectificat). Model didàctic enriquit (`learningObjective`, `cognitiveLevel`, `estimatedMinutes`, `hintText` per pas): 1r curs amb pista desplegada («Mode guiat · 1r curs»), 2n curs amb pista plegada. Nova pantalla `StudentHome` (`#/inici`) amb lloc/torn, «Següent pas recomanat» i activitats amb objectiu, minuts i estat.
- **Panell docent (Bloc C):** `TeacherDashboard` dividit en 4 pestanyes accessibles (`role="tablist"/"tab"/"tabpanel"`, fletxes): `TeacherTrackingTab` (gràfic amb mateix denominador estrictament `graded_attempt`: Correctes/Errors/Línies Vermelles/Reintents; diagnòstic per alumne 1r intent → final via `buildDiagnosticRows`; CSV segur), `TeacherLibraryTab` (base + personalitzats amb `<details>`, `TrustBadge`, «He revisat», «Retirar revisió», «Esborrar»), `VisualMissionEditor` (missió amb les 5 mecàniques o cas «Audita la IA» sense JSON, previsualització, validació zod i desada sempre `unverified`) i `TeacherDistributionTab` (importació JSON, `ClassroomPack`, mapa àlies↔NIA, avís de PIN, `DataSensitivityWarning` i Pànic RGPD global).
- **Navegació i accessibilitat (Bloc D):** `App.tsx` canvia de mòdul amb `history.pushState` i escolta `popstate`/`hashchange` (Enrere/Endavant reals); feedback de Línia Vermella amb `role="alert"`/`aria-live="assertive"` i la resta amb `role="status"`/`aria-live="polite"`; escenaris, instruccions, opcions i retroaccions pujats a `text-sm` a `MissionRunnerStation`, `AuditAiStation`, `DemoActivity` i `StudentHome`.
- **Versió 2.1.0** a `package.json`, `package-lock.json`, `simulatorConfig.ts`, `README.md`, `index.md` i aquest registre.
- **Tests:** `sprintV21.test.ts` (markRedLine, attempts=1, llindar/passos obligatoris, rectificació, helpers de l’Editor Visual, diagnòstic) i ampliació de `baseContentLegal.test.ts` (Llei 41/2002 i RGPD art. 4.5); E2E ampliat a 8 tests (StudentHome i attempts=1, rectificació, 4 pestanyes + Editor Visual + ClassroomPack, Enrere/Endavant).

Verificacions: `tsc -b` 0 · lint 0/0 · Vitest 20 fitxers / 235 tests · build OK (`dist/` 1,2 MB) · `verify:derivative` OK · Playwright E2E 8/8.
