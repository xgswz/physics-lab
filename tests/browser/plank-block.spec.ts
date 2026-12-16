import { test, expect, type Page, type Locator } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const problems = new WeakMap<Page, string[]>();
const stateKeys = ['time', 'xBlock', 'xPlank', 'vBlock', 'vPlank', 'aBlock', 'aPlank', 'relativePosition', 'relativeVelocity'] as const;
type State = Record<typeof stateKeys[number], number>;

async function state(page: Page): Promise<State> {
  return page.locator('#plank-stage').evaluate((svg, keys) => {
    const data = (svg as SVGSVGElement).dataset;
    return Object.fromEntries(keys.map(key => [key, Number(data[key])])) as State;
  }, stateKeys);
}
async function edit(page: Page, label: string, value: string) {
  const input = page.getByLabel(`${label}数值`, { exact: true });
  await input.fill(value);
  await input.press('Tab');
}
async function value(locator: Locator) { return parseFloat((await locator.textContent())!); }
async function freeze(page: Page) {
  await page.clock.install({ time: new Date('2030-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2030-01-01T00:00:01Z'));
}
async function capture(page: Page, name: string) {
  await mkdir('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/${name}.png`, fullPage: true });
}
async function camera(page: Page) {
  return page.locator('#plank-stage').evaluate(svg => {
    const data = (svg as SVGSVGElement).dataset;
    return { x: Number(data.viewCenterX), y: Number(data.viewCenterY), scale: Number(data.viewScale), grid: Number(data.viewGridSize) };
  });
}

async function chartLine(page: Page, body: 'block' | 'plank') {
  return page.locator(`#plank-chart-${body}-line`).evaluate(path => {
    const numbers = path.getAttribute('d')!.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)!.map(Number);
    return Array.from({ length: numbers.length / 2 }, (_, i) => ({ x: numbers[i * 2], y: numbers[i * 2 + 1] }));
  });
}

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  problems.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/#/experiment/plank-block');
  await expect(page.getByRole('heading', { level: 1, name: '板块运动' })).toBeVisible();
});
test.afterEach(async ({ page }) => { expect(problems.get(page)).toEqual([]); });

test('default relative sliding catches and becomes common motion with the correct static friction', async ({ page }) => {
  const initial = await state(page);
  expect(initial).toMatchObject({ time: 0, xBlock: 2, xPlank: 0, vBlock: 3, vPlank: 0, relativePosition: 2, relativeVelocity: 3 });
  expect(initial.aBlock).toBeCloseTo(-1.96, 9);
  expect(initial.aPlank).toBeCloseTo(7.96 / 3, 9);
  await expect(page.locator('#plank-phase')).toContainText('相对滑动');
  expect(await value(page.locator('#plank-block-friction-value'))).toBeCloseTo(-1.96, 2);
  expect(await value(page.locator('#plank-plank-friction-value'))).toBeCloseTo(1.96, 2);
  await expect(page.locator('#plank-event-edge')).toBeDisabled();
  await capture(page, 'plank-default');
  await page.getByRole('button', { name: '速度相等', exact: true }).tap();
  const caught = await state(page);
  const catchTime = 3 / (1.96 + 7.96 / 3);
  expect(caught.time).toBeCloseTo(catchTime, 9);
  expect(caught.vBlock).toBeCloseTo((3 + 6 * catchTime) / 4, 9);
  expect(caught.vPlank).toBeCloseTo(caught.vBlock, 9);
  expect(caught.relativePosition).toBeCloseTo(2 + 1.5 * catchTime, 9);
  expect(caught.relativeVelocity).toBe(0);
  expect(caught.aBlock).toBe(1.5);
  expect(caught.aPlank).toBe(1.5);
  await expect(page.locator('#plank-phase')).toContainText('共同运动');
  expect(await value(page.locator('#plank-block-friction-value'))).toBeCloseTo(1.5, 2);
  expect(await value(page.locator('#plank-plank-friction-value'))).toBeCloseTo(-1.5, 2);
  await capture(page, 'plank-equal-speed');
});

test('equal speed alone does not imply common motion when the required friction exceeds its limit', async ({ page }) => {
  await edit(page, '水平拉力', '10');
  expect(await value(page.locator('#plank-block-friction-value'))).toBeCloseTo(-1.96, 2);
  await page.getByRole('button', { name: '速度相等', exact: true }).tap();
  const caught = await state(page);
  const catchTime = 3 / (1.96 + 11.96 / 3);
  expect(caught.time).toBeCloseTo(catchTime, 9);
  expect(caught.relativeVelocity).toBe(0);
  expect(caught.vBlock).toBeCloseTo(caught.vPlank, 9);
  expect(caught.aBlock).toBeCloseTo(1.96, 9);
  expect(caught.aPlank).toBeCloseTo(2.68, 9);
  await expect(page.locator('#plank-phase')).toContainText('相对滑动');
  expect(await value(page.locator('#plank-block-friction-value'))).toBeCloseTo(1.96, 2);
  await page.locator('#plank-event-edge').tap();
  const edge = await state(page);
  const relativeAtCatch = 2 + 1.5 * catchTime;
  expect(edge.time).toBeCloseTo(catchTime + Math.sqrt(2 * relativeAtCatch / 0.72), 8);
  expect(edge.relativePosition).toBe(0);
  await expect(page.locator('#plank-phase')).toContainText('到达板端');
});

test('switching the pull target distinguishes common motion from sliding and satisfies each body’s F = ma', async ({ page }) => {
  await edit(page, '物块初速度', '0');
  const pullingPlank = await state(page);
  expect(pullingPlank.aBlock).toBe(1.5);
  expect(pullingPlank.aPlank).toBe(1.5);
  await expect(page.locator('#plank-phase')).toContainText('共同运动');
  expect(await value(page.locator('#plank-block-friction-value'))).toBeCloseTo(1.5, 2);
  await edit(page, '水平拉力', '2');
  await page.getByLabel('拉力作用对象', { exact: true }).selectOption('block');
  const pullingBlockTogether = await state(page);
  expect(pullingBlockTogether.aBlock).toBe(0.5);
  expect(pullingBlockTogether.aPlank).toBe(0.5);
  expect(await value(page.locator('#plank-block-friction-value'))).toBeCloseTo(-1.5, 2);
  expect(await value(page.locator('#plank-plank-friction-value'))).toBeCloseTo(1.5, 2);
  await edit(page, '水平拉力', '6');
  const sliding = await state(page);
  expect(sliding.aBlock).toBeCloseTo(4.04, 9);
  expect(sliding.aPlank).toBeCloseTo(1.96 / 3, 9);
  expect(await value(page.locator('#plank-block-net-value'))).toBeCloseTo(sliding.aBlock, 2);
  expect(await value(page.locator('#plank-plank-net-value'))).toBeCloseTo(3 * sliding.aPlank, 2);
  expect(sliding.aBlock + 3 * sliding.aPlank).toBeCloseTo(6, 9);
  await expect(page.locator('#plank-phase')).toContainText('相对滑动');
});

test('signed initial velocities are independent and friction follows relative motion rather than ground velocity', async ({ page }) => {
  await edit(page, '水平拉力', '0');
  await edit(page, '物块初速度', '-3');
  await edit(page, '木板初速度', '-5');
  const fasterPlank = await state(page);
  expect(fasterPlank.vBlock).toBe(-3);
  expect(fasterPlank.vPlank).toBe(-5);
  expect(fasterPlank.relativeVelocity).toBe(2);
  expect(await value(page.locator('#plank-block-friction-value'))).toBeCloseTo(-1.96, 2);
  await freeze(page);
  await page.locator('#plank-play').click();
  await page.clock.runFor(200);
  expect((await state(page)).time).toBeGreaterThan(0);
  await edit(page, '木板初速度', '-1');
  const slowerPlank = await state(page);
  expect(slowerPlank.time).toBe(0);
  expect(slowerPlank.vBlock).toBe(-3);
  expect(slowerPlank.vPlank).toBe(-1);
  expect(slowerPlank.relativeVelocity).toBe(-2);
  expect(await value(page.locator('#plank-block-friction-value'))).toBeCloseTo(1.96, 2);
  await expect(page.locator('#plank-play')).toHaveText('开始实验');
  await page.getByRole('button', { name: '速度相等', exact: true }).click();
  const caught = await state(page);
  expect(caught.vBlock).toBeCloseTo(-1.5, 9);
  expect(caught.vPlank).toBeCloseTo(-1.5, 9);
  expect(caught.aBlock).toBe(0);
  expect(caught.aPlank).toBe(0);
  expect(await value(page.locator('#plank-block-friction-value'))).toBe(0);
});

test('frictionless motion stops exactly at the first edge and supports pause, replay, reset and scrubbing', async ({ page }) => {
  await edit(page, '水平拉力', '0');
  await edit(page, '板块间摩擦因数', '0');
  await expect(page.locator('#plank-event-equal')).toBeDisabled();
  await freeze(page);
  await page.locator('#plank-play').click();
  await page.clock.runFor(200);
  await page.locator('#plank-play').click();
  const paused = await state(page);
  expect(paused.time).toBeGreaterThan(0);
  expect(paused.time).toBeLessThan(2 / 3);
  await page.clock.runFor(1000);
  expect(await state(page)).toEqual(paused);
  await page.locator('#plank-play').click();
  await page.clock.runFor(2000);
  const edge = await state(page);
  expect(edge.time).toBeCloseTo(2 / 3, 9);
  expect(edge.xBlock).toBe(4);
  expect(edge.xPlank).toBe(0);
  expect(edge.vBlock).toBe(3);
  expect(edge.vPlank).toBe(0);
  expect(edge.aBlock).toBe(0);
  expect(edge.aPlank).toBe(0);
  expect(edge.relativePosition).toBe(4);
  await expect(page.locator('#plank-phase')).toContainText('到达板端');
  await expect(page.locator('#plank-play')).toContainText('重新');
  await capture(page, 'plank-edge');
  await page.locator('#plank-play').click();
  expect((await state(page)).time).toBe(0);
  await page.locator('#plank-reset').click();
  await page.locator('#plank-progress').focus();
  await page.locator('#plank-progress').press('End');
  expect((await state(page)).time).toBeCloseTo(2 / 3, 9);
  await page.getByRole('button', { name: '初始状态', exact: true }).click();
  expect((await state(page)).time).toBe(0);
});

test('all eight parameter controls enforce their bounds and restore defaults without invalid states', async ({ page }) => {
  const ranges = [
    ['物块质量', '1', '10', '0.1'], ['木板质量', '1', '10', '0.1'],
    ['板块间摩擦因数', '0', '1', '0.01'], ['板与地面摩擦因数', '0', '1', '0.01'], ['水平拉力', '0', '50', '1'],
    ['木板长度', '1', '10', '0.5'], ['物块初速度', '-10', '10', '0.5'], ['木板初速度', '-10', '10', '0.5']
  ];
  for (const [label, min, max, step] of ranges) {
    const input = page.getByLabel(`${label}数值`, { exact: true });
    await expect(input).toHaveAttribute('min', min);
    await expect(input).toHaveAttribute('max', max);
    await expect(input).toHaveAttribute('step', step);
    await edit(page, label, '100');
    await expect(input).toHaveValue(max);
    await edit(page, label, '-100');
    await expect(input).toHaveValue(min);
    expect(Object.values(await state(page)).every(Number.isFinite)).toBe(true);
  }
  await edit(page, '物块初速度', '');
  await expect(page.getByLabel('物块初速度数值', { exact: true })).toHaveValue('-10');
  await page.getByRole('button', { name: '恢复默认设置', exact: true }).tap();
  for (const [label, expected] of [['物块质量', '1'], ['木板质量', '3'], ['板块间摩擦因数', '0.2'], ['板与地面摩擦因数', '0'], ['水平拉力', '6'], ['木板长度', '4'], ['物块初速度', '3'], ['木板初速度', '0']]) {
    await expect(page.getByLabel(`${label}数值`, { exact: true })).toHaveValue(expected);
  }
  expect((await state(page)).time).toBe(0);
});

test('directory, model picker and help expose the actual plank model and its assumptions', async ({ page }) => {
  await page.getByRole('button', { name: '使用说明', exact: true }).tap();
  await expect(page.getByRole('dialog')).toContainText('初速度');
  await expect(page.getByRole('dialog')).toContainText('光滑');
  await page.getByRole('button', { name: '关闭', exact: true }).tap();
  await page.getByRole('link', { name: '物理实验室首页', exact: true }).tap();
  await expect(page.getByRole('link', { name: '进入板块运动实验', exact: true })).toBeVisible();
  await expect(page.getByAltText('板块运动示意图')).toBeVisible();
  await page.getByRole('link', { name: '进入板块运动实验', exact: true }).tap();
  await page.getByLabel('实验模型', { exact: true }).selectOption('constant-force');
  await expect(page.getByRole('heading', { level: 1, name: '外力与曲线运动' })).toBeVisible();
  await page.getByLabel('实验模型', { exact: true }).selectOption('plank-block');
  expect((await state(page)).time).toBe(0);
  await expect(page.locator('#plank-play')).toHaveText('开始实验');
});

test('tablet touch controls work and tablet/phone layouts have no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const slider = page.getByLabel('水平拉力', { exact: true });
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width * 0.65, box.y + box.height / 2);
  expect(Number(await page.getByLabel('水平拉力数值', { exact: true }).inputValue())).toBeGreaterThan(20);
  expect((await state(page)).time).toBe(0);
  await page.getByRole('button', { name: '速度相等', exact: true }).tap();
  await expect(page.locator('#plank-phase')).toContainText('相对滑动');
  await capture(page, 'plank-tablet');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, 'plank-phone');
});

test('horizontal panning and manual coordinate size preserve all physical state while paused', async ({ page }) => {
  await freeze(page);
  await page.locator('#plank-play').click();
  await page.clock.runFor(200);
  await page.locator('#plank-play').click();
  const before = await state(page);
  const initialCamera = await camera(page);
  expect(initialCamera.scale).toBe(100);
  expect(initialCamera.grid).toBe(0.5);
  const size = page.getByLabel('坐标每格距离', { exact: true });
  await size.fill('1');
  await size.press('Tab');
  const zoomed = await camera(page);
  expect(zoomed.scale).toBe(50);
  expect(zoomed.grid).toBe(1);
  expect(zoomed.x).toBe(initialCamera.x);
  expect(zoomed.y).toBe(initialCamera.y);
  expect(await state(page)).toEqual(before);
  const blockX = Number(await page.locator('#plank-block-center').getAttribute('cx'));
  await page.locator('#plank-stage').scrollIntoViewIfNeeded();
  const box = (await page.locator('#plank-stage').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 + 35, { steps: 8 });
  await page.mouse.up();
  const panned = await camera(page);
  expect(panned.x).not.toBe(zoomed.x);
  expect(panned.y).toBe(zoomed.y);
  expect(Number(await page.locator('#plank-block-center').getAttribute('cx'))).toBeGreaterThan(blockX);
  expect(await state(page)).toEqual(before);
  await expect(page.locator('#plank-play')).toHaveText('继续');
  await capture(page, 'plank-zoom-pan');
});

test('following keeps a fast plank centered in either direction during playback, zooming and seeking', async ({ page }) => {
  await freeze(page);
  const follow = page.getByRole('checkbox', { name: '跟随木板', exact: true });
  await expect(follow).toBeChecked();
  await edit(page, '水平拉力', '0');
  for (const direction of [1, -1]) {
    await edit(page, '物块初速度', `${10 * direction}`);
    await edit(page, '木板初速度', `${10 * direction}`);
    await page.locator('#plank-play').click();
    await page.clock.runFor(1500);
    await page.locator('#plank-play').click();
    const moving = await state(page);
    expect(direction * moving.xPlank).toBeGreaterThan(10);
    expect(moving.vBlock).toBe(10 * direction);
    expect(moving.vPlank).toBe(10 * direction);
    expect((await camera(page)).x).toBeCloseTo(moving.xPlank + 2, 9);
    const board = page.locator('#plank-board');
    expect(Number(await board.getAttribute('x')) + Number(await board.getAttribute('width')) / 2).toBeCloseTo(450, 9);
    await page.getByLabel('坐标每格距离', { exact: true }).fill('1');
    await page.getByLabel('坐标每格距离', { exact: true }).press('Tab');
    expect((await camera(page)).scale).toBe(50);
    expect(await state(page)).toEqual(moving);
    await expect(follow).toBeChecked();
    await page.locator('#plank-progress').focus(); await page.locator('#plank-progress').press('End');
    const end = await state(page);
    expect(end.xPlank).toBe(200 * direction);
    expect((await camera(page)).x).toBeCloseTo(end.xPlank + 2, 9);
    expect((await camera(page)).scale).toBe(50);
    await capture(page, direction > 0 ? 'plank-follow-right' : 'plank-follow-left');
    await page.locator('#plank-event-initial').click();
    expect((await camera(page)).x).toBe(2);
    expect((await state(page)).xPlank).toBe(0);
  }
});

test('manual viewing suspends following and re-enabling it preserves physics, playback and scale', async ({ page }) => {
  await freeze(page);
  await edit(page, '水平拉力', '0');
  await edit(page, '物块初速度', '5'); await edit(page, '木板初速度', '5');
  await page.locator('#plank-play').click(); await page.clock.runFor(500);
  const follow = page.getByRole('checkbox', { name: '跟随木板', exact: true });
  const moving = await state(page), original = await camera(page);
  await follow.uncheck();
  await page.clock.runFor(500);
  expect((await state(page)).time).toBeGreaterThan(moving.time);
  expect(await camera(page)).toEqual(original);
  await follow.check();
  expect((await camera(page)).x).toBeCloseTo((await state(page)).xPlank + 2, 9);
  await expect(page.locator('#plank-play')).toHaveText('暂停');
  await page.locator('#plank-play').click();
  const paused = await state(page);
  await page.locator('#plank-stage').focus(); await page.locator('#plank-stage').press('ArrowRight');
  await expect(follow).not.toBeChecked();
  expect(await state(page)).toEqual(paused);
  await follow.check();
  await page.locator('#plank-stage').scrollIntoViewIfNeeded();
  const box = (await page.locator('#plank-stage').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 }); await page.mouse.up();
  await expect(follow).not.toBeChecked();
  expect(await state(page)).toEqual(paused);
  await follow.check();
  expect((await camera(page)).x).toBeCloseTo(paused.xPlank + 2, 9);
  await page.locator('#plank-home').click();
  await expect(follow).not.toBeChecked();
  expect(await state(page)).toEqual(paused);
  await page.locator('#plank-restore').click();
  await expect(follow).toBeChecked();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await follow.tap(); await expect(follow).not.toBeChecked();
  await follow.tap(); await expect(follow).toBeChecked();
  await capture(page, 'plank-follow-phone');
});

test('both friction controls independently change the real forces and changing one resets playback', async ({ page }) => {
  await edit(page, '水平拉力', '0');
  await edit(page, '木板长度', '10');
  await edit(page, '物块初速度', '2');
  await edit(page, '板与地面摩擦因数', '0.3');
  expect((await state(page)).aPlank).toBe(0);
  expect(await value(page.locator('#plank-ground-friction-value'))).toBeCloseTo(-1.96, 2);
  await edit(page, '板块间摩擦因数', '0.1');
  await expect(page.getByLabel('板与地面摩擦因数数值', { exact: true })).toHaveValue('0.3');
  expect((await state(page)).aBlock).toBeCloseTo(-0.98, 9);
  expect(await value(page.locator('#plank-ground-friction-value'))).toBeCloseTo(-0.98, 2);
  await edit(page, '板与地面摩擦因数', '0.01');
  await expect(page.getByLabel('板块间摩擦因数数值', { exact: true })).toHaveValue('0.1');
  expect((await state(page)).aPlank).toBeCloseTo((0.98 - 0.392) / 3, 9);
  expect(await value(page.locator('#plank-ground-friction-value'))).toBeCloseTo(-0.392, 2);
  await expect(page.locator('#plank-plank-equation-value')).toContainText('(-0.39)');
  await capture(page, 'plank-two-frictions');
  await freeze(page);
  await page.locator('#plank-play').click();
  await page.clock.runFor(200);
  expect((await state(page)).time).toBeGreaterThan(0);
  const slider = page.getByLabel('板与地面摩擦因数', { exact: true });
  await slider.focus(); await slider.press('ArrowRight');
  await expect(page.getByLabel('板与地面摩擦因数数值', { exact: true })).toHaveValue('0.02');
  expect((await state(page)).time).toBe(0);
  await expect(page.locator('#plank-play')).toHaveText('开始实验');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, 'plank-two-frictions-phone');
});

test('ground friction brings common motion to rest and default restoration recovers a smooth floor', async ({ page }) => {
  await edit(page, '木板长度', '10');
  await edit(page, '水平拉力', '0');
  await edit(page, '物块初速度', '2');
  await edit(page, '木板初速度', '2');
  await edit(page, '板块间摩擦因数', '0.8');
  await edit(page, '板与地面摩擦因数', '0.1');
  expect((await state(page)).aPlank).toBeCloseTo(-0.98, 9);
  await page.locator('#plank-progress').focus(); await page.locator('#plank-progress').press('End');
  const stopped = await state(page);
  expect(stopped.vBlock).toBe(0); expect(stopped.vPlank).toBe(0);
  expect(stopped.xPlank).toBeCloseTo(2 / 0.98, 9);
  expect(await value(page.locator('#plank-ground-friction-value'))).toBe(0);
  await expect(page.locator('#plank-phase')).toContainText('两者静止');
  await capture(page, 'plank-ground-stopped');
  await page.getByRole('button', { name: '恢复默认设置', exact: true }).click();
  await expect(page.getByLabel('板与地面摩擦因数数值', { exact: true })).toHaveValue('0');
  await expect(page.getByLabel('板块间摩擦因数数值', { exact: true })).toHaveValue('0.2');
  expect((await state(page)).aPlank).toBeCloseTo(7.96 / 3, 9);
  await capture(page, 'plank-smaller-block');
});

test('velocity chart uses distinct curves with the analytic catch-up corner and follows playback and seeking', async ({ page }) => {
  await freeze(page);
  const chart = page.locator('#plank-velocity-chart');
  await expect(chart).toBeVisible();
  const block = await chartLine(page, 'block'), plank = await chartLine(page, 'plank');
  const colors = await chart.evaluate(svg => ['block', 'plank'].map(body => getComputedStyle(svg.querySelector(`#plank-chart-${body}-line`)!).stroke));
  expect(colors[0]).not.toBe(colors[1]);
  expect(await page.locator('#plank-chart-plank-line').getAttribute('stroke-dasharray')).toBeTruthy();
  const first = plank[0], last = plank.at(-1)!;
  const scaleX = (last.x - first.x) / 20;
  const scaleY = (first.y - block[0].y) / 3;
  const catchTime = 225 / 346, commonSpeed = (3 + 6 * catchTime) / 4;
  for (const line of [block, plank]) {
    const corner = line.find(p => Math.abs(p.x - first.x - scaleX * catchTime) < 1e-8)!;
    expect(corner).toBeDefined();
    expect(corner.y).toBeCloseTo(first.y - scaleY * commonSpeed, 8);
    expect(line.at(-1)!.y).toBeCloseTo(first.y - scaleY * (3 + 6 * 20) / 4, 8);
  }
  await page.locator('#plank-event-equal').click();
  expect(Number(await page.locator('#plank-chart-block-point').getAttribute('cx'))).toBeCloseTo(first.x + scaleX * catchTime, 8);
  expect(Number(await page.locator('#plank-chart-block-point').getAttribute('cy'))).toBeCloseTo(Number(await page.locator('#plank-chart-plank-point').getAttribute('cy')), 8);
  await capture(page, 'plank-velocity-catch');
  await page.locator('#plank-play').click(); await page.clock.runFor(400); await page.locator('#plank-play').click();
  const paused = await state(page);
  await expect(page.locator('#plank-chart-time')).toHaveText(`t = ${paused.time.toFixed(3)} s`);
  await expect(page.locator('#plank-chart-block-value')).toHaveText(`${paused.vBlock.toFixed(2)} m/s`);
  expect(Number(await page.locator('#plank-chart-block-point').getAttribute('cx'))).toBeCloseTo(first.x + scaleX * paused.time, 8);
  await page.locator('#plank-reset').click();
  await expect(page.locator('#plank-chart-time')).toHaveText('t = 0.000 s');
  expect(await chartLine(page, 'block')).toEqual(block);
  expect(Number(await page.locator('#plank-chart-block-point').getAttribute('cx'))).toBe(first.x);
});

test('velocity curves include the exact ground-friction stop and remain at zero afterwards', async ({ page }) => {
  await edit(page, '水平拉力', '0'); await edit(page, '木板长度', '10');
  await edit(page, '物块初速度', '2'); await edit(page, '木板初速度', '2');
  await edit(page, '板块间摩擦因数', '0.8'); await edit(page, '板与地面摩擦因数', '0.1');
  const block = await chartLine(page, 'block'), plank = await chartLine(page, 'plank');
  expect(plank).toEqual(block);
  const first = plank[0], last = plank.at(-1)!;
  const stopX = first.x + (last.x - first.x) / 20 * (2 / 0.98);
  const corner = plank.find(p => Math.abs(p.x - stopX) < 1e-8)!;
  expect(corner).toBeDefined(); expect(corner.y).toBeCloseTo(last.y, 8);
  expect(first.y).toBeLessThan(last.y);
  await page.locator('#plank-progress').focus(); await page.locator('#plank-progress').press('End');
  await expect(page.locator('#plank-chart-block-value')).toHaveText('0.00 m/s');
  await expect(page.locator('#plank-chart-plank-value')).toHaveText('0.00 m/s');
  expect(Number(await page.locator('#plank-chart-plank-point').getAttribute('cy'))).toBeCloseTo(last.y, 8);
  await capture(page, 'plank-velocity-ground-stop');
});

test('negative velocity and a fractional edge time fit the chart on phones and parameter changes rebuild it', async ({ page }) => {
  await edit(page, '水平拉力', '0'); await edit(page, '板块间摩擦因数', '0');
  await edit(page, '物块初速度', '-1'); await edit(page, '木板长度', '1');
  const block = await chartLine(page, 'block'), plank = await chartLine(page, 'plank');
  expect(block[0].y).toBeGreaterThan(plank[0].y);
  expect(block.at(-1)!.y).toBe(block[0].y);
  await expect(page.locator('#plank-chart-axes')).toContainText('-1');
  await expect(page.locator('#plank-chart-axes')).toContainText('0.5');
  await page.locator('#plank-event-edge').click();
  expect((await state(page)).time).toBe(0.5);
  expect(Number(await page.locator('#plank-chart-block-point').getAttribute('cx'))).toBe(block.at(-1)!.x);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const box = (await page.locator('#plank-velocity-chart').boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(390);
  await capture(page, 'plank-velocity-negative-phone');
  await page.locator('#plank-restore').click();
  await expect(page.locator('#plank-chart-block-value')).toHaveText('3.00 m/s');
  await expect(page.locator('#plank-chart-time')).toHaveText('t = 0.000 s');
  expect(await chartLine(page, 'block')).not.toEqual(block);
  await capture(page, 'plank-velocity-default-phone');
});

test('time and velocity ranges independently zoom the real curves without changing playback or physics', async ({ page }) => {
  await freeze(page);
  await page.locator('#plank-event-equal').click();
  const originalState = await state(page), original = await chartLine(page, 'block');
  await page.getByLabel('时间最大值', { exact: true }).fill('2');
  await page.getByRole('button', { name: '应用范围', exact: true }).click();
  const timeZoom = await chartLine(page, 'block');
  expect(timeZoom[0].y).toBe(original[0].y);
  expect(timeZoom[1].x).toBeCloseTo(64 + (225 / 346) / 2 * 556, 8);
  expect(await state(page)).toEqual(originalState);
  await page.getByLabel('速度最小值', { exact: true }).fill('-1');
  await page.getByLabel('速度最大值', { exact: true }).fill('5');
  await page.getByRole('button', { name: '应用范围', exact: true }).click();
  const velocityZoom = await chartLine(page, 'block');
  expect(velocityZoom[0].x).toBe(timeZoom[0].x);
  expect(velocityZoom[0].y).toBeCloseTo(242 - (3 + 1) / 6 * 202, 8);
  expect(velocityZoom[1].y).toBeCloseTo(242 - (originalState.vBlock + 1) / 6 * 202, 8);
  expect(await state(page)).toEqual(originalState);
  await capture(page, 'plank-velocity-custom-range');
  await page.locator('#plank-play').click(); await page.clock.runFor(300);
  const playing = await state(page);
  await page.getByLabel('时间最小值', { exact: true }).fill('0.5');
  await page.getByRole('button', { name: '应用范围', exact: true }).click();
  expect(await state(page)).toEqual(playing);
  await expect(page.locator('#plank-play')).toHaveText('暂停');
  await page.clock.runFor(300); expect((await state(page)).time).toBeGreaterThan(playing.time);
  await page.locator('#plank-play').click();
  const paused = await state(page);
  await page.getByRole('button', { name: '自动范围', exact: true }).click();
  expect(await chartLine(page, 'block')).toEqual(original);
  expect(await state(page)).toEqual(paused);
  await expect(page.getByLabel('时间最小值', { exact: true })).toHaveValue('0');
  await expect(page.getByLabel('时间最大值', { exact: true })).toHaveValue('20');
});

test('invalid chart ranges leave the last valid curves intact and show a correctable message', async ({ page }) => {
  const original = await chartLine(page, 'block'), initial = await state(page);
  const apply = page.getByRole('button', { name: '应用范围', exact: true });
  const error = page.locator('#plank-chart-range-error');
  await page.getByLabel('时间最大值', { exact: true }).fill('0'); await apply.click();
  await expect(error).toContainText('最大值都必须大于最小值');
  expect(await chartLine(page, 'block')).toEqual(original);
  await page.getByLabel('时间最大值', { exact: true }).fill('2');
  await page.getByLabel('速度最小值', { exact: true }).fill('50'); await apply.click();
  await expect(error).toBeVisible(); expect(await chartLine(page, 'block')).toEqual(original);
  await page.getByLabel('速度最小值', { exact: true }).fill(''); await apply.click();
  await expect(error).toContainText('请填写有效范围');
  await page.getByLabel('速度最小值', { exact: true }).fill('-2'); await apply.click();
  await expect(error).toBeHidden();
  expect(await chartLine(page, 'block')).not.toEqual(original);
  expect(await state(page)).toEqual(initial);
  await page.getByLabel('时间最小值', { exact: true }).fill('0.0001');
  await page.getByLabel('时间最大值', { exact: true }).fill('0.0002'); await apply.click();
  await expect(page.locator('#plank-chart-axes')).toContainText('0.0001');
  await expect(page.locator('#plank-chart-axes')).toContainText('0.0002');
  const numbers = (await chartLine(page, 'block')).flatMap(point => [point.x, point.y]);
  expect(numbers.every(Number.isFinite)).toBe(true);
});

test('manual axes persist through scrubbing, reset and parameter edits, and restore defaults works on phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel('时间最小值', { exact: true }).fill('0.2');
  await page.getByLabel('时间最大值', { exact: true }).fill('2');
  await page.getByLabel('速度最小值', { exact: true }).fill('-2');
  await page.getByLabel('速度最大值', { exact: true }).fill('4');
  await page.getByRole('button', { name: '应用范围', exact: true }).tap();
  await page.locator('#plank-progress').focus(); await page.locator('#plank-progress').press('End');
  await page.locator('#plank-reset').click();
  await edit(page, '板与地面摩擦因数', '0.2');
  await expect(page.getByLabel('时间最小值', { exact: true })).toHaveValue('0.2');
  await expect(page.getByLabel('时间最大值', { exact: true })).toHaveValue('2');
  await expect(page.getByLabel('速度最小值', { exact: true })).toHaveValue('-2');
  await expect(page.getByLabel('速度最大值', { exact: true })).toHaveValue('4');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, 'plank-velocity-custom-range-phone');
  await page.locator('#plank-restore').click();
  await expect(page.getByLabel('时间最小值', { exact: true })).toHaveValue('0');
  await expect(page.getByLabel('时间最大值', { exact: true })).toHaveValue('20');
  await expect(page.locator('#plank-chart-range-mode')).toHaveText('自动范围');
});

test('scheduled force starts and stops at the chosen times in the animation, equations and velocity curves', async ({ page }) => {
  await edit(page, '水平拉力', '4'); await edit(page, '板块间摩擦因数', '0.8');
  await edit(page, '物块初速度', '0'); await edit(page, '木板长度', '10');
  await page.getByLabel('外力开始时间', { exact: true }).fill('2');
  await page.getByLabel('外力停止时间', { exact: true }).fill('5');
  await page.getByRole('button', { name: '应用时间', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: '全程施力', exact: true })).not.toBeChecked();
  expect((await state(page)).aPlank).toBe(0);
  await expect(page.locator('#plank-force-status')).toContainText('等待加入外力');
  await expect(page.locator('#plank-motion-arrows text').filter({ hasText: /^F$/ })).toHaveCount(0);
  const line = await chartLine(page, 'plank');
  expect(line.some(point => Math.abs(point.x - (64 + 2 / 20 * 556)) < 1e-8)).toBe(true);
  expect(line.some(point => Math.abs(point.x - (64 + 5 / 20 * 556)) < 1e-8)).toBe(true);
  await page.getByRole('button', { name: '加入外力', exact: true }).click();
  expect(await state(page)).toMatchObject({ time: 2, vPlank: 0, aPlank: 1 });
  await expect(page.locator('#plank-force-status')).toContainText('外力作用中');
  await expect(page.locator('#plank-motion-arrows text').filter({ hasText: /^F$/ })).toHaveCount(1);
  await expect(page.locator('#plank-plank-equation-value')).toContainText('4.00 +');
  await capture(page, 'plank-timed-force-on');
  await page.getByRole('button', { name: '撤去外力', exact: true }).click();
  expect(await state(page)).toMatchObject({ time: 5, vBlock: 3, vPlank: 3, aBlock: 0, aPlank: 0 });
  await expect(page.locator('#plank-force-status')).toContainText('外力已撤去');
  await expect(page.locator('#plank-motion-arrows text').filter({ hasText: /^F$/ })).toHaveCount(0);
  await expect(page.locator('#plank-plank-equation-value')).toContainText('0.00 +');
  await expect(page.locator('#plank-chart-plank-value')).toHaveText('3.00 m/s');
  await capture(page, 'plank-timed-force-off');
  await page.locator('#plank-progress').evaluate(input => { (input as HTMLInputElement).value = '300'; input.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(await state(page)).toMatchObject({ time: 6, vPlank: 3, xPlank: 7.5 });
  await page.getByRole('checkbox', { name: '全程施力', exact: true }).check();
  expect((await state(page)).time).toBe(0); expect((await state(page)).aPlank).toBe(1);
  await edit(page, '板块间摩擦因数', '0'); await edit(page, '木板长度', '4'); await edit(page, '物块初速度', '1');
  await page.getByRole('button', { name: '应用时间', exact: true }).click();
  await page.getByRole('button', { name: '到达板端', exact: true }).click();
  expect((await state(page)).time).toBe(2);
  await expect(page.locator('#plank-force-status')).toContainText('保留结束瞬间受力');
  await expect(page.locator('#plank-force-status')).toContainText('0.00 N');
});

test('timing validation preserves the experiment and ground friction still stops it after removal on phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const initial = await state(page), curve = await chartLine(page, 'block');
  await page.getByLabel('外力开始时间', { exact: true }).fill('3');
  await page.getByLabel('外力停止时间', { exact: true }).fill('2');
  await page.getByRole('button', { name: '应用时间', exact: true }).tap();
  await expect(page.locator('#plank-force-time-error')).toBeVisible();
  expect(await state(page)).toEqual(initial); expect(await chartLine(page, 'block')).toEqual(curve);
  await edit(page, '水平拉力', '8'); await edit(page, '板块间摩擦因数', '0.8');
  await edit(page, '板与地面摩擦因数', '0.1'); await edit(page, '物块初速度', '0'); await edit(page, '木板长度', '10');
  await page.getByLabel('外力开始时间', { exact: true }).fill('1');
  await page.getByLabel('外力停止时间', { exact: true }).fill('2');
  await page.getByRole('button', { name: '应用时间', exact: true }).tap();
  await page.getByRole('button', { name: '撤去外力', exact: true }).tap();
  expect((await state(page)).vPlank).toBeCloseTo(1.02, 9);
  expect((await state(page)).aPlank).toBeCloseTo(-0.98, 9);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, 'plank-timed-force-phone');
  await page.locator('#plank-progress').focus(); await page.locator('#plank-progress').press('End');
  expect((await state(page)).vPlank).toBe(0);
  await page.locator('#plank-restore').click();
  await expect(page.getByRole('checkbox', { name: '全程施力', exact: true })).toBeChecked();
  await expect(page.getByLabel('外力开始时间', { exact: true })).toHaveValue('0');
  await expect(page.getByLabel('外力停止时间', { exact: true })).toHaveValue('20');
});

test('Pages subdirectory caches the new model for offline reopening and interaction', async ({ page, context }) => {
  const url = 'http://127.0.0.1:4174/physics-lab/#/experiment/plank-block';
  await page.goto(url);
  await expect(page.locator('#offline-status')).toHaveText('离线已就绪');
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#offline-status')).toHaveText('离线可用');
  await page.getByRole('button', { name: '速度相等', exact: true }).tap();
  await expect(page.locator('#plank-phase')).toContainText('共同运动');
  await edit(page, '物块初速度', '-3');
  await edit(page, '板与地面摩擦因数', '0.2');
  await expect(page.getByLabel('板与地面摩擦因数数值', { exact: true })).toHaveValue('0.2');
  await expect(page.locator('#plank-velocity-chart')).toBeVisible();
  await expect(page.locator('#plank-chart-block-value')).toHaveText('-3.00 m/s');
  await page.getByLabel('时间最大值', { exact: true }).fill('2');
  await page.getByRole('button', { name: '应用范围', exact: true }).click();
  await expect(page.getByLabel('时间最大值', { exact: true })).toHaveValue('2');
  await expect(page.locator('#plank-chart-range-mode')).toContainText('手动范围');
  await page.getByLabel('外力开始时间', { exact: true }).fill('0.1');
  await page.getByLabel('外力停止时间', { exact: true }).fill('0.2');
  await page.getByRole('button', { name: '应用时间', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: '全程施力', exact: true })).not.toBeChecked();
  expect((await state(page)).time).toBe(0);
  await page.locator('#plank-play').tap();
  await page.waitForTimeout(150);
  await page.locator('#plank-play').tap();
  expect((await state(page)).time).toBeGreaterThan(0);
  await page.getByRole('link', { name: '物理实验室首页', exact: true }).tap();
  await page.getByRole('link', { name: '进入板块运动实验', exact: true }).tap();
  await expect(page.locator('#plank-play')).toHaveText('开始实验');
  const reopened = await context.newPage();
  await reopened.goto(url);
  await expect(reopened.getByRole('heading', { level: 1, name: '板块运动' })).toBeVisible();
  await reopened.close();
  await context.setOffline(false);
});
test('custom start, edge presets and length changes update motion and chart', async ({ page }) => {
  await edit(page, '板块间摩擦因数', '0');
  await edit(page, '水平拉力', '0');
  await edit(page, '物块初始位置', '1.25');
  expect((await state(page)).xBlock).toBe(1.25);
  await capture(page, 'plank-position');
  await page.locator('#plank-event-edge').tap();
  expect((await state(page)).time).toBeCloseTo(2.75 / 3);
  await page.locator('#plank-right').tap();
  await expect(page.locator('#plank-play')).toBeDisabled();
  await expect(page.locator('#plank-chart-block-line')).not.toHaveAttribute('d', /NaN|Infinity/);
  await page.locator('#plank-left').tap();
  await expect(page.locator('#plank-play')).toBeEnabled();
  expect((await state(page)).xBlock).toBe(0);
  await page.locator('#plank-position').press('ArrowRight');
  expect((await state(page)).xBlock).toBe(0.01);
  await edit(page, '物块初始位置', '3.5');
  await edit(page, '木板长度', '2');
  await expect(page.locator('#plank-position')).toHaveValue('2');
  await page.locator('#plank-middle').tap();
  await edit(page, '木板长度', '5.5');
  expect((await state(page)).relativePosition).toBe(2.75);
  await page.locator('#plank-restore').tap();
  await expect(page.locator('#plank-position-number')).toHaveValue('2');
});
