import {test,expect} from '@playwright/test';
for(const id of ['mechanics','newtons-second-law']){
 test(id+' interactive lessons',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto('/#/category/'+id);
  await expect(page.locator('.model-entry')).toHaveCount(21);
  await page.screenshot({path:'screenshots/'+id+'.png'});
  const links=await page.locator('.model-entry').evaluateAll(a=>a.map(l=>(l as HTMLAnchorElement).href));
  for(const href of links.slice(0,id==='mechanics'?21:19)){
   await page.goto(href);
   const slug=href.split('/').pop()!;
   await expect(page.locator('#experiment-picker')).toHaveValue(slug);
   await expect(page.locator('#mo-data strong').first()).toBeVisible();
   if(await page.locator('#fa-play').count()){
    await page.locator('#fa-play').tap();
    await expect(page.locator('#fa-play')).toHaveText('暂停');
    await page.locator('#fa-progress').press('End');
    await expect(page.locator('#fa-play')).toHaveText('重播');
   }
   await page.locator('#fa-0').press('ArrowUp');
   await page.locator('#mo-default').tap();
   await expect(page.locator('#mo-stage svg')).toBeVisible();
   if(['force-ramp','equal-time','three-rope','force-sum'].includes(slug))await page.screenshot({path:'screenshots/'+slug+'.png'});
   await page.setViewportSize({width:390,height:844});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.setViewportSize({width:1180,height:820});
  }
  expect(errors).toEqual([]);
 });
}
