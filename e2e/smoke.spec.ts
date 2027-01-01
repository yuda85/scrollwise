import { expect, test } from '@playwright/test';

/** Stands in for YouTube's player script: two videos per channel, and every video starts at once. */
const FAKE_YOUTUBE = `
  window.YT = { Player: class {
    constructor(el, { videoId, playerVars, events }) {
      this.list = playerVars.list;
      if (this.list) return;
      window.played = [];
      el.replaceWith(Object.assign(document.createElement('iframe'), { title: 'player' }));
      this.events = events;
      setTimeout(() => { events.onReady(); this.loadVideoById(videoId); });
    }
    getPlaylist() { return ['a', 'b'].map((x) => (x + this.list.slice(4)).slice(0, 11)); }
    loadVideoById(id) { window.played.push(id); this.playVideo(); }
    playVideo() { this.state = 1; this.events.onStateChange({ data: 1 }); }
    pauseVideo() { this.state = 2; this.events.onStateChange({ data: 2 }); }
    getPlayerState() { return this.state; }
    seekTo() {} mute() {} unMute() {} destroy() {}
  } };
  window.onYouTubeIframeAPIReady();`;

test('swipe between videos, read in the side panel, review the next day, and open without a network', async ({ page, context }) => {
  // Keep the run independent of the real YouTube.
  await context.route((url) => url.hostname !== 'localhost', (route) =>
    route.request().url().endsWith('/iframe_api') ? route.fulfill({ contentType: 'text/javascript', body: FAKE_YOUTUBE }) : route.abort(),
  );
  const played = () => page.evaluate(() => (window as unknown as { played?: string[] }).played?.length ?? 0);

  await page.goto('./');
  await expect.poll(played).toBe(1);
  for (const count of [2, 3]) {
    await page.keyboard.press('ArrowDown');
    await expect.poll(played).toBe(count);
  }

  const panel = page.getByRole('dialog');
  await page.locator('.page:not([inert])').getByRole('button', { name: 'רעיון', exact: true }).click();
  const idea = (await panel.locator('app-idea h2').textContent())!;
  await panel.getByRole('button', { name: 'שמירת הרעיון' }).click();
  await panel.getByRole('button', { name: 'לא רלוונטי' }).click();
  await expect(panel).toBeHidden();
  await expect.poll(played).toBe(4);

  await page.goto('./library');
  await expect(page.getByText(idea)).toBeVisible();
  await page.getByRole('tab', { name: 'חזרה יומית' }).click();
  await expect(page.getByText('אין שאלות להיום')).toBeVisible();

  await page.clock.setFixedTime(Date.now() + 24 * 60 * 60 * 1000);
  await page.reload();
  await page.getByRole('button', { name: 'הצגת התשובה' }).click();
  await page.getByRole('button', { name: 'לא זכרתי' }).waitFor();
  await page.getByRole('button', { name: 'זכרתי', exact: true }).click();
  await expect(page.getByText('אין שאלות להיום')).toBeVisible();

  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.waitForFunction(async () => (await caches.keys()).some((name) => name.includes('assets:app:cache')));
  await context.setOffline(true);
  await page.goto('./feed');
  await expect(page.locator('.page:not([inert]) app-idea h2')).toBeVisible();
  await page.goto('./library');
  await expect(page.getByText(idea)).toBeVisible();
});
