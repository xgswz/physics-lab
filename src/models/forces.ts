export type Field=[string,number,number,number,number,string[]?];
type Reading=string|number;
export type Lesson=[string,string,string,Field[],(p:number[],t:number)=>[string,Record<string,Reading>],number?];
const m:Field=['质量 (kg)',1,10,.5,3],mu:Field=['摩擦因数',0,1,.01,.35],F:Field=['拉力 (N)',0,100,1,30],A:Field=['倾角 (°)',0,75,1,30];
const mass=(name:string,v:number):Field=>[name+' (kg)',1,10,.5,v];
const M=mass('甲质量',3),N=mass('乙质量',2),B=mass('丙质量',4);
const choice=(name:string,...opts:string[]):Field=>[name,0,opts.length-1,1,0,opts];
const g=9.8,rad=Math.PI/180,{sin,cos,atan,sqrt,abs,hypot,min,max,tan,PI}=Math;
const green='#08796c',red='#c25122',blue='#2869a6',ink='#29485c',light='#d9e9ee';
export const fmt=(n:number)=>String(+n.toFixed(3));
const line=(x:number,y:number,X:number,Y:number,c=ink,w=3)=>`<path d="M${x} ${y} L${X} ${Y}" stroke="${c}" stroke-width="${w}"/>`;
const rect=(x:number,y:number,w:number,h:number,c=light)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${c}" stroke="${ink}" stroke-width="2"/>`;
const ball=(x:number,y:number,r=16,c=green)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${ink}" stroke-width="2"/>`;
const txt=(x:number,y:number,s:Reading,c=ink)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${c}">${s}</text>`;
const group=(s:string,x:number,y:number,a=0)=>`<g transform="translate(${x} ${y}) rotate(${a})">${s}</g>`;
const repeat=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join('');
function vec(x:number,y:number,dx:number,dy:number,s='',c=red){
 const len=hypot(dx,dy);
 if(len<.01)return '';
 return line(x,y,x+dx,y+dy,c,4)+group(`<path fill="${c}" d="M0 0L-15 -7V7Z"/>`,x+dx,y+dy,Math.atan2(dy,dx)/rad)+txt(x+dx+18*dx/len,y+dy+18*dy/len+7,s,c);
}
const floor=line(65,310,735,310,ink,5);
const spring=(x:number,y:number,h:number)=>`<polyline points="${x},${y} ${repeat(18,j=>(x+(j%2?16:-16))+','+(y+h*(j+1)/19)+' ')} ${x},${y+h}" fill="none" stroke="${blue}" stroke-width="4"/>`;
const ramp=(a:number,x=0)=>group(line(-180,0,180,0,ink,6)+rect(x-40,-54,80,54),400,228,a);
const belt=(x:number,y:number,w:number,v:number,t:number)=>rect(x,y,w,56,light)+repeat(2,j=>ball(x+28+(w-56)*j,y+28,23,'white'))+repeat(10,j=>line(x+(j+((v*t%1)+1)%1)*w/10,y,x+(j+((v*t%1)+1)%1)*w/10,y+12,blue))+vec(x+w/2,y+82,Math.sign(v)*85,0,'',blue);
function hanging(l:number,r:number){
 return line(400,260,400-210*cos(l),260-210*sin(l))+line(400,260,400+210*cos(r),260-210*sin(r))+ball(400,260)+vec(400,260,0,95,'G')+vec(400,260,-145*cos(l),-145*sin(l),'T₁',blue)+vec(400,260,145*cos(r),-145*sin(r),'T₂',green)
}
const vectorFields:Field[]=[['力 F₁ (N)',1,10,.5,6],['力 F₂ (N)',1,10,.5,4],['夹角 (°)',0,180,1,60]];
function vectors([a,b,d]:number[],measured?:number):[string,Record<string,Reading>]{
 const x=b*cos(d*rad),y=b*sin(d*rad),s=26/(1+(a+b)/18),R=hypot(a+x,y);
 const svg=group(line(a*s,0,(a+x)*s,-y*s,'#9bb4c2')+line(x*s,-y*s,(a+x)*s,-y*s,'#9bb4c2')+vec(0,0,a*s,0,'F₁',blue)+vec(0,0,x*s,-y*s,'F₂',green)+vec(0,0,(a+x)*s,-y*s,'R')+ball(0,0,6),295,260);
 return [svg,measured===undefined?{'合力 (N)':R,'水平分量 (N)':a+x,'竖直分量 (N)':y}:{'理论合力 (N)':R,'实测合力 (N)':measured,'绝对误差 (N)':abs(measured-R)}];
}
const twoAngles:Field[]=[m,['左绳仰角 (°)',10,80,1,35],['右绳仰角 (°)',10,80,1,55]];
const bricks:Field=['砖块数',2,7,1,4];
export const forces:Lesson[]=[
['balance-center','重心与稳定性','增大倾角，观察重力作用线何时越过支撑边缘。',[A,['底宽 (cm)',10,60,1,30],['高度 (cm)',20,80,1,60]],([a,w,h])=>{
 const q=a*rad,x=400+h*sin(q)*1.35,y=270-h*cos(q)*1.35;
 return [group(line(-132,0,132,0,ink,6)+rect(-w*1.35,-h*2.7,w*2.7,h*2.7),400,270,a)+ball(x,y,7)+vec(x,y,0,360-y,'G')+txt(400,35,'均匀长方体 · 底面不滑动'),{'临界角 (°)':atan(w/h)/rad,'重心投影偏移 (cm)':h*tan(q)/2,'状态':abs(h*tan(q)-w)<1e-8?'临界':h*tan(q)>w?'将倾倒':'稳定'}]
}],
['hooke','弹簧与胡克定律','对比拉伸和压缩，观察弹力的方向。',[['劲度系数 (N/m)',10,300,5,100],['形变量 (cm)',-10,15,.5,5]],([k,x])=>{
 const h=160+6*x;return [line(290,50,510,50,ink,7)+spring(400,50,h)+rect(365,h+50,70,40)+line(260,210,540,210,green)+txt(200,216,'原长')+vec(400,h+70,0,-x*5,'F'),{'弹力 (N)':-k*x/100,'弹性势能 (J)':k*x*x/20000,'状态':x>0?'拉伸':x<0?'压缩':'原长'}]
}],
['belt-drive','摩擦传动','开式皮带无滑动时，两轮边缘线速度相同。',[['主动轮半径 (cm)',5,20,1,14],['从动轮半径 (cm)',5,20,1,8],['主动角速度 (rad/s)',.5,6,.5,2]],([r,R,w],t)=>{
 const a=Math.asin((r-R)/90);
 return [repeat(2,j=>{const s=j?1:-1;return line(220+4*r*sin(a),210+s*4*r*cos(a),580+4*R*sin(a),210+s*4*R*cos(a))})+repeat(2,j=>{const x=j?580:220,h=4*(j?R:r),q=w*t*r*4/h;return ball(x,210,h,light)+line(x,210,x+h*cos(q),210+h*sin(q),green,6)+ball(x,210,6)+txt(x,346,j?'从动轮':'主动轮')})+vec(335,78,130,0),{'带速 (m/s)':w*r/100,'从动角速度 (rad/s)':w*r/R,'转向':'相同'}]
},6],
['clamp','多砖夹持','比较两侧最大静摩擦力之和与总重。假定砖间不会滑动。',[bricks,m,mu,['单侧夹力 (N)',0,600,5,200]],([n,m,k,P])=>{
 const l=400-32*n,r=800-l;
 return [repeat(n,j=>rect(l+64*j,143,64,120,'#f3cf9c')+txt(l+32+64*j,210,j+1))+vec(l-93,200,93,0,'',blue)+vec(r+93,200,-93,0,'',blue)+vec(l,210,0,-110,'f₁',green)+vec(r,210,0,-110,'f₂',green)+vec(400,210,0,133,'G'),{'总重 (N)':n*m*g,'摩擦上限 (N)':2*k*P,'最小夹力 (N)':k?n*m*g/(2*k):'无法夹住','状态':2*k*P>=n*m*g?'静止':'下滑'}]
}],
['feed-paper','打印机送纸','比较滚轮牵引上限和纸间阻力。下层纸固定，忽略纸重。',[['轮纸摩擦因数',0,1,.05,.7],['纸间摩擦因数',0,1,.05,.3],['压力 (N)',1,30,1,10],['额外阻力 (N)',0,10,.5,2]],([k,j,P,R],t)=>{
 const ok=k*P>j*P+R;
 return [repeat(5,n=>rect(125,242+14*n,400,12,'white'))+rect(125+(ok?55*t:0),228,400,12,'#f5c576')+ball(360,166,62,light)+line(360,166,360+60*cos(t),166-60*sin(t),blue,6)+vec(360,42,0,62)+vec(405,215,118,0,'f',green)+vec(300,246,-90,0),{'牵引上限 (N)':k*P,'阻力 (N)':j*P+R,'临界压力 (N)':k>j?R/(k-j):'无法送纸','状态':ok?'送纸':'未送出'}]
},4],
['force-sum','力的合成与分解','改变两力夹角，比较合力与水平、竖直分量。',vectorFields,p=>vectors(p)],
['force-parallelogram','验证平行四边形定则','输入单个测力计的实测值，与两力合成的理论值比较。',[...vectorFields,['单力读数 (N)',0,20,.1,8.7]],p=>vectors(p,p[3])],
['force-equilibrium','双绳动态平衡','固定重物，分别调节两条轻绳与水平面的夹角。',twoAngles,([m,l,r])=>{
 l*=rad;r*=rad;return [hanging(l,r),{'左绳张力 (N)':m*g*cos(r)/sin(l+r),'右绳张力 (N)':m*g*cos(l)/sin(l+r),'重力 (N)':m*g}]
}],
['force-ramp','斜面受力分析','从静止释放，最大静摩擦力等于滑动摩擦力。',[m,A,mu],([m,a,k])=>{
 const q=a*rad,P=m*g*sin(q),n=m*g*cos(q),f=min(P,k*n);
 return [ramp(a)+group(vec(0,-25,0,-110*cos(q),'N',blue)+vec(0,-25,-110*f/(m*g),0,'f',green)+vec(0,-25,110*sin(q),110*cos(q),'G'),400,228,a),{'沿斜面重力 (N)':P,'支持力 (N)':n,'摩擦力 (N)':f,'下滑加速度 (m/s²)':(P-f)/m}]
}],
['force-rails','双杆支撑圆柱','圆柱横截面受对称支撑。沿轴心施力，求不滑动的临界力。',[m,['法线偏角 (°)',10,70,1,40],mu],([m,a,k])=>{
 const x=115*sin(a*rad),y=115*cos(a*rad),n=m*g/2/cos(a*rad);
 return [ball(400,183,90,light)+repeat(2,j=>{const X=(j?1:-1)*x;return ball(400+X,183+y,25)+vec(400+X,183+y,-X,-y,'',blue)})+vec(400,183,0,128,'G')+txt(400,390,'轴向垂直于画面'),{'单杆支持力 (N)':n,'轴向静摩擦上限 (N)':2*k*n}]
}],
['elastic-line','弹性绳与正交分解','绳只能受拉，长度小于原长时张力为零。',[['水平跨度 (cm)',10,80,1,50],['竖直高度 (cm)',10,70,1,40],['原长 (cm)',10,90,1,30],['劲度系数 (N/m)',10,200,5,80]],([x,y,l,k])=>{
 const L=hypot(x,y),T=max(0,L-l)*k/100,X=220+x*3,Y=310-y*3;
 return [line(220,310,X,Y,T?ink:light,6)+ball(220,310)+ball(X,Y,7)+vec(220,310,T?x*3:0,0,'Fx',green)+vec(X,310,0,T?-y*3:0,'Fy',blue)+txt(400,380,T?'绷紧':'松弛'),{'绳长 (cm)':L,'张力 (N)':T,'水平分量 (N)':T*x/L,'竖直分量 (N)':T*y/L}]
}],
['chain-balls','多级悬挂小球','从下往上逐段隔离，每段轻绳承担下方所有球的重量。',[M,N,B],p=>[line(270,33,530,33,ink,7)+line(400,33,400,354)+repeat(3,j=>ball(400,122+j*115,18+p[j],green)+txt(400,130+j*115,'甲乙丙'[j],'white')+txt(464,84+j*115,'T'+(j+1),blue)),{'T1 (N)':g*(p[0]+p[1]+p[2]),'T2 (N)':g*(p[1]+p[2]),'T3 (N)':g*p[2]}]],
['whole-static','整体法与内力','上块受水平拉力，下块由挡板固定。比较整体与隔离上块的静止条件。',[M,N,F,mu],([m,n,F,k])=>[floor+rect(215,230,340,80)+rect(320,161,130,69,'#f4cf99')+rect(555,230,30,80,ink)+vec(385,195,F,0,'F')+vec(385,222,-min(F,k*m*g)*2,0,'f',green)+txt(400,80,'静止临界分析'),{'地面支持力 (N)':(m+n)*g,'最大静摩擦力 (N)':k*m*g,'整体静止':F<=k*m*g?'可以':'不可以'}]],
['symmetric-strings','对称悬挂','两条绳的水平分量相互抵消，竖直分量共同承担重力。',[m,['单绳仰角 (°)',10,80,1,35]],([m,a])=>[hanging(a*rad,a*rad),{'单绳张力 (N)':m*g/(2*sin(a*rad)),'竖直分量 (N)':m*g/2,'水平分量大小 (N)':m*g/2/tan(a*rad)}]],
['least-force','平衡中的最小力','沿光滑斜面向上拉住物体，改变拉力与斜面的夹角，比较所需拉力。',[m,['坡度 (°)',5,40,1,25],['拉力偏角 (°)',-45,45,1,15]],([m,a,b])=>[ramp(-a)+vec(400,200,145*cos((a+b)*rad),-145*sin((a+b)*rad),'F',blue)+vec(400,200,0,112,'G'),{'所需拉力 (N)':m*g*sin(a*rad)/cos(b*rad),'最小拉力 (N)':m*g*sin(a*rad),'最优偏角':'0°'}]],
['force-similar','相似三角形求力','水平拉住悬球，几何三角形与力三角形相似。',[m,['水平距离 (cm)',10,80,1,45],['竖直距离 (cm)',10,70,1,60]],([m,x,y])=>[line(130,70,130+3*x,70+3*y)+line(130,70,130,70+3*y)+line(130,70+3*y,130+3*x,70+3*y)+ball(130+3*x,70+3*y)+vec(480,80,0,3*y,'G')+vec(480,80+3*y,3*x,0,'F',green)+vec(480+3*x,80+3*y,-3*x,-3*y,'T',blue),{'水平拉力 (N)':m*g*x/y,'绳张力 (N)':m*g*hypot(x,y)/y,'水平力 / 重力':x/y}]],

['fluid-pressure','固体与液体压强','比较固体接触压强和液体内部相对大气的压强。',[m,['底面积 (cm²)',10,200,5,100],['水深 (cm)',0,100,1,60]],([m,S,h])=>[floor+rect(225-S/2,230,S,80)+vec(225,160,0,117,'G')+rect(465,309-2*h,190,2*h,'#94d9eb')+line(465,75,465,310)+line(655,75,655,310)+txt(225,366,'固体')+txt(560,366,'水'),{'接触压强 (Pa)':m*g*10000/S,'水底压强 (Pa)':1000*g*h/100}]],
['buoyancy','浮力与浮沉','将均匀物块放入液体，观察静止时排液体积。忽略吸附，底面可进液。',[['物体密度 (kg/m³)',100,2000,50,700],['液体密度 (kg/m³)',500,1500,50,1000],['体积 (L)',1,10,1,3]],([r,R,V])=>{
 const y=r>R?270:r===R?202:70+80*r/R,h=min(r,R)*V*g/1000;
 return [rect(164,150,472,200,'#ade1f0')+rect(355,y,90,80,'#e6be82')+vec(385,y+40,0,-67*min(1,R/r),'浮',blue)+vec(420,y+40,0,67,'G'),{'浮沉':r>R?'沉底':r===R?'悬浮':'漂浮','排液量 (L)':V*min(1,r/R),'浮力 (N)':h,'底部支持力 (N)':r*V*g/1000-h}]
}],
['lever','杠杆与力矩','调节力臂与载荷，判断水平杠杆的转动趋势。',[M,N,['左力臂 (cm)',10,100,5,60],['右力臂 (cm)',10,100,5,50]],([m,n,x,y])=>[line(95,190,705,190,ink,10)+line(400,190,400,334,green,12)+ball(400,190)+vec(400-3*x,190,0,12*m,'甲')+vec(400+3*y,190,0,12*n,'乙',blue),{'左力矩 (N·m)':m*g*x/100,'右力矩 (N·m)':n*g*y/100,'趋势':m*x===n*y?'平衡':m*x>n*y?'左端下落':'右端下落'}]],
['pulley-static','定滑轮与动滑轮','比较匀速提升时的拉力和绳端移动距离。轻绳、轻滑轮，无摩擦。',[m,choice('装置','定滑轮','动滑轮'),['提升速度 (m/s)',.1,.4,.1,.2]],([m,j,v],t)=>{
 const y=j?262-56*v*t:100;
 return [line(265,50,535,50,ink,6)+(j?line(350,50,350,y):line(400,50,400,y))+ball(400,y,50,light)+ball(400,y,7)+line(450,y,450,j?y-44-56*v*t:y+96+60*v*t)+vec(450,j?y-44-56*v*t:y+96+60*v*t,0,j?-38:38,'F')+(j?line(400,y,400,y+74)+rect(365,y+74,70,40):line(350,y,350,288-v*t*60)+rect(315,288-v*t*60,70,40)),{'绳端拉力 (N)':m*g/(1+j),'提升距离 (m)':v*t,'拉绳距离 (m)':v*t*(1+j)}]
},3],
['friction-angle','摩擦角与最小拉力','调节斜向上拉力的仰角，找出刚好拉动物体时最省力的方向。',[m,mu,['仰角 (°)',0,80,1,25]],([m,k,a])=>[floor+rect(310,210,180,100)+vec(400,260,183*cos(a*rad),-183*sin(a*rad),'F',blue)+vec(400,260,-130*k,-130,'R',green)+vec(400,260,0,95,'G'),{'摩擦角 (°)':atan(k)/rad,'临界拉力 (N)':m*g*k/(cos(a*rad)+k*sin(a*rad)),'最小拉力 (N)':m*g*k/hypot(1,k)}]]
];
const accel:Field=['加速度 (m/s²)',-6,6,.5,2],speed:Field=['带速 (m/s)',.5,5,.5,2];
const track=(x:number)=>floor+rect(92+x,246,96,64)+ball(110+x,304,8)+ball(170+x,304,8);
const newton=(m:number,F:number,t:number)=>({'加速度 (m/s²)':F/m,'速度 (m/s)':F*t/m,'位移 (m)':F*t*t/(2*m)});
const tilt=(a:number)=>atan(a/g);
const lift=(m:number,a:number)=>m*(g+a);
const pend=(q:number)=>line(235,65,565,65,ink,6)+line(400,65,400-220*sin(q),65+220*cos(q))+ball(400-220*sin(q),65+220*cos(q),22);
const alpha:Field=['斜面角 (°)',5,60,1,30];
export const laws:Lesson[]=[
['ideal-ramp','伽利略理想斜面','光滑双斜面上的质点从静止释放。减小右坡角，比较回升高度。右坡水平时持续匀速。',[['右坡角 (°)',0,60,1,25],['释放高度 (m)',1,5,.5,2]],([a,h],t)=>{
 const s=sin(a*rad),v=sqrt(2*g*h),t0=v/(g*sin(PI/4)),q=min(max(0,t-t0),s?v/(g*s):Infinity),x=v*q-g*s*q*q/2,H=t<t0?h-g*t*t/4:x*s;
 const scale=min(45,445/(s?h/tan(a*rad):v*(4-t0)));
 return [line(300-scale*h,310-scale*h,300,310)+line(300,310,300+(s?scale*h/tan(a*rad):450),310-scale*(s?h:0))+ball(300+scale*(t<t0?-H:x*cos(a*rad)),300-scale*H,10)+txt(400,52,'演示到首次回升最高点'),{'高度 (m)':H,'回升路程 (m)':x,'最高点路程 (m)':s?h/s:'无最高点','坡底速度 (m/s)':v}]
},4],
['inertia-water','惯性与加速水箱','在匀加速车内观察稳定液面，忽略启动时的晃动。',[accel],([a])=>[floor+rect(255,82,290,228,'white')+`<path fill="#89d6ee" d="M257 ${187-143*a/g} L543 ${187+143*a/g}V308H257Z"/>`+vec(400,61,a*29,0,'a',blue)+txt(400,368,'水箱参考系 · 右为正'),{'液面倾角 (°)':abs(tilt(a))/rad,'较高一侧':a>0?'左侧':a<0?'右侧':'水平','等效重力 (m/s²)':hypot(a,g)}]],
['escalator','手扶梯上的人','踏板保持水平。加速度沿斜面向上为正，求保持相对静止所需摩擦力。',[m,accel,alpha],([m,a,z])=>{
 const c=cos(z*rad),s=sin(z*rad),n=lift(m,a*s);
 return [repeat(5,j=>rect(400+(j-2)*66*c-33*c,240-(j-2)*66*s,66*c,92,light))+ball(400,139,18)+line(400,156,400,240,green,12)+vec(380,226,0,-120,'N',blue)+vec(418,186,0,96,'G')+vec(400,220,26*a*c,0,'f'),{'支持力 (N)':n,'向右摩擦 (N)':m*a*c,'所需最小摩擦因数':abs(m*a*c)/n}]
}],
['newton-lab','探究加速度与力、质量','从静止开始，保持合力或质量不变，对比 a = F / m。轨道按全程缩放。',[m,F],([m,F],t)=>[track(min(510,F/m*40)*(t/4)**2)+vec(140+min(510,F/m*40)*(t/4)**2,224,F,0,'F')+txt(400,91,'合力 '+F+' N　　质量 '+m+' kg'),newton(m,F,t)],4],
['elevator','超重与失重','改变电梯的竖直加速度，比较体重秤读数。向上为正。',[['质量 (kg)',20,100,1,60],['加速度 (m/s²)',-9.8,8,.2,2]],([m,a])=>[rect(250,42,300,328,'white')+rect(306,318,188,36)+txt(400,344,fmt(lift(m,a))+' N')+ball(400,164,28)+line(400,194,400,316,green,16)+vec(315,236,0,-8*(g+a),'N',blue)+vec(477,185,0,103,'G'),{'秤读数 (N)':lift(m,a),'重力 (N)':m*g,'状态':a===-g?'完全失重':a<0?'失重':a>0?'超重':'正常'}]],
['spring-cut','剪绳瞬间的弹力','上球由轻绳悬挂，下球由弹簧连接。剪断上绳瞬间，弹簧形变量不突变。',[M,N,choice('时刻','剪断前','剪断后瞬间')],([m,n,j])=>[line(300,30,500,30)+line(400,30,400,j?60:115)+spring(400,130,155)+ball(400,115,24)+ball(400,305,24)+txt(330,122,'甲')+txt(330,312,'乙')+vec(430,305,0,-82,'F',blue)+vec(430,116,0,82,'F'),{'弹力 (N)':n*g,'甲向下加速度 (m/s²)':j*(m+n)*g/m,'乙加速度 (m/s²)':0,'上绳拉力 (N)':j?0:(m+n)*g}]],
['equal-time','等时圆与最速降线','从圆顶沿两条光滑弦下滑。切换到最速降线，比较同端点摆线与直线。',[['直径 (m)',1,10,.5,5],alpha,choice('场景','等时圆','最速降线')],([D,a,j],t)=>{
 if(j){
   const R=D/2,L=hypot(PI,2),T=PI*sqrt(R/g),S=L*sqrt(R/g);
   const q=PI*min(1,t/T),z=min(1,t/S)**2;
   const X=(u:number)=>200+120*(u-sin(u)),Y=(u:number)=>80+120*(1-cos(u));
   return [line(200,80,X(PI),320,blue)+`<polyline fill="none" stroke="${green}" stroke-width="4" points="${repeat(101,i=>X(i*PI/100)+','+Y(i*PI/100)+' ')}"/>`+ball(X(q),Y(q),14)+ball(200+120*PI*z,80+240*z,9,blue)+txt(400,382,'绿色摆线 · 蓝色直线'),{'摆线用时 (s)':T,'直线用时 (s)':S,'落差 (m)':D}]
 }
 const T=sqrt(2*D/g),s=min(1,(t/T)**2);
 return [ball(400,210,170,'white')+repeat(2,j=>{const q=j?a*rad:90*rad,x=340*sin(q)*cos(q),y=340*sin(q)**2;return line(400,40,400+x,40+y)+ball(400+s*x,40+s*y,12,j?red:green)}),{'竖直用时 (s)':T,'斜弦用时 (s)':T,'弦长 (m)':D*sin(a*rad)}]
},3],
['vertical-oscillator','竖直弹簧振子','轻弹簧下端固定小球，从自然长度处静止释放，忽略阻力。',[m,['劲度系数 (N/m)',50,300,5,100]],([m,k],t)=>{
 const q=sqrt(k/m)*t,x=m*g/k*(1-cos(q));
 return [line(275,32,525,32)+spring(400,32,168-104*cos(q))+line(245,200,555,200,red)+txt(185,206,'平衡点')+ball(400,200-104*cos(q),24),{'伸长 (m)':x,'向下速度 (m/s)':g*sqrt(m/k)*sin(q),'向下加速度 (m/s²)':g*cos(q),'周期 (s)':2*PI*sqrt(m/k)}]
},6],
['sidewall','加速车厢与侧壁摩擦','车向右加速，物块紧贴左壁。比较最大静摩擦力与重力。',[m,mu,['加速度 (m/s²)',0,50,1,20]],([m,k,a])=>[floor+rect(265,70,25,240,ink)+rect(290,164,95,75)+vec(340,197,0,109,'G')+vec(340,197,0,-min(125,k*a*10),'f',green)+vec(340,197,4*a,0,'N',blue)+vec(455,64,4*a,0,'a',green),{'支持力 (N)':m*a,'临界加速度 (m/s²)':k?g/k:'无法维持','状态':k*a>=g?'相对静止':'下滑','向下加速度 (m/s²)':max(0,g-k*a)}]],
['connected','连接体与阿特伍德机','切换水平推挤和跨定滑轮悬挂。忽略摩擦与绳、滑轮质量。',[M,N,choice('场景','光滑面推挤','阿特伍德机'),F],([m,n,j,F],t)=>{
 const a=(j?(m-n)*g:F)/(m+n),x=min(80,abs(a)*20)*Math.sign(a)*t*t/4;
 return [j?ball(400,100,55,light)+line(345,100,345,243+x)+line(455,100,455,243-x)+rect(310,243+x,70,54)+rect(420,243-x,70,54)+txt(345,279+x,'甲')+txt(455,279-x,'乙'):floor+rect(275+x,229,105,81)+rect(380+x,229,105,81,'#f5cd98')+vec(275+x-F,270,F,0,'F'),{'甲加速度 (m/s²)':a,'方向约定':j?'向下为正':'向右为正',[j?'绳张力 (N)':'接触力 (N)']:j?m*(g-a):n*a,'甲位移 (m)':a*t*t/2}]
},2],

['flat-belt','水平传送带','物块从静止开始滑动，共速后保持匀速。带面足够长。',[speed,mu,m],([v,k,m],t)=>{
 const T=k?v/(k*g):Infinity,s=min(T,t),x=k*g*s*s/2+v*(t-s);
 return [belt(75,245,650,v,t)+rect(95+25*x,185,72,60)+vec(132+25*x,170,t<T?120*k:0,0,'f'),{'速度 (m/s)':min(v,k*g*t),'位移 (m)':x,'摩擦力 (N)':t<T?k*m*g:0,'共速时刻 (s)':k?T:'不能共速'}]
},4],
['luggage','行李与双传送带','行李横跨两条同向带，忽略转动。比较初始静止时两处滑动摩擦力。',[m,['左带承重 (%)',10,90,5,60],mu,['右摩擦因数',0,1,.05,.5]],([m,r,k,j])=>{
 const A=m*g*r*k/100,B=m*g*(100-r)*j/100;
 return [belt(83,255,310,1,0)+belt(407,255,310,1,0)+rect(215,132,370,123,'#edc592')+rect(319,104,162,31)+vec(267,219,130*k,0,'f₁')+vec(471,219,130*j,0,'f₂'),{'左带摩擦 (N)':A,'右带摩擦 (N)':B,'初始加速度 (m/s²)':(A+B)/m}]
}],
['cross-belt','垂直交接的传送带','俯视物块向右进入向上运动的宽带。摩擦力与相对速度反向。',[speed,['入射速度 (m/s)',1,5,.5,3],mu],([v,u,k],t)=>{
 const V=hypot(v,u),z=k*g/V,s=min(t,1/z),q=s-z*s*s/2;
 const x=172+29*u*q,y=341-22*v*(t-q);
 return [rect(115,42,576,330)+rect(14,304,158,68,'#f3ce9e')+vec(635,310,0,-150,'带',blue)+`<polyline fill="none" stroke="${green}" stroke-width="4" points="${repeat(61,j=>{const r=t*j/60,b=min(r,1/z),c=b-z*b*b/2;return (172+29*u*c)+','+(341-22*v*(r-c))+' '})}"/>`+ball(x,y,15)+vec(x,y,-u*(1-z*s)*20,-v*z*s*20,'v'),{'向右速度 (m/s)':u*(1-z*s),'向上速度 (m/s)':v*z*s,'相对速率 (m/s)':max(0,V-k*g*t)}]
},3],
['slope-system','斜面双物块','光滑斜面上两块用轻绳串联，沿斜面向上拉上块。向上为正。',[M,N,alpha,F],([m,n,a,F])=>{
 const acc=F/(m+n)-g*sin(a*rad);
 return [group(line(-180,0,180,0)+rect(-128,-48,76,48)+rect(30,-48,76,48)+line(-52,-24,30,-24)+txt(-90,-16,'甲')+txt(68,-16,'乙')+vec(106,-24,F*.7,0,'F'),400,238,-a),{'加速度 (m/s²)':acc,'张力 (N)':m*F/(m+n),'平衡拉力 (N)':(m+n)*g*sin(a*rad)}]
}],
['ring-rope','斜杆上的圆环与悬球','光滑直杆上圆环和悬球共同沿杆加速，轻绳垂直于杆。',[M,N,alpha],([m,n,a])=>[group(line(-184,0,184,0,ink,7)+ball(0,0,20,'white')+line(0,20,0,147)+ball(0,147,20)+vec(28,0,102,0,'a',green)+vec(0,135,0,-76,'T',blue),393,184,a),{'沿杆加速度 (m/s²)':g*sin(a*rad),'绳张力 (N)':n*g*cos(a*rad),'杆支持力 (N)':(m+n)*g*cos(a*rad)}]],
['three-rope','三物块与绳约束','光滑桌面上的乙与悬挂的丙相连，甲叠放在乙上。最大静摩擦等于滑动摩擦。',[M,N,B,mu],([m,n,b,k])=>{
 const a=b*g/(m+n+b),z=min(a,k*g),y=(b*g-m*z)/(n+b);
 return [line(80,218,542,218,ink,6)+rect(215,152,187,66)+rect(248,100,110,52,'#f9d4a5')+ball(542,218,33,light)+line(402,185,542,185)+line(575,218,575,299)+rect(536,299,78,64)+txt(303,133,'甲')+txt(303,194,'乙')+txt(575,339,'丙'),{'甲加速度 (m/s²)':z,'乙、丙加速度 (m/s²)':y,'绳张力 (N)':b*(g-y),'状态':a<=k*g?'共同运动':'相对滑动'}]
}],
['pulley-plank','动滑轮与板块','地面光滑，绳左端固定在墙上，另一端连接上块。向右拉动轻滑轮，比较板和块的加速度。最大静摩擦等于滑动摩擦。',[mass('物块质量',2),mass('木板质量',4),F,mu],([m,n,F,k],t)=>{
 const T=F/2,f=min(k*m*g,T*n/(m+n)),a=(T-f)/m,b=f/n;
 const scale=120/max(1,2*a),d=scale*a*t*t/2,x=scale*b*t*t/2;
 return [floor+rect(85+x,254,500,56)+rect(139+d,184,95,70,'#f5d6a8')+ball(465+d/2,170,44,light)+line(120,126,465+d/2,126)+line(234+d,214,465+d/2,214)+line(120,86,120,165,ink,8)+vec(465+d/2,170,1.5*F,0,'F')+vec(186+d,247,-min(f*3,94),0,'f',green)+vec(186+d,274,min(f*3,94),0,'f',blue),{'绳张力 (N)':T,'块加速度 (m/s²)':a,'板加速度 (m/s²)':b,'滑轮加速度 (m/s²)':a/2,'临界拉力 (N)':2*k*m*g*(m+n)/n,'状态':a>b+1e-9?'相对滑动':'相对静止'}]
},2],
['triple-stack','三层板块的临界拉力','光滑地面上拉最下层，求保持三层相对静止的最大拉力。',[M,N,B,mu,['下层接触摩擦因数',0,1,.05,.5],F],([m,n,b,k,j,F])=>{
 const total=m+n+b,limit=total*g*min(k,j);
 return [floor+repeat(3,i=>rect(330-i*51,130+i*60,140+102*i,60)+txt(400,169+i*60,'甲乙丙'[i]))+vec(572,280,F*1.3,0,'F'),{'整体临界力 (N)':limit,'共速所需上层摩擦 (N)':m*F/total,'共速所需下层摩擦 (N)':(m+n)*F/total,'状态':F<=limit?'共同运动':k===j?'两处同时超限':k<j?'上层先滑':'下层先滑'}]
}],
['inertial-swing','加速车厢里的单摆','小车突然向右加速。以车为参考系，用小角度近似观察摆球绕新平衡位置摆动。',[['车加速度 (m/s²)',0,2,.1,1.5],['绳长 (m)',.3,3,.1,1]],([a,L],t)=>{
 const q=tilt(a),w=sqrt(hypot(a,g)/L),theta=q*(1-cos(w*t));
 return [line(400,65,400-265*sin(q),65+265*cos(q),red)+pend(theta)+vec(445,36,90*a,0,'a',blue)+txt(400,383,'橙线为新平衡方向'),{'平衡偏角 (°)':q/rad,'向左偏角 (°)':theta/rad,'周期 (s)':2*PI/w}]
},6]
];

export {ball,blue,green,red,ink,light,line,rect,vec,txt,group,repeat,choice};
