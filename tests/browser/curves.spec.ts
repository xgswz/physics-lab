import {test,expect} from '@playwright/test';
test('new curve and gravity experiments on touch screens',async({page})=>{
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 for(const [chapter,count,skip] of [['curved-motion',18,3],['celestial-motion',3,1]] as const){
  await page.goto('/#/category/'+chapter);
  await expect(page.locator('.model-entry')).toHaveCount(count);
  const links=await page.locator('.model-entry').evaluateAll(a=>a.map(x=>(x as HTMLAnchorElement).href));
  for(const url of links.slice(skip)){
   const id=url.split('/').pop()!;
   await page.goto(url);
   await expect(page.locator('#experiment-picker')).toHaveValue(id);
   await page.locator('#fa-0').press('End');
   await page.locator('#mo-default').tap();
   if(await page.locator('#fa-play').count()){
    await page.locator('#fa-play').tap();
    await expect(page.locator('#fa-play')).toHaveText('暂停');
    await page.locator('#fa-progress').press('End');
    await expect(page.locator('#fa-play')).toHaveText('重播');
    await page.locator('#fa-progress').press('PageDown');
   }
   expect(await page.locator('#mo-stage').innerHTML()).not.toMatch(/NaN|Infinity/);
   if(['gravity-orbit','cavendish','vertical-loop','projectile-dots','rope-boat'].includes(id))await page.screenshot({path:'screenshots/'+id+'.png'});
   if(id==='gravity-orbit'){
    await page.locator('#fa-3').selectOption('2');
    await expect(page.locator('#mo-data')).toContainText('共同周期');
    await page.locator('#fa-3').selectOption('3');
    await expect(page.locator('#mo-data')).toContainText('球内');
   }
   await page.setViewportSize({width:820,height:1180});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.setViewportSize({width:1180,height:820});
  }
 }
 expect(errors).toEqual([]);
});
