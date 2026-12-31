import {test,expect} from '@playwright/test';
test('3D instruments share state with diagrams',async({page,context})=>{
 test.setTimeout(100000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/#/');
 await expect(page.locator('#offline-status')).toHaveText('离线已就绪');
 await page.reload();await context.setOffline(true);
 for(const id of ['multimeter','circuit-lab','node-voltage','resistivity','drift-current']){
 await page.goto('/#/experiment/'+id);
 if(id==='circuit-lab')await page.getByText('并联',{exact:true}).tap();
 if(id==='multimeter')await page.locator('#fa-4').selectOption('1');
 const data=page.locator('#mo-data'),before=await data.innerText();
 await page.getByText('三维实物',{exact:true}).tap();
 const c=page.locator('canvas');await expect(c).toBeVisible();
 await expect(page.locator('#mo-stage')).toBeHidden();
 await page.waitForTimeout(400);
 await c.screenshot({path:'../../work/3d-'+id+'.png'});
 if(id==='multimeter'){
 await c.tap({position:{x:226,y:300}});
 await expect(page.locator('#fa-2')).toHaveValue('1');
 await page.locator('#fa-2').selectOption('0');
 await page.locator('#fa-4').selectOption('1');
 }
 if(id==='circuit-lab'){
 await c.tap({position:{x:180,y:141}});
 await expect(data).toContainText('断路');
 await c.tap({position:{x:180,y:141}});
 }
 await page.getByText('放大',{exact:true}).tap();
 await page.getByText('复位视角').tap();
 await page.getByText('二维示意图').tap();
 expect(await data.innerText()).toBe(before);
 }
 expect(errors).toEqual([]);
});
