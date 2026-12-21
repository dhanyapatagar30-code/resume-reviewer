// End-to-end test: starts the mock AI and the real server, then clicks through the app
// in a real browser. Run it with:  npm install && npm run setup && npm test
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium, expect } = require('@playwright/test');
const { STRONG_RESUME, STRONG_JOB, WEAK_RESUME, WEAK_JOB } = require('./fixtures');

const ROOT = path.join(__dirname, '..');
const SERVER_PORT = 5150;
const MOCK_PORT = 5199;
const BASE = `http://localhost:${SERVER_PORT}`;

const children = [];
let serverLog = '';
let passed = 0;

function log(msg) {
  console.log(msg);
}

async function step(name, fn) {
  await fn();
  passed += 1;
  log(`  PASS  ${name}`);
}

function start(cmd, args, env, capture) {
  const child = spawn(cmd, args, { env: { ...process.env, ...env }, cwd: path.join(ROOT, 'server') });
  children.push(child);
  child.stdout.on('data', (d) => capture && (serverLog += d.toString()));
  child.stderr.on('data', (d) => capture && (serverLog += d.toString()));
  return child;
}

async function waitFor(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function atsScore(page) {
  return page
    .getByRole('img', { name: /^ATS score:/ })
    .getAttribute('aria-label')
    .then((label) => Number(/ATS score: (\d+)/.exec(label)[1]));
}

async function runScan(page, resume, job) {
  await page.getByRole('tab', { name: 'New scan' }).click();
  await page.getByRole('button', { name: 'Paste text' }).click();
  await page.getByLabel('Resume text').fill(resume);
  await page.getByLabel(/Job description/).fill(job);
  await page.getByRole('button', { name: 'Run scan' }).click();
  await expect(page.getByRole('heading', { name: 'Score breakdown' })).toBeVisible();
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, 'client', 'dist', 'index.html'))) {
    log('Building the website first...');
    const built = spawnSync('npm', ['run', 'build'], { cwd: path.join(ROOT, 'client'), shell: true, stdio: 'inherit' });
    if (built.status !== 0) throw new Error('Client build failed. Run "npm install" in the client folder first.');
  }

  const dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rr-e2e-')), 'e2e.db');
  start(process.execPath, ['scripts/mock-openai.js'], { MOCK_PORT: String(MOCK_PORT) }, false);
  start(process.execPath, ['index.js'], {
    NODE_ENV: 'production',
    JWT_SECRET: 'e2e-secret-that-is-long-enough-0123456789',
    OPENAI_API_KEY: 'mock',
    OPENAI_BASE_URL: `http://localhost:${MOCK_PORT}/v1`,
    CLIENT_URL: BASE,
    PORT: String(SERVER_PORT),
    DB_PATH: dbFile,
  }, true);
  await waitFor(`${BASE}/api/health`);

  const browser = await chromium.launch();
  const consoleErrors = [];
  const context = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => consoleErrors.push(String(e)));

  try {
    log('\nSign-up and sign-in');
    await page.goto(BASE);
    await step('sign-in screen renders', () => expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible());

    await page.getByRole('button', { name: 'Create one' }).click();
    await page.getByLabel('Email').fill('Student@Example.com');
    await page.getByLabel('Password', { exact: true }).fill('short');
    await page.getByRole('button', { name: 'Create account' }).click();
    await step('weak password is blocked with a message', () => expect(page.getByRole('alert')).toContainText('at least 8 characters'));

    await page.getByLabel('Password', { exact: true }).fill('Student2026pw');
    await page.getByRole('button', { name: 'Create account' }).click();
    await step('account created and verify banner shown', () => expect(page.getByText('Verify your email')).toBeVisible());
    await step('email saved in lowercase', () => expect(page.getByText('student@example.com')).toBeVisible());

    log('\nScanning');
    await runScan(page, WEAK_RESUME, WEAK_JOB);
    await step('weak resume scores below 50', async () => {
      const score = await atsScore(page);
      if (!(score < 50)) throw new Error(`expected below 50, got ${score}`);
    });
    await step('missing skills are listed', () => expect(page.locator('.blip.missing', { hasText: 'Docker' })).toBeVisible());
    await step('before/after rewrite is shown', () => expect(page.getByText('Supported the team with coding and testing')).toBeVisible());

    await runScan(page, STRONG_RESUME, STRONG_JOB);
    await step('strong resume scores 90 or above', async () => {
      const score = await atsScore(page);
      if (!(score >= 90)) throw new Error(`expected 90+, got ${score}`);
    });
    await step('a fresh scan also shows what was scanned', () => expect(page.getByRole('heading', { name: 'What was scanned' })).toBeVisible());
    await step('AI-estimate disclaimer is visible', () => expect(page.getByText('AI estimate')).toBeVisible());

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download PDF report' }).click(),
    ]);
    await step('PDF report downloads', () => {
      if (!download.suggestedFilename().endsWith('.pdf')) throw new Error('not a pdf');
    });

    log('\nCover letter and interview prep');
    await page.getByRole('tab', { name: 'Cover letter' }).click();
    await page.getByLabel('Tone').selectOption('formal');
    await page.getByRole('button', { name: 'Generate cover letter' }).click();
    await step('formal cover letter uses the name from the resume', async () => {
      await expect(page.getByText('Yours sincerely')).toBeVisible();
      await expect(page.locator('.letter-box')).toContainText('Priya Sharma');
    });
    await page.getByRole('tab', { name: 'Interview prep' }).click();
    await page.getByRole('button', { name: 'Generate questions' }).click();
    await step('15 interview questions appear', () => expect(page.locator('.question-card')).toHaveCount(15));
    await page.getByRole('button', { name: 'behavioral', exact: true }).click();
    await step('category filter works', () => expect(page.locator('.question-card')).toHaveCount(4));

    log('\nHistory');
    await page.getByRole('tab', { name: 'History' }).click();
    await step('both scans are listed', () => expect(page.locator('.history-item')).toHaveCount(2));
    await page.locator('.history-item input[type=checkbox]').nth(0).check();
    await page.locator('.history-item input[type=checkbox]').nth(1).check();
    await page.getByRole('button', { name: 'Compare' }).click();
    await step('compare view shows both scans', async () => {
      await expect(page.getByRole('heading', { name: 'Scan comparison' })).toBeVisible();
      await expect(page.locator('.compare-table')).toContainText('ATS score');
    });
    await page.getByRole('button', { name: 'Close' }).click();
    await page.locator('.history-open').first().click();
    await step('opening a saved scan shows its resume and job description', async () => {
      await expect(page.getByRole('heading', { name: 'What was scanned' })).toBeVisible();
      await expect(page.locator('.scan-text').first()).toContainText('Junior Full Stack Developer');
      await expect(page.locator('.scan-text').nth(1)).toContainText('Priya Sharma');
    });
    await page.getByRole('tab', { name: 'Cover letter' }).click();
    await step('opening a saved scan restores its cover letter', () => expect(page.getByText('Yours sincerely')).toBeVisible());
    await page.getByRole('tab', { name: 'History' }).click();
    await page.getByRole('button', { name: /^Delete scan/ }).first().click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await step('a scan can be deleted', () => expect(page.locator('.history-item')).toHaveCount(1));

    log('\nAccount');
    await page.getByRole('tab', { name: 'Account' }).click();
    await page.getByLabel('Current password').fill('Student2026pw');
    await page.getByLabel('New password').fill('Student2027pw');
    await page.getByRole('button', { name: 'Change password' }).click();
    await step('password can be changed and the session stays open', () => expect(page.getByText('Password changed')).toBeVisible());

    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByRole('button', { name: 'Forgot your password?' }).click();
    await page.getByLabel('Email').fill('student@example.com');
    await page.getByRole('button', { name: 'Email me a reset link' }).click();
    await step('forgot-password gives a generic confirmation', () => expect(page.getByText('reset link is on its way')).toBeVisible());

    await new Promise((r) => setTimeout(r, 500));
    const resetToken = [...serverLog.matchAll(/\?reset=([a-f0-9]+)/g)].pop()[1];
    await page.goto(`${BASE}/?reset=${resetToken}`);
    await step('reset link opens the new-password form', () => expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible());
    await step('token is removed from the address bar', () => {
      if (page.url().includes('reset=')) throw new Error('token still in URL');
    });
    await page.getByLabel('New password').fill('Student2028pw');
    await page.getByRole('button', { name: 'Save new password' }).click();
    await step('password reset completes', () => expect(page.getByText('Password updated')).toBeVisible());
    await page.getByLabel('Email').fill('student@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Student2028pw');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await step('signing in with the reset password works', () => expect(page.getByRole('tab', { name: 'New scan' })).toBeVisible());

    const verifyToken = /\?verify=([a-f0-9]+)/.exec(serverLog)[1];
    await page.goto(`${BASE}/?verify=${verifyToken}`);
    await step('email verification link works', () => expect(page.getByText('Email verified')).toBeVisible());

    await page.evaluate(() => localStorage.setItem('rr_token', 'not-a-real-token'));
    await page.getByRole('tab', { name: 'History' }).click();
    await step('an invalid session signs the user out with a clear message', () => expect(page.getByText('Your session expired')).toBeVisible());

    log('\nKeyboard and phone layout');
    await page.getByLabel('Email').fill('student@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Student2028pw');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('tab', { name: 'New scan' }).focus();
    await page.keyboard.press('ArrowRight');
    await step('arrow keys move between tabs', () => expect(page.getByRole('tab', { name: 'History' })).toHaveAttribute('aria-selected', 'true'));

    const phone = await browser.newContext({ viewport: { width: 375, height: 800 } });
    const mobile = await phone.newPage();
    mobile.setDefaultTimeout(8000);
    await mobile.goto(BASE);
    await mobile.getByLabel('Email').fill('student@example.com');
    await mobile.getByLabel('Password', { exact: true }).fill('Student2028pw');
    await mobile.getByRole('button', { name: 'Sign in', exact: true }).click();
    await mobile.getByRole('tab', { name: 'History' }).click();
    await step('no sideways scrolling on a 375px phone screen', async () => {
      const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      if (overflow) throw new Error('page is wider than the screen');
    });

    if (consoleErrors.length) throw new Error(`Unexpected page errors:\n${consoleErrors.join('\n')}`);
  } catch (err) {
    const shot = path.join(__dirname, 'failure.png');
    await page.screenshot({ path: shot, fullPage: true }).catch(() => {});
    log(`\n  FAIL  ${err.message.split('\n')[0]}\n  (screenshot saved to ${shot})`);
    throw err;
  } finally {
    await browser.close();
  }
}

main()
  .then(() => {
    log(`\nAll ${passed} checks passed.`);
    children.forEach((c) => c.kill());
    process.exit(0);
  })
  .catch((err) => {
    console.error(err.message);
    children.forEach((c) => c.kill());
    process.exit(1);
  });
