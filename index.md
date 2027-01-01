---
okf_version: "0.3"
id: SIM-BUNDLE
title: "Sanitat-SIM Template"
type: Bundle
repo_url: "https://github.com/jmonta23-okf/sanitat-sim-template"
demo_url: "https://sanitat-sim-template.jmonta23.workers.dev"
license: CC BY-SA 4.0
ai_runtime: false
miae_version: "2.1"
---

# Bundle OKF · Sanitat-SIM Template

Índex descriptiu del bundle de coneixement de la **plantilla** de simuladors sanitaris.
Versió **v2.1.0** · OKF **0.3** (trust/freshness). No és un simulador acabat: és la capa comuna
(marc curricular configurable LOE/LOGSE, RGPD, exportació zod, panell docent, PWA), un motor
genèric «Audita la IA» amb 3 casos d’exemple, la **consola de torn WorkstationBar** (rang, XP, ratxa i progrés del torn amb 5 presets de tema) i el **MissionRunner** amb 5 mecàniques i «Informe de Torn».

## Documents principals

| Document | Contingut |
|:---------|:----------|
| [`README.md`](README.md) | Visió general, crear un simulador en 5 passos, stack, privadesa, qualitat |
| [`NOTICE.md`](NOTICE.md) | Art. 50 RIA, OIA-04/05/07, MIAE v2.1, OKF v0.3, RGPD, art. 32 TRLPI |
| [`AGENTS.md`](AGENTS.md) | Regles per a agents: DoD, human-in-the-loop, anti-al·lucinació |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Com contribuir (docents i desenvolupament) |
| [`docs/OKF_NODE_TEMPLATE.md`](docs/OKF_NODE_TEMPLATE.md) | Plantilla de node OKF + matriu de 5 criteris |
| [`docs/PAQUET_LLM_CASOS.md`](docs/PAQUET_LLM_CASOS.md) | Paquet LLM per generar casos «Audita la IA» en JSON |
| [`docs/SESSION_LOG.md`](docs/SESSION_LOG.md) | Registre de sessions (fins a v2.1.0) |

## Decisions d’arquitectura (ADR)

- [`docs/adr/0001-zero-ia-runtime.md`](docs/adr/0001-zero-ia-runtime.md) — Zero IA en temps d’execució.
- [`docs/adr/0002-marc-curricular-configurable.md`](docs/adr/0002-marc-curricular-configurable.md) — LOE (MP/RA/CA) o LOGSE (Crèdits/OT/IA) via `simulatorConfig.ts`.
- [`docs/adr/0003-offline-pwa-wrangler.md`](docs/adr/0003-offline-pwa-wrangler.md) — Offline-first: PWA + Service Worker + Wrangler.

## Estat de confiança (OKF v0.3)

- Les referències d’exemple i el cas d’«Audita la IA» porten `OkfProvenance` **sense `verified`**
  (`unverified` → «⏳ Pendent de revisió docent») i `staleAfter: 2027-06-30`.
- Només el prefix `human:` compta com a revisió docent feta localment; els casos personalitzats
  queden pendents (`process:teacher-import-pending`) i les revisions declarades dins un
  `ClassroomPack` es mostren «📄 Revisió declarada al fitxer» (`declared-in-pack`).
- Navegació i rutes dinàmiques a partir de `modules[]`; `curriculumFramework` personalitza les
  etiquetes del peu i la documentació.
- **WorkstationBar (v2.0.0):** rang professional, XP d’evidències reals, ratxa de seguretat, progrés
  del torn, so WebAudio OFF per defecte i 5 *presets* de tema (`teal`, `clinical-blue`,
  `pharmacy-emerald`, `emergency-red`, `slate`). **MissionRunner:** 5 mecàniques en JSON
  (`dialogue`, `sequence`, `classify`, `inspect`, `numeric_check`), progrés persistent i
  «Informe de Torn» amb `ReferenceList`, `TrustBadge` i XP coherent.
- **v2.1.0:** recompte d’intents per missió (`markRedLine`), `Llei 41/2002` + RGPD art. 4.5, llindar d’aprovació i passos indispensables, retroacció formativa amb rectificació immediata (`firstResult`/`rectified`/`firstRedLine`), `StudentHome` (`#/inici`), panell docent en 4 pestanyes accessibles (Seguiment, Biblioteca, Editor Visual no-code, Distribució i privadesa), navegació amb `pushState`/`popstate` i feedback amb `aria-live`.
- Tests: Vitest 20 fitxers · 235 tests; Playwright E2E 8 tests (`tests/e2e/classroom.spec.ts`);
  verificació de derivat (`npm run verify:derivative`) al CI.
- **MIAE v2.1:** Desenvolupament Nivell 4 (cocreació humà-IA) · Ús d’alumnat Nivell 0 (sense IA).
