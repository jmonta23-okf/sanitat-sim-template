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
| `referenceIds` | llista | 1–6 ids de `sampleReferences` |

**Categories d’error:** `seguretat` (Seguretat / Línia Vermella) · `normativa` (Normativa / cita
falsa) · `intrusisme` (Intrusisme professional) · `concepte` (Concepte desactualitzat).

> **Procedència:** no cal escriure cap camp `provenance`/`verified`; si ho fas, el simulador
> l’ignora i força sempre `process:teacher-import-pending` (mai `human:`).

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

## 4. Com importar-lo i què passa després

1. Copia el JSON al panell docent → **Casos personalitzats** → **Valida i importa** (o puja el
   `.json`). Si hi ha errors, el simulador indica el camp exacte.
2. Els casos apareixen a la vista «Audita la IA» amb el distintiu **«Cas personalitzat local»** i el
   xip **⏳ Pendent revisió**.
3. **Abans de fer-los servir a examen**, el docent titular ha de revisar el contingut (normativa,
   terminologia, seguretat). Només aleshores es poden considerar validats.
4. Per esborrar-los: botó **«Esborra els casos personalitzats»** (només afecta aquest navegador).
