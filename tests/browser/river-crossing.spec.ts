import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const problems = new WeakMap<Page, string[]>();
async function state(page: Page) {
  return page.locator('#river-stage').evaluate(svg => {
    const d = (svg as SVGSVGElement).dataset;
    return { ...Object.fromEntries(['time','x','y','vx','vy','speed','angle','endTime','viewScale','viewCenterX','viewCenterY'].map(k => [k, Number(d[k])])), arrived: d.arrived === 'true', running: d.running === 'true' };
  });
}
async function edit(page: Page, label: string, value: string) {
  const input = page.getByLabel(`${label}数值`, { exact: true }); await input.fill(value); await input.press('Tab');
}
async function capture(page: Page, name: string) {
  await mkdir('screenshots', { recursive: true }); await page.screenshot({ path: `screenshots/river-${name}.png`, fullPage: true });
}
test.beforeEach(async ({ page }) => {
  const errors: string[] = []; problems.set(page, errors);
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
  await page.goto('/#/experiment/river-crossing');
  await expect(page.getByRole('heading', { name: '小船过河', exact: true })).toBeVisible();
});
test.afterEach(async ({ page }) => { expect(problems.get(page)).toEqual([]) });

test('default velocities, predicted crossing and actual landing match the independent reference', async ({ page }) => {
  const s = await state(page); expect(s).toMatchObject({ time: 0, x: 0, y: 0, vx: 2, vy: 4, angle: 0, endTime: 15, arrived: false, viewScale: 5 });
  await expect(page.locator('#river-crossing-value')).toHaveText('15.00 s');
  await expect(page.locator('#river-drift-value')).toHaveText('+30.00 m');
  await expect(page.locator('#river-distance-value')).toHaveText('67.08 m');
  const play = await page.locator('#river-play').boundingBox(); expect(play!.y + play!.height).toBeLessThan(820);
  await capture(page, 'default');
  await page.locator('#river-arrival').tap();
  expect(await state(page)).toMatchObject({ time: 15, x: 30, y: 60, arrived: true, running: false });
  await expect(page.locator('#river-status')).toHaveText('已到达对岸');
  const paths = await page.locator('#river-stage').evaluate(svg => ['river-trail','river-prediction'].map(id => svg.querySelector(`#${id}`)!.getAttribute('d')));
  expect(paths[0]).toBe(paths[1]);
  const arrows = await page.locator('#river-vectors path').evaluateAll(paths => paths.map(p => { const b = (p as SVGGraphicsElement).getBBox(); return { x: b.x, y: b.y, right: b.x + b.width, bottom: b.y + b.height } }));
  expect(arrows).toHaveLength(3);
  for (const arrow of arrows) { expect(arrow.x).toBeGreaterThan(78); expect(arrow.y).toBeGreaterThan(48); expect(arrow.right).toBeLessThan(832); expect(arrow.bottom).toBeLessThan(392) }
  await capture(page, 'arrival');
});

test('shortest path and shortest time select different headings and landing positions', async ({ page }) => {
  await page.locator('#river-min-distance').tap();
  const best = await state(page); expect(best.angle).toBeCloseTo(30, 10); expect(best.vx).toBe(0); expect(best.vy).toBeCloseTo(2 * Math.sqrt(3), 10);
  await expect(page.locator('#river-distance-value')).toHaveText('60.00 m');
  await page.locator('#river-arrival').tap();
  const end = await state(page); expect(end.time).toBeCloseTo(10 * Math.sqrt(3), 10); expect(end.x).toBe(0); expect(end.y).toBe(60);
  await capture(page, 'shortest-path');
  await page.locator('#river-min-time').tap();
  expect(await state(page)).toMatchObject({ time: 0, angle: 0, vx: 2, vy: 4, endTime: 15, arrived: false });
});

test('a faster stream uses the downstream shortest path and equal speeds do not invent a finite optimum', async ({ page }) => {
  await edit(page, '河宽', '40'); await edit(page, '水流速度', '5'); await edit(page, '船相对水的速度', '3');
  await page.locator('#river-min-distance').tap();
  const s = await state(page); expect(s.angle).toBeCloseTo(Math.atan(3 / 4) * 180 / Math.PI, 10);
  expect(s.vx).toBeCloseTo(3.2, 10); expect(s.vy).toBeCloseTo(2.4, 10);
  await expect(page.locator('#river-distance-value')).toHaveText('66.67 m');
  await expect(page.locator('#river-min-distance-note')).toContainText('无法抵达正对岸');
  await capture(page, 'faster-water');
  await edit(page, '水流速度', '3'); await expect(page.locator('#river-min-distance')).toBeDisabled();
  await expect(page.locator('#river-min-distance-note')).toContainText('不存在有限时间');
  await edit(page, '船头偏角', '90'); expect(await state(page)).toMatchObject({ vx: 0, vy: 0, speed: 0 });
  await expect(page.locator('#river-arrival')).toBeDisabled();
  await expect(page.locator('#river-ground-vector')).toHaveCount(0); await capture(page, 'equal-speeds');
});

test('zero speed, bank-parallel headings and long crossings display unavailable arrival without NaN', async ({ page }) => {
  await edit(page, '船相对水的速度', '0');
  await expect(page.locator('#river-min-time')).toBeDisabled(); await expect(page.locator('#river-min-distance')).toBeDisabled();
  await expect(page.locator('#river-crossing-value')).toHaveText('无法过河');
  await page.locator('#river-progress').focus(); await page.locator('#river-progress').press('End');
  expect(await state(page)).toMatchObject({ time: 600, x: 1200, y: 0, arrived: false });
  await expect(page.locator('#river-observation')).toContainText('不表示小船停止运动');
  await edit(page, '船相对水的速度', '4'); await edit(page, '船头偏角', '-90');
  expect(await state(page)).toMatchObject({ vx: 6, vy: 0, time: 0 });
  await edit(page, '船头偏角', '0'); await edit(page, '河宽', '200'); await edit(page, '船相对水的速度', '0.1');
  await expect(page.locator('#river-crossing-value')).toHaveText('2000.00 s'); await expect(page.locator('#river-arrival')).toBeDisabled();
  await page.locator('#river-progress').focus(); await page.locator('#river-progress').press('End');
  expect(await state(page)).toMatchObject({ time: 600, y: 60, arrived: false });
});

test('play, pause, scrub, replay and parameter changes preserve the expected time behavior', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-01-01T00:00:00Z') }); await page.clock.pauseAt(new Date('2030-01-01T00:00:01Z'));
  await page.locator('#river-play').tap(); await page.clock.runFor(1000); await page.locator('#river-play').tap();
  const paused = await state(page); expect(paused.time).toBeGreaterThan(0.9); expect(paused.x).toBeCloseTo(2 * paused.time, 10);
  await page.clock.runFor(1000); expect((await state(page)).time).toBe(paused.time);
  await page.locator('#river-playback-speed').selectOption('5'); await page.locator('#river-play').tap(); await page.clock.runFor(1000); await page.locator('#river-play').tap();
  expect((await state(page)).time - paused.time).toBeGreaterThan(4.8);
  await page.locator('#river-arrival').tap(); await page.locator('#river-play').tap(); await page.clock.runFor(100);
  expect((await state(page)).time).toBeLessThan(1);
  await edit(page, '水流速度', '1'); expect(await state(page)).toMatchObject({ time: 0, running: false, vx: 1, vy: 4 });
  await page.locator('#river-progress').evaluate(input => { (input as HTMLInputElement).value = '500'; input.dispatchEvent(new Event('input', { bubbles: true })) });
  expect(await state(page)).toMatchObject({ time: 7.5, x: 7.5, y: 30 });
  await page.locator('#river-reset').tap(); expect((await state(page)).time).toBe(0);
});

test('manual camera changes preserve physical state and fit shows both banks at maximum width', async ({ page }) => {
  await page.locator('#river-progress').evaluate(input => { (input as HTMLInputElement).value = '500'; input.dispatchEvent(new Event('input', { bubbles: true })) });
  const before = await state(page);
  await page.locator('#river-grid-size').fill('20'); await page.locator('#river-grid-size').press('Tab');
  expect((await state(page)).viewScale).toBe(2.5);
  const stage = page.locator('#river-stage'); await stage.scrollIntoViewIfNeeded(); const b = (await stage.boundingBox())!;
  await page.mouse.move(b.x + b.width * .4, b.y + b.height * .5); await page.mouse.down(); await page.mouse.move(b.x + b.width * .6, b.y + b.height * .65, { steps: 5 }); await page.mouse.up();
  const after = await state(page); expect(after.time).toBe(before.time); expect(after.x).toBe(before.x); expect(after.y).toBe(before.y);
  expect(after.viewCenterX).not.toBe(before.viewCenterX); expect(after.viewCenterY).not.toBe(before.viewCenterY);
  await page.locator('#river-locate').tap(); const located = await state(page); expect(located.viewCenterX).toBe(before.x); expect(located.viewCenterY).toBe(before.y);
  await page.locator('#river-reset').tap(); expect((await state(page)).viewScale).toBe(2.5);
  await edit(page, '河宽', '200'); await page.locator('#river-fit').tap();
  const fit = await state(page); expect(fit.viewCenterY).toBe(100); expect(fit.viewScale).toBeLessThan(2);
  await expect(page.locator('#river-view-note')).not.toContainText('河岸超出视野');
  await page.locator('#river-restore').tap(); expect((await state(page)).viewScale).toBe(5);
});

test('touch controls, bounds, visibility toggles and portrait layout remain usable', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  const slider = page.getByLabel('船头偏角', { exact: true }); await slider.scrollIntoViewIfNeeded(); const b = (await slider.boundingBox())!;
  await page.touchscreen.tap(b.x + b.width * .7, b.y + b.height / 2); expect((await state(page)).angle).toBeGreaterThan(20);
  await edit(page, '船头偏角', '-120'); await expect(page.getByLabel('船头偏角数值')).toHaveValue('-90');
  await edit(page, '船相对水的速度', '20'); await expect(page.getByLabel('船相对水的速度数值')).toHaveValue('10');
  await edit(page, '水流速度', '-2'); await expect(page.getByLabel('水流速度数值')).toHaveValue('0');
  await edit(page, '河宽', '1'); await expect(page.getByLabel('河宽数值')).toHaveValue('10');
  await page.locator('#river-restore').tap();
  await page.locator('#river-show-vectors').uncheck(); await expect(page.locator('#river-vectors')).toHaveAttribute('visibility', 'hidden');
  await page.locator('#river-show-prediction').uncheck(); await expect(page.locator('#river-prediction')).toHaveAttribute('visibility', 'hidden');
  await page.locator('#river-restore').tap(); await capture(page, 'tablet');
  for (const id of ['river-play','river-reset','river-min-time','river-min-distance']) expect((await page.locator(`#${id}`).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await capture(page, 'phone');
});

test('directory, model picker and instructions include the new model alongside existing models', async ({ page }) => {
  await page.getByRole('button', { name: '使用说明', exact: true }).click();
  const dialog = page.getByRole('dialog'); await expect(dialog).toContainText('不存在有限时间'); await expect(dialog).toContainText('最短时间');
  await page.keyboard.press('Escape'); await page.locator('.directory-link').click();
  await expect(page.locator('a[href="#/experiment/river-crossing"]')).toBeVisible();
  await page.locator('a[href="#/experiment/river-crossing"]').click();
  await page.getByLabel('实验模型', { exact: true }).selectOption('plank-block'); await expect(page.locator('#plank-stage')).toBeVisible();
  await page.getByLabel('实验模型', { exact: true }).selectOption('river-crossing'); expect((await state(page)).time).toBe(0);
});

test('Pages subdirectory offline reload and a fresh offline page retain the river model and controls', async ({ page, context }) => {
  const url = 'http://127.0.0.1:4174/physics-lab/#/experiment/river-crossing';
  await page.goto(url); await expect(page.locator('#offline-status')).toHaveText('离线已就绪'); await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true); await page.reload(); await page.locator('#river-min-distance').tap(); expect((await state(page)).vx).toBe(0);
  await page.locator('#river-arrival').tap(); expect((await state(page)).arrived).toBe(true); await capture(page, 'offline');
  const fresh = await context.newPage(); const errors: string[] = []; fresh.on('pageerror', e => errors.push(e.message)); fresh.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
  await fresh.goto('http://127.0.0.1:4174/physics-lab/#/'); await fresh.locator('a[href="#/experiment/river-crossing"]').click();
  expect((await state(fresh)).vy).toBe(4); await edit(fresh, '水流速度', '5'); expect((await state(fresh)).vx).toBe(5);
  expect(errors).toEqual([]); await fresh.close(); await context.setOffline(false);
});
