export const pos=(v:number,a:number,t:number)=>v*t+a*t*t/2;
export function distance(v:number,a:number,t:number){
  const turn=-v/a, x=pos(v,a,t);
  return turn>0 && turn<t ? Math.abs(pos(v,a,turn))*2-Math.sign(v)*x : Math.abs(x);
}
export function meetings(d:number,v:number,a:number,T:number){
  const disc=v*v+2*a*d;
  const times=a===0?[d/v]:disc<0?[]:[(-v-Math.sqrt(disc))/a,(-v+Math.sqrt(disc))/a];
  return [...new Set(times.filter(t=>t>=0&&t<=T))].sort((x,y)=>x-y);
}
export function drop(g:number,k:number,t:number){
  return k===0?g*t*t/2:g*(k*t+Math.expm1(-k*t))/(k*k);
}
export function landing(h:number,g:number,k:number){
  let l=0,r=1;
  while(drop(g,k,r)<h)r*=2;
  for(let i=0;i<50;i++){const m=(l+r)/2;if(drop(g,k,m)<h)l=m;else r=m}
  return r;
}
export const arrival=(x:number,v:number,a:number)=>2*x/(v+Math.sqrt(v*v+2*a*x));
export function steps(v:number,a:number,t:number,n:number){
  return Array.from({length:n},(_,i)=>(v+a*i*t/n)*t/n);
}
