import { cases, lensImage } from './convex-lens';
import './convex-lens.css';

const controls = {
  u: { label: '物距 u', min: 2.5, max: 60, value: 30 },
  f: { label: '焦距 f', min: 5, max: 20, value: 10 }
};
type Key = keyof typeof controls;
function control(key: Key) {
  const {label,min,max,value} = controls[key];
  const attrs = `min="${min}" max="${max}" step="${key==='f'?1:0.5}" value="${value}"`;
  return `<div class="lens-control"><label for="lens-${key}">${label}</label>
    <input id="lens-${key}-number" aria-label="${label}数值" type="number" inputmode="decimal" ${attrs}> cm
    <input id="lens-${key}" type="range" ${attrs}>
    <div class="range-labels"><span>${min}</span><span>${max}</span></div></div>`;
}

export function mountLens(root: HTMLElement) {
  root.innerHTML = `<div class="lens-lab">
    <section class="experiment-panel">
      <div class="lens-top"><h2>成像光路</h2>
        <label><input type="checkbox" id="lens-rays" checked>显示光线</label>
        <label><input type="checkbox" id="lens-fit">显示全图</label>
      </div>
      <svg id="lens-stage" viewBox="-450 -226 900 452" aria-label="凸透镜光路图，拖动绿色物体改变物距">
        <defs>
          <linearGradient id="glass"><stop stop-color="#a1cee4"/><stop offset=".52" stop-color="#f4fbff"/><stop offset="1" stop-color="#acd9ea"/></linearGradient>
          <pattern id="lens-grid" width="32.5" height="32.5" patternUnits="userSpaceOnUse"><path d="M0 32.5V0H32.5" stroke="#e6eef0" fill="none"/></pattern>
        </defs>
        <rect x="-450" y="-226" width="900" height="452" fill="url(#lens-grid)"/>
        <path d="M-440 0H440" stroke="#778790" stroke-width="2"/>
        <path d="M0 -155 Q-37 0 0 155 Q37 0 0 -155Z" stroke="#4484a4" stroke-width="2" fill="url(#glass)"/>
        <g id="lens-drawing"></g>
        <g id="lens-object"><rect x="-29" y="-88" width="58" height="110" fill="transparent"/></g>
      </svg>
      <div class="lens-key"><span>物体</span><span id="lens-kind">像</span><span id="lens-note"></span></div>
      <div class="lens-cases" aria-label="典型物距">${cases.map(c=>`<button class="quiet-button">${c.range}</button>`).join('')}</div>
      <div class="lens-summary" aria-live="polite"><h2 id="lens-result"></h2><p id="lens-hint"></p></div>
    </section>
    <aside class="lens-sidebar"><h2>实验参数</h2>${control('u')}${control('f')}
      <dl>${['像距 v','放大倍数','像的位置','光屏接像'].map((s,i)=>`<div><dt>${s}</dt><dd id="lens-data-${i}"></dd></div>`).join('')}</dl>
      <button id="lens-reset" class="quiet-button">恢复默认设置</button>
    </aside>
  </div>`;
  const get = (id: string) => root.querySelector<HTMLElement>('#lens-'+id)!;
  const input = (id: string) => get(id) as HTMLInputElement;
  const buttons = root.querySelectorAll<HTMLButtonElement>('.lens-cases button');
  const stage = root.querySelector<SVGSVGElement>('#lens-stage')!;
  const values = {u: controls.u.value, f: controls.f.value};
  const fmt = (n: number) => String(+n.toFixed(2));
  let scale = 6.5;

  function render() {
    const {u,f} = values;
    const model = lensImage(u,f);
    const {v,magnification:m,real} = model;
    for (const key of ['u','f'] as const) {
      input(key).value = input(key+'-number').value = String(values[key]);
    }
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===model.index)));
    get('result').textContent = model.result;
    get('hint').textContent = model.hint;
    const data = [v===null?'无有限像距':fmt(Math.abs(v))+' cm', m===null?'—':fmt(Math.abs(m))+' 倍', model.place, real?'能':'不能'];
    data.forEach((s,i)=>get('data-'+i).textContent=s);
    const fit = input('fit').checked;
    scale = fit && v!==null ? Math.min(6.5,390/Math.abs(v)) : 6.5;
    const h = fit && m!==null ? Math.min(52,148/Math.abs(m)) : 52;
    const x = -u*scale, focus = f*scale;
    const outside = v!==null && m!==null && (Math.abs(v*scale)>405 || Math.abs(h*m)>160);
    get('note').textContent = outside ? '像超出画面，请勾选“显示全图”' : model.index===4 && input('rays').checked ? '虚线为反向延长线' : '左右拖动绿色箭头';
    get('kind').textContent = v===null ? '无有限像' : real?'实像':'虚像';
    const label = (a:number,b:number,s:string,color='#455969') =>
      `<text x="${a}" y="${b}" fill="${color}" text-anchor="middle">${s}</text>`;
    let svg = '';
    // y is positive downwards. Rays start at the tip (x, -h).
    if (input('rays').checked) {
      for (const [y,slope,color] of [[-h,h/focus,'#2476bc'],[0,-h/x,'#d27318']] as const) {
        const end = Math.min(435,(218-y)/slope);
        svg += `<path d="M${x} ${-h}L0 ${y}L${end} ${y+slope*end}" fill="none" stroke="${color}" stroke-width="2.5"/>`;
        const a = end*0.65;
        svg += `<path d="M-8 -6L6 0L-8 6Z" fill="${color}" transform="translate(${a} ${y+slope*a}) rotate(${Math.atan(slope)*180/Math.PI})"/>`;
        if (v!==null && v<0) svg += `<path d="M0 ${y}L${v*scale} ${y+slope*v*scale}" stroke="${color}" stroke-width="2.5" stroke-dasharray="8 6"/>`;
      }
    }
    for (const n of [-2,-1,0,1,2]) {
      const a=n*focus;
      svg+=`<circle cx="${a}" cy="0" r="4" fill="#485b66"/>`;
      if (scale===6.5 || !n || Math.abs(a)>58 && Math.abs(n)===2)
        svg+=label(a, n>0 ? -15 : 32, !n?'O':Math.abs(n)===1?'F':'2F');
    }
    function arrow(a:number,b:number,color:string,name:string,virtual=false) {
      const sign = Math.sign(b), tip=Math.min(16,Math.abs(b)*.45);
      const gap = v!==null && v<0 ? Math.abs(v*scale-x) : Infinity;
      const width = Math.max(1.5, Math.min(11, gap*.42));
      const labelX = virtual && gap<55 ? a-46 : a;
      return `<g transform="translate(${a},0) scale(1,${sign})" fill="${color}">
        <path d="M0 0V${Math.abs(b)-tip*.7}" stroke="${color}" stroke-width="${Math.min(7,width)}" ${virtual?'stroke-dasharray="10 5"':''}/>
        <path d="M0 ${Math.abs(b)}l${-width} ${-tip}h${2*width}Z"/></g>`+
        label(labelX,b+(sign<0?-15:32),name,color);
    }
    if (v!==null && m!==null && !outside) svg+=arrow(v*scale,-h*m,'#804ba3',real?'实像':'虚像',!real);
    svg+=arrow(x,-h,'#087b67','物');
    get('drawing').innerHTML=svg;
    get('object').setAttribute('transform',`translate(${x} 0)`);
  }

  function update(key:Key, raw:number) {
    const {min,max}=controls[key];
    if (Number.isFinite(raw)) values[key]=Math.max(min,Math.min(max,key==='f'?Math.round(raw):Math.round(raw*2)/2));
    render();
  }
  for (const key of ['u','f'] as const) {
    input(key).oninput=()=>update(key,input(key).valueAsNumber);
    input(key+'-number').onchange=()=>update(key,input(key+'-number').valueAsNumber);
  }
  buttons.forEach((button,i)=>button.onclick=()=>update('u',cases[i].ratio*values.f));
  input('fit').onchange=input('rays').onchange=render;
  get('reset').onclick=()=>{
    input('fit').checked=false; input('rays').checked=true;
    values.u=controls.u.value; values.f=controls.f.value; render();
  };
  let drag: {id:number; start:number; u:number; pixels:number} | undefined;
  get('object').onpointerdown=e=>{
    if (drag) return;
    stage.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,start:e.clientX,u:values.u,pixels:scale*stage.getBoundingClientRect().width/900};
  };
  stage.onpointermove=e=>{
    if (drag && drag.id===e.pointerId) update('u',drag.u-(e.clientX-drag.start)/drag.pixels);
  };
  stage.onlostpointercapture=()=>{drag=undefined};
  render();
  return ()=>{drag=undefined};
}
