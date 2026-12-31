import {magnetic,induction,ac,optics,thermal} from './topics';
import {editor} from './electric';
import {energy,momentum,waves,fields,circuits} from './extra';
import { curves,gravityLessons,duration } from './curves';
import {forces,laws,fmt,type Lesson} from './forces';
import type {Experiment} from './index';
import './motion.css';

const defaults=(item:Lesson)=>item[3].map(c=>c[4]);
const picture=(svg:string)=>`<svg viewBox="0 0 800 420" aria-hidden="true">${svg}</svg>`;
export function forcePreview(id:string){
  const item=[...forces,...laws,...curves,...gravityLessons,...energy,...momentum,...waves,...fields,...circuits,...magnetic,...induction,...ac,...optics,...thermal].find(l=>l[0]===id);
  if(!item)return '';
  return `<div class="motion-preview">${picture(item[4](defaults(item),(duration(item,defaults(item))??0)*.36)[0])}</div>`;
}
function mount(root:HTMLElement,item:Lesson,next:Lesson,chapter:string){
 const [,name,hint,fields,scene]=item;
 let T=duration(item,defaults(item));
 let p=defaults(item),t=0,frame=0,last=0,running=false;
 root.innerHTML=`<div class="motion-lab"><section class="experiment-panel">
 <div class="mo-bar"><h2>${T?'运动演示':'实验示意'}</h2>
 ${T?'<button class="primary-button" id="fa-play">开始实验</button><button class="quiet-button" id="fa-start">回起点</button><select aria-label="倍速" id="fa-speed"><option value=".25">0.25 ×</option><option value=".5">0.5 ×</option><option selected value="1">1 ×</option><option value="2">2 ×</option></select>':''}
 <button class="quiet-button" id="fa-full">全屏</button></div>
 <div id="mo-stage" role="img" aria-label="${name}"></div>
 ${T?'<div class="mo-time"><input id="fa-progress" aria-label="实验进度" type="range" min="0" max="10000"><output id="fa-now"></output></div>':''}
 <div id="mo-data"></div><p class="mo-tip">${hint}</p></section>
 <aside class="mo-side"><h2>实验参数</h2>
 ${fields.map(([key,min,max,step,val,choices],j)=>{
   const attrs=`min="${min}" max="${max}" step="${step}" value="${val}"`;
   return `<div class="mo-input"><label for="fa-${j}">${key}</label>${choices?
    `<select id="fa-${j}">${choices.map((o,k)=>`<option value="${k}">${o}</option>`).join('')}</select>`:
    `<input type="number" inputmode="decimal" aria-label="${key}数值" ${attrs}><input id="fa-${j}" type="range" ${attrs}>`}</div>`;
 }).join('')}
 <button id="mo-default" class="quiet-button">恢复默认设置</button></aside></div>
 <nav class="mo-next"><a href="#/category/${chapter}">返回章节目录</a><a href="#/experiment/${next[0]}">下一实验 · ${next[1]} →</a></nav>`;
 const el=(id:string)=>root.querySelector<HTMLInputElement>('#'+id)!;
 const lab=root.querySelector<HTMLElement>('.motion-lab')!;

 const id=item[0],board=id==='circuit-lab'?editor():null;
 if(board){
 const tools=document.createElement('div');
 tools.className='tools';
 for(const key of ['串联','并联','＋电阻','＋开关','＋电流表','＋电压表','删除','撤销','重做','清空']){
 const b=document.createElement('button');b.textContent=key;b.onclick=()=>{board.command(key,p);configure()};tools.append(b)
 }
 el('mo-stage').before(tools)
 }
 const stage=el('mo-stage');
 let view:ReturnType<typeof import('./bench').bench>|undefined,closed=false,moving=false;
 const spatial=['earth-dipole','ampere-force','screw-rule','lorentz-components','magnetic-flight','dc-motor','flux-change','ac-dynamo'].includes(id);
 if(chapter==='circuits'||spatial){
 const bar=document.createElement('div');bar.className='tools';
 bar.innerHTML='<button class="active">二维示意图</button><button>三维实物</button><button hidden>放大</button><button hidden>缩小</button><button hidden>复位视角</button>';
 const note=document.createElement('p');note.style.cssText='font-size:14px;margin:6px 0';
 stage.before(bar,note);

 const [flat,space,plus,minus,home]=Array.from(bar.querySelectorAll('button'));
 const host=document.createElement('div');stage.after(host);
 if(spatial)space.textContent='三维观察';
 function mode(on:boolean){
 stage.hidden=on;host.hidden=!on;
 flat.classList.toggle('active',!on);space.classList.toggle('active',on);
 for(const b of [plus,minus,home])b.hidden=!on;
 note.textContent=on?'拖动空白处旋转 · 双指缩放和平移 · '+(board?'点接线柱连线，拖动元件':id==='multimeter'?'点旋钮换挡，拖动表笔接入':id==='node-voltage'?'点选接线柱追踪节点':spatial?'转动视角观察空间关系':'播放观察电子漂移'):'';
 draw()
 }
 flat.onclick=()=>{view?.dispose();view=undefined;host.replaceChildren();mode(false)};
 space.onclick=async()=>{
 if(view)return;
 space.disabled=flat.disabled=true;note.textContent='正在加载三维器材…';
 try{
 const {bench}=await import('./bench');if(closed)return;
 const canvas=document.createElement('canvas');canvas.setAttribute('aria-label',name+'三维实物');canvas.style.cssText='display:block;width:100%;aspect-ratio:1.56;height:auto;touch-action:none;background:radial-gradient(#214861,#081423);border-radius:10px';
 host.replaceChildren(canvas);
 view=bench(canvas,id,(key,x,y)=>{
 if(key.startsWith('move')){board?.move(+key.slice(4),x,y,!moving);moving=true;draw();return}
 moving=false;
 if(key==='finish')return;
 if(board)board.command(key,p);
 if(key.startsWith('node'))p[6]=+key.slice(4);
 if(key.startsWith('probe'))p[4]=x;
 if(key==='dialNext'){p[2]=(p[2]+1)%3;p[4]=0}
 configure()
 });
 mode(true)
 }catch(err){console.warn(err);flat.click();note.textContent='三维视图暂不可用，请检查浏览器 WebGL 支持。二维实验可继续使用。'}
 finally{space.disabled=flat.disabled=false}
 };
 plus.onclick=()=>view?.zoom(.8);minus.onclick=()=>view?.zoom(1.25);home.onclick=()=>view?.reset()
 }

 if(['magnetism','induction','ac','optics','thermal'].includes(chapter)&&id!=='convex-lens'){
 const tools=document.createElement('div');tools.className='tools';
 const save=(blob:Blob,ext:string)=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 };
 const data=document.createElement('button');data.textContent='导出数据 CSV';
 data.onclick=()=>{
 const row=(a:(string|number)[])=>a.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',');
 const rows=[row(['参数','设定值']),...fields.map((f,i)=>row([f[0],f[5]?.[p[i]]??p[i]])),''];
 for(let j=0;j<=(T?100:0);j++){
 const time=(T??0)*j/100,values=scene(p,time)[1];
 if(!j)rows.push(row(['演示时间 (s)',...Object.keys(values)]));
 rows.push(row([time,...Object.values(values)]))
 }
 save(new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}),'csv')
 };
 const photo=document.createElement('button');photo.textContent='保存画面 PNG';
 photo.onclick=async()=>{
 const cv=document.createElement('canvas');cv.width=1600;cv.height=840;const ctx=cv.getContext('2d')!;
 ctx.fillStyle='#081523';ctx.fillRect(0,0,1600,840);
 if(view){
 const source=root.querySelector('canvas')!;view.render();const w=840*source.width/source.height;
 ctx.drawImage(source,(1600-w)/2,0,w,840)
 }else{
 const img=new Image(),svg=stage.querySelector('svg')!.cloneNode(true) as SVGElement;
 svg.setAttribute('width','800');svg.setAttribute('height','420');svg.setAttribute('style','font:17px sans-serif');
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
 await img.decode();ctx.drawImage(img,0,0,1600,840)
 }
 cv.toBlob(blob=>{if(blob)save(blob,'png')})
 };
 tools.append(photo,data);el('mo-data').after(tools)
 }

 let drag='',ox=0,oy=0,moved=false;
 stage.onpointerdown=e=>{
 if(['young-slits','slit-diffraction','molecular-force'].includes(id)){
 stage.setPointerCapture(e.pointerId);drag='measure';measure(e);return
 }
 const a=(e.target as Element).closest('[data-action]')?.getAttribute('data-action');
 if(!a)return;
 stage.setPointerCapture(e.pointerId);drag=a;ox=e.clientX;oy=e.clientY;moved=false
 };
 function measure(e:PointerEvent){
 const x=new DOMPoint(e.clientX,e.clientY).matrixTransform(stage.querySelector('svg')!.getScreenCTM()!.inverse()).x;
 const i=id==='molecular-force'?0:3,[,lo,hi,step]=fields[i];
 const value=i===0?.85+1.15*(x-65)/670:(x-400)/35;
 p[i]=+Math.max(lo,Math.min(hi,Math.round(value/step)*step)).toFixed(3);configure()
 }
 stage.onpointermove=e=>{
 if(drag==='measure'){measure(e);return}
 if(drag.startsWith('probe')){
 const probe=stage.querySelector('[data-action="'+drag+'"]')!;
 const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(stage.querySelector('svg')!.getScreenCTM()!.inverse());
 probe.innerHTML='<path d="M'+pt.x+' '+pt.y+'v75" stroke="'+(drag==='probe0'?'#fb6464':'#9ab8cd')+'" stroke-width="13"/>';
 return
 }
 if(!board||!drag.startsWith('part')||Math.hypot(e.clientX-ox,e.clientY-oy)<5&&!moved)return;
 const pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(stage.querySelector('svg')!.getScreenCTM()!.inverse());
 board.move(+drag.slice(4),pos.x,pos.y,!moved);moved=true;draw()
 };
 stage.onpointercancel=()=>{drag='';draw()};
 stage.onpointerup=e=>{
 if(!drag)return;
 if(drag.startsWith('probe')){
 const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(stage.querySelector('svg')!.getScreenCTM()!.inverse());
 const red=drag==='probe0';
 p[4]=Math.abs(pt.y-171)>64?0:Math.abs(pt.x-470)<66?(red?1:2):Math.abs(pt.x-734)<66?(red?2:1):0;
 }
 if(drag.startsWith('dial')){p[2]=drag==='dialNext'?(p[2]+1)%3:+drag.slice(4);p[4]=0}
 if(!moved){
 if(board)board.command(drag,p);
 if(drag.startsWith('node'))p[6]=+drag.slice(4);
 configure()}
 drag=''
 };

 function draw(){
   const [svg,data]=board?board.render(p[0]):scene(p,t);
   if(item[0]==='gravity-orbit'){
     for(const j of [0,1,4,5])el('fa-'+j).parentElement!.style.display=(j<2?p[3]<2:p[3]===2)?'':'none';
   }
   if(item[0]==='connected')el('fa-3').parentElement!.style.display=p[2]?'none':'';
   if(item[0]==='equal-time')el('fa-1').parentElement!.style.display=p[2]?'none':'';
   if(id==='lorentz-components'){
     const btns=root.querySelectorAll<HTMLButtonElement>('.tools button');
     btns[1].hidden=!!p[5];if(p[5]&&view)btns[0].click()
   }
   view?.update(p,t,board?.snapshot());
   const needle=id==='multimeter'?stage.querySelector('path[stroke="#c53325"]'):null;
   const lastD=needle?.getAttribute('d');
   el('mo-stage').innerHTML=picture(svg);
   const hand=stage.querySelector('path[stroke="#c53325"]');
   if(hand&&lastD&&lastD!==hand.getAttribute('d')){
     const anim=document.createElementNS('http://www.w3.org/2000/svg','animate');
     anim.setAttribute('attributeName','d');anim.setAttribute('from',lastD);anim.setAttribute('to',hand.getAttribute('d')!);anim.setAttribute('dur','0.32s');hand.append(anim);anim.beginElement()
   }
   el('mo-data').innerHTML=Object.entries(data).map(([key,value])=>`<div>${key}<strong>${typeof value==='number'?fmt(value):value}</strong></div>`).join('');
   if(T){
     el('fa-play').textContent=running?'暂停':t>=T?'重播':t?'继续':'开始实验';
     el('fa-now').textContent=fmt(t)+' / '+fmt(T)+' s';
     el('fa-progress').value=String(10000*t/T);
   }
 }
 function stop(){cancelAnimationFrame(frame);running=false}
 function seek(time:number){stop();t=time;draw()}
 function configure(){
   T=duration(item,p);
   root.querySelectorAll('.mo-input').forEach((group,i)=>group.querySelectorAll<HTMLInputElement>('input,select').forEach(c=>c.value=String(p[i])));
   seek(0);
 }
 root.querySelectorAll('.mo-input').forEach((group,i)=>group.querySelectorAll<HTMLInputElement>('input,select').forEach(c=>{
   c.addEventListener(c.type==='number'?'change':'input',()=>{
     const [,min,max,step]=fields[i];
     if(c.value!=='')p[i]=+Math.max(min,Math.min(max,min+Math.round((+c.value-min)/step)*step)).toFixed(5);
     if(board&&i===1)board.change(p[1]);
     configure();
   });
 }));
 if(T){
   const tick=(now:number)=>{
     t=Math.min(T!,t+Math.min(.1,(now-last)/1000)*Number(el('fa-speed').value));last=now;
     if(t>=T!)stop();else frame=requestAnimationFrame(tick);
     draw();
   };
   el('fa-play').onclick=()=>{
     if(running)stop();
     else{if(t>=T!)t=0;running=true;last=performance.now();frame=requestAnimationFrame(tick)}
     draw();
   };
   el('fa-progress').oninput=()=>seek(T!*el('fa-progress').valueAsNumber/10000);
   el('fa-start').onclick=()=>seek(0);
 }
 const full=()=>{el('fa-full').textContent=document.fullscreenElement?'退出全屏':'全屏'};
 el('fa-full').hidden=!document.fullscreenEnabled;
 el('fa-full').onclick=()=>{if(document.fullscreenElement)void document.exitFullscreen();else void lab.requestFullscreen()};
 document.addEventListener('fullscreenchange',full);
 el('mo-default').onclick=()=>{board?.reset();p=defaults(item);if(T)el('fa-speed').value='1';configure()};
 configure();
 return ()=>{closed=true;view?.dispose();stop();document.removeEventListener('fullscreenchange',full)};
}
function models(list:Lesson[],category:Experiment['category'],chapter:string):Experiment[]{
 return list.map((l,i)=>({
   id:l[0],name:l[1],category,description:l[2],mount:root=>mount(root,l,list[(i+1)%list.length],chapter),
   assumptions:['magnetism','induction','ac','optics','thermal'].includes(chapter)?'教学示意 · 尺寸与动画速度可缩放，实际量以参数和读数为准':category==='电路'?'直流电学 · 理想化教学模型 · 动画速度与尺寸为示意':category==='天体运动'?'理想模型 · 动画时间已压缩 · 箭头和偏角为示意': '二维教学模型 · g = 9.8 m/s² · 尺寸与箭头长度为示意，以数值为准',
   instructions:[l[2],'可拖动滑块或输入数值。改变参数后，图形与读数同步更新。',l[5]?'可暂停、慢放或拖动进度条。调参后从初始状态重新演示。':'本实验按当前参数直接计算，调整参数即可比较不同状态。']
 }));
}
export const forceModels=[...models(forces,'受力分析','mechanics'),...models(laws,'牛顿定律','newtons-second-law')];

export const curveModels=[...models(curves,'曲线运动','curved-motion'),...models(gravityLessons,'天体运动','celestial-motion')];

export const extraModels=[...models(energy,'功能关系','work-energy'),...models(momentum,'动量','momentum'),...models(waves,'波','waves'),...models(fields,'电场','electric-field'),...models(circuits,'电路','circuits'),
 ...models(magnetic,'磁场','magnetism'),...models(induction,'电磁感应','induction'),...models(ac,'交流电','ac'),...models(optics,'光学','optics'),...models(thermal,'热学','thermal')];
