# AGENTS.md — Sanitat-SIM Template

Instruccions compactes per a qualsevol agent (humà o IA) que treballi en aquest repositori.

## Entorn

- **Requisit del projecte:** Node `>= 20.19` (recomanat `>= 22.12 LTS`).
- **Repositori:** el clon de `jmonta23-okf/sanitat-sim-template` (aquest és el repo propi; no versionar-lo dins de cap altre repositori).
- **Variables:** `VITE_TEACHER_PIN` (PIN del panell docent; per defecte `1234`; bloqueig d'UX, no seguretat) i `VITE_DEV_MODE` (`false`). Es documenten aquí i al `README.md`; **no cal fitxer `.env.example`** i `.env*` és al `.gitignore`.

## Comandes

```bash
npm ci
npx tsc -b          # 0 errors obligatori
npm run lint        # 0 errors i 0 warnings obligatori (sense eslint-disable, sense `as any` nous)
npm test            # Vitest: ha de quedar 100 % verd
npm run build       # dist/ + dist/sw.js autogenerat per sanitatSimServiceWorker()
npm run preview     # serveix dist/
```

## Definition of Done (DoD)

Una tasca està feta quan:

1. `npx tsc -b` → **0 errors**.
2. `npm run lint` → **0 errors i 0 warnings** (sense afegir `eslint-disable` ni `any` implícits).
3. `npm test` → **100 % verd** (afegeix tests si canvies lògica pura).
4. `npm run build` → OK i `dist/` < 1,5 MB, amb `dist/sw.js` generat.
5. **Documentació alineada amb el codi real** (xifres, cites normatives, funcionalitats). Si una funcionalitat és simulada o parcial, s'hi ha de dir.
6. Català normatiu a la UI i als docs, amb les xifres reals del codi (no s'hi poden publicar recomptes inflats).

## Flux de treball

- Repositori oficial: <https://github.com/jmonta23-okf/sanitat-sim-template> (branca `main`).
- Canvis en branca pròpia + PR amb descripció del què i el perquè; CI (`.github/workflows/ci.yml`) ha de passar (Node 22: `npm ci`, `tsc -b`, `lint`, `test`, `build`).
- **Mai** fer `git push` a remotes no autoritzades ni reescriure la remota del repositori sense ordre explícita.
- Issues per a bugs i idees.

## Regla anti-al·lucinació (obligatòria)

- Cap agent no pot afirmar, citar ni proposar una **cita normativa, un article de llei o un codi administratiu** sense **validar-lo abans** contra la font oficial corresponent (diari oficial, butlletí, manual oficial).
- Tota auditoria normativa ha de deixar rastre de la font oficial consultada (URL, data de consulta i article) i, si no s'ha pogut validar, marcar la proposta com a **pendent**.
- Els textos del glossari i de les referències són d'exemple: en un simulador derivat s'han de substituir pels del cicle corresponent i passar-los per aquesta regla.

## Política human-in-the-loop

- `[OIA-08]` — Tota decisió pedagògica o avaluativa (activitats, criteris, rúbriques, textos docents) requereix **revisió humana** de Josep Montañà Piqué abans de fusionar.
- `[OIA-10]` — L'agent pot escriure codi i proposar canvis, però **no valida normativa pel seu compte**: cal contrastar amb fonts oficials o marcar la proposta com a pendent.
- `[OIA-29]` — Les dades d'alumnes reals **no es pugen a eines d'IA externes**; els JSON del panell docent són sensibles i es processen localment.
- `[OIA-03]` / `[OIA-37]` — Avís permanent de no pujar JSONs identificables a IA externa.
- `[OIA-09]` — Preferència offline-first: res que no sigui imprescindible no ha de dependre de la xarxa.

## Regles d'or del codi

- **No** `as any`, `@ts-ignore` ni `eslint-disable`. Si cal un tipus, es defineix.
- Mai `window.confirm` per a accions destructives: diàleg accessible amb confirmació explícita (vegeu `PanicRgpdButton`).
- L'exportació és `ExportPayloadV1Schema` (zod) amb **pseudonimització per defecte** (només codi/àlies); el CSV agregat surt **sense NIA** tret que el docent l'activi expressament. Qualsevol canvi de camps ha d'actualitzar schema i tests.
- L'evidència i les insígnies són **motors purs** (`src/lib/evidence.ts`, `src/lib/badges.ts`) i s'alimenten només de `actionLogs` reals.
- El Service Worker no és un fitxer manual: el genera `sanitatSimServiceWorker()` a `vite.config.ts` en `closeBundle`.
- Tipografies del sistema (sense Google Fonts) i manifest amb icones `any` i `maskable`; cap petició externa.
- La identitat del simulador viu només a `src/config/simulatorConfig.ts` i els continguts a `src/content/`: no hardcodegis noms ni casos en components.
- **Cap sigla interna (OIA-xx, MIAE, OKF) a les pantalles de l'alumnat**: el llenguatge ha de ser clar; el detall normatiu viu a `NOTICE.md`, `LicenseFooter` i `docs/`.
- Els registres d'activitat passen per `logAction()` amb `eventType`, `caseId`, `isRetry` i `startedAt`; la precisió i els errors només es calculen sobre `graded_attempt`.
- Les insígnies exigeixen `caseId` diferents; les Línies Vermelles i els intents es desen a `attemptStore` (persistents entre pestanyes i recàrregues).
- El Pànic RGPD **no** esborra les cachés de l'app-shell del Service Worker (`<prefix>-*`): l'app ha de continuar funcionant offline.
- **Pànic alumne vs global:** `executeStudentPanic(studentId)` esborra només les dades del codi actiu (mai els casos del docent, el mapa àlies↔NIA ni altres alumnes); `executePanicRgpd()` (esborrat total) només s'ofereix dins del panell docent.
- **No fiar de `human:` extern:** les revisions d'un `ClassroomPack` es marquen `declared:` (`declared-in-pack`); només `reviewCustomCase` local atorga `human:` («✓ Validat docent»).
- **Service Worker:** precachejar `'/'` i mai `'/index.html'` (Cloudflare el redirigeix); el fallback de navegació refà les respostes `redirected`.
- **`modules[]` i `curriculumFramework`:** la navegació, les rutes hash, les restriccions `allowedRoles` i el títol de vista surten de `modules[]` (`App.tsx`); `curriculumFramework` canvia les etiquetes del marc curricular al peu i als docs.
- **E2E:** `tests/e2e/` és Playwright (exclòs de Vitest a `vitest.config.ts`); el servidor `scripts/serve-dist.mjs` simula `308 /index.html → /` de Cloudflare. No podeu fer servir `data-testid` decoratius sense mantenir-los als tests.

## Mapa ràpid

| Camí | Què hi ha |
|:-----|:----------|
| `src/config/simulatorConfig.ts` | Configuració (identitat, marc curricular, mòduls, PIN) |
| `src/content/` | Continguts d'exemple: `cases.ts`, `glossary.ts`, `references.ts`, `documentation.ts` |
| `src/App.tsx` | Shell, navegació per vista, modals, gate de perfil |
| `src/lib/` | `exportSchema` (zod), `analytics` (intents vs esdeveniments), `actionLogger`, `attemptStore`, `panicRgpd`, `reflection`, `db` (Dexie), `evidence`, `badges`, `glossarySearch`, `glossaryAnki`, `okfGovernance`, `customCasesSchema`, `customCasesStore`, `aiAuditEngine`, `studentCode`, `teacherSession` |
| `src/components/` | `auth/`, `rgpd/`, `shared/` |
| `src/modules/` | Mòduls funcionals (`demo/` d'exemple, `teacher/` panell docent) |
| `docs/` | `OKF_NODE_TEMPLATE.md` (node OKF + matriu de 5 criteris), `SESSION_LOG.md` |
| `NOTICE.md` | Art. 50 RIA, RGPD, art. 32 TRLPI |

