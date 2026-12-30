import {energy,momentum,waves,fields,circuits} from './extra';
import { curves,gravityLessons,duration } from './curves';
import {forces,laws,fmt,type Lesson} from './forces';
import type {Experiment} from './index';
import './motion.css';

const defaults=(item:Lesson)=>item[3].map(c=>c[4]);
const picture=(svg:string)=>`<svg viewBox="0 0 800 420" aria-hidden="true">${svg}</svg>`;
export function forcePreview(id:string){
  const item=[...forces,...laws,...curves,...gravityLessons,...energy,...momentum,...waves,...fields,...circuits].find(l=>l[0]===id);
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
 function draw(){
   const [svg,data]=scene(p,t);
   if(item[0]==='gravity-orbit'){
     for(const j of [0,1,4,5])el('fa-'+j).parentElement!.style.display=(j<2?p[3]<2:p[3]===2)?'':'none';
   }
   if(item[0]==='connected')el('fa-3').parentElement!.style.display=p[2]?'none':'';
   if(item[0]==='equal-time')el('fa-1').parentElement!.style.display=p[2]?'none':'';
   el('mo-stage').innerHTML=picture(svg);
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
 el('mo-default').onclick=()=>{p=defaults(item);if(T)el('fa-speed').value='1';configure()};
 configure();
 return ()=>{stop();document.removeEventListener('fullscreenchange',full)};
}
function models(list:Lesson[],category:Experiment['category'],chapter:string):Experiment[]{
 return list.map((l,i)=>({
   id:l[0],name:l[1],category,description:l[2],mount:root=>mount(root,l,list[(i+1)%list.length],chapter),
   assumptions:category==='天体运动'?'理想模型 · 动画时间已压缩 · 箭头和偏角为示意': '二维教学模型 · g = 9.8 m/s² · 尺寸与箭头长度为示意，以数值为准',
   instructions:[l[2],'可拖动滑块或输入数值。改变参数后，图形与读数同步更新。',l[5]?'可暂停、慢放或拖动进度条。调参后从初始状态重新演示。':'本实验按当前参数直接计算，调整参数即可比较不同状态。']
 }));
}
export const forceModels=[...models(forces,'受力分析','mechanics'),...models(laws,'牛顿定律','newtons-second-law')];

export const curveModels=[...models(curves,'曲线运动','curved-motion'),...models(gravityLessons,'天体运动','celestial-motion')];

export const extraModels=[...models(energy,'功能关系','work-energy'),...models(momentum,'动量','momentum'),...models(waves,'波','waves'),...models(fields,'电场','electric-field'),...models(circuits,'电路','circuits')];
