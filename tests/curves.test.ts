import {test} from 'node:test';
import assert from 'node:assert/strict';
import {curves,gravityLessons,flight,loop,orbit,duration} from '../src/models/curves.ts';
const close=(x:number,y:number)=>assert.ok(Math.abs(x-y)<1e-7);
test('17 lessons keep finite readings and drawings at control extremes',()=>{
 const all=[...curves,...gravityLessons];
 assert.equal(new Set(all.map(l=>l[0])).size,17);
 for(const l of all){
  for(let mask=0;mask<2**l[3].length;mask++){
   const p=l[3].map((f,i)=>mask&(1<<i)?f[1]:f[2]);
   const T=duration(l,p)??0;
   for(const t of [0,T/2,T]){
    const [svg,data]=l[4](p,t);
    assert.doesNotMatch(svg,/Infinity|NaN|undefined/,l[0]);
    for(const v of Object.values(data))assert.ok(typeof v==='string'||Number.isFinite(v),l[0]);
   }
  }
 }
});
test('projectile range and critical vertical loop conserve energy',()=>{
 close(flight(10,0,19.6).range,20);
 const {T}=loop(1,1,0);
 close(loop(1,1,T/2).v**2,9.8);
 close(loop(1,1,T).q,2*Math.PI);
});
test('perigee and apogee conserve angular momentum and specific energy',()=>{
 const a=orbit(500,40000,1,0),b=orbit(500,40000,1,.5);
 close(a.r,6871);close(b.r,46871);close(a.r*a.v,b.r*b.v);
 close(a.v**2/2-a.mu/a.r,b.v**2/2-b.mu/b.r);
});
test('torsion balance follows inverse square law and reverses spot',()=>{
 const read=(d:number,j:number)=>gravityLessons[1][4]([25,50,d,4,j],3)[1];
 close(+read(10,0)['单对引力 (nN)'],4*+read(20,0)['单对引力 (nN)']);
 close(+read(10,0)['光点偏移 (mm)'],-read(10,1)['光点偏移 (mm)']);
 close(+read(10,2)['光点偏移 (mm)'],0);
});

test('binary radii and uniform sphere field',()=>{
 const read=(mode:number,t:number)=>gravityLessons[0][4]([500,0,2,mode,1,60000],t)[1];
 close(+read(2,0)['主星轨道半径 (km)'],20000);
 close(+read(2,0)['伴星轨道半径 (km)'],40000);
 const field=(t:number)=>+read(3,t)['引力加速度 (m/s²)'];
 close(field(0),0);close(field(3)*2,field(6));close(field(12)*4,field(6));
});
