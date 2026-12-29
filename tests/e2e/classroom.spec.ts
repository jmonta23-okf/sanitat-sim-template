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

  await page
    .locator('label', { hasText: 'Importa un .json de casos' })
    .locator('input[type=file]')
    .setInputFiles({
      name: 'cas-e2e.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ cases: [CUSTOM_CASE] })),
    });
  await expect(page.getByText(CUSTOM_CASE.title)).toBeVisible();

  // Obre el detall sencer i valida'l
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

  // Exporta el ClassroomPack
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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Activitat d’exemple');

  await page.getByRole('button', { name: /Audita la IA/ }).click();
  // Un esborrany local del docent NO s'ha de veure com a alumne: només 3 casos d'exemple
  await expect(page.getByText(/Cas 1 \/ 3/)).toBeVisible();
  await page
    .locator('label', { hasText: 'Carregar paquet de l’aula' })
    .locator('input[type=file]')
    .setInputFiles(packPath as string);
  await expect(page.getByText(/Paquet actiu:/)).toBeVisible();
  await expect(page.getByText(/Cas 1 \/ 4/)).toBeVisible();

  await page
    .locator('button', { hasText: 'El deure de confidencialitat de la LOPDGDD' })
    .click();
  await page.getByRole('button', { name: 'Normativa / cita falsa' }).click();
  await page.getByRole('button', { name: 'Corregeix la resposta' }).click();
  await expect(page.getByText(/Línia Vermella: has deixat passar un error crític/)).toBeVisible();

  // Canvia de pestanya i torna: el progrés i la LV han de persistir
  await page.getByRole('button', { name: 'Resum i exportació' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Resum i exportació');
  await page.getByRole('button', { name: /Audita la IA/ }).click();
  await expect(page.getByText(/Línia Vermella registrada en aquest cas/)).toBeVisible();
  await expect(page.getByText(/Intent 1/)).toBeVisible();

  // Reintenta i resol el cas amb 100 %
  await page.getByRole('button', { name: 'Torna-ho a provar' }).click();
  await page
    .locator('button', { hasText: 'Sí: com que és una activitat educativa' })
    .click();
  await page
    .locator('button', { hasText: 'El deure de confidencialitat de la LOPDGDD' })
    .click();
  await page.getByRole('button', { name: 'Normativa / cita falsa' }).click();
  await page.getByRole('button', { name: 'Corregeix la resposta' }).click();
  await expect(page.getByText(/cas superat/)).toBeVisible();

  // Cas 2 (minimització) i cas 3 (bretxa) fins arribar al cas del paquet
  await page.getByRole('button', { name: 'Següent cas →' }).click();
  await page.locator('button', { hasText: 'Recollim totes les dades possibles' }).click();
  await page.getByRole('button', { name: 'Normativa / cita falsa' }).click();
  await page.getByRole('button', { name: 'Corregeix la resposta' }).click();
  await expect(page.getByText(/cas superat/)).toBeVisible();
  await page.getByRole('button', { name: 'Següent cas →' }).click();
  await page.locator('button', { hasText: 'Si la bretxa no inclou el DNI' }).click();
  await page.getByRole('button', { name: 'Seguretat / Línia Vermella' }).click();
  await page.getByRole('button', { name: 'Corregeix la resposta' }).click();
  await expect(page.getByText(/cas superat/)).toBeVisible();
  await page.getByRole('button', { name: 'Següent cas →' }).click();
  await expect(page.getByText(/Cas 4 \/ 4/)).toBeVisible();
  await expect(page.getByText(/Revisió declarada al fitxer/)).toBeVisible();
  // Botó «← Cas anterior»
  await page.getByRole('button', { name: '← Cas anterior' }).click();
  await expect(page.getByText(/Cas 3 \/ 4/)).toBeVisible();
  await page.getByRole('button', { name: 'Següent cas →' }).click();
  await expect(page.getByText(/Cas 4 \/ 4/)).toBeVisible();

  // ── 3. Activitat procedimental (4 passos ordenables) ──
  await page.getByRole('button', { name: 'Activitat d’exemple' }).click();
  const completeBtn = page.getByRole('button', { name: /Marca el mòdul com a completat/ });
  await expect(completeBtn).toBeDisabled();
  for (const step of ['contain', 'register', 'notify', 'document']) {
    await page.getByTestId(`demo-step-${step}`).click();
  }
  await page.getByTestId('demo-check').click();
  await expect(page.getByText(/Ordre correcte/)).toBeVisible();
  await expect(completeBtn).toBeEnabled();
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

  // Esborrar cas individual del panell docent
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
