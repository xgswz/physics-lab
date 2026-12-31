import {repeat,choice,group,fmt,vec,line,ball,rect,txt,type Lesson,type Field} from './forces.ts';
const {PI,sin,cos,tan,sqrt,abs,exp,log,min,max,sign,hypot}=Math,rad=PI/180,tau=2*PI;
const C='#51e5fa',G='#68efb0',R='#ff805e',Y='#ffd474',D='#284963',W='#d3eafa';
const f=(n:string,l:number,h:number,x:number,s=1):Field=>[n,l,h,s,x];
const path=(fn:(q:number)=>number[],c=C,w=3,n=160)=>`<polyline points="${repeat(n+1,i=>fn(i/n).join(',')+' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;
const ring=(x:number,y:number,r:number,c=C,h=r)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${h}" fill="none" stroke="${c}" stroke-width="2"/>`;
const stroke=(x:number,y:number,X:number,Z:number,c=D,w=3)=>line(x,y,X,Z,c,w);
const shade=(x:number,y:number,w:number,h:number,c=D)=>rect(x,y,w,h,c);
const chart=(fn:(q:number)=>number,c=C,y=310,h=55,x=65,w=670)=>line(x,y,x+w,y,D)+path(q=>[x+w*q,y-h*fn(q)],c);
const label=(s:string,y=392)=>txt(400,y,s,W);
const marker=(x:number,y:number,v:number)=>ring(x,y,14,v>0?C:Y)+(v>0?ball(x,y,4,C):v<0?line(x-8,y-8,x+8,y+8,Y)+line(x-8,y+8,x+8,y-8,Y):'');
const coil=(x:number,y:number,n:number,w:number,h:number,c=Y)=>repeat(n,i=>ring(x+i*w/n,y,10,c,h));
const field=(s:number)=>repeat(32,i=>marker(68+i%8*95,65+Math.floor(i/8)*90,s));
const mag=(x:number,y:number,w:number,h:number,s=1)=>shade(x,y,w/2,h,s>0?R:D)+shade(x+w/2,y,w/2,h,s>0?D:R)+txt(x+w/4,y+h/2+6,s>0?'N':'S',W)+txt(x+3*w/4,y+h/2+6,s>0?'S':'N',W);
const B=f('磁感应强度 (T)',.1,2,1,.1),I=f('电流 (A)',-10,10,3,.5),dir=choice('磁场方向','垂直向外','垂直向里'),turn=f('转角 (°)',0,360,30),L=f('有效长度 (m)',.1,2,.5,.1),N=f('线圈匝数',10,200,50,5),A=f('面积 (cm²)',10,200,100,5),H=f('频率 (Hz)',1,60,10),ohm=f('电阻 (Ω)',1,50,5),charge=choice('电性','正电','负电'),speed=f('初速 (m/s)',1,10,5),ratio=f('比荷绝对值 (C/kg)',.5,5,2,.5);
export const magnetic:Lesson[]=[
 ['ampere-force','磁场分布与安培力','在均匀磁场中旋转导线。青色箭头为磁场，橙色为电流，圆点和叉分别表示力向外和向里。',[B,I,L,turn],([b,i,l,a])=>{
 const F=-b*i*l*sin(a*rad);
 return [repeat(5,j=>vec(80,70+65*j,615,0,'B',C))+group(line(-154,0,154,0,W,12)+vec(0,0,13*i,0,'I',R),400,200,-a)+marker(400,200,abs(F)<1e-9?0:F)+label('F = B I L sin θ'),{'力的大小 (N)':abs(F),'方向':abs(F)<1e-9?'无':F>0?'向外':'向里'}]
 }],
 ['screw-rule','右手螺旋定则','切换直导线和螺线管。改变电流方向，观察环形磁场或管内磁场的反转。',[choice('装置','直导线','螺线管'),choice('正面电流','向外','向里'),f('距离 (cm)',2,12,6),f('电流大小 (A)',1,20,5)],([j,d,r,i],t)=>{
 const s=1-2*d,u=t*s*PI;
 return [j?coil(195,200,17,430,100)+repeat(8,k=>marker(210+k*52,100,s)+marker(210+k*52,300,-s))+vec(400-s*120,200,240*s,0,'B',C):repeat(4,k=>{const a=(k+1)*39;return ring(400,200,a,D)+ball(400+a*cos(u),200-a*sin(u),6,C)})+marker(400,200,s)+ring(400,200,13*r,Y)+vec(400+13*r,200,0,-65*s,'B',Y),{'磁场方向':j?s>0?'向右':'向左':s>0?'逆时针':'顺时针','直导线场强 (μT)':j?'—':20*i/r}]
 },4],
 ['earth-dipole','地磁场','以地磁偶极近似，移动观测点比较磁倾角。纬度为磁纬度，北半球磁场向下倾斜。',[f('磁纬度 (°)',-85,85,40),f('赤道场强 (μT)',20,40,30)],([a,b])=>{
 const q=a*rad,x=400+116*cos(q),y=210-116*sin(q),u=-3*cos(q)*sin(q),v=3*sin(q)**2-1;
 return [repeat(8,i=>path(t=>{const z=t*PI,l=(130+i%4*60)*sin(z)**2;return [400+(i<4?1:-1)*l*sin(z),210-l*cos(z)]},D,2))+ball(400,210,107,'#164d70')+ring(400,210,107,C,20)+group(mag(-70,-20,140,40),400,210,-90)+ball(x,y,8,Y)+vec(x,y,u*38,v*38,'B',Y),{'磁倾角 (°)':Math.atan(2*tan(q))/rad,'场强 (μT)':b*hypot(u,v)}]
 }],
 ['coil-meter','磁电式电流表','磁力矩与游丝力矩平衡。改变线圈、电流和磁场，观察指针的阻尼响应。',[f('电流 (mA)',-5,5,3,.1),B,N,choice('观察','表盘','内部线圈')],([i,b,n,j],t)=>{
 const a=i*b*n*.04,K=8,z=a*(1-exp(-4*t)*(cos(K*t)+.5*sin(K*t)));
 return [repeat(41,k=>group(line(0,-230,0,k%5?-220:-210,W,2)+(k%5?'':txt(0,-247,k*2-40,W)),400,312,k*2-40))+group(line(0,0,0,-232,R,5)+(j?repeat(6,k=>ring(0,0,54+k,Y,32+k)):''),400,312,z)+ball(400,312,12,C)+label('N B I S = κ θ   ·   刻度单位 °'),{'偏角 (°)':z,'平衡角 (°)':a,'电流 (mA)':i}]
 },3],
 ['magnetic-flight','带电粒子在磁场中运动','垂直射入匀强磁场。切换电性和磁场方向，比较半径、周期和偏转方向。画面按轨道尺寸适配。',[B,ratio,speed,charge,dir,f('入射角 (°)',0,360,0)],([b,q,v,d,j,a],t)=>{
 const w=b*q*(1-2*d)*(1-2*j),r=v/abs(w),k=min(130,r*21),u=w*t-a*rad;
 return [field(1-2*j)+ring(400,205,k,D)+path(h=>[400+k*sign(w)*sin(w*t*h-a*rad),205-k*sign(w)*cos(w*t*h-a*rad)],Y)+ball(400+k*sign(w)*sin(u),205-k*sign(w)*cos(u),10,Y)+vec(400+k*sign(w)*sin(u),205-k*sign(w)*cos(u),48*cos(u),48*sin(u),'v',G),{'半径 (m)':r,'周期 (s)':tau/abs(w),'加速度 (m/s²)':abs(w)*v}]
 },8],
 ['cyclotron','回旋加速器','正粒子每次过缝增加 qU 的能量。忽略缝宽与相对论效应，以半周为演示单位。',[B,f('加速电压 (V)',100,2000,500,100),f('比荷 (10⁷ C/kg)',1,10,5),f('加速次数',1,20,12)],([b,U,q,n],t)=>{
 const k=min(n-1,Math.floor(t*n/6)),r=(j:number)=>155*sqrt((j+1)/n);
 let y=190+r(0),svg=shade(194,16,200,355)+shade(406,16,200,355),x=400,Y=y;
 for(let j=0;j<=k;j++){const s=(-1)**j,h=r(j),a=min(1,t*n/6-j)*PI;
 svg+=path(u=>[400+s*h*sin(a*u),y+s*h*(cos(a*u)-1)],C,3,50);x=400+s*h*sin(a);Y=y+s*h*(cos(a)-1);y-=2*s*h}
 return [svg+ball(x,Y,8,R)+label('第 '+(k+1)+' 次加速 · 轨道自动适配'),{'动能 (eV，单电荷)':U*(k+1),'回旋频率 (MHz)':10*b*q/tau,'轨道半径 (cm)':100*sqrt(2*U*(k+1)/(q*1e7))/b}]
 },6],
 ['crossed-drift','复合场与配速法','电场沿上方，磁场向外。将初速度分解成向右的漂移速度和回旋速度，取正比荷 1 C/kg。',[B,f('电场 (V/m)',0,5,2,.1),speed,choice('参考系','地面','随漂移运动')],([b,e,v,j],t)=>{
 const d=e/b,r=(v-d)/b,point=(z:number)=>[(1-j)*d*z+r*sin(b*z),r*(1-cos(b*z))],s=290/max(1,...Array.from({length:81},(_,i)=>{const [x,y]=point(i/10);return max(abs(x),abs(y)*1.9)}));
 const pos=(u:number)=>[400+s*point(u)[0],200+s*point(u)[1]];
 return [field(1)+path(q=>pos(t*q),Y)+ball(pos(t)[0],pos(t)[1],9,Y)+label('v漂 = E / B'),{'漂移速度 (m/s)':d,'回旋半径 (m)':abs(r),'轨迹':abs(r)<1e-8?'无偏转':'回旋叠加漂移'}]
 },8],
 ['hall-probe','霍尔元件','电流沿水平方向，磁场垂直样片。改变载流子种类，观察上、下两侧的电势差。',[I,B,dir,choice('载流子','电子','空穴'),f('厚度 (mm)',.2,3,1,.1),f('浓度 (10²²/m³)',1,20,5)],([i,b,j,k,h,n])=>{
 const U=i*b*(1-2*j)*(2*k-1)/(1.602*h*n)*100;
 return [shade(125,95,550,220)+repeat(9,z=>marker(163+z*59,208,1-2*j)+txt(163+59*z,129,U>0?'+':U<0?'−':'',Y)+txt(163+59*z,294,U>0?'−':U<0?'+':'',Y))+vec(400,53,22*i,0,'I',R)+label('U上 − U下 = IB / (nqd)'),{'霍尔电压 (mV)':U,'上侧':U>0?'高电势':U<0?'低电势':'等电势'}]
 }],
 ['ring-rod','带电圆环与粗糙杆','竖杆上的圆环由静止下落。洛伦兹力提供侧向压力，摩擦随速度增加，逐渐趋于匀速。',[B,ratio,f('摩擦因数',.1,1,.5,.05)],([b,q,m],t)=>{
 const k=b*q*m,u=9.8/k,v=u*(1-exp(-k*t)),y=55+250*(t-v/9.8)/(6-(1-exp(-6*k))/k);
 return [line(160,30,160,364,W,12)+ring(160,y,32,Y,12)+vec(160,y,0,54,'G',R)+vec(160,y,0,-54*v/u,'f',G)+chart(x=>(1-exp(-6*k*x))/(1-exp(-6*k)),C,320,230,330,406)+ball(330+406*t/6,320-230*v/u/(1-exp(-6*k)),7,Y)+txt(530,370,'速度随时间变化',W),{'速度 (m/s)':v,'极限速度 (m/s)':u,'加速度 (m/s²)':9.8-k*v}]
 },6],
 ['lorentz-components','洛伦兹力正交分解','改变速度与磁场的夹角。沿场匀速，垂直于场方向做圆周运动，合成为螺旋线。',[B,ratio,speed,f('夹角 (°)',0,90,55),f('观察角 (°)',0,90,20),choice('情景','螺旋运动','运动导棒与载流子')],([b,q,v,a,h,j],t)=>{
 if(j){
 const u=v*cos(a*rad),w=v*sin(a*rad),P=q*b*u*w;
 return [field(-1)+shade(174,146,440,118)+ball(400,210,11,W)+vec(400,210,14*u,0,'u',C)+vec(400,210,0,-14*w,'v',G)+vec(400,210,-14*w,-14*u,'F',Y)+label('磁力与合速度垂直 · 两个分量的功率相抵'),{'水平比功率 (W/kg)':-P,'竖直比功率 (W/kg)':P,'合功率 (W/kg)':0}]
 }
 const r=v*sin(a*rad)/(q*b),u=v*cos(a*rad),s=min(120/max(.01,r),460/max(.01,6*u)),pos=(z:number)=>[400+s*((z-3)*u*cos(h*rad)+r*sin(z*q*b)*sin(h*rad)),210+s*r*cos(z*q*b)];
 return [vec(80,42,640,0,'B',G)+path(x=>pos(t*x),C)+ball(pos(t)[0],pos(t)[1],10,Y),{'螺距 (m)':tau*u/q/b,'半径 (m)':r,'沿场速度 (m/s)':u}]
 },6],
 ['dc-motor','直流电动机原理','恒速演示。电刷配合换向器每半周反向一次，比较换向前后转矩的方向。',[B,I,N,choice('换向器','接入','旁路')],([b,i,n,j],t)=>{
 const q=t*PI,s=j?1:sign(cos(q)),F=.01*i*n*b*s*cos(q);
 return [shade(90,60,80,220,R)+txt(130,172,'N',W)+shade(630,60,80,220,D)+txt(670,172,'S',W)+group(line(-118,0,118,0,Y,8)+marker(-118,0,sign(i)*s)+marker(118,0,-sign(i)*s),400,160,t*180)+ball(400,160,10,W)+chart(x=>cos(4*PI*x)*(j?1:sign(cos(4*PI*x)))*sign(i),G,345,48)+line(65+670*t/4,288,65+670*t/4,400,Y),{'瞬时转矩 (N·m)':F,'线圈面积 (m²)':.01}]
 },4]
];

const rotor=(q:number)=>shade(110,65,90,130,R)+shade(600,65,90,130,D)+txt(155,138,'N',W)+txt(645,138,'S',W)+vec(215,130,346,0,'B',G)+group(line(-86,0,86,0,Y,8)+ball(-86,0,11,R)+ball(86,0,11,C)+vec(0,0,0,-72,'n',C),400,130,90-q/rad);
const waves=(fn:(x:number)=>number,t:number)=>chart(fn,C,315,72)+line(65+t*670,235,65+t*670,394,Y)+ball(65+t*670,315-72*fn(t),6,Y);
export const induction:Lesson[]=[
 ['flux-change','磁通量与电磁感应','法线与磁场夹角为 θ。线圈转动时，对比单匝磁通量与整组线圈的电动势。',[B,N,A,turn,f('转速 (转/s)',0,1,.25,.05)],([b,n,S,a,h],t)=>{
 const w=tau*h,u=a*rad+w*t,k=S*b/1e4;
 return [rotor(u)+waves(x=>cos(a*rad+w*x*4),t/4)+chart(x=>sin(a*rad+w*x*4)*h,Y,315,72),{'磁通量 (mWb)':1000*k*cos(u),'电动势 (V)':n*k*w*sin(u),'角度 (°)':u/rad%360}]
 },4],
 ['lenz-law','楞次定律','磁铁靠近再远离线圈，观察感应磁场阻碍磁通变化。按轴向场近似，箭头沿线圈轴线。',[choice('靠近线圈的磁极','N','S'),choice('线圈','闭合','断开'),N,ohm],([d,j,n,r],t)=>{
 const a=PI*t/3,x=1.6+cos(a),s=1-2*d,E=-s*n*.003*PI*sin(a)/x**4;
 return [mag(308-97*x,176,158,70,-s)+coil(500,210,14,165,85)+vec(577,210,109*sign(E)*(1-j),0,'B感',Y)+vec(388-97*x,133,70*sin(a),0,'v',G)+label(t<3?'靠近线圈':t===3?'转折点':'远离线圈'),{'感应电动势 (V)':E,'感应电流 (A)':j?0:E/r,'近端磁极':j||abs(E)<1e-8?'无':E>0?'S':'N'}]
 },6],
 ['sliding-rod','导棒与线框','光滑导轨上导棒以初速度向右运动，闭合时磁阻力使其减速。内阻忽略。',[B,L,ohm,speed,f('质量 (kg)',.1,1,.2,.1),choice('回路','闭合','断开')],([b,l,r,v,m,j],t)=>{
 const k=(1-j)*(b*l)**2/(m*r),u=v*exp(-k*t),x=k?(v-u)/k:v*t,X=182+510*x/(6*v),i=(1-j)*b*l*u/r;
 return [field(-1)+line(107,102,724,102,W,7)+line(107,302,724,302,W,7)+line(107,102,107,302,W,6)+shade(90,157,34,84,j?'#071423':R)+line(X,81,X,324,Y,13)+vec(X,70,6*u,0,'v',C)+vec(X,210,-min(90,i*40),0,'F',R)+label('E = BLv　 ·　 Q = ΔEk（损失量）'),{'位移 (m)':x,'速度 (m/s)':u,'电流 (A)':i,'焦耳热 (J)':m*(v*v-u*u)/2}]
 },6],
 ['eddy-current','电磁驱动、阻尼与涡流','用与相对速度成正比的阻力近似涡流效应。旋转磁场拖动圆盘，开槽削弱涡流。',[choice('场景','电磁驱动','电磁制动','开槽制动'),f('角速度 (rad/s)',1,10,4),f('阻尼率 (1/s)',.1,2,.6,.1)],([j,u,k],t)=>{
 const b=j===2?k*.2:k,a=(1-exp(-b*t))/b,w=u*(j?exp(-b*t):1-exp(-b*t)),q=u*(j?a:t-a);
 return [ball(400,199,145,D)+group(line(0,0,130,0,Y,6)+(j===2?repeat(12,i=>group(line(70,0,144,0,'#071423',5),0,0,i*30)):'')+ring(-83,0,30,C)+ring(83,0,30,C),400,199,q/rad)+group(mag(-34,-176,68,36)+mag(-34,140,68,36,-1),400,199,j?0:t*u/rad)+label('黄色标线随盘转动 · 蓝色圆环示意涡流'),{'盘角速度 (rad/s)':w,'磁场角速度 (rad/s)':j?0:u,'角加速度 (rad/s²)':b*((j?0:u)-w)}]
 },6]
];
const volts=f('输入有效值 (V)',10,240,220,5);
export const ac:Lesson[]=[
 ['ac-dynamo','交流电的产生','线圈法线初始沿磁场，演示两个周期。可切换滑环与换向器，比较交流和脉动直流。',[B,N,A,H,choice('引出方式','滑环','换向器')],([b,n,S,h,j],t)=>{
 const q=PI*t,E=tau*h*n*b*S/1e4,fn=(x:number)=>j?abs(sin(x)):sin(x);
 return [rotor(q)+waves(x=>fn(2*tau*x),t/4),{'实际时间 (ms)':500*t/h,'瞬时电压 (V)':E*fn(q),'峰值 (V)':E,'有效值 (V)':E/sqrt(2)}]
 },4],
 ['turns-ratio','变压器','理想变压器接纯电阻负载，比较原副线圈的电压、电流有效值和功率。亮点表示交变磁通方向。',[volts,f('原线圈匝数',50,500,200,10),f('副线圈匝数',10,500,100,10),ohm,choice('负载','接通','断开')],([u,a,b,r,j],t)=>{
 const v=u*b/a,i=(1-j)*v/r;
 return [shade(196,61,408,275)+shade(250,110,300,174,'#081423')+group(coil(-82,0,Math.ceil(a/20),164,52,R),223,200,90)+group(coil(-82,0,Math.ceil(b/20),164,52,Y),577,200,90)+vec(400,84,121*cos(t*PI),0,'Φ',C)+txt(100,208,u+' V',W)+txt(700,208,fmt(v)+' V',W)+label('U₂ / U₁ = N₂ / N₁'),{'副边电压 (V)':v,'原边电流 (A)':i*b/a,'副边电流 (A)':i,'功率 (W)':v*i}]
 },4],
 ['grid-loss','远距离输电','固定送端功率，忽略变压器损耗与线路电抗。比较升压前后的电流和热损耗。',[f('送端功率 (kW)',10,100,60,5),f('送端电压 (kV)',2,20,5),f('线路总电阻 (Ω)',1,30,12),f('升压倍数',1,10,3)],([P,U,r,n],t)=>{
 const i=P/U/n,Q=i*i*r/1000;
 return [repeat(4,k=>group(line(-42,76,0,-72,W)+line(0,-72,42,76,W)+line(-60,-41,60,-41,W)+line(-54,-10,54,-10,W)+line(-24,12,34,60,W)+line(24,12,-34,60,W),106+196*k,155))+repeat(3,k=>path(x=>[106+196*(k+x),114+85*x*(1-x)],Y))+repeat(15,k=>ball(106+588*((k/15+t*i/80)%1),145,4,C))+shade(65,292,670,33,R)+shade(65,292,670*(1-Q/P),33,G)+label('绿色为用户获得的功率，橙色为线路损耗'),{'电流 (A)':i,'升压后损耗 (W)':Q*1000,'未升压损耗 (W)':Q*n*n,'效率 (%)':100*(1-Q/P)}]
 },5],
 ['ac-components','电容、电感与二极管','理想正弦稳态，二极管串联 100 Ω 电阻。蓝色为电压，黄色为电流，各自按峰值归一化。',[choice('元件','电容','电感','二极管'),volts,H,f('电容 (μF)',1,100,20),f('电感 (mH)',10,500,100,10)],([j,u,h,c,l],t)=>{
 const z=[1e6/(tau*h*c),tau*h*l/1000,100][j],fn=(q:number)=>j===2?max(0,sin(q)):cos(q)*(j?-1:1);
 return [chart(x=>sin(4*PI*x),C,208,133)+chart(x=>fn(4*PI*x),Y,208,133)+line(65+670*t/4,38,65+670*t/4,358,W)+label(['电流超前 90°','电流滞后 90°','半波整流'][j]),{'实际时间 (ms)':500*t/h,'瞬时电流 (A)':sqrt(2)*u*fn(PI*t)/z,'电流有效值 (A)':u/z/(j===2?sqrt(2):1)}]
 },4],
 ['radio-wave','电磁波与无线通信','比较载波与调幅信号，观察包络如何保留音频信息。横轴为归一化传播距离。',[f('载波 (MHz)',5,30,15),f('调制度 (%)',0,100,65),choice('接收模式','调幅','检波','载波')],([h,m,j],t)=>{
 const env=(x:number)=>1+m/100*sin(tau*(x-t/3)),fn=(x:number)=>sin(tau*h*(x-t/3));
 return [chart(x=>j===1?env(x)-1:fn(x)*(j?1:env(x)),C,202,85)+(j?'':chart(env,Y,202,85)+chart(x=>-env(x),Y,202,85))+label('传播过程慢放 · 黄色为包络'),{'波长 (m)':300/h,'载波频率 (MHz)':h,'调制度':m/100}]
 },6]
];

const wave=f('波长 (nm)',400,700,550,5),angle=f('入射角 (°)',0,85,40),index=f('折射率',1,2,1.5,.01);
const tint=(l:number)=>'hsl('+((700-l)*.92)+' 96% 60%)';
function fringes(fn:(x:number)=>number,c:string,z:number){
 return repeat(400,i=>`<rect x="${50+i*1.75}" y="48" width="2" height="146" fill="${c}" opacity="${fn((i-200)/200)}"/>`)+chart(x=>fn(2*x-1),c,346,114,50,700)+line(400+350*z,36,400+350*z,360,W,1)+label('上方为条纹，下方为相对光强曲线 · 白线为测量位置')
}
const probe=f('测量位置 (mm)',-10,10,2,.05);
export const optics:Lesson[]=[
 ['school-optics','初中光学','切换平面镜、水面和玻璃，比较反射与折射。反向入射可观察全反射。',[choice('装置','空气到水','水到空气','平面镜','空气到玻璃','玻璃到空气'),angle,choice('法线','显示','隐藏')],([j,a,k])=>{
 const q=a*rad,s=[.75,4/3,0,2/3,1.5][j]*sin(q);
 return [shade(40,206,720,169,j===2?D:'#103762')+line(40,206,760,206,C,4)+(k?'':line(400,25,400,375,W,1))+vec(400-174*sin(q),206-174*cos(q),174*sin(q),174*cos(q),'',Y)+vec(400,206,174*sin(q),-174*cos(q),'',R)+(s>1||j===2?'':vec(400,206,168*s,168*sqrt(1-s*s),'',G))+label('黄 · 入射光　橙 · 反射光　绿 · 折射光'),{'反射角 (°)':a,'折射角':j===2?'—':s>1?'全反射':fmt(Math.asin(s)/rad)+'°'}]
 }],
 ['geometric-rays','几何光学与光路追迹','观察平行玻璃砖两次折射、平行光束通过会聚或发散薄透镜，以及棱镜的色散。',[choice('光具','玻璃砖','凸透镜','凹透镜','三棱镜'),angle,index,f('焦距绝对值 (cm)',5,30,15),f('厚度 (cm)',1,10,5)],([j,a,n,F,d])=>{
 const u=a*rad,r=Math.asin(sin(u)/n),h=d*12,x=280+min(345,h*tan(r));
 if(!j)return [shade(52,127,696,h,'#12435e')+line(280-114*sin(u),127-114*cos(u),280,127,Y)+line(280,127,x,127+h,G)+line(x,127+h,x+114*sin(u),127+h+114*cos(u),Y)+label('玻璃砖两侧介质相同，出射线与入射线平行'),{'折射角 (°)':r/rad,'侧移 (cm)':d*sin(u-r)/cos(r)}];
 if(j===3){
 const alpha=PI/3,dev=(m:number)=>2*Math.asin(min(1,m*sin(alpha/2)))-alpha;
 return [path(z=>[[390,45],[240,306],[540,306],[390,45]][Math.round(z*3)],C,4,3)+line(85,213,294,213,W,6)+line(294,213,486,213,W,4)+repeat(7,i=>line(486,213,718,213+i*18*(n-1),tint(700-50*i)))+label('色散为示意 · 60° 棱镜在最小偏向角条件下'),{'最小偏向角 (°)':dev(n)/rad}]
 }
 const k=j===1?1:-1;
 return [line(60,210,750,210,W,1)+repeat(7,i=>{const h=(i-3)*29;return line(55,210+h,400,210+h,Y)+line(400,210+h,400+10*F,210+h*(1-k),G)+(j===2?line(400,210+h,400-10*F,210,D,1):'')})+(j===1?ring(400,210,25,C,157):repeat(2,k=>path(x=>[400+(k?1:-1)*(6+21*(2*x-1)**2),55+310*x],C)))+ball(400+10*k*F,210,6,R)+label('平行光束 · 红点为焦点'),{'焦距 (cm)':F*k,'焦度 (D)':100*k/F}]
 }],
 ['young-slits','双缝干涉虚拟实验室','改变缝间距、波长和屏距。拖动白色测量线，比较明暗纹与光程差。使用小角度近似。',[wave,f('双缝间距 (mm)',.1,.6,.3,.01),f('屏距 (m)',.5,3,1.5,.1),probe],([l,d,L,x])=>{
 const w=l*L/(1000*d),fn=(u:number)=>cos(PI*u*10/w)**2;
 return [fringes(fn,tint(l),x/10),{'条纹间距 (mm)':w,'光程差 (nm)':1000*x*d/L,'相对光强':fn(x/10)}]
 }],
 ['thin-film','薄膜干涉与表面检测','反射光有一次半波损失。比较劈尖、凹坑和凸起造成的条纹弯曲。',[wave,index,f('劈尖厚端 (μm)',.2,4,1,.1),choice('表面','平整','凹坑','凸起')],([l,n,h,j])=>{
 const d=(x:number,y:number)=>h*x+(j===0?0:j===1?.15:-.15)*exp(-60*((x-.6)**2+(y-.5)**2));
 const stripe=(x:number,y:number)=>sin(tau*n*d(x,y)*1000/l)**2;
 return [repeat(24,k=>repeat(126,i=>`<rect x="${54+i*5.5}" y="${30+k*10}" width="6" height="11" fill="${tint(l)}" opacity="${stripe(i/126,k/24)}"/>`))+path(q=>[54+693*q,359-18*d(q,.5)],W)+line(54,359,747,359,C)+label('纵向放大显示膜厚截面'),{'相邻暗纹厚度差 (nm)':l/2/n,'厚端光程差 (nm)':2*n*h*1000}]
 }],
 ['slit-diffraction','光的衍射','拖动白线测量光强，调窄单缝观察中央亮纹展宽。可切换双缝，观察单缝衍射包络对干涉条纹的影响。',[wave,f('缝宽 (mm)',.05,.4,.2,.01),f('屏距 (m)',.5,3,1,.1),probe,choice('光阑','单缝','双缝，间距为缝宽两倍')],([l,a,L,x,j])=>{
 const w=l*L/(1000*a),fn=(u:number)=>{const q=PI*u*10/w;return (q?sin(q)/q:1)**2*(j?cos(2*q)**2:1)};
 return [fringes(fn,tint(l),x/10),{'中央包络宽度 (mm)':2*w,'相对光强':fn(x/10)}]
 }],
 ['polar-light','光的偏振','自然光通过第一片后强度减半。旋转检偏器或在两片之间插入第三片，比较透射光强。',[turn,choice('中间偏振片','移除','插入'),f('中间夹角 (°)',0,180,45),wave],([a,j,h,l])=>{
 const I=.5*(j?(cos(h*rad)*cos((a-h)*rad))**2:cos(a*rad)**2);
 const disk=(x:number,q:number)=>ring(x,177,90,C)+group(repeat(13,i=>{const k=(i-6)*13,y=sqrt(8100-k*k);return line(k,-y,k,y,D,5)})+line(0,-88,0,88,W,4),x,177,q);
 return [disk(145,0)+(j?disk(397,h):'')+disk(650,a)+shade(72,315,656,32)+shade(72,315,1312*I,32,tint(l))+label('亮条满格对应自然光入射强度的 50%'),{'透射率 (%)':100*I,'检偏角 (°)':a}]
 }]
];

const temp=f('温度 (K)',150,600,300,5),radius=f('粒子半径 (μm)',.5,4,1,.1);
const rand=(i:number)=>{const x=sin(673*i+43)*8345;return x-Math.floor(x)};
const fold=(u:number)=>1-abs((u%2+2)%2-1);
function gas(w:number,T:number,t:number,n=60){
 return shade(79,75,w,260,'#123040')+repeat(n,i=>ball(86+(w-14)*fold(rand(i)+t*cos(i)*sqrt(T/300)),85+235*fold(rand(i+30)+t*sin(i)*sqrt(T/300)),4,i%2?C:Y))
}
export const thermal:Lesson[]=[
 ['phase-heat','物态变化与加热曲线','标准大气压下，从 −20 °C 的冰加热到水完全汽化。横轴为吸热量，平台对应相变。演示时间已压缩。',[f('质量 (g)',10,200,50,5),f('加热功率 (W)',100,1000,500,50),choice('方向','加热','冷却')],([m,P,j],t)=>{
 const u=j?1-t/8:t/8,h=u*3056;
 const T=(h:number)=>h<42?h/2.1-20:h<376?0:min(100,(h-376)/4.2);
 return [chart(x=>T(x*3056)/100,C,292,211)+ball(65+670*u,292-2.11*T(h),10,Y)+label('冰　→　冰水共存　→　水　→　汽液共存'),{'温度 (°C)':T(h),'实际时间 (s)':m*3056*t/8/P,'状态':h<42?'冰':h<376?'冰水共存':h<796?'水':h<3056?'汽液共存':'水蒸气'}]
 },8],
 ['entropy-mix','扩散与熵增','隔板移开后，两色分子混合。比较不同温度和介质的扩散速度，用左右两区的组分比例估算混合程度。',[temp,choice('介质','气体','液体'),choice('隔板','抽出','保留')],([T,j,k],t)=>{
 let n=0,m=0;
 const svg=repeat(164,i=>{const u=rand(i)+t*(j?.08:.35)*cos(i)*sqrt(T/300),x=k?((i%2)+fold(u))/2:fold((u+i%2)/2);
 if(x<.5)i%2?n++:m++;
 return ball(80+640*x,65+270*fold(rand(i+82)+t*(j?.05:.37)*sin(i)),5,i%2?C:R)});
 const e=(x:number)=>x?-x*log(x):0,H=(a:number,b:number)=>e(a)+e(b)-e(a+b);
 return [shade(65,50,670,300,'#0d2639')+svg+line(400,50,400,350,k?W:D,k?6:1)+label('分区混合熵按每粒子计算，存在统计涨落'),{'左侧蓝粒子':n,'左侧橙粒子':m,'混合熵 / kB':(H(n,m)+H(82-n,82-m))/164}]
 },8],
 ['brownian-walk','布朗运动','用二维随机游走近似悬浮微粒运动，固定黏度。切换样本，比较温度和粒径对轨迹的影响。',[temp,radius,f('样本号',1,20,1)],([T,r,k],t)=>{
 const D=.22*T/300/r,s=sqrt(4*D/30);let x=0,y=0;const a=[[0,0]];
 for(let i=0;i<Math.floor(t*30);i++){const h=rand(k*500+i)*tau;x+=s*cos(h);y+=s*sin(h);a.push([x,y])}
 const scale=min(42,164/max(1,...a.map(([x,y])=>hypot(x,y))));
 return [ring(400,205,190,C)+path(u=>{const [x,y]=a[Math.round(u*(a.length-1))];return [400+x*scale,205+y*scale]},Y,2,max(1,a.length-1))+ball(400+x*scale,205+y*scale,5+r*3,C),{'位移 (μm)':hypot(x,y),'理论均方位移 (μm²)':4*D*t,'扩散系数 (μm²/s)':D}]
 },10],
 ['molecular-force','分子间作用力与势能','拖动曲线上的黄线调节分子间距，对比引力、斥力与合力。以平衡距离和势阱深度为单位。',[f('间距 r/r₀',.85,2,.99,.01),choice('曲线','势能','合力','引力和斥力')],([r,j])=>{
 const force=(x:number)=>12*(x**-13-x**-7),U=(x:number)=>x**-12-2*x**-6,x=65+670*(r-.85)/1.15;
 return [ball(247,85,35,C)+ball(247+r*154,85,35,R)+vec(247+r*154,85,95*Math.tanh(force(r)/3),0,'F',Y)+chart(q=>{const h=.85+1.15*q;return Math.tanh(j===0?U(h):j===1?force(h)/6:-2*h**-7)},C,260,91)+(j===2?chart(q=>Math.tanh(2*(.85+1.15*q)**-13),R,260,91):'')+line(x,149,x,365,Y)+label('竖轴压缩显示 · 黄线标记当前距离'),{'约化势能':U(r),'约化合力':force(r),'表现':r===1?'平衡':r>1?'吸引':'排斥'}]
 }],
 ['oil-layer','油膜法估测分子大小','假设油膜为单分子层。由溶液浓度、每毫升滴数和方格计数估算直径，超过半格记一格。',[f('稀释倍数',100,1000,500,50),f('每毫升滴数',20,100,50),f('油膜直径 (cm)',6,16,12,.5),choice('网格','1 cm','0.5 cm','手动计数'),f('手动格数 (1 cm²)',10,250,112)],([n,d,r,j,m])=>{
 const z=j===1?.5:1,h=16/z;
 let count=0;
 for(let a=0;a<h;a++)for(let b=0;b<h;b++)if(hypot(a+.5-h/2,b+.5-h/2)*z<r/2)count++;
 const S=j===2?m:count*z*z;
 return [ball(400,190,r*10,'#147f85')+repeat(h+1,i=>line(240+i*20*z,30,240+i*20*z,350,W,1)+line(240,30+i*20*z,350+210,30+i*20*z,W,1))+label('自动计数采用格心近似 · d = V / S'),{'估算面积 (cm²)':S,'纯油体积 (nL)':1e6/n/d,'分子直径 (nm)':1e7/n/d/S}]
 }],
 ['ideal-law','理想气体与热力学','以 300 K、100 kPa、10 L 为初态。切换等容、等压或等温过程，观察 p–V 图上的状态点。',[choice('过程','等容','等压','等温'),temp,f('等温目标体积 (L)',5,18,15,.5)],([j,T,V],t)=>{
 const state=(z:number)=>{const a=j===2?300:300+(T-300)*z,b=j===0?10:j===1?a/30:10+z*(V-10);return [a,b,a/b*10/3]};
 const [a,b,p]=state(t/5);
 return [gas(16*b,a,t)+line(450,36,450,330,W)+line(450,330,750,330,W)+path(x=>[450+14*state(x)[1],330-state(x)[2]*1.35],G)+ball(450+14*b,330-p*1.35,8,Y)+txt(450,25,'p',W)+txt(758,352,'V',W)+label('初态 p₀V₀ = 1000 J'),{'温度 (K)':a,'压强 (kPa)':p,'体积 (L)':b,'对外做功 (J)':j===2?1000*log(b/10):j===1?100*(b-10):0}]
 },5],
 ['gas-piston','理想气体活塞实验室','封闭气体初态为 300 K、100 kPa，初长 20 cm。忽略摩擦，调节重物和方向观察平衡位置。',[temp,f('负载 (kg)',0,5,2,.1),f('活塞面积 (cm²)',10,50,20),choice('朝向','开口向上','水平','开口向下')],([T,m,S,j],t)=>{
 const p=100+(1-j)*98*m/S,h=20*100/p*T/300,w=32+196*h/80;
 return [group(group(gas(w,T,t)+shade(79+w,68,17,274,W)+shade(96+w,157,49,90,Y)+vec(129+w,202,52*(j-1),0,'',R),-130-w/2,-206),400,210,(j-1)*90),{'平衡压强 (kPa)':p,'气柱长度 (cm)':h,'体积 (L)':h*S/1000}]
 },5],
 ['mercury-gas','水银柱与封闭气体','以水平时 76 cmHg、300 K、20 cm 为气体初态。改变开口倾角，比较水银柱两端压强差。',[f('开口倾角 (°)',-90,90,30),f('水银长度 (cm)',1,20,10),f('大气压 (cmHg)',60,85,76),temp],([a,h,p,T])=>{
 const P=p+h*sin(a*rad),l=20*76/P*T/300,k=min(4,320/(l+h));
 return [group(shade(-165,-21,330,42)+shade(-161,-18,l*k,36,'#197687')+shade(-161+l*k,-18,h*k,36,W)+txt(184,5,'开口',Y),400,210,-a)+txt(117,64,'Hg',W),{'液面高度差 (cm)':h*sin(a*rad),'气体压强 (cmHg)':P,'气柱长度 (cm)':l}]
 }],
 ['four-stroke','四冲程内燃机','观察进气、压缩、做功和排气。汽油机火花点火，柴油机压燃。下方给出理想奥托或柴油循环热效率。',[choice('类型','汽油机','柴油机'),f('压缩比',6,22,10),f('转速 (rpm)',600,3600,1200,100)],([j,r,n],t)=>{
 const q=PI*t/2,k=min(3,Math.floor(t/2)),x=400+58*sin(q),y=306-58*cos(q),h=y-sqrt(149**2-(x-400)**2);
 return [shade(312,45,176,h-45,[D,'#186376','#b34123','#665649'][k])+line(312,46,312,240,W,6)+line(488,46,488,240,W,6)+shade(313,h,174,26,W)+ring(400,306,58,D)+line(400,h+14,x,y,Y,10)+line(400,306,x,y,R,14)+ball(x,y,9,W)+repeat(2,i=>shade(321+i*112,37+((i?3:0)===k?20:0),47,10,G))+txt(622,190,['进气','压缩','做功','排气'][k],W)+txt(625,242,j?'压燃':'火花点火',Y)+label('演示两周 · 柴油循环截止比取 2'),{'实际时间 (ms)':15000*t/n,'曲轴转角 (°)':90*t,'理想效率 (%)':100*(1-(j?(2**1.4-1)/1.4:1)/r**.4)}]
 },8],
 ['matter-structure','固体与液体','比较晶体与液体微观排列，或选择毛细现象，观察接触角改变时液面上升或下降。',[choice('模块','晶体','液体','毛细现象','表面张力'),temp,f('管半径 (mm)',.2,3,1,.1),f('接触角 (°)',0,180,40),f('表面张力 (mN/m)',20,90,72)],([j,T,r,a,s],t)=>{
 const h=2*s*cos(a*rad)/9.8/r,y=210-1.7*h;
 if(j===2)return [shade(148,210,504,142,'#175274')+shade(400-r*18,y,36*r,352-y,'#248bab')+repeat(2,i=>line(400+(i?1:-1)*18*r,39,400+(i?1:-1)*18*r,322,W,4))+label('液面高度相对于槽内液面'),{'毛细高度 (mm)':h}];
 if(j===3)return [ring(400,204,119,C)+repeat(12,i=>group(vec(119,0,-s,0,'',Y),400,204,i*30))+label('球形液滴 · 单界面'),{'附加压强 (Pa)':2*s/r}];
 return [repeat(135,i=>{const q=t*sqrt(T/300);return ball(j?100+600*fold(rand(i)+.17*q*cos(i)):120+i%15*40+4*sin(i+q*8),j?50+310*fold(rand(2*i)+.17*q*sin(i)):64+36*Math.floor(i/15)+4*cos(i+q*7),10,j?C:G)})+label(j?'无规则运动':'围绕平衡位置振动'),{'温度 (K)':T,'排列':j?'无长程有序':'周期性有序'}]
 },6]
];
