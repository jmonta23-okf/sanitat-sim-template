# Plantilla de node OKF · tipus `Simulador`

Aquesta plantilla descriu el node OKF que ha d'acompanyar cada simulador derivat
de `sanitat-sim-template`. Substitueix els valors entre `<…>` i valida el YAML
amb l'eina habitual del vault abans de publicar-lo.

```yaml
---
id: <CICLE>-SIM-01
type: Simulador
title: "<Nom del simulador>"
short_name: "<Nom curt>"
version: "1.0.0"
status: actiu
license: CC BY-SA 4.0
cycle: "<Cicle formatiu>"
cycle_code: "<CODI-CICLE>"
legal_framework: "LO 3/2022, de 31 de març, d’ordenació i integració de la Formació Professional"
normative_reference: "RD 659/2023, de 18 de juliol, pel qual es desplega l’ordenació del Sistema de Formació Professional"
data_reference_date: 2026-12-01
repo_url: "https://github.com/jmonta23-okf/<repo>"
demo_url: "https://<repo>.jmonta23.workers.dev"
modules:
  - id: <modul-id>
    label: "<Nom del mòdul>"
    ra_tags: [RA1]
    route: "/<modul>"
glossary_terms:
  - <terme-1>
  - <terme-2>
  - <terme-3>
references:
  - id: <ref-id>
    title: "<Títol oficial>"
    publisher: "<Organisme>"
    year: "2026"
    url: "https://<font-oficial>"
ai_runtime: false
miae: "v2.1 — Desenvolupament: Nivell 4 (cocreació humà-IA) · Alumnat: Nivell 0 (sense IA)"
oia: [OIA-04, OIA-05, OIA-07, OIA-29]
okf_trust:
  verified_by: "process:template-init"   # canvia a "human:<docent>" NOMÉS amb revisió humana real
  stale_after: 2027-06-30                # ISO YYYY-MM-DD (freshness OKF v0.3)
  human_reviewed: false
human_in_the_loop: true
tags: [simulador, formacio-professional, sanitari, okf]
---

# <Nom del simulador>

## Finalitat

<Què ha de saber fer l'alumnat en acabar; a quin RA/CA dona evidència.>

## Mòduls

| Mòdul | Ruta | Rols | RA |
|:------|:-----|:-----|:---|
| <label> | `/<modul>` | student_year1, student_year2 | RA1 |

## Dades i privadesa

- Dades 100 % locals (IndexedDB); exportació pseudonimitzada per defecte (`schemaVersion: 1`).
- Cap IA en temps d'execució; ús d'IA només com a suport de desenvolupament (vegeu `NOTICE.md`).
- Pànic RGPD en 2 passos (escriure `ESBORRAR`): l’alumne esborra només les seves dades; l’esborrat total del navegador és exclusiu del docent. Sempre es preserva la caché offline.

## Avaluació

<Com s'avalua amb evidències reals (`actionLogs`) i insígnies formatives.>

## Governança OKF v0.3 (trust/freshness)

- `verified.by` només pot començar per `human:` si una persona ha revisat el node localment. La
  verificació automàtica determinista es marca `process:template-init`; els 3 casos d'exemple i els casos
  importats pel docent **no** porten `verified` (queden `unverified` → «⏳ Pendent de revisió
  docent»). Les revisions declarades dins un `ClassroomPack` es marquen `declared:` (`declared-in-pack`).
  `machine-confirmed` només s'usa quan hi ha hagut una comprovació determinista real.
- `stale_after` fixa la data de caducitat (p. ex. `2027-06-30`, curs 2026-2027): passada aquesta
  data, l'estat de confiança passa a `stale` i cal revisar el contingut.
```

---

## Matriu de 5 criteris per avaluar candidats a simulador

Abans de crear un simulador nou, puntua el candidat de l'1 al 5 en cada criteri
(5 = molt favorable). **Llindar orientatiu: 18/25** per tirar endavant; si algun
dels tres primers criteris baixa de 3, descarta'l o replanteja'n l'abast.

| # | Criteri | Pregunta que respon | 1 (baix) | 5 (alt) |
|:-:|:--------|:---------------------|:---------|:--------|
| 1 | **Procedimental** | Es pot practicar un *procediment* (no només memoritzar)? | Només teoria | Procediment seqüencial amb decisions |
| 2 | **Repetibilitat** | L'alumnat el pot repetir tantes vegades com calgui sense cost ni risc? | Una sola vegada | Iteració lliure i segura |
| 3 | **Complexitat interactiva** | Cal interactuar amb dades, estats o casos reals del mòdul? | 1 clic | Flux amb estat, errors i feedback |
| 4 | **Dades disponibles** | Hi ha dades públiques/sintètiques suficients i verificables? | No n'hi ha | Fonts oficials abundants |
| 5 | **Mida de mercat** | El fan servir altres cicles/centres o només un grup? | Un grup | Diversos cicles i centres |

### Buit per puntuar el candidat

| Criteri | Puntuació (1–5) | Justificació breu |
|:--------|:----------------:|:------------------|
| Procedimental | | |
| Repetibilitat | | |
| Complexitat interactiva | | |
| Dades disponibles | | |
| Mida de mercat | | |
| **Total** | **/25** | |

Un cop aprovat el candidat:

1. Crea el repo amb **Use this template**.
2. Edita `src/config/simulatorConfig.ts` (vegeu el `README.md`, pas 2).
3. Actualitza aquest node OKF amb els mòduls i les referències reals.
4. Passa la regla anti-al·lucinació d'`AGENTS.md` a totes les cites normatives.
