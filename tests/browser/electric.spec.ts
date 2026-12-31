import {test,expect} from '@playwright/test';
test('circuit controls on touch',async({page:p})=>{
 for(const id of ['','category/circuits','experiment/multimeter','experiment/circuit-lab']){
 await p.goto('/#/'+id);
 await p.waitForTimeout(200);
 if(!id)await expect(p.locator('.feature a')).toHaveCSS('color','rgb(3, 35, 42)');
 if(id==='category/circuits')await expect(p.locator('.model-entry').first()).toHaveCSS('color','rgb(3, 35, 42)');
 await p.screenshot({path:'../../work/test'+id.split('/').pop()+'.png'});
 }
 const data=p.locator('#mo-data');
 await expect(data).toContainText('2 A');
 await p.getByRole('button',{name:'并联',exact:true}).tap();
 await expect(data).toContainText('3 A');
 await p.locator('[data-action=part1]').tap();
 await expect(data).toContainText('断路');
 await p.locator('#mo-default').tap();
 for(const i of [0,1])await p.locator('[data-action=port'+i+']').tap();
 await expect(data).toContainText('短路');
 await p.getByRole('button',{name:'撤销'}).tap();
 await expect(data).toContainText('2 A');
 await p.goto('/#/experiment/multimeter');
 await p.locator('[data-action=dial2]').tap();
 await expect(p.locator('#fa-2')).toHaveValue('2');
 const box=(await p.locator('#mo-stage svg').boundingBox())!;
 await p.mouse.move(box.x+470*box.width/800,box.y+290*box.height/420);
 await p.mouse.down();
 await p.mouse.move(box.x+734*box.width/800,box.y+171*box.height/420);
 await p.mouse.up();
 await expect(p.locator('#fa-4')).toHaveValue('2');
 await p.locator('#fa-4').selectOption('3');
 await expect(data).toContainText('0 Ω');
 await p.locator('#fa-4').selectOption('1');
 await expect(data).toContainText('30 Ω');
});
