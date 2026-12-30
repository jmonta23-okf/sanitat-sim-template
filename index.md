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
Versió **v2.0.0-alpha.2** · OKF **0.3** (trust/freshness). No és un simulador acabat: és la capa comuna
(marc curricular configurable LOE/LOGSE, RGPD, exportació zod, panell docent, PWA) i un motor
genèric «Audita la IA» amb 3 casos d’exemple.

## Documents principals

| Document | Contingut |
|:---------|:----------|
| [`README.md`](README.md) | Visió general, crear un simulador en 5 passos, stack, privadesa, qualitat |
| [`NOTICE.md`](NOTICE.md) | Art. 50 RIA, OIA-04/05/07, MIAE v2.1, OKF v0.3, RGPD, art. 32 TRLPI |
| [`AGENTS.md`](AGENTS.md) | Regles per a agents: DoD, human-in-the-loop, anti-al·lucinació |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Com contribuir (docents i desenvolupament) |
| [`docs/OKF_NODE_TEMPLATE.md`](docs/OKF_NODE_TEMPLATE.md) | Plantilla de node OKF + matriu de 5 criteris |
| [`docs/PAQUET_LLM_CASOS.md`](docs/PAQUET_LLM_CASOS.md) | Paquet LLM per generar casos «Audita la IA» en JSON |
| [`docs/SESSION_LOG.md`](docs/SESSION_LOG.md) | Registre de sessions (fins a v2.0.0-alpha.2) |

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
- Navegació i rutes dinàmiques a partir de `modules[]` (v1.3.0); `curriculumFramework` personalitza
  les etiquetes del peu i la documentació.
- Tests: Vitest 19 fitxers · 220 tests; Playwright E2E 4 tests (`tests/e2e/classroom.spec.ts`);
  verificació de derivat (`npm run verify:derivative`) al CI.
- **MIAE v2.1:** Desenvolupament Nivell 4 (cocreació humà-IA) · Ús d’alumnat Nivell 0 (sense IA).
