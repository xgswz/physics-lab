import {test,expect} from '@playwright/test';
for(const [id,n] of Object.entries({magnetism:11,induction:4,ac:5,optics:7,thermal:10})){
 test('tablet offline '+id,async({page,context})=>{
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/#/category/'+id);
 await expect(page.locator('#offline-status')).toHaveText('离线已就绪');
 await context.setOffline(true);await page.reload();
 const links=page.locator('.model-entry');await expect(links).toHaveCount(n);
 for(const url of await links.evaluateAll(a=>a.map(x=>(x as HTMLAnchorElement).href))){
 if(url.endsWith('convex-lens'))continue;
 await page.goto(url);await expect(page.locator('#experiment-picker')).toHaveValue(url.split('/').pop()!);
 await page.locator('#fa-0').press('End');
 await page.locator('#mo-default').tap();
 if(await page.locator('#fa-progress').count())await page.locator('#fa-progress').press('End');
 await expect(page.locator('#mo-stage svg')).toBeVisible();
 const view=page.getByText('三维观察',{exact:true});
 if(await view.count()){
 await view.tap();await expect(page.locator('canvas')).toBeVisible();
 await page.waitForTimeout(200);
 await page.locator('canvas').screenshot({path:'../../work/'+url.split('/').pop()+'.png'});
 await page.getByText('二维示意图',{exact:true}).tap();
 }
 if(url.endsWith('young-slits')||url.endsWith('gas-piston')||url.endsWith('ac-dynamo')){
 await page.locator('#mo-stage').screenshot({path:'../../work/scene-'+url.split('/').pop()+'.png'});
 for(const ext of ['PNG','CSV']){
 const ready=page.waitForEvent('download');await page.getByRole('button',{name:new RegExp(ext)}).tap();
 expect((await ready).suggestedFilename()).toContain('.'+ext.toLowerCase())
 }
 }
 await expect(page.locator('#mo-data')).not.toContainText(/NaN|Infinity/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 expect(errors).toEqual([]);
 });
}
