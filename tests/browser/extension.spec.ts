import { test, expect, chromium, type BrowserContext, type Page, type Worker } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

let context: BrowserContext;
let extensionId: string;
let worker: Worker;
let profile: string;
const openedPages: Page[] = [];
const fixtureUrl = 'http://127.0.0.1:4173/';

async function resetPreferences(): Promise<void> {
  await worker.evaluate(async () => {
    await chrome.storage.local.clear();
    await chrome.storage.local.set({ enabled: true, diagnosticLogging: false });
  });
}

async function openFixture(path = ''): Promise<Page> {
  const page = await context.newPage();
  openedPages.push(page);
  await page.goto(`${fixtureUrl}${path}`);
  return page;
}

test.beforeAll(async () => {
  profile = await mkdtemp(`${tmpdir()}/project-recents-extension-`);
  const extensionPath = resolve('dist-test');
  context = await chromium.launchPersistentContext(profile, {
    headless: false,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  });
  worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  extensionId = new URL(worker.url()).host;
});

test.afterEach(async () => {
  await Promise.all(openedPages.splice(0).map((page) => page.close().catch(() => undefined)));
});

test.afterAll(async () => {
  await context?.close();
  if (profile) await rm(profile, { recursive: true, force: true });
});

test('filters only synthetic verified Projects, remains reversible across tabs and navigation', async () => {
  await resetPreferences();
  const first = await openFixture();
  const projectRecent = first.locator('[data-fixture-recents] a[href="/c/project-1"]');
  await expect(projectRecent).toBeHidden();
  await expect(first.locator('[data-fixture-recents] a[href="/c/standalone-1"]')).toBeVisible();
  await expect(first.locator('[data-fixture-recents] a[href="/c/unknown-1"]')).toBeVisible();
  await expect(first.locator('[data-fixture-projects] a[href="/c/project-1"]')).toBeVisible();

  await first.locator('#insert').click();
  await expect(first.locator('[data-fixture-recents] a[href="/c/inserted"]')).toBeVisible();
  const second = await openFixture();
  await expect(second.locator('[data-fixture-recents] a[href="/c/project-1"]')).toBeHidden();

  const popup = await context.newPage();
  openedPages.push(popup);
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  const fixtureStatus = await popup.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ url: 'http://127.0.0.1:4173/*' });
    if (tab?.id === undefined) throw new Error('Fixture tab was not found');
    return chrome.tabs.sendMessage(tab.id, { type: 'RESCAN' });
  });
  expect(fixtureStatus.status?.counts).toEqual({ PROJECT: 1, STANDALONE: 2, UNKNOWN: 1 });
  const filteringToggle = popup.locator('#enabled');
  await expect(filteringToggle).toBeChecked();
  await filteringToggle.uncheck();
  await expect(first.locator('[data-fixture-recents] a[href="/c/project-1"]')).toBeVisible();
  await expect(second.locator('[data-fixture-recents] a[href="/c/project-1"]')).toBeVisible();
  await expect(popup.locator('#support-status')).toContainText('unavailable');
  await expect(popup.locator('#project-count')).toHaveText('—');
  await filteringToggle.check();
  await expect(first.locator('[data-fixture-recents] a[href="/c/project-1"]')).toBeHidden();
  await expect(second.locator('[data-fixture-recents] a[href="/c/project-1"]')).toBeHidden();
  await popup.locator('#diagnostics').check();
  await expect.poll(async () => worker.evaluate(() => chrome.storage.local.get('diagnosticLogging').then((stored) => stored.diagnosticLogging))).toBe(true);
  await popup.locator('#rescan').click();
  await expect(popup.locator('#support-status')).toContainText('unavailable');

  await first.goto(`${fixtureUrl}work.html`);
  await expect(first.getByRole('heading', { name: 'Simulated Work sessions' })).toBeVisible();
  await expect(first.locator('[data-fixture-recents] a[href="/c/project-1"]')).toBeHidden();
  await expect(first.locator('main a[href="/search"]')).toBeVisible();
});

test('unsupported DOM fails open and reports no invented counts', async () => {
  await resetPreferences();
  const page = await openFixture('unsupported.html');
  await expect(page.locator('[data-project-recents-hidden]')).toHaveCount(0);
  const popup = await context.newPage();
  openedPages.push(popup);
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(popup.locator('#support-status')).toContainText('unavailable');
  await expect(popup.locator('#unknown-count')).toHaveText('—');
});

test('hidden Project rows leave no listitem separator gap and restore their layout on disable', async ({}, testInfo) => {
  await resetPreferences();
  const page = await context.newPage();
  openedPages.push(page);
  const projectRows = Array.from({ length: 12 }, (_, index) => `
    <div role="listitem" class="after:block after:h-px">
      <div role="group"><a href="/g/g-p-layout/c/project-${index}">Synthetic Project</a><button aria-label="Conversation options"></button></div>
    </div>`).join('');
  // This is a locally fulfilled fixture at the approved origin, not a live-site request.
  await page.route('https://chatgpt.com/**', (route) => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><html><head><style>
      [role="group"] { height: 32px; }
      [role="listitem"]::after { content: ""; display: block; height: 1px; }
    </style></head><body>
      <section><div>
        <div><button aria-expanded="true">Recents</button></div>
        <div id="recents">
          <div id="before" role="listitem"><div role="group"><a href="/c/unknown-before">Synthetic unknown before</a></div></div>
          ${projectRows}
          <div id="after" role="listitem"><div role="group"><a href="/c/unknown-after">Synthetic unknown after</a></div></div>
        </div>
      </div></section>
      <section aria-label="Projects"><div id="project-copy" role="listitem"><div role="group"><a href="/g/g-p-layout/c/project-0">Synthetic Project list copy</a></div></div></section>
      <div role="search"><a id="search-copy" href="/g/g-p-layout/c/project-0">Synthetic search copy</a></div>
    </body></html>`,
  }));
  await page.goto('https://chatgpt.com/__local_layout_fixture');
  await expect(page.locator('#recents a[href="/g/g-p-layout/c/project-0"]')).toBeHidden();
  await expect(page.locator('#project-copy')).toBeVisible();
  await expect(page.locator('#search-copy')).toBeVisible();
  const gap = () => page.evaluate(() => {
    const before = document.querySelector('#before')!.getBoundingClientRect();
    const after = document.querySelector('#after')!.getBoundingClientRect();
    return after.top - before.bottom;
  });
  await expect.poll(gap).toBe(0);

  await worker.evaluate(() => chrome.storage.local.set({ enabled: false }));
  await expect(page.locator('#recents a[href="/g/g-p-layout/c/project-0"]')).toBeVisible();
  await expect.poll(gap).toBe(396);
  await worker.evaluate(() => chrome.storage.local.set({ enabled: true }));
  await expect.poll(gap).toBe(0);
  await page.screenshot({ path: testInfo.outputPath('wrapped-recents.png') });
});
