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
