import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const problems = new WeakMap<Page, string[]>();
type Motion = { time: number; x: number; y: number; vx: number; vy: number };

async function state(page: Page): Promise<Motion> {
  return page.locator('#force-stage').evaluate(svg => {
    const data = (svg as SVGSVGElement).dataset;
    return { time: Number(data.time), x: Number(data.x), y: Number(data.y), vx: Number(data.vx), vy: Number(data.vy) };
  });
}
async function edit(page: Page, label: string, value: string) {
  await page.getByLabel(`${label}数值`, { exact: true }).fill(value);
  await page.getByLabel(`${label}数值`, { exact: true }).press('Tab');
}
async function freeze(page: Page) {
  await page.clock.install({ time: new Date('2030-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2030-01-01T00:00:01Z'));
}
async function capture(page: Page, name: string) {
  await mkdir('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/${name}.png`, fullPage: true });
}
function expectSegment(before: Motion, after: Motion, ax: number, ay: number) {
  const dt = after.time - before.time;
  expect(dt).toBeGreaterThan(0.8);
  expect(after.x).toBeCloseTo(before.x + before.vx * dt + 0.5 * ax * dt * dt, 5);
  expect(after.y).toBeCloseTo(before.y + before.vy * dt + 0.5 * ay * dt * dt, 5);
  expect(after.vx).toBeCloseTo(before.vx + ax * dt, 5);
  expect(after.vy).toBeCloseTo(before.vy + ay * dt, 5);
}
async function expectDiagramContained(page: Page) {
  await page.locator('#force-locate').click();
  const contained = await page.locator('#force-stage').evaluate(svg => {
    const bounds = (svg as SVGSVGElement).viewBox.baseVal;
    return ['force-ball', 'force-velocity-arrow', 'force-external-arrow'].every(id => {
      const node = svg.querySelector(`#${id}`) as SVGGraphicsElement;
      if (node.getAttribute('visibility') === 'hidden' || (node.tagName.toLowerCase() === 'path' && !node.getAttribute('d'))) return true;
      const box = node.getBBox();
      return box.x >= bounds.x && box.y >= bounds.y && box.x + box.width <= bounds.x + bounds.width && box.y + box.height <= bounds.y + bounds.height;
    });
  });
  expect(contained).toBe(true);
}

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  problems.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/#/experiment/constant-force');
  await expect(page.getByRole('heading', { level: 1, name: '外力与曲线运动' })).toBeVisible();
});
test.afterEach(async ({ page }) => { expect(problems.get(page)).toEqual([]); });

test('defaults, direction presets and numeric limits describe a single external force', async ({ page }) => {
  await expect(page.getByLabel('初速度数值', { exact: true })).toHaveValue('5');
  await expect(page.getByLabel('外力大小数值', { exact: true })).toHaveValue('2');
  await expect(page.getByLabel('外力方向数值', { exact: true })).toHaveValue('90');
  expect(await state(page)).toEqual({ time: 0, x: 0, y: 0, vx: 5, vy: 0 });
  await expect(page.locator('#force-time')).toHaveText('0.00 / 20.00 s');
  await expect(page.locator('#force-external-arrow')).not.toHaveAttribute('visibility', 'hidden');
  for (const [button, angle] of [['向右', '0'], ['向上', '90'], ['向左', '180'], ['向下', '270']]) {
    await page.getByRole('button', { name: button, exact: true }).tap();
    await expect(page.getByLabel('外力方向数值', { exact: true })).toHaveValue(angle);
  }
  await edit(page, '外力大小', '100');
  await expect(page.getByLabel('外力大小数值', { exact: true })).toHaveValue('20');
  await edit(page, '初速度', '-1');
  await expect(page.getByLabel('初速度数值', { exact: true })).toHaveValue('0');
  await page.getByRole('button', { name: '恢复默认设置', exact: true }).tap();
  expect(await state(page)).toEqual({ time: 0, x: 0, y: 0, vx: 5, vy: 0 });
  await capture(page, '27-force-default');
});

test('paused force changes preserve all motion and trail, then zero force coasts in the acquired direction', async ({ page }) => {
  await freeze(page);
  await page.locator('#force-play').click();
  await page.clock.runFor(2000);
  await page.locator('#force-play').click();
  const before = await state(page);
  expect(before.time).toBeGreaterThan(1.8);
  expect(before.vy).toBeGreaterThan(3.5);
  const trail = await page.locator('#force-trail').getAttribute('d');
  await edit(page, '外力大小', '6');
  await page.getByRole('button', { name: '向左', exact: true }).click();
  expect(await state(page)).toEqual(before);
  await expect(page.locator('#force-trail')).toHaveAttribute('d', trail!);
  await expect(page.locator('#force-play')).toHaveText('继续');
  await page.locator('#force-play').click();
  await page.clock.runFor(1000);
  await page.locator('#force-play').click();
  const afterLeftForce = await state(page);
  expectSegment(before, afterLeftForce, -6, 0);
  await edit(page, '外力大小', '0');
  expect(await state(page)).toEqual(afterLeftForce);
  await expect(page.locator('#force-external-arrow')).toHaveAttribute('visibility', 'hidden');
  await page.locator('#force-play').click();
  await page.clock.runFor(1000);
  await page.locator('#force-play').click();
  const coasting = await state(page);
  expectSegment(afterLeftForce, coasting, 0, 0);
  expect(coasting.y).toBeGreaterThan(afterLeftForce.y);
  expect(coasting.vx).toBeLessThan(0);
  await expectDiagramContained(page);
  await capture(page, '28-force-live');
});

test('editing force while running keeps playing and changes only the subsequent segment', async ({ page }) => {
  await freeze(page);
  await page.locator('#force-play').click();
  await page.clock.runFor(1000);
  const before = await state(page);
  await edit(page, '外力大小', '4');
  await page.getByRole('button', { name: '向下', exact: true }).click();
  expect(await state(page)).toEqual(before);
  await expect(page.locator('#force-play')).toHaveText('暂停');
  await page.clock.runFor(1000);
  await page.locator('#force-play').click();
  expectSegment(before, await state(page), 0, -4);
});

test('changing initial speed restarts from the origin, and reset retains selected parameters', async ({ page }) => {
  await freeze(page);
  await page.locator('#force-play').click();
  await page.clock.runFor(1000);
  await edit(page, '初速度', '8');
  expect(await state(page)).toEqual({ time: 0, x: 0, y: 0, vx: 8, vy: 0 });
  await expect(page.locator('#force-play')).toHaveText('开始实验');
  await page.clock.runFor(1000);
  expect((await state(page)).time).toBe(0);
  await edit(page, '外力大小', '3');
  await page.getByRole('button', { name: '向右', exact: true }).click();
  await page.locator('#force-play').click();
  await page.clock.runFor(1000);
  await page.locator('#force-reset').click();
  expect(await state(page)).toEqual({ time: 0, x: 0, y: 0, vx: 8, vy: 0 });
  await expect(page.getByLabel('外力大小数值', { exact: true })).toHaveValue('3');
  await expect(page.getByLabel('外力方向数值', { exact: true })).toHaveValue('0');
});

test('stationary and opposing-force cases remain physical and observation ends at 20 seconds', async ({ page }) => {
  await freeze(page);
  await edit(page, '初速度', '0');
  await edit(page, '外力大小', '0');
  await expect(page.locator('#force-velocity-arrow')).toHaveAttribute('visibility', 'hidden');
  await expect(page.locator('#force-external-arrow')).toHaveAttribute('visibility', 'hidden');
  await page.locator('#force-play').click();
  await page.clock.runFor(1000);
  await page.locator('#force-play').click();
  const stopped = await state(page);
  expect(stopped.time).toBeGreaterThan(0.8);
  expect([stopped.x, stopped.y, stopped.vx, stopped.vy]).toEqual([0, 0, 0, 0]);
  await page.getByRole('button', { name: '恢复默认设置', exact: true }).click();
  await page.getByRole('button', { name: '向左', exact: true }).click();
  await page.locator('#force-play').click();
  await page.clock.runFor(4000);
  await page.locator('#force-play').click();
  const reversed = await state(page);
  expect(reversed.x).toBeCloseTo(5 * reversed.time - reversed.time ** 2, 5);
  expect(reversed.vx).toBeCloseTo(5 - 2 * reversed.time, 5);
  expect(reversed.vx).toBeLessThan(0);
  expect(reversed.y).toBe(0);
  await expectDiagramContained(page);
  await page.locator('#force-play').click();
  await page.clock.runFor(17000);
  expect((await state(page)).time).toBe(20);
  await expect(page.locator('#force-play')).toHaveText('重新实验');
  await expect(page.locator('#force-time')).toHaveText('20.00 / 20.00 s');
  await expectDiagramContained(page);
  await page.locator('#force-play').click();
  expect((await state(page)).time).toBe(0);
  await expect(page.locator('#force-play')).toHaveText('暂停');
});

for (const size of [{ width: 820, height: 1180, name: 'tablet', capture: '29-force-tablet' }, { width: 390, height: 844, name: 'phone', capture: '30-force-phone' }]) {
  test(`touch controls and diagram fit ${size.name}`, async ({ page }) => {
    await page.setViewportSize(size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const slider = page.getByLabel('外力方向', { exact: true });
    await slider.scrollIntoViewIfNeeded();
    const box = await slider.boundingBox();
    await page.touchscreen.tap(box!.x + box!.width * 0.75, box!.y + box!.height / 2);
    expect(Number(await page.getByLabel('外力方向数值', { exact: true }).inputValue())).toBeGreaterThan(220);
    await page.locator('#force-play').scrollIntoViewIfNeeded();
    await page.locator('#force-play').tap();
    await page.waitForTimeout(250);
    await page.locator('#force-play').tap();
    expect((await state(page)).time).toBeGreaterThan(0);
    await expectDiagramContained(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await capture(page, size.capture);
  });
}

test('directory, picker and model help reach the new experiment without retaining old animation', async ({ page }) => {
  await page.getByRole('button', { name: '使用说明', exact: true }).tap();
  await expect(page.getByRole('dialog')).toContainText('运动中或暂停时均可修改外力');
  await page.getByRole('button', { name: '关闭', exact: true }).tap();
  await page.locator('#force-play').tap();
  await page.getByRole('link', { name: '物理实验室首页', exact: true }).tap();
  await expect(page.getByRole('link', { name: '进入外力与曲线运动实验', exact: true })).toBeVisible();
  await expect(page.getByAltText('外力与曲线运动示意图')).toBeVisible();
  await page.getByRole('link', { name: '进入外力与曲线运动实验', exact: true }).tap();
  expect((await state(page)).time).toBe(0);
  await page.getByLabel('实验模型', { exact: true }).selectOption('spring-drop');
  await expect(page.getByRole('heading', { level: 1, name: '小球落在弹簧上' })).toBeVisible();
  await page.getByLabel('实验模型', { exact: true }).selectOption('constant-force');
  expect(await state(page)).toEqual({ time: 0, x: 0, y: 0, vx: 5, vy: 0 });
});

test('Pages subdirectory caches the model and supports offline reopening and live force changes', async ({ page, context }) => {
  const url = 'http://127.0.0.1:4174/physics-lab/#/experiment/constant-force';
  await page.goto(url);
  await expect(page.locator('#offline-status')).toHaveText('离线已就绪');
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#offline-status')).toHaveText('离线可用');
  await page.locator('#force-play').tap();
  await page.waitForTimeout(120);
  await page.locator('#force-play').tap();
  const before = await state(page);
  await page.getByRole('button', { name: '向左', exact: true }).tap();
  expect(await state(page)).toEqual(before);
  await page.getByRole('link', { name: '物理实验室首页', exact: true }).tap();
  await page.getByRole('link', { name: '进入外力与曲线运动实验', exact: true }).tap();
  await expect(page.locator('#force-play')).toHaveText('开始实验');
  const reopened = await context.newPage();
  await reopened.goto(url);
  await expect(reopened.getByRole('heading', { level: 1, name: '外力与曲线运动' })).toBeVisible();
  await reopened.close();
  await context.setOffline(false);
});
