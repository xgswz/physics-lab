import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const categories = ['光学', '运动学', '受力分析', '牛顿定律', '曲线运动', '天体运动', '功能关系', '动量', '波', '电场', '电路'];
const problems = new WeakMap<Page, string[]>();
async function shot(page: Page, name: string) {
  await mkdir('screenshots', { recursive: true }); await page.screenshot({ path: `screenshots/catalog-${name}.png`, fullPage: true });
}
test.beforeEach(async ({ page }) => {
  const errors: string[] = []; problems.set(page, errors);
  page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) });
  await page.goto('/#/');
});
test.afterEach(async ({ page }) => { expect(problems.get(page)).toEqual([]) });

test('homepage lists the eleven requested directories in order and keeps each real model once', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: '章节目录', exact: true });
  await expect(nav.locator('a strong')).toHaveText(categories);
  await expect(nav.locator('a span')).toHaveText([1,12,21,21,18,3,0,1,0,0,0].map(n=>n?n+' 个模型':'暂无模型'));
  await expect(page.locator('.library-heading').first()).toContainText('11 个目录 · 77 个模型');
  await expect(nav.getByRole('link')).toHaveCount(11);
  await expect(nav.getByRole('link', { name: '查看运动学目录' })).toContainText('12 个模型');
  await expect(nav.getByRole('link', { name: '查看牛顿定律目录' })).toContainText('21 个模型');
  await expect(nav.getByRole('link', { name: '查看曲线运动目录' })).toContainText('18 个模型');
  await expect(nav.getByRole('link', { name: '查看功能关系目录' })).toContainText('暂无模型');
  await expect(page.getByRole('heading', { name: '全部实验', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: '查看动量目录' })).toContainText('1 个模型');
  await expect(nav.getByRole('link', { name: '查看天体运动目录' })).toContainText('3 个模型');
  await expect(page.locator('.model-card')).toHaveCount(77);
  for (const name of ['平抛运动','小球落在弹簧上','外力与曲线运动','板块运动','小船过河','小球与圆弧滑车','天体变轨','凸透镜成像']) await expect(page.getByRole('link', { name: `进入${name}实验`, exact: true })).toHaveCount(1);
  await shot(page, 'home');
});

test('chapter pages, model breadcrumb, reload and browser back/forward form a working directory flow', async ({ page }) => {
  await page.getByRole('link', { name: '查看牛顿定律目录', exact: true }).tap();
  await expect(page).toHaveURL(/#\/category\/newtons-second-law$/);
  await expect(page.getByRole('heading', { level: 1, name: '牛顿定律' })).toBeVisible();
  await expect(page.locator('.model-card')).toHaveCount(21);
  await expect(page.getByRole('link', { name: '进入板块运动实验' })).toBeVisible();
  await expect(page.getByRole('link', { name: '进入小球落在弹簧上实验' })).toBeVisible();
  await expect(page.getByRole('link', { name: '进入平抛运动实验' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: '查看牛顿定律目录', exact: true })).toHaveAttribute('aria-current', 'page');
  await shot(page, 'newton');
  await page.getByRole('link', { name: '进入板块运动实验' }).tap();
  await expect(page.locator('#plank-stage')).toBeVisible();
  await page.locator('.experiment-breadcrumb').getByRole('link', { name: '牛顿定律', exact: true }).tap();
  await expect(page.getByRole('heading', { level: 1, name: '牛顿定律' })).toBeVisible();
  await page.goBack(); await expect(page.locator('#plank-stage')).toBeVisible();
  await page.goForward(); await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: '牛顿定律' })).toBeVisible();
  await expect(page).toHaveTitle('牛顿定律 · 物理实验室');
});

test('each populated chapter filters correctly and empty directories provide a truthful return path', async ({ page }) => {
  await page.goto('/#/category/curved-motion');
  await expect(page.locator('.model-card')).toHaveCount(18);
  await expect(page.getByRole('link', { name: '进入小船过河实验' })).toBeVisible();
  await expect(page.getByRole('link', { name: '进入平抛运动实验' })).toBeVisible();
  await expect(page.getByRole('link', { name: '进入外力与曲线运动实验' })).toBeVisible();
  await shot(page, 'curved-motion');
  await page.getByRole('link', { name: '查看动量目录', exact: true }).tap();
  await expect(page.locator('.model-card')).toHaveCount(1);
  await expect(page.getByRole('link', { name: '进入小球与圆弧滑车实验' })).toBeVisible();
  await page.getByRole('link', { name: '查看天体运动目录', exact: true }).tap();
  await expect(page.locator('.model-card')).toHaveCount(3);
  await expect(page.getByRole('link', { name: '进入天体变轨实验' })).toBeVisible();
  for (const [id, name] of [['work-energy','功能关系'],['waves','波'],['electric-field','电场'],['circuits','电路']]) {
    await page.goto(`/#/category/${id}`);
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '本目录暂未添加模型', exact: true })).toBeVisible();
    await expect(page.locator('.model-card')).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^进入.*实验$/ })).toHaveCount(0);
  }
  await shot(page, 'empty');
  await page.getByRole('link', { name: '返回实验目录', exact: true }).tap();
  await expect(page.getByRole('heading', { level: 1, name: '初高中物理实验' })).toBeVisible();
});

test('the model picker groups real experiments by chapter and old model URLs remain usable', async ({ page }) => {
  await page.goto('/#/experiment/projectile');
  await expect(page.locator('#stage')).toBeVisible();
  const groups = await page.locator('#experiment-picker optgroup').evaluateAll(groups => groups.map(g => g.getAttribute('label')));
  expect(groups).toEqual(['光学','运动学','受力分析','牛顿定律','曲线运动','天体运动','动量']);
  await expect(page.locator('#experiment-picker option')).toHaveCount(77);
  await expect(page.locator('#experiment-picker optgroup[label="动量"] option')).toHaveAttribute('value','arc-cart');
  await page.getByLabel('实验模型', { exact: true }).selectOption('river-crossing');
  await expect(page.locator('#river-stage')).toBeVisible();
  await page.locator('.experiment-breadcrumb').getByRole('link', { name: '曲线运动', exact: true }).tap();
  await expect(page.getByRole('heading', { level: 1, name: '曲线运动' })).toBeVisible();
});

test('directory navigation remains touch-sized and fits portrait tablets and phones', async ({ page }) => {
  for (const size of [{ width: 820, height: 1180, name: 'tablet' }, { width: 390, height: 844, name: 'phone' }]) {
    await page.setViewportSize(size); await page.goto('/#/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const name of categories) {
      const link = page.getByRole('link', { name: `查看${name}目录`, exact: true });
      const box = (await link.boundingBox())!; expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await shot(page, size.name);
    await page.getByRole('link', { name: '查看动量目录', exact: true }).tap();
    await expect(page.getByRole('heading', { level: 1, name: '动量' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

for (const base of ['http://127.0.0.1:4173/', 'http://127.0.0.1:4174/physics-lab/']) {
  test(`offline chapter reload, empty chapter and fresh-page model navigation at ${new URL(base).pathname}`, async ({ page, context }) => {
    await page.goto(`${base}#/`); await expect(page.locator('#offline-status')).toHaveText('离线已就绪'); await page.reload();
    await context.setOffline(true);
    await page.getByRole('link', { name: '查看曲线运动目录', exact: true }).tap(); await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: '曲线运动' })).toBeVisible();
    await page.getByRole('link', { name: '进入小船过河实验' }).tap(); await page.locator('#river-arrival').tap();
    await expect(page.locator('#river-drift-value')).toHaveText('+30.00 m');
    const fresh = await context.newPage(); const errors: string[] = [];
    fresh.on('pageerror', e => errors.push(e.message)); fresh.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
    await fresh.goto(`${base}#/category/waves`);
    await expect(fresh.getByRole('heading', { name: '本目录暂未添加模型' })).toBeVisible();
    await fresh.getByRole('link', { name: '查看曲线运动目录', exact: true }).tap();
    await fresh.getByRole('link', { name: '进入平抛运动实验' }).tap(); await fresh.locator('#play').tap();
    await expect(fresh.locator('#run-status')).toHaveText('运动中'); expect(errors).toEqual([]);
    await fresh.close(); await context.setOffline(false);
  });
}

test('unknown chapter URLs recover to the eleven-directory homepage', async ({ page }) => {
  await page.goto('/#/category/missing'); await expect(page.getByRole('heading', { name: '未找到这个目录' })).toBeVisible();
  await page.getByRole('link', { name: '返回实验目录', exact: true }).tap();
  await expect(page.getByRole('navigation', { name: '章节目录' }).getByRole('link')).toHaveCount(11);
});
