import { expect, test, type Page } from '@playwright/test';

const EMPTY_WALL = { updatedAt: null, monthly: [], oneOff: [] };

function serveSupporters(page: Page, body: unknown, status = 200) {
  return page.route('**/api/supporters', route =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }),
  );
}

// The docs home loads the supporter wall; never let the local Worker ask the real bot for it.
test.beforeEach(async ({ page }) => {
  await serveSupporters(page, EMPTY_WALL);
});

test('the docs home thanks supporters by name, members first with their tier', async ({ page }) => {
  await serveSupporters(page, {
    updatedAt: null,
    monthly: [{ name: 'Sam Sample', tier: 'Gigabyte' }],
    oneOff: [{ name: 'Jo Example' }, { name: '<b>Alex</b>' }],
  });
  await page.goto('/docs/');

  const monthly = page.getByRole('region', { name: 'Monthly members' });
  await expect(monthly.getByRole('listitem')).toHaveText(['Sam Sample, Gigabyte']);
  await expect(monthly.locator('.supporter-wall__tier')).toHaveText('Gigabyte');
  const oneOff = page.getByRole('region', { name: 'One-off supporters' });
  await expect(oneOff.getByRole('listitem')).toHaveText(['Jo Example', '<b>Alex</b>']);
  await expect(page.getByRole('link', { name: 'Support Atlas on Ko-fi' })).toHaveAttribute(
    'href',
    'https://ko-fi.com/atlasos',
  );
});

test('without names the docs home keeps only the thank-you line and the button', async ({
  page,
}) => {
  await serveSupporters(page, 'Bad Gateway', 502);
  await page.goto('/docs/');
  await expect(
    page.getByText('Supporters who make their support public on Ko-fi appear here'),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Support Atlas on Ko-fi' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.supporter-wall__panel')).toHaveCount(0);
});

test('built docs search can load its WebAssembly and navigate to a match', async ({ page }) => {
  await page.goto('/docs/');
  await page.locator('#navbar-search-button').click();
  await page.getByRole('combobox').fill('install');
  const result = page.getByRole('option').first();
  await expect(result).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(/\/docs\/.+/);
});

test('the article and its Markdown rendition share a negotiated URL', async ({ request }) => {
  const path = '/docs/atlas-configuration/atlas-folder/';
  const html = await request.get(path, { headers: { Accept: 'text/html' } });
  expect(html.headers()['content-type']).toContain('text/html');
  expect(html.headers()['vary']).toContain('Accept');
  const md = await request.get(path, { headers: { Accept: 'text/markdown' } });
  expect(md.headers()['content-type']).toContain('text/markdown');
  expect(md.headers()['vary']).toContain('Accept');
  expect(await md.text()).toContain(
    '[the steps to restore the Atlas folder](/docs/faq/post-install/#restoring-the-atlas-folder)',
  );
});

test('Markdown exports preserve article structure, links and inline code', async ({ request }) => {
  const response = await request.get('/docs/install.md');
  expect(response.ok()).toBe(true);
  const article = await response.text();
  expect(article).toContain('## Choose your route');
  expect(article).toMatch(/^\| Your PC\s+\| What to do\s+\|$/m);
  expect(article).toContain('[Create an Atlas ISO](/docs/install/iso/)');
  expect(article).toContain('`AtlasManager.exe`');
  expect(article).not.toContain('\\<p>');
});

test('the docs sidebar navigates without prefetching visible articles', async ({ page }) => {
  await page.goto('/docs/');
  const install = page.locator('#sidebar a[href="/docs/install/"]');
  await expect(install).toBeVisible();
  await expect(
    page.locator('#sidebar a[href^="/docs/"]:not([data-astro-prefetch="false"])'),
  ).toHaveCount(0);
  await install.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Install Atlas');
});

test('inline code stays monospaced when web fonts are unavailable', async ({ page }) => {
  await page.route('**/*.woff2', route => route.abort());
  await page.goto('/docs/faq/post-install/');
  const widths = await page
    .locator('.docs-content code')
    .first()
    .evaluate(element => {
      const { fontSize, fontFamily } = getComputedStyle(element);
      const context = document.createElement('canvas').getContext('2d')!;
      context.font = `${fontSize} ${fontFamily}`;
      return ['iiii', 'WWWW'].map(text => context.measureText(text).width);
    });
  expect(widths[0]).toBe(widths[1]);
});

test('screenshot links include the visible caption in their accessible name', async ({ page }) => {
  for (const path of ['/docs/install/iso/', '/docs/install/manager/']) {
    await page.goto(path);
    const links = page.locator('a[data-shot-theme]:visible');
    await expect(links).toHaveCount(2);
    for (const link of await links.all()) {
      const caption = await link.locator('figcaption').innerText();
      await expect(link).toHaveAccessibleName(`${caption} Enlarge screenshot`);
    }
  }
});

test('the homepage and missing pages negotiate HTML and Markdown', async ({ request }) => {
  for (const path of ['/', '/this-page-does-not-exist', '/docs/this-page-does-not-exist/']) {
    const status = path === '/' ? 200 : 404;
    const markdown = await request.get(path, { headers: { Accept: 'text/markdown' } });
    expect(markdown.status()).toBe(status);
    expect(markdown.headers()['vary']).toContain('Accept');
    expect(markdown.headers()['content-type']).toContain('text/markdown');
    expect(await markdown.text()).toContain(status === 200 ? '# AtlasOS' : '# Page not found');

    const html = await request.get(path, { headers: { Accept: 'text/html' } });
    expect(html.status()).toBe(status);
    expect(html.headers()['vary']).toContain('Accept');
    expect(html.headers()['content-type']).toContain('text/html');
    expect(await html.text()).toContain(
      status === 200 ? 'Download Atlas Manager' : 'Page Not Found',
    );

    const head = await request.head(path, { headers: { Accept: 'text/markdown' } });
    expect(head.status()).toBe(status);
    expect(head.headers()['content-type']).toContain('text/markdown');
    expect(await head.text()).toBe('');
  }

  const asset = await request.get('/docs/install/playbook/', {
    headers: { Accept: 'text/markdown' },
    maxRedirects: 0,
  });
  expect(asset.status()).toBe(301);
  expect(asset.headers()['location']).toMatch(/\/docs\/install\/manager\/$/);
});
test('branding panels have working targets and support keyboard selection', async ({ page }) => {
  await page.goto('/docs/branding/');
  const tabs = page.getByRole('tab');
  const targetsExist = await tabs.evaluateAll(buttons =>
    buttons.every(button => document.getElementById(button.getAttribute('aria-controls') ?? '')),
  );
  expect(targetsExist).toBe(true);
  await tabs.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: 'Version 2', exact: true })).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('branding downloads remain available', async ({ page }) => {
    await page.goto('/docs/branding/');
    await expect(
      page.getByRole('heading', { name: 'Version 2', exact: true }).first(),
    ).toBeVisible();
    await expect(page.locator('[data-tab-panel="v2"] a').first()).toBeVisible();
  });

  test('the supporter wall keeps its button and explains the missing names', async ({ page }) => {
    await page.goto('/docs/');
    await expect(page.getByRole('link', { name: 'Support Atlas on Ko-fi' })).toBeVisible();
    // Playwright's text matching skips <noscript>, so check the note element and read its text.
    const note = page.locator('[data-supporter-wall] .supporter-wall__note');
    await expect(note).toBeVisible();
    expect(await note.evaluate(element => element.textContent)).toBe(
      "Supporters' names load with JavaScript.",
    );
    await expect(page.locator('.supporter-wall__panel')).toHaveCount(0);
  });
});
