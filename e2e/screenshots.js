// Regenerates the README screenshots in ../docs using the practice AI and sample data.
//   npm run screenshots
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium, expect } = require('@playwright/test');
const { STRONG_RESUME, STRONG_JOB, WEAK_RESUME, WEAK_JOB } = require('./fixtures');

const ROOT = path.join(__dirname, '..');
const DOCS = path.join(ROOT, 'docs');
const PORT = 5160;
const MOCK = 5189;
const BASE = `http://localhost:${PORT}`;
const children = [];

function start(args, env) {
  const c = spawn(process.execPath, args, { env: { ...process.env, ...env }, cwd: path.join(ROOT, 'server') });
  children.push(c);
  c.stdout.on('data', () => {});
  c.stderr.on('data', () => {});
}

async function waitFor(url) {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(url)).ok) return; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function scan(page, resume, job) {
  await page.getByRole('tab', { name: 'New scan' }).click();
  await page.getByRole('button', { name: 'Paste text' }).click();
  await page.getByLabel('Resume text').fill(resume);
  await page.getByLabel(/Job description/).fill(job);
  await page.getByRole('button', { name: 'Run scan' }).click();
  await expect(page.getByRole('heading', { name: 'Score breakdown' })).toBeVisible();
}

(async () => {
  fs.mkdirSync(DOCS, { recursive: true });
  if (!fs.existsSync(path.join(ROOT, 'client', 'dist', 'index.html'))) {
    spawnSync('npm', ['run', 'build'], { cwd: path.join(ROOT, 'client'), shell: true, stdio: 'inherit' });
  }
  const db = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rr-shots-')), 's.db');
  start(['scripts/mock-openai.js'], { MOCK_PORT: String(MOCK) });
  start(['index.js'], {
    NODE_ENV: 'production', JWT_SECRET: 'screenshots-secret-long-enough-0123456789',
    OPENAI_API_KEY: 'mock', OPENAI_BASE_URL: `http://localhost:${MOCK}/v1`,
    CLIENT_URL: BASE, PORT: String(PORT), DB_PATH: db,
  });
  await waitFor(`${BASE}/api/health`);

  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 860 }, deviceScaleFactor: 1.5 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    await page.goto(BASE);
    await page.getByRole('button', { name: 'Create one' }).click();
    await page.getByLabel('Email').fill('demo@example.com');
    await page.getByLabel('Password', { exact: true }).fill('DemoPass2026');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('tab', { name: 'New scan' })).toBeVisible();

    await scan(page, WEAK_RESUME, WEAK_JOB);
    await scan(page, STRONG_RESUME, STRONG_JOB);
    await page.locator('section[aria-label="Scores"]').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -16));
    await page.screenshot({ path: path.join(DOCS, 'results.png') });

    await page.getByRole('tab', { name: 'Interview prep' }).click();
    await page.getByRole('button', { name: 'Generate questions' }).click();
    await expect(page.locator('.question-card').first()).toBeVisible();
    await page.screenshot({ path: path.join(DOCS, 'interview-prep.png') });

    await page.getByRole('tab', { name: 'History' }).click();
    await expect(page.locator('.history-item')).toHaveCount(2);
    await page.locator('.history-item input[type=checkbox]').nth(0).check();
    await page.locator('.history-item input[type=checkbox]').nth(1).check();
    await page.getByRole('button', { name: 'Compare' }).click();
    await expect(page.getByRole('heading', { name: 'Scan comparison' })).toBeVisible();
    await page.screenshot({ path: path.join(DOCS, 'compare-scans.png') });

    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const mobile = await phone.newPage();
    mobile.setDefaultTimeout(8000);
    await mobile.goto(BASE);
    await mobile.getByLabel('Email').fill('demo@example.com');
    await mobile.getByLabel('Password', { exact: true }).fill('DemoPass2026');
    await mobile.getByRole('button', { name: 'Sign in', exact: true }).click();
    await mobile.getByRole('tab', { name: 'History' }).click();
    await mobile.locator('.history-open').first().click();
    await mobile.locator('section[aria-label="Scores"]').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await mobile.evaluate(() => window.scrollBy(0, -16));
    await mobile.screenshot({ path: path.join(DOCS, 'mobile.png') });
    console.log('Screenshots saved to', DOCS);
  } finally {
    await browser.close();
    children.forEach((c) => c.kill());
  }
})().catch((e) => { console.error(e.message); children.forEach((c) => c.kill()); process.exit(1); });
