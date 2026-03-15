/**
 * QueueDine – Automated IEEE Paper Screenshots
 * -----------------------------------------------
 * 1. Fill in your credentials below.
 * 2. Run:  node take-screenshots.js
 * 3. Screenshots land in:  C:\Users\divye\OneDrive\Desktop\RQ\images\
 *
 * Requirements:
 *   npx playwright install chromium   (run once if not done)
 */

const { chromium } = require('playwright');
const path = require('path');

// ── ✏️  Fill in your login details ─────────────────────────────────────────
const OWNER_EMAIL    = 'barbequeen@gmail.com';   // restaurant-owner account
const OWNER_PASSWORD = 'YOUR_PASSWORD_HERE';     // ← replace this
// ───────────────────────────────────────────────────────────────────────────

const BASE_URL   = 'http://localhost:5173';
const OUT_DIR    = path.join('C:\\Users\\divye\\OneDrive\\Desktop\\RQ\\images');
const VIEWPORT   = { width: 1440, height: 900 };

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function shot(page, filename, label) {
  await sleep(1200);   // let animations settle
  await page.screenshot({
    path: path.join(OUT_DIR, filename),
    fullPage: false,
  });
  console.log(`✅  ${label}  →  ${filename}`);
}

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 80 });
  const ctx     = await browser.newContext({ viewport: VIEWPORT });
  const page    = await ctx.newPage();

  // ── 1. Landing page ────────────────────────────────────────────────────
  await page.goto(BASE_URL);
  await page.waitForLoadState('networkidle');
  await shot(page, 'fig_landing.png', 'Landing page (bonus)');

  // ── 2. Login ────────────────────────────────────────────────────────────
  await page.goto(`${BASE_URL}/login`);
  await page.waitForLoadState('networkidle');
  await page.fill('input[type="email"], input[name="email"]', OWNER_EMAIL);
  await page.fill('input[type="password"], input[name="password"]', OWNER_PASSWORD);
  await shot(page, 'fig_login.png', 'Login page (bonus)');
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE_URL}/restaurant**`, { timeout: 10_000 });
  await page.waitForLoadState('networkidle');

  // ── 3. Restaurant Dashboard ─────────────────────────────────────────────
  await shot(page, 'fig_dashboard.png', 'Restaurant Dashboard (bonus)');

  // ── 4. Queue Management (Fig. 6) ────────────────────────────────────────
  await page.click('a[href*="queue"], [data-nav="queue"], nav >> text=Queue');
  await page.waitForLoadState('networkidle');
  await shot(page, 'fig6-queue-management.png', 'Fig 6 – Queue Management');

  // ── 5. Table Layout (Fig. 7) ────────────────────────────────────────────
  await page.click('a[href*="table"], [data-nav="tables"], nav >> text=Table');
  await page.waitForLoadState('networkidle');
  await shot(page, 'fig7-table-layout.png', 'Fig 7 – Table Layout');

  // ── 6. Analytics (Fig. 8a) ──────────────────────────────────────────────
  await page.click('a[href*="analytics"], nav >> text=Analytics');
  await page.waitForLoadState('networkidle');
  await shot(page, 'fig8a-analytics-accuracy.png', 'Fig 8a – Analytics');

  // ── Switch to Customer view ──────────────────────────────────────────────
  // Log out and sign in as a customer, or navigate directly if feasible.
  // For now we capture the customer pages that don't require a queue entry
  // by navigating to /home (customer home) after logging in with a customer
  // account if you have one. Otherwise these three shots are manual.

  // ── 7. Customer Home (Fig. 3) ───────────────────────────────────────────
  // Uncomment + fill in a CUSTOMER account below if available:
  // await page.goto(`${BASE_URL}/logout`);
  // await page.goto(`${BASE_URL}/login`);
  // await page.fill('input[type="email"]', 'CUSTOMER_EMAIL');
  // await page.fill('input[type="password"]', 'CUSTOMER_PASSWORD');
  // await page.click('button[type="submit"]');
  // await page.waitForURL(`${BASE_URL}/home**`);
  // await page.waitForLoadState('networkidle');
  // await shot(page, 'fig3-customer-home.png', 'Fig 3 – Customer Home');

  // ── 8. Restaurant Detail (Fig. 4) – navigate to a restaurant page ───────
  // await page.goto(`${BASE_URL}/restaurant/RESTAURANT_ID`);
  // await page.waitForLoadState('networkidle');
  // await shot(page, 'fig4-restaurant-detail-queue-join.png', 'Fig 4 – Restaurant Detail');

  // ── 9. Queue Status (Fig. 5) ────────────────────────────────────────────
  // await page.goto(`${BASE_URL}/queue-status`);
  // await page.waitForLoadState('networkidle');
  // await shot(page, 'fig5-queue-status.png', 'Fig 5 – Queue Status');

  await browser.close();

  console.log('\n──────────────────────────────────────────────');
  console.log('Staff dashboard screenshots saved to:');
  console.log(OUT_DIR);
  console.log('\nFor customer-side Figs 3–5, uncomment the customer');
  console.log('section above and supply a CUSTOMER account + restaurant ID.');
})().catch(err => {
  console.error('Screenshot script failed:', err.message);
  process.exit(1);
});
