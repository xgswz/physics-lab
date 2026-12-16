import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lensImage} from '../src/models/convex-lens.ts';

test('five textbook positions and signed magnification',()=>{
  for(const [i,[u,v,m]] of [[30,15,-0.5],[20,20,-1],[15,30,-2],[10,null,null],[5,-10,2]].entries()){
    const image=lensImage(u!,10);
    assert.deepEqual([image.index,image.v,image.magnification,image.real],[i,v,m,i<3]);
  }
});

test('every control combination obeys thin lens equation and ray intersection',()=>{
  for(let f=5;f<=20;f++) for(let u=2.5;u<=60;u+=0.5){
    const {v,magnification}=lensImage(u,f);
    if(v===null){assert.equal(u,f);continue}
    assert.ok(Math.abs(1/u+1/v-1/f)<1e-12);
    assert.ok(Math.abs(1-v/f-magnification!)<1e-12);
    assert.equal(v>0,u>f);
  }
  assert.throws(()=>lensImage(0,10),RangeError);
});
