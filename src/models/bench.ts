import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {gauge,solve,type editor} from './electric';
type Snapshot=ReturnType<ReturnType<typeof editor>['snapshot']>;
const navy=0x172b41,black=0x101a24,steel=0x9fb7c8,red=0xef443e,blue=0x42ddee,gold=0xffb549,ivory=0xfff6dc;
const pt=(x:number,y:number,z:number)=>new T.Vector3(x-400,210-y,z);
export function bench(canvas:HTMLCanvasElement,id:string,command:(key:string,x:number,y:number)=>void){
 const gpu=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
 gpu.setPixelRatio(Math.min(devicePixelRatio,1.75));
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,1,5000),lab=new T.Group();
 scene.add(lab,new T.HemisphereLight(0xfaffff,0x8eaac8,1.7));
 const key=new T.DirectionalLight(0xfff3df,2.25);key.position.set(-250,450,650);scene.add(key);
 const rim=new T.DirectionalLight(0x9bdfff,1.7);rim.position.set(400,-100,260);scene.add(rim);
 
 gpu.shadowMap.enabled=true;key.castShadow=true;key.shadow.mapSize.set(1024,1024);
 Object.assign(key.shadow.camera,{left:-550,right:550,top:500,bottom:-500,far:1700});key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=1;
 const base=new T.Mesh(new T.PlaneGeometry(2200,1600),new T.ShadowMaterial({opacity:.46}));base.visible=!(["flux-change","dc-motor","ac-dynamo","lorentz-components","screw-rule","earth-dipole"].includes(id));base.receiveShadow=true;base.position.z=-1;scene.add(base);
 let pitch=.38,yaw=-.12,distance=950,frame=0;
 const render=()=>gpu.render(scene,cam);
 const shift=new T.Vector3();
 function camera(){
 cam.position.set(distance*Math.sin(yaw)*Math.cos(pitch),-distance*Math.sin(pitch),distance*Math.cos(yaw)*Math.cos(pitch)+36);
 cam.lookAt(0,0,36);cam.position.add(shift);cam.updateMatrixWorld();render()
 }
 function zoom(r:number){distance=T.MathUtils.clamp(distance*r,245,1600);camera()}
 const resize=new ResizeObserver(()=>{if(!canvas.clientWidth)return;gpu.setSize(canvas.clientWidth,canvas.clientHeight,false);cam.aspect=canvas.clientWidth/canvas.clientHeight;cam.updateProjectionMatrix();camera()});resize.observe(canvas);
 function clear(){
 cancelAnimationFrame(frame);
 lab.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Line){if(o instanceof T.InstancedMesh)o.dispose();o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}});
 lab.clear()
 }
 function mesh(g:T.BufferGeometry,x:number,y:number,z:number,c:number,tag='',opacity=1){
 const metal=c===steel||c===gold;
 const obj=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:metal?.25:.49,metalness:metal?.56:.09,transparent:opacity<1,opacity,depthWrite:opacity===1}));
 obj.position.copy(pt(x,y,z));obj.castShadow=opacity===1;obj.receiveShadow=true;obj.userData.tag=tag;lab.add(obj);return obj
 }
 function block(x:number,y:number,z:number,w:number,h:number,d:number,c:number,tag='',r=5){
 return mesh(new RoundedBoxGeometry(w,h,d,2,r),x,y,z,c,tag)
 }
 function disk(x:number,y:number,z:number,r:number,h:number,c:number,tag=''){
 const o=mesh(new T.CylinderGeometry(r,r,h,48),x,y,z,c,tag);o.rotation.x=Math.PI/2;return o
 }
 function tube(points:number[][],r:number,c:number,tag=''){
 const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>pt(x,y,z)));
 return mesh(new T.TubeGeometry(curve,points.length*7,r,10,false),400,210,0,c,tag)
 }
 function print(s:string,x:number,y:number,z:number,w:number,h=24,color='#effaff',tag=''){
 const cv=document.createElement('canvas');cv.width=w*3;cv.height=h*3;
 const ctx=cv.getContext('2d')!;ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 '+h*2.45+'px sans-serif';ctx.fillText(s,w*1.5,h*1.5,w*3);
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));m.position.copy(pt(x,y,z));m.userData.tag=tag;lab.add(m)
 }
 function socket(x:number,y:number,z:number,c:number,tag=''){
 disk(x,y,z,15,13,c,tag);disk(x,y,z+7,10,4,steel,tag);disk(x,y,z+10,6,3,black,tag)
 }
 let lastAngle:number|undefined;
 function meter(p:number[]){
 const [u,r,j,,contact]=p,{limit,fraction}=gauge(p);
 block(226,210,31,311,410,62,black,'',18);block(226,210,61,299,397,23,0x354655,'',15);
 block(226,116,76,277,184,14,black);block(226,116,84,262,169,6,ivory);
 const face=document.createElement('canvas');face.width=1048;face.height=676;
 const ctx=face.getContext('2d')!;ctx.scale(4,4);ctx.translate(131,153);ctx.textAlign='center';
 const arc=(q:number)=>2.54-q*1.94;
 function tick(q:number,s:string,r:number,c:string){
 const a=arc(q),x=Math.cos(a),y=-Math.sin(a);
 ctx.strokeStyle=c;ctx.fillStyle=c;ctx.lineWidth=s?1.1:.55;
 ctx.beginPath();ctx.moveTo(r*x,r*y);ctx.lineTo((r-(s?8:4))*x,(r-(s?8:4))*y);ctx.stroke();
 if(s){ctx.font='bold 9px sans-serif';ctx.fillText(s,(r+9)*x,(r+9)*y+3)}
 }
 for(let i=0;i<=50;i++)tick(i/50,i%5?'':String(+(i/50*(j===2?10:limit)).toFixed(2)),108,'#172937');
 for(const n of [0,5,10,20,30,50,100,200,Infinity])tick(20/(20+n),n===Infinity?'∞':String(n),133,'#166655');
 ctx.font='bold 14px sans-serif';ctx.fillStyle='#152d3b';ctx.fillText(j===2?'Ω × '+limit:j?'DC A':'DC V',0,-34);
 const map=new T.CanvasTexture(face);map.colorSpace=T.SRGBColorSpace;
 const plate=new T.Mesh(new T.PlaneGeometry(262,169),new T.MeshBasicMaterial({map,transparent:true}));plate.position.copy(pt(226,116,88));lab.add(plate);
 const hand=mesh(new T.BoxGeometry(141,1.7,2).translate(70,0,0),226,184,91,0xb22427);
 const goal=arc(fraction),from=lastAngle??goal;lastAngle=goal;const start=performance.now();
 function sweep(){const q=Math.min(1,(performance.now()-start)/290);hand.rotation.z=goal+(from-goal)*(1-q)**3;render();if(q<1)frame=requestAnimationFrame(sweep)}
 hand.rotation.z=from;if(from!==goal)frame=requestAnimationFrame(sweep);
 disk(226,184,93,10,9,steel);mesh(new T.BoxGeometry(266,170,2),226,116,99,0xb9efff,'',.085);
 print('Q L    /    4 7',226,226,74,110,15);
 const tag='dialNext';disk(226,311,78,60,15,black,tag);disk(226,311,92,54,18,0x435667,tag);
 const rot=(1-j)*.88;
 block(226,311,110,21,94,21,black,tag).rotation.z=rot;
 block(226-34*Math.sin(rot),311-34*Math.cos(rot),122,10,16,3,gold,tag).rotation.z=rot;
 ['V','A','Ω'].forEach((s,k)=>print(s,226+(k-1)*64,k===1?242:266,75,34,20,k===j?'#ffc360':'white','dial'+k));
 block(600,206,14,312,257,28,navy);print(j===0?'DC   /   '+u+' V':j===1?'A    /    '+r+' Ω':'R    /    '+r+' Ω',600,110,29,210,25);
 if(!j){
 const battery=disk(600,190,61,32,138,gold);battery.rotation.set(0,0,Math.PI/2);
 disk(645,190,61,33,46,black).rotation.set(0,0,Math.PI/2);print('+',550,190,95,26);
 }else{
 block(600,190,49,113,52,40,0xd9b888);
 [0x8a2813,0x111111,0x893718,gold].forEach((c,i)=>block(561+i*24,190,49,8,53,41,c));
 }
 print('短接调零',600,305,30,112,19);tube([[534,267,36],[666,267,36]],4,steel);
 for(let i=0;i<2;i++){
 const sx=i?121:331,c=i?black:red,tag='probe'+i;
 socket(sx,367,80,c);socket(486+228*i,190,41,gold,'end'+i);socket(534+132*i,267,42,steel,'short');
 tube([[486+228*i,190,44],[547+106*i,190,50]],4,steel);
 const x=contact===3?534+132*i:contact===2?714-228*i:486+228*i,y=contact===0?264:contact===3?267:190,z=contact?55:12;
 tube([[sx,367,96],[sx+22,425+24*i,74],[x+9,425+24*i,39],[x,y+126,z+61]],5,c);
 tube([[x,y,z],[x,y+50,z+24]],3,steel,tag);tube([[x,y+43,z+22],[x,y+125,z+61]],11,c,tag);
 tube([[x,y+45,z+23],[x,y+54,z+27]],17,c,tag)
 }
 }

 function circuit({board,selected,start}:Snapshot,u:number){
 const {values,short}=solve(board,u);
 block(400,210,4,816,432,9,0x183345);
 const port=(i:number)=>{const {x,y}=board.parts[i>>1];return [x+(i%2?70:-70),y,41]};
 board.parts.forEach(({kind,x,y,r,open},i)=>{
 const tag='part'+i;
 block(x,y,16,174,96,16,selected===i?0x176876:navy,tag);
 print(r?r+' Ω':!i?u+' V':values[i]||kind,x,y-33,49,110,18,'white',tag);
 for(let k=0;k<2;k++){
 const [a,b]=port(i*2+k);socket(a,b,33,start===i*2+k?gold:k?black:red,'port'+(i*2+k))
 }
 if(!i){block(x,y+6,41,94,42,32,black,tag);print('DC',x,y+6,58,65,22,'#79fff8',tag)}
 else if(r){block(x,y+4,38,90,32,26,0xe4cc99,tag);tube([[x-62,y,31],[x+62,y,31]],3,steel,tag)}
 else if(kind==='开关'){
 for(const d of [-1,1])block(x+d*39,y,35,16,23,20,gold,tag);
 tube([[x-40,y,46],[x+36,y,open?93:46]],8,steel,tag);disk(x+32,y,open?99:54,14,12,red,tag)
 }else{disk(x,y+9,42,28,32,black,tag);disk(x,y+9,59,24,3,ivory,tag);print(kind==='电流表'?'A':'V',x,y+9,62,30,21,'#123040',tag)}
 });
 board.wires.forEach(([a,b],i)=>{
 const l=port(a),r=port(b);
 if(a===7&&b===1&&board.parts[3]?.kind==='电流表'){
 tube([l,[l[0]+24,l[1],65],[756,335,57],[625,377,40],[r[0]+20,r[1]+34,56],r],4,short?red:0x86dfa4,'wire'+i);return
 }
 tube([l,[l[0],l[1],70],[(l[0]+r[0])/2,(l[1]+r[1])/2+19,86+i%3*13],[r[0],r[1],70],r],4,short?red:[red,blue,gold,0x86dfa4][i%4],'wire'+i)
 })
 }
 function nodes([u,v,a,b,c,reorder,focus]:number[]){
 block(400,210,12,740,390,24,navy);
 const trace=(i:number,points:number[][])=>tube(points,focus===i?9:5,focus===i?gold:blue,'node'+i);
 const h=reorder?166:90,k=reorder?166:246;
 trace(1,[[97,h,48],[199,h,48]]);trace(2,[[601,k,48],[703,k,48]]);
 trace(0,[[301,h,48],[400,166,48],[499,k,48]]);trace(0,[[400,166,48],[400,259,48]]);trace(3,[[400,307,48],[400,368,48]]);
 for(const [x,y,r] of [[250,h,a],[550,k,b],[400,283,c]]){
 block(x,y,48,108,50,41,0xf1d59d);print(r+' Ω',x,y,70,92,22,'#122333')
 }
 ;[[400,166,'A'],[97,h,u+' V'],[703,k,v+' V'],[400,368,'0 V']].forEach(([x,y,s],i)=>{
 socket(+x,+y,46,focus===i?gold:steel,'node'+i);print(String(s),+x,+y+(i===3?24:-33),38,95,21)
 })
 }
 let particles:T.InstancedMesh|undefined,width=0,speed=0;
 const matrix=new T.Matrix4();
 function conductor([n,S,v,rotation,show,U]:number[]){
 const res=id==='resistivity',h=50*Math.sqrt(S),w=res?160+8*v:465;
 width=w;speed=res?120*Math.tanh(U/([.017,.028,1.1][n]*v*40)):v*90;
 mesh(new T.BoxGeometry(w,h,h),400,210,97,res?[0xed9259,steel,0x9791bc][n]:blue,'',.19);
 for(const d of [-1,1]){
 block(400+d*(w/2+9),210,97,18,h+8,h+8,gold);
 for(const k of [-1,1])tube([[400-w/2,210+d*h/2,97+k*h/2],[400+w/2,210+d*h/2,97+k*h/2]],1.5,blue)
 }
 if(show)mesh(new T.BoxGeometry(3,h+9,h+9),400,210,97,gold,'',.6);
 particles=new T.InstancedMesh(new T.SphereGeometry(4,10,8),new T.MeshBasicMaterial({color:0x95ffff}),Math.max(4,Math.round((res?7:n)*S*6)));
 particles.userData.h=h;particles.frustumCulled=false;lab.add(particles);
 lab.rotation.z=rotation*Math.PI/180;
 print('←   e⁻                         I   →',400,210+h/2+55,97,340,32)
 }
 let animateScene:((t:number)=>void)|undefined;
 function spatial(p:number[]){
 const [b,q,v,d,j,a]=p,pi=Math.PI,{sin,cos,min,max}=Math;
 const sphere=(r:number,c:number)=>mesh(new T.SphereGeometry(r,32,24),400,210,0,c);
 const curve=(fn:(z:number)=>T.Vector3,c:number,r=2,n=150)=>{
 const points=Array.from({length:n+1},(_,i)=>fn(i/n));
 const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),n,r,8,false);
 return mesh(g,400,210,0,c)
 };
 const arrow=(x:number,y:number,z:number,dx:number,dy:number,dz:number,c:number)=>{
 const dir=new T.Vector3(dx,dy,dz),len=dir.length();
 if(len<.001)return;
 const obj=new T.ArrowHelper(dir.normalize(),pt(x,y,z),len,c,18,12);
 obj.line.geometry=obj.line.geometry.clone();obj.cone.geometry=obj.cone.geometry.clone();
 lab.add(obj)
 };
 if(id==='earth-dipole'){
 const globe=sphere(110,0x24679a);
 globe.position.z=120;
 for(let i=-3;i<=3;i++){
 const a=i*pi/8;curve(u=>pt(400+111*cos(a)*cos(2*pi*u),210-111*sin(a),120+111*cos(a)*sin(2*pi*u)),blue,1,64)
 }
 for(let i=0;i<10;i++){
 const l=i*pi/5;
 curve(u=>{const a=.8+u*(pi-1.6),r=216*sin(a)**2;return pt(400+r*sin(a)*cos(l),210-r*cos(a),120+r*sin(a)*sin(l))},gold,1.7,64)
 }
 const z=b*pi/180,x=400+120*cos(z),y=210-120*sin(z);
 arrow(x,y,120,-88*cos(z)*sin(z),32*(3*sin(z)**2-1),0,red);
 sphere(9,ivory).position.copy(pt(x,y,120));print('地理北',400,47,120,100);return
 }
 if(id==='ampere-force'){
 const a=d*pi/180;
 for(let k=0;k<5;k++)arrow(82,65+k*72,50,620,0,0,blue);
 tube([[400-170*cos(a),210+170*sin(a),72],[400+170*cos(a),210-170*sin(a),72]],9,steel);
 arrow(400,210,88,14*q*cos(a),-14*q*sin(a),0,red);
 arrow(400,210,88,0,0,-150*Math.tanh(b*q*v*sin(a)),gold);return
 }
 if(id==='screw-rule'){
 const s=1-2*q;
 if(!b){
 tube([[400,210,-150],[400,210,210]],9,steel);arrow(400,210,45,0,0,180*s,red);
 for(let i=0;i<4;i++)curve(z=>pt(400+v*13*cos(2*pi*z),210+v*13*sin(2*pi*z),-90+i*92),blue)
 }else{
 curve(z=>pt(140+520*z,210+96*cos(24*pi*z),45+96*sin(24*pi*z)),gold,5,320);arrow(400-250*s,210,45,500*s,0,0,blue)
 }
 const bead=sphere(11,ivory);animateScene=t=>bead.position.copy(b?pt(140+520*(t/4),210+96*cos(6*pi*t),45+96*s*sin(6*pi*t)):pt(400+13*v*cos(pi*t),210-s*13*v*sin(pi*t),94));return
 }
 if(id==='lorentz-components'||id==='magnetic-flight'){
 const helix=id==='lorentz-components',w=b*q*(helix?1:(1-2*d)*(1-2*j)),h=d*pi/180,
 r=helix?v*sin(h)/w:v/w,u=helix?v*cos(h):0,T=helix?6:8,scale=min(132/max(.001,Math.abs(r)),300/max(.01,3*u));
 const pos=(t:number)=>helix?pt(400+(t-3)*u*scale,210-r*scale*cos(t*w),30+r*scale*sin(t*w)):pt(400+r*scale*sin(w*t-a*pi/180),210-r*scale*cos(w*t-a*pi/180),50);
 if(helix)arrow(76,210,30,650,0,0,blue);else for(const x of [180,620])arrow(x,210,40-130*(1-2*j),0,0,260*(1-2*j),blue);
 const trajectory=curve(z=>pos(T*z),gold,2,400);
 const bead=sphere(11,red);
 animateScene=t=>{trajectory.geometry.setDrawRange(0,Math.floor(400*t/T)*48);bead.position.copy(pos(t))};return
 }
 const rotor=new T.Group();lab.add(rotor);
 for(const k of [-1,1]){
 block(400+260*k,210,55,94,255,136,k<0?red:navy);
 print(k<0?'N':'S',400+260*k,210,125,60,45)
 }
 arrow(205,210,40,390,0,0,blue);
 const dynamo=id==='ac-dynamo',motor=id==='dc-motor';
 for(let i=-2;i<=2;i++){
 const z=50+i*6;
 const wire=tube([[400,62,z],[400,62,z+134],[400,358,z+134],[400,358,z],[400,358,z-134],[400,62,z-134],[400,62,z]],3,gold);
 rotor.add(wire)
 }
 tube([[400,28,50],[400,392,50]],6,steel);
 rotor.position.z=50;rotor.children.forEach(o=>o.position.z-=50);
 animateScene=t=>{rotor.rotation.y=(motor||dynamo?pi*t:d*pi/180+2*pi*j*t)}
 }

 let current='';
 function update(p:number[],t:number,snapshot?:Snapshot){
 const signature=JSON.stringify([p,snapshot]);
 if(current!==signature){
 current=signature;clear();animateScene=undefined;
 if(snapshot)circuit(snapshot,p[0]);else if(id==='multimeter')meter(p);else if(id==='node-voltage')nodes(p);else if(id==="drift-current"||id==="resistivity")conductor(p);else spatial(p)
 }
 animateScene?.(t);
 if(particles){
 const h=particles.userData.h*.44;
 for(let i=0;i<particles.count;i++)particles.setMatrixAt(i,matrix.makeTranslation(width/2-(i*139.31+t*speed)%width,h*Math.sin(35*i),97+h*Math.sin(i*49)));
 particles.instanceMatrix.needsUpdate=true
 }
 render()
 }
 const pointers=new Map<number,T.Vector2>(),ray=new T.Raycaster();
 let target='',drag=false,pinch=0,origin=new T.Vector2();
 function hit(e:PointerEvent){
 const b=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height),cam);
 const hits=ray.intersectObjects(lab.children,false).map(o=>o.object.userData.tag).filter(Boolean);
 return hits.find(tag=>tag.startsWith('port'))||hits[0]||''
 }
 function gap(){const [a,b]=Array.from(pointers.values());return Math.max(1,a.distanceTo(b))}
 canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);origin=new T.Vector2(e.clientX,e.clientY);pointers.set(e.pointerId,origin.clone());target=hit(e);drag=false;
 if(pointers.size>1){pinch=gap();target='';drag=true}
 };
 canvas.onpointermove=e=>{
 const last=pointers.get(e.pointerId);if(!last)return;
 const dx=e.clientX-last.x,dy=e.clientY-last.y;last.set(e.clientX,e.clientY);
 if(pointers.size>1){
 const delta=new T.Vector3(-dx,dy,0).applyQuaternion(cam.quaternion);
 shift.addScaledVector(delta,.325*distance/canvas.clientHeight).clampLength(0,400);
 zoom(pinch/gap());pinch=gap();return}
 if(last.distanceTo(origin)>5)drag=true;
 if(!drag)return;
 if(target.startsWith('probe')||target.startsWith('part')){
 hit(e);const pos=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-46),new T.Vector3());
 if(pos&&target.startsWith('part'))command('move'+target.slice(4),400+pos.x,210-pos.y);
 if(pos&&target.startsWith('probe')){
 const m=lab.children.find(o=>o.userData.tag===target) as T.Mesh;
 const tip=new T.Vector3().fromBufferAttribute(m.geometry.attributes.position,0);
 lab.children.filter(o=>o.userData.tag===target).forEach(o=>o.position.copy(pos).sub(tip));render()
 }
 }else{yaw-=dx*.009;pitch=T.MathUtils.clamp(pitch+dy*.008,-1.32,1.32);camera()}
 };
 canvas.onpointerup=e=>{
 pointers.delete(e.pointerId);
 if(target.startsWith('probe')){
 lab.children.filter(o=>o.userData.tag===target).forEach(o=>o.userData.tag='');const end=hit(e);command(target,end==='short'?3:end==='end0'||end==='end1'?end.slice(-1)===target.slice(-1)?1:2:0,0)
 }else if(!drag&&target)command(target,0,0);
 if(target.startsWith('part')&&drag)command('finish',0,0);
 target='';current='';updateAfter()
 };
 let updateAfter=()=>{};
 canvas.onpointercancel=()=>{pointers.clear();target='';current='';command('finish',0,0);updateAfter()};
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))};
 camera();
 return {render,update(p:number[],t:number,s?:Snapshot){updateAfter=()=>update(p,t,s);updateAfter()},
 reset(){shift.set(0,0,0);pitch=.38;yaw=-.12;distance=950;camera()},zoom,
 dispose(){resize.disconnect();clear();base.geometry.dispose();base.material.dispose();key.shadow.dispose();gpu.dispose();gpu.forceContextLoss()}}
}
