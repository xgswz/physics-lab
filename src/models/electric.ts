import {type Lesson,type Field,choice,repeat,fmt} from './forces.ts';
const f=(n:string,a:number,b:number,v:number,d=1):Field=>[n,a,b,d,v];
const cyan='#5de5fa',gold='#ffcc71',white='#d9f4ff';
const path=(d:string,c=cyan,w=2,fill='none')=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="${fill}" stroke-linejoin="round"/>`;
const dot=(x:number,y:number,r=6,c=cyan)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const label=(x:number,y:number,s:string|number,d=false)=>`<text x="${x}" y="${y}" text-anchor="middle" class="${d?'dark':''}">${s}</text>`;
const action=(id:string,s:string)=>`<g data-action="${id}">${s}</g>`;
const V=f('电源 (V)',1,24,6),R=f('选中电阻 (Ω)',1,100,3);
type Part={kind:string,x:number,y:number,r:number,open?:boolean};
export type Board={parts:Part[],wires:number[][]};
function preset(j=0):Board{
 const parts:Part[]=[{kind:'电源',x:180,y:323,r:0},{kind:'开关',x:170,y:100,r:0},{kind:'电阻',x:395,y:100,r:3},{kind:'电流表',x:638,y:100,r:0}];
 const wires=[[0,2],[3,4],[5,6],[7,1]];
 if(j===1){parts.push({kind:'电阻',x:395,y:222,r:6});wires.push([4,8],[5,9])}
 if(j===2)return {parts:parts.slice(0,1),wires:[]};
 return {parts,wires};
}
// Merge ideal connections before solving the nodal conductance equations.
export function solve({parts,wires}:Board,u:number){
 const roots=Array.from({length:parts.length*2},(_,i)=>i);
 const find=(i:number):number=>roots[i]===i?i:find(roots[i]);
 const join=(a:number,b:number)=>roots[find(a)]=find(b);
 wires.forEach(([a,b])=>join(a,b));
 parts.forEach((p,i)=>{if(i&&!p.open&&!p.r&&p.kind!=='电压表')join(i*2,i*2+1)});
 const a=find(0),b=find(1),nodes=[...new Set(roots.map((_,i)=>find(i)))];
 const edges=parts.map((p,i)=>[find(i*2),find(i*2+1),p.r]);
 const seen=new Set([a,b]);
 for(const _ of nodes)for(const [x,y,r] of edges)if(r&&(seen.has(x)||seen.has(y))){seen.add(x);seen.add(y)}
 const free=nodes.filter(x=>seen.has(x)&&x!==a&&x!==b);
 const matrix=free.map(x=>{
 const row=Array(free.length+1).fill(0);
 for(const [l,h,r] of edges)if(r&&(l===x||h===x)){
 const y=l===x?h:l;row[free.indexOf(x)]+=1/r;
 if(y===a)row[free.length]+=u/r;else if(y!==b)row[free.indexOf(y)]-=1/r;
 }return row});
 matrix.forEach((row,i)=>{
 const d=row[i];row.forEach((_,k)=>row[k]/=d);
 matrix.forEach((other,j)=>{if(j!==i){const q=other[i];row.forEach((v,k)=>other[k]-=v*q)}})
 });
 const potential=(x:number)=>x===a?u:x===b?0:matrix[free.indexOf(x)]?.[free.length]??0;
 const volts=edges.map(([x,y])=>potential(x)-potential(y));
 const total=edges.reduce((s,[x,y,r],i)=>s+(r?(x===a?1:y===a?-1:0)*volts[i]/r:0),0);
 const values=parts.map((p,i)=>{
 if(p.kind==='电压表')return seen.has(edges[i][0])&&seen.has(edges[i][1])?fmt(volts[i])+' V':'浮空';
 if(p.kind!=='电流表')return '';
 const links=wires.slice();
 parts.forEach((o,j)=>{if(j&&j!==i&&!o.r&&!o.open&&o.kind!=='电压表')links.push([2*j,2*j+1])});
 const wiresOnly=new Set([2*i]);
 for(const _ of roots)for(const [x,y] of links)if(wiresOnly.has(x)||wiresOnly.has(y)){wiresOnly.add(x);wiresOnly.add(y)}
 if(wiresOnly.has(2*i+1))return '旁路';
 let sum=0;
 for(const k of wiresOnly){const j=Math.floor(k/2);if(j===i)continue;

 sum+=(k%2?-1:1)*(j?parts[j].r?-volts[j]/parts[j].r:0:total)}
 return fmt(sum)+' A';
 });
 return {total,values,short:a===b,volts};
}
const port=(b:Board,i:number)=>[b.parts[i>>1].x+(i%2?70:-70),b.parts[i>>1].y];
function diagram(board:Board,u:number,selected:number,start:number,msg:string){
 const {total,values,short,volts}=solve(board,u);
 let svg=label(400,28,msg||'拖动元件 · 依次点两个接线柱连线 · 点开关通断');
 board.wires.forEach(([i,j],k)=>{
 const [x,y]=port(board,i),[X,Y]=port(board,j);
 const d=i===7&&j===1?`M${x} ${y}H750V${Y}H${X}`:`M${x} ${y}H${X}V${Y}`;
 svg+=action('wire'+k,path(d,short?'#ff7868':cyan)+path(d,'transparent',16))
 });
 board.parts.forEach(({kind,x,y,r,open},i)=>{
 const c=selected===i?gold:white;
 const icon=!i?path('M-14 -32V32 M12 -15V15',c,5)+label(-32,-15,'+'):r?path('M-37 -14H37V14H-37Z',c,3,'#142f45'):kind==='开关'?dot(-30,0)+dot(30,0)+path('M-30 0L30 '+(open?-30:0),gold,4):dot(0,0,27,c)+dot(0,0,24,'#13243a')+label(0,6,kind==='电流表'?'A':'V');
 const w=!i?14:r?37:kind==='开关'?30:26;
 svg+=`<g transform="translate(${x} ${y})">`+action('part'+i,path(`M-70 0H-${w}M${w} 0H70`,c)+icon+label(0,-39,r?kind+' '+r+' Ω':!i?u+' V':kind)+label(0,52,short?'':r?fmt(volts[i]/r)+' A':values[i])+path('M-55 -53H55V50H-55Z','transparent',1,'transparent'))+repeat(2,j=>action('port'+(2*i+j),dot(j?70:-70,0,23,'transparent')+dot(j?70:-70,0,9,start===2*i+j?gold:cyan)+dot(j?70:-70,0,5,'#082334')) )+'</g>'
 });
 return [svg,{'回路':short?'短路，请断开':total>1e-9?'通路':'断路','总电流':short?'—':fmt(total)+' A','等效电阻':short?'0 Ω':total>1e-9?fmt(u/total)+' Ω':'∞','电源功率':short?'—':fmt(total*u)+' W'}] as ReturnType<Lesson[4]>
}
export function editor(){
 let board=preset(),selected=2,start=-1,msg='',next=0;
 const past:string[]=[],future:string[]=[];
 const save=()=>{past.push(JSON.stringify(board));future.length=0};
 function command(id:string,p:number[]){
 const i=Number(id.replace(/\D/g,''));
 msg='';
 if(id.startsWith('port')){
 if(start<0){start=i;msg='请选择另一接线柱';return}
 if(start!==i&&!board.wires.some(w=>w.includes(start)&&w.includes(i))){save();board.wires.push([start,i])}
 start=-1;return
 }
 start=-1;
 if(id.startsWith('wire')){save();board.wires.splice(i,1)}
 if(id.startsWith('part')){
 selected=i;const obj=board.parts[i];
 if(obj.kind==='开关'){save();obj.open=!obj.open}
 }
 if(id==='撤销'||id==='重做'){
 const [a,b]=id==='撤销'?[past,future]:[future,past];
 if(a.length){b.push(JSON.stringify(board));board=JSON.parse(a.pop()!);selected=0}
 }
 if(id==='删除'&&selected){
 save();board.parts.splice(selected,1);
 board.wires=board.wires.filter(w=>w.every(k=>(k>>1)!==selected)).map(w=>w.map(k=>k>2*selected?k-2:k));selected=0
 }
 if(id.startsWith('＋')){
 if(board.parts.length>=14){msg='画布已满';return}
 save();selected=board.parts.length;
 board.parts.push({kind:id.slice(1),x:590-180*(next++%3),y:217,r:id==='＋电阻'?p[1]:0})
 }
 if(['串联','并联','清空'].includes(id)){save();board=preset(['串联','并联','清空'].indexOf(id));selected=id==='清空'?0:2}
 if(board.parts[selected].r)p[1]=board.parts[selected].r;
 }
 return {snapshot:()=>({board,selected,start,msg}),command,reset(){board=preset();selected=2;start=-1;msg='';past.length=future.length=0},
 change(r:number){if(board.parts[selected].r){save();board.parts[selected].r=r}},
 move(i:number,x:number,y:number,first:boolean){if(first)save();Object.assign(board.parts[i],{x:Math.max(85,Math.min(715,x)),y:Math.max(86,Math.min(360,y))})},
 render:(u:number)=>diagram(board,u,selected,start,msg)};
}

const angle=(v:number)=>2.65-v*2.16;
export function gauge([u,r,j,h,contact,zero,trim,age]:number[]){
 const limit=[[2.5,10,50],[.1,1,5],[1,10,100]][j][h],unit=['V','A','Ω'][j];
 const value=j===0?u:j===1?u/r:r;
 const raw=contact===0?0:j===2?age/100*trim/100/(1+(contact===3?0:r)/(20*limit)):contact===3?0:value/limit*(contact===2?-1:1);
 const fraction=Math.max(-.04,Math.min(1.04,raw+zero/100));
 return {limit,unit,value,raw,fraction}
}
function meter(p:number[]):ReturnType<Lesson[4]>{
 const [u,r,j,h,contact]=p;
 const {limit,unit,value,raw,fraction}=gauge(p);
 const xy=(z:number,R:number)=>[212+R*Math.cos(angle(z)),209-R*Math.sin(angle(z))];
 const pos=(z:number,R:number)=>xy(z,R).join(' ');
 let svg='<g class="meter-art"></g>'+path('M29 14H396V402H29Z','#51677a',5,'#263848')+path('M43 27H382V221H43Z','#111e28',5,'#fff9e4');
 svg+=repeat(51,i=>path('M'+pos(i/50,151)+'L'+pos(i/50,i%5?145:137),'#294353',1.4));
 svg+=repeat(11,i=>{const [x,y]=xy(i/10,122);return label(x,y,fmt(i*limit/10),true)});
 svg+= [0,5,10,20,50,100,500,Infinity].map(n=>{const q=20/(20+n),[x,y]=xy(q,164);return path('M'+pos(q,153)+'L'+pos(q,158),'#13766d')+label(x,y,n===Infinity?'∞':n,true)}).join('');
 svg+=label(212,166,j===2?'Ω × '+limit:'DC '+unit,true)+path('M212 209L'+pos(fraction,157),'#c53325',3)+dot(212,209,10,'#263848');
 svg+=label(212,250,'QL   /   ANALOG   47')+dot(212,327,54,'#101f2a')+dot(212,327,47,'#435566')+path('M212 327l'+[[-30,-22],[0,-37],[30,-22]][j].join(' '),gold,6)+repeat(3,k=>action('dial'+k,dot(112+100*k,k===1?267:300,22,'transparent')+label(112+100*k,k===1?272:305,['V','A','Ω'][k])));
 svg+=label(602,63,j===0?'直流电源 · '+u+' V':j===1?'串联测量 · '+r+' Ω':'独立电阻 · '+r+' Ω');
 svg+=path('M470 171H734',white,4)+(j===0?path('M538 135H669V206H538Z',gold,3,'#644928')+label(603,178,u+' V'):path('M539 153H667V189H539Z',gold,3,'#1b3742')+label(603,177,r+' Ω'));
 svg+=label(470,138,'+')+label(734,138,'−');
 for(let i=0;i<2;i++){
 const x=contact===3?590+24*i:contact===2?734-264*i:470+264*i,y=contact===0?260:contact===3?235:171,c=i?'#879db4':'#fc655f';
 svg+=dot(470+264*i,171,11,gold)+path(`M${335-220*i} 365C${420-300*i} 451 ${x} 417 ${x} ${y+80}`,c,5)+dot(335-220*i,365,13,c)+path(`M${x} ${y}v35`,white,4)+path(`M${x} ${y+30}v65`,c,17)
 }
 svg+=action('dialNext',dot(212,327,48,'transparent'))+label(597,105,'拖一支表笔到任一端，另一支自动接入');
 for(let i=0;i<2;i++){
 const x=contact===3?590+24*i:contact===2?734-264*i:470+264*i,y=contact===0?260:contact===3?235:171;
 svg+=action('probe'+i,path('M'+x+' '+y+'v100','transparent',40))
 }
 const reading=j===2?fraction<=0?'∞':fmt(Math.max(0,20*limit*(1/fraction-1)))+' Ω':fmt(limit*fraction)+' '+unit;
 return [svg,{'表笔':['断开','正接','反接','短接'][contact],'表盘示值':raw>1?'超量程':raw<0?'反偏':reading,'挡位':j===2?'×'+limit:limit+' '+unit,'目标值':value.toFixed(2)+' '+unit}]
}
function conductor([n,S,v,rotation,show,U]:number[],t:number,res=false):ReturnType<Lesson[4]>{
 const a=rotation*Math.PI/180,h=26*Math.sqrt(S),w=res?160+7*v:430;
 const point=(x:number,y:number,z:number)=>[400+Math.cos(a)*x+Math.sin(a)*z,205+y*.94+.34*(Math.cos(a)*z-Math.sin(a)*x)];
 const pp=(x:number,y:number,z:number)=>point(x*w/2,y*h,z*h).join(' ');
 const rho=[.017,.028,1.1][n],r=rho*v/S;
 let svg=label(400,35,res?'R = ρ L / S':'I = n e S v    ·    电子漂移 ←');
 for(const x of [-1,1])svg+=path('M'+[pp(x,-1,-1),pp(x,1,-1),pp(x,1,1),pp(x,-1,1)].join('L')+'Z',cyan,2,'#37ddff30');
 for(const z of [-1,1])for(const y of [-1,1])svg+=path('M'+pp(-1,y,z)+'L'+pp(1,y,z),cyan);
 const speed=res?120*Math.tanh(U/(r*S*40)):v*90;
 svg+=repeat(Math.round((res?7:n)*S*5),i=>{
 const [x,y]=point(w/2-((i*137.31+t*speed)%w),Math.sin(17*i)*h*.88,Math.sin(81*i)*h*.85);
 return dot(x,y,2.8,'#9beeff')
 });
 if(show)svg+=path('M'+[pp(0,-1,-1),pp(0,1,-1),pp(0,1,1),pp(0,-1,1)].join('L')+'Z',gold,2,'#ffb54a44');
 svg+=label(400,394,'截面积 '+S+' mm²   ·   '+(res?'长度 '+v+' m':'漂移速率 '+v+' mm/s'));
 return res?[svg,{'ρ (Ω·mm²/m)':rho,'电阻 (Ω)':r,'电流 (A)':U/r}]:[svg,{'电流 (A)':1.602*n*S*v,'电流密度 (A/mm²)':1.602*n*v,'通过电荷 (C)':1.602*n*S*v*t}]
}
const turn=f('观察角度 (°)',-45,45,23),slice=choice('截面','隐藏','显示');
export const circuits:Lesson[]=[
 ['drift-current','电流的微观表达式','旋转导体，显示截面，观察电子的定向移动与通过截面的电荷量。',[f('数密度 (10²⁸/m³)',1,10,8),f('横截面积 (mm²)',1,10,3),f('漂移速率 (mm/s)',.1,2,.4,.1),turn,slice],(p,t)=>conductor(p,t),8],
 ['resistivity','电阻定律与微观导电','一次只改变一个变量，比较电阻率、长度和截面积对电流的影响。粒子运动为示意。',[choice('材料','铜','铝','镍铬合金'),f('横截面积 (mm²)',.1,5,1,.1),f('长度 (m)',1,50,20),turn,slice,V],(p,t)=>conductor(p,t,true),8],
 ['circuit-lab','电路实验室','点接线柱两两连线，点导线拆线，拖动器材。选中电阻后可调阻值。仅模拟单电源直流电路与理想电表。',[V,R],([u])=>diagram(preset(),u,2,-1,'')],
 ['node-voltage','复杂电路等效与节点法','点选节点追踪等势导线，切换重绘图。取左右流入、下方流出为正。',[f('左端 (V)',0,20,12),f('右端 (V)',0,20,5),f('R₁ (Ω)',1,100,20),f('R₂ (Ω)',1,100,30),f('R₃ (Ω)',1,100,10),choice('重绘','折线布线','等效星形'),choice('追踪','节点 A','左端','右端','地')],([u,v,a,b,c,j,k])=>{
 const w=(u/a+v/b)/(1/a+1/b+1/c);
 const branch=(i:number,d:string)=>action('node'+i,path(d,i===k?gold:cyan,i===k?5:2)+path(d,'transparent',24));
 const res=(x:number,y:number,r:number)=>path(`M${x-48} ${y-18}h96v36h-96Z`,white,2,'#183347')+label(x,y+6,r+' Ω');
 return [branch(1,j?'M75 162H206':'M75 260V73H206')+branch(2,j?'M725 162H594':'M725 85V262H594')+branch(0,j?'M302 162H498 M400 162V263':'M302 73H475V162H335V262H498 M400 162V263')+branch(3,'M400 299V368M359 368H441M370 379H430M384 390H416')+res(254,j?162:73,a)+res(546,j?162:262,b)+res(400,281,c)+label(76,j?134:297,u+' V')+label(723,j?134:62,v+' V')+dot(400,162,8,gold)+label(400,135,'A   '+fmt(w)+' V')+label(400,33,'I₁ + I₂ = I₃'),{'节点 (V)':w,'I₁ (A)':(u-w)/a,'I₂ (A)':(v-w)/b,'I₃ (A)':w/c}]
 }],
 ['multimeter','指针式万用表','点旋钮换挡，拖表笔接线。先断开表笔机械调零。测电阻时选倍率，短接表笔调至 0 Ω，再接独立电阻。电压并联，电流串联，切换时自动更换实验对象。',[V,f('负载 (Ω)',1,200,30),choice('功能','直流电压','直流电流','电阻'),choice('量程','低','中','高'),choice('表笔','断开','正接','反接','短接'),f('机械零偏 (%)',-5,5,0,.1),f('欧姆调零 (%)',50,150,100),f('电池电量 (%)',50,100,100)],meter]
];
