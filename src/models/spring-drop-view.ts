import './spring-drop.css';
import {
  DEFAULT_SPRING_DROP_PARAMETERS as defaults, SPRING_DROP_PARAMETER_LIMITS as limits,
  GRAVITY, summarize, stateAt, type SpringDropParameters
} from './spring-drop';

const messages = {
  falling: ['自由下落', '尚未接触弹簧，只受重力，速度向下增大。'],
  contact: ['刚接触弹簧', '弹簧还未压缩，弹力为零，加速度仍为 g。'],
  accelerating: ['压缩 · 向下加速', '弹力小于重力：合力向下，速度仍在增大。'],
  equilibrium: ['弹力等于重力', '合力和加速度为零，速度达到最大，小球仍在向下运动。'],
  decelerating: ['压缩 · 向下减速', '弹力大于重力：合力与加速度向上，小球继续向下，但速度减小。'],
  maximum: ['最大压缩', '速度瞬时为零，但弹力大于重力、加速度向上；这不是受力平衡。']
};

export function mountSpringDrop(root: HTMLElement) {
  root.innerHTML = `<section class="lab-layout spring-lab" aria-label="小球落在弹簧上实验台">
    <div class="experiment-panel">
      <div class="stage-heading"><h2>运动与受力</h2><span id="spring-run-status" role="status">准备就绪</span></div>
      <div class="spring-observation">
        <svg id="spring-stage" viewBox="0 0 420 460" role="img" aria-label="小球从竖直弹簧上方下落，接触后逐渐压缩弹簧">
          <defs>
            <marker id="weight-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#3079b3"/></marker>
            <marker id="elastic-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#c17a22"/></marker>
            <marker id="net-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#775aa5"/></marker>
          </defs>
          <path d="M45 402H370" stroke="#9da8af" stroke-width="2"/>
          <path d="M70 410l-8 10m35-10-8 10m35-10-8 10m35-10-8 10m35-10-8 10m35-10-8 10m35-10-8 10m35-10-8 10m35-10-8 10m35-10-8 10" stroke="#b8c2c8"/>
          <path id="spring-natural-line" stroke="#a5b2b8" stroke-dasharray="5 6"/><text id="spring-natural-label" x="248" fill="#63717b" font-size="18">原长顶端</text>
          <path id="spring-coil" fill="none" stroke="#627b77" stroke-width="3" stroke-linejoin="round"/>
          <path id="spring-top" stroke="#627b77" stroke-width="4"/>
          <circle id="spring-release-mark" cx="145" r="14" fill="none" stroke="#a5b2b8" stroke-dasharray="4 4"/>
          <path id="spring-height-line" stroke="#a5b2b8" stroke-width="1.5"/><text id="spring-height-label" x="35" fill="#63717b" font-size="18"/>
          <circle id="spring-ball" cx="145" r="14" fill="#147d70" stroke="white" stroke-width="2"/>
          <path id="spring-gravity-arrow" stroke="#3079b3" stroke-width="3" marker-end="url(#weight-arrow)"/>
          <path id="spring-elastic-arrow" stroke="#c17a22" stroke-width="3" marker-end="url(#elastic-arrow)"/>
          <path id="spring-net-arrow" stroke="#775aa5" stroke-width="3" marker-end="url(#net-arrow)"/>
          <text x="210" y="447" text-anchor="middle" fill="#63717b" font-size="18">下端固定 · 示意图随参数缩放</text>
        </svg>
        <div class="spring-readings" aria-label="实时物理量">
          <dl>
            <div><dt class="spring-weight">重力 mg</dt><dd><output id="spring-weight-value"></output></dd></div>
            <div><dt class="spring-elastic">弹力 kx</dt><dd><output id="spring-elastic-value"></output></dd></div>
            <div><dt class="spring-net">合力 F</dt><dd><output id="spring-net-value"></output></dd></div>
            <div><dt>速度 v</dt><dd><output id="spring-velocity-value"></output></dd></div>
            <div><dt>加速度 a</dt><dd><output id="spring-acceleration-value"></output></dd></div>
            <div><dt>压缩量 x</dt><dd><output id="spring-compression-value"></output></dd></div>
          </dl>
          <div class="spring-equation"><span>取向下为正</span><strong>mg − kx = ma</strong><p id="spring-equation-value"></p></div>
        </div>
      </div>
      <div class="spring-explanation"><strong id="spring-phase" role="status"></strong><p id="spring-explanation"></p></div>
      <div class="playback">
        <div class="spring-events" aria-label="跳到关键时刻"><button data-event="contactTime" class="quiet-button">刚接触</button><button data-event="equilibriumTime" class="quiet-button">弹力 = 重力</button><button data-event="endTime" class="quiet-button">最大压缩</button></div>
        <div class="playback-buttons"><button id="spring-play" class="primary-button">开始实验</button><button id="spring-reset" class="secondary-button">重置</button><label class="speed-picker">播放速度<select id="spring-playback-speed" aria-label="播放速度"><option value="1">正常 1×</option><option value="0.5">慢放 0.5×</option><option value="0.25" selected>慢放 0.25×</option><option value="0.1">慢放 0.1×</option></select></label></div>
        <div class="timeline"><label for="spring-progress">实验进度</label><input id="spring-progress" aria-label="实验进度" type="range" min="0" max="1000" step="1" value="0"/><output id="spring-time">0.000 s</output></div>
      </div>
    </div>
    <aside class="controls-panel spring-controls" aria-label="实验设置"><h2>实验参数</h2>
      ${parameter('mass', '小球质量', 'kg', defaults.mass, limits.mass)}
      ${parameter('height', '下落高度', 'm', defaults.height, limits.height)}
      ${parameter('stiffness', '劲度系数', 'N/m', defaults.stiffness, limits.stiffness)}
      <p class="spring-parameter-note">高度 h 为释放时球底到未压缩弹簧顶端的距离。改变参数会回到释放时刻。</p>
      <button id="spring-restore" class="restore-button">恢复默认设置</button>
    </aside>
  </section>`;
  const el = <T extends Element = HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  let params = { ...defaults };
  let summary = summarize(params);
  let time = 0, running = false, frame = 0, lastTimestamp = 0, disposed = false;
  const play = el<HTMLButtonElement>('spring-play');
  const speed = el<HTMLSelectElement>('spring-playback-speed');
  const progress = el<HTMLInputElement>('spring-progress');
  const fixed = (value: number, digits = 2) => (Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value).toFixed(digits);
  const directed = (value: number, unit: string) => `${fixed(Math.abs(value))} ${unit}${Math.abs(value) < 1e-7 ? '' : value > 0 ? ' 向下' : ' 向上'}`;

  function render() {
    const state = stateAt(params, time);
    // Use a sufficiently long ideal spring throughout the selected run. Its
    // natural length does not enter the dynamics, but must exceed compression.
    const naturalLength = Math.max(2, summary.maxCompression * 1.25);
    const scale = 340 / (naturalLength + params.height + 0.16);
    const ground = 402;
    const naturalTop = ground - naturalLength * scale;
    const releaseY = ground - (naturalLength + params.height) * scale - 14;
    const top = ground - (naturalLength - state.compression) * scale;
    const ballY = ground - (naturalLength - state.displacement) * scale - 14;
    el('spring-ball').setAttribute('cy', `${ballY}`);
    el('spring-release-mark').setAttribute('cy', `${releaseY}`);
    el('spring-top').setAttribute('d', `M112 ${top}H178`);
    const coil = [`M145 ${top}V${top + 8}`];
    for (let i = 1; i <= 18; i++) coil.push(`L${i % 2 ? 121 : 169} ${top + 8 + (ground - top - 16) * i / 19}`);
    coil.push(`L145 ${ground - 8}V${ground}`);
    el('spring-coil').setAttribute('d', coil.join(' '));
    el('spring-natural-line').setAttribute('d', `M90 ${naturalTop}H360`);
    el('spring-natural-label').setAttribute('y', `${naturalTop - 10}`);
    const releaseBottom = releaseY + 14;
    el('spring-height-line').setAttribute('d', `M60 ${releaseBottom}h16m-8 0V${naturalTop}m-8 0h16`);
    el('spring-height-label').textContent = `h`;
    el('spring-height-label').setAttribute('y', `${(releaseBottom + naturalTop) / 2 + 5}`);
    // A fixed scale per parameter set preserves force comparisons throughout
    // playback; reserve headroom even for the earliest possible upward force.
    const availableArrowLength = Math.min(110, naturalTop - 14 - 24);
    const forceScale = availableArrowLength / Math.max(1, params.stiffness * summary.maxCompression, params.mass * GRAVITY);
    const arrow = (id: string, x: number, force: number) => el(id).setAttribute('d', Math.abs(force) < 1e-7 ? '' : `M${x} ${ballY}v${force * forceScale}`);
    arrow('spring-gravity-arrow', 195, state.gravityForce);
    arrow('spring-elastic-arrow', 95, state.springForce);
    arrow('spring-net-arrow', 240, state.netForce);
    el('spring-weight-value').textContent = directed(state.gravityForce, 'N');
    el('spring-elastic-value').textContent = directed(state.springForce, 'N');
    el('spring-net-value').textContent = directed(state.netForce, 'N');
    el('spring-velocity-value').textContent = directed(state.velocity, 'm/s');
    el('spring-acceleration-value').textContent = directed(state.acceleration, 'm/s²');
    el('spring-compression-value').textContent = `${fixed(state.compression, 3)} m`;
    el('spring-equation-value').textContent = `${fixed(state.gravityForce)} − ${fixed(Math.abs(state.springForce))} = ${fixed(params.mass)} × ${fixed(state.acceleration)}`;
    const [title, explanation] = messages[state.phase];
    if (el('spring-phase').textContent !== title) el('spring-phase').textContent = title;
    if (el('spring-explanation').textContent !== explanation) el('spring-explanation').textContent = explanation;
    el('spring-time').textContent = `${fixed(time, 3)} s`;
    progress.value = `${Math.round(time / summary.endTime * 1000)}`;
    play.textContent = running ? '暂停' : time >= summary.endTime ? '重新播放' : time > 0 ? '继续' : '开始实验';
    const status = running ? '运动中' : time >= summary.endTime ? '到达最大压缩' : time > 0 ? '已暂停' : '准备就绪';
    if (el('spring-run-status').textContent !== status) el('spring-run-status').textContent = status;
  }
  function stop() { running = false; cancelAnimationFrame(frame); lastTimestamp = 0 }
  function tick(timestamp: number) {
    if (!running || disposed) return;
    if (lastTimestamp) time = Math.min(summary.endTime, time + Math.min((timestamp - lastTimestamp) / 1000, 0.1) * Number(speed.value));
    lastTimestamp = timestamp;
    if (time >= summary.endTime) stop();
    render();
    if (running) frame = requestAnimationFrame(tick);
  }
  play.addEventListener('click', () => {
    if (running) stop();
    else { if (time >= summary.endTime) time = 0; running = true; frame = requestAnimationFrame(tick) }
    render();
  });
  el('spring-reset').addEventListener('click', () => { stop(); time = 0; render() });
  progress.addEventListener('input', () => { stop(); time = summary.endTime * Number(progress.value) / 1000; render() });
  for (const button of Array.from(root.querySelectorAll<HTMLButtonElement>('[data-event]'))) {
    button.addEventListener('click', () => {
      stop(); time = summary[button.dataset.event as 'contactTime' | 'equilibriumTime' | 'endTime']; render();
    });
  }
  function syncInputs() {
    for (const key of ['mass', 'height', 'stiffness'] as const) {
      el<HTMLInputElement>(`spring-${key}`).value = `${params[key]}`;
      el<HTMLInputElement>(`spring-${key}-number`).value = `${params[key]}`;
    }
  }
  function change(key: keyof SpringDropParameters, value: number) {
    if (!Number.isFinite(value)) { syncInputs(); return }
    const l = limits[key];
    params[key] = +Math.max(l.min, Math.min(l.max, Math.round(value / l.step) * l.step)).toFixed(3);
    stop(); time = 0; summary = summarize(params); syncInputs(); render();
  }
  for (const key of ['mass', 'height', 'stiffness'] as const) {
    const range = el<HTMLInputElement>(`spring-${key}`), numeric = el<HTMLInputElement>(`spring-${key}-number`);
    range.addEventListener('input', () => change(key, Number(range.value)));
    numeric.addEventListener('change', () => change(key, numeric.value.trim() ? numeric.valueAsNumber : NaN));
  }
  el('spring-restore').addEventListener('click', () => {
    stop(); time = 0; params = { ...defaults }; summary = summarize(params); speed.value = '0.25'; syncInputs(); render();
  });
  const onVisibility = () => { if (document.hidden && running) { stop(); render() } };
  document.addEventListener('visibilitychange', onVisibility);
  render();
  return () => { disposed = true; stop(); document.removeEventListener('visibilitychange', onVisibility) };
}

function parameter(id: string, label: string, unit: string, value: number, limits: { min: number; max: number; step: number }) {
  return `<div class="parameter"><label for="spring-${id}">${label}</label><div class="parameter-value"><input id="spring-${id}-number" aria-label="${label}数值" type="number" inputmode="decimal" value="${value}" min="${limits.min}" max="${limits.max}" step="${limits.step}"/><span>${unit}</span></div><input id="spring-${id}" type="range" aria-label="${label}" value="${value}" min="${limits.min}" max="${limits.max}" step="${limits.step}"/><div class="range-labels"><span>${limits.min} ${unit}</span><span>${limits.max} ${unit}</span></div></div>`;
}
