import {test} from 'node:test';
import assert from 'node:assert/strict';
import {magnetic,induction,ac,optics,thermal} from '../src/models/topics.ts';
const groups=[magnetic,induction,ac,optics,thermal];
test('reference topics',()=>assert.deepEqual(groups.map(a=>a.length),[11,4,5,6,10]));
for(const [id,,,fields,scene,T=0] of groups.flat())test(id,()=>{
 const defaults=fields.map(f=>f[4]);
 const sets=[defaults,fields.map(f=>f[1]),fields.map(f=>f[2])];
 fields.forEach((f,i)=>{for(const v of f[5]?.map((_,j)=>j)??[f[1],f[2]]){const a=defaults.slice();a[i]=v;sets.push(a)}});
 for(const p of sets)for(const t of new Set([0,T*.31,T])){
 const [svg,data]=scene(p,t);
 assert(!/NaN|Infinity|undefined|width="-|height="-/.test(svg+Object.values(data).join()),id+' '+p+' '+t);
 }
});
test('limiting cases',()=>{
 assert.equal(magnetic[0][4]([1,2,1,90],0)[1]['力的大小 (N)'],2);
 assert.equal(magnetic[6][4]([1,2,2,0],0)[1]['回旋半径 (m)'],0);
 assert.equal(induction[0][4]([1,100,50,90,0],0)[1]['电动势 (V)'],0);
 assert.equal(ac[1][4]([220,200,100,10,0],0)[1]['副边电压 (V)'],110);
 assert.equal(optics[2][4]([500,.25,1,0],0)[1]['条纹间距 (mm)'],2);
 assert.equal(thermal[5][4]([2,300,5],5)[1]['压强 (kPa)'],200);
});
