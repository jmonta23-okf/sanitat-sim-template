# NOTICE — Sanitat-SIM Template

**Autor i titular dels drets:** Josep Montañà Piqué
**Repositori:** <https://github.com/jmonta23-okf/sanitat-sim-template>
**Llicència dual:** codi sota GNU GPL v3.0 (`LICENSE`) · documentació i continguts sota CC BY-SA 4.0 (`LICENSE-CONTENT.md`)

---

## 1. Declaració transparent d'ús d'IA (art. 50 RIA)

> **Reglament (UE) 2024/1689 d'Intel·ligència Artificial (RIA / AI Act)** — obligacions de transparència per a sistemes d'IA (art. 50) i calendari d'aplicació establert amb el **Reglament (UE) 2026/1744** (*Digital Omnibus on AI*):
>
> - **Art. 5 (pràctiques prohibides) i art. 4 (alfabetització en IA) en la seva redacció inicial: 2 de febrer de 2025.** El **Reglament (UE) 2026/1744** en fixa la redacció aplicable des del **27 de juliol de 2026** (art. 4, alfabetització en IA).
> - **Art. 50 (obligacions de transparència): 2 d'agost de 2026.**
> - **2 de desembre de 2026:** entren en vigor les **noves pràctiques prohibides de l'art. 5(1)(ba)–(bb)** i finalitza la pròrroga de l'**art. 111(4)** pel que fa al **marcatge de l'art. 50.2**.
> - **Annex III (sistemes d'IA d'alt risc, inclosa l'educació): 2 de desembre de 2027.**
> - **Annex I (sistemes d'IA d'alt risc integrats en productes): 2 d'agost de 2028.**
>
> Aquesta aplicació no incorpora cap sistema d'IA en temps d'execució, per tant no hi concorre cap d'aquestes obligacions; es documenta per transparència.

### 1.1 Què passa en temps d'execució

**No hi ha cap sistema d'IA en temps d'execució.** Aquesta plantilla i els simuladors que s'hi basen són **100 % deterministes i locals**:

- Tota la lògica (validació de payloads amb zod, evidències, insígnies, exportació CSV, càlcul de KPIs) és codi propi al mateix navegador.
- No es criden serveis externs d'IA, ni dades, ni per a respostes.
- El Service Worker, els panells i els càlculs funcionen sense connexió.
- Les dades de l'alumnat **no surten mai** del navegador (IndexedDB local).

Per tant, l'aplicació no constitueix un «sistema d'IA» sotmès a obligacions del RIA: és programari tradicional. Aquesta nota el documenta explícitament.

### 1.1.1 Garanties OIA, MIAE i OKF v0.3

| Codi | Compromís verificable |
|:-----|:----------------------|
| **OIA-04** | **Zero inferència emocional**: l'aplicació no analitza emocions, to de veu ni text lliure per inferir estats afectius. |
| **OIA-05** | **Zero qualificació automàtica per IA**: les insígnies i percentatges són formatius; la qualificació oficial és del docent. |
| **OIA-07** | **Declaració visible**: aquesta nota i el `LicenseFooter` de la interfície declaren l'absència d'IA en temps d'execució. |
| **OIA-29** | Els casos d'«Audita la IA» són **exemples estàtics**; cap IA s'executa en temps real i les dades d'alumnes no es pugen a eines externes. |
| **MIAE v2.1** | **Desenvolupament: Nivell 4** (cocreació humà-IA amb revisió docent final) · **Alumnat: Nivell 0** (sense IA). |
| **OKF v0.3** | **Trust/freshness**: les referències i els 3 casos d'exemple porten `OkfProvenance` (`generated`, `staleAfter`, `sources`) **sense `verified`** → estat `unverified` («⏳ Pendent de revisió docent»). Només el prefix `human:` compta com a revisió docent feta localment; els casos importats queden pendents (`process:teacher-import-pending`) i les revisions declarades dins d'un `ClassroomPack` es marquen `declared:` (`declared-in-pack`, «📄 Revisió declarada al fitxer», no verificada localment). `process:template-init` només s'usa si hi ha hagut una comprovació determinista real. |

### 1.2 Ús d'IA durant el desenvolupament (MIAE v2.1 · Nivell 4)

La plantilla s'ha **dissenyat i programat amb assistència d'eines d'IA com a suport de desenvolupament** (generació i revisió de codi, redacció i revisió de documentació). El procés ha estat **home-màquina (human-in-the-loop)**:

- **Decisió pedagògica, disseny curricular, validació normativa i revisió final:** responsabilitat exclusiva de **Josep Montañà Piqué**, que ha revisat tots els continguts.
- Les eines d'IA no són un component del producte lliurat; no s'executen quan l'alumne o el docent fan servir el simulador.

### 1.3 Contingut

El glossari, les referències i els textos d'exemple són **formatius** o citació de normativa pública. **No és consell professional** i no ha de fer-se servir per a decisions assistencials.

---

## 2. Protecció de dades personals (RGPD / LOPDGDD) i *Orientacions IA 2026*

El simulador tracta únicament **dades pseudonimitzades** (codi/àlies d'alumne) que es queden al navegador. Mesures tècniques incorporades:

| Mesura | Implementació |
|:-------|:--------------|
| **Cap sortida de dades** | Tot en IndexedDB / memòria; cap petició a servidors propis ni de tercers (tampoc Google Fonts: tipografies del sistema). |
| **Pànic RGPD en 2 passos** | Diàleg accessible (no `window.confirm`) amb confirmació escrivint `ESBORRAR`. **Alumne:** esborra només les dades del codi actiu (les seves accions, reflexió, intents i perfil), sense tocar els casos personalitzats del docent, el mapa àlies↔NIA ni altres alumnes. **Docent (només des del panell, protegit pel PIN):** esborrat total del navegador. En tots dos casos es **preserva la caché app-shell del Service Worker** per mantenir el mode offline. |
| **Exportació pseudonimitzada per defecte** | El payload surt només amb `studentId` (codi/àlies) i **omet el camp `studentAlias`**. Si el docent relaciona el codi amb un NIA (mapa local o CSV amb NIA activat expressament), deixa de ser anònima i passa a ser **dada personal identificativa**: el CSV agregat surt **sense NIA per defecte**. |
| **Identificació de l'alumnat** | El camp d'accés demana «codi o àlies d'alumne (no escriguis nom i cognoms ni DNI)» i rebutja DNI/NIE i espais. |
| **Prohibició de pujar JSONs d'alumnes a IA externa** | Avís permanent al panell docent i al resum de l'alumne (`DataSensitivityWarning`). |
| **Sessions docents** | `sessionStorage` (caduca en tancar la pestanya) i botó «Canviar de perfil». El PIN és un bloqueig d'UX, no seguretat. |
| **Mapa àlies↔NIA** | Opcional, local del docent, sense DNI en clar; no s'exporta mai amb els payloads de l'alumnat. |
| **Minimització** | Només es guarden les accions necessàries per a l'avaluació per evidències (modul, acció, data, durada, error). |

**Referència oficial:** *Generalitat de Catalunya. Departament d'Educació i Formació Professional. Orientacions per a l'ús de la intel·ligència artificial als centres educatius. 1a edició: setembre de 2026; publicada públicament el 10 de desembre de 2026. CC BY 4.0.* <https://hdl.handle.net/20.500.12694/8382>

Aquesta plantilla s'alinea amb aquestes orientacions: cap decisió avaluativa automatitzada, revisió humana obligatòria i transparència sobre l'ús d'IA en el desenvolupament.

---

## 3. Propietat intel·lectual, normativa i dret de cita (art. 13 i art. 32 TRLPI)

- **Art. 13 TRLPI (exclusió de protecció):** les **disposicions legals o reglamentàries** i els seus actes, acords, deliberacions i resolucions oficials **no són objecte de propietat intel·lectual**. El text de la normativa citada (RGPD, LOPDGDD, LO 3/2022, RD 659/2023, etc.) es cita per aquesta via, com a dret vigent.
- **Art. 32 TRLPI (cita i il·lustració docent):** per a la resta d'obres divulgades (manuals, guies, articles), les cites literals breus es fan a títol de **cita docent** amb finalitat il·lustrativa o docent, indicant la font i l'autoria.
- La resta de continguts didàctics, escenaris, textos i dades d'exemple són originals de l'autor, sota CC BY-SA 4.0.

---

## 4. Avaluació docent

L'aplicació **no substitueix l'avaluació del professorat**. Les puntuacions, insígnies i percentatges d'evidència són **gamificació formativa**. Qualsevol qualificació oficial derivada de la seva utilització resta **pendent del vist-i-plau del docent** del centre i ha d'atenir-se a la programació didàctica i a la normativa d'avaluació vigent.

---

## 5. Contacte i contribucions

- Issues: <https://github.com/jmonta23-okf/sanitat-sim-template/issues>
- Política d'aportacions: vegeu `CONTRIBUTING.md` i `AGENTS.md` (revisió humana obligatòria; res no es fusiona sense validació docent).
