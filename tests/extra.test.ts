import {solve} from '../src/models/electric.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {energy,momentum,waves,fields,circuits} from '../src/models/extra.ts';
const groups=[energy,momentum,waves,fields,circuits];
test('chapter counts and unique links',()=>{
 assert.deepEqual(groups.map(g=>g.length),[8,12,10,14,5]);
 assert.equal(new Set(groups.flat().map(l=>l[0])).size,49);
});
for(const [id,,,controls,scene,T=0] of groups.flat())test(id,()=>{
 for(let i=-1;i<2**controls.length;i++){
  const p=controls.map((c,j)=>i===-1?c[4]:c[i>>j&1?2:1]);
  for(const t of new Set([0,T*.5,T])){
   const [svg,data]=scene(p,t);
   assert(!/NaN|Infinity|undefined/.test(svg+Object.values(data).join()),id+' '+p+' '+t);
  }
 }
});
test('momentum balance and parallel branches',()=>{
 const data=momentum.find(l=>l[0]==='verify-momentum')![4]([2,3,5,.5],3)[1];
 assert.equal(data['碰前动量'],data['碰后动量']);
 const parts=[0,6,3].map(r=>({kind:'电阻',r,x:0,y:0}));
 assert.equal(solve({parts,wires:[[0,2],[2,4],[1,3],[3,5]]},12).total,6);
 assert.equal(solve({parts,wires:[]},12).total,0);
});

test('electric flight responds to speed at fixed time',()=>{
 const scene=fields.find(l=>l[0]==='charge-flight')![4];
 const [slow,a]=scene([500,4,2],1),[fast,b]=scene([500,4,4],1);
 assert.notEqual(slow,fast);
 assert.equal(a['竖直位移 (m)'],1);
 assert.equal(b['水平位移 (m)'],4);
});
