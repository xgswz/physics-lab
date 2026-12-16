import {test,expect} from '@playwright/test';

test.beforeEach(async({page})=>{
  await page.goto('/#/experiment/convex-lens');
  await expect(page.locator('#lens-stage')).toBeVisible();
});
test('five presets, virtual extensions, screen and full diagram',async({page})=>{
  const buttons=page.locator('.lens-cases button');
  await page.screenshot({path:'screenshots/lens-real.png',fullPage:true});
  for(const [i,result] of ['缩小','等大','倒立、放大','不成有限','正立、放大'].entries()){
    await buttons.nth(i).tap();
    await expect(page.locator('#lens-result')).toContainText(result);
    await expect(page.locator('#lens-data-3')).toHaveText(i<3?'能':'不能');
    await expect(page.locator('#lens-stage')).not.toContainText('NaN');
    expect(await page.locator('#lens-stage').innerHTML()).not.toMatch(/Infinity|NaN/);
  }
  await expect(page.locator('#lens-drawing path[stroke-dasharray="8 6"]')).toHaveCount(2);
  await page.screenshot({path:'screenshots/lens-virtual.png',fullPage:true});
  await page.locator('#lens-rays').uncheck();
  await expect(page.locator('#lens-drawing path[stroke-dasharray="8 6"]')).toHaveCount(0);
  await page.locator('#lens-u-number').fill('10.5');
  await page.locator('#lens-u-number').press('Tab');
  await expect(page.locator('#lens-note')).toContainText('超出');
  await page.locator('#lens-fit').check();
  await expect(page.locator('#lens-stage')).toContainText('实像');
  await page.locator('#lens-reset').tap();
  await expect(page.locator('#lens-u')).toHaveValue('30');
});
test('drag the object and change focus on a tablet',async({page})=>{
  await page.setViewportSize({width:820,height:1180});
  const box=(await page.locator('#lens-object').boundingBox())!;
  const w=(await page.locator('#lens-stage').boundingBox())!.width;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width/2+15*6.5*w/900,box.y+box.height/2);
  await page.mouse.up();
  await expect(page.locator('#lens-u')).toHaveValue('15');
  await page.locator('#lens-f-number').fill('15');
  await page.locator('#lens-f-number').press('Tab');
  await expect(page.locator('#lens-result')).toContainText('不成有限');
  await page.screenshot({path:'screenshots/lens-focus.png',fullPage:true});
  await page.locator('#lens-u-number').fill('2.5');
  await page.locator('#lens-u-number').press('Tab');
  await page.screenshot({path:'screenshots/lens-close.png',fullPage:true});
  const labels=await page.locator('#lens-drawing text').evaluateAll(nodes=>
    nodes.filter(n=>['物','虚像'].includes(n.textContent!)).map(n=>n.getBoundingClientRect()));
  expect(labels[0].right).toBeLessThan(labels[1].left);
  for (const width of [820,390]){
    await page.setViewportSize({width,height:1180});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});
