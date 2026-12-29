import {test} from 'node:test';
import assert from 'node:assert/strict';
import {forces,laws} from '../src/models/forces.ts';
const all=[...forces,...laws];
const data=(id:string,p:number[],t=0)=>all.find(l=>l[0]===id)![4](p,t)[1];
test('forty diagrams remain finite at control boundaries',()=>{
 assert.equal(new Set(all.map(x=>x[0])).size,40);
 for(const [id,,,fields,render,T] of all){
  for(let mask=0;mask<2**fields.length;mask++){
   const p=fields.map((f,i)=>f[mask&(1<<i)?2:1] as number);
   for(const t of [0,(T??0)/2,T??0]){
    const [svg,rows]=render(p,t);
    assert.doesNotMatch(svg,/NaN|Infinity|undefined/,id);
    for(const n of Object.values(rows))assert.ok(typeof n==='string'||Number.isFinite(n),id);
   }
  }
 }
});
test('equilibrium and threshold cases',()=>{
 assert.ok(Math.abs(+data('force-sum',[3,4,90])['合力 (N)']-5)<1e-8);
 assert.equal(data('force-ramp',[2,20,.5])['下滑加速度 (m/s²)'],0);
 assert.equal(data('lever',[2,4,60,30]).趋势,'平衡');
 assert.equal(data('clamp',[4,1,.2,50]).状态,'下滑');
 assert.equal(data('clamp',[4,1,.2,98]).状态,'静止');
 assert.equal(data('clamp',[4,1,.2,100]).状态,'静止');
 assert.equal(data('buoyancy',[800,1000,5])['排液量 (L)'],4);
});
test('accelerations after cutting, falling and reaching belt speed',()=>{
 assert.equal(data('spring-cut',[2,2,1])['甲向下加速度 (m/s²)'],19.6);
 assert.equal(data('elevator',[60,-9.8])['秤读数 (N)'],0);
 assert.ok(Math.abs(+data('flat-belt',[3,.5,2],2)['位移 (m)']-(6-9/9.8))<1e-8);
 assert.equal(data('connected',[5,5,1,0])['甲加速度 (m/s²)'],0);
 assert.equal(data('three-rope',[2,3,5,0])['甲加速度 (m/s²)'],0);
 assert.equal(data('newton-lab',[5,10],3)['位移 (m)'],9);
});

test('moving pulley shares board acceleration below threshold and slips above',()=>{
 const stuck=data('pulley-plank',[2,4,24,.5]);
 assert.equal(stuck['块加速度 (m/s²)'],2);
 assert.equal(stuck['板加速度 (m/s²)'],2);
 assert.equal(stuck['滑轮加速度 (m/s²)'],1);
 assert.equal(data('pulley-plank',[2,4,60,.5]).状态,'相对滑动');
});
