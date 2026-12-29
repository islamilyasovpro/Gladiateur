/**
 * Parcours complet dans un vrai navigateur, sur ordinateur et sur mobile, contre la version construite.
 * Usage : npm run build, puis npm run test:e2e   (captures dans dist/e2e)
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, devices } from 'playwright';

const PORT = 3199;
const url = process.env.E2E_URL ?? `http://127.0.0.1:${PORT}/`;
mkdirSync('dist/e2e', { recursive: true });
const server = process.env.E2E_URL ? null : spawn(process.execPath, ['dist/server/main.js'], { env: { ...process.env, NODE_ENV: 'production', COOKIE_INSECURE: '1', DATABASE_URL: 'memory', PORT: String(PORT) }, stdio: ['ignore', 'ignore', 'inherit'] });
const problems = [];

async function journey(browser, tag, options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`${tag} : ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${tag} : ${m.text()}`); });
  const check = async (name) => {
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (extra > 0) problems.push(`${tag} : ${name} déborde de ${extra} px`);
    await page.screenshot({ path: `dist/e2e/${tag}-${name}.png` });
  };
  const nav = (name) => page.getByRole('navigation').getByRole('button', { name }).click();
  await page.goto(url);
  await page.getByRole('button', { name: 'Créer mon gladiateur' }).click();
  await page.getByText('Le Dimachaerus').click();
  for (const step of ['origine', 'apparence', 'nom']) { await page.getByRole('button', { name: 'Continuer' }).click(); await check(step); }
  const hero = tag === 'mobile' ? 'Talia' : 'Corvus';
  await page.getByLabel('Nom du gladiateur').fill(hero);
  await page.getByRole('button', { name: 'Entrer dans l’arène' }).click();
  await page.locator('.ludus').waitFor();
  await check('ludus');

  let leveled = false;
  for (let i = 0; i < 8 && !leveled; i++) {
    await nav('Arène');
    await page.locator('.offer.facile').click();
    if (i === 0) await check('arene');
    await page.waitForTimeout(i ? 2600 : 0);
    await page.getByRole('button', { name: /^Combattre/ }).click();
    await page.locator('.fight').waitFor();
    if (i === 0) { await page.waitForTimeout(6000); await check('combat'); }
    await page.getByRole('button', { name: /Passer|Résultat/ }).click();
    await page.locator('.result').waitFor();
    if (!(await page.getByText('Combat vérifié').count())) problems.push(`${tag} : combat non vérifié`);
    if (i === 0) await check('resultat');
    leveled = (await page.getByText('Niveau supérieur').count()) > 0;
  }
  if (!leveled) problems.push(`${tag} : aucun niveau gagné en 8 combats`);
  else {
    await page.getByRole('button', { name: 'Répartir les points' }).click();
    await page.locator('.skill-pick button').first().click();
    await page.locator('.skill-pick').waitFor({ state: 'detached' });
    await page.getByLabel('Ajouter un point de Force').click();
    await page.getByLabel('Ajouter un point de Agilité').click();
    await page.getByRole('button', { name: 'Valider la répartition' }).click();
    await page.getByText('1 à répartir').waitFor();
    await check('niveau');
  }
  await nav('Armurerie');
  await page.getByRole('button', { name: 'Équiper' }).first().click();
  await page.waitForTimeout(400);
  await check('armurerie');
  await page.reload();
  await page.locator('.ludus h1').waitFor();
  if ((await page.locator('.ludus h1').innerText()) !== hero) problems.push(`${tag} : partie non retrouvée après rechargement`);
  await context.close();
}

let browser;
try {
  for (let i = 0; i < 60; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  browser = await chromium.launch();
  const { defaultBrowserType, ...phone } = devices['iPhone 13'];
  await Promise.all([
    journey(browser, 'ordinateur', { viewport: { width: 1280, height: 800 } }),
    journey(browser, 'mobile', { ...phone, deviceScaleFactor: 1 }),
  ]);
} catch (e) {
  problems.push(String(e));
} finally {
  await browser?.close();
  server?.kill();
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('Parcours complet réussi sur ordinateur et mobile.');
