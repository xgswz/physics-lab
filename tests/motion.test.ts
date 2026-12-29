import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrival,distance,drop,landing,meetings,pos,steps} from '../src/models/motion.ts';
test('reversal and two encounters',()=>{
 assert.equal(distance(6,-2,8),34);
 assert.deepEqual(meetings(3,4,-2,8),[1,3]);
 assert.deepEqual(meetings(4,4,-2,8),[2]);
 assert.deepEqual(meetings(4,-4,0,8),[]);
});
test('vacuum and drag',()=>{
 assert.equal(drop(10,0,2),20);
 assert.ok(landing(20,10,3)>landing(20,10,.03));
 for(const k of [0,0.001,3])assert.ok(Math.abs(drop(10,k,landing(20,10,k))-20)<1e-9);
});
test('gate timing and signed areas',()=>{
 for(const a of [0,1,3])assert.ok(Math.abs(pos(.2,a,arrival(.7,.2,a))-.7)<1e-10);
 const error=(n:number)=>Math.abs(steps(6,-2,8,n).reduce((x,y)=>x+y,0)-pos(6,-2,8));
 assert.ok(error(100)<error(10));
});
