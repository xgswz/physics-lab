import './plank-block.css';
import {
  DEFAULT_PLANK_BLOCK_PARAMETERS as defaults, PLANK_BLOCK_PARAMETER_LIMITS as limits,
  GRAVITY, MAX_DURATION, summarize, stateAt, type PlankBlockParameters
} from './plank-block';
import { createViewport, viewportTools } from '../viewport';
import { mountPlankVelocityChart } from './plank-block-chart';

const fields = {
  blockMass: 'plank-block-mass', plankMass: 'plank-plank-mass', friction: 'plank-friction', groundFriction: 'plank-ground-friction',
  force: 'plank-force', length: 'plank-length', blockSpeed: 'plank-block-speed', plankSpeed: 'plank-plank-speed'
} as const;
type NumericParameter = keyof typeof fields;

export function mountPlankBlock(root: HTMLElement) {
  root.innerHTML = `<section class="lab-layout plank-lab" aria-label="板块运动实验台">
    <div class="experiment-panel">
      <div class="stage-heading"><h2>运动与水平受力</h2><span id="plank-run-status" role="status">准备就绪</span></div>
      <div class="playback-buttons plank-primary-playback"><button id="plank-play" class="primary-button">开始实验</button><button id="plank-reset" class="secondary-button">重置</button><label class="speed-picker">播放速度<select id="plank-playback-speed" aria-label="播放速度"><option value="1">正常 1×</option><option value="0.5">慢放 0.5×</option><option value="0.25">慢放 0.25×</option></select></label></div>
      <div class="legend plank-legend"><span><i class="line velocity-line"></i>速度</span><span><i class="line external-line"></i>外加拉力</span><span><i class="line plank-friction-line"></i>摩擦力</span><label class="plank-follow-control"><input id="plank-follow" type="checkbox" checked/>跟随木板</label></div>
      ${viewportTools('plank', { locateLabel: '定位木板', hint: '左右拖动画面可暂停跟随' })}
      <svg id="plank-stage" viewBox="0 0 900 430" role="img" aria-describedby="plank-pan-hint" aria-label="物块与木板在水平地面上的运动，两处摩擦因数均可调，向右为正，横坐标单位为米；可左右拖动或用方向键平移视野">
        <title>板块运动</title><desc>物块从指定位置出发，比较两者的速度、加速度和摩擦力。物块视为质点，画出的方块只用于识别。</desc>
        <defs>
          <clipPath id="plank-clip"><rect x="55" y="36" width="790" height="356"/></clipPath>
          <marker id="plank-velocity-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="#3079b3"/></marker>
          <marker id="plank-force-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="#b77720"/></marker>
          <marker id="plank-friction-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="#775aa5"/></marker>
        </defs>
        <g id="plank-axes"></g>
        <g clip-path="url(#plank-clip)">
          <path id="plank-ground" d="M55 237H845" stroke="#bdc8cc" stroke-width="2"/>
          <path id="plank-initial-mark" stroke="#8da8a2" stroke-dasharray="5 5"/>
          <rect id="plank-board" y="205" height="30" rx="3" fill="#e9efee" stroke="#758f88" stroke-width="2"/>
          <text id="plank-board-label" y="226" text-anchor="middle" fill="#425c55" font-size="20">木板 M</text>
          <rect id="plank-block" y="173" width="32" height="32" rx="3" fill="#147d70"/>
          <circle id="plank-block-center" cy="189" r="2.5" fill="white"/>
          <text id="plank-block-label" y="166" text-anchor="middle" fill="#147d70" font-size="20">物块 m</text>
          <g id="plank-motion-arrows"></g>
        </g>
      </svg>
      <p id="plank-view-status" class="plank-view-note">坐标比例由你设定 · 箭头长度仅示意</p>
      <div class="plank-explanation"><strong id="plank-phase" role="status"></strong><p id="plank-explanation"></p></div>
      <div class="playback">
        <div class="plank-events" aria-label="跳到关键时刻"><button id="plank-event-initial" class="quiet-button">初始状态</button><button id="plank-event-equal" class="quiet-button">速度相等</button><button id="plank-event-edge" class="quiet-button">到达板端</button><button id="plank-event-force-start" class="quiet-button">加入外力</button><button id="plank-event-force-end" class="quiet-button">撤去外力</button></div>
        <div class="timeline"><label for="plank-progress">实验进度</label><input id="plank-progress" aria-label="实验进度" type="range" min="0" max="1000" step="1" value="0"/><output id="plank-time">0.000 s</output></div>
      </div>
      <section class="plank-velocity-panel" id="plank-velocity-panel" aria-label="速度—时间图像"></section>
      <div class="plank-readings">
        <p class="plank-sign-note">取向右为正；木板位置指左端位置。</p>
        <table aria-label="物块与木板实时物理量"><thead><tr><th scope="col">物理量</th><th scope="col">物块 m</th><th scope="col">木板 M</th></tr></thead><tbody>
          ${readingRow('位置 x', 'position')}${readingRow('速度 v', 'velocity')}${readingRow('加速度 a', 'acceleration')}${readingRow('板块间摩擦力', 'friction')}
          <tr><th scope="row">地面摩擦力</th><td>—</td><td id="plank-ground-friction-value"></td></tr>${readingRow('合力', 'net')}
        </tbody></table>
        <div class="plank-relative-readings"><div><span>物块距木板左端</span><strong id="plank-relative-position-value"></strong></div><div><span>相对速度 v物 − v板</span><strong id="plank-relative-velocity-value"></strong></div></div>
        <div class="plank-relative-track" role="img" aria-label="物块在木板上的相对位置"><span>左端</span><div><i id="plank-relative-marker"></i></div><span>右端</span></div>
        <div class="plank-equations"><p><strong>物块：F物 + f物 = ma物</strong><span id="plank-block-equation-value"></span></p><p><strong>木板：F板 + f板 + f地 = Ma板</strong><span id="plank-plank-equation-value"></span></p></div>
      </div>
    </div>
    <aside class="controls-panel plank-controls" aria-label="实验设置">
      <h2>实验参数</h2>
      <label class="plank-target-label" for="plank-target">拉力作用对象<select id="plank-target" aria-label="拉力作用对象"><option value="plank">拉木板</option><option value="block">拉物块</option></select></label>
      <p class="plank-direction-note">拉力作用时恒定向右；初速度可正可负。</p>
      <div class="plank-parameter-grid">
        <div class="parameter plank-position">
          <label for="plank-position">物块初始位置（距左端）</label>
          <div class="parameter-value"><input type="number" id="plank-position-number" aria-label="物块初始位置数值" min="0" step="0.01" inputmode="decimal"><span id="plank-position-unit"></span></div>
          <input type="range" id="plank-position" aria-label="物块初始位置" min="0" step="0.01">
          <div class="plank-position-presets">
            <button class="quiet-button" id="plank-left">左端</button>
            <button class="quiet-button" id="plank-middle">中点</button>
            <button class="quiet-button" id="plank-right">右端</button>
          </div>
        </div>
        ${parameter('blockMass', '物块质量', 'kg')}${parameter('plankMass', '木板质量', 'kg')}
        ${parameter('blockSpeed', '物块初速度', 'm/s')}${parameter('plankSpeed', '木板初速度', 'm/s')}
        ${parameter('friction', '板块间摩擦因数', '')}${parameter('groundFriction', '板与地面摩擦因数', '')}
        ${parameter('force', '水平拉力', 'N')}${parameter('length', '木板长度', 'm')}
      </div>
      <form id="plank-force-time-form" class="plank-force-time-form" novalidate>
        <div class="plank-force-time-heading"><h3>外力作用时间</h3><label><input id="plank-force-always" type="checkbox" checked/>全程施力</label></div>
        <div class="plank-force-time-inputs"><label>开始作用 / s<input id="plank-force-start" type="number" aria-label="外力开始时间" value="0" min="0" max="20" step="any" inputmode="decimal" required/></label><label>停止作用 / s<input id="plank-force-end" type="number" aria-label="外力停止时间" value="20" min="0" max="20" step="any" inputmode="decimal" required/></label></div>
        <button type="submit" class="quiet-button">应用时间</button>
        <p id="plank-force-time-error" class="plank-chart-range-error" role="alert" hidden></p>
        <p class="plank-force-time-note">设置后点击“应用时间”；从开始时刻加入外力，停止时刻起撤去。时间范围 0–20 s。</p>
      </form>
      <p id="plank-force-status" class="plank-parameter-note" role="status"></p>
      <p class="plank-parameter-note">初速度：正值向右，负值向左。改变参数后回到初始状态。</p>
      <p id="plank-threshold-note" class="plank-parameter-note"></p>
      <details class="plank-assumptions"><summary>模型约定</summary><p>水平地面，竖直受力平衡。板块间摩擦因数为 μ₁，板与地面为 μ₂；μ₂ = 0 时地面光滑。两处均取最大静摩擦力等于滑动摩擦力，上限分别为 μ₁mg 和 μ₂(m+M)g，静止时实际静摩擦力按需要取值。忽略物块尺寸，初始位置从木板左端量起；到达板端或观察满 ${MAX_DURATION} 秒时暂停，不演示离板后运动。g = ${GRAVITY} m/s²。</p></details>
      <button id="plank-restore" class="restore-button">恢复默认设置</button>
    </aside>
  </section>`;

  const el = <T extends Element = HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  let params = { ...defaults };
  let summary = summarize(params);
  let time = 0, running = false, frame = 0, lastTimestamp = 0, disposed = false;
  const stage = el<SVGSVGElement>('plank-stage');
  const play = el<HTMLButtonElement>('plank-play');
  const speed = el<HTMLSelectElement>('plank-playback-speed');
  const progress = el<HTMLInputElement>('plank-progress');
  const position = el<HTMLInputElement>('plank-position');
  const distance = el<HTMLInputElement>('plank-position-number');
  const startPosition = () => params.initialPosition ?? params.length / 2;
  const follow = el<HTMLInputElement>('plank-follow');
  const equalButton = el<HTMLButtonElement>('plank-event-equal');
  const edgeButton = el<HTMLButtonElement>('plank-event-edge');
  const left = 55, right = 845;
  const viewport = createViewport(stage, {
    scale: 100, axis: 'x', origin: () => ({ x: (left + right) / 2, y: 205 }),
    home: scale => ({ x: ((left + right) / 2 - left - 40) / scale, y: 0 }),
    controls: el<HTMLElement>('plank-view-controls'), onChange: render,
    onPan: () => { follow.checked = false }
  });
  const { sx } = viewport;
  const velocityChart = mountPlankVelocityChart(el<HTMLElement>('plank-velocity-panel'));

  function render() {
    const state = stateAt(params, time);
    velocityChart.render(summary, state);
    if (follow.checked) viewport.centerOn(state.xPlank + params.length / 2, 0, { notify: false });
    const { scale, gridSize: step } = viewport;
    const minX = (left - sx(0)) / scale, maxX = (right - sx(0)) / scale;
    let grid = '', ticks = '';
    for (let x = Math.ceil(minX / step) * step; x <= maxX; x += step) {
      const zero = Math.abs(x) < step / 100;
      grid += `<path d="M${sx(x)} 40V390" stroke="${zero ? '#a7b5b9' : '#edf0f2'}"/>`;
      ticks += `<text x="${sx(x)}" y="417" text-anchor="middle">${+x.toFixed(2)}</text>`;
    }
    el('plank-axes').innerHTML = `${grid}<path d="M${left} 392H${right}" stroke="#a7b5b9"/><g fill="#63717b" font-size="20">${ticks}<text x="${right}" y="27" text-anchor="end">x / m</text></g>`;
    const blockX = sx(state.xBlock), plankX = sx(state.xPlank), plankWidth = params.length * scale;
    el('plank-board').setAttribute('x', `${plankX}`);
    el('plank-board').setAttribute('width', `${plankWidth}`);
    el('plank-board-label').setAttribute('x', `${plankX + plankWidth / 2}`);
    el('plank-block').setAttribute('x', `${blockX - 16}`);
    el('plank-block-center').setAttribute('cx', `${blockX}`);
    el('plank-block-label').setAttribute('x', `${blockX}`);
    el('plank-initial-mark').setAttribute('d', `M${sx(startPosition())} 153V235`);
    const maxForce = Math.max(params.force, params.friction * params.blockMass * GRAVITY,
      params.groundFriction * (params.blockMass + params.plankMass) * GRAVITY, 1);
    const arrows: string[] = [];
    function arrow(x: number, y: number, value: number, kind: 'velocity' | 'force' | 'friction', label: string) {
      if (Math.abs(value) < 1e-8) return;
      const size = kind === 'velocity' ? 58 : 28 + 48 * Math.abs(value) / maxForce;
      const end = x + Math.sign(value) * size;
      const color = { velocity: '#3079b3', force: '#b77720', friction: '#775aa5' }[kind];
      arrows.push(`<path d="M${x} ${y}H${end}" stroke="${color}" stroke-width="3" fill="none" marker-end="url(#plank-${kind}-head)"/><text x="${(x + end) / 2}" y="${y - 9}" text-anchor="middle" fill="${color}" font-size="19">${label}</text>`);
    }
    const plankCenter = plankX + plankWidth / 2;
    arrow(blockX, 68, state.vBlock, 'velocity', 'v物');
    arrow(blockX, 103, params.target === 'block' ? state.appliedForce : 0, 'force', 'F');
    arrow(blockX, 135, state.blockFriction, 'friction', 'f物');
    arrow(plankCenter, 267, state.vPlank, 'velocity', 'v板');
    arrow(plankCenter, 300, params.target === 'plank' ? state.appliedForce : 0, 'force', 'F');
    arrow(plankCenter, 333, state.plankFriction, 'friction', 'f板');
    arrow(plankCenter, 366, state.groundFriction, 'friction', 'f地');
    el('plank-motion-arrows').innerHTML = arrows.join('');

    for (const key of ['time', 'xBlock', 'xPlank', 'vBlock', 'vPlank', 'aBlock', 'aPlank', 'relativePosition', 'relativeVelocity'] as const) stage.dataset[key] = `${state[key]}`;
    stage.dataset.running = `${running}`;
    stage.dataset.phase = state.phase;
    stage.dataset.frictionKind = state.frictionKind;
    stage.dataset.groundFriction = `${state.groundFriction}`;
    stage.dataset.groundFrictionKind = state.groundFrictionKind;
    stage.dataset.appliedForce = `${state.appliedForce}`;
    stage.dataset.endTime = `${summary.endTime}`;
    for (const [body, position, velocity, acceleration, friction, net] of [
      ['block', state.xBlock, state.vBlock, state.aBlock, state.blockFriction, state.blockNet],
      ['plank', state.xPlank, state.vPlank, state.aPlank, state.plankFriction, state.plankNet]
    ] as const) {
      el(`plank-${body}-position-value`).textContent = signed(position, 'm');
      el(`plank-${body}-velocity-value`).textContent = signed(velocity, 'm/s');
      el(`plank-${body}-acceleration-value`).textContent = signed(acceleration, 'm/s²');
      el(`plank-${body}-friction-value`).textContent = signed(friction, 'N');
      el(`plank-${body}-net-value`).textContent = signed(net, 'N');
    }
    el('plank-relative-position-value').textContent = `${fixed(state.relativePosition)} / ${fixed(params.length)} m`;
    el('plank-ground-friction-value').textContent = signed(state.groundFriction, 'N');
    el('plank-relative-velocity-value').textContent = signed(state.relativeVelocity, 'm/s');
    el('plank-relative-marker').style.left = `${Math.max(0, Math.min(100, 100 * state.relativePosition / params.length))}%`;
    el('plank-block-equation-value').textContent = `${fixed(params.target === 'block' ? state.appliedForce : 0)} + (${fixed(state.blockFriction)}) = ${fixed(params.blockMass)} × (${fixed(state.aBlock)})`;
    el('plank-plank-equation-value').textContent = `${fixed(params.target === 'plank' ? state.appliedForce : 0)} + (${fixed(state.plankFriction)}) + (${fixed(state.groundFriction)}) = ${fixed(params.plankMass)} × (${fixed(state.aPlank)})`;
    const forcePhase = state.endedAtEdge ? '到达板端，保留结束瞬间受力' : !params.timedForce ? '全程施力' : time < (params.forceStart ?? 0) ? '等待加入外力' : time < (params.forceEnd ?? MAX_DURATION) ? '外力作用中' : '外力已撤去';
    const forceStatus = `${forcePhase} · 当前外力 ${fixed(state.appliedForce)} N`;
    if (el('plank-force-status').textContent !== forceStatus) el('plank-force-status').textContent = forceStatus;
    const edge = state.endedAtEdge;
    const finished = time >= summary.endTime;
    let phase: string, explanation: string;
    if (edge) {
      phase = '到达板端，演示暂停';
      explanation = `物块到达木板${summary.exitSide === 'left' ? '左' : '右'}端。表中保留到达板端瞬间的接触受力，不演示离板后运动。`;
      if (summary.endTime === 0) explanation = '物块起点在板端，相对木板向外滑，实验在 0 秒暂停。请把起点往板内移，或调整初速度和受力。';
    } else if (state.phase === 'common') {
      phase = state.vBlock === 0 && state.aBlock === 0 ? '相对静止 · 两者静止' : '相对静止 · 共同运动';
      explanation = state.blockFriction === 0 ? '两者速度相等，所需板块间摩擦力为零，保持相对静止。' : '板块间静摩擦力使两者加速度相等，保持相对静止；静摩擦力不一定达到上限。';
    } else {
      phase = '相对滑动';
      explanation = Math.abs(state.relativeVelocity) < 1e-8
        ? '此刻速度相等，但维持共同运动所需的静摩擦力超过最大值，两者即将再次相对滑动。'
        : `物块相对木板向${state.relativeVelocity > 0 ? '右' : '左'}滑动；滑动摩擦力阻碍相对运动，两者所受摩擦力等大反向。`;
    }
    if (params.groundFriction > 0) explanation += state.groundFrictionKind === 'static'
      ? ' 木板相对地面静止，地面静摩擦力按平衡需要取值。'
      : ' 木板相对地面滑动，地面摩擦力阻碍木板相对地面的运动。';
    if (finished && !edge) explanation += ` 已观察 ${MAX_DURATION} 秒，演示暂停；不表示两者停止运动。`;
    if (el('plank-phase').textContent !== phase) el('plank-phase').textContent = phase;
    if (el('plank-explanation').textContent !== explanation) el('plank-explanation').textContent = explanation;
    el('plank-time').textContent = `${fixed(time, 3)} s`;
    progress.disabled = play.disabled = summary.endTime === 0;
    progress.value = summary.endTime === 0 ? '0' : `${Math.round(time / summary.endTime * 1000)}`;
    play.textContent = running ? '暂停' : finished ? '重新实验' : time > 0 ? '继续' : '开始实验';
    const status = running ? '运动中' : finished ? edge ? '到达板端' : '本次观察结束' : time > 0 ? '已暂停' : '准备就绪';
    if (el('plank-run-status').textContent !== status) el('plank-run-status').textContent = status;
    const plankVisible = plankX + plankWidth >= left && plankX <= right;
    const blockVisible = blockX >= left && blockX <= right;
    el('plank-view-status').textContent = follow.checked && !blockVisible
      ? '物块在画面外，点击“缩小”可扩大视野。'
      : follow.checked
      ? '正在跟随木板 · 坐标为地面位置 · 箭头长度仅示意 · 物块视为质点'
      : plankVisible && blockVisible ? '手动视野 · 勾选“跟随木板”可继续跟随 · 箭头长度仅示意'
      : '装置已移出部分视野，可勾选“跟随木板”、缩小或点击“定位木板”。';
  }

  function stop() { running = false; cancelAnimationFrame(frame); lastTimestamp = 0 }
  function reset() { stop(); time = 0; render() }
  function tick(timestamp: number) {
    if (!running || disposed) return;
    if (lastTimestamp) time = Math.min(summary.endTime, time + Math.min((timestamp - lastTimestamp) / 1000, 0.1) * Number(speed.value));
    lastTimestamp = timestamp;
    if (time >= summary.endTime) stop();
    render();
    if (running) frame = requestAnimationFrame(tick);
  }
  function syncInputs() {
    el('plank-force-time-error').hidden = true;
    for (const key of Object.keys(fields) as NumericParameter[]) {
      el<HTMLInputElement>(fields[key]).value = `${params[key]}`;
      el<HTMLInputElement>(`${fields[key]}-number`).value = `${params[key]}`;
    }
    position.max = distance.max = String(params.length);
    position.value = distance.value = String(startPosition());
    el('plank-position-unit').textContent = `m / 板长 ${params.length} m`;
    el<HTMLSelectElement>('plank-target').value = params.target;
    equalButton.disabled = summary.equalSpeedTime === null;
    equalButton.title = summary.equalSpeedTime === null ? '本次观察内，两者尚未达到相同速度' : `t = ${fixed(summary.equalSpeedTime, 3)} s`;
    edgeButton.disabled = summary.exitTime === null;
    edgeButton.title = summary.exitTime === null ? `${MAX_DURATION} 秒内不会到达板端` : `t = ${fixed(summary.exitTime, 3)} s`;
    el<HTMLInputElement>('plank-force-always').checked = !params.timedForce;
    el<HTMLInputElement>('plank-force-start').value = `${params.forceStart ?? 0}`;
    el<HTMLInputElement>('plank-force-end').value = `${params.forceEnd ?? MAX_DURATION}`;
    el<HTMLButtonElement>('plank-event-force-start').disabled = !params.timedForce || (params.forceStart ?? 0) > summary.endTime;
    el<HTMLButtonElement>('plank-event-force-end').disabled = !params.timedForce || (params.forceEnd ?? MAX_DURATION) > summary.endTime;
    el('plank-threshold-note').textContent = summary.thresholdForce !== null
      ? `地面光滑时，两者速度相等后共同运动的拉力上限为 ${fixed(summary.thresholdForce)} N；这不保证此前已经共同运动。`
      : `板与地面的最大摩擦力为 ${fixed(params.groundFriction * (params.blockMass + params.plankMass) * GRAVITY)} N；实际受力取决于木板的运动状态。`;
  }
  function changeParameter(key: NumericParameter, raw: number) {
    if (!Number.isFinite(raw)) { syncInputs(); return }
    const { min, max, step } = limits[key];
    const next = +Math.max(min, Math.min(max, Math.round(raw / step) * step)).toFixed(4);
    if (params[key] !== next) {
      params[key] = next;
      if (key === 'length' && params.initialPosition !== undefined) {
        params.initialPosition = Math.min(params.initialPosition, next);
      }
      summary = summarize(params); reset();
    }
    syncInputs();
  }
  function setPosition(value?: number) {
    if (value !== undefined && !Number.isFinite(value)) { syncInputs(); return }
    params.initialPosition = value === undefined ? undefined : +Math.max(0, Math.min(params.length, value)).toFixed(2);
    summary = summarize(params); reset(); syncInputs();
  }
  position.addEventListener('input', () => setPosition(position.valueAsNumber));
  distance.addEventListener('change', () => setPosition(distance.valueAsNumber));
  el('plank-left').addEventListener('click', () => setPosition(0));
  el('plank-middle').addEventListener('click', () => setPosition());
  el('plank-right').addEventListener('click', () => setPosition(params.length));
  for (const key of Object.keys(fields) as NumericParameter[]) {
    const slider = el<HTMLInputElement>(fields[key]);
    const numeric = el<HTMLInputElement>(`${fields[key]}-number`);
    slider.addEventListener('input', () => changeParameter(key, slider.valueAsNumber));
    numeric.addEventListener('change', () => changeParameter(key, numeric.value.trim() ? numeric.valueAsNumber : NaN));
  }
  el<HTMLSelectElement>('plank-target').addEventListener('change', event => {
    params.target = (event.target as HTMLSelectElement).value as PlankBlockParameters['target'];
    summary = summarize(params); reset(); syncInputs();
  });
  play.addEventListener('click', () => {
    if (running) stop();
    else { if (time >= summary.endTime) time = 0; running = true; lastTimestamp = 0; frame = requestAnimationFrame(tick) }
    render();
  });
  el('plank-reset').addEventListener('click', reset);
  progress.addEventListener('input', () => { stop(); time = summary.endTime * Number(progress.value) / 1000; render() });
  function seek(value: number | null) { if (value === null) return; stop(); time = value; render() }
  el('plank-event-initial').addEventListener('click', () => seek(0));
  equalButton.addEventListener('click', () => seek(summary.equalSpeedTime));
  edgeButton.addEventListener('click', () => seek(summary.exitTime));
  el('plank-event-force-start').addEventListener('click', () => seek(params.forceStart ?? 0));
  el('plank-event-force-end').addEventListener('click', () => seek(params.forceEnd ?? MAX_DURATION));
  function applyForceTimes() {
    const start = el<HTMLInputElement>('plank-force-start'), end = el<HTMLInputElement>('plank-force-end');
    const error = el('plank-force-time-error');
    if (!start.validity.valid || !end.validity.valid || !Number.isFinite(start.valueAsNumber) || !Number.isFinite(end.valueAsNumber)
        || start.valueAsNumber > end.valueAsNumber) {
      error.textContent = '请填写 0–20 s 内的时间，停止时间不得早于开始时间。'; error.hidden = false;
      el<HTMLInputElement>('plank-force-always').checked = !params.timedForce;
      return;
    }
    params = { ...params, timedForce: true, forceStart: start.valueAsNumber, forceEnd: end.valueAsNumber };
    error.hidden = true; summary = summarize(params); syncInputs(); reset();
  }
  el('plank-force-time-form').addEventListener('submit', event => { event.preventDefault(); applyForceTimes() });
  el<HTMLInputElement>('plank-force-always').addEventListener('change', event => {
    if (!(event.target as HTMLInputElement).checked) { applyForceTimes(); return }
    params.timedForce = false; el('plank-force-time-error').hidden = true;
    summary = summarize(params); syncInputs(); reset();
  });
  follow.addEventListener('change', render);
  el('plank-home').addEventListener('click', () => { follow.checked = false; viewport.home() });
  el('plank-locate').addEventListener('click', () => { const state = stateAt(params, time); viewport.centerOn(state.xPlank + params.length / 2, 0) });
  el('plank-restore').addEventListener('click', () => { params = { ...defaults }; summary = summarize(params); speed.value = '1'; follow.checked = true; velocityChart.resetRanges(); syncInputs(); reset(); viewport.reset() });
  function onVisibility() { if (document.hidden && running) { stop(); render() } }
  document.addEventListener('visibilitychange', onVisibility);
  syncInputs(); render();
  return () => { disposed = true; stop(); viewport.dispose(); document.removeEventListener('visibilitychange', onVisibility) };
}

function fixed(value: number, digits = 2) { return (Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value).toFixed(digits) }
function signed(value: number, unit: string) { return `${value >= 0.005 ? '+' : ''}${fixed(value)} ${unit}` }
function readingRow(label: string, key: string) { return `<tr><th scope="row">${label}</th><td id="plank-block-${key}-value"></td><td id="plank-plank-${key}-value"></td></tr>` }
function parameter(key: NumericParameter, label: string, unit: string) {
  const id = fields[key], range = limits[key];
  return `<div class="parameter"><label for="${id}">${label}</label><div class="parameter-value"><input type="number" id="${id}-number" aria-label="${label}数值" value="${defaults[key]}" min="${range.min}" max="${range.max}" step="${range.step}" inputmode="decimal"/><span>${unit}</span></div><input type="range" id="${id}" aria-label="${label}" value="${defaults[key]}" min="${range.min}" max="${range.max}" step="${range.step}"/><div class="range-labels"><span>${range.min}</span><span>${range.max}</span></div></div>`;
}
