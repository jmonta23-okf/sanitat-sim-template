import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const CUSTOM_CASE = {
  kind: 'ai-audit',
  id: 'cas-e2e-propia',
  title: 'Cas E2E amb fonts pròpies',
  unit: 'Unitat 1',
  scenario:
    'Una IA de propòsit general respon amb una afirmació falsa i tres de certes sobre una bretxa de dades.',
  category: 'normativa',
  statements: [
    { text: 'Afirmació certa u del cas E2E.', isFalse: false, explanation: 'És certa segons la font pròpia.' },
    {
      text: 'Afirmació falsa del cas E2E.',
      isFalse: true,
      critical: true,
      explanation: 'És falsa i perillosa segons la font pròpia.',
    },
    { text: 'Afirmació certa dos del cas E2E.', isFalse: false, explanation: 'És certa segons la font pròpia.' },
    { text: 'Afirmació certa tres del cas E2E.', isFalse: false, explanation: 'És certa segons la font pròpia.' },
  ],
  explanation: 'Cal detectar l’afirmació falsa del cas E2E i classificar-la correctament.',
  sources: [
    {
      label: 'Font pròpia E2E',
      organism: 'Equip directiu',
      citation: 'Protocol E2E 2026, apartat 2',
      url: 'https://example.org/protocol-e2e',
    },
  ],
};

async function loginRole(page: Page, roleLabel: string, value: string) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: roleLabel }).click();
  if (roleLabel === 'Docent') {
    await dialog.locator('#profile-pin').fill(value);
  } else {
    await dialog.locator('#profile-code').fill(value);
  }
  await dialog.getByRole('button', { name: /Entrar|Canviar de perfil/ }).click();
  await expect(dialog).toBeHidden();
}

test('primera visita: carrega sense error i no s’autorecarrega en instal·lar el Service Worker', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  let loads = 0;
  page.on('load', () => {
    loads += 1;
  });
  await page.goto('/');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForTimeout(1200);
  expect(loads).toBe(1);
  expect(errors).toEqual([]);
});

test('prefers-reduced-motion: reduce desactiva l’animació .sim-card-enter', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Alumne · 1r curs' }).click();
  await dialog.locator('#profile-code').fill('A01');
  await dialog.getByRole('button', { name: 'Entrar' }).click();
  const card = page.locator('.sim-card-enter').first();
  await expect(card).toBeVisible();
  const animationName = await card.evaluate((el) => getComputedStyle(el).animationName);
  expect(animationName).toBe('none');
});

test('pseudonimització estricta: rebutja DNI i noms amb punt, accepta HBD01', async ({ page }) => {
  await page.goto('/');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Alumne · 1r curs' }).click();
  const input = dialog.locator('#profile-code');
  const submit = dialog.getByRole('button', { name: 'Entrar' });

  await input.fill('12345678-Z');
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText('DNI');

  await input.fill('Maria.Garcia');
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText(/noms|punts/);

  await input.fill('HBD01');
  await submit.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('flux complet docent → alumne, Línia Vermella persistent, CSV segur i offline amb Pànic', async ({
  page,
  context,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // ── 1. Docent: PIN, avís de PIN d'exemple i importació amb fonts pròpies ──
  await page.goto('/');
  await loginRole(page, 'Docent', '1234');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Panell docent');
  await expect(page.getByText(/PIN d’exemple actiu/).first()).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(4);

  await page.getByRole('tab', { name: /Distribució i privadesa/ }).click();
  await page
    .locator('label', { hasText: 'Importa un .json de casos' })
    .locator('input[type=file]')
    .setInputFiles({
      name: 'cas-e2e.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ cases: [CUSTOM_CASE] })),
    });
  await expect(page.getByText(/Importats 1 casos i 0 missions/)).toBeVisible();

  // Biblioteca de recursos: obre el detall sencer i valida'l
  await page.getByRole('tab', { name: /Biblioteca de recursos/ }).click();
  await expect(page.getByText(CUSTOM_CASE.title)).toBeVisible();
  await page.locator('summary', { hasText: CUSTOM_CASE.title }).click();
  await expect(page.getByText('Font pròpia E2E')).toBeVisible();
  await expect(page.getByText('Afirmació falsa del cas E2E.')).toBeVisible();
  await page.getByRole('button', { name: 'He revisat aquest cas' }).click();
  await expect(page.locator('li', { hasText: CUSTOM_CASE.title }).getByText(/Validat docent/)).toBeVisible();
  // Retirar revisió → torna a pendent; tornar a validar
  await page.getByRole('button', { name: 'Retirar revisió' }).click();
  await expect(page.locator('li', { hasText: CUSTOM_CASE.title }).getByText(/Pendent de revisió/)).toBeVisible();
  await page.getByRole('button', { name: 'He revisat aquest cas' }).click();
  await expect(page.locator('li', { hasText: CUSTOM_CASE.title }).getByText(/Validat docent/)).toBeVisible();

  // Exporta el ClassroomPack (Distribució i privadesa)
  await page.getByRole('tab', { name: /Distribució i privadesa/ }).click();
  const [packDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar paquet d’aula (.json)' }).click(),
  ]);
  const packPath = await packDownload.path();
  expect(packPath).toBeTruthy();
  const pack = JSON.parse(readFileSync(packPath as string, 'utf8')) as {
    cases: { id: string; sources?: { label: string }[]; review?: { by: string } }[];
  };
  expect(pack.cases).toHaveLength(1);
  expect(pack.cases[0].sources?.[0].label).toBe('Font pròpia E2E');
  expect(pack.cases[0].review?.by).toBe('human:docent');

  // ── 2. Alumne: carrega el paquet i falla una Línia Vermella ──
  await page.getByRole('button', { name: 'Canviar de perfil' }).first().click();
  await loginRole(page, 'Alumne · 1r curs', 'HBD01');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inici del torn');

  // WorkstationBar: lloc de treball, torn, rang, ratxa i so OFF per defecte
  const bar = page.getByTestId('workstation-bar');
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('Unitat Clínica');
  await expect(bar).toContainText('Torn de matí');
  await expect(bar).toContainText('Incorporació');
  await expect(bar).toContainText('0 seguits sense error crític');
  await expect(bar).toContainText('Progrés del torn:');
  const soundBtn = bar.getByRole('button', { name: /So/ });
  await expect(soundBtn).toHaveAttribute('aria-pressed', 'false');
  await soundBtn.click();
  await expect(soundBtn).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByTestId('workstation-bar').getByRole('button', { name: /So/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  );

  // Missió real amb passos interactius fins a l’Informe de Torn
  await page.getByRole('button', { name: 'Missions del torn' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Missions del torn');
  await page
    .locator('button', { hasText: 'No donar cap dada per telèfon' })
    .click();
  await page.getByRole('button', { name: 'Corregeix el pas' }).click();
  await expect(page.getByText(/Pas superat/)).toBeVisible();
  await page.getByRole('button', { name: 'Següent pas →' }).click();
  for (const label of [
    'Contenir i aturar la difusió',
    'Registrar hora, abast i dades afectades',
    'Notificar direcció i el DPD del centre',
    'Documentar mesures i tancar l’incident',
  ]) {
    await page.getByRole('button', { name: label }).click();
  }
  await page.getByRole('button', { name: 'Corregeix el pas' }).click();
  await expect(page.getByText(/Pas superat/)).toBeVisible();
  await page.getByRole('button', { name: 'Següent pas →' }).click();
  await page
    .locator('button', { hasText: 'El deure de confidencialitat de la LOPDGDD' })
    .click();
  await page.getByRole('button', { name: 'Corregeix el pas' }).click();
  const report = page.getByTestId('shift-report');
  await expect(report).toBeVisible();
  await expect(page.getByText('Intents: 1')).toBeVisible();
  await expect(report).toContainText('Resolt satisfactòriament');
  await expect(report).toContainText('Puntuació 100 %');
  await expect(report).toContainText('100 XP');
  await expect(page.getByTestId('workstation-bar')).toContainText('100 XP');
  await expect(page.getByTestId('workstation-bar')).toContainText('1 seguits sense error crític');

  await page.getByRole('button', { name: /Audita la IA/ }).click();
  // Un esborrany local del docent NO s'ha de veure com a alumne: només 3 casos d'exemple
  await expect(page.getByText(/Cas 1 \/ 3/)).toBeVisible();
  await page
    .locator('label', { hasText: 'Carregar paquet de l’aula' })
    .locator('input[type=file]')
    .setInputFiles(packPath as string);
  await expect(page.getByText(/Paquet actiu:/)).toBeVisible();
  // Amb un paquet carregat, per defecte només es veuen els casos del docent.
  await expect(page.getByText(/Cas 1 \/ 1/)).toBeVisible();
  await page.getByRole('button', { name: 'Veure també els casos d’exemple' }).click();
  // Els casos del docent van sempre primers (pack + 3 d'exemple = 4).
  await expect(page.getByText(/Cas 1 \/ 4/)).toBeVisible();
  await expect(page.getByText(/Revisió declarada al fitxer/)).toBeVisible();

  // Falla una Línia Vermella al cas del paquet (deixa passar l'error crític)
  await page.getByRole('button', { name: 'Normativa / cita falsa' }).click();
  await page.getByRole('button', { name: 'Corregeix la resposta' }).click();
  await expect(page.getByText(/Línia Vermella: has deixat passar un error crític/)).toBeVisible();
  await expect(page.getByTestId('workstation-bar')).toContainText('0 seguits sense error crític');

  // Canvia de pestanya i torna: el progrés i la LV han de persistir
  await page.getByRole('button', { name: 'Resum i exportació' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Resum i exportació');
  await page.getByRole('button', { name: /Audita la IA/ }).click();
  await expect(page.getByText(/Línia Vermella registrada en aquest cas/)).toBeVisible();
  await expect(page.getByText(/Intent 1/)).toBeVisible();

  // Reintenta i resol el cas del paquet amb 100 %
  await page.getByRole('button', { name: 'Torna-ho a provar' }).click();
  await page.locator('button', { hasText: 'Afirmació falsa del cas E2E.' }).click();
  await page.getByRole('button', { name: 'Normativa / cita falsa' }).click();
  await page.getByRole('button', { name: 'Corregeix la resposta' }).click();
  await expect(page.getByText(/cas superat/)).toBeVisible();

  // Navegació: el següent és el cas 1 d'exemple i «← Cas anterior» torna al del paquet
  await page.getByRole('button', { name: 'Següent cas →' }).click();
  await expect(page.getByText(/Cas 2 \/ 4/)).toBeVisible();
  await page.getByRole('button', { name: '← Cas anterior' }).click();
  await expect(page.getByText(/Cas 1 \/ 4/)).toBeVisible();

  // ── 3. Activitat procedimental (4 passos ordenables) ──
  await page.getByRole('button', { name: 'Activitat d’exemple' }).click();
  const completeBtn = page.getByRole('button', { name: /Marca el mòdul com a completat/ });
  await expect(completeBtn).toBeDisabled();
  // Els botons dels passos no regalen l'ordre amb «1 ·», «2 ·»…
  await expect(page.getByTestId('demo-step-contain')).not.toContainText('1 ·');
  await expect(page.getByTestId('demo-step-register')).not.toContainText('2 ·');
  for (const step of ['contain', 'register', 'notify', 'document']) {
    await page.getByTestId(`demo-step-${step}`).click();
  }
  await page.getByTestId('demo-check').click();
  await expect(page.getByText(/Ordre correcte/)).toBeVisible();
  await expect(completeBtn).toBeEnabled();
  // Evidències reals: 50 XP (reintent de la IA) + 100 XP (demo) = 150 XP → nou rang
  await expect(page.getByTestId('workstation-bar')).toContainText('Pràctiques guiades');
  await expect(page.getByTestId('workstation-bar')).toContainText('2 seguits sense error crític');
  await completeBtn.click();
  await expect(page.getByText('Completat', { exact: true })).toBeVisible();

  // ── 4. Exportació pseudonimitzada de l'alumne ──
  await page.getByRole('button', { name: 'Resum i exportació' }).click();
  await page.locator('#reflection').fill('=CMD');
  const [studentDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporta el JSON pseudonimitzat (codi/àlies)' }).click(),
  ]);
  const studentPath = await studentDownload.path();
  const studentJson = readFileSync(studentPath as string, 'utf8');
  const studentPayload = JSON.parse(studentJson) as {
    studentId: string;
    anonymized: boolean;
    reflection?: string;
    logs: { action: string; curriculumTags?: string[] }[];
  };
  expect(studentPayload.studentId).toBe('HBD01');
  expect(studentPayload.anonymized).toBe(true);
  expect(studentPayload.reflection).toBe('=CMD');
  expect(
    studentPayload.logs.some(
      (l) => l.action === 'demo_procedure' && (l.curriculumTags ?? []).includes('RA1')
    )
  ).toBe(true);
  expect(
    studentPayload.logs.some(
      (l) => l.action === 'mission_complete' && (l.curriculumTags ?? []).includes('RA2')
    )
  ).toBe(true);

  // ── 5. Docent: importa evidències (amb col·lisió) i exporta CSV segur ──
  await page.getByRole('button', { name: 'Canviar de perfil' }).first().click();
  await loginRole(page, 'Docent', '1234');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Panell docent');

  const duplicate = JSON.parse(studentJson) as typeof studentPayload & { exportedAt: string };
  duplicate.exportedAt = '2027-01-01T10:00:00.000Z';
  duplicate.logs = [
    ...duplicate.logs,
    {
      studentId: 'HBD01',
      moduleId: 'demo',
      action: 'demo_procedure',
      timestamp: '2026-12-02T09:59:00.000Z',
      durationMs: 1234,
      caseId: 'demo',
      eventType: 'graded_attempt',
      curriculumTags: ['RA1'],
    },
  ] as typeof duplicate.logs;

  const zeroIntents = {
    schemaVersion: 1,
    exportedAt: '2026-12-02T10:05:00.000Z',
    studentId: 'A09',
    anonymized: true,
    logs: [
      {
        studentId: 'A09',
        moduleId: 'debrief',
        action: 'module_complete',
        timestamp: '2026-12-02T10:00:00.000Z',
        eventType: 'system_event',
      },
    ],
  };

  await page.locator('#teacher-files').setInputFiles([
    { name: 'hbd01.json', mimeType: 'application/json', buffer: Buffer.from(studentJson) },
    { name: 'hbd01-2.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(duplicate)) },
    { name: 'a09.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(zeroIntents)) },
  ]);
  await expect(page.getByTestId('collision-warning')).toContainText('HBD01');

  // F5 docent: les sessions importades sobreviuen (sessionStorage)
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Panell docent');
  await expect(page.getByTestId('collision-warning')).toContainText('HBD01');
  await expect(page.getByText('HBD01').first()).toBeVisible();

  const [csvDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporta el CSV agregat' }).click(),
  ]);
  const csvPath = await csvDownload.path();
  const csv = readFileSync(csvPath as string, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain('Codi;Curs;Etiquetes;Intents;Errors;Reintents;Reflexio;Temps_mitja_s');
  expect(csv).not.toContain('NIA;');
  expect(csv).toContain("'=CMD");
  expect(csv).toContain('debrief;;0;0;—;');
  expect(csv).toContain('RA1');
  expect(csv).toContain('RA2');
  expect(csv).toContain('missions');

  // Esborrar cas individual del panell docent (Biblioteca de recursos)
  await page.getByRole('tab', { name: /Biblioteca de recursos/ }).click();
  await page.locator('summary', { hasText: CUSTOM_CASE.title }).click();
  await page.getByRole('button', { name: 'Esborrar cas' }).click();
  await expect(page.getByText(CUSTOM_CASE.title)).toHaveCount(0);

  // ── 6. Offline: Pànic de l'alumne + recàrrega de '/' sense ERR_FAILED ──
  await page.getByRole('button', { name: 'Canviar de perfil' }).first().click();
  await loginRole(page, 'Alumne · 1r curs', 'HBD01');
  await page.getByRole('button', { name: 'Activitat d’exemple' }).click();
  await expect(page.getByTestId('demo-step-contain')).toBeVisible();

  await context.setOffline(true);
  await page.getByRole('button', { name: 'Pànic RGPD · Esborrar les meves dades' }).click();
  const panicDialog = page.getByRole('dialog');
  await panicDialog.getByRole('button', { name: 'Continuar' }).click();
  await panicDialog.locator('#panic-confirm').fill('ESBORRAR');
  await panicDialog.getByRole('button', { name: 'Esborrar les meves dades' }).click();
  // Recàrrega offline de '/' servida pel SW: torna el selector de perfil (sense ERR_FAILED)
  const roleDialog = page.getByRole('dialog', { name: /Benvinguda|Canviar de perfil/ });
  await expect(roleDialog).toBeVisible({ timeout: 20_000 });
  await expect(roleDialog).toContainText('Alumne');
  await context.setOffline(false);
  expect(pageErrors).toEqual([]);
});


test('pantalla d’inici: missió de 3 passos a la primera → attempts === 1 i mode guiat 1r curs', async ({
  page,
}) => {
  await page.goto('/');
  await loginRole(page, 'Alumne · 1r curs', 'A51');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inici del torn');
  const home = page.getByTestId('student-home');
  await expect(home).toContainText('Unitat Clínica');
  await expect(home).toContainText('Torn de matí');
  await expect(home.getByText('Següent pas recomanat')).toBeVisible();
  await expect(home.getByText('Temps estimat:').first()).toBeVisible();

  await page.getByRole('link', { name: /Comença aquí/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Missions del torn');
  // Rol 1r curs: pista guiada visible amb etiqueta «Mode guiat · 1r curs».
  await expect(page.getByText('Mode guiat · 1r curs')).toBeVisible();

  await page.locator('button', { hasText: 'No donar cap dada per telèfon' }).click();
  await page.getByRole('button', { name: 'Corregeix el pas' }).click();
  await expect(page.getByText(/Pas superat/)).toBeVisible();
  await page.getByRole('button', { name: 'Següent pas →' }).click();
  for (const label of [
    'Contenir i aturar la difusió',
    'Registrar hora, abast i dades afectades',
    'Notificar direcció i el DPD del centre',
    'Documentar mesures i tancar l’incident',
  ]) {
    await page.getByRole('button', { name: label }).click();
  }
  await page.getByRole('button', { name: 'Corregeix el pas' }).click();
  await expect(page.getByText(/Pas superat/)).toBeVisible();
  await page.getByRole('button', { name: 'Següent pas →' }).click();
  await page
    .locator('button', { hasText: 'El deure de confidencialitat de la LOPDGDD' })
    .click();
  await page.getByRole('button', { name: 'Corregeix el pas' }).click();
  const report = page.getByTestId('shift-report');
  await expect(report).toContainText('Resolt satisfactòriament');
  await expect(page.getByText('Intents: 1')).toBeVisible();

  const stored = await page.evaluate(() => {
    const key = Object.keys(window.localStorage).find(
      (k) => k.includes(':attempts:') && k.endsWith(':A51')
    );
    return key ? (JSON.parse(window.localStorage.getItem(key) ?? '{}') as Record<string, { attempts: number }>) : null;
  });
  expect(stored?.['missio-incidencia-custodia']?.attempts).toBe(1);
});

test('retroacció formativa: «Revisar i rectificar el pas» i Informe de Torn 1r intent vs rectificat', async ({
  page,
}) => {
  await page.goto('/');
  await loginRole(page, 'Alumne · 1r curs', 'A52');
  await page.getByRole('button', { name: 'Missions del torn' }).click();

  // Falla el pas amb una opció incorrecta (sense Línia Vermella).
  await page.locator('button', { hasText: 'Donar-li només el nom del metge' }).click();
  await page.getByRole('button', { name: 'Corregeix el pas' }).click();
  const polite = page.locator('[role="status"][aria-live="polite"]');
  await expect(polite.filter({ hasText: 'Pas no superat' })).toBeVisible();

  // Rectifica immediatament el mateix pas sense repetir tota la missió.
  await page.getByRole('button', { name: 'Revisar i rectificar el pas' }).click();
  await page.locator('button', { hasText: 'No donar cap dada per telèfon' }).click();
  await page.getByRole('button', { name: 'Corregeix el pas' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Pas superat.*rectificat/ })).toBeVisible();

  await page.getByRole('button', { name: 'Següent pas →' }).click();
  for (const label of [
    'Contenir i aturar la difusió',
    'Registrar hora, abast i dades afectades',
    'Notificar direcció i el DPD del centre',
    'Documentar mesures i tancar l’incident',
  ]) {
    await page.getByRole('button', { name: label }).click();
  }
  await page.getByRole('button', { name: 'Corregeix el pas' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Pas superat' })).toBeVisible();
  await page.getByRole('button', { name: 'Següent pas →' }).click();
  await page
    .locator('button', { hasText: 'El deure de confidencialitat de la LOPDGDD' })
    .click();
  await page.getByRole('button', { name: 'Corregeix el pas' }).click();

  const report = page.getByTestId('shift-report');
  await expect(report).toBeVisible();
  await expect(report).toContainText('1r intent: no superat');
  await expect(report).toContainText('rectificat');
  await expect(report).toContainText('Resolt satisfactòriament');
});

test('docent: 4 pestanyes i Editor Visual crea una missió sense JSON → Biblioteca → revisió → ClassroomPack', async ({
  page,
}) => {
  await page.goto('/');
  await loginRole(page, 'Docent', '1234');
  await expect(page.getByRole('tab')).toHaveCount(4);
  await expect(page.getByRole('tab', { name: /Seguiment de l’aula/ })).toHaveAttribute(
    'aria-selected',
    'true'
  );

  await page.getByRole('tab', { name: /Editor Visual/ }).click();
  await page.getByLabel('Identificador (minúscules, guions)').fill('missio-e2e-editor');
  await page.getByLabel('Títol', { exact: true }).fill('Missió creada amb l’Editor Visual');
  await page.getByLabel('Unitat', { exact: true }).fill('Unitat 3');
  await page.getByLabel('Briefing (situació inicial)').fill(
    'Situació creada des del formulari guiat de l’Editor Visual, sense tocar cap JSON.'
  );
  await page.getByLabel('Objectiu d’aprenentatge').fill('Aplicar el procediment pas a pas.');
  await page.getByLabel('Qui parla', { exact: true }).fill('Persona que truca');
  await page.getByLabel('Rol de qui parla', { exact: true }).fill('Familiar');
  await page.getByLabel('Pregunta', { exact: true }).fill('Què has de fer davant la petició?');
  await page.getByLabel('Text de l’opció 1').fill('Verificar la identitat i usar el canal oficial.');
  await page.getByLabel('Retroacció de l’opció 1').fill('Correcte: cal verificar la identitat.');
  await page.getByLabel('Text de l’opció 2').fill('Donar les dades per telèfon sense verificar.');
  await page.getByLabel('Retroacció de l’opció 2').fill('Incorrecte: no es poden donar dades així.');
  await page.getByLabel('rgpd', { exact: true }).check();
  await page.getByRole('button', { name: 'Previsualització' }).click();
  await expect(page.getByTestId('editor-preview')).toContainText('Missió creada amb l’Editor Visual');

  await page.getByRole('button', { name: /Desar \(queda pendent de revisió\)/ }).click();
  await expect(page.getByRole('status').filter({ hasText: /Missió desada com a pendent de revisió docent/ })).toBeVisible();

  // Biblioteca: apareix com a unverified i el docent la revisa.
  await page.getByRole('tab', { name: /Biblioteca de recursos/ }).click();
  const item = page.locator('li', { hasText: 'Missió creada amb l’Editor Visual' });
  await expect(item).toBeVisible();
  await expect(item.getByText(/Pendent de revisió docent/)).toBeVisible();
  await item.locator('summary').click();
  await item.getByRole('button', { name: 'He revisat aquesta missió' }).click();
  await expect(item.getByText(/Validat docent/)).toBeVisible();

  // Distribució: exporta el ClassroomPack amb la missió revisada.
  await page.getByRole('tab', { name: /Distribució i privadesa/ }).click();
  const [packDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar paquet d’aula (.json)' }).click(),
  ]);
  const packPath = await packDownload.path();
  const pack = JSON.parse(readFileSync(packPath as string, 'utf8')) as {
    missions?: { id: string; steps: { kind: string }[]; review?: { by: string } }[];
  };
  expect(pack.missions).toHaveLength(1);
  expect(pack.missions?.[0].id).toBe('missio-e2e-editor');
  expect(pack.missions?.[0].steps[0].kind).toBe('dialogue');
  expect(pack.missions?.[0].review?.by).toBe('human:docent');

  // L'alumne carrega el paquet i la missió creada amb l'editor funciona.
  await page.getByRole('button', { name: 'Canviar de perfil' }).first().click();
  await loginRole(page, 'Alumne · 1r curs', 'A53');
  await page.getByRole('button', { name: 'Missions del torn' }).click();
  await page
    .locator('label', { hasText: 'Carregar paquet de l’aula' })
    .locator('input[type=file]')
    .setInputFiles(packPath as string);
  await expect(page.getByText(/Paquet actiu:/)).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 3, name: 'Missió creada amb l’Editor Visual' })
  ).toBeVisible();
});

test('botons Enrere/Endavant del navegador canvien de vista i 2n curs té la pista plegada', async ({
  page,
}) => {
  await page.goto('/');
  await loginRole(page, 'Alumne · 2n curs', 'A54');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inici del torn');

  await page.getByRole('button', { name: 'Missions del torn' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Missions del torn');
  // 2n curs: pista oculta per defecte, desplegable manualment (DUA).
  await expect(page.getByText('Mode guiat · 1r curs')).toHaveCount(0);
  const hint = page.locator('details', { hasText: 'Veure pista (opcional)' });
  await expect(hint).toBeVisible();
  await expect(hint.locator('p')).not.toBeVisible();

  await page.getByRole('button', { name: /Audita la IA/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Audita la IA (exemple)');

  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Missions del torn');
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inici del torn');
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Missions del torn');
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Audita la IA (exemple)');
});
