import { expect, test } from '@playwright/test';

test('the homepage renders without a blocking stylesheet and reuses its font preloads', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('link[rel="stylesheet"]')).toHaveCount(0);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter(face => face.status === 'loaded').map(face => face.weight);
  });
  expect(fonts).toContain('400 700');
  const preloads = page.locator('link[rel="preload"][as="font"]');
  await expect(preloads).toHaveCount(2);
  expect(
    await preloads.evaluateAll(links =>
      links.every(
        link => performance.getEntriesByName((link as HTMLLinkElement).href).length === 1,
      ),
    ),
  ).toBe(true);
});

test('only the saved theme preview loads on entry and the image follows theme changes', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    if (!localStorage.getItem('theme')) localStorage.setItem('theme', 'light');
  });
  const requested = new Set<string>();
  page.on('request', request => {
    const theme = request.url().match(/atlas-manager-home-(light|dark)\./)?.[1];
    if (theme) requested.add(theme);
  });
  await page.goto('/');
  const preview = page.getByRole('link', { name: 'Read the Atlas Manager guide' }).getByRole('img');
  await expect(preview).toHaveJSProperty('complete', true);
  await expect(preview).toHaveAttribute('src', /atlas-manager-home-light/);
  expect(await preview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(
    0,
  );
  expect([...requested]).toEqual(['light']);

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(preview).toHaveAttribute('src', /atlas-manager-home-dark/);
  await expect.poll(() => [...requested]).toEqual(['light', 'dark']);

  await page.getByRole('link', { name: 'Read the Atlas Manager guide' }).click();
  await expect(page).toHaveURL(/\/docs\/install\/manager\/$/);
  await page.getByRole('link', { name: 'AtlasOS Home', exact: true }).click();
  await expect(preview).toHaveAttribute('src', /atlas-manager-home-dark/);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the homepage displays a preview and a download link', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Download Atlas Manager' })).toBeVisible();
    const preview = page
      .getByRole('link', { name: 'Read the Atlas Manager guide' })
      .getByRole('img');
    await expect(preview).toHaveAttribute('src', /atlas-manager-home-dark/);
    await expect(preview).toHaveJSProperty('complete', true);
    expect(await preview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(
      0,
    );
  });
});

test('Tab skips social links on hidden players and rotation waits for focus to leave', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/');
  const player = page.locator('#player-slideshow');
  await player.scrollIntoViewIfNeeded();
  const fleh = page.getByRole('button', { name: 'Show Fleh' });
  await fleh.press('Space');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Fleh on X' })).toBeFocused();
  await page.clock.fastForward(6000);
  await expect(fleh).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('link', { name: 'Fleh on X' })).toBeFocused();

  await page.getByRole('button', { name: 'Show Mistic' }).press('Space');
  await page.getByRole('link', { name: 'Mistic on Twitch' }).press('Tab');
  await expect(page.getByRole('link', { name: 'Get in touch' })).toBeFocused();
  await page.clock.fastForward(6000);
  await expect(page.getByRole('button', { name: 'Show al0rante' })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('the moon sits behind the mountains and clears the installation guide', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [390, 844],
    [650, 760],
    [1366, 768],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const overlap = await page.locator('.hero-copy p:last-child').evaluate(hint => {
      const text = document.createRange();
      text.selectNodeContents(hint);
      const moon = document.querySelector('.stage-moon-disc')!.getBoundingClientRect();
      return [...text.getClientRects()].some(
        line =>
          line.left < moon.right &&
          line.right > moon.left &&
          line.bottom > moon.top &&
          line.top < moon.bottom,
      );
    });
    expect(overlap, `installation text over the moon at ${width}px`).toBe(false);
  }

  // At desktop size the left slope cuts across the lower-left quadrant of the disc.
  // Enable hit testing on just those shapes to check their actual paint order.
  await page.addStyleTag({
    content: '.stage-moon-disc, .alpine-west path { pointer-events: visiblePainted }',
  });
  const layers = await page.locator('.stage-moon-disc').evaluate(disc => {
    const { x, y, width, height } = disc.getBoundingClientRect();
    return document
      .elementsFromPoint(x + width * 0.18, y + height * 0.8)
      .filter(node => node === disc || node.closest('.alpine-west'))
      .map(node => (node === disc ? 'moon' : 'ridge'));
  });
  expect(layers[0]).toBe('ridge');
  expect(layers.at(-1)).toBe('moon');
});

test('the footer keeps the whole summit flag in frame on a 4K screen', async ({ page }) => {
  await page.setViewportSize({ width: 3840, height: 2160 });
  await page.goto('/');
  const clearance = await page.locator('.footer-horizon').evaluate(horizon => {
    const flag = horizon.querySelector('.footer-flag')!;
    return flag.getBoundingClientRect().top - horizon.getBoundingClientRect().top;
  });
  expect(clearance).toBeGreaterThan(0);
});

test('ambient illustration loops pause offscreen and stop for reduced motion', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  await page.goto('/');
  const snow = page.locator('.vignette-snow');
  const mist = page.locator('.cf-mist');
  await snow.scrollIntoViewIfNeeded();
  await expect(snow).toHaveCSS('animation-play-state', 'running');
  await expect(mist).toHaveCSS('animation-play-state', 'paused');
  await mist.scrollIntoViewIfNeeded();
  await expect(snow).toHaveCSS('animation-play-state', 'paused');
  await expect(mist).toHaveCSS('animation-play-state', 'running');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(snow).toHaveCSS('animation-name', 'none');
  await expect(mist).toHaveCSS('animation-name', 'none');
});

test('keyboard controls launch fireworks and switch the campfire, respecting motion changes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const flag = page.getByRole('button', { name: 'Launch fireworks' });
  const camp = page.getByRole('button', { name: 'Campfire', exact: true });
  await page.getByRole('link', { name: 'Read the Atlas Manager guide' }).press('Tab');
  await expect(flag).toBeFocused();
  await flag.press('Enter');
  await expect(page.locator('[data-summit-world]')).toHaveAttribute('data-flag-lowered', '');
  await page.keyboard.press('Tab');
  await expect(camp).toBeFocused();
  await expect(camp).toHaveAttribute('aria-pressed', 'true');
  await camp.press('Space');
  await expect(camp).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-camp]')).toHaveAttribute('data-camp-out', '');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(flag).toBeHidden();
  await expect(page.locator('.manager-window canvas')).toHaveCount(0);
  await camp.press('Enter');
  await expect(camp).toHaveAttribute('aria-pressed', 'true');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(flag).toBeVisible();
  await page.setViewportSize({ width: 320, height: 760 });
  await expect(camp).toBeHidden();
  await flag.scrollIntoViewIfNeeded();
  await expect(flag).toBeInViewport();
  // Fractional translations of the stage can give a 44px box a height of 43.99999px.
  const size = await flag.evaluate(element => {
    const { width, height } = element.getBoundingClientRect();
    return Math.round(Math.min(width, height));
  });
  expect(size).toBeGreaterThanOrEqual(44);
  await flag.press('Space');
  const canvas = page.locator('.manager-window canvas');
  await expect(canvas).toHaveCount(1);
  await page.locator('.site-footer').scrollIntoViewIfNeeded();
  await expect(canvas).toHaveCount(0);
  await flag.scrollIntoViewIfNeeded();
  await flag.press('Enter');
  await expect(canvas).toHaveCount(1);
});

test('player controls pause across focus changes and support keyboard selection', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Pause slideshow').scrollIntoViewIfNeeded();
  await button('Pause slideshow').press('Space');
  await button('Next player').press('Enter');
  const second = button('Show al0rante');
  await expect(second).toHaveAttribute('aria-current', 'true');
  await page.getByRole('link', { name: 'Get in touch' }).focus();
  await page.clock.fastForward(6000);
  await expect(second).toHaveAttribute('aria-current', 'true');
  await button('Resume slideshow').press('Space');
  await page.clock.fastForward(6000);
  await expect(second).toHaveAttribute('aria-current', 'false');
  await button('Previous player').press('Enter');
  await expect(second).toHaveAttribute('aria-current', 'true');
  await second.press('Home');
  await expect(button('Show Mistic')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(button('Show Fleh')).toBeFocused();
  await expect(button('Show Fleh')).toHaveAttribute('aria-current', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(button('Pause slideshow')).toBeHidden();
  await page.getByRole('link', { name: 'Get in touch' }).focus();
  await page.clock.fastForward(6000);
  await expect(button('Show Fleh')).toHaveAttribute('aria-current', 'true');
});

test('compact navigation keeps help in the header and the menu works at tablet widths', async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 860 });
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Toggle mobile menu' });
  const help = page.getByRole('button', { name: 'Ask AI' });
  await expect(help).toHaveCSS('position', 'relative');
  await menu.click();
  await expect(
    page.getByRole('link', { name: 'Documentation', exact: true }).first(),
  ).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 860 });
  await expect(help).toHaveCSS('position', 'fixed');
  await expect(menu).toBeHidden();
  await page.setViewportSize({ width: 820, height: 860 });
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await page.goto('/docs/');
  for (const width of [320, 390, 640, 768, 1023]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(help).toBeInViewport();
    const gap = await page.locator('#main-header').evaluate(header => {
      const boxes = [...header.querySelectorAll('a,button')]
        .map(e => e.getBoundingClientRect())
        .filter(r => r.width);
      return Math.min(...boxes.slice(1).map((r, i) => r.left - boxes[i]!.right));
    });
    expect(gap, `header gap at ${width}px`).toBeGreaterThanOrEqual(0);
  }
});
