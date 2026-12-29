import {ball,blue,green,red,ink,light,line,rect,vec,txt,group,repeat,fmt,choice,type Lesson,type Field} from './forces.ts';
const {cos,sin,sqrt,hypot,PI,max,min,tan}=Math;
const g=9.8,rad=PI/180;
const mass:Field=['质量 (kg)',.1,5,.1,1], radius:Field=['半径 (m)',.2,2,.1,1],omega:Field=['角速度 (rad/s)',.5,6,.1,2];
const angle:Field=['与竖直方向夹角 (°)',10,75,1,40];
const ring=(x:number,y:number,r:number,c='#9bb8c4')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="7 5"/>`;
const oval=(x:number,y:number,r:number,ratio=.25)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*ratio}" stroke="#799ca8" stroke-width="2" fill="none" stroke-dasharray="7 5"/>`;
function trace(fn:(t:number)=>number[],t:number,c=blue,n=90){
 return `<polyline points="${repeat(n+1,i=>fn(i*t/n).join(',')+' ')}" stroke="${c}" stroke-width="3" fill="none"/>`;
}
function rotation(x:number,y:number,R:number,q:number){
 const X=x+R*cos(q),Y=y-R*sin(q);
 return ring(x,y,R)+line(x,y,X,Y)+ball(x,y,5)+ball(X,Y,11)+vec(X,Y,-67*sin(q),-67*cos(q),'v',blue)+vec(X,Y,-R*.62*cos(q),R*.62*sin(q),'F');
}
export function flight(v:number,a:number,h:number){
 const vx=v*cos(a*rad),vy=v*sin(a*rad),end=(vy+sqrt(vy*vy+2*g*h))/g;
 return {vx,vy,end,range:vx*end,peak:h+max(0,vy)**2/(2*g)};
}
function shot([v,h,a=0]:number[],t:number,mode:number,n=6):ReturnType<Lesson[4]>{
 const {vx,vy,end,range,peak}=flight(v,a,h);
 const s=min(end,t),x=vx*s,y=max(0,h+vy*s-g*s*s/2);
 const k=min(595/range,255/peak),X=90+k*x,Y=340-k*y;
 const path=(z:number)=>[90+k*vx*z,340-k*(h+vy*z-g*z*z/2)];
 let svg=line(48,350,756,350,ink,5)+line(90,340,90,340-h*k,light,6)+trace(path,s);
 if(mode===0)svg+=group('<path d="M-46 -15L-32 -14L-20 0H34L51 11H-39Z" fill="#2869a6"/><path d="M7 3L-20 -17H-6L23 3" fill="#579fbb"/>',X,325-h*k)+line(X,340-h*k,X,Y,light);
 if(mode===2)svg+=repeat(n+1,j=>{const [xx,yy]=path(j*end/n);return j*end/n<=s+1e-8?ball(xx,yy,5,red):''});
 svg+=ball(X,Y,9)+vec(X,Y,55*vx/hypot(vx,vy-g*s),0,'vₓ',blue)+vec(X,Y,0,-(vy-g*s)*55/hypot(vx,vy-g*s),'vᵧ')+txt(400,399,s>=end-1e-9?'到达地面 · 保留触地前读数':'水平位移 '+fmt(x)+' m');
 return [svg,mode===2?{'采样周期 (s)':end/n,'水平点距 (m)':range/n,'相邻竖直段差 (m)':g*(end/n)**2,'反算初速度 (m/s)':range/end}:
 {'水平速度 (m/s)':vx,'竖直速度 (m/s)':vy-g*s,'高度 (m)':y,'落地时间 (s)':end,'水平射程 (m)':range}];
}
const v0:Field=['初速度 (m/s)',2,20,.5,9],height:Field=['释放高度 (m)',1,25,.5,10];
const air:Field=['释放高度 (m)',.5,3,.1,1.5];
const curve:Lesson[]=[
 ['rope-boat','绳拉小船与关联速度','绳匀速收短，船速沿绳的投影等于收绳速度。演示到船距岸 1 m。',[['滑轮高度 (m)',1,6,.5,4],['初始距离 (m)',6,15,1,10],['收绳速度 (m/s)',1,3,.1,2]],([h,d,v],t)=>{
  const L=max(hypot(h,1),hypot(h,d)-v*t),x=sqrt(L*L-h*h),X=120+37*x,Y=306-37*h;
  return [rect(36,318,725,56,'#b6e1ef')+line(120,Y,120,318,ink,9)+line(60,Y,120,Y)+line(120,Y,X,306)+ball(120,Y,10)+group('<path d="M-38 0H38L23 20H-20Z" fill="#08796c"/>',X,306)+vec(X,298,-75,0,'v',blue)+vec(X,298,-75*x*x/(L*L),-75*x*h/(L*L),'',red)+txt(444,48,'蓝色为船速，橙色为沿绳分量'),{'距岸 (m)':x,'斜绳长 (m)':L,'船速 (m/s)':v*L/x,'沿绳速度 (m/s)':v}]
 },14],
 ['pencil-string','铅笔拨绳与橡皮运动','铅笔水平匀速拨动绳，假设下段始终竖直。观察橡皮的水平、竖直分速度。',[['距顶高度 (cm)',5,40,1,25],['笔速 (cm/s)',5,20,1,12],['总绳长 (cm)',100,120,1,110]],([h,v,L],t)=>{
  const x=v*t,l=hypot(x,h),X=250+x*2.6,Y=55+h*2.6,Z=Y+(L-l)*2.6;
  return [line(145,55,655,55)+line(250,55,X,Y)+line(X,Y,X,Z)+ball(250,55,6)+ball(X,Y,10,'#e9aa43')+txt(X+58,Y,'铅笔')+trace(z=>[250+2.6*v*z,55+2.6*(h+L-hypot(h,v*z))],t)+rect(X-22,Z-12,44,24,'#e99887')+vec(X,Z,80,0,'vₓ',blue)+vec(X,Z,0,-80*x/l,'vᵧ'),{'下段绳长 (cm)':L-l,'上升速度 (cm/s)':v*x/l,'合速度 (cm/s)':hypot(v,v*x/l),'上升高度 (cm)':l-h}]
 },4],
 ['plane-release','飞机水平释放物体','忽略阻力，物体始终在匀速飞行的飞机正下方。',[['飞行速度 (m/s)',10,60,1,25],['飞行高度 (m)',10,100,5,50]],(p,t)=>shot(p,t,0),5],
 ['throw-angle','斜抛运动','改变发射角，比较射程和最高点。向上为正。',[v0,height,['发射角 (°)',-60,80,1,35]],(p,t)=>shot(p,t,1),6],
 ['projectile-dots','平抛轨迹测量','按相等时间间隔描点，用水平点距与时间间隔反算初速度。',[v0,height,['采样段数',3,12,1,6]],([v,h,n],t)=>shot([v,h],t,2,n),3],
 ['circle-drive','圆周运动与传动','切换同轴与皮带传动，比较两轮的角速度和边缘线速度。',[['甲半径 (cm)',5,20,1,15],['乙半径 (cm)',5,20,1,10],omega,choice('连接方式','同轴','皮带')],([r,R,w,j],t)=>{
  const W=j?w*r/R:w,q=Math.asin((r-R)/70);
  return [(j?repeat(2,i=>line(225+5*r*sin(q),210+(i?1:-1)*5*r*cos(q),575+5*R*sin(q),210+(i?1:-1)*5*R*cos(q))):'')+repeat(2,i=>{const x=j?225+350*i:400,h=(i?R:r)*5,a=(i?W:w)*t,c=i?red:blue;return ring(x,210,h,c)+line(x,210,x+h*cos(a),210-h*sin(a),c,4)+ball(x+h*cos(a),210-h*sin(a),8,c)})+txt(400,383,'蓝色为甲轮，橙色为乙轮'),{'乙角速度 (rad/s)':W,'甲线速度 (m/s)':r*w/100,'乙线速度 (m/s)':R*W/100}]
 },8],
 ['radial-force','向心力对比实验','两球同步开始转动。保持其他条件相同，比较质量、半径和角速度的影响。',[mass,radius,omega,['乙质量倍数',.5,3,.5,1],['乙半径倍数',.5,2,.5,1],['乙角速度倍数',.5,3,.5,2]],([m,r,w,M,R,W],t)=>[rotation(205,206,125/max(1,R),w*t)+rotation(595,206,125*R/max(1,R),w*W*t)+txt(205,396,'甲球')+txt(595,396,'乙球'),{'甲向心力 (N)':m*r*w*w,'乙向心力 (N)':m*M*r*R*(w*W)**2,'向心力之比 乙/甲':M*R*W*W}],6],
 ['turntable','转盘与静摩擦','静摩擦提供向心力。超过临界转速时，仅显示共转所需的力，不模拟滑出后的轨迹。',[radius,omega,['静摩擦因数',0,1,.05,.5],mass],([r,w,k,m],t)=>{
  const ok=w*w*r<=k*g;
  return [ball(400,210,176,light)+rotation(400,210,65+r*42,ok?w*t:0)+txt(400,35,ok?'随盘转动':'无法共转 · 临界分析',ok?green:red),{'所需摩擦 (N)':m*r*w*w,'最大静摩擦 (N)':k*m*g,'临界角速度 (rad/s)':sqrt(k*g/r)}]
 },6],
 ['cone-pendulum','圆锥摆','张力的竖直分量平衡重力，水平分量提供向心力。',[['绳长 (m)',.5,3,.1,1.5],angle,mass],([L,a,m],t)=>{
  const q=a*rad,w=sqrt(g/(L*cos(q))),r=246*sin(q),Y=65+246*cos(q),x=400+r*cos(w*t),y=Y-r*.25*sin(w*t);
  return [oval(400,Y,r)+line(400,65,400,Y,light)+line(400,65,x,y)+ball(400,65,7)+ball(x,y)+vec(x,y,0,58,'G')+vec(x,y,(400-x)*.5,(65-y)*.5,'T',blue),{'轨道半径 (m)':L*sin(q),'周期 (s)':2*PI/w,'张力 (N)':m*g/cos(q),'向心力 (N)':m*g*tan(q)}]
 },6],
 ['cone-wall','圆锥筒内的圆周运动','光滑锥筒内壁的支持力提供竖直分量和水平向心力。角度从竖直轴量起。',[angle,radius,mass],([a,r,m],t)=>{
  const q=a*rad,w=sqrt(g/r/tan(q)),R=265*sin(q),Y=355-265*cos(q),x=400+R*cos(w*t),y=Y-R*.16*sin(w*t);
  return [line(400-R, Y,400,355)+line(400+R,Y,400,355)+oval(400,Y,R,.16)+ball(x,y)+vec(x,y,0,82,'G')+vec(x,y,-90*cos(q)*cos(w*t),-90*sin(q)+14*cos(q)*sin(w*t),'N',blue),{'环绕速度 (m/s)':r*w,'支持力 (N)':m*g/sin(q),'圆周高度 (m)':r/tan(q)}]
 },6],

 ['vertical-loop','竖直圆周运动','轻绳恰好不断张的最低点临界速度为 √(5gR)。从临界或更高速度出发，观察一周。',[radius,['底速 / 临界速度',1,2,.05,1],mass],([r,k,m],t)=>{
  const {q,v,T}=loop(r,k,t),x=400+148*sin(q),y=210+148*cos(q);
  return [ring(400,210,148)+line(400,210,x,y)+ball(x,y)+vec(x,y,-85*sin(q),-85*cos(q),'T',blue)+vec(x,y,0,35,'G'),{'底部临界速度 (m/s)':sqrt(5*g*r),'速率 (m/s)':v,'张力 (N)':max(0,m*(v*v/r+g*cos(q))),'一周时间 (s)':T}]
 },3],
 ['road-circle','汽车过桥与转弯','比较拱桥顶、凹桥底的支持力及水平转弯时所需的摩擦力。',[choice('场景','拱桥顶','凹桥底','水平转弯'),['速度 (m/s)',1,35,1,15],['曲率半径 (m)',10,100,5,40],['车质量 (kg)',500,3000,100,1000]],([j,v,r,m])=>{
  const a=v*v/r,n=m*(g+(j===0?-a:j===1?a:0));
  return [j===2?rotation(400,210,146,0):trace(z=>[400+320*sin(z-.87),218+(j===0?1:-1)*320*(1-cos(z-.87))],1.74,ink)+rect(350,166,100,49)+vec(400,190,0,103,'G')+vec(400,190,0,-min(128,max(0,n/m*9)),'N',blue),{'向心加速度 (m/s²)':a,'支持力 (N)':max(n,0),'状态':n<0?'已无法贴桥':j===2?'水平弯道':'临界位置分析',[j===2?'所需摩擦 (N)':'桥顶临界速度 (m/s)']:j===2?m*a:sqrt(g*r)}]
 }],
 ['rope-pin','绳绕钉与半径突变','水平光滑桌面上，绳碰到固定钉后半径缩短，瞬时速率不变。演示至绕钉半周。',[radius,['钉距 / 原半径',.1,.8,.1,.45],['速率 (m/s)',1,5,.1,2],mass],([R,k,v,m],t)=>{
  const r=R*(1-k),hit=PI*R/(2*v),post=t>=hit,q=post?min(PI,(t-hit)*v/r):v*t/R-PI/2,C=400+(post?150*k:0),h=post?150*(1-k):150;
  return [ring(400,210,150)+ring(400+150*k,210,150*(1-k),red)+line(400,210,C,210)+line(C,210,C+h*cos(q),210-h*sin(q))+ball(400,210,6)+ball(400+150*k,210,7,red)+ball(C+h*cos(q),210-h*sin(q),11)+txt(400,398,post?'绕钉运动':'接触钉前'),{'碰钉时刻 (s)':hit,'半径 (m)':post?r:R,'速率 (m/s)':v,'张力 (N)':m*v*v/(post?r:R)}]
 },9],
 ['umbrella','旋转雨伞与落点圆','俯视伞沿水滴沿切线飞出，重力使水滴落地。虚线外圈表示所有释放相位的落点。',[radius,omega,air,['释放角 (°)',0,360,5,35]],([r,w,h,a],t)=>{
  const T=sqrt(2*h/g),s=min(T,t),R=hypot(r,r*w*T),k=165/R,q=a*rad;
  return [ring(400,210,165,red)+ball(400,210,k*r,light)+repeat(8,j=>line(400,210,400+k*r*cos(q+w*s+j*PI/4),210-k*r*sin(q+w*s+j*PI/4),blue,2))+group(line(k*r,0,k*r,-k*r*w*s,red,4)+ball(k*r,-k*r*w*s,8,red),400,210,-a),{'切向速度 (m/s)':r*w,'离地高度 (m)':max(0,h-g*s*s/2),'落地时间 (s)':T,'落点半径 (m)':R}]
 },1],
 ['disk-tether','圆盘牵引与临界离地','光滑水平盘上，绳系在中心正上方。竖直分量达到重力时支持力为零，仅分析贴盘条件。',[radius,['锚点高度 (m)',.1,2,.1,.8],omega,mass],([r,h,w,m],t)=>{
  const n=m*(g-w*w*h),k=145/max(r,h),x=400+r*k*cos(n<0?0:w*t),y=258-r*k*.25*sin(n<0?0:w*t);
  return [oval(400,258,r*k)+line(400,258,400,258-h*k)+line(400,258-h*k,x,y,blue)+ball(x,y)+txt(400,380,n>=0?'贴盘运动':'超过临界 · 仅示意假设轨道',n>=0?green:red),{'临界角速度 (rad/s)':sqrt(g/h),'贴盘所需张力 (N)':m*w*w*hypot(h,r),'支持力 (N)':max(0,n)}]
 },6]
];
export const curves=curve;

export function loop(r:number,k:number,t:number){
 // Integrate dt = R dθ / v with midpoint quadrature, then interpolate the current angle.
 const speed=(q:number)=>sqrt(g*r*(5*k*k-2+2*cos(q)));
 const step=2*PI/720;
 let T=0,q=2*PI;
 for(let i=0;i<720;i++){
  const dt=r*step/speed((i+.5)*step);
  if(t>=T&&t<T+dt)q=(i+(t-T)/dt)*step;
  T+=dt;
 }
 return {q,v:speed(q),T};
}
export const gravityLessons:Lesson[]=[
 ['gravity-orbit','万有引力与航天','切换卫星轨道、双星和均匀球引力。轨道模式以 12 秒演示一周，地球半径取 6371 km。',[['近地点高度 (km)',200,36000,100,500],['远近高度差 (km)',0,40000,100,10000],['主天体质量 (地球质量)',.5,3,.1,1],choice('场景','速度与引力','等时扫过面积','双星绕质心','均匀球内部引力'),['伴星质量 (地球质量)',.5,3,.1,1],['双星间距 (km)',30000,150000,1000,60000]],([h,d,m,mode,m2,D],t)=>{
  if(mode===2){
   const R=D*m2/(m+m2),w=sqrt(398600*(m+m2)/D**3),q=2*PI*t/12;
   const k=152/max(R,D-R),x=cos(q),y=-sin(q);
   return [ring(400,210,k*R)+ring(400,210,k*(D-R))+line(400-k*R*x,210-k*R*y,400+k*(D-R)*x,210+k*(D-R)*y)+ball(400,210,5,ink)+ball(400-k*R*x,210-k*R*y,17,blue)+ball(400+k*(D-R)*x,210+k*(D-R)*y,14,red)+txt(400,28,'蓝色主星与橙色伴星绕同一质心运动'),{'主星轨道半径 (km)':R,'伴星轨道半径 (km)':D-R,'共同周期 (h)':2*PI/w/3600,'主星速率 (km/s)':w*R,'伴星速率 (km/s)':w*(D-R)}]
  }
  if(mode===3){
   const x=t/6,field=(u:number)=>398600000*m/6371**2*(u<=1?u:1/u**2);
   const dotX=326+205*x,dotY=339-field(x)*8;
   return [ball(137,206,78,'#d6ebf9')+ball(137,206,4,ink)+ball(137+78*x,206,7,red)+line(326,339,759,339)+line(326,339,326,61)+line(531,339,531,65,green,1)+trace(u=>[326+205*u,339-field(u)*8],2)+ball(dotX,dotY,8,red)+txt(531,371,'球面 R')+txt(710,371,'2R')+txt(400,34,'从球心向外扫描 · 引力加速度随距离的变化'),{'距球心 (km)':6371*x,'引力加速度 (m/s²)':field(x),'包围质量占比 (%)':100*min(1,x**3),'位置':x<1?'球内':x===1?'球面':'球外'}]
  }
  const {r,v,period,a,e,mu,state}=orbit(h,d,m,t/12);
  const k=162/(a*(1+e)),C=400+e*a*k;
  const point=(s:number)=>{const [x,y]=state(s);return [C+x*k,210-y*k]};
  const [X,Y]=point(t/12),[x,y,E]=state(t/12);
  const vx=-sin(E),vy=sqrt(1-e*e)*cos(E),z=hypot(vx,vy);
  const sector=(u:number)=>`<polygon points="${C},210 ${repeat(31,i=>point(u+i/360).join(',')+' ')}" fill="#65b9ad77"/>`;
  return [trace(point,1,'#91adba',180)+(mode?sector(0)+sector(.5):'')+ball(C,210,6371*k,blue)+repeat(12,j=>ball(...point(j/12) as [number,number],3,ink))+trace(point,t/12,green)+ball(X,Y,9,red)+(mode?'':vec(X,Y,48*vx/z,-48*vy/z,'',blue)+vec(X,Y,-65*x/r,65*y/r,'',red))+txt(400,32,mode?'两块阴影各用 1/12 周期':'蓝色速度 · 橙色引力')+txt(400,406,'轨道时间 '+fmt(period*t/43200)+' h'),{'距地心 (km)':r,'速率 (km/s)':v,'引力加速度 (m/s²)':1000*mu/(r*r),'周期 (h)':period/3600,'当地逃逸速度 (km/s)':sqrt(2*mu/r)}]
 },12],
 ['cavendish','卡文迪什扭秤','俯视两对铅球，忽略远端引力。横杆偏角放大 50 倍，光斑按反射角两倍计算。每秒演示 30 秒。',[['大球质量 (kg)',5,40,1,25],['小球质量 (g)',20,100,5,50],['球心距 (cm)',10,30,1,15],['扭转系数 (μN·m/rad)',1,10,.5,4],choice('大球位置','正向','反向','移走')],([M,m,d,k,j],t)=>{
  const F=j===2?0:6.6743e-11*M*m/1000/(d/100)**2,arm=.1,K=k*1e-6;
  const eq=(j===1?-1:1)*2*arm*F/K,w=sqrt(K/(2*m/1000*arm**2)),b=.22*w,u=sqrt(w*w-b*b),s=t*30;
  const q=eq*(1-Math.exp(-b*s)*(cos(u*s)+b/u*sin(u*s))),spot=2000*tan(2*q);
  const gain=50;
  return [line(215,170,585,170,'#b8c8ce')+group(line(-150,0,150,0,ink,5)+ball(-150,0,13)+ball(150,0,13),400,170,-gain*q/rad)+ball(400,170,7,ink)+(j===2?'':repeat(2,i=>ball(250+i*300,170+(i?1:-1)*(j?1:-1)*(56+d*2),28,blue)))+line(400,170,400+spot*2,335,red)+line(84,335,716,335)+repeat(21,i=>line(100+30*i,335,100+30*i,345,ink,2))+ball(400+spot*2,335,7,red)+txt(400,386,'光屏距离 2 m · 横杆半长 0.1 m'),{'单对引力 (nN)':F*1e9,'平衡偏角 (mrad)':1000*eq,'当前偏角 (mrad)':1000*q,'光点偏移 (mm)':spot,'物理时间 (s)':s}]
 },16]
];
export function orbit(h:number,d:number,m:number,phase:number){
 const mu=398600*m,a=6371+h+d/2,e=d/(2*a);
 const state=(s:number)=>{
  const mean=2*PI*s;
  let E=mean;
  for(let i=0;i<10;i++)E-=(E-e*sin(E)-mean)/(1-e*cos(E));
  return [a*(cos(E)-e),a*sqrt(1-e*e)*sin(E),E];
 };
 const [x,y]=state(phase),r=hypot(x,y);
 return {state,r,mu,a,e,v:sqrt(mu*(2/r-1/a)),period:2*PI*sqrt(a**3/mu)};
}

export function duration(item:Lesson,p:number[]){
 const [x,y,z]=p;
 switch(item[0]){
  case 'rope-boat':return (hypot(x,y)-hypot(x,1))/z;
  case 'plane-release':case 'projectile-dots':return flight(x,0,y).end;
  case 'throw-angle':return flight(x,z,y).end;
  case 'umbrella':return sqrt(2*z/g);
  case 'vertical-loop':return loop(x,y,0).T;
  case 'rope-pin':return PI*x*(1.5-y)/z;
  default:return item[5];
 }
}
