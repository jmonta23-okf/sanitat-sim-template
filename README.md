# Sanitat-SIM Template

> Plantilla de **simulador web local** per a formació sanitària: React 19 + Vite 8 + Tailwind CSS 4 + Dexie + Zustand + Zod, offline-first, RGPD per disseny i avaluació per evidències reals.

**Repositori:** <https://github.com/jmonta23-okf/sanitat-sim-template> · **Issues:** <https://github.com/jmonta23-okf/sanitat-sim-template/issues>

Aquesta plantilla **no és un simulador acabat**: és un **punt de partida** (sessió i rols, pànic RGPD, exportació zod pseudonimitzada, panell docent, documentació accessible, flashcards + Anki, PWA amb Service Worker autogenerat) amb una **pàgina d'exemple**, un **motor genèric «Audita la IA»** i importador local de casos. El codi de la capa comuna és reutilitzable; **els continguts són d'exemple i s'han de substituir** pels del cicle.

La plantilla suporta **tant LOE (MP / RA / CA) com LOGSE (Crèdits / OT / IA)** amb el camp `curriculumFramework` de `simulatorConfig.ts` (vegeu `docs/adr/0002-marc-curricular-configurable.md`). Aquest camp **personalitza el marc curricular mostrat al peu i a la documentació** (etiquetes de `curriculumLabels()`); la resta de la capa comuna és agnòstica.

> **Navegació dinàmica (v1.3.0):** la barra de navegació, les rutes (`#/demo`, `#/audita-la-ia`, `#/resum`, `#/teacher`…), les restriccions `allowedRoles` i el títol de cada vista es generen a partir de `simulatorConfig.modules[]` (vegeu `App.tsx`). Un mòdul sense vista associada es mostra amb un avís clar. `curriculumFramework` personalitza les etiquetes del marc curricular al peu i a la documentació.

### Dos perfils, dues feines

| Perfil | Què fa | On |
|:-------|:-------|:---|
| **Docent desenvolupador** | Adapta el simulador al seu cicle: identitat, marc curricular, mòduls, casos, glossari, referències i documentació | Edita `src/config/simulatorConfig.ts` i la carpeta `src/content/` (i, si cal, `src/modules/`) |
| **Company docent** | No toca codi: utilitza el simulador, n'importa/exporta les dades de l'alumnat i pot afegir casos propis | Panell docent → pestanya «Distribució i privadesa» (fitxer `.json` o JSON enganxat, vegeu `docs/PAQUET_LLM_CASOS.md`) o «Editor Visual» (formulari guiat sense JSON) |

---

## Crear un simulador nou en 5 passos

### 1. «Use this template»

Al repositori de GitHub, prem **Use this template → Create a new repository**. Clona'l al teu ordinador:

```bash
git clone git@github.com:<el-teu-usuari>/<nou-repo>.git
cd <nou-repo>
npm ci
```

### 2. Edita `src/config/simulatorConfig.ts` i `src/content/`

La configuració viu a `simulatorConfig.ts` i els continguts a `src/content/` (`cases.ts`, `glossary.ts`, `references.ts`, `documentation.ts`). A `simulatorConfig.ts` hi ha:

| Camp | Què hi va |
|:-----|:----------|
| `id`, `name`, `shortName`, `version` | Identitat del simulador (p. ex. `TCAI-SIM`) |
| `cycle`, `cycleCode` | Cicle formatiu i codi breu |
| `legalFramework`, `normativeReference` | Marc legal i norma de referència |
| `dataReferenceDate` | Data de revisió de dades (`YYYY-MM-DD`) |
| `repoUrl`, `demoUrl` | URL del repositori i de la demo publicada |
| `okfNodeId` | Node OKF del simulador (p. ex. `<CICLE>-SIM-01`) |
| `modules[]` | Àrees del simulador: `id`, `label`, `description`, `route`, `allowedRoles`, `raTags`. Governen dinàmicament la navegació, les rutes (hash), les restriccions de rol i el títol de la vista |
| `glossaryTerms[]` | Es carrega de `src/content/glossary.ts` (termes amb definició i equivalents opcionals) |
| `sampleReferences[]` | Es carrega de `src/content/references.ts` (fonts oficials amb URL https) |
| `defaultTeacherPinFallback` | PIN docent per defecte (`'1234'`; es pot sobreescriure amb `VITE_TEACHER_PIN`) |
| `curriculumFramework` | `'LOE'` (MP/RA/CA) o `'LOGSE'` (Crèdits/OT/IA); personalitza les etiquetes del peu i la documentació via `curriculumLabels()` |

També actualitza `public/manifest.json`, `index.html` (títol i descripció) i el camp `name` de `wrangler.jsonc`.

### 3. Afegeix el mòdul, les dades i els tests

1. Crea `src/modules/<el-teu-modul>/<ElTeuModul>.tsx` seguint `src/modules/demo/DemoActivity.tsx` i `src/components/shared/AuditAiStation.tsx`.
2. Registra'l a `simulatorConfig.modules` i a la navegació de `src/App.tsx`.
3. Cada intent avaluable s'ha de registrar amb `logAction()` (`src/lib/actionLogger.ts`), amb `caseId`, `isRetry` i `startedAt` per mesurar una durada real > 0 ms. Els esdeveniments de sistema (mòdul completat, reinici) es marquen sols com a `system_event` i no alteren la precisió.
4. Els continguts (casos, glossari, referències i documentació) es posen a `src/content/`.
5. Afegeix els tests purs a `src/lib/__tests__/` (Vitest). La lògica d'evidències i insígnies ha de continuar sent pura.

> **Regla d'or:** les mètriques i les insígnies han de sortir d'evidències reals (`actionLogs`), no de clics ornamentals.

### Circuit docent → alumne en 3 passos (company docent, sense codi)

1. **Generar/importar el fitxer de casos** — Panell docent → pestanya «Distribució i privadesa» → importa un `.json` o enganxa el JSON generat amb `docs/PAQUET_LLM_CASOS.md`. El cas queda **«⏳ Pendent de revisió docent»**.
2. **Revisar** — Al mateix bloc, clica **«He revisat aquest cas»** (pots indicar les teves inicials; per defecte `docent`). El xip passa a **«✓ Validat docent»**. Si el cas es re-importa, torna a quedar pendent.
3. **Exportar el paquet d'aula i compartir-lo** — Botó **«Exportar paquet d'aula (.json)»** (tots els casos o només els revisats; avisa si n'hi ha de pendents). L'alumnat el carrega des de la pantalla d'activitats amb **«Carregar paquet de l'aula (.json)»** (sense PIN docent; es desa al seu navegador i els casos apareixen a la seva llista amb l'etiqueta del paquet i l'estat de revisió). Es pot distribuir per Moodle o Classroom.

### 4. Crea el node OKF

Copia la plantilla de `docs/OKF_NODE_TEMPLATE.md`, posa-hi el teu `okfNodeId` i el tipus `Simulador`, i enllaça'l al graf del centre. La secció 2 d'aquell document tens la **matriu de 5 criteris** per decidir si un simulador candidat val la pena.

### 5. Desplega a Cloudflare

```bash
npm run build          # tsc -b && vite build (genera dist/ i dist/sw.js)
npx wrangler deploy    # Cloudflare Workers amb assets estàtics (wrangler.jsonc)
```

`wrangler.jsonc` ja porta `not_found_handling: "single-page-application"` i `public/_headers` serveix `/sw.js` i `/index.html` amb `Cache-Control: no-cache`. Canvia `"name"` pel nom del teu projecte (ha de ser únic al compte).

---

## Execució ràpida

**Requisits:** Node.js `>= 20.19` (recomanat `>= 22.12 LTS`) i npm.

```bash
npm ci                 # instal·la dependències exactes del lockfile
npm run dev            # desenvolupament (http://localhost:5173)
npm run build          # build de producció (genera dist/ i dist/sw.js)
npm run preview        # serveix dist/
```

### Scripts

| Script | Què fa |
|:-------|:-------|
| `npm run dev` | Vite en desenvolupament (sense Service Worker) |
| `npm run build` | `tsc -b` + Vite + plugin `sanitatSimServiceWorker()` (genera `dist/sw.js` amb hash de versió) |
| `npm run preview` | Serveix `dist/` |
| `npm run lint` | ESLint (objectiu: 0 errors i 0 warnings) |
| `npm run lint:fix` | ESLint amb `--fix` |
| `npm test` | Vitest (19 fitxers: `panicRgpd`, `exportSchema`, `glossarySearch`, `evidenceAndBadges`, `configIntegrity`, `okfGovernance`, `customCases`, `glossaryAnki`, `aiAuditEngine`, `classroomWorkflow`, `contentLegal`, `baseContentLegal`, `serviceWorker`, `studentCode`, `sprintBHelpers`, `theme`, `progression`, `clinicalAudio`, `missionEngine`) |
| `npm run test:e2e` | Playwright (Chromium): `tests/e2e/classroom.spec.ts` amb servidor local que simula la redirecció `308 /index.html → /` de Cloudflare; flux complet docent → alumne, offline i Pànic. En local, si cal, apunta `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` al binari de Chromium disponible |
| `npm run test:watch` | Vitest en mode watch |
| `npm run verify:derivative` | Copia el projecte a un directori temporal, hi sobreescriu `simulatorConfig.ts` i `src/content/` amb un derivat fictici (`tes-pilot`) i hi executa `tsc -b`, `vitest run` i `vite build` (al CI demostra que personalitzar no trenca res) |

### Variables d'entorn

No hi ha cap fitxer `.env.example` al repo (es documenta aquí, tal com demana la política del projecte). Crea un `.env` local si cal; `.env*` és al `.gitignore`.

| Variable | Per defecte | Ús |
|:---------|:------------|:---|
| `VITE_TEACHER_PIN` | `1234` (`simulatorConfig.defaultTeacherPinFallback`) | PIN del panell docent. **És un bloqueig pedagògic d'UX (client-side), no seguretat criptogràfica.** Tot el que comença per `VITE_` acaba al bundle del navegador. |
| `VITE_DEV_MODE` | `false` | Reservada per a desenvolupament; no afecta el comportament per defecte. |

---

## Què inclou la plantilla

| Àrea | Fitxers |
|:-----|:--------|
| Configuració | `src/config/simulatorConfig.ts` (identitat, marc curricular, mòduls i PIN) |
| Continguts | `src/content/` (`cases.ts`, `glossary.ts`, `references.ts`, `documentation.ts`), desacoblats de la configuració |
| Sessió i rols | `src/store/useAuthStore.ts` (alumne a `localStorage`; **sessió docent a `sessionStorage`**), `src/components/auth/RoleSelectorModal.tsx`, `RequireRole.tsx`, `src/lib/studentCode.ts` |
| RGPD | `src/lib/panicRgpd.ts`, `src/components/rgpd/PanicRgpdButton.tsx` (2 passos, escriure `ESBORRAR`), `DataSensitivityWarning.tsx` |
| Exportació | `src/lib/exportSchema.ts` (zod v1, `anonymized: true` per defecte, `dedupeLogs`, `buildAggregatedCsv` amb BOM UTF-8 + `;` + `,`), `src/lib/reflection.ts` |
| Dades locals | `src/lib/db.ts` (Dexie v1: `actionLogs`, `aliasToNiaMap` només local del docent), `src/lib/actionLogger.ts`, `src/lib/analytics.ts` (intents avaluables vs esdeveniments de sistema), `src/lib/attemptStore.ts` (intents i Línies Vermelles persistents) |
| Governança OKF v0.3 | `src/lib/okfGovernance.ts` (`OkfProvenance`, `trustStatus`, `validateProvenance`, `auditProvenance`, `importPendingProvenance`), `src/lib/sampleContent.ts`, `src/components/shared/TrustBadge.tsx` |
| Motor «Audita la IA» | `src/lib/aiAuditEngine.ts` (mecànica pura + 3 casos d'exemple), `src/lib/deterministicShuffle.ts` i `src/components/shared/AuditAiStation.tsx` |
| Workstation Shell | `src/components/shared/WorkstationBar.tsx`, `ProgressionToast.tsx`, `CaseShiftStrip.tsx`, `src/lib/progression.ts`, `src/lib/clinicalAudio.ts` (WebAudio OFF per defecte), `src/lib/themePresets.ts` (5 *presets*: `teal`, `clinical-blue`, `pharmacy-emerald`, `emergency-red`, `slate`; tokens `--sim-*` amb contrast AA) |
| MissionRunner | `src/lib/missionEngine.ts` (5 mecàniques: `dialogue`, `sequence`, `classify`, `inspect`, `numeric_check`), `src/lib/missionProgress.ts`, `src/content/missions.ts` (2 missions d'exemple), `src/components/shared/MissionRunnerStation.tsx` i `ShiftReportCard.tsx` («Informe de Torn») |
| Factor Montse | `src/lib/customCasesSchema.ts` (zod: casos + `ClassroomPackV1Schema`), `src/lib/customCasesStore.ts` (revisió humana local), `src/lib/classroomPackStore.ts` (paquet carregat per l'alumne), bloc «Casos personalitzats» al panell docent, botó «Carregar paquet de l'aula» a l'estació, `docs/PAQUET_LLM_CASOS.md` |
| Glossari i Anki | `src/lib/glossaryAnki.ts` (`<id>-glossari-anki.tsv`), flashcards al `DocumentationModal` |
| Motors pedagògics | `src/lib/evidence.ts` (evidències per mòdul), `src/lib/badges.ts` (5 insígnies derivades d'evidències, inclosa «Torn completat») |
| Panell docent | `src/modules/teacher/TeacherDashboard.tsx` (4 pestanyes accessibles): `TeacherTrackingTab.tsx` (importació múltiple `.json`/`.csv`, zod, dedupe, KPIs, gràfic coherent només `graded_attempt`, diagnòstic 1r intent → final, CSV agregat), `TeacherLibraryTab.tsx` (biblioteca base + personalitzada amb `TrustBadge` i revisió), `VisualMissionEditor.tsx` (editor no-code de les 5 mecàniques i de casos «Audita la IA», previsualització i desada `unverified`), `TeacherDistributionTab.tsx` (importació JSON, `ClassroomPack`, mapa àlies↔NIA, Pànic RGPD) |
| Alumne | `src/components/shared/StudentDebrief.tsx` (resum, reflexió ≤ 1.000 caràcters, export pseudonimitzat amb codi/àlies); `WorkstationBar` (rang, XP, ratxa de seguretat, progrés del torn i so ON/OFF) |
| Shared | `DocumentationModal.tsx` (4 pestanyes configurables + glossari cercable NFD), `ReferenceList.tsx`, `PwaNotice.tsx`, `src/hooks/useDialogA11y.ts` |
| PWA | `sanitatSimServiceWorker()` a `vite.config.ts`, `public/manifest.json` (`lang: "ca"`, icones 192/512 `any` + `maskable`), `public/_headers` |
| Exemple | `src/modules/demo/DemoActivity.tsx` (acció → Dexie → `StudentDebrief` → export → `TeacherDashboard`) |

### Flux de prova manual

1. `npm run dev` i entra com a alumne amb el codi `A01`.
2. A **Activitat d'exemple**, ordena els 4 passos del protocol, comprova l'ordre i prem «Marca el mòdul com a completat»; a **Missions del torn**, resol una missió fins a l'«Informe de Torn».
3. Ves a **Resum i exportació**, escriu una reflexió i prem **Exporta el JSON pseudonimitzat (codi/àlies)**.
4. Canvia de perfil → **Docent** → PIN `1234` → importa el JSON descarregat.
5. Comprova els KPIs, la gràfica per mòdul, les reflexions i exporta el CSV agregat.

---

## Privadesa i RGPD

- Totes les dades viuen al navegador (**IndexedDB**); res no s'envia a cap servidor.
- **Pànic RGPD en 2 passos** (confirmació escrivint `ESBORRAR`): **alumne** → esborra només les dades del seu codi (accions, reflexió, intents, perfil), sense tocar els casos del docent, el mapa àlies↔NIA ni altres alumnes; **docent** → «Pànic RGPD · Esborrar tot el navegador» només dins el panell docent. En tots dos casos es **preserva la caché offline del Service Worker**.
- L'exportació és **pseudonimitzada per defecte** (només `studentId`/àlies) i admet una reflexió de fins a 1.000 caràcters. El CSV agregat surt **sense columna NIA** per defecte; incloure-la és una opció expressa del docent (dada personal identificativa).
- Els JSON/CSV de l'alumnat **no s'han de pujar a eines d'IA externes**.
- Cap petició externa: sense Google Fonts (tipografies del sistema), sense analítica, sense CDN.
- **MIAE v2.1:** Desenvolupament **Nivell 4** (cocreació humà-IA) · Ús d'alumnat **Nivell 0** (sense IA).
- **OKF v0.3 (trust/freshness):** les referències i els 3 casos d'exemple porten procedència estructurada **sense `verified`** (`unverified` → «⏳ Pendent de revisió docent», `staleAfter` calculat amb `courseEndIso()` segons el curs) amb un xip visible (`TrustBadge`). Només el prefix `human:` compta com a revisió docent local; els casos personalitzats queden pendents (`process:teacher-import-pending`); les revisions declarades dins un `ClassroomPack` es mostren «📄 Revisió declarada al fitxer» (`declared-in-pack`), no verificades localment.
- **Glossari:** commutador **Llista / Targetes (Flashcards)** amb «Encara no la sé» i exportació **Anki `.tsv`** (UTF-8 BOM).
- **Avaluació fiable:** la precisió i els errors només compten intents avaluables; les insígnies exigeixen casos diferents i es bloquegen amb Línies Vermelles. Els casos importats queden «Pendent de revisió docent» fins que el docent titular els valida.
- **Pànic RGPD:** l'alumne esborra les seves pròpies dades; el docent pot fer l'esborrat total del navegador des del seu panell. Sempre es **preserva la còpia offline del Service Worker** perquè l'app continuï funcionant sense xarxa.
- **CSV segur:** neutralitza fórmules (`=`, `+`, `-`, `@`, tabulador i salts/espais inicials) i, **només si el docent activa expressament el checkbox** (opt-in), inclou la columna **NIA** resolta des del mapa local àlies↔NIA (o `—`); per defecte el CSV surt **sense NIA**.

---

## Qualitat

`npx tsc -b` (0 errors) · `npm run lint` (0 errors / 0 warnings) · `npm test` (Vitest 19 fitxers · 221 tests) · `npm run build` · `npm run verify:derivative` · `npm run test:e2e` (Playwright 4 tests) · CI a `.github/workflows/ci.yml` (Node 22: `npm ci` → `tsc -b` → `lint` → `test` → `build` → derivat → Playwright, amb `contents: read`).

El test `src/lib/__tests__/configIntegrity.test.ts` vigila que la plantilla no arrossegui restes d'altres simuladors anteriors, dominis escolars, IPs internes de xarxa local ni peticions a Google Fonts.

---

## Llicències

- Codi: **GNU GPL v3.0** (`LICENSE`).
- Continguts i documentació: **CC BY-SA 4.0** (`LICENSE-CONTENT.md`), compatible amb la GPL-3.0 i alineada amb els nodes OKF del centre.
- Declaració d'ús d'IA (art. 50 RIA), RGPD i art. 32 TRLPI: `NOTICE.md`.

**Versió:** v2.1.0 (2026-12-31) — **Fiabilitat, retroacció formativa, pantalla d'inici, panell docent en 4 espais i Editor Visual**: recompte d'intents per missió completada (`attemptStore.markRedLine` sense incrementar `attempts`; missió a la primera = 1 intent), `Llei 41/2002` vinculada a la Missió 1 i pseudonimització segons el RGPD art. 4.5 (taula de correspondència separada i protegida; les dades pseudonimitzades continuen sent personals), sense fallback curricular silenciós (`curriculumTags ?? []`), `passThresholdPct` (0–100, per defecte 70) i `requiredStepIds` a `evaluateMissionRun`, retroacció formativa amb «Revisar i rectificar el pas» (`firstResult` immutable, `rectified`, `firstRedLine` honest a l'Informe de Torn i al log), model didàctic enriquit (`learningObjective`, `cognitiveLevel`, `estimatedMinutes`, `hintText`; mode guiat 1r curs / pista plegada 2n curs), `StudentHome` (`#/inici`), panell docent en 4 pestanyes accessibles amb gràfic de mateix denominador (`graded_attempt`), diagnòstic 1r intent → final, `VisualMissionEditor` no-code i `TeacherDistributionTab`, navegació amb `pushState` + `popstate`/`hashchange` (Enrere/Endavant reals), `aria-live` (`alert`/`status`) al feedback i tipografia llegible (`text-sm`) en escenaris, instruccions, opcions i retroaccions.

**Versió anterior:** v2.0.0 (2026-12-30) — **Workstation Shell** amb `WorkstationBar` (rang professional, XP d'evidències reals, ratxa de seguretat, progrés del torn 2/2, so WebAudio **OFF per defecte** i botó ON/OFF persistent), **5 *presets* de tema** (`teal`, `clinical-blue`, `pharmacy-emerald`, `emergency-red`, `slate`) amb tokens `--sim-*` i contrast WCAG AA, **MissionRunner** amb 5 mecàniques en JSON (`dialogue`, `sequence`, `classify`, `inspect`, `numeric_check`) i progrés persistent, **«Informe de Torn»** amb durada real, XP coherent, `ReferenceList` i `TrustBadge`, `ActionLog.redLine` explícit, insígnia «Torn completat», missions dins el `ClassroomPack` (declared-in-pack), animacions dins `prefers-reduced-motion`, tests nous (`theme`, `progression`, `clinicalAudio`, `missionEngine`) i E2E ampliat.

**Versió:** v1.3.2 (2026-12-29) — Sprint P1/P2 de l'auditoria independent: propagació real d'errors al Pànic RGPD, neutralització de fórmules CSV amb espais/salts i a Anki, bloqueig de DNI/NIE amb `_` i telèfons de 9 dígits, revalidació zod de `localStorage` (paquets i casos), enllaços només http(s), `module_complete` únic a la demo, `staleAfter` dinàmic amb `courseEndIso()` i timestamps ISO estrictes, contrast AA i textos/documentació alineats (RIA 2026/1744, TRLPI art. 13/32, NIA, 3 casos), `contentLegal` desacoblat del contingut base i E2E ampliat (F5 docent, `declared-in-pack`, esborrany local invisible).

**Versió:** v1.3.1 (2026-12-29) — Completament M2/M5/M7/M8/M9/M10/M11: `validateProvenance` accepta timestamps ISO de `store.review()`, correccions de català, contrast del botó tancar i ticks Recharts a 12 px, `reflectionKey` normalitzada, insígnia de reflexió real a `DemoActivity`, `parseCsvLogs` determinista i col·lisió només amb logs nous, i documentació/comentaris alineats (Pànic, 3 casos, pseudonimització, llicència). Decisions humanes post-Sprint B: `DemoActivity` només permet marcar el mòdul com a completat amb l'avaluació correcta; l'alumnat d'`AuditAiStation` veu només els casos d'exemple + el paquet d'aula (mai esborranys locals del docent); el panell docent incorpora «Retirar revisió» i «Esborrar cas» individuals; `NOTICE.md` amb la redacció exacta del RIA + Reglament (UE) 2026/1744 (art. 4/5: 2/02/2025 · art. 50: 2/08/2026 · Annex III: 2/12/2027 · Annex I: 2/08/2028); icones PNG 192/512 (`any` + `maskable`) generades amb `scripts/generate-icons.py` (Pillow, eina de desenvolupament, sense dependències de runtime); `validateProvenance` amb prefixos d'actor, ordre de dates i duplicats; focus trap real al diàleg de Pànic RGPD; contrast AA al modal de Documentació; `meanDurationMs` només amb intents avaluables i `exportAliasMap` amb `csvCell`.

### Sprint B (v1.3.0) · resum funcional 8 bugs funcionals corregits (precisió `—` amb 0 intents, fusió de col·lisions amb origen, parser CSV RFC-4180, pseudonimització estricta, insígnies assolibles, progrés persistent d'«Audita la IA», Línia Vermella estricta, sessions docent a `sessionStorage`), navegació dinàmica des de `modules[]`, activitat procedimental real de 4 passos, `curriculumTags` traçables, accessibilitat AA (text ≥ 12 px, contrast, focus trap) i Playwright E2E.

### Sprint B · resum funcional

- **CSV i dades:** precisió `—` si un mòdul té 0 intents avaluables; col·lisió de fitxers del mateix codi → fusió de logs amb `origin` i avís visible; parser CSV quote-aware (respecta `;`, `,` i salts de línia dins cometes i `""`); columna `Etiquetes` amb els `curriculumTags`.
- **Pseudonimització estricta:** `studentCode.ts` rebutja DNI/NIE (`12345678Z`, `12345678-Z`, `X1234567L`), noms amb punts o espais (`Maria.Garcia`, `Joan Marti`) i codis sense dígit; accepta `A01`, `HBD01`, `G205`.
- **Aprenentatge:** 3 casos d'exemple de privadesa (totes les insígnies assolibles sense casos externs, llindar ajustat als casos disponibles); progrés d'«Audita la IA» persistent per alumne; una Línia Vermella només es resol amb un intent 100 % correcte; activitat procedimental de 4 passos (*bretxa de dades*) amb durada real, feedback i `raTags`.
- **Docent:** sessions importades a `sessionStorage` (sobreviuen a F5, es tanquen amb la pestanya); desglossament per etiqueta curricular al panell; CSV agregat amb `Etiquetes` i NIA opt-in.
- **Accessibilitat:** cap text < `12px` (`text-xs`), `text-slate-400` → `text-slate-600`, focus trap real (`Tab`/`Shift+Tab`) a `useDialogA11y`.
- **E2E:** Playwright amb el servidor simulant Cloudflare (`308 /index.html → /`), primera visita sense autorecàrrega del SW, pseudonimització, flux complet docent→alumne, Línia Vermella persistent, CSV segur i Pànic alumne en offline.

**Autor:** Josep Montañà Piqué
