import {
  defaults, limits, DURATION, initialState, advanceState, forceComponents, type MotionState
} from './constant-force';
import { createViewport, viewportTools } from '../viewport';

export function mountConstantForce(root: HTMLElement) {
  root.innerHTML = `
  <section class="lab-layout force-layout" aria-label="外力与曲线运动实验台">
    <div class="experiment-panel">
      <div class="stage-heading"><h2>运动观察</h2><span id="force-status" role="status">准备就绪</span></div>
      <div class="legend force-legend"><span><i class="line"></i>运动轨迹</span><span><i class="line velocity-line"></i>速度方向</span><span><i class="line external-line"></i>外力方向</span></div>
      ${viewportTools('force')}
      <svg id="force-stage" viewBox="0 0 900 520" role="img" aria-describedby="force-pan-hint" aria-label="小球运动轨迹，向右为 x 正方向，向上为 y 正方向，两轴单位均为米；可拖动或用方向键平移视野">
        <title>外力与曲线运动</title><desc>轨迹随小球运动保留；实时改变外力只改变加速度，不会使位置或速度跳变。</desc>
        <defs>
          <clipPath id="force-plot-clip"><rect id="force-plot-area" x="82" y="38" width="758" height="422"/></clipPath>
          <marker id="force-velocity-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="#3079b3"/></marker>
          <marker id="force-external-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="#b77720"/></marker>
        </defs>
        <g id="force-axes"></g>
        <g clip-path="url(#force-plot-clip)">
        <path id="force-trail" fill="none" stroke="#147d70" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
        <circle id="force-origin" r="4" fill="white" stroke="#81958f" stroke-width="2"/>
        <path id="force-velocity-arrow" fill="none" stroke="#3079b3" stroke-width="3" marker-end="url(#force-velocity-head)"/>
        <path id="force-external-arrow" fill="none" stroke="#b77720" stroke-width="3" marker-end="url(#force-external-head)"/>
        <circle id="force-ball" r="8" fill="#147d70" stroke="white" stroke-width="2"/>
        </g>
      </svg>
      <div class="playback">
        <div class="playback-buttons"><button id="force-play" class="primary-button">开始实验</button><button id="force-reset" class="secondary-button">重置</button>
          <label class="speed-picker">播放速度<select id="force-playback-speed" aria-label="播放速度"><option value="1">正常 1×</option><option value="0.5">慢放 0.5×</option><option value="0.25">慢放 0.25×</option></select></label>
        </div>
        <div class="force-time-row"><label for="force-progress">实验时间</label><progress id="force-progress" max="${DURATION}" value="0"></progress><output id="force-time">0.00 / ${DURATION}.00 s</output></div>
      </div>
      <div class="force-observation"><p id="force-motion-note"></p><span id="force-view-status">坐标比例固定 · 箭头仅表示方向</span></div>
      <dl class="force-readouts"><div><dt>当前位置 x</dt><dd id="force-x-value"></dd></div><div><dt>当前位置 y</dt><dd id="force-y-value"></dd></div><div><dt>速率</dt><dd id="force-speed-value"></dd></div><div><dt>加速度大小</dt><dd id="force-acceleration-value"></dd></div></dl>
    </div>
    <aside class="controls-panel force-controls" aria-label="实验设置"><h2>实验参数 <small>质量 1 kg</small></h2>
      ${parameter('force-speed', '初速度', 'm/s', defaults.speed, limits.speed)}
      <p class="option-note">初速度水平向右；修改后重新开始。</p>
      ${parameter('force-magnitude', '外力大小', 'N', defaults.force, limits.force)}
      ${parameter('force-angle', '外力方向', '°', defaults.angle, limits.angle)}
      <div class="force-directions" aria-label="外力快捷方向">${[['向右', 0], ['向上', 90], ['向左', 180], ['向下', 270]].map(([label, angle]) => `<button class="quiet-button" data-angle="${angle}" aria-pressed="false">${label}</button>`).join('')}</div>
      <p class="option-note">0° 向右，90° 向上，逆时针为正。</p>
      <p class="parameter-hint">外力实时生效，位置、速度与轨迹连续保留。</p>
      <button id="force-restore" class="restore-button">恢复默认设置</button>
    </aside>
  </section>`;

  function el<T extends Element = HTMLElement>(id: string): T { return root.querySelector<T>(`#${id}`)! }
  let params = { ...defaults };
  let state = initialState(params.speed);
  let trail: MotionState[] = [{ ...state }];
  let running = false, frame = 0, lastTimestamp = 0, disposed = false;
  let viewHeight = 520;
  const stage = el<SVGSVGElement>('force-stage');
  const play = el<HTMLButtonElement>('force-play');
  const playbackSpeed = el<HTMLSelectElement>('force-playback-speed');
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-angle]'));
  const fields = { speed: 'force-speed', force: 'force-magnitude', angle: 'force-angle' } as const;
  const scale = 10, left = 82, right = 840, top = 38;
  const origin = () => ({ x: (left + right) / 2, y: (top + viewHeight - 60) / 2 });
  const viewport = createViewport(stage, {
    scale, origin, controls: el<HTMLElement>('force-view-controls'),
    home: currentScale => ({ x: (origin().x - left - 75) / currentScale, y: (viewHeight - 60 - 75 - origin().y) / currentScale }),
    onChange: render
  });
  const { sx, sy } = viewport;

  function render() {
    const bottom = viewHeight - 60;
    const scale = viewport.scale;
    const minX = (left - sx(0)) / scale, maxX = (right - sx(0)) / scale;
    const minY = (sy(0) - bottom) / scale, maxY = (sy(0) - top) / scale;
    const step = viewport.gridSize;
    el('force-plot-area').setAttribute('height', `${bottom - top}`);
    let grid = '', ticks = '';
    for (let x = Math.ceil(minX / step) * step; x <= maxX; x += step) {
      grid += `<path d="M${sx(x)} ${top}V${bottom}" stroke="${Math.abs(x) < step / 100 ? '#a7b5b9' : '#edf0f2'}"/>`;
      if (tickLabel(x).length < 5 || Math.round(x / step) % 2 === 0) ticks += `<text x="${sx(x)}" y="${bottom + 25}" text-anchor="middle">${tickLabel(x)}</text>`;
    }
    for (let y = Math.ceil(minY / step) * step; y <= maxY; y += step) {
      grid += `<path d="M${left} ${sy(y)}H${right}" stroke="${Math.abs(y) < step / 100 ? '#a7b5b9' : '#edf0f2'}"/>`;
      ticks += `<text x="${left - 12}" y="${sy(y) + 6}" text-anchor="end">${tickLabel(y)}</text>`;
    }
    el('force-axes').innerHTML = `${grid}<g fill="#63717b" font-size="19">${ticks}<text x="${left}" y="23">y / m</text><text x="${right}" y="${viewHeight - 7}" text-anchor="end">x / m</text></g>`;
    const points = trail[trail.length - 1].time === state.time ? trail : [...trail, state];
    el('force-trail').setAttribute('d', points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(2)},${sy(p.y).toFixed(2)}`).join(' '));
    for (const [id, x, y] of [['force-ball', state.x, state.y], ['force-origin', 0, 0]] as const) {
      el(id).setAttribute('cx', `${sx(x)}`); el(id).setAttribute('cy', `${sy(y)}`);
    }
    const { fx, fy } = forceComponents(params.force, params.angle);
    function arrow(id: string, x: number, y: number) {
      const magnitude = Math.hypot(x, y);
      el(id).setAttribute('visibility', magnitude > 1e-9 ? 'visible' : 'hidden');
      el(id).setAttribute('d', magnitude > 1e-9 ? `M${sx(state.x)} ${sy(state.y)}l${52 * x / magnitude} ${-52 * y / magnitude}` : '');
    }
    arrow('force-velocity-arrow', state.vx, state.vy);
    arrow('force-external-arrow', fx, fy);
    for (const key of ['time', 'x', 'y', 'vx', 'vy'] as const) stage.dataset[key] = `${state[key]}`;
    stage.dataset.running = `${running}`;
    el('force-x-value').textContent = `${format(state.x)} m`;
    el('force-y-value').textContent = `${format(state.y)} m`;
    el('force-speed-value').textContent = `${format(Math.hypot(state.vx, state.vy))} m/s`;
    el('force-acceleration-value').textContent = `${format(params.force)} m/s²`;
    el<HTMLOutputElement>('force-time').value = `${state.time.toFixed(2)} / ${DURATION}.00 s`;
    el<HTMLProgressElement>('force-progress').value = state.time;
    play.textContent = running ? '暂停' : state.time >= DURATION ? '重新实验' : state.time > 0 ? '继续' : '开始实验';
    const status = running ? '运动中' : state.time >= DURATION ? '本次观察结束' : state.time > 0 ? '已暂停' : '准备就绪';
    if (el('force-status').textContent !== status) el('force-status').textContent = status;
    el('force-motion-note').textContent = motionNote(state, fx, fy);
    const inView = sx(state.x) >= left + 10 && sx(state.x) <= right - 10 && sy(state.y) >= top + 10 && sy(state.y) <= bottom - 10;
    el('force-view-status').textContent = inView ? '坐标比例由你设定 · 箭头仅表示方向' : '小球已移出视野，可拖动画面、缩小或点击“定位小球”。';
  }
  function stop() { running = false; cancelAnimationFrame(frame); lastTimestamp = 0 }
  function reset() {
    stop(); state = initialState(params.speed); trail = [{ ...state }];
    render();
  }
  function tick(timestamp: number) {
    if (!running || disposed) return;
    if (lastTimestamp) {
      const dt = Math.min(DURATION - state.time, Math.min((timestamp - lastTimestamp) / 1000, 0.1) * Number(playbackSpeed.value));
      state = advanceState(state, params, dt);
      if (state.time - trail[trail.length - 1].time >= 0.025 || state.time >= DURATION) trail.push({ ...state });
    }
    lastTimestamp = timestamp;
    if (state.time >= DURATION) stop();
    render();
    if (running) frame = requestAnimationFrame(tick);
  }
  function syncInputs() {
    for (const key of ['speed', 'force', 'angle'] as const) {
      el<HTMLInputElement>(fields[key]).value = `${params[key]}`;
      el<HTMLInputElement>(`${fields[key]}-number`).value = `${params[key]}`;
    }
    buttons.forEach(button => button.setAttribute('aria-pressed', `${Number(button.dataset.angle) === params.angle % 360}`));
  }
  function changeParam(key: 'speed' | 'force' | 'angle', value: number) {
    if (!Number.isFinite(value)) { syncInputs(); return }
    const { min, max, step } = limits[key];
    const next = Math.max(min, Math.min(max, Math.round(value / step) * step));
    if (next !== params[key]) {
      params[key] = next;
      if (key === 'speed') reset();
      else { if (trail[trail.length - 1].time !== state.time) trail.push({ ...state }); render() }
    }
    syncInputs();
  }
  for (const key of ['speed', 'force', 'angle'] as const) {
    const slider = el<HTMLInputElement>(fields[key]);
    const numeric = el<HTMLInputElement>(`${fields[key]}-number`);
    slider.addEventListener('input', () => changeParam(key, slider.valueAsNumber));
    numeric.addEventListener('change', () => changeParam(key, numeric.value.trim() ? numeric.valueAsNumber : NaN));
  }
  buttons.forEach(button => button.addEventListener('click', () => changeParam('angle', Number(button.dataset.angle))));
  play.addEventListener('click', () => {
    if (running) stop();
    else { if (state.time >= DURATION) reset(); running = true; lastTimestamp = 0; frame = requestAnimationFrame(tick) }
    render();
  });
  el('force-reset').addEventListener('click', reset);
  el('force-home').addEventListener('click', () => viewport.home());
  el('force-locate').addEventListener('click', () => viewport.centerOn(state.x, state.y));
  el('force-restore').addEventListener('click', () => { params = { ...defaults }; playbackSpeed.value = '1'; syncInputs(); reset(); viewport.reset() });
  function onVisibility() { if (document.hidden && running) { stop(); render() } }
  document.addEventListener('visibilitychange', onVisibility);
  let sized = false;
  const resize = new ResizeObserver(() => {
    const box = stage.getBoundingClientRect();
    const compact = matchMedia('(min-width:901px) and (max-height:1000px)').matches;
    viewHeight = compact && box.width ? Math.max(320, 900 * box.height / box.width) : 520;
    stage.setAttribute('viewBox', `0 0 900 ${viewHeight}`);
    if (!sized) { sized = true; viewport.home() } else render();
  });
  syncInputs(); render(); resize.observe(stage);
  return () => { disposed = true; stop(); viewport.dispose(); resize.disconnect(); document.removeEventListener('visibilitychange', onVisibility) };
}

function motionNote(state: MotionState, fx: number, fy: number) {
  const speed = Math.hypot(state.vx, state.vy), force = Math.hypot(fx, fy);
  if (force === 0) return speed < 1e-9 ? '外力为零，小球保持静止。' : '外力为零，小球沿当前速度方向做匀速直线运动。';
  if (speed < 1e-9) return '此刻速度为零，小球将沿外力方向加速。';
  if (Math.abs(state.vx * fy - state.vy * fx) > 1e-8 * speed * force) return '此刻外力与速度不共线，速度方向正在改变。';
  return state.vx * fx + state.vy * fy > 0 ? '此刻外力与速度同向，小球沿直线加速。' : '此刻外力与速度反向，小球减速；保持此力将反向运动。';
}
function format(value: number) { return (Math.abs(value) < 0.005 ? 0 : value).toFixed(2) }
function tickLabel(value: number) { return `${+value.toFixed(2)}` }
function parameter(id: string, title: string, unit: string, value: number, range: { min: number; max: number; step: number }) {
  return `<div class="parameter"><label for="${id}">${title}</label><div class="parameter-value"><input type="number" id="${id}-number" aria-label="${title}数值" value="${value}" min="${range.min}" max="${range.max}" step="${range.step}" inputmode="decimal"/><span>${unit}</span></div><input type="range" id="${id}" aria-label="${title}" min="${range.min}" max="${range.max}" step="${range.step}" value="${value}"/><div class="range-labels"><span>${range.min} ${unit}</span><span>${range.max} ${unit}</span></div></div>`;
}
