import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const problems = new WeakMap<Page, string[]>();
async function shot(page: Page, name: string) { await mkdir('screenshots', { recursive: true }); await page.screenshot({ path: `screenshots/arc-cart-${name}.png`, fullPage: true }) }
async function edit(page: Page, label: string, value: string) { await page.getByLabel(`${label}数值`, { exact: true }).fill(value); await page.getByLabel(`${label}数值`, { exact: true }).press('Tab') }
async function state(page: Page) { return page.locator('#arc-stage').evaluate(el => Object.fromEntries(Object.entries((el as SVGElement).dataset).map(([k, v]) => [k, v === 'true' ? true : v === 'false' ? false : v !== '' && Number.isFinite(Number(v)) ? Number(v) : v]))) }
test.beforeEach(async ({ page }) => {
  const errors: string[] = []; problems.set(page, errors);
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
  await page.goto('/#/experiment/arc-cart'); await expect(page.locator('#arc-stage')).toBeVisible();
});
test.afterEach(async ({ page }) => { expect(problems.get(page)).toEqual([]) });

test('the momentum directory and screenshot preset expose peak work and full-return work separately', async ({ page }) => {
  await page.locator('.experiment-breadcrumb').getByRole('link', { name: '功、能、动量', exact: true }).tap();
  await expect(page.locator('.model-card')).toHaveCount(1); await page.getByRole('link', { name: '进入小球与圆弧滑车实验' }).tap();
  await page.getByRole('button', { name: '最高点', exact: true }).tap();
  await expect(page.locator('#arc-ball-vx')).toHaveText('+2.00'); await expect(page.locator('#arc-cart-vx')).toHaveText('+2.00');
  await expect(page.locator('#arc-height')).toHaveText('1.70 m'); await expect(page.locator('#arc-work')).toHaveText('8.00 J'); await shot(page, 'peak');
  await page.getByRole('button', { name: '到达左端', exact: true }).tap();
  await expect(page.locator('#arc-ball-vx')).toHaveText('-2.00'); await expect(page.locator('#arc-cart-vx')).toHaveText('+4.00');
  await expect(page.locator('#arc-work')).toHaveText('32.00 J'); await expect(page.locator('#arc-observation')).toContainText('平抛');
  await shot(page, 'return');
});

test('top release includes the arc span in signed ground displacements and ignores incident velocity', async ({ page }) => {
  await page.locator('#arc-top-preset').tap();
  await expect(page.getByLabel('入射初速度 v₀数值', { exact: true })).toBeDisabled();
  await expect(page.locator('#arc-momentum')).toHaveText('0.00 kg·m/s');
  await page.getByRole('button', { name: '到达左端', exact: true }).tap();
  await expect(page.locator('#arc-ball-vx')).toHaveText('-4.00'); await expect(page.locator('#arc-cart-vx')).toHaveText('+2.00');
  await expect(page.locator('#arc-ball-dx')).toHaveText('-2.13'); await expect(page.locator('#arc-cart-dx')).toHaveText('+1.07');
  await shot(page, 'top-release');
});

test('rough preset retains the free-fall initial conditions and keeps the main timeline available after departure', async ({ page }) => {
  await page.locator('#arc-freefall-preset').tap(); await expect(page.getByLabel('水平段摩擦因数 μ数值')).toHaveValue('0.225');
  await page.getByRole('button', { name: '最高点', exact: true }).tap(); await expect(page.locator('#arc-height')).toHaveText('1.25 m');
  await page.getByRole('button', { name: '到达左端', exact: true }).tap();
  await expect(page.locator('#arc-ball-vx')).toHaveText('0.00'); await expect(page.locator('#arc-cart-vx')).toHaveText('+3.00');
  await expect(page.locator('#arc-heat')).toHaveText('18.00 J'); await expect(page.locator('#arc-energy')).toHaveText('18.00 + 18.00 = 36.00 J');
  expect((await state(page)).freeFall).toBe(true);
  await expect(page.locator('#arc-observation')).toContainText('自由落体');
  await expect(page.locator('#arc-play')).toHaveText('继续');
  await shot(page, 'free-fall');
});

test('parameter changes distinguish early turns, top departure, stopped sliding and both gravity choices', async ({ page }) => {
  await edit(page, '圆弧半径 R', '0.5'); await expect(page.getByRole('button', { name: '最高点', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '从顶端离轨', exact: true }).tap(); await expect(page.locator('#arc-observation')).toContainText('抛体运动');
  await page.locator('#arc-critical').tap(); await expect(page.getByLabel('圆弧半径 R数值')).toHaveValue('1.2');
  await page.locator('#arc-gravity').selectOption('9.8'); await page.locator('#arc-critical').tap();
  expect(Number(await page.getByLabel('圆弧半径 R数值').inputValue())).toBeCloseTo(24 / 19.6, 7);
  await page.getByRole('button', { name: '最高点', exact: true }).tap(); expect((await state(page)).y).toBeCloseTo(24 / 19.6, 7);
  await edit(page, '水平段摩擦因数 μ', '1'); await edit(page, '入射初速度 v₀', '2');
  await page.getByRole('button', { name: '相对滑动停止', exact: true }).tap();
  await expect(page.locator('#arc-observation')).toContainText('共同水平速度'); expect((await state(page)).ending).toBe('together');
  await edit(page, '入射初速度 v₀', '0'); await expect(page.locator('#arc-play')).toBeDisabled();
  await page.locator('#arc-restore').tap(); await expect(page.getByLabel('水平段摩擦因数 μ数值')).toHaveValue('0');
  await page.getByLabel('小球质量 m数值').fill(''); await page.getByLabel('小球质量 m数值').press('Tab'); await expect(page.getByLabel('小球质量 m数值')).toHaveValue('2');
});

test('actual playback crosses left departure, draws the falling ball in the main stage and stops only at landing', async ({ page }) => {
  await page.clock.install();
  for (const preset of ['arc-original', 'arc-freefall-preset']) {
    await page.locator(`#${preset}`).tap(); await page.locator('#arc-speed').selectOption('1');
    await page.getByRole('button', { name: '到达左端', exact: true }).tap(); const exit = await state(page);
    await page.locator('#arc-play').tap(); await page.clock.runFor(150);
    const flight = await state(page); expect(flight.running).toBe(true); expect(flight.time).toBeGreaterThan(exit.time as number);
    expect(flight.y).toBeLessThan(0); expect(flight.vy).toBeLessThan(0); expect(flight.cartX).toBeGreaterThan(exit.cartX as number);
    expect(flight.cartV).toBeCloseTo(exit.cartV as number, 8); expect(flight.workOnCart).toBeCloseTo(exit.workOnCart as number, 8);
    await expect(page.locator('#arc-status')).toHaveText('离轨后运动中');
    await expect(page.locator('#arc-flight-trail')).not.toHaveAttribute('d', '');
    if (preset === 'arc-freefall-preset') expect(flight.ballX).toBeCloseTo(exit.ballX as number, 8);
    else expect(flight.ballX).toBeLessThan(exit.ballX as number);
    await page.locator('#arc-play').tap(); const paused = await state(page); await page.clock.runFor(300); expect((await state(page)).time).toBe(paused.time);
    await shot(page, `${preset}-in-flight`);
    await page.locator('#arc-play').tap(); await page.clock.runFor(500);
    expect((await state(page)).landed).toBe(true); expect((await state(page)).running).toBe(false);
    await expect(page.locator('#arc-status')).toHaveText('已到落地瞬间'); await expect(page.locator('#arc-height')).toHaveText('0.00 m');
    await page.locator('#arc-progress').evaluate(input => { (input as HTMLInputElement).value = '100'; input.dispatchEvent(new Event('input', { bubbles: true })) });
    expect((await state(page)).detached).toBe(false); await expect(page.locator('#arc-flight-trail')).toHaveAttribute('d', '');
  }
});

test('top exit playback keeps going through flight, reentry and the final left-edge fall', async ({ page }) => {
  await page.clock.install(); await edit(page, '圆弧半径 R', '0.5'); await page.locator('#arc-fit').tap();
  await page.locator('#arc-speed').selectOption('1'); await page.getByRole('button', { name: '从顶端离轨', exact: true }).tap();
  const exit = await state(page); await page.locator('#arc-play').tap(); await page.clock.runFor(150);
  expect((await state(page)).y).toBeGreaterThan(exit.y as number); expect((await state(page)).running).toBe(true);
  await page.locator('#arc-play').tap(); await shot(page, 'top-in-flight');
  await page.getByRole('button', { name: '腾空最高点', exact: true }).tap(); await expect(page.locator('#arc-ball-vy')).toHaveText('0.00');
  await page.getByRole('button', { name: '重新进入圆弧', exact: true }).tap(); await page.locator('#arc-play').tap(); await page.clock.runFor(50);
  expect((await state(page)).phase).toBe('down'); expect((await state(page)).detached).toBe(false); expect((await state(page)).running).toBe(true);
  await page.getByRole('button', { name: '落地瞬间', exact: true }).tap(); expect((await state(page)).landed).toBe(true);
  await expect(page.locator('#arc-heat')).toHaveText('0.00 J');
});

test('ground height changes landing time and the stage ground while preserving departure conditions', async ({ page }) => {
  await page.getByRole('button', { name: '到达左端', exact: true }).tap(); const departure = await state(page);
  await page.getByRole('button', { name: '落地瞬间', exact: true }).tap(); const first = await state(page);
  await edit(page, '轨道离地高度 H', '2'); await page.locator('#arc-fit').tap();
  await page.getByRole('button', { name: '到达左端', exact: true }).tap(); expect((await state(page)).time).toBe(departure.time);
  await page.getByRole('button', { name: '落地瞬间', exact: true }).tap(); const last = await state(page);
  expect(last.y).toBeCloseTo(-2, 8); expect((last.time as number) - (departure.time as number)).toBeCloseTo(2 * ((first.time as number) - (departure.time as number)), 7);
  await expect(page.locator('#arc-equations')).toContainText('地面为 y = −2 m');
});

test('playback, pause, scrubbing, camera and manual pan retain physical state as intended', async ({ page }) => {
  await page.clock.install(); await page.locator('#arc-play').tap(); await page.clock.runFor(1000); await page.locator('#arc-play').tap();
  const paused = await state(page); expect(paused.time).toBeGreaterThan(0.2); expect(paused.time).toBeLessThan(0.3);
  await page.clock.runFor(1000); expect((await state(page)).time).toBe(paused.time);
  await page.getByLabel('坐标每格距离', { exact: true }).fill('1'); await page.getByLabel('坐标每格距离', { exact: true }).press('Tab');
  expect((await state(page)).time).toBe(paused.time); expect((await state(page)).viewGridSize).toBe(1);
  await page.locator('#arc-stage').focus(); await page.keyboard.press('ArrowRight'); await expect(page.locator('#arc-follow')).not.toBeChecked();
  expect((await state(page)).time).toBe(paused.time);
  await page.locator('#arc-progress').evaluate(input => { (input as HTMLInputElement).value = '500'; input.dispatchEvent(new Event('input', { bubbles: true })) });
  expect((await state(page)).time).toBeGreaterThan(paused.time as number);
  await page.locator('#arc-reset').tap(); expect((await state(page)).time).toBe(0); expect((await state(page)).viewGridSize).toBe(1);
  await page.locator('#arc-speed').selectOption('2'); await page.locator('#arc-play').tap(); await page.clock.runFor(500); await page.locator('#arc-play').tap(); expect((await state(page)).time).toBeGreaterThan(0.9);
  await edit(page, '小车质量 M', '5'); expect((await state(page)).time).toBe(0); expect((await state(page)).running).toBe(false);
});

test('portrait tablet and phone remain usable and full-device framing accommodates extreme geometry', async ({ page }) => {
  for (const [width, height, name] of [[820,1180,'tablet'],[390,844,'phone']] as const) {
    await page.setViewportSize({ width, height }); await page.locator('#arc-original').tap();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const id of ['arc-play','arc-reset','arc-start','arc-original','arc-critical']) {
      const box = (await page.locator(`#${id}`).boundingBox())!; expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await shot(page, name);
  }
  await edit(page, '圆弧半径 R', '15'); await edit(page, '水平段长度 L', '8'); await page.locator('#arc-fit').tap();
  await expect(page.locator('#arc-view-note')).not.toContainText('超出视野');
});

for (const base of ['http://127.0.0.1:4173/','http://127.0.0.1:4174/physics-lab/']) {
  test(`new momentum model works on an offline fresh page at ${new URL(base).pathname}`, async ({ page, context }) => {
    await page.goto(`${base}#/`); await expect(page.locator('#offline-status')).toHaveText('离线已就绪'); await page.reload(); await context.setOffline(true);
    const fresh = await context.newPage(), errors: string[] = []; fresh.on('pageerror', e => errors.push(e.message)); fresh.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
    await fresh.goto(`${base}#/category/work-energy-momentum`); await fresh.getByRole('link', { name: '进入小球与圆弧滑车实验' }).tap();
    await fresh.locator('#arc-freefall-preset').tap(); await fresh.getByRole('button', { name: '到达左端', exact: true }).tap();
    await expect(fresh.locator('#arc-ball-vx')).toHaveText('0.00');
    await fresh.clock.install(); await fresh.locator('#arc-speed').selectOption('1'); await fresh.locator('#arc-play').tap(); await fresh.clock.runFor(150);
    expect((await state(fresh)).running).toBe(true); expect((await state(fresh)).y).toBeLessThan(0);
    await fresh.getByRole('button', { name: '落地瞬间', exact: true }).tap(); expect((await state(fresh)).landed).toBe(true);
    expect(errors).toEqual([]); await fresh.close(); await context.setOffline(false);
  });
}
