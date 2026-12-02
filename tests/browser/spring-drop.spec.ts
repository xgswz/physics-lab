import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const problems = new WeakMap<Page, string[]>();
async function capture(page: Page, name: string) {
  await mkdir('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/${name}.png`, fullPage: true });
}
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  problems.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) });
  await page.goto('/#/experiment/spring-drop');
  await expect(page.getByRole('heading', { level: 1, name: '小球落在弹簧上' })).toBeVisible();
});
test.afterEach(async ({ page }) => { expect(problems.get(page)).toEqual([]) });

test('critical moments distinguish zero force from zero speed', async ({ page }) => {
  await expect(page.locator('#spring-weight-value')).toHaveText('9.80 N 向下');
  await expect(page.locator('#spring-elastic-value')).toHaveText('0.00 N');
  await expect(page.locator('#spring-acceleration-value')).toHaveText('9.80 m/s² 向下');
  await capture(page, '18-spring-release');
  await page.getByRole('button', { name: '刚接触', exact: true }).tap();
  await expect(page.locator('#spring-phase')).toHaveText('刚接触弹簧');
  await expect(page.locator('#spring-elastic-value')).toHaveText('0.00 N');
  await capture(page, '19-spring-contact');
  await page.getByRole('button', { name: '弹力 = 重力', exact: true }).tap();
  await expect(page.locator('#spring-phase')).toHaveText('弹力等于重力');
  await expect(page.locator('#spring-net-value')).toHaveText('0.00 N');
  await expect(page.locator('#spring-acceleration-value')).toHaveText('0.00 m/s²');
  await expect(page.locator('#spring-velocity-value')).toContainText('向下');
  await expect(page.locator('#spring-explanation')).toContainText('速度达到最大');
  await capture(page, '20-spring-equal-forces');
  await page.getByRole('button', { name: '最大压缩', exact: true }).tap();
  await expect(page.locator('#spring-velocity-value')).toHaveText('0.00 m/s');
  await expect(page.locator('#spring-acceleration-value')).toContainText('向上');
  await expect(page.locator('#spring-explanation')).toContainText('这不是受力平衡');
  await expect(page.locator('#spring-play')).toHaveText('重新播放');
  await capture(page, '21-spring-max-compression');
});

test('playback, pause, reset and scrub end at the first maximum compression', async ({ page }) => {
  await page.getByRole('button', { name: '开始实验', exact: true }).tap();
  await expect(page.locator('#spring-run-status')).toHaveText('运动中');
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: '暂停', exact: true }).tap();
  const stoppedTime = await page.locator('#spring-time').textContent();
  await page.waitForTimeout(100);
  await expect(page.locator('#spring-time')).toHaveText(stoppedTime!);
  await page.getByLabel('播放速度', { exact: true }).selectOption('1');
  await page.getByRole('button', { name: '继续', exact: true }).tap();
  await expect(page.locator('#spring-run-status')).toHaveText('到达最大压缩');
  await page.getByRole('button', { name: '重置', exact: true }).tap();
  await expect(page.locator('#spring-time')).toHaveText('0.000 s');
  await page.getByLabel('实验进度', { exact: true }).focus();
  await page.getByLabel('实验进度', { exact: true }).press('End');
  await expect(page.locator('#spring-phase')).toHaveText('最大压缩');
});

test('parameter changes affect compression and zero-height release remains physical', async ({ page }) => {
  await page.getByRole('button', { name: '最大压缩', exact: true }).tap();
  const before = parseFloat((await page.locator('#spring-compression-value').textContent())!);
  await page.getByLabel('劲度系数数值').fill('200');
  await page.getByLabel('劲度系数数值').press('Tab');
  await expect(page.locator('#spring-time')).toHaveText('0.000 s');
  await page.getByRole('button', { name: '最大压缩', exact: true }).tap();
  expect(parseFloat((await page.locator('#spring-compression-value').textContent())!)).toBeLessThan(before);
  await page.getByRole('button', { name: '恢复默认设置' }).tap();
  await page.getByLabel('下落高度数值').fill('0');
  await page.getByLabel('下落高度数值').press('Tab');
  await expect(page.locator('#spring-phase')).toHaveText('刚接触弹簧');
  await page.getByRole('button', { name: '最大压缩', exact: true }).tap();
  await expect(page.locator('#spring-compression-value')).toHaveText('0.196 m');
  await expect(page.locator('#spring-acceleration-value')).toHaveText('9.80 m/s² 向上');
  await page.getByLabel('小球质量数值').fill('0');
  await page.getByLabel('小球质量数值').press('Tab');
  await expect(page.getByLabel('小球质量数值')).toHaveValue('1');
});

test('directory, model picker and help select the correct experiment', async ({ page }) => {
  await page.getByRole('link', { name: '物理实验室首页' }).tap();
  await expect(page.getByRole('link', { name: '进入小球落在弹簧上实验' })).toBeVisible();
  await page.getByRole('link', { name: '进入小球落在弹簧上实验' }).tap();
  await page.getByRole('button', { name: '使用说明' }).tap();
  await expect(page.getByRole('dialog')).toContainText('最大压缩时速度为零');
  await page.getByRole('button', { name: '关闭', exact: true }).tap();
  await page.getByLabel('实验模型', { exact: true }).selectOption('projectile');
  await expect(page.getByRole('heading', { level: 1, name: '平抛运动' })).toBeVisible();
  await page.getByLabel('实验模型', { exact: true }).selectOption('spring-drop');
  await expect(page.locator('#spring-play')).toHaveText('开始实验');
});

for (const size of [{ width: 820, height: 1180, name: 'tablet' }, { width: 390, height: 844, name: 'phone' }]) {
  test(`spring layout and real touch parameter: ${size.name}`, async ({ page }) => {
    await page.setViewportSize(size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByLabel('小球质量', { exact: true }).scrollIntoViewIfNeeded();
    const slider = await page.getByLabel('小球质量', { exact: true }).boundingBox();
    await page.touchscreen.tap(slider!.x + slider!.width * 0.8, slider!.y + slider!.height / 2);
    expect(parseFloat(await page.getByLabel('小球质量数值').inputValue())).toBeGreaterThan(1);
    await page.getByRole('button', { name: '最大压缩', exact: true }).tap();
    await capture(page, `22-spring-${size.name}`);
  });
}

test('spring model reopens and runs offline including Pages subdirectory', async ({ page, context }) => {
  const url = 'http://127.0.0.1:4174/physics-lab/#/experiment/spring-drop';
  await page.goto(url);
  await expect(page.locator('#offline-status')).toHaveText('离线已就绪');
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: '弹力 = 重力', exact: true }).tap();
  await expect(page.locator('#spring-net-value')).toHaveText('0.00 N');
  await page.getByRole('link', { name: '物理实验室首页' }).tap();
  await page.getByRole('link', { name: '进入小球落在弹簧上实验' }).tap();
  await page.getByRole('button', { name: '开始实验', exact: true }).tap();
  await expect(page.locator('#spring-run-status')).toHaveText('运动中');
  await context.setOffline(false);
});

test('force arrows remain fully visible for a light ball on a stiff spring at zero height', async ({ page }) => {
  for (const [label, value] of [['小球质量数值', '1'], ['下落高度数值', '0'], ['劲度系数数值', '300']]) {
    await page.getByLabel(label).fill(value);
    await page.getByLabel(label).press('Tab');
  }
  await page.getByRole('button', { name: '最大压缩', exact: true }).tap();
  const visible = await page.locator('#spring-stage').evaluate(svg => {
    const bounds = (svg as SVGSVGElement).viewBox.baseVal;
    return ['spring-gravity-arrow', 'spring-elastic-arrow', 'spring-net-arrow'].every(id => {
      const box = (svg.querySelector(`#${id}`) as SVGGraphicsElement).getBBox();
      return box.y >= bounds.y && box.y + box.height <= bounds.y + bounds.height;
    });
  });
  expect(visible).toBe(true);
});

test('requested ranges accept 10 kg and 10 N/m without the ball or spring crossing the ground', async ({ page }) => {
  await expect(page.getByLabel('小球质量数值')).toHaveAttribute('min', '1');
  await expect(page.getByLabel('小球质量数值')).toHaveAttribute('max', '10');
  await expect(page.getByLabel('劲度系数数值')).toHaveAttribute('min', '10');
  await expect(page.getByLabel('劲度系数数值')).toHaveAttribute('max', '300');
  for (const [label, value] of [['小球质量数值', '10'], ['下落高度数值', '1'], ['劲度系数数值', '10']]) {
    await page.getByLabel(label).fill(value);
    await page.getByLabel(label).press('Tab');
    await expect(page.getByLabel(label)).toHaveValue(value);
  }
  await page.getByRole('button', { name: '最大压缩', exact: true }).tap();
  // From energy: 5*x^2 = 98*(1+x), giving x = 20.553604... m.
  await expect(page.locator('#spring-compression-value')).toHaveText('20.554 m');
  await expect(page.locator('#spring-acceleration-value')).toHaveText('10.75 m/s² 向上');
  const contained = await page.locator('#spring-stage').evaluate(svg => {
    const coil = (svg.querySelector('#spring-coil') as SVGGraphicsElement).getBBox();
    const ball = (svg.querySelector('#spring-ball') as SVGGraphicsElement).getBBox();
    return coil.height > 0 && coil.y > 0 && ball.y >= 0 && ball.y + ball.height < coil.y + coil.height;
  });
  expect(contained).toBe(true);
  await capture(page, '25-spring-expanded-range');
});

test('all expanded range corners keep forces inside the visible diagram', async ({ page }) => {
  for (const mass of ['1', '10']) for (const height of ['0', '1']) for (const stiffness of ['10', '300']) {
    for (const [label, value] of [['小球质量数值', mass], ['下落高度数值', height], ['劲度系数数值', stiffness]]) {
      await page.getByLabel(label).fill(value);
      await page.getByLabel(label).press('Tab');
    }
    for (const moment of ['刚接触', '弹力 = 重力', '最大压缩']) {
      await page.getByRole('button', { name: moment, exact: true }).tap();
      const visible = await page.locator('#spring-stage').evaluate(svg => {
        const bounds = (svg as SVGSVGElement).viewBox.baseVal;
        return ['spring-gravity-arrow', 'spring-elastic-arrow', 'spring-net-arrow', 'spring-ball', 'spring-coil'].every(id => {
          const node = svg.querySelector(`#${id}`) as SVGGraphicsElement;
          if (node.tagName.toLowerCase() === 'path' && !node.getAttribute('d')) return true;
          const box = node.getBBox();
          return box.y >= bounds.y && box.y + box.height <= bounds.y + bounds.height;
        });
      });
      expect(visible, `m=${mass}, h=${height}, k=${stiffness}, ${moment}`).toBe(true);
    }
  }
});
