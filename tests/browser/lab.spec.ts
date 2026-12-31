import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const captures = 'screenshots';
async function shot(page: Page, name: string) {
  await mkdir(captures, { recursive: true });
  await page.screenshot({ path: `${captures}/${name}.png`, fullPage: true });
}

async function notebookBackgroundLoads(page: Page) {
  return page.evaluate(async () => {
    const match = getComputedStyle(document.body).backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
    if (!match) return false;
    const image = new Image();
    return new Promise<boolean>(resolve => {
      image.onload = () => resolve(image.naturalWidth > 0);
      image.onerror = () => resolve(false);
      image.src = match[1];
    });
  });
}
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/#/experiment/projectile');
  await expect(page.getByRole('heading', { name: '平抛运动', exact: true })).toBeVisible();
  (page as Page & { labErrors: string[] }).labErrors = errors;
});
test.afterEach(async ({ page }) => {
  expect((page as Page & { labErrors: string[] }).labErrors).toEqual([]);
});

test('play, pause, slow motion, scrub to landing, replay and reset', async ({ page }) => {
  await shot(page, '01-tablet-landscape');
  await page.getByRole('button', { name: '开始实验', exact: true }).tap();
  await expect(page.locator('#run-status')).toHaveText('运动中');
  await page.waitForTimeout(350);
  await page.getByRole('button', { name: '暂停', exact: true }).tap();
  const pausedTime = await page.locator('#time-label').textContent();
  await page.waitForTimeout(120);
  await expect(page.locator('#time-label')).toHaveText(pausedTime!);
  await shot(page, '02-paused-motion');
  await page.getByRole('button', { name: '重置', exact: true }).tap();
  await page.getByLabel('播放速度', { exact: true }).selectOption('0.25');
  await page.getByRole('button', { name: '开始实验', exact: true }).tap();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '暂停', exact: true }).tap();
  const slowTime = parseFloat((await page.locator('#time-label').textContent())!);
  expect(slowTime).toBeGreaterThan(0); expect(slowTime).toBeLessThan(0.4);
  await page.getByLabel('实验进度', { exact: true }).focus();
  await page.getByLabel('实验进度', { exact: true }).press('End');
  await expect(page.locator('#run-status')).toHaveText('已落地');
  await expect(page.getByRole('button', { name: '重新播放' })).toBeVisible();
  await shot(page, '03-landed');
  await page.getByRole('button', { name: '重新播放' }).tap();
  await expect(page.locator('#run-status')).toHaveText('运动中');
  await page.getByRole('button', { name: '重置', exact: true }).tap();
  await expect(page.locator('#run-status')).toHaveText('准备就绪');
});

test('parameter edits preserve previous trajectory, switches work, boundary values remain valid', async ({ page }) => {
  await page.getByLabel('水平初速度数值').fill('20');
  await page.getByLabel('水平初速度数值').press('Tab');
  await expect(page.locator('#comparison-note')).toHaveText('上一组：10 m/s · 20 m');
  await expect(page.locator('#previous-legend')).toBeVisible();
  await shot(page, '04-compare-trajectories');
  await page.getByRole('switch', { name: '对比上一组轨迹' }).uncheck();
  await expect(page.locator('#previous-legend')).toBeHidden();
  await expect(page.locator('#previous-path')).toHaveAttribute('d', '');
  await page.getByRole('switch', { name: '显示运动分解' }).uncheck();
  await expect(page.locator('#decomposition')).toBeHidden();
  await shot(page, '05-clean-view');
  await page.getByLabel('抛出高度数值').fill('100');
  await page.getByLabel('抛出高度数值').press('Tab');
  await expect(page.getByLabel('抛出高度数值')).toHaveValue('50');
  await page.getByLabel('水平初速度数值').fill('0');
  await page.getByLabel('水平初速度数值').press('Tab');
  const initialX = await page.locator('#ball').getAttribute('cx');
  await page.getByLabel('实验进度', { exact: true }).focus();
  await page.getByLabel('实验进度', { exact: true }).press('End');
  await expect(page.locator('#ball')).toHaveAttribute('cx', initialX!);
  await expect(page.locator('#ball')).toHaveAttribute('cy', (await page.locator('#horizontal-dot').getAttribute('cy'))!);
  await shot(page, '06-vertical-fall');
  await page.getByRole('button', { name: '恢复默认设置' }).tap();
  await expect(page.getByLabel('水平初速度数值')).toHaveValue('10');
  await expect(page.getByLabel('抛出高度数值')).toHaveValue('20');
  await expect(page.getByRole('switch', { name: '显示运动分解' })).toBeChecked();
});

test('real touch interaction on parameter slider updates trajectory', async ({ page }) => {
  const box = await page.getByLabel('水平初速度', { exact: true }).boundingBox();
  await page.touchscreen.tap(box!.x + box!.width * 0.75, box!.y + box!.height / 2);
  expect(parseFloat(await page.getByLabel('水平初速度数值').inputValue())).toBeGreaterThan(15);
  await expect(page.locator('#previous-legend')).toBeVisible();
  await shot(page, '07-touch-parameter');
});

for (const size of [{ name: 'tablet-portrait', width: 820, height: 1180 }, { name: 'small-tablet', width: 768, height: 1024 }, { name: 'phone', width: 390, height: 844 }]) {
  test(`responsive layout: ${size.name}`, async ({ page }) => {
    await page.setViewportSize(size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.getByLabel('水平初速度数值')).toBeVisible();
    await shot(page, `08-${size.name}`);
  });
}

test('offline reload and a new page work after actual service-worker caching', async ({ page, context }) => {
  await expect(page.locator('#offline-status')).toHaveText('离线已就绪', { timeout: 20000 });
  await page.reload();
  await expect(page.locator('#offline-status')).toHaveText('离线已就绪');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: '开始实验', exact: true })).toBeVisible();
  await expect(page.locator('#offline-status')).toHaveText('离线可用');
  await page.getByRole('button', { name: '开始实验', exact: true }).tap();
  await expect(page.locator('#run-status')).toHaveText('运动中');
  await page.getByRole('button', { name: '暂停', exact: true }).tap();
  await shot(page, '09-offline');
  const offlinePage = await context.newPage();
  await offlinePage.goto('/#/experiment/projectile');
  await expect(offlinePage.getByRole('heading', { name: '平抛运动', exact: true })).toBeVisible();
  await offlinePage.close();
  await context.setOffline(false);
});

test('help explains offline requirements and can close', async ({ page }) => {
  await page.getByRole('button', { name: '使用说明' }).tap();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('heading', { name: '在 iPad 上离线使用' })).toBeVisible();
  await shot(page, '10-help');
  await page.getByRole('button', { name: '关闭', exact: true }).tap();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('GitHub Pages style subdirectory supports assets, manifest, and offline reopen', async ({ page, context }) => {
  const url = 'http://127.0.0.1:4174/physics-lab/#/experiment/projectile';
  await page.goto(url);
  await expect(page.getByRole('heading', { name: '平抛运动', exact: true })).toBeVisible();
  await expect(page.locator('#offline-status')).toHaveText('离线已就绪');
  const manifestHref = await page.locator('link[rel=manifest]').getAttribute('href');
  const response = await page.request.get(new URL(manifestHref!, url).href);
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(new URL(manifest.start_url, url).pathname).toBe('/physics-lab/');
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#offline-status')).toHaveText('离线可用');
  await page.getByRole('button', { name: '开始实验', exact: true }).tap();
  await expect(page.locator('#run-status')).toHaveText('运动中');
  await context.setOffline(false);
  await shot(page, '11-subdirectory-deployment');
});

test('website homepage lists real models and links to the working experiment', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: '初高中物理实验' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '平抛运动', exact: true })).toBeVisible();
  await expect(page.getByAltText('平抛运动示意图')).toBeVisible();
  await shot(page, '14-website-home');
  await page.getByRole('link', { name: '进入平抛运动实验' }).tap();
  await expect(page).toHaveURL(/#\/experiment\/projectile$/);
  await page.getByRole('button', { name: '开始实验', exact: true }).tap();
  await expect(page.locator('#run-status')).toHaveText('运动中');
  await page.getByRole('link', { name: '物理实验室首页' }).tap();
  await expect(page.getByRole('heading', { level: 1, name: '初高中物理实验' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: '开始实验', exact: true })).toBeVisible();
  await expect(page.locator('#run-status')).toHaveText('准备就绪');
  await page.reload();
  await expect(page.getByRole('button', { name: '开始实验', exact: true })).toBeVisible();
});

test('offline homepage and model navigation remain usable after closing the page', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.locator('#offline-status')).toHaveText('离线已就绪');
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.feature svg')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: '初高中物理实验' })).toBeVisible();
  await page.getByRole('link', { name: '进入平抛运动实验' }).tap();
  await expect(page.locator('#stage')).toBeVisible();
  expect(await notebookBackgroundLoads(page)).toBe(true);
  await page.getByRole('button', { name: '开始实验', exact: true }).tap();
  await expect(page.locator('#run-status')).toHaveText('运动中');
  await page.getByRole('link', { name: '物理实验室首页' }).tap();
  await expect(page.getByRole('heading', { level: 1, name: '初高中物理实验' })).toBeVisible();
  await shot(page, '15-home-offline');
  await context.setOffline(false);
});

for (const size of [{ width: 820, height: 1180, name: 'tablet' }, { width: 390, height: 844, name: 'phone' }]) {
  test(`homepage layout: ${size.name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('link', { name: '进入平抛运动实验' }).tap();
    await expect(page.getByRole('button', { name: '开始实验', exact: true })).toBeVisible();
    await page.getByRole('link', { name: '物理实验室首页' }).tap();
    await shot(page, `16-home-${size.name}`);
  });
}

test('unknown model URL offers a route back to the directory', async ({ page }) => {
  await page.goto('/#/experiment/unknown');
  await expect(page.getByRole('heading', { name: '未找到这个模型' })).toBeVisible();
  await page.getByRole('link', { name: '返回实验目录', exact: true }).tap();
  await expect(page.getByRole('link', { name: '进入平抛运动实验' })).toBeVisible();
});
