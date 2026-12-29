import './motion.css';
import {arrival,distance,drop,landing,meetings,pos,steps} from './motion';
import type { Experiment } from './index';

type Control=[string,number,number,number,number,string[]?];
type Lesson=[string,string,string,string,Control[]];
const speed:Control=['初速度 (m/s)',-12,12,0.5,6];
const acc:Control=['加速度 (m/s²)',-5,5,0.1,-2];
const duration:Control=['时长 (s)',2,16,1,8];
const reference:Control=['参考系',0,2,1,0,['地面','甲车','乙车']];
const g:Control=['重力加速度 (m/s²)',1,20,0.1,9.8];
const tape:Control[]=[['加速度 (m/s²)',0,4,0.1,2],['频率 (Hz)',10,60,5,50],['初速度 (m/s)',0.1,1,0.1,0.2]];
const lessons:Lesson[]=[
 ['point-model','物体与质点','跟随旋转的球，比较整体平移与局部转动。','研究球心的位移，可以把球看成质点。研究球面标记的转动，还能这样简化吗？',[['模型',0,2,1,0,['实物与质点','只看实物','只看质点']],['平移速度 (m/s)',1,5,0.5,2],['转速 (转/s)',0,2,0.1,0.5]]],
 ['motion-frame','参考系与相对运动','切换观察位置，看看哪辆车在后退。','观察者随甲车运动时，乙车速度等于乙车对地速度减去甲车对地速度。',[['甲车速度 (m/s)',-20,20,1,12],['乙车速度 (m/s)',-20,20,1,6],reference]],
 ['motion-track','路程与位移','沿 400 米环形跑道运动，对比弧长和弦长。','绿色标记走过的弧长是路程，起点指向当前位置的箭头表示位移。一圈后位移为零。',[['速率 (m/s)',5,20,1,10],['圈数',1,3,1,1]]],
 ['motion-graphs','直线运动图像','对照位置、速度、加速度随时间的变化。','位置图像的斜率表示速度，速度图像的斜率表示加速度。试着找出小车改变方向的时刻。',[speed,acc,duration,['初始位置 (m)',-20,20,1,0]]],
 ['motion-area','速度图像与微元法','增加矩形数量，观察面积如何逼近位移。','取每段左端点的速度作矩形。横轴上方面积取正，下方取负。增大分段数，比较估计值和真实位移。',[speed,acc,duration,['分段数',1,100,1,8]]],
 ['motion-linear','匀变速直线运动','调节初速度与加速度，观察减速和反向。','速度和加速度方向相反时减速。速度减到零后，若加速度不变，小车将反向加速。',[speed,acc,duration]],
 ['motion-chase','追及与相遇','改变两车间距和加速度，寻找相遇时刻。','相遇要求位置相同，不要求速度相同。两辆车按恒定加速度运动，速度过零后反向。',[['初始间距 (m)',1,100,1,30],['甲初速度 (m/s)',-10,25,1,16],['甲加速度 (m/s²)',-3,3,0.1,-1],['乙初速度 (m/s)',-10,25,1,6],['乙加速度 (m/s²)',-3,3,0.1,0.5],reference]],
 ['motion-vacuum','羽毛与铁球','从空气切换到真空，比较落地时间。','用线性阻力模拟空气影响。阻力加速度与速度成正比，羽毛的阻力系数更大。真空中二者同时落地。',[['释放高度 (m)',1,30,1,10],['空气相对密度',0,1,0.05,1],g]],
 ['motion-vertical','自由落体与竖直上抛','让两球先后出发，对比高度与速度。','向上为正。最高点速度为零，加速度仍为 −g。忽略空气阻力，球落地后静止。',[g,['甲球高度 (m)',1,50,1,20],['甲初速度 (m/s)',-10,25,1,0],['乙球高度 (m)',0,50,1,0],['乙初速度 (m/s)',1,25,1,16],['乙延迟 (s)',0,4,0.1,0]]],
 ['motion-device','打点计时器构造','切换电磁式与电火花式，拆看打点过程。','电磁式靠振针通过复写纸打点，电火花式靠放电经墨粉纸盘留下点迹。图为慢放原理示意。',[['类型',0,1,1,0,['电磁式','电火花式']],['结构',0,1,1,0,['组装','拆开']],['频率 (Hz)',40,60,5,50]]],
 ['motion-tape','纸带与打点计时','测量相邻点距，用纸带计算加速度。','每相隔一个周期打一个点。相邻两段长度之差 Δs = aT²。提高频率，点距会怎样改变？',tape],
 ['motion-gate','光电门测速','改变遮光片宽度，比较平均速度和瞬时速度。','从前沿进入到后沿离开，遮光片移动一个片宽。片宽除以遮光时间得到这段时间内的平均速度。',[['片宽 (cm)',1,20,1,10],['初速度 (m/s)',0.1,2,0.1,0.5],['加速度 (m/s²)',0,3,0.1,1],['门的位置 (cm)',30,90,1,60]]]
];
const teal='#08796c',orange='#bd5a18',blue='#2869a6',ink='#29485c';
const fmt=(n:number)=>Number(n.toFixed(3)).toString();
const line=(x:number,y:number,X:number,Y:number,c='#a3b8c5',w=2)=>`<path d="M${x} ${y}L${X} ${Y}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
const dot=(x:number,y:number,r:number,c=teal)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const label=(x:number,y:number,s:string,c=ink)=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="middle">${s}</text>`;
const box=(x:number,y:number,w:number,h:number,c:string)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${c}"/>`;
const series=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const car=(x:number,y:number,c:string)=>`<g transform="translate(${x} ${y})">
<path d="M-35 -8V-23L-21 -27L-12 -40H14L26 -26L36 -21V-8Z" fill="${c}"/>
<path d="M-16 -27L-9 -37H11L20 -27Z" fill="#dbf2fc"/>${dot(-21,-8,9,ink)+dot(21,-8,9,ink)+dot(-21,-8,4,'white')+dot(21,-8,4,'white')}</g>`;
type Result={T:number,svg:string,rows:string[][],events:[string,number][]};
export function scene(i:number,p:number[],t:number):Result {
  let T=8,svg='';
  const rows:string[][]=[],events:[string,number][]=[];
  const row=(s:string,v:number|string,unit='')=>rows.push([s,(typeof v==='string'?v:fmt(v))+' '+unit]);
  const event=(s:string,x:number)=>{if(x>0&&x<=T)events.push([s,x])};
  const [u,a,b,d,e,f]=p;
  const road=(y:number)=>line(50,y,750,y,ink,3)+series(15,j=>line(50+j*50,y,50+j*50,y+9));
  if(i===0){
    const x=100+600*t/T,theta=t*b*2*Math.PI;
    if(u!==2)svg+=road(200)+label(400,48,'球面标记随球转动')+dot(x,138,60,'#ed9e4d')+dot(x,138,50,'#ffc479')+line(x,138,x+50*Math.sin(theta),138-50*Math.cos(theta),ink,3)+dot(x+50*Math.sin(theta),138-50*Math.cos(theta),9,ink);
    if(u!==1)svg+=road(350)+label(400,265,'只保留球心的位置')+dot(x,335,14);
    row('球心位移',a*t,'m');row('转过圈数',b*t);row('球心速度',a,'m/s');
  }else if(i===1||i===6){
    const chase=i===6;
    T=chase?16:8;
    const [gap,vA,aA,vB,aB,ref]=chase?p:[25,u,0,a,0,b];
    const A=(s:number)=>pos(vA,aA,s),B=(s:number)=>gap+pos(vB,aB,s);
    const base=(s:number)=>[0,A(s),B(s)-gap][ref];
    const bounds=[0,gap];
    for(const [v,ac] of [[vA,aA],[vB,aB],[0,0]]){
      const rv=v-[0,vA,vB][ref],ra=ac-[0,aA,aB][ref];
      const turn=-rv/ra;
      for(const s of [T,...(turn>0&&turn<T?[turn]:[])]){
        const z=pos(rv,ra,s);bounds.push(z,z+gap);
      }
    }
    const lo=Math.min(...bounds),hi=Math.max(...bounds);
    const X=(z:number)=>72+656*(z-lo)/(hi-lo);
    const x=X(A(t)-base(t)),y=X(B(t)-base(t));
    svg+=label(400,46,['地面','甲车','乙车'][ref]+'参考系')+road(188)+road(320)+car(x,188,teal)+car(y,320,orange)+label(x,125,'甲',teal)+label(y,257,'乙',orange)+line(x,193,y,215,blue,3);
    const rel=[0,vA+aA*t,vB+aB*t][ref];
    row('甲相对速度',vA+aA*t-rel,'m/s');row('乙相对速度',vB+aB*t-rel,'m/s');row('间距',Math.abs(A(t)-B(t)),'m');
    const times=meetings(gap,vA-vB,aA-aB,T);
    times.forEach((s,k)=>event('相遇 '+(k+1),s));
    row('本段相遇时刻',times.length?times.map(fmt).join('、')+' s':'无');
    svg+=label(400,382,'地面原点  ↓',ink).replace('x="400"','x="'+Math.min(710,Math.max(90,X(-base(t))))+'"')+dot(X(-base(t)),398,5,ink);
  }else if(i===2){
    T=400*a/u;
    const s=t*u,angle=s*Math.PI/200,X=400+148*Math.sin(angle),Y=209-148*Math.cos(angle);
    svg+=dot(400,209,163,'#d2e5e6')+dot(400,209,133,'white')+`<circle cx="400" cy="209" r="148" fill="none" stroke="${teal}" stroke-width="9" transform="rotate(-90 400 209)" stroke-dasharray="${Math.min(s/400,1)*296*Math.PI} 1000"/>`+label(400,31,'起点')+line(400,61,X,Y,orange,5)+(Math.hypot(X-400,Y-61)>20?`<path d="M-27 -10L0 0L-27 10Z" fill="${orange}" transform="translate(${X},${Y}) rotate(${Math.atan2(Y-61,X-400)*180/Math.PI})"/>`:'')+dot(X,Y,11,blue)+label(120,174,'路程',teal)+label(120,225,'位移',orange);
    const delta=Math.abs(Math.sin(angle/2))*400/Math.PI;
    row('路程',s,'m');row('位移大小',delta,'m');row('平均速度大小',t?delta/t:'—','m/s');row('已跑圈数',s/400);
    event('半圈',200/u);event('一圈',400/u);
  }else if(i<=5){
    T=b;
    const x0=i===3?d:0, x=(s:number)=>x0+pos(u,a,s), v=(s:number)=>u+a*s;
    const turn=-u/a;event('速度为零',turn);
    const extrema=[x(0),x(T),x(turn>0&&turn<T?turn:0)];
    const toX=(z:number)=>85+630*(z-Math.min(...extrema))/Math.max(1,Math.max(...extrema)-Math.min(...extrema));
    svg+=road(80)+car(toX(x(t)),80,teal)+label(400,118,'位置 '+fmt(x(t))+' m');
    function graph(fn:(s:number)=>number,name:string,y:number,h:number,c:string){
      const vals=Array.from({length:101},(_,j)=>fn(j*T/100));
      const lo=Math.min(0,...vals),hi=Math.max(0,...vals),X=(s:number)=>128+s*580/T,Y=(z:number)=>y+h-(z-lo)*h/Math.max(.001,hi-lo);
      if(i===4)svg+=steps(u,a,t,d).map((area,j)=>box(X(j*t/d),Math.min(Y(0),Y(v(j*t/d))),580*t/d/T,Math.abs(Y(0)-Y(v(j*t/d))),area<0?'#f9c59f':'#a9ded4')).join('');
      svg+=line(128,y,128,y+h)+line(128,Y(0),719,Y(0))+label(39,y+h/2+6,name,c)+label(758,Y(0)+6,'t / s')+label(91,y+6,fmt(hi))+label(91,y+h,fmt(lo))+
        `<polyline fill="none" stroke="${c}" stroke-width="3" points="${vals.map((z,j)=>X(j*T/100)+','+Y(z)).join(' ')}"/>`+line(X(t),y,X(t),y+h,ink,1)+dot(X(t),Y(fn(t)),6,c);
    }
    if(i===3){graph(x,'x',142,65,teal);graph(v,'v',238,65,blue);graph(()=>a,'a',334,65,orange)}
    else graph(v,'v',155,225,blue);
    row('位移',pos(u,a,t),'m');row('路程',distance(u,a,t),'m');row('速度',v(t),'m/s');
    if(i===4){const sum=steps(u,a,t,d).reduce((x,y)=>x+y,0);row('矩形面积和',sum,'m');row('绝对误差',Math.abs(sum-pos(u,a,t)),'m')}
    else {row('速度变化',a*t,'m/s');row('平均速度',t?pos(u,a,t)/t:'—','m/s')}

  }else if(i<=8){
    const air=i===7,G=air?b:u;
    const bodies=air?[[u,0,0,a*3],[u,0,0,a*.03]]:[[a,b,0,0],[d,e,f,0]];
    const times=bodies.map(([h,v,delay,k])=>delay+(air?landing(h,G,k):(v+Math.sqrt(v*v+2*G*h))/G));
    T=Math.max(...times);
    const top=Math.max(...bodies.map(([h,v])=>h+Math.max(0,v)**2/(2*G)));
    svg+=road(369);
    bodies.forEach(([h,v,delay,k],j)=>{
      const s=Math.max(0,Math.min(t,times[j])-delay),x=245+j*310,c=j?orange:teal;
      const height=Math.max(0,h+v*s-drop(G,k,s)), y=350-255*height/top;
      const name=(air?['羽毛','铁球']:['甲球','乙球'])[j];
      svg+=box(x-78,61,156,305,'#eaf3f6')+label(x,41,name,c)+line(x,350-255*h/top,x,y,c,3);
      svg+=air&&!j?`<g transform="translate(${x} ${y}) rotate(35)"><path d="M0 14Q-24 0 0 -25Q23 -4 0 14" fill="${c}"/>${line(0,-17,0,20,'white')}</g>`:dot(x,y,17,c)+dot(x-5,y-5,5,'#ffffffaa');
      svg+=label(x,403,fmt(height)+' m');
      row(name+'落地',times[j],'s');row(name+'速度',t<delay||t>=times[j]?0:v-(k?G*(1-Math.exp(-k*s))/k:G*s),'m/s');
      if(v>0)event(name+'最高点',delay+v/G);
      event(name+'落地',times[j]);
    });
  }else if(i===9){
    T=10/b;
    const n=Math.floor(t*b+1e-8),lift=a*50,stroke=(1-Math.cos(2*Math.PI*b*t))*12;
    svg+=box(110,308,580,28,ink)+box(132,157,40,151,ink)+box(60,265,680,30,'#f9e6bb')+series(n+1,j=>dot(428-(t*b-j)*32,280,5,ink));
    svg+=box(148,145-lift,290,20,teal)+label(290,117-lift,u?'高压电极':'振动簧片')+label(625,316,'纸带向左运动')+label(400,390,'相邻两点间隔 '+fmt(1000/b)+' ms');
    if(!u)svg+=box(190,177-lift,92,62,blue)+label(236,217,'线圈','white')+line(428,165-lift,428,265-lift-stroke,ink,7)+box(378,253-lift/2,100,10,orange)+label(602,247-lift/2,'复写纸',orange)+label(516,199-lift,'振针');
    else svg+=line(428,164-lift,428,219-lift,ink,9)+box(355,246-lift/2,146,14,orange)+label(610,243-lift/2,'墨粉纸盘',orange)+(stroke<4&&!a?`<path d="M428 219l-9 17h14l-5 30" fill="none" stroke="#de8a00" stroke-width="6"/>`:'');
    row('频率',b,'Hz');row('打点周期',1000/b,'ms');row('累计点数',n+1);row('显示方式',a?'分解示意':'工作示意');
  }else if(i===10){
    T=.6;
    const n=Math.floor(t*a+1e-8),x=(j:number)=>pos(b,u,j/a),X=(z:number)=>65+670*z/pos(b,u,T);
    svg+=road(143)+car(X(pos(b,u,t)),143,teal)+box(45,206,710,114,'#f9e8c7')+series(n+1,j=>dot(X(x(j)),250,3.6,ink))+label(400,188,'纸带 · 从左向右读数')+label(400,383,(u?'点距逐渐增大，说明速度在增大':'相邻点距相等，速度不变'));
    const tick=pos(b,u,T)>.7?.2:.05;
    svg+=series(Math.floor(pos(b,u,T)/tick)+1,j=>line(X(j*tick),289,X(j*tick),320,ink)+label(X(j*tick),347,fmt(j*tick*100)))+label(770,346,'cm');
    row('累计点数',n+1);row('打点周期',1000/a,'ms');row('最近点距',n?(x(n)-x(n-1))*1000:'—','mm');row('点距之差',n>1?1000*u/a**2:'—','mm');row('测得加速度',n>1?(x(n)-2*x(n-1)+x(n-2))*a*a:'—','m/s²');
  }else{
    const w=u/100,gate=d/100,enter=arrival(gate,a,b),exit=arrival(gate+w,a,b);
    T=arrival(1.2,a,b);event('开始遮光',enter);event('结束遮光',exit);
    const x=130+480*pos(a,b,t),gx=130+480*gate,blocked=t>=enter&&t<exit;
    svg+=road(292)+car(x-w*240,292,teal)+box(x-w*480,155,w*480,103,ink)+box(gx-30,80,60,36,blue)+label(gx,60,'光电门')+line(gx,116,gx,blocked?155:302,blocked?orange:'#d63a49',4)+box(gx-30,302,60,28,blue)+label(400,385,blocked?'遮光计时中':t<enter?'等待遮光':'测量完成',blocked?orange:teal);
    row('遮光时间',Math.max(0,Math.min(t,exit)-enter)*1000,'ms');row('平均速度',t>=exit?w/(exit-enter):'—','m/s');row('入门速度',a+b*enter,'m/s');row('当前速度',a+b*t,'m/s');
  }
  return {svg,T,rows,events:events.sort((a,b)=>a[1]-b[1])};
}

const defaults=(i:number)=>lessons[i][4].map(c=>c[4]);
const picture=(svg:string)=>`<svg viewBox="0 0 800 420" aria-hidden="true">${svg}</svg>`;
export function motionPreview(id:string){
  const i=lessons.findIndex(l=>l[0]===id);
  const p=defaults(i);
  return `<div class="motion-preview">${picture(scene(i,p,scene(i,p,0).T*.38).svg)}</div>`;
}
function mount(root:HTMLElement,i:number){
  const [,name,,hint,controls]=lessons[i];
  let p=defaults(i),t=0,playing=false,frame=0,last=0;
  const baseSpeed=i===9?.05:i===10?.25:i===2?4:1;
  root.innerHTML=`<div class="motion-lab"><section class="experiment-panel">
    <div class="mo-bar"><button class="primary-button" id="mo-play">开始实验</button><button class="quiet-button" id="mo-reset">回起点</button>
    <button class="quiet-button" id="mo-step">单步</button><select id="mo-rate" aria-label="播放倍速">${[.05,.1,.25,.5,1,2,4].map(r=>`<option value="${r}" ${r===baseSpeed?'selected':''}>${r} ×</option>`).join('')}</select><button class="quiet-button" id="mo-full">全屏</button></div>
    <div id="mo-stage" role="img" aria-label="${name}示意图"></div>
    <div class="mo-time"><input type="range" id="mo-time" aria-label="实验进度" min="0" max="10000"><output id="mo-now"></output></div>
    <div id="mo-events"></div><div id="mo-data"></div><p class="mo-tip">${hint}</p></section>
    <aside class="mo-side"><h2>实验参数</h2>${controls.map(([s,min,max,step,val,opts],j)=>`<div class="mo-input"><label for="mo-${j}">${s}</label>${opts?`<select id="mo-${j}">${opts.map((o,k)=>`<option value="${k}">${o}</option>`).join('')}</select>`:`<input aria-label="${s}数值" type="number" min="${min}" max="${max}" step="${step}" value="${val}"><input id="mo-${j}" type="range" min="${min}" max="${max}" step="${step}" value="${val}">`}</div>`).join('')}
    <button class="quiet-button" id="mo-default">恢复默认设置</button></aside></div>
    <nav class="mo-next"><a href="#/category/kinematics">返回运动学目录</a><a href="#/experiment/${lessons[(i+1)%lessons.length][0]}">下一实验 · ${lessons[(i+1)%lessons.length][1]} →</a></nav>`;
  const el=(id:string)=>root.querySelector<HTMLInputElement>('#mo-'+id)!;
  const lab=root.querySelector<HTMLElement>('.motion-lab')!;
  const fullscreen=()=>{el('full').textContent=document.fullscreenElement?'退出全屏':'全屏'};
  el('full').hidden=!document.fullscreenEnabled;
  el('full').onclick=()=>{if(document.fullscreenElement)void document.exitFullscreen();else void lab.requestFullscreen()};
  document.addEventListener('fullscreenchange',fullscreen);
  let T=0;
  function draw(){
    const s=scene(i,p,t);
    el('stage').innerHTML=picture(s.svg);
    el('data').innerHTML=s.rows.map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join('');
    el('now').textContent=fmt(t)+' / '+fmt(T)+' s';
    el('time').value=String(t/T*10000);
    el('play').textContent=playing?'暂停':t>=T?'重播':t?'继续':'开始实验';
  }
  function stop(){playing=false;cancelAnimationFrame(frame)}
  function seek(s:number){stop();t=Math.min(T,s);draw()}
  function configure(){
    const s=scene(i,p,0);T=s.T;
    el('events').replaceChildren();
    for(const [name,time] of s.events){
      const btn=document.createElement('button');btn.className='quiet-button';btn.textContent=name+' · '+fmt(time)+' s';btn.onclick=()=>seek(time);el('events').append(btn);
    }
    root.querySelectorAll('.mo-input').forEach((group,j)=>group.querySelectorAll('input,select').forEach(c=>(c as HTMLInputElement).value=String(p[j])));
    seek(0);
  }
  root.querySelectorAll('.mo-input').forEach((group,j)=>group.querySelectorAll<HTMLInputElement>('input,select').forEach(c=>{
    c.addEventListener(c.type==='number'?'change':'input',()=>{
      const [,min,max,step]=controls[j];
      const v=c.value===''?p[j]:Number(c.value);
      p[j]=+Math.max(min,Math.min(max,min+Math.round((v-min)/step)*step)).toFixed(6);
      if(controls[j]===reference||i===0&&j===0||i===9&&j===1)draw();else configure();
    });
  }));
  function tick(now:number){
    t=Math.min(T,t+Math.min(.1,(now-last)/1000)*Number(el('rate').value));last=now;
    if(t>=T)stop();else frame=requestAnimationFrame(tick);
    draw();
  }
  el('play').onclick=()=>{if(playing)stop();else{if(t>=T)t=0;playing=true;last=performance.now();frame=requestAnimationFrame(tick)}draw()};
  el('reset').onclick=()=>seek(0);
  el('default').onclick=()=>{p=defaults(i);el('rate').value=String(baseSpeed);configure()};
  el('time').oninput=()=>seek(T*el('time').valueAsNumber/10000);
  el('step').onclick=()=>seek(t+(i===9?1/p[2]:i===10?1/p[1]:T/100));
  configure();
  return ()=>{stop();document.removeEventListener('fullscreenchange',fullscreen)};
}
export const motionModels:Experiment[]=lessons.map(([id,name,description,hint],i)=>({
  id,name,description,category:'运动学',mount:root=>mount(root,i),
  assumptions:'二维教学示意 · 长度与物体尺寸按画面适配 · 读数采用国际单位或标注单位',
  instructions:['调节参数后点击开始实验，拖动进度条可查看任意时刻。单步按钮推进一个观察间隔，打点实验推进一个周期。',hint,'回起点保留参数，恢复默认设置同时还原播放倍速。']
}));
