import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const problems = new WeakMap<Page, string[]>();
async function shot(page: Page, name: string) { await mkdir('screenshots', { recursive: true }); await page.screenshot({ path: `screenshots/orbit-${name}.png`, fullPage: true }) }
async function edit(page: Page, label: string, value: string) { const field = page.getByLabel(`${label}数值`, { exact: true }); await field.fill(value); await field.press('Tab') }
async function state(page: Page) { return page.locator('#orbit-stage').evaluate(el => Object.fromEntries(Object.entries((el as SVGElement).dataset).map(([k,v]) => [k, v === 'true' ? true : v === 'false' ? false : Number.isFinite(Number(v)) ? Number(v) : v]))) }
test.beforeEach(async ({ page }) => {
  const errors: string[] = []; problems.set(page, errors); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
  await page.goto('/#/experiment/orbit-transfer'); await expect(page.locator('#orbit-stage')).toBeVisible();
});
test.afterEach(async ({ page }) => { expect(problems.get(page)).toEqual([]) });

test('the astronomy directory, picker and help reach the real two-burn model', async ({ page }) => {
  await page.locator('.experiment-breadcrumb').getByRole('link', { name: '天体运动', exact: true }).tap();
  await expect(page.locator('.model-card')).toHaveCount(1); await page.getByRole('link', { name: '进入天体变轨实验' }).tap();
  await expect(page.getByRole('heading', { name: '天体变轨', exact: true })).toBeVisible();
  await expect(page.locator('#experiment-picker optgroup[label="天体运动"] option[value="orbit-transfer"]')).toHaveCount(1);
  await page.getByRole('button', { name: '使用说明', exact: true }).tap(); await expect(page.getByRole('dialog')).toContainText('焦点');
  await page.keyboard.press('Escape'); await shot(page, 'default');
});

test('P and Q burns increase tangent speeds while leaving position and gravity unchanged', async ({ page }) => {
  await edit(page, '低圆轨道高度 h₁', '629'); await edit(page, '高圆轨道高度 h₂', '7629');
  for (const [point, beforeSpeed, afterSpeed] of [['P', Math.sqrt(398600 / 7000), Math.sqrt(398600 * (2 / 7000 - 1 / 10500))], ['Q', Math.sqrt(398600 * (2 / 14000 - 1 / 10500)), Math.sqrt(398600 / 14000)]] as const) {
    await page.getByRole('button', { name: `${point} 点火前`, exact: true }).tap(); const before = await state(page);
    expect(before.speed).toBeCloseTo(beforeSpeed, 9);
    await page.getByRole('button', { name: `${point} 点火后`, exact: true }).tap(); const after = await state(page);
    expect(after.speed).toBeCloseTo(afterSpeed, 9); expect(after.x).toBeCloseTo(before.x as number, 8); expect(after.y).toBe(before.y); expect(after.energy).toBeGreaterThan(before.energy as number);
    expect(after.speed).toBeGreaterThan(before.speed as number); await shot(page, `${point}-after`);
  }
  await expect(page.locator('#orbit-v1')).toHaveText(Math.sqrt(398600 / 7000).toFixed(3));
  await expect(page.locator('#orbit-comparison')).toContainText('vₚ > v₁ > v₃ > vQ');
});

test('automatic playback crosses both burns, keeps moving on the high orbit and supports pause and seek', async ({ page }) => {
  await page.clock.install(); await page.locator('#orbit-speed').selectOption('300');
  await page.getByRole('button', { name: 'P 点火前', exact: true }).tap(); const p = await state(page);
  await page.locator('#orbit-play').tap(); await page.clock.runFor(500); await page.locator('#orbit-play').tap();
  const transfer = await state(page); expect(transfer.phase).toBe('transfer'); expect(transfer.time).toBeGreaterThan(p.time as number); expect(transfer.radius).toBeGreaterThan(p.radius as number);
  await page.clock.runFor(500); expect((await state(page)).time).toBe(transfer.time);
  await page.getByRole('button', { name: 'Q 点火前', exact: true }).tap(); const q = await state(page);
  await page.locator('#orbit-play').tap(); await page.clock.runFor(500);
  const high = await state(page); expect(high.phase).toBe('high'); expect(high.running).toBe(true); expect(high.y).toBeGreaterThan(0); expect(high.radius).toBeCloseTo(q.radius as number, 8);
  await page.locator('#orbit-reset').tap(); expect((await state(page)).time).toBe(0);
  await page.locator('#orbit-progress').evaluate(input => { (input as HTMLInputElement).value = '900'; input.dispatchEvent(new Event('input', { bubbles: true })) });
  expect((await state(page)).phase).toBe('high'); expect((await state(page)).running).toBe(false);
  await page.getByRole('button', { name: '高轨一周后', exact: true }).tap(); expect((await state(page)).finished).toBe(true);
  await page.locator('#orbit-play').tap(); await page.clock.runFor(100); expect((await state(page)).phase).toBe('low');
});

test('omitting the second burn returns along the ellipse and never silently circularizes', async ({ page }) => {
  await page.clock.install(); await page.locator('#orbit-second-burn').uncheck();
  await expect(page.getByRole('button', { name: 'Q 点火后', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Q 点火前', exact: true }).tap(); const q = await state(page);
  await expect(page.locator('#orbit-observation')).toContainText('不会自动进入高圆轨道');
  await page.locator('#orbit-speed').selectOption('300'); await page.locator('#orbit-play').tap(); await page.clock.runFor(500); await page.locator('#orbit-play').tap();
  const returning = await state(page); expect(returning.phase).toBe('transfer'); expect(returning.radialSpeed).toBeLessThan(0); expect(returning.radius).toBeLessThan(q.radius as number);
  await page.getByRole('button', { name: '返回 P 点', exact: true }).tap(); const end = await state(page);
  expect(end.phase).toBe('transfer'); expect(end.x).toBeCloseTo(-6871, 8); expect(end.y).toBe(0); await shot(page, 'one-burn');
});

test('parameters, invalid altitude order and manual camera preserve an understandable state', async ({ page }) => {
  await page.getByRole('button', { name: 'P 点火后', exact: true }).tap(); const first = await state(page);
  await edit(page, '中心天体质量', '4'); expect((await state(page)).time).toBe(0);
  await page.getByRole('button', { name: 'P 点火后', exact: true }).tap(); expect((await state(page)).speed).toBeCloseTo(2 * (first.speed as number), 9);
  const before = await state(page); await page.getByRole('button', { name: '放大', exact: true }).tap(); await page.locator('#orbit-stage').focus(); await page.keyboard.press('ArrowRight');
  expect((await state(page)).time).toBe(before.time); expect((await state(page)).speed).toBe(before.speed);
  await edit(page, '高圆轨道高度 h₂', '300'); await expect(page.locator('#orbit-parameter-error')).toContainText('必须大于');
  await expect(page.getByLabel('高圆轨道高度 h₂数值')).toHaveValue('20000');
  await page.locator('#orbit-geostationary').tap(); await expect(page.getByLabel('高圆轨道高度 h₂数值')).toHaveValue('35786');
  await page.locator('#orbit-reference').uncheck(); await expect(page.locator('#orbit-paths ellipse')).toHaveAttribute('visibility', 'hidden');
  await page.locator('#orbit-restore').tap(); await expect(page.getByLabel('中心天体质量数值')).toHaveValue('1'); await expect(page.locator('#orbit-reference')).toBeChecked();
});

test('tablet and phone controls fit, remain touch-sized and show the full orbit on demand', async ({ page }) => {
  for (const size of [{ width:820, height:1180, name:'tablet' }, { width:390, height:844, name:'phone' }]) {
    await page.setViewportSize(size); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const id of ['orbit-play','orbit-reset','orbit-fit','orbit-geostationary']) expect((await page.locator(`#${id}`).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await shot(page, size.name);
  }
  await edit(page, '高圆轨道高度 h₂', '60000'); await page.locator('#orbit-fit').tap(); await expect(page.locator('#orbit-view-note')).not.toContainText('超出视野');
});

for (const base of ['http://127.0.0.1:4173/','http://127.0.0.1:4174/physics-lab/']) {
  test(`orbit transfer works on a fresh offline page at ${new URL(base).pathname}`, async ({ page, context }) => {
    await page.goto(`${base}#/`); await expect(page.locator('#offline-status')).toHaveText('离线已就绪'); await page.reload(); await context.setOffline(true);
    const fresh = await context.newPage(), errors: string[] = []; fresh.on('pageerror', e => errors.push(e.message)); fresh.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
    await fresh.goto(`${base}#/category/celestial-motion`); await fresh.getByRole('link', { name: '进入天体变轨实验' }).tap();
    await fresh.getByRole('button', { name: 'Q 点火后', exact: true }).tap(); expect((await state(fresh)).phase).toBe('high');
    await fresh.clock.install(); await fresh.locator('#orbit-play').tap(); await fresh.clock.runFor(500); expect((await state(fresh)).running).toBe(true);
    expect(errors).toEqual([]); await fresh.close(); await context.setOffline(false);
  });
}
