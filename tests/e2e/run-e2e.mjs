import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT_DIR = process.cwd();
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const SUBPATH_PREFIX = '/starlight-study-checkin';
const STARLIGHT_ISLAND_URL = 'https://handongjie228.github.io/english-speaking-island/';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 4173;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForHttpReady(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for HTTP server at ${url}`);
}

function startPreviewServer(port) {
  const viteBin = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  return spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(port), '--host', '127.0.0.1', '--strictPort'],
    {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
}

/**
 * Pure Node static file server mounting dist/ under /starlight-study-checkin/
 * to verify GitHub Pages subpath deployment with zero backend and zero proxy.
 */
function startSubpathStaticServer(port) {
  const distRoot = path.resolve(DIST_DIR);
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    let pathname = decodeURIComponent(reqUrl.pathname);

    if (pathname === SUBPATH_PREFIX) {
      res.writeHead(302, { Location: `${SUBPATH_PREFIX}/` });
      res.end();
      return;
    }

    if (!pathname.startsWith(`${SUBPATH_PREFIX}/`)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found (outside subpath)');
      return;
    }

    let relPath = pathname.slice(`${SUBPATH_PREFIX}/`.length);
    if (!relPath || relPath.endsWith('/')) {
      relPath = `${relPath}index.html`;
    }

    const absPath = path.resolve(distRoot, relPath);
    if (!absPath.startsWith(distRoot)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(absPath) || fs.statSync(absPath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Not Found: ${relPath}`);
      return;
    }

    const ext = path.extname(absPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(absPath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

async function launchBrowserWithFallback(extraArgs = []) {
  const executablePath = chromium.executablePath();
  const baseOpts = {
    headless: true,
    args: extraArgs,
  };

  if (executablePath && fs.existsSync(executablePath)) {
    return chromium.launch(baseOpts);
  }

  for (const channel of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ ...baseOpts, channel });
    } catch {
      // try next channel
    }
  }

  throw new Error(
    'No Playwright Chromium binary or system msedge/chrome browser could be launched.'
  );
}

async function selectDate(page, dateStr) {
  const picker = page.locator('[data-testid="date-picker"]');
  await picker.waitFor({ state: 'visible' });
  await picker.fill(dateStr);
  await picker.dispatchEvent('change');
  await page.waitForFunction(
    (expected) => {
      const el = document.querySelector('[data-testid="date-picker"]');
      return el && 'value' in el && el.value === expected;
    },
    dateStr
  );
}

async function clickVisibleNav(page, navKey) {
  const btn = page.locator(`[data-testid="nav-${navKey}"]:visible`).first();
  await btn.waitFor({ state: 'visible' });
  await btn.click();
}

async function assertNoHorizontalOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert.ok(
    metrics.scrollWidth <= metrics.clientWidth + 1,
    `Horizontal overflow in ${label}: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`
  );
}

async function assertPwaAndAssets(page, originPrefix) {
  // Check companion avatar loaded cleanly
  const avatarInfo = await page.evaluate(() => {
    const img = document.querySelector('[data-testid="companion-avatar"]');
    if (!(img instanceof HTMLImageElement)) return null;
    return {
      src: img.getAttribute('src'),
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
    };
  });
  assert.ok(avatarInfo, 'Expected [data-testid="companion-avatar"] <img> element');
  assert.equal(avatarInfo.complete, true, 'Companion avatar image failed to complete loading');
  assert.ok(avatarInfo.naturalWidth > 0, `Companion avatar naturalWidth should be > 0, got ${avatarInfo.naturalWidth}`);

  // Check Starlight Island external link
  const islandLink = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="starlight-island-link"]');
    return el ? { href: el.getAttribute('href'), target: el.getAttribute('target') } : null;
  });
  assert.ok(islandLink, 'Expected [data-testid="starlight-island-link"]');
  assert.equal(islandLink.href, STARLIGHT_ISLAND_URL);

  // Check manifest.webmanifest & relative icon URLs
  const manifestResult = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    const href = link?.getAttribute('href');
    if (!href) return { error: 'Missing <link rel="manifest">' };
    const res = await fetch(href);
    if (!res.ok) return { error: `Manifest fetch status ${res.status}` };
    const json = await res.json();
    const iconStatuses = [];
    for (const icon of json.icons || []) {
      const iconRes = await fetch(icon.src);
      iconStatuses.push({ src: icon.src, status: iconRes.status });
    }
    return { href, json, iconStatuses };
  });
  assert.equal(manifestResult.error, undefined, manifestResult.error);
  assert.equal(manifestResult.href, './manifest.webmanifest');
  assert.equal(manifestResult.json.start_url, './');
  assert.equal(manifestResult.json.scope, './');
  assert.equal(manifestResult.json.display, 'standalone');
  for (const iconStatus of manifestResult.iconStatuses) {
    assert.ok(iconStatus.src.startsWith('./'), `Icon src must be relative: ${iconStatus.src}`);
    assert.equal(iconStatus.status, 200, `Icon failed to load (${iconStatus.src}): ${iconStatus.status}`);
  }

  // Check Service Worker registration
  const swInfo = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const reg = await navigator.serviceWorker.getRegistration('./');
    if (reg) {
      return {
        supported: true,
        scope: reg.scope,
        active: Boolean(reg.active || reg.installing || reg.waiting),
      };
    }
    const readyReg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    return {
      supported: true,
      scope: readyReg?.scope ?? null,
      active: Boolean(readyReg?.active),
    };
  });
  assert.equal(swInfo.supported, true, 'Service Worker API must be supported');
  assert.ok(
    swInfo.scope && swInfo.scope.includes(originPrefix),
    `Expected Service Worker scope to include ${originPrefix}, got ${swInfo.scope}`
  );
}

async function verifySubpathStaticHosting(browser, subpathUrl) {
  console.log(`[e2e] Verifying GitHub Pages subpath hosting at ${subpathUrl}...`);
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const failedRequests = [];
  const consoleErrors = [];
  const pageErrors = [];

  page.on('response', (res) => {
    if (res.status() >= 400) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  try {
    await page.goto(subpathUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="companion-card"]');
    await page.waitForSelector('[data-testid="task-card-gaoshu"]');
    await assertPwaAndAssets(page, SUBPATH_PREFIX);

    // Explicitly verify sw.js and asset responses under subpath
    const swStatus = await page.evaluate(async () => {
      const r = await fetch('./sw.js');
      return r.status;
    });
    assert.equal(swStatus, 200, 'Expected ./sw.js to return 200 under subpath');

    // P1-1 & P2-7 regression: wait for SW ready on FIRST visit, verify hashed JS/CSS precached,
    // go immediately offline and reload -> MUST NOT white-screen or throw MIME errors!
    const cachedAssets = await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      const keys = await caches.keys();
      const urls = [];
      for (const k of keys) {
        const c = await caches.open(k);
        const reqs = await c.keys();
        for (const req of reqs) urls.push(req.url);
      }
      return urls;
    });
    assert.ok(
      cachedAssets.some((u) => /\/assets\/index-[^/]+\.js$/.test(u)),
      `Expected SW precache to include hashed JS bundle on first load, got: ${JSON.stringify(cachedAssets)}`
    );
    assert.ok(
      cachedAssets.some((u) => /\/assets\/index-[^/]+\.css$/.test(u)),
      `Expected SW precache to include hashed CSS bundle on first load, got: ${JSON.stringify(cachedAssets)}`
    );

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="companion-card"]', { timeout: 8000 });
    await page.waitForSelector('[data-testid="task-card-gaoshu"]', { timeout: 8000 });
    await context.setOffline(false);

    assert.deepEqual(failedRequests, [], `Subpath 4xx/5xx responses: ${failedRequests.join('; ')}`);
    assert.deepEqual(consoleErrors, [], `Subpath console errors: ${consoleErrors.join('; ')}`);
    assert.deepEqual(pageErrors, [], `Subpath page errors: ${pageErrors.join('; ')}`);
    console.log('[e2e] Subpath static hosting & first-visit offline reload PASSED!');
  } finally {
    await context.close();
  }
}

async function verifyViewportAcceptance(browser, appUrl, viewportName, contextOptions) {
  console.log(`[e2e] Running ${viewportName} acceptance suite (${contextOptions.viewport.width}x${contextOptions.viewport.height})...`);
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedResponses = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 400) failedResponses.push(`${res.status()} ${res.url()}`);
  });

  try {
    await page.goto(appUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="companion-card"]');
    await assertPwaAndAssets(page, '/');
    await assertNoHorizontalOverflow(page, `${viewportName} initial`);

    // Mobile-specific iOS Safari checks: font-size >= 16px on inputs & touch targets >= 44px
    if (viewportName === 'mobile') {
      const iosCheck = await page.evaluate(() => {
        const inputs = Array.from(document.querySelectorAll('input, textarea, select')).filter((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
        const smallInputs = inputs
          .map((el) => ({
            id: el.getAttribute('data-testid') || el.tagName,
            fontSize: parseFloat(getComputedStyle(el).fontSize),
          }))
          .filter((item) => item.fontSize < 16);

        const navBtns = Array.from(
          document.querySelectorAll(
            '[data-testid^="nav-"]:not([style*="display: none"]), [data-testid="task-check-gaoshu"], [data-testid="capsule-save-btn"]'
          )
        ).filter((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
        const smallTargets = navBtns
          .map((el) => ({
            id: el.getAttribute('data-testid') || el.tagName,
            height: Math.round(el.getBoundingClientRect().height),
          }))
          .filter((item) => item.height < 44);

        return { smallInputs, smallTargets };
      });
      assert.deepEqual(
        iosCheck.smallInputs,
        [],
        `Mobile inputs with font-size < 16px: ${JSON.stringify(iosCheck.smallInputs)}`
      );
      assert.deepEqual(
        iosCheck.smallTargets,
        [],
        `Mobile touch targets < 44px: ${JSON.stringify(iosCheck.smallTargets)}`
      );
    }

    // 1. Quick-locate 2027-01-19 (Start day) & verify 5 task cards
    const startQuickBtn = page.locator('[data-quick-date="2027-01-19"]');
    if ((await startQuickBtn.count()) > 0) {
      await startQuickBtn.first().click();
    } else {
      await selectDate(page, '2027-01-19');
    }
    for (const id of ['gaoshu', 'linalg', 'cet6', 'wps', 'speaking']) {
      await page.waitForSelector(`[data-testid="task-card-${id}"]`);
    }

    // 2. Test mode switcher (winter -> semester -> light_guard -> auto)
    await page.waitForSelector('[data-testid="mode-switcher"]');
    for (const mode of ['winter', 'semester', 'light_guard', 'auto']) {
      await page.click(`[data-testid="mode-switcher"] [data-mode="${mode}"]`);
    }

    // 3. Quick-locate 2027-02-15 (Semester start + WPS Mock 1)
    const semQuickBtn = page.locator('[data-quick-date="2027-02-15"]');
    if ((await semQuickBtn.count()) > 0) {
      await semQuickBtn.first().click();
    } else {
      await selectDate(page, '2027-02-15');
    }
    await page.waitForFunction(
      () => document.body.innerText.includes('模考') || document.querySelectorAll('[data-special-tag="mock"]').length > 0
    );

    // 4. Verify all Acceptance Criteria mock, escort, and exam dates render accurately
    const keyAuditDates = [
      { date: '2027-02-01', expectedTag: 'mock' }, // CET-6 mock 1
      { date: '2027-03-01', expectedTag: 'mock' }, // CET-6 mock 2 & WPS mock 2
      { date: '2027-03-08', expectedTag: 'mock' }, // WPS mock 3
      { date: '2027-03-15', expectedTag: 'mock' }, // WPS mock 4
      { date: '2027-03-22', expectedTag: 'mock' }, // WPS mock 5
      { date: '2027-03-26', expectedTag: 'escort' }, // Linalg escort + WPS prep
      { date: '2027-03-27', expectedTag: 'exam' }, // WPS exam
      { date: '2027-03-29', expectedTag: 'mock' }, // CET-6 mock 3
      { date: '2027-04-26', expectedTag: 'mock' }, // CET-6 mock 4
      { date: '2027-05-22', expectedTag: 'mock' }, // CET-6 mock 5
      { date: '2027-06-05', expectedTag: 'mock' }, // Gaoshu mock 1 + CET-6 mock 6 + Linalg escort
      { date: '2027-06-06', expectedTag: 'mock' }, // Linalg mock 1
      { date: '2027-06-08', expectedTag: 'mock' }, // Gaoshu mock 2 + Linalg escort
      { date: '2027-06-10', expectedTag: 'mock' }, // Linalg mock 2
      { date: '2027-06-12', expectedTag: 'exam' }, // CET-6 exam + Gaoshu mock 3 + Linalg escort
      { date: '2027-06-15', expectedTag: 'mock' }, // Linalg mock 3
      { date: '2027-06-22', expectedTag: 'mock' }, // Linalg mock 4
      { date: '2027-06-24', expectedTag: 'mock' }, // Gaoshu mock 4 + Linalg escort
    ];

    for (const item of keyAuditDates) {
      await selectDate(page, item.date);
      const hasMarker = await page.evaluate((tag) => {
        const tagged = document.querySelector(`[data-special-tag="${tag}"]`);
        if (tagged) return true;
        const text = document.body.innerText;
        if (tag === 'mock') return text.includes('模考') || text.includes('模拟');
        if (tag === 'escort') return text.includes('护航');
        if (tag === 'exam') return text.includes('正考') || text.includes('考试');
        return false;
      }, item.expectedTag);
      assert.equal(hasMarker, true, `Expected ${item.expectedTag} marker on ${item.date}`);

      // Verify all 5 task cards remain rendered
      for (const id of ['gaoshu', 'linalg', 'cet6', 'wps', 'speaking']) {
        const visible = await page.locator(`[data-testid="task-card-${id}"]`).isVisible();
        assert.equal(visible, true, `Expected task-card-${id} visible on ${item.date}`);
      }
    }

    // 5. Test 2027-02-04 check-in -> 2027-02-05 (除夕) flex protect -> 2027-02-06 (春节) light study
    await selectDate(page, '2027-02-04');
    await page.click('[data-testid="task-check-gaoshu"]');
    await page.waitForFunction(() => {
      const txt = document.querySelector('[data-testid="streak-days"]')?.textContent || '';
      return /\b1\b|1\s*天/.test(txt);
    });

    const xpAfterFeb4 = await page.textContent('[data-testid="starlight-xp"]');

    // Switch to 2027-02-05 (除夕) & click flex-protect-btn -> streak stays 1 (no break!)
    const chuxiQuickBtn = page.locator('[data-quick-date="2027-02-05"]:visible').first();
    if ((await chuxiQuickBtn.count()) > 0) {
      await chuxiQuickBtn.click();
    } else {
      await selectDate(page, '2027-02-05');
    }
    await page.waitForSelector('[data-testid="flex-protect-btn"]');
    await page.click('[data-testid="flex-protect-btn"]');
    await page.waitForFunction(() => {
      const txt = document.querySelector('[data-testid="streak-days"]')?.textContent || '';
      return /\b1\b|1\s*天/.test(txt);
    });

    // Switch to 2027-02-06 (春节) & toggle speaking micro + check in speaking -> streak becomes 2!
    const chunjieQuickBtn = page.locator('[data-quick-date="2027-02-06"]:visible').first();
    if ((await chunjieQuickBtn.count()) > 0) {
      await chunjieQuickBtn.click();
    } else {
      await selectDate(page, '2027-02-06');
    }
    await page.waitForSelector('[data-testid="flex-protect-btn"]');
    await page.click('[data-testid="speaking-micro-toggle"]');
    await page.click('[data-testid="task-check-speaking"]');
    await page.waitForFunction(() => {
      const txt = document.querySelector('[data-testid="streak-days"]')?.textContent || '';
      return /\b2\b|2\s*天/.test(txt);
    });

    const xpAfterFeb6Text = await page.textContent('[data-testid="starlight-xp"]');
    assert.notEqual(xpAfterFeb6Text, xpAfterFeb4, 'Expected Starlight XP to update after check-in');
    const xpBeforeNote = Number(xpAfterFeb6Text?.match(/\d+/)?.[0] ?? NaN);
    assert.ok(Number.isFinite(xpBeforeNote), `Expected numeric XP before note, got: ${xpAfterFeb6Text}`);

    // 6. P1-3 regression: unsaved capsule draft survives tapping companion & toggling speaking micro
    const sampleNote = `${viewportName} 新春轻学打卡不断线`;
    await page.fill('[data-testid="capsule-note-input"]', sampleNote);
    await page.click('[data-action="tap-companion"]');
    assert.equal(
      await page.inputValue('[data-testid="capsule-note-input"]'),
      sampleNote,
      'Unsaved capsule note must survive tapping companion'
    );
    await page.click('[data-testid="capsule-save-btn"]');
    await page.waitForFunction(
      (expectedXp) => {
        const txt = document.querySelector('[data-testid="starlight-xp"]')?.textContent || '';
        const num = Number(txt.match(/\d+/)?.[0] ?? NaN);
        return num === expectedXp;
      },
      xpBeforeNote + 5
    );
    const xpBeforeReload = await page.textContent('[data-testid="starlight-xp"]');

    // P1-2 regression: browsing a future date (2027-06-12) keeps global streak = 2 (never drops to 0!)
    await selectDate(page, '2027-06-12');
    const streakWhileBrowsingFuture = await page.textContent('[data-testid="streak-days"]');
    assert.ok(
      streakWhileBrowsingFuture && /\b2\b|2\s*天/.test(streakWhileBrowsingFuture),
      `Expected global streak 2 to stay stable when browsing 2027-06-12, got: ${streakWhileBrowsingFuture}`
    );

    // P1-4 regression: focus timer keeps running across switching tabs (Today -> Calendar -> Today)
    await page.click('[data-action="toggle-focus"]');
    assert.ok((await page.textContent('[data-action="toggle-focus"]'))?.includes('暂停'));

    // 7. Navigate through Calendar, Growth (Badges + Mock Score + Recording), and Settings (Export/Import/Reset)
    await clickVisibleNav(page, 'calendar');
    await assertNoHorizontalOverflow(page, `${viewportName} calendar`);

    // P2-5 regression: 2027-06-12 calendar cell renders all 4 stacked markers (🎯📝🛡️) without truncating
    const june12Badges = await page.textContent('[data-cal-date="2027-06-12"] .cal-day-badges');
    assert.ok(
      june12Badges && june12Badges.includes('🎯') && june12Badges.includes('📝') && june12Badges.includes('🛡️'),
      `Expected 2027-06-12 cell to include exam+mock+escort markers, got: ${june12Badges}`
    );

    await clickVisibleNav(page, 'growth');
    await page.waitForSelector('[data-testid="badges-grid"]');
    const badgesText = await page.textContent('[data-testid="badges-grid"]');
    assert.ok(badgesText && badgesText.includes('初星启航'), 'Expected first_star badge in badges grid');
    assert.ok(badgesText && badgesText.includes('除夕守岁星'), 'Expected chuxi_guardian badge in badges grid');

    // P2-7: submit mock score & toggle recording milestone
    await page.fill('[data-form="mock-score"] input[name="label"]', 'CET-6 模考 1');
    await page.fill('[data-form="mock-score"] input[name="score"]', '588');
    await page.click('[data-testid="mock-score-submit-btn"]');
    await page.waitForFunction(() =>
      (document.querySelector('[data-testid="mock-scores-list"]')?.textContent || '').includes('588')
    );
    await page.click('[data-toggle-recording="1"]');
    assert.ok((await page.textContent('[data-toggle-recording="1"]'))?.includes('已存档'));
    await assertNoHorizontalOverflow(page, `${viewportName} growth`);

    await clickVisibleNav(page, 'settings');
    await page.waitForSelector('[data-testid="export-backup-btn"]');
    await page.waitForSelector('[data-testid="import-backup-input"]');
    await assertNoHorizontalOverflow(page, `${viewportName} settings`);

    // P2-7: export backup JSON, reset (P3-8: stays on settings!), then re-import backup and verify data restored
    const downloadPromise = page.waitForEvent('download');
    await page.click('[data-testid="export-backup-btn"]');
    const download = await downloadPromise;
    const backupFilePath = await download.path();
    assert.ok(backupFilePath, 'Expected backup JSON download path');

    await page.click('[data-action="request-reset"]');
    await page.click('[data-action="confirm-reset"]');
    // P3-8: must remain on settings tab after reset
    await page.waitForSelector('[data-testid="export-backup-btn"]');

    await page.setInputFiles('[data-testid="import-backup-input"]', backupFilePath);
    await page.waitForFunction(() =>
      (document.querySelector('.starlight-toast')?.textContent || '').includes('成功合并导入')
    );

    // 8. Return to Today (verify focus timer is STILL running!), reload, and verify persistence!
    await clickVisibleNav(page, 'today');
    assert.ok(
      (await page.textContent('[data-action="toggle-focus"]'))?.includes('暂停'),
      'Focus timer must remain running after returning from other tabs'
    );
    await page.click('[data-action="toggle-focus"]'); // pause cleanly before reload

    await selectDate(page, '2027-02-06');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="companion-card"]');

    const streakAfterReload = await page.textContent('[data-testid="streak-days"]');
    assert.ok(
      streakAfterReload && /\b2\b|2\s*天/.test(streakAfterReload),
      `Expected streak 2 to persist after reload, got: ${streakAfterReload}`
    );
    const xpAfterReload = await page.textContent('[data-testid="starlight-xp"]');
    assert.equal(xpAfterReload, xpBeforeReload, 'Expected Starlight XP to persist after reload');

    await selectDate(page, '2027-02-06');
    const noteAfterReload = await page.inputValue('[data-testid="capsule-note-input"]');
    assert.equal(noteAfterReload, sampleNote, 'Expected capsule note to persist after reload');

    assert.deepEqual(failedResponses, [], `${viewportName} HTTP errors: ${failedResponses.join('; ')}`);
    assert.deepEqual(consoleErrors, [], `${viewportName} console errors: ${consoleErrors.join('; ')}`);
    assert.deepEqual(pageErrors, [], `${viewportName} page errors: ${pageErrors.join('; ')}`);
    console.log(`[e2e] ${viewportName} acceptance suite PASSED!`);
  } finally {
    await context.close();
  }
}

async function main() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error('dist/ directory not found. Run "npm.cmd run build" before E2E tests.');
  }

  const previewPort = await getFreePort();
  const subpathPort = await getFreePort();
  const previewUrl = `http://127.0.0.1:${previewPort}/`;
  const subpathUrl = `http://127.0.0.1:${subpathPort}${SUBPATH_PREFIX}/`;

  const previewChild = startPreviewServer(previewPort);
  const subpathServer = await startSubpathStaticServer(subpathPort);
  let browser;

  try {
    await waitForHttpReady(previewUrl, 15000);
    await waitForHttpReady(subpathUrl, 15000);
    console.log(`[e2e] Static preview ready at ${previewUrl} and subpath server ready at ${subpathUrl}`);

    browser = await launchBrowserWithFallback([
      '--autoplay-policy=no-user-gesture-required',
    ]);

    await verifySubpathStaticHosting(browser, subpathUrl);
    await verifyViewportAcceptance(browser, previewUrl, 'desktop', {
      viewport: { width: 1280, height: 800 },
      acceptDownloads: true,
    });
    await verifyViewportAcceptance(browser, previewUrl, 'mobile', {
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      acceptDownloads: true,
    });

    console.log('[e2e] All PWA subpath + desktop + mobile E2E checks PASSED!');
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (previewChild && !previewChild.killed) {
      previewChild.kill();
    }
    await new Promise((resolve) => subpathServer.close(() => resolve()));
  }
}

main().catch((err) => {
  console.error('[e2e] FAILED:', err);
  process.exitCode = 1;
});
