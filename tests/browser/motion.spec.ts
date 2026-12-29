import {test,expect} from '@playwright/test';
test('tablet motion collection and interactive scenes',async({page})=>{
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('/#/category/kinematics');
 await expect(page.locator('.model-entry')).toHaveCount(12);
 await page.screenshot({path:'screenshots/motion-directory.png'});
 const urls=await page.locator('.model-entry').evaluateAll(a=>a.map(x=>(x as HTMLAnchorElement).href));
 for(const [i,url] of urls.entries()){
   await page.goto(url);
   await expect(page.locator('#experiment-picker')).toHaveValue(url.split('/').pop()!);
   await page.locator('#mo-play').tap();
   await expect(page.locator('#mo-play')).toHaveText('暂停');
   await page.locator('#mo-reset').tap();
   await page.locator('#mo-step').tap();
   await page.locator('#mo-time').press('End');
   await expect(page.locator('#mo-play')).toHaveText('重播');
   expect(await page.locator('#mo-stage').innerHTML()).not.toMatch(/NaN|Infinity/);
   if(i===11)await expect(page.locator('#mo-data')).toContainText('平均速度');
   await page.locator('#mo-default').tap();
   await page.locator('#mo-0').press('ArrowUp');
   for(const size of [{width:820,height:1180},{width:390,height:844}]){
     await page.setViewportSize(size);
     expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   }
   await page.setViewportSize({width:1180,height:820});
   await page.locator('#mo-time').press('End');
   if(i===4||i===6)await page.screenshot({path:'screenshots/motion-'+i+'.png'});
 }
 expect(errors).toEqual([]);
});
