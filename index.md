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
Versió **v1.1.0** · OKF **0.3** (trust/freshness). No és un simulador acabat: és la capa comuna
(marc curricular configurable LOE/LOGSE, RGPD, exportació zod, panell docent, PWA) i un motor
genèric «Audita la IA» amb un cas d’exemple.

## Documents principals

| Document | Contingut |
|:---------|:----------|
| [`README.md`](README.md) | Visió general, crear un simulador en 5 passos, stack, privadesa, qualitat |
| [`NOTICE.md`](NOTICE.md) | Art. 50 RIA, OIA-04/05/07, MIAE v2.1, OKF v0.3, RGPD, art. 32 TRLPI |
| [`AGENTS.md`](AGENTS.md) | Regles per a agents: DoD, human-in-the-loop, anti-al·lucinació |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Com contribuir (docents i desenvolupament) |
| [`docs/OKF_NODE_TEMPLATE.md`](docs/OKF_NODE_TEMPLATE.md) | Plantilla de node OKF + matriu de 5 criteris |
| [`docs/PAQUET_LLM_CASOS.md`](docs/PAQUET_LLM_CASOS.md) | Paquet LLM per generar casos «Audita la IA» en JSON |
| [`docs/SESSION_LOG.md`](docs/SESSION_LOG.md) | Registre de sessions (v1.0.0 i v1.1.0) |

## Decisions d’arquitectura (ADR)

- [`docs/adr/0001-zero-ia-runtime.md`](docs/adr/0001-zero-ia-runtime.md) — Zero IA en temps d’execució.
- [`docs/adr/0002-marc-curricular-configurable.md`](docs/adr/0002-marc-curricular-configurable.md) — LOE (MP/RA/CA) o LOGSE (Crèdits/OT/IA) via `simulatorConfig.ts`.
- [`docs/adr/0003-offline-pwa-wrangler.md`](docs/adr/0003-offline-pwa-wrangler.md) — Offline-first: PWA + Service Worker + Wrangler.

## Estat de confiança (OKF v0.3)

- Les referències d’exemple i el cas d’«Audita la IA» porten `OkfProvenance` amb
  `verified.by: process:template-init` (verificació automàtica) i `staleAfter: 2027-06-30`.
- Només el prefix `human:` compta com a revisió docent. Els casos importats queden com a
  `process:teacher-import-pending` fins que el docent titular els revisi.
- **MIAE v2.1:** Desenvolupament Nivell 4 (cocreació humà-IA) · Ús d’alumnat Nivell 0 (sense IA).
