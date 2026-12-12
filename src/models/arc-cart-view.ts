import './arc-cart.css';
import { createMotion, defaults, limits, criticalRadius, freeFallFriction, type ArcParameters } from './arc-cart';
import { createViewport, viewportTools } from '../viewport';

const fields = {
  ballMass: ['小球质量 m', 'kg'], cartMass: ['小车质量 M', 'kg'], initialSpeed: ['入射初速度 v₀', 'm/s'],
  radius: ['圆弧半径 R', 'm'], length: ['水平段长度 L', 'm'], friction: ['水平段摩擦因数 μ', ''],
  floorHeight: ['轨道离地高度 H', 'm'],
} as const;
type Field = keyof typeof fields;
const blue = '#3079b3', orange = '#b77720';

export function mountArcCart(root: HTMLElement) {
  root.innerHTML = `<section class="lab-layout arc-lab" aria-label="小球与圆弧滑车实验台">
    <div class="experiment-panel">
      <div class="stage-heading"><h2>小球与滑车</h2><span id="arc-status" role="status">准备就绪</span></div>
      <div class="playback-buttons arc-top-playback"><button id="arc-play" class="primary-button">开始实验</button><button id="arc-reset" class="secondary-button">重置</button><label class="speed-picker">播放速度<select id="arc-speed" aria-label="播放速度"><option value="0.1">慢放 0.1×</option><option value="0.25" selected>慢放 0.25×</option><option value="0.5">慢放 0.5×</option><option value="1">正常 1×</option><option value="2">快放 2×</option></select></label></div>
      <div class="legend arc-legend"><span class="arc-blue">蓝：小球</span><span class="arc-orange">橙：小车</span><span>速度、位移均相对地面，向右为正</span></div>
      ${viewportTools('arc', { locateLabel: '定位小车', hint: '拖动画面平移；比例由你设定' })}
      <div class="arc-view-options"><label><input id="arc-follow" type="checkbox" checked>跟随运动</label><label><input id="arc-vectors" type="checkbox" checked>显示速度方向</label><button id="arc-fit" class="quiet-button">显示完整运动</button></div>
      <svg id="arc-stage" viewBox="0 0 900 440" role="img" aria-label="小球沿水平段和四分之一圆弧运动，小车可在光滑地面上自由运动" aria-describedby="arc-pan-hint">
        <title>小球与圆弧滑车</title><defs><clipPath id="arc-clip"><rect x="64" y="25" width="790" height="355"/></clipPath>
        <marker id="arc-ball-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="${blue}"/></marker>
        <marker id="arc-cart-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="${orange}"/></marker></defs>
        <g clip-path="url(#arc-clip)"><g id="arc-grid"></g><path id="arc-flight-trail" fill="none" stroke="${blue}" stroke-width="2.5"/><g id="arc-device"></g><g id="arc-origin"></g><g id="arc-velocity"></g><circle id="arc-ball" r="9" fill="${blue}" stroke="white" stroke-width="2"/></g><g id="arc-axis"></g>
      </svg>
      <p id="arc-view-note" class="arc-note arc-inset">小球视为质点，球形标记不代表实际半径；地面与轮子为示意。</p>
      <div class="playback arc-playback"><div id="arc-events" class="arc-events"></div><div class="timeline"><label for="arc-progress">实验进度</label><input id="arc-progress" type="range" min="0" max="1000" step="1" value="0" aria-label="实验进度"><output id="arc-time">0.00 s</output></div></div>
      <div class="arc-results">
        <p id="arc-observation" role="status"></p>
        <dl class="arc-totals"><div><dt>系统水平动量</dt><dd id="arc-momentum"></dd></div><div><dt>机械能 + 产生的热量</dt><dd id="arc-energy"></dd></div><div><dt>小球对小车做功（累计）</dt><dd id="arc-work"></dd></div></dl>
        <table class="arc-table"><caption>以各自初始位置为位移零点</caption><thead><tr><th scope="col">物理量</th><th scope="col" class="arc-blue">小球</th><th scope="col" class="arc-orange">小车</th></tr></thead><tbody>
          ${[['vx','水平速度 / (m/s)'],['vy','竖直速度 / (m/s)'],['dx','水平位移 / m'],['px','水平动量 / (kg·m/s)'],['kinetic','动能 / J']].map(([id, label]) => `<tr><th scope="row">${label}</th><td id="arc-ball-${id}"></td><td id="arc-cart-${id}"></td></tr>`).join('')}
        </tbody></table>
        <dl class="arc-details"><div><dt>小球离地高度</dt><dd id="arc-height"></dd></div><div><dt>重力势能</dt><dd id="arc-potential"></dd></div><div><dt>机械能</dt><dd id="arc-mechanical"></dd></div><div><dt>摩擦生热 Q</dt><dd id="arc-heat"></dd></div></dl>
        <p id="arc-equations" class="arc-note"></p><p class="arc-note">只在水平方向动量守恒。Q = μmg × 水平段相对滑动路程；小球对小车做功等于小车动能的变化。</p>
      </div>
    </div>
    <aside class="controls-panel arc-controls" aria-label="实验设置"><h2>实验参数</h2>
      <label class="arc-select" for="arc-start">出发方式<select id="arc-start"><option value="left">从最左端水平冲入</option><option value="top">从圆弧顶端静止释放</option></select></label>
      <div class="arc-presets"><button id="arc-original" class="quiet-button">原题光滑参数</button><button id="arc-top-preset" class="quiet-button">顶端释放参数</button><button id="arc-freefall-preset" class="quiet-button">返回后自由落体</button></div>
      <div class="arc-parameters">${(Object.keys(fields) as Field[]).map(parameter).join('')}</div>
      <label class="arc-select" for="arc-gravity">重力加速度 g<select id="arc-gravity"><option value="10">10 m/s²（原题预设）</option><option value="9.8">9.8 m/s²</option></select></label>
      <button id="arc-critical" class="quiet-button">调到恰好到达顶端</button><p id="arc-critical-note" class="arc-note"></p>
      <p id="arc-condition-note" class="arc-note"></p><p class="arc-note">μ = 0 时水平段光滑，μ &gt; 0 时粗糙；圆弧始终光滑。改物理参数会重新实验。顶端释放时两者初始均静止。</p>
      <button id="arc-restore" class="restore-button">恢复默认设置</button>
    </aside>
  </section>`;
  const el = <T extends Element = HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  let params = { ...defaults }, motion = createMotion(params);
  let time = 0, running = false, frame = 0, lastTimestamp = 0, disposed = false;
  const stage = el<SVGSVGElement>('arc-stage'), play = el<HTMLButtonElement>('arc-play');
  const progress = el<HTMLInputElement>('arc-progress'), follow = el<HTMLInputElement>('arc-follow');
  const playbackSpeed = el<HTMLSelectElement>('arc-speed');
  const viewport = createViewport(stage, {
    scale: 100, origin: () => ({ x: 459, y: 210 }),
    home: () => ({ x: (params.length + params.radius) / 2, y: (params.radius - params.floorHeight) / 2 }),
    controls: el<HTMLElement>('arc-view-controls'), onPan: () => { follow.checked = false }, onChange: render,
  });
  const { sx, sy } = viewport;

  function render() {
    const s = motion.stateAt(time), scale = viewport.scale, step = viewport.gridSize;
    if (follow.checked) viewport.centerOn((Math.min(s.cartX, s.ballX) + Math.max(s.cartX + params.length + params.radius, s.ballX)) / 2,
      (Math.max(params.radius, s.y) - params.floorHeight) / 2, { notify: false });
    const left = 64, right = 854, top = 25, bottom = 380;
    const minX = (left - sx(0)) / scale, maxX = (right - sx(0)) / scale;
    const minY = (sy(0) - bottom) / scale, maxY = (sy(0) - top) / scale;
    let grid = '', labels = '';
    for (let x = Math.ceil(minX / step) * step; x <= maxX; x += step) {
      grid += `<path d="M${sx(x)} ${top}V${bottom}" stroke="#e0ebed"/>`;
      labels += `<text x="${sx(x)}" y="410" text-anchor="middle">${compact(x)}</text>`;
    }
    for (let y = Math.ceil(minY / step) * step; y <= maxY; y += step) {
      grid += `<path d="M${left} ${sy(y)}H${right}" stroke="#e0ebed"/>`;
      labels += `<text x="50" y="${sy(y) + 6}" text-anchor="end">${compact(y)}</text>`;
    }
    el('arc-grid').innerHTML = grid;
    el('arc-axis').innerHTML = `<g fill="#63717b" font-size="18">${labels}<text x="64" y="18">y / m</text><text x="854" y="435" text-anchor="end">地面坐标 x / m</text></g>`;
    const x0 = sx(s.cartX), x1 = sx(s.cartX + params.length), x2 = sx(s.cartX + params.length + params.radius), y0 = sy(0), yt = sy(params.radius), r = params.radius * scale;
    const curve = `M${x0} ${y0}H${x1}A${r} ${r} 0 0 0 ${x2} ${yt}`;
    const wheelRadius = Math.min(0.12, params.floorHeight / 4) * scale;
    const groundY = sy(-params.floorHeight), wheelY = groundY - wheelRadius, boardBottom = groundY - 2 * wheelRadius;
    el('arc-device').innerHTML = `<path d="${curve}V${boardBottom}H${x0}Z" fill="#f0f5f3" stroke="#7f928a" stroke-width="2"/>
      <path d="${curve}" fill="none" stroke="#50665d" stroke-width="4"/>
      ${params.friction > 0 ? `<path d="M${x0} ${y0}H${x1}" stroke="${orange}" stroke-width="5" stroke-dasharray="4 5"/>` : ''}
      <circle cx="${x0 + (x2 - x0) * 0.23}" cy="${wheelY}" r="${wheelRadius}" fill="white" stroke="#7f928a" stroke-width="2"/>
      <circle cx="${x0 + (x2 - x0) * 0.77}" cy="${wheelY}" r="${wheelRadius}" fill="white" stroke="#7f928a" stroke-width="2"/>
      <path d="M${left} ${groundY}H${right}" stroke="#9aafa5" stroke-width="2"/>
      <g fill="#536d64" font-size="18"><text x="${(x0 + x1) / 2}" y="${y0 + 67}" text-anchor="middle">水平段 L = ${compact(params.length)} m</text><text x="${x2 + 14}" y="${(y0 + yt) / 2}">R = ${compact(params.radius)} m</text></g>`;
    const bx = sx(s.ballX), by = sy(s.y);
    el('arc-flight-trail').setAttribute('d', motion.flights.filter(f => time > f.start).map(f => {
      const end = Math.min(time, f.end);
      return Array.from({ length: 81 }, (_, i) => { const point = motion.stateAt(f.start + (end - f.start) * i / 80); return `${i ? 'L' : 'M'}${sx(point.ballX)} ${sy(point.y)}` }).join('');
    }).join(''));
    el('arc-ball').setAttribute('cx', `${bx}`); el('arc-ball').setAttribute('cy', `${by}`);
    el('arc-origin').innerHTML = `<path d="M${sx(0)} ${top}V${bottom}" stroke="#9aaba4" stroke-dasharray="4 5"/><text x="${sx(0) + 7}" y="${top + 18}" fill="#63717b" font-size="18">初始车左端</text>`;
    // Velocity arrows show directions only; position scale is independent.
    const arrow = (id: string, x: number, y: number, vx: number, vy: number) => {
      const speed = Math.hypot(vx, vy); if (speed < 1e-9) return '';
      const color = id === 'ball' ? blue : orange;
      return `<path d="M${x} ${y}l${vx / speed * 62} ${-vy / speed * 62}" fill="none" stroke="${color}" stroke-width="3" marker-end="url(#arc-${id}-head)"/>`;
    };
    el('arc-velocity').innerHTML = el<HTMLInputElement>('arc-vectors').checked ? arrow('ball', bx, by - 15, s.ballVx, s.vy) + arrow('cart', (x0 + x2) / 2, boardBottom + 2, s.cartV, 0) : '';
    const status = running ? s.detached ? '离轨后运动中' : '运动中' : s.finished ? motion.ending === 'together' ? '相对滑动已停止' : '已到落地瞬间' : time > 0 ? '已暂停' : '准备就绪';
    el('arc-status').textContent = status;
    play.textContent = running ? '暂停' : s.finished ? '重新实验' : time > 0 ? '继续' : '开始实验';
    play.disabled = motion.duration === 0;
    progress.disabled = motion.duration === 0; progress.value = `${motion.duration ? Math.round(time / motion.duration * 1000) : 0}`;
    el('arc-time').textContent = `${fixed(time)} s`;
    const phaseText = { outward: '小球沿水平段向右滑动。', up: '小球沿圆弧上升，小车受到向右的作用力。', down: '小球沿圆弧下降，两者继续交换水平动量。', returning: '小球相对小车向左返回，注意它相对地面的速度。', flight: '小球离轨后只受重力，小车保持当前速度匀速运动。' };
    let observation = phaseText[s.phase];
    if (s.phase === 'up' && Math.abs(s.omega) < 1e-7 && s.y > 0) observation = '到达最高点：小球相对小车速度为零，两者水平速度相同；之后小球会沿圆弧返回。';
    if (s.detached) observation = s.freeFall ? '小球水平速度为零，离轨后做自由落体；小车继续匀速运动。'
      : s.phase === 'up' || s.y > 0 ? '小球从顶端离轨后做抛体运动；落回圆弧顶端时将平滑接回轨道，继续下滑。'
      : `小球从左端离轨后做平抛运动，水平速度为 ${signed(s.ballVx)} m/s；小车继续匀速运动。`;
    if (s.finished) observation = motion.ending === 'together'
      ? `两者相对滑动停止，共同水平速度 ${signed(s.cartV)} m/s。这里只结束观察，两者可能仍相对地面运动。`
      : '小球已到落地瞬间，显示接触地面前的速度。此次观察结束，不包含落地碰撞后的运动。';
    el('arc-observation').textContent = observation;
    el('arc-momentum').textContent = `${fixed(s.ballMomentum + s.cartMomentum)} kg·m/s`;
    el('arc-energy').textContent = `${fixed(s.mechanical)} + ${fixed(s.heat)} = ${fixed(s.totalEnergy)} J`;
    el('arc-work').textContent = `${fixed(s.workOnCart)} J`;
    for (const [key, ball, cart] of [['vx', s.ballVx, s.cartV], ['vy', s.vy, 0], ['dx', s.ballDisplacement, s.cartX], ['px', s.ballMomentum, s.cartMomentum], ['kinetic', s.ballK, s.cartK]] as const) {
      el(`arc-ball-${key}`).textContent = key === 'kinetic' ? fixed(ball) : signed(ball);
      el(`arc-cart-${key}`).textContent = key === 'kinetic' ? fixed(cart) : signed(cart);
    }
    el('arc-height').textContent = `${fixed(s.y + params.floorHeight)} m`; el('arc-potential').textContent = `${fixed(s.potential)} J`;
    el('arc-mechanical').textContent = `${fixed(s.mechanical)} J`; el('arc-heat').textContent = `${fixed(s.heat)} J`;
    el('arc-equations').textContent = `m v球ₓ + M v车 = ${fixed(motion.momentum)} kg·m/s；K球 + K车 + mgy + Q = ${fixed(motion.initialEnergy)} J。轨道水平段为 y = 0；地面为 y = −${compact(params.floorHeight)} m，势能以水平段为零点。`;
    const visible = x0 >= left + 12 && x2 <= right - 80 && yt >= top + 25 && groundY <= bottom - 20;
    el('arc-view-note').textContent = visible && bx >= left && bx <= right && by >= top && by <= bottom
      ? '蓝色实线为已发生的离轨轨迹；速度箭头仅表示方向。跟随运动时，坐标仍相对地面。'
      : '小球或装置超出视野，可缩小、拖动或点“显示完整运动”。这些操作不改变运动状态。';
    for (const key of ['time', 'q', 'y', 'cartX', 'ballX', 'ballDisplacement', 'cartV', 'ballVx', 'vy', 'heat', 'totalEnergy', 'workOnCart'] as const) stage.dataset[key] = `${s[key]}`;
    stage.dataset.running = `${running}`; stage.dataset.ending = motion.ending; stage.dataset.freeFall = `${s.freeFall}`;
    stage.dataset.detached = `${s.detached}`; stage.dataset.landed = `${s.landed}`; stage.dataset.phase = s.phase;
  }

  function stop() { running = false; cancelAnimationFrame(frame); lastTimestamp = 0 }
  function reset() { stop(); time = 0; render() }
  function rebuild() {
    stop(); time = 0; motion = createMotion(params);
    el('arc-events').innerHTML = motion.events.map(e => `<button class="quiet-button" data-event="${e.id}">${e.label}</button>`).join('');
    sync(); render();
  }
  function sync() {
    for (const key of Object.keys(fields) as Field[]) {
      el<HTMLInputElement>(`arc-${key}`).value = `${params[key]}`;
      el<HTMLInputElement>(`arc-${key}-number`).value = `${+params[key].toFixed(8)}`;
    }
    el<HTMLSelectElement>('arc-start').value = params.start; el<HTMLSelectElement>('arc-gravity').value = `${params.gravity}`;
    for (const suffix of ['', '-number']) el<HTMLInputElement>(`arc-initialSpeed${suffix}`).disabled = params.start === 'top';
    const critical = criticalRadius(params), available = params.start === 'left' && critical >= limits.radius.min && critical <= limits.radius.max;
    el<HTMLButtonElement>('arc-critical').disabled = !available;
    el('arc-critical-note').textContent = params.start === 'top' ? '顶端释放：小球与小车均从静止开始，入射初速度不参与计算。'
      : critical <= 0 ? '当前摩擦会使小球在水平段停止，无法到达圆弧。'
      : `恰好到顶所需 R = ${fixed(critical, 4)} m${available ? '；大于它时提前折返，小于它时可能从顶端离轨。' : '，超出半径可调范围。'}`;
    const mu = freeFallFriction(params);
    el('arc-condition-note').textContent = mu === null ? '当前质量或初速度不满足“从左端冲入、返回后自由落体”的条件。'
      : `从左端冲入并返回左端时，v球ₓ = 0 需要 μ = v₀²(1 − m/M)/(4gL) = ${fixed(mu, 6)}，还须能在圆弧上折返并返回左端。“返回后自由落体”载入原题示例。`;
  }
  function tick(timestamp: number) {
    if (!running || disposed) return;
    if (lastTimestamp) time = Math.min(motion.duration, time + Math.min((timestamp - lastTimestamp) / 1000, 0.1) * Number(playbackSpeed.value));
    lastTimestamp = timestamp;
    if (time >= motion.duration) stop(); render(); if (running) frame = requestAnimationFrame(tick);
  }
  for (const key of Object.keys(fields) as Field[]) {
    const update = (raw: number) => { if (!Number.isFinite(raw)) { sync(); return } const { min, max } = limits[key]; params[key] = Math.min(max, Math.max(min, raw)); rebuild() };
    const slider = el<HTMLInputElement>(`arc-${key}`), number = el<HTMLInputElement>(`arc-${key}-number`);
    slider.addEventListener('input', () => update(slider.valueAsNumber));
    number.addEventListener('change', () => update(number.value.trim() ? number.valueAsNumber : NaN));
  }
  el('arc-start').addEventListener('change', () => { params.start = el<HTMLSelectElement>('arc-start').value as ArcParameters['start']; rebuild() });
  el('arc-gravity').addEventListener('change', () => { params.gravity = Number(el<HTMLSelectElement>('arc-gravity').value); rebuild() });
  for (const [id, patch] of [['original', {}], ['top-preset', { start: 'top' }], ['freefall-preset', { friction: 0.225 }]] as const) el(`arc-${id}`).addEventListener('click', () => { params = { ...defaults, ...patch }; rebuild(); fit() });
  el('arc-critical').addEventListener('click', () => { if (el<HTMLButtonElement>('arc-critical').disabled) return; params.radius = criticalRadius(params); rebuild() });
  play.addEventListener('click', () => { if (running) stop(); else { if (time >= motion.duration) time = 0; running = true; frame = requestAnimationFrame(tick) } render() });
  el('arc-reset').addEventListener('click', reset);
  progress.addEventListener('input', () => { stop(); time = motion.duration * Number(progress.value) / 1000; render() });
  el('arc-events').addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLElement>('[data-event]'), found = motion.events.find(e => e.id === button?.dataset.event);
    if (found) { stop(); time = found.time; render() }
  });
  function fit() {
    const samples = Array.from({ length: 161 }, (_, i) => motion.stateAt(motion.duration * i / 160));
    const minX = Math.min(...samples.map(s => Math.min(s.cartX, s.ballX))), maxX = Math.max(...samples.map(s => Math.max(s.cartX + params.length + params.radius, s.ballX)));
    const high = Math.max(params.radius, ...samples.map(s => s.y));
    viewport.setGridSize(Math.ceil(Math.max((maxX - minX + 1) / 12, (high + params.floorHeight + 0.6) / 5) * 10) / 10);
    follow.checked = false; viewport.centerOn((minX + maxX) / 2, (high - params.floorHeight) / 2);
  }
  el('arc-fit').addEventListener('click', fit);
  el('arc-home').addEventListener('click', () => { follow.checked = false; viewport.home() });
  el('arc-locate').addEventListener('click', () => { follow.checked = false; const s = motion.stateAt(time); viewport.centerOn(s.cartX + (params.length + params.radius) / 2, (params.radius - params.floorHeight) / 2) });
  follow.addEventListener('change', render); el('arc-vectors').addEventListener('change', render);
  el('arc-restore').addEventListener('click', () => { params = { ...defaults }; follow.checked = true; playbackSpeed.value = '0.25'; el<HTMLInputElement>('arc-vectors').checked = true; rebuild(); viewport.reset() });
  function onVisibility() { if (document.hidden && running) { stop(); render() } }
  document.addEventListener('visibilitychange', onVisibility);
  rebuild();
  return () => { disposed = true; stop(); viewport.dispose(); document.removeEventListener('visibilitychange', onVisibility) };
}

function fixed(n: number, digits = 2) { return (Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n).toFixed(digits) }
function signed(n: number) { return `${n >= 0.005 ? '+' : ''}${fixed(n)}` }
function compact(n: number) { return `${+n.toFixed(2)}` }
function parameter(key: Field) {
  const [label, unit] = fields[key], { min, max, step } = limits[key];
  return `<div class="parameter"><label for="arc-${key}">${label}</label><div class="parameter-value"><input id="arc-${key}-number" type="number" min="${min}" max="${max}" step="${step}" value="${defaults[key]}" inputmode="decimal" aria-label="${label}数值"><span>${unit}</span></div><input id="arc-${key}" type="range" min="${min}" max="${max}" step="${step}" value="${defaults[key]}"><div class="range-labels"><span>${min} ${unit}</span><span>${max} ${unit}</span></div></div>`;
}
