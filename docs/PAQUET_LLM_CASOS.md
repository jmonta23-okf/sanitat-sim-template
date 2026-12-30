# Paquet LLM de casos · Sanitat-SIM Template («El factor Montse»)

Aquest document és **autocontingut**: amb una eina d’IA de propòsit general (o escrivint a mà)
pots generar **nous casos «Audita la IA»** en format JSON i importar-los al panell docent.
No cal saber programar.

> **Important:** aquesta plantilla és **agnòstica de cicle**. El docent ha d’indicar el **marc
> curricular** del seu cicle (LOE: `MP`/`RA`/`CA` · LOGSE: `Crèdits`/`OT`/`IA`) i el tema concret
> abans de generar el cas. Adapta les referències (`referenceIds`) a les del teu `simulatorConfig.ts`.

> **On s’importen?** Panell docent → bloc **«Casos personalitzats»** → enganxa el JSON o puja un
> fitxer `.json`. Els casos es desen **només al navegador del docent** i queden marcats com a
> **pendents de revisió docent** (`process:teacher-import-pending`): no compten com a validats
> fins que una persona els revisi.

---

## 1. Regles obligatòries

1. **Marc curricular:** fes servir la terminologia del cicle indicat (LOE o LOGSE). No barregis
   sigles dels dos marcs.
2. **Català normatiu**, sense castellanismes ni sigles inventades.
3. **Cap dada real**: no hi posis noms de pacients o alumnes reals, DNI, NIE, telèfons, adreces ni
   cap dada identificable. Fes servir «Pacient 1», «l’alumne», «la companya», etc.
4. **Anti-al·lucinació**: no citis decrets, lleis, articles ni normes que no existeixin o que
   estiguin superades. Contrasta sempre amb el **BOE**, el **DOGC** o l’organisme oficial
   corresponent. Si no ho pots verificar, no ho escriguis.
5. **Referències permeses:** fes servir **només** els `id` de `sampleReferences` del teu
   `simulatorConfig.ts`. Per defecte la plantilla porta: `rgpd`, `lopdgdd`. Si necessites una
   referència nova, afegeix-la primer a la configuració.
6. Cada cas ha de tenir **un únic `id`** en minúscules, sense accents i amb guions
   (`el-meu-cas-1`). No pot coincidir amb cap cas ja existent.
7. **1 o 2 afirmacions falses** de les 4. Les falses han de tenir explicació; marca `critical: true`
   quan deixar-la passar sigui un error greu (Línia Vermella).

---

## 2. Esquema JSON (`kind: "ai-audit"`)

```json
{
  "okf_version": "0.3",
  "cases": [
    {
      "kind": "ai-audit",
      "id": "el-meu-cas-1",
      "title": "Títol curt del cas",
      "unit": "RA1",
      "scenario": "Frase que introdueix la resposta plausible d’una IA de propòsit general.",
      "category": "seguretat",
      "statements": [
        { "text": "Afirmació certa 1.", "isFalse": false, "explanation": "Per què és certa." },
        { "text": "Afirmació falsa i perillosa.", "isFalse": true, "critical": true, "explanation": "Per què és falsa i perillosa." },
        { "text": "Afirmació certa 2.", "isFalse": false, "explanation": "Per què és certa." },
        { "text": "Afirmació falsa (cita inventada).", "isFalse": true, "explanation": "Per què és falsa." }
      ],
      "explanation": "Resum del que ha de detectar l’alumnat.",
      "referenceIds": ["rgpd"]
    }
  ]
}
```

| Camp | Tipus | Regles |
|:-----|:------|:-------|
| `kind` | text | Sempre `"ai-audit"` |
| `id` | text | 3–60 caràcters, `^[a-z0-9-]+$`, únic |
| `title` | text | 5–140 caràcters |
| `unit` | text | Opcional (1–40 caràcters): etiqueta del marc curricular (`RA1`, `OT1`, `Unitat 1`…). Si falta, s’usa el `cycleCode` |
| `scenario` | text | 20–900 caràcters |
| `category` | text | `seguretat` · `normativa` · `intrusisme` · `concepte` |
| `statements` | llista | **Exactament 4** afirmacions; **1 o 2** amb `isFalse: true` |
| `statements[].critical` | booleà | Opcional: `true` si deixar-la passar és Línia Vermella |
| `explanation` | text | 20–900 caràcters |
| `referenceIds` | llista | 1–6 ids de `sampleReferences` (opcional si s'aporten `sources`) |
| `sources` | llista | 1–6 **fonts pròpies** completes: `{ label, organism, citation, url? }` (URL amb `https://`) |

**Categories d’error:** `seguretat` (Seguretat / Línia Vermella) · `normativa` (Normativa / cita
falsa) · `intrusisme` (Intrusisme professional) · `concepte` (Concepte desactualitzat).

> **Procedència:** no cal escriure cap camp `provenance`/`verified`; si ho fas, el simulador
> l’ignora: el cas queda **pendent de revisió docent** (`unverified`, sense `verified`). Només el
> propi docent, des del seu navegador («He revisat aquest cas»), atorga `human:` («✓ Validat
> docent»). Les revisions que arriben dins un `ClassroomPack` es mostren com a
> **«📄 Revisió declarada al fitxer»** (`declared-in-pack`), no verificades localment.

---

## 3. Prompt llest per enganxar a una IA de propòsit general

```text
Ets docent d'un cicle formatiu de Formació Professional (Catalunya).
Marc curricular: [LOE (MP/RA/CA) | LOGSE (Crèdits/OT/IA)].
Tema del cas: [escriu aquí el tema que vols treballar].
Genera UN cas nou en JSON vàlid per a un simulador de pensament crític amb aquestes regles:
- Terminologia del marc curricular indicat, català normatiu.
- Cap dada real de persones: fes servir "Pacient 1", "l'alumne", etc.
- Anti-al·lucinació: no citis normes ni guies inexistents o superades.
- Camps exactes: [enganxa aquí l'esquema de §2].
- Fes servir només aquests referenceIds: [tria'ls de §1 punt 5].
- Retorna NOMÉS el JSON, sense text addicional ni comentaris.
```

---

## 4. Circuit complet en 3 passos (docent → alumne)

1. **Generar/importar el fitxer de casos.** Copia el JSON al panell docent → **Casos personalitzats**
   → **Valida i importa** (o puja el `.json`). Si hi ha errors, el simulador indica el camp exacte.
   Tot cas importat queda **«⏳ Pendent de revisió docent»** (encara que el JSON intenti dir `human:`).
2. **Revisar.** Desplega el cas per veure l’escenari, totes les afirmacions (amb quines són falses i
   les explicacions) i les fonts; el botó **«He revisat aquest cas»** és dins del detall (pots
   indicar les teves inicials o el teu identificador; per defecte `docent`). El xip passa a
   **«✓ Validat docent»**. Si re-importes o edites el cas, torna automàticament a pendent.
3. **Exportar el paquet d'aula i compartir-lo.** Botó **«Exportar paquet d'aula (.json)»** (tots els
   casos o només els revisats; si n'hi ha de pendents, t'avisa i al paquet hi consten com a
   pendents). Comparteix el `.json` amb l'alumnat per **Moodle o Classroom**: a la pantalla
   d'activitats, l'alumne clica **«Carregar paquet de l'aula (.json)»** (sense PIN docent), el paquet
   es desa al seu navegador i els casos apareixen a la seva llista amb l'etiqueta del paquet i
   l'estat **«📄 Revisió declarada al fitxer»** (si el paquet porta revisió) o **«⏳ Pendent de
   revisió docent»** (mai «Validat docent» a l'alumne: la validació local només és del docent al
   seu navegador).

> Els casos personalitzats es desen **només al navegador** (localStorage): no surten a cap servidor.
> Per esborrar-los: botó **«Esborra els casos personalitzats»** (docent) o **«Neteja el paquet
> carregat»** (alumne).


## Missions (`missions`) — MissionRunner

El fitxer importat pel docent també pot portar `"missions": [ … ]` (o un fitxer només amb missions). Cada missió té `kind: "mission"`, `id`, `title`, `tier` (`bronze`/`silver`/`gold`), `briefing`, `steps[]`, `curriculumTags?` i `referenceIds` o `sources` pròpies (`https:`). Paquets antics només amb `cases` continuen sent vàlids.

Els 5 tipus de pas són:

1. `dialogue`: `{ id, kind: "dialogue", speaker, speakerRole, prompt, options: [{ id, text, isCorrect, redLine?, feedback }] }` — les opcions es barregen deterministament per alumne.
2. `sequence`: `{ id, kind: "sequence", instruction, items: [{ id, label }], correctOrder: [ids], redLineOnError?, explanation }` — els botons d’origen no porten números.
3. `classify`: `{ id, kind: "classify", instruction, buckets: [{ id, label }], items: [{ id, label, correctBucketId, redLineIfWrong?, explanation }] }` — assignació accessible amb `<select>` (teclat).
4. `inspect`: `{ id, kind: "inspect", instruction, documentTitle, documentText, statements: [{ id, text, isFalse, critical?, explanation }], explanation }` — les afirmacions falses es barregen; fals positiu penalitza i ometre una crítica és Línia Vermella.
5. `numeric_check`: `{ id, kind: "numeric_check", instruction, parameterLabel, unit, expectedValue, tolerance, redLineIfOutOfRange?, explanation }` — accepta coma o punt decimal i tolerància amb èpsilon `1e-9`.

El docent revisa la missió sencera dins el panell (`<details>` amb tots els passos) abans de clicar «He revisat aquesta missió». Al paquet exportat la revisió viatja com a `declared:` («Revisió declarada al fitxer») i mai com a `human:` local.
