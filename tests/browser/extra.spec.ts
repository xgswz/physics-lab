import { test,expect } from '@playwright/test';
for(const [id,count] of Object.entries({'work-energy':8,momentum:13,waves:10,'electric-field':14,circuits:5})){
 test(id+' interactive lessons',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/#/category/'+id);
  const cards=page.locator('.model-entry');
  await expect(cards).toHaveCount(count);
  for(const url of await cards.evaluateAll(a=>a.map(x=>(x as HTMLAnchorElement).href))){
   if(url.endsWith('arc-cart'))continue;
   await page.goto(url);
   await expect(page.locator('#experiment-picker')).toHaveValue(url.split('/').pop()!);
   await page.locator('#fa-0').press('End');
   await page.locator('#mo-default').tap();
   if(await page.locator('#fa-progress').count())await page.locator('#fa-progress').press('End');
   await expect(page.locator('#mo-stage svg')).toBeVisible();
   await expect(page.locator('#mo-data')).not.toContainText(/NaN|Infinity/);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  expect(errors).toEqual([]);
 });
}
