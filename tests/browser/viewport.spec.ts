import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const errors = new WeakMap<Page, string[]>();
const FIXED_SCALE = 10;
const models = [
  { id: 'projectile', title: '平抛运动', stage: '#stage', ball: '#ball', play: '#play', reset: '#reset', home: '#projectile-home', locate: '#projectile-locate', axes: '#axes', speed: '水平初速度数值' },
  { id: 'constant-force', title: '外力与曲线运动', stage: '#force-stage', ball: '#force-ball', play: '#force-play', reset: '#force-reset', home: '#force-home', locate: '#force-locate', axes: '#force-axes', speed: '初速度数值' }
] as const;
type Model = typeof models[number];

async function open(page: Page, model: Model) {
  await page.goto(`/#/experiment/${model.id}`);
  await expect(page.getByRole('heading', { level: 1, name: model.title })).toBeVisible();
  await expect(page.locator(model.stage)).toHaveAttribute('data-view-scale', `${FIXED_SCALE}`);
  await page.locator(model.home).click();
}
async function view(page: Page, model: Model) {
  return page.locator(model.stage).evaluate(svg => {
    const data = (svg as SVGSVGElement).dataset;
    return { scale: Number(data.viewScale), x: Number(data.viewCenterX), y: Number(data.viewCenterY) };
  });
}
async function motion(page: Page, model: Model) {
  return page.locator(model.stage).evaluate(svg => {
    const data = (svg as SVGSVGElement).dataset;
    return { time: Number(data.time), x: Number(data.x), y: Number(data.y) };
  });
}
async function ball(page: Page, model: Model) {
  return page.locator(model.ball).evaluate(node => ({ x: Number(node.getAttribute('cx')), y: Number(node.getAttribute('cy')) }));
}
async function freeze(page: Page) {
  await page.clock.install({ time: new Date('2030-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2030-01-01T00:00:01Z'));
}
async function screenshot(page: Page, name: string) {
  await mkdir('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/${name}.png`, fullPage: true });
}
async function mousePan(page: Page, model: Model, dx = 90, dy = 45) {
  await page.locator(model.stage).scrollIntoViewIfNeeded();
  const box = (await page.locator(model.stage).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 8 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  const found: string[] = [];
  errors.set(page, found);
  page.on('pageerror', error => found.push(error.message));
  page.on('console', message => { if (message.type() === 'error') found.push(message.text()); });
});
test.afterEach(async ({ page }) => { expect(errors.get(page)).toEqual([]); });

for (const model of models) {
  test(`${model.id}: mouse panning preserves paused physics and home/locate only move the view`, async ({ page }) => {
    await open(page, model);
    const initialView = await view(page, model);
    await freeze(page);
    await page.locator(model.play).click();
    await page.clock.runFor(400);
    await page.locator(model.play).click();
    const before = await motion(page, model);
    const beforeBall = await ball(page, model);
    const screenScale = await page.locator(model.stage).evaluate(svg => {
      const matrix = (svg as SVGSVGElement).getScreenCTM()!;
      return { x: matrix.a, y: matrix.d };
    });
    await mousePan(page, model);
    const panned = await view(page, model);
    const afterBall = await ball(page, model);
    expect(panned.scale).toBe(FIXED_SCALE);
    expect(panned.x).toBeLessThan(initialView.x);
    expect(panned.y).toBeGreaterThan(initialView.y);
    expect(afterBall.x - beforeBall.x).toBeCloseTo(90 / screenScale.x, 4);
    expect(afterBall.y - beforeBall.y).toBeCloseTo(45 / screenScale.y, 4);
    expect(await motion(page, model)).toEqual(before);
    await expect(page.locator(model.play)).toHaveText('继续');
    await page.locator(model.home).click();
    expect(await view(page, model)).toEqual(initialView);
    expect(await motion(page, model)).toEqual(before);
    await page.locator(model.locate).click();
    expect((await view(page, model)).x).toBeCloseTo(before.x, 6);
    expect((await view(page, model)).y).toBeCloseTo(before.y, 6);
    expect(await motion(page, model)).toEqual(before);
    const located = await view(page, model);
    await page.locator(model.play).click();
    await page.clock.runFor(500);
    await page.locator(model.play).click();
    expect((await motion(page, model)).time).toBeGreaterThan(before.time);
    expect(await view(page, model)).toEqual(located);
    await page.getByLabel(model.speed, { exact: true }).fill('12');
    await page.getByLabel(model.speed, { exact: true }).press('Tab');
    expect((await motion(page, model)).time).toBe(0);
    expect(await view(page, model)).toEqual(located);
    await page.locator(model.reset).click();
    expect(await view(page, model)).toEqual(located);
    await screenshot(page, `viewport-${model.id}-pan`);
  });

  test(`${model.id}: tablet touch dragging and touch cancellation move only the viewport`, async ({ page, context }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await open(page, model);
    await page.locator(model.stage).scrollIntoViewIfNeeded();
    await expect(page.locator(model.stage)).toHaveCSS('touch-action', 'none');
    const before = await motion(page, model);
    const initialView = await view(page, model);
    const scrollTop = await page.evaluate(() => scrollY);
    const box = (await page.locator(model.stage).boundingBox())!;
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const session = await context.newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...start, id: 7 }] });
    for (let step = 1; step <= 8; step++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x - step * 8, y: start.y + step * 6, id: 7 }] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    const afterCancel = await view(page, model);
    expect(afterCancel.x).toBeGreaterThan(initialView.x);
    expect(afterCancel.y).toBeGreaterThan(initialView.y);
    expect(afterCancel.scale).toBe(FIXED_SCALE);
    expect(await motion(page, model)).toEqual(before);
    expect(await page.evaluate(() => scrollY)).toBe(scrollTop);
    await expect(page.locator(model.play)).toHaveText('开始实验');
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...start, id: 8 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + 40, y: start.y - 30, id: 8 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect((await view(page, model)).x).toBeLessThan(afterCancel.x);
    expect((await view(page, model)).y).toBeLessThan(afterCancel.y);
    expect(await motion(page, model)).toEqual(before);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await session.detach();
    await screenshot(page, `viewport-${model.id}-tablet-touch`);
  });
}

test('long force motion keeps the grid, coordinate scale and view fixed until explicitly located', async ({ page }) => {
  const model = models[1];
  await open(page, model);
  await freeze(page);
  const initialView = await view(page, model);
  const initialBall = await ball(page, model);
  const initialWorld = await motion(page, model);
  const axes = await page.locator(model.axes).innerHTML();
  await page.locator(model.play).click();
  await page.clock.runFor(20500);
  const end = await motion(page, model);
  expect(end.time).toBe(20);
  expect(end.x).toBeCloseTo(100, 6);
  expect(end.y).toBeCloseTo(400, 6);
  expect(await view(page, model)).toEqual(initialView);
  await expect(page.locator(model.axes)).toHaveJSProperty('innerHTML', axes);
  const outsideBall = await ball(page, model);
  expect(outsideBall.x - initialBall.x).toBeCloseTo((end.x - initialWorld.x) * FIXED_SCALE, 5);
  expect(outsideBall.y - initialBall.y).toBeCloseTo(-(end.y - initialWorld.y) * FIXED_SCALE, 5);
  const clipped = await page.locator(model.ball).evaluate(node => node.closest('[clip-path]')?.getAttribute('clip-path'));
  expect(clipped).toContain('url(');
  await page.locator(model.locate).click();
  expect(await motion(page, model)).toEqual(end);
  expect(await view(page, model)).toEqual({ scale: FIXED_SCALE, x: end.x, y: end.y });
  await page.getByRole('button', { name: '向左', exact: true }).click();
  expect(await view(page, model)).toEqual({ scale: FIXED_SCALE, x: end.x, y: end.y });
  await screenshot(page, 'viewport-force-located-at-20s');
});

test('projectile parameter changes and scrubbing retain equal fixed scale and manually selected view', async ({ page }) => {
  const model = models[0];
  await open(page, model);
  await mousePan(page, model, -65, 25);
  const selected = await view(page, model);
  await page.getByLabel('水平初速度数值', { exact: true }).fill('30');
  await page.getByLabel('水平初速度数值', { exact: true }).press('Tab');
  await page.getByLabel('抛出高度数值', { exact: true }).fill('50');
  await page.getByLabel('抛出高度数值', { exact: true }).press('Tab');
  expect(await view(page, model)).toEqual(selected);
  const launch = await motion(page, model);
  const startBall = await ball(page, model);
  await page.getByLabel('实验进度', { exact: true }).focus();
  await page.getByLabel('实验进度', { exact: true }).press('End');
  const landed = await motion(page, model);
  const endBall = await ball(page, model);
  expect(landed.x).toBeCloseTo(30 * Math.sqrt(100 / 9.8), 6);
  expect(landed.y).toBe(0);
  expect(endBall.x - startBall.x).toBeCloseTo((landed.x - launch.x) * FIXED_SCALE, 5);
  expect(endBall.y - startBall.y).toBeCloseTo(-(landed.y - launch.y) * FIXED_SCALE, 5);
  expect(await view(page, model)).toEqual(selected);
  await page.locator(model.locate).click();
  expect(await motion(page, model)).toEqual(landed);
  await page.locator(model.reset).click();
  expect(await view(page, model)).toEqual({ scale: FIXED_SCALE, x: landed.x, y: landed.y });
});

test('keyboard panning and switching models clean up the viewport handlers', async ({ page }) => {
  for (const model of models) {
    await open(page, model);
    const before = await view(page, model);
    const world = await motion(page, model);
    await page.locator(model.stage).focus();
    await page.keyboard.press('ArrowRight');
    expect(await view(page, model)).not.toEqual(before);
    expect(await motion(page, model)).toEqual(world);
    await page.keyboard.press('ArrowLeft');
    expect((await view(page, model)).x).toBeCloseTo(before.x, 6);
    await page.keyboard.press('ArrowUp');
    expect((await view(page, model)).y).not.toBe(before.y);
    await page.getByRole('link', { name: '物理实验室首页', exact: true }).click();
    await page.mouse.move(350, 400);
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('heading', { level: 1, name: '高中物理实验' })).toBeVisible();
  }
});

test('fixed-coordinate panning also works after an offline Pages reload', async ({ page, context }) => {
  const model = models[1];
  await page.goto('http://127.0.0.1:4174/physics-lab/#/experiment/constant-force');
  await expect(page.locator('#offline-status')).toHaveText('离线已就绪');
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#offline-status')).toHaveText('离线可用');
  const before = await motion(page, model);
  const initialView = await view(page, model);
  await mousePan(page, model, 60, -25);
  expect(await view(page, model)).not.toEqual(initialView);
  expect(await motion(page, model)).toEqual(before);
  await page.locator(model.home).click();
  expect(await view(page, model)).toEqual(initialView);
  await context.setOffline(false);
});
