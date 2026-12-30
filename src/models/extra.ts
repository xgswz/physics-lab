import {ball,blue,green,red,ink,light,line,rect,vec,txt,group,repeat,fmt,choice,type Lesson,type Field} from './forces.ts';
const {cos,sin,sqrt,hypot,PI,max,min,abs,exp}=Math,g=9.8,tau=2*PI;
const f=(label:string,l:number,h:number,v:number,s=1):Field=>[label,l,h,s,v];
const m=f('质量 (kg)',1,10,2),v=f('速度 (m/s)',1,10,4),k=f('劲度 (N/m)',10,100,40,5),mu=f('摩擦因数',0,.6,.2,.05);
const ground=line(45,314,755,314,ink,4);
const coil=(x:number,y:number,w:number)=>`<polyline fill="none" stroke="${green}" stroke-width="3" points="${repeat(25,j=>[x+w*j/24,y+(j%2?12:-12)].join(',')+' ')}"/>`;
function graph(fn:(u:number)=>number,y=205,h=110,c=blue,width=680){
 return line(60,y,740,y,'#a5bdc6',1)+`<polyline fill="none" stroke="${c}" stroke-width="3" points="${repeat(301,j=>[60+width*j/300,y-h*fn(j/300)].join(',')+' ')}"/>`;
}
const bar=(j:number,x:number,name:string,c:string)=>txt(120,315+j*48,name)+rect(210,296+j*48,480,23,'white')+rect(210,296+j*48,max(0,x)*480,23,c);
const ring=(x:number,y:number,r:number,c=blue)=>`<circle cx="${x}" cy="${y}" r="${r}" stroke="${c}" stroke-width="2" fill="none"/>`;
const V=f('电压 (V)',1,24,6),R=f('电阻 (Ω)',1,100,20);
export const energy:Lesson[]=[
 ['pair-work','相互作用力做功','两等质量物块压缩轻弹簧后由静止释放，观察首次恢复原长前的能量转化。',[m,k,f('压缩量 (cm)',5,30,20)],([m,k,d],t)=>{
 const w=sqrt(2*k/m),q=min(t*w,PI/2),E=k*(d/100)**2/2,x=180-4*d*cos(q);
 return [line(70,225,730,225)+coil(400-x,195,2*x)+rect(340-x,165,60,60)+rect(400+x,165,60,60)+bar(0,cos(q)**2,'弹性势能',green)+bar(1,sin(q)**2,'总动能',red),{'每块获功 (J)':E*sin(q)**2/2,'剩余势能 (J)':E*cos(q)**2,'恢复时间 (s)':PI/(2*w)}]
 },1.2],
 ['gravity-power','重力功与功率','比较相同落差下的自由落体与光滑斜面。抵达终点后停止计时。',[m,f('高度 (m)',1,8,4),f('坡角 (°)',25,75,40)],([m,h,a],t)=>{
 const s=sin(a*PI/180),T=sqrt(2*h/g),X=190+245/Math.tan(a*PI/180),u=min(1,t/T)**2,z=min(1,t*s/T)**2;
 return [line(190,65,X,310)+ground+ball(190,65+245*u,12,blue)+ball(190+(X-190)*z,65+245*z,12,red)+txt(400,370,'蓝色自由下落 · 橙色沿斜面下滑'),{'自由落体功 (J)':m*g*h*u,'斜面重力功 (J)':m*g*h*z,'自由落体平均功率 (W)':m*g*h/T,'斜面平均功率 (W)':m*g*h*s/T}]
 },3.1],
 ['energy-gates','机械能守恒与双光电门','小球从上门静止释放，比较势能减少量与动能增加量。阻力恒定且向上。',[m,f('门距 (m)',1,10,5),f('阻力 (N)',0,5,0,.5)],([m,h,F],t)=>{
 const a=g-F/m,y=min(h,a*t*t/2);
 return [repeat(2,j=>rect(290,50+195*j,220,10)+txt(554,63+j*195,j?'下门':'上门'))+ball(400,55+195*y/h)+bar(0,y/h,'势能减少',blue)+bar(1,a*y/(g*h),'动能增加',red),{'重力功 (J)':m*g*y,'动能 (J)':m*a*y,'损失 (J)':F*y,'速率 (m/s)':sqrt(2*a*y)}]
 },2.1],
 ['engine-start','机车启动','低速时牵引力受限，达到额定功率后保持恒功率。图为速度随时间变化。',[f('质量 (t)',1,5,2),f('额定功率 (kW)',10,80,40),f('最大牵引力 (kN)',4,10,6),f('阻力 (kN)',1,3,2)],([m,P,F,r],t)=>{
 let u=0;const speeds=[0];
 for(let j=0;j<600;j++){const a=(min(F,P/(u||1e-10))-r)/m;u+=a*.02;speeds.push(u)}
 u=speeds[Math.round(t*50)];
 return [graph(q=>speeds[Math.round(q*600)]/speeds[600],316,230)+line(60+680*t/12,75,60+680*t/12,316,red)+txt(400,365,'时间 0 至 12 s · 橙线为当前时刻'),{'速度 (m/s)':u,'牵引功率 (kW)':min(F*u,P),'加速度 (m/s²)':(min(F,P/(u||1e-10))-r)/m,'极限速度 (m/s)':P/r}]
 },12],
 ['friction-path','摩擦功与路径','物块沿直斜面匀速下滑，无其他法向力。摩擦功的大小等于 μmg 乘水平投影。',[m,mu,f('水平距离 (m)',1,8,5),f('高度 (m)',1,5,3)],([m,k,x,h],t)=>{
 const L=hypot(x,h),u=t/5;
 return [line(130,310-h*49,130+x*67,310)+line(130,310,130+x*67,310,red,5)+ball(130+x*67*u,310-h*49*(1-u))+txt(400,370,'橙色为水平投影'),{'路程 (m)':L*u,'投影 (m)':x*u,'摩擦力 (N)':k*m*g*x/L,'摩擦功 (J)':-k*m*g*x*u}]
 },5],
 ['ramp-energy','斜面往返与能量','沿粗糙斜面上滑再返回起点。坡角大于摩擦角，起点为势能零点。',[m,v,mu,f('坡角 (°)',35,65,40)],([m,v,k,a],t)=>{
 const q=a*PI/180,A=g*(sin(q)+k*cos(q)),B=g*(sin(q)-k*cos(q)),H=v*v/2/A,d=min(max(0,t-v/A),sqrt(2*H/B)),u=t<v/A?v-A*t:-B*d,x=t<v/A?v*t-A*t*t/2:H-B*d*d/2;
 return [line(180,250,180+195/Math.tan(q),55)+ball(180+195*x/H/Math.tan(q),250-195*x/H)+bar(0,u*u/v/v,'动能',blue)+bar(1,2*g*x*sin(q)/v/v,'势能',green),{'速度 (m/s)':u,'动能 (J)':m*u*u/2,'势能 (J)':m*g*x*sin(q),'生热 (J)':max(0,m*(v*v-u*u)/2-m*g*x*sin(q))}]
 },6],
 ['pulley-speed','双滑轮关联速度','两端物块向下为正，中央动滑轮的速度由总绳长不变确定。',[f('左端速度 (m/s)',-2,2,1,.1),f('右端速度 (m/s)',-2,2,.5,.1)],([a,b],t)=>{
 const v=-(a+b)/2,y=235+18*v*t;
 return [repeat(2,j=>{const x=335+130*j,Y=235+18*(j?b:a)*t;return ball(x,66,30,light)+line(x+(j?30:-30),66,x+(j?30:-30),Y)+rect(x+(j?5:-55),Y,50,42)+line(x+(j?-30:30),66,400+(j?35:-35),y)})+ball(400,y,35)+txt(400,395,'左端速度 + 右端速度 + 2 × 中心速度 = 0'),{'中心速度 (m/s)':v,'中心位移 (m)':v*t}]
 },3],
 ['rod-guide','靠墙滑杆与能量','均匀杆两端受光滑水平、竖直导轨约束。从给定倾角静止释放，调节当前转过的比例。',[m,f('杆长 (m)',1,5,2),f('初始倾角 (°)',30,85,60),f('转过比例 (%)',0,100,50)],([m,L,a,p])=>{
 const q=a*PI/180,b=q*(1-p/100),x=230+265*cos(b),y=315-265*sin(b),h=L*(sin(q)-sin(b))/2;
 return [ground+line(230,30,230,315)+line(230,y,x,315,green,9)+ball((230+x)/2,(y+315)/2,10,red),{'重心下降 (m)':h,'动能 (J)':m*g*h,'角速度 (rad/s)':sqrt(6*g*h)/L}]
 }]
];

const A=f('甲质量 (kg)',1,8,2),B=f('乙质量 (kg)',1,8,3),e=f('恢复系数',0,1,.8,.05);
export function impact(a:number,b:number,u:number,v:number,e:number){
 const c=(a*u+b*v)/(a+b);return [c-b*e*(u-v)/(a+b),c+a*e*(u-v)/(a+b),c];
}
function collision([a,b,u,e=1,v=0,j=0]:number[],t:number,mode:number):ReturnType<Lesson[4]>{
 const [x,y,c]=impact(a,b,u,v,e),s=t-2,U=(s<0?u:x),W=(s<0?v:y),r=j?c:0;
 const P=a*U+b*W,E=(a*U**2+b*W**2)/2;
 const X=376+14*s*(U-r),Y=424+14*s*(W-r);
 const data:Record<string,number>[]=[{'系统动量':P,'总动能 (J)':E,'损失动能 (J)':(a*u*u+b*v*v)/2-E},{'碰前动量':a*u+b*v,'碰后动量':a*x+b*y,'甲末速 (m/s)':x,'乙末速 (m/s)':y},{'质心对地速度':c,'甲相对速度':U-r,'乙相对速度':W-r},{'甲速度 (m/s)':U,'乙速度 (m/s)':W,'分离速率 (m/s)':y-x}];
 return [ground+ball(X,290,24,blue)+ball(Y,290,24,red)+txt(X,244,'甲')+txt(Y,244,'乙')+vec(X,193,(U-r)*8,0,'',blue)+vec(Y,139,(W-r)*8,0)+txt(400,66,(s<0?'碰撞前':'碰撞后')+' · 2 s 碰撞'),data[mode]]
}
export const momentum:Lesson[]=[
 ['collision-energy','动量与能量','一维碰撞，乙初始静止。降低恢复系数，比较碰撞前后的动能与动量。动量单位 kg·m/s。',[A,B,v,e],(p,t)=>collision(p,t,0),4],
 ['person-boat','人船模型与质心','忽略水阻，人相对船走过全长。橙点标记水平质心。',[f('人质量 (kg)',30,100,60),f('船质量 (kg)',30,200,90),f('船长 (m)',2,10,6)],([a,b,L],t)=>{
 const d=t/5,x=-a*d/(a+b),X=300+300*x,Y=X+300*d;
 return [rect(25,302,750,62,'#bcdeed')+rect(X-22,265,344,46)+ball(Y,163,20)+line(Y,183,Y,265,green,12)+ball(300+150*b/(a+b),285,8,red),{'船位移 (m)':L*x,'人位移 (m)':L*(d+x),'质心位移 (m)':0}]
 },5],
 ['water-jet','水流冲击挡板','水流沿水平方向入射，比较沿板排出和原速反弹时的水平冲力。',[v,f('截面积 (cm²)',1,20,5),choice('出流','沿板排出','反向弹回')],([u,S,j],t)=>[rect(580,65,24,290)+repeat(16,i=>{const q=(i+u*t)%16;return ball(80+min(q,10)*49-j*max(q-10,0)*43,207+min(1,max(q-10,0))*50+(1-j)*max(0,q-11)*14,5+S*.35,blue)})+vec(605,200,102,0,'F'),{'质量流率 (kg/s)':.1*S*u,'冲力 (N)':.1*S*u*u*(1+j)}],5],
 ['verify-momentum','验证动量守恒','光滑气垫导轨，输入两车质量与初速度。以向右为正，比较碰前后动量总和，单位 kg·m/s。',[A,B,v,e,f('乙初速 (m/s)',-5,0,-2)],(p,t)=>collision(p,t,1),4],
 ['collision-frame','质心系中的碰撞','切换地面系和质心系，对比各球相对所选参考系的速度，单位 m/s。',[A,B,v,e,f('乙初速 (m/s)',-5,0,-2),choice('参考系','地面','质心')],(p,t)=>collision(p,t,2),4],
 ['box-bounce','箱中反复碰撞','光滑水平面，球与自由移动的箱壁弹性碰撞。箱长按球心可移动距离计算。',[A,B,v,f('箱长 (m)',2,8,5)],([a,b,u,L],t)=>{
 const s=u*t/L,n=Math.floor(s),z=n%2?1-s+n:s-n,c=a*u/(a+b),X=400+260*(z-1);
 return [rect(190,136,420,154)+ball(215+370*z,212,21)+vec(215+370*z,212,n%2?-60:60,0)+txt(400,355,'随箱观察 · 甲为球，乙为箱'),{'碰撞次数':n,'球对地速度 (m/s)':c+(n%2?-1:1)*b*u/(a+b),'箱对地速度 (m/s)':n%2?2*c:0}]
 },6],
 ['cradle','牛顿摆','五个等质量球，理想弹性碰撞和小角度近似。观察摆起球数与高度。',[f('释放球数',1,2,1),f('摆长 (m)',.3,2,1,.1),f('初始角 (°)',3,15,12)],([n,L,a],t)=>{
 const q=-a*PI/180*cos(sqrt(g/L)*t);
 return [line(180,65,620,65)+repeat(5,j=>{const x=280+60*j,h=(q<0?j<n:j>=5-n)?q:0;return line(x,65,x+230*sin(h),65+230*cos(h))+ball(x+230*sin(h),65+230*cos(h),30,h?green:light)}),{'周期 (s)':tau*sqrt(L/g),'摆起高度 (cm)':100*L*(1-cos(q)),'参与摆动球数':n}]
 },6],
 ['collision-types','弹性与非弹性碰撞','恢复系数为 1 时动能守恒，为 0 时两球共速。',[A,B,v,e],(p,t)=>collision(p,t,3),4],
 ['momentum-spring','双球与轻弹簧','两球始终连接，在质心系中观察初始相对运动转化为弹性势能。',[A,B,v,k],([a,b,u,K],t)=>{
 const M=a*b/(a+b),w=sqrt(K/M),q=sin(w*t),x=250+120*b*q/(a+b),y=550-120*a*q/(a+b);
 return [coil(x,210,y-x)+ball(x,210,25)+ball(y,210,25,red)+txt(400,80,'质心系 · 弹簧形变按比例放大或缩小'),{'压缩量 (m)':u*q/w,'弹性势能 (J)':M*u*u*q*q/2,'质心对地速度 (m/s)':a*u/(a+b)}]
 },6],
 ['pi-impact','碰撞次数与圆周率','重块向左撞轻块，左侧有固定墙，均为完全弹性碰撞。进度按碰撞序号播放，非真实时间。',[choice('重轻质量比','1','100','10000')],([n],t)=>{
 const M=100**n,states=[[0,-1]];
 let x=0,y=-1;
 while(x<0||x>y){if(x<0)x=-x;else [x,y]=impact(1,M,x,y,1);states.push([x,y])}
 const j=Math.floor((states.length-1)*t/8);[x,y]=states[j];
 return [ground+rect(112,65,18,246,ink)+rect(180,244,70,70)+rect(430,164,150,150,'#f8ca89')+vec(215,211,90*Math.sign(x),0,'',blue)+vec(505,123,90*Math.sign(y),0)+txt(400,378,'方向示意 · 第 '+j+' 次碰撞后'),{'累计次数':j,'最终次数':states.length-1,'次数 / √质量比':(states.length-1)/sqrt(M),'轻块速度':x,'重块速度':y}]
 },8],
 ['collision-plane','二维弹性碰撞','等质量光滑球，乙静止。沿接触法线转移速度分量，比较两球出射方向。',[v,f('法线夹角 (°)',0,85,30)],([u,a],t)=>{
 const q=a*PI/180,c=cos(q),s=sin(q),z=max(0,t-2)*14*u;
 return [line(100,240,380,240,light)+line(380,240,380+z*s*s,240+z*s*c,blue)+ball(380+min(0,t-2)*14*u+z*s*s,240+z*s*c,16,blue)+ball(380+32*c+z*c*c,240-32*s-z*c*s,16,red),{'甲末速 (m/s)':u*s,'乙末速 (m/s)':u*c,'末速度夹角':a?'90°':'甲静止'}]
 },4],
 ['double-well','平行杆与弹簧势能','上杆固定端和下杆滑块由弹簧相连。拖动滑块位置，比较势能曲线的极小值。',[k,f('杆距 (cm)',10,40,20),f('原长 (cm)',10,45,35),f('横坐标 (cm)',-50,50,10)],([K,d,L,x])=>{
 const E=(z:number)=>K*((hypot(z,d)-L)/100)**2/2,H=max(E(0),E(50));
 return [line(60,45,740,45)+line(60,45+3*d,740,45+3*d)+line(400,45,400+x*6.8,45+d*3,green,5)+ball(400+x*6.8,45+d*3)+graph(q=>E(q*100-50)/H,360,147)+ball(400+x*6.8,360-147*E(x)/H,7,red),{'势能 (J)':E(x),'稳定位置 (cm)':L>d?'±'+fmt(sqrt(L*L-d*d)):'0'}]
 }]
];

const hz=f('频率 (Hz)',.5,3,1,.1),amp=f('振幅 (cm)',1,10,6),lambda=f('波长 (m)',1,6,3,.1),phase=f('相位差 (°)',0,360,90,5);
function field(fn:(x:number,y:number)=>number){
 return repeat(40,i=>repeat(20,j=>{const z=fn(i+.5,j+.5);return `<rect x="${40+i*18}" y="${30+j*18}" width="18.5" height="18.5" fill="${z>0?blue:red}" opacity="${abs(z).toFixed(2)}"/>`}))
}
export const waves:Lesson[]=[
 ['oscillator','弹簧振子','从最大位移处静止释放。图中橙色箭头表示回复力。',[m,k,amp],([m,K,A],t)=>{
 const w=sqrt(K/m),x=A*cos(w*t),X=400+19*x;
 return [ground+line(90,130,90,310,ink,9)+coil(90,275,X-130)+rect(X-40,236,80,78)+vec(X,200,-18*x,0,'F')+line(400,115,400,328,green),{'位移 (cm)':x,'速度 (cm/s)':-A*w*sin(w*t),'周期 (s)':tau/w,'回复力 (N)':-K*x/100}]
 },6],
 ['pendulum','单摆','小角度下忽略阻力，比较摆长和重力加速度对周期的影响。',[f('摆长 (m)',.2,2,1,.1),f('初始角 (°)',1,10,8),f('重力加速度',1,20,9.8,.1)],([L,a,G],t)=>{
 const w=sqrt(G/L),q=a*cos(w*t),h=120+100*L,x=400+h*sin(q*PI/180),y=43+h*cos(q*PI/180);
 return [line(270,43,530,43)+line(400,43,400,383,light)+line(400,43,x,y)+ball(x,y,20),{'摆角 (°)':q,'周期 (s)':tau/w,'频率 (Hz)':w/tau}]
 },6],
 ['wave-travel','振动与横波','波沿水平方向传播，红色质点只做竖直振动。图宽代表 12 m。',[hz,amp,lambda],([n,A,L],t)=>{
 const y=(u:number)=>A*sin(tau*(n*t-12*u/L));
 return [graph(u=>y(u)/10)+repeat(61,j=>ball(60+680*j/60,205-11*y(j/60),j===30?10:4,j===30?red:green))+vec(320,48,160,0,'v'),{'波速 (m/s)':n*L,'周期 (s)':1/n,'红点位移 (cm)':y(.5)}]
 },5],
 ['wave-sources','双源机械波干涉','两个同相点源，忽略衰减。颜色代表合位移的正负，每格代表 1 m。',[lambda,hz,f('源间距 (m)',4,20,10)],([L,n,d],t)=>{
 const h=(x:number,y:number)=>sin(tau*(n*t-hypot(x,y)/L));
 return [field((x,y)=>(h(x-20+d/2,y-10)+h(x-20-d/2,y-10))/2)+ball(400-d*9,210,7)+ball(400+d*9,210,7),{'波速 (m/s)':n*L,'中垂线振幅':'单源的 2 倍'}]
 },4],
 ['wave-add','波的叠加','蓝线与橙线为同向传播的两列波，绿色为合波。',[hz,phase,amp],([n,p,A],t)=>{
 const a=(x:number)=>tau*(n*t-2*x),q=p*PI/180;
 return [graph(x=>sin(a(x)),103,A*6)+graph(x=>sin(a(x)+q),103,A*6,red)+graph(x=>sin(a(x))+sin(a(x)+q),291,A*5,green),{'合振幅 (cm)':2*A*abs(cos(q/2)),'周期 (s)':1/n}]
 },4],
 ['plane-waves','平面波干涉','两列等幅同频平面波对称交叉。夹角达到 180° 时形成驻波。',[f('夹角 (°)',0,180,60,5),lambda,hz],([a,L,n],t)=>{
 const q=a*PI/360;
 return [field((x,y)=>sin(tau*(n*t-x*cos(q)/L))*cos(tau*(y-10)*sin(q)/L)),{'加强线间距 (m)':a?L/(2*sin(q)):'处处加强','波速 (m/s)':L*n}]
 },4],
 ['wave-front','纵波与疏密变化','质点沿传播方向往复振动。观察密集区移动和红点的振动范围。',[hz,lambda],([n,L],t)=>[repeat(81,i=>{const x=70+8*i+7*cos(tau*(n*t-i*.15/L));return line(x,123,x,285,i===40?red:blue,i===40?5:2)})+vec(292,70,175,0,'v'),{'波速 (m/s)':n*L,'红点位移 (cm)':13.125*cos(tau*(n*t-6/L))}],4],
 ['diffraction-wave','单缝衍射','观察单缝远场相对强度随方向正弦的变化，中心对应正前方。',[f('缝宽 (cm)',1,20,8,.5),f('波长 (cm)',1,10,3,.5)],([d,L])=>[graph(x=>{const u=PI*d*(2*x-1)/L;return u?(sin(u)/u)**2:1},328,255)+txt(400,375,'sin θ　−1　　　　　　　　0　　　　　　　　1'),{'缝宽 / 波长':d/L,'首个暗纹角 (°)':L<=d?Math.asin(L/d)*180/PI:'无'}]],
 ['doppler','多普勒效应','声源向右匀速移动，前后观察者静止。圆环表示此前发出的波前。',[f('源速度 (m/s)',0,8,5,.5),hz],([v,n],t)=>[repeat(Math.floor(t*n)+1,j=>ring(280+8*v*j/n,210,80*(t-j/n)))+ball(280+8*v*t,210,13,red)+txt(400,395,'介质中波速 10 m/s'),{'前方频率 (Hz)':n*10/(10-v),'后方频率 (Hz)':n*10/(10+v)}],5],
 ['echo','声波与回声测距','声音从左侧发出，在障碍物处反射，演示到第一次返回声源。',[f('距离 (m)',10,150,85),f('声速 (m/s)',300,360,340)],([d,c],t)=>{
 const x=d-abs(d-min(2*d,t*c));
 return [rect(676,68,32,275)+ball(110,210,21)+ball(110+560*x/d,210,11,red)+txt(400,368,'红点表示声脉冲'),{'往返时间 (s)':2*d/c,'已传播 (m)':min(2*d,c*t),'能否区分回声':2*d/c>=.1?'可以':'难以分辨'}]
 },1]
];

const charge=f('电荷量 (nC)',-10,10,4),sep=f('距离 (cm)',5,50,20),E=f('场强 (V/m)',0,1000,300,10);
const plates=(d:number)=>rect(110,202-d,580,12,blue)+rect(110,202+d,580,12,red);
const pair=(a:number,b:number,d:number)=>ball(400-5*d,210,25,a>0?red:blue)+ball(400+5*d,210,25,b>0?red:blue)+txt(400-5*d,218,a,'white')+txt(400+5*d,218,b,'white');
const volt=f('板间电压 (V)',-100,100,40);
export const fields:Lesson[]=[
 ['coulomb-balance','库仑扭秤','小角度近似下，静电力矩与扭转力矩平衡。两球带等量同号电荷，力臂 10 cm。',[f('电荷量 (nC)',1,5,3),f('间距 (cm)',10,40,15),f('扭转系数 (μN·m/rad)',20,100,50)],([q,d,K])=>{
 const F=90*q*q/d**2,a=.1*F/K;
 return [line(180,210,620,210,light)+group(line(-180,0,180,0)+ball(180,0)+ball(-180,0),400,210,a*1800/PI)+ball(580,126-d,22,red)+ball(400,210,6)+txt(400,370,'横杆偏角放大 10 倍'),{'静电力 (μN)':F,'平衡偏角 (°)':a*180/PI}]
 }],
 ['field-map','双点电荷电场','箭头仅表示合场强方向，电荷间距 40 cm。',[charge,f('右电荷 (nC)',-10,10,-4)],([a,b])=>[repeat(15,i=>repeat(7,j=>{
 const x=i-7,y=j-3;if(!y&&abs(x)===2)return '';
 const A=a/hypot(x+2,y)**3,B=b/hypot(x-2,y)**3,u=(x+2)*A+(x-2)*B,w=y*(A+B),L=hypot(u,w)||1;
 return vec(400+50*x,210+50*y,24*u/L,24*w/L,'',green)}))+pair(a,b,20),{'中点场强向右 (V/m)':225*(a-b),'中点电势 (V)':45*(a+b)}]],
 ['coulomb-pair','点电荷间的库仑力','改变符号与距离，观察一对相互作用力。',[charge,f('乙电荷 (nC)',-10,10,-3),sep],([a,b,d])=>{
 const s=Math.sign(a*b);
 return [pair(a,b,d)+vec(400-5*d,152,-84*s,0)+vec(400+5*d,265,84*s,0),{'力的大小 (μN)':90*abs(a*b)/d**2,'作用':s>0?'排斥':s<0?'吸引':'无'}]
 }],
 ['charge-probe','点电荷与试探电荷','取无穷远处为零电势，比较场强和电势随距离的变化。',[charge,sep,f('试探电荷 (nC)',-5,5,1)],([a,d,b])=>[ball(225,210,20,a>0?red:blue)+repeat(5,j=>ring(225,210,30+j*32))+ball(225+9*d,210,10)+vec(225+9*d,178,80*Math.sign(a*b),0,'F'),{'电势 (V)':900*a/d,'场强向右 (V/m)':90000*a/d**2,'电势能 (nJ)':900*a*b/d}]],
 ['scope-tube','示波管与电子偏转','电子匀速水平进入偏转板。正电压表示上板电势较高。忽略边缘场。',[volt,f('加速电压 (V)',850,2000,1000,50)],([u,U])=>{
 const h=180*u/U;
 return [rect(64,183,90,48)+rect(190,90,200,10)+rect(190,300,200,10)+line(154,205,190,205,green)+graph(x=>0,205,0,light)+`<path d="M190 205 Q290 205 390 ${205-h} L690 ${205-4*h}" fill="none" stroke="${green}" stroke-width="4"/>`+line(690,35,690,390)+ball(690,205-4*h,9,red)+txt(400,383,'板长 4 cm · 板距 1 cm · 漂移 6 cm'),{'屏上偏移 (mm)':160*u/U,'电子速度 (km/s)':sqrt(2*1.759e11*U)/1000}]
 }],
 ['scope-signal','示波器波形','横向十格、纵向八格，调节时基与电压挡读出正弦信号。',[f('频率 (Hz)',10,200,50,10),V,f('时基 (ms/格)',1,10,5),f('电压 (V/格)',1,10,2)],([n,u,t,k])=>[repeat(11,j=>line(60+j*68,45,60+j*68,365,light))+repeat(9,j=>line(60,45+j*40,740,45+j*40,light))+graph(x=>u*sin(tau*n*x*t/1000*10)/k,205,40,green),{'周期 (ms)':1000/n,'峰峰值 (V)':2*u,'显示':u>4*k?'超出屏幕':'完整'}]],
 ['conductor','导体静电平衡','孤立带电金属球内部场强为零，表面取外侧极限。球半径 15 cm。',[charge,sep],([q,d])=>[ball(350,210,90,light)+repeat(16,j=>txt(350+79*cos(j*PI/8),217+79*sin(j*PI/8),q>0?'+':q<0?'−':'',red))+ball(350+6*d,210,8),{'电势 (V)':900*q/max(d,15),'场强大小 (V/m)':d<15?0:90000*abs(q)/d**2}]],
 ['dust-filter','静电除尘','带电粉尘沿气流向右，以恒定漂移速度靠近集尘板。通道长 4 m，宽 1 m。',[E,f('风速 (m/s)',1,4,2)],([E,v],t)=>{
 const drift=E*.0005;
 return [plates(130)+repeat(24,j=>{const y=(j+.5)/24,s=min(t,4/v,y/(drift||1e-10));return ball(110+145*v*s,330-240*(y-drift*s),5,drift*s>=y-1e-9?red:ink)}),{'漂移速度 (m/s)':drift,'均匀入射捕集率 (%)':100*min(1,4*drift/v)}]
 },4],
 ['capacitor','平行板电容器','改变极板间距，对比恒压和断开电源两种状态。初始间距 5 mm。',[V,f('板距 (mm)',1,10,5),f('面积 (cm²)',10,200,100),choice('电源','接通','断开')],([V,d,S,j])=>{
 const C=.8854*S/d,U=j?V*d/5:V;
 return [plates(20+d*12)+repeat(7,i=>vec(170+i*75,225+d*12,0,-20-24*d,'',green)),{'电容 (pF)':C,'电压 (V)':U,'电荷量 (pC)':C*U,'场强 (V/m)':1000*U/d}]
 }],
 ['drop-charge','液滴逐次充电','每秒一滴等量电荷落到孤立极板，忽略漏电和场对下落的影响。',[f('单滴电荷 (pC)',1,50,10),f('电容 (pF)',5,100,20)],([q,C],t)=>[plates(110)+ball(400,126+180*(t%1),9,blue)+repeat(Math.floor(t),j=>txt(155+j*47,300,'+',red)),{'已收集滴数':Math.floor(t),'电压 (V)':Math.floor(t)*q/C}],10],
 ['charge-flight','匀强电场中的粒子','水平速度保持不变，场强向上。粒子从原点射入，忽略重力。',[E,f('比荷 (mC/kg)',-10,10,4),v],([E,q,v],t)=>{
 const a=E*q/1000;
 return [line(60,210,740,210,light)+line(60,30,60,390,light)+graph(x=>a*(2*x)**2/2,210,8,blue,68*v)+ball(60+34*v*t,210-4*a*t*t,10,red)+txt(400,405,'横向 0 至 20 m · 纵向 ±20 m'),{'水平位移 (m)':v*t,'竖直位移 (m)':a*t*t/2,'速度 (m/s)':hypot(v,a*t),'加速度 (m/s²)':a}]
 },2],
 ['effective-g','电场与等效重力','匀强电场水平向右。绿色为电场力，蓝色为重力，橙色为合力。',[E,f('比荷 (mC/kg)',-20,20,8)],([E,q])=>{
 const a=E*q/1000;
 return [vec(400,100,a*14,0,'',green)+vec(400,100,0,137.2,'',blue)+vec(400,100,a*14,137.2,'',red)+ball(400,100,10),{'等效加速度 (m/s²)':hypot(g,a),'向右偏角 (°)':Math.atan(a/g)*180/PI}]
 }],
 ['linear-accelerator','直线加速器','质子由静止出发，每跨过一道缝隙获得相同能量。每个漂移管通过时间为半周期。',[f('缝隙电压 (kV)',1,20,5),f('频率 (MHz)',1,10,4),f('加速次数',1,8,5)],([U,n,N])=>{
 let x=48;
 return [repeat(N,j=>{const w=42*sqrt(j+1);x+=w+10;return rect(x-w,150,w,124)+txt(x-w/2,220,j+1)})+line(35,235,751,235,red),{'动能 (keV)':U*N,'末速度 (km/s)':sqrt(2*9.579e7*U*N/1000),'末管长 (cm)':sqrt(2*9.579e7*U*N*1000)/(20000*n)}]
 }],
 ['oil-drop','密立根油滴','带正电油滴，电场向上。忽略浮力，使用有效质量计算悬浮电压。',[f('电荷数',1,20,5),f('质量 (10⁻¹⁵ kg)',1,10,3),f('板压 (V)',0,1000,300,5)],([n,m,U])=>{
 const F=n*1.602e-19*U/.005,W=m*1e-15*g;
 return [plates(140)+ball(400,210,12)+vec(400,210,0,97,'G',blue)+vec(400,210,0,-min(115,97*F/W),'F'),{'板距 (mm)':5,'悬浮电压 (V)':W*.005/(n*1.602e-19),'初始趋势':F>W?'上升':'下降'}]
 }]
];

const wire=(h:number,t:number,speed:number)=>rect(90,210-h,620,2*h)+repeat(36,i=>ball(698-((i%12*50+t*speed)%596),210+(Math.floor(i/12)-1)*h*.6,5,blue))+vec(280,66,240,0,'I')+txt(400,375,'电子漂移方向 ←');
const resistor=(x:number,y:number,r:number)=>rect(x-53,y-18,106,36,'white')+txt(x,y+7,r+' Ω');
const source=(u:number)=>line(120,115,120,330)+line(120,330,390,330)+line(390,300,390,360)+line(410,316,410,344,ink,6)+line(410,330,680,330)+line(680,330,680,115)+txt(400,393,'＋ '+u+' V −');
const r2=f('电阻 R₂ (Ω)',1,100,30);
export const circuits:Lesson[]=[
 ['drift-current','电流的微观表达式','电子漂移方向与传统电流相反。调节电子数密度、横截面积和漂移速率，验证 I = neSv。动画仅示意方向与速率。',[f('数密度 (10²⁸/m³)',1,10,8),f('横截面积 (mm²)',1,10,3),f('漂移速率 (mm/s)',.1,2,.4,.1)],([n,S,v],t)=>[wire(30+S*7,t,v*100),{'电流 (A)':1.602*n*S*v,'电流密度 (A/mm²)':1.602*n*v}],6],
 ['resistivity','电阻定律与微观导电','保持温度不变，改变材料、长度与横截面积。比较相同电压下的电流，电子运动为示意。',[choice('材料','铜','铝','镍铬合金'),f('长度 (m)',1,50,20),f('横截面积 (mm²)',.1,2,.5,.1),V],([j,L,S,U],t)=>{
 const rho=[.017,.028,1.1][j],r=rho*L/S;
 return [wire(24+40*S,t,160*Math.tanh(U/(r*S*30)))+txt(400,117,'L = '+L+' m'),{'ρ (Ω·mm²/m)':rho,'电阻 (Ω)':r,'电流 (A)':U/r}]
 },6],
 ['circuit-lab','电路实验室','切换串联和并联，断开或闭合干路开关。忽略导线和电源内阻。',[V,R,r2,choice('连接','串联','并联'),choice('开关','闭合','断开')],([u,a,b,j,off])=>{
 const r=j?a*b/(a+b):a+b,I=off?0:u/r;
 return [source(u)+line(120,115,166,115)+ball(166,115,5)+line(166,115,230,115-off*52,green,5)+ball(230,115,5)+line(230,115,680,115)+(j?line(255,115,255,228)+line(255,228,640,228)+line(640,228,640,115)+resistor(450,115,a)+resistor(450,228,b):resistor(340,115,a)+resistor(561,115,b))+txt(440,55,j?'并联':'串联'),{'负载 (Ω)':r,'干路 (A)':I,'I₁ (A)':j?I*r/a:I,'I₂ (A)':j?I*r/b:I,'功率 (W)':u*I}]
 }],
 ['node-voltage','复杂电路等效与节点法','三个支路连接同一节点，底端接地。取左右支路流入、下支路流出为正，验证 I₁ + I₂ = I₃。',[f('左端 (V)',0,20,12),f('右端 (V)',0,20,5),R,r2,f('电阻 R₃ (Ω)',1,100,10)],([u,v,a,b,c])=>{
 const w=(u/a+v/b)/(1/a+1/b+1/c);
 return [line(80,140,720,140)+line(400,140,400,340)+line(365,340,435,340)+line(378,350,422,350)+line(390,360,410,360)+resistor(234,140,a)+resistor(566,140,b)+group(resistor(0,0,c),400,244,90)+ball(400,140,9)+txt(80,107,u+' V')+txt(720,107,v+' V')+txt(400,80,fmt(w)+' V',green),{'节点 (V)':w,'I₁ (A)':(u-w)/a,'I₂ (A)':(v-w)/b,'I₃ (A)':w/c}]
 }],
 ['multimeter','万用表的使用','电压档并联，电流档串联，测电阻时断电并单独测量。选择合适量程，OL 表示超量程。',[V,R,choice('测量','直流电压','直流电流','电阻'),choice('量程','低','高')],([u,r,j,k])=>{
 const limit=[[2,20],[.2,10],[20,200]][j][k],value=[u,u/r,r][j],unit=['V','A','Ω'][j];
 return [(j===2?'':source(u))+line(120,115,680,115)+resistor(j===1?300:400,115,r)+(j===1?'':line(235,115,235,222)+line(235,222,565,222)+line(565,222,565,115))+group(rect(-98,-40,196,80,ink)+txt(0,7,value>limit?'OL':value.toFixed(3)+' '+unit,'white'),j===1?540:400,j===1?115:222)+txt(400,52,'量程 '+limit+' '+unit),{'接法':['并联','串联','断电隔离'][j],'读数':value>limit?'OL':fmt(value)+' '+unit}]
 }]
];
