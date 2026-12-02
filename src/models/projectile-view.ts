import { defaults, limits, flightTime, position, range, trajectory, type ProjectileParams } from './projectile';
import { createViewport, viewportTools } from '../viewport';

export function mountProjectile(root: HTMLElement) {
  root.innerHTML = `
  <section class="lab-layout" aria-label="平抛运动实验台">
    <div class="experiment-panel">
      <div class="stage-heading"><h2>运动观察</h2><span id="run-status" role="status">准备就绪</span></div>
      <div class="legend"><span><i class="line current-line"></i>当前轨迹</span><span id="previous-legend" hidden><i class="line previous-line"></i>上一组轨迹</span></div>
      ${viewportTools('projectile')}
      <svg id="stage" class="pannable-stage" viewBox="0 0 900 560" role="img" tabindex="0" aria-describedby="projectile-pan-hint" aria-label="平抛运动模拟图，横轴为水平位移，纵轴为距地高度，两轴单位均为米">
        <title>平抛运动模拟</title><desc>小球水平抛出后沿抛物线落地。开启运动分解可观察水平和竖直投影。</desc>
        <defs><clipPath id="projectile-plot-clip"><rect id="projectile-clip-area" x="70" y="32" width="750" height="430"/></clipPath></defs>
        <g id="axes"></g>
        <g clip-path="url(#projectile-plot-clip)"><g id="launcher"></g>
        <path id="previous-path" fill="none" stroke="#8c969f" stroke-width="2.5" stroke-dasharray="8 7"/>
        <path id="guide-path" fill="none" stroke="#147d70" stroke-width="2.5" stroke-opacity="0.55"/>
        <path id="active-path" fill="none" stroke="#147d70" stroke-width="3.5" stroke-linecap="round"/>
        <g id="decomposition"><path id="projection-lines" fill="none" stroke="#9ba6af" stroke-width="1.5" stroke-dasharray="5 6"/>
          <circle id="horizontal-dot" r="7" fill="#3079b3"/><circle id="vertical-dot" r="7" fill="#c17a22"/>
        </g>
        <circle id="ball-halo" r="15" fill="#147d70" opacity="0.10"/><circle id="ball" r="8" fill="#147d70" stroke="white" stroke-width="2"/>
        <text id="start-label" fill="#59656e" font-size="16">抛出点</text><text id="landing-label" fill="#147d70" font-size="16">落点</text>
        </g><g id="decomposition-labels"><text id="horizontal-label" x="70" y="530" fill="#3079b3" font-size="16">水平：匀速直线运动</text><text id="vertical-label" x="570" y="530" fill="#a8661b" font-size="16">竖直：自由落体运动</text></g>
      </svg>
      <div class="playback">
        <div class="playback-buttons"><button id="play" class="primary-button">开始实验</button><button id="reset" class="secondary-button">重置</button>
        <label class="speed-picker">播放速度<select id="playback-speed" aria-label="播放速度"><option value="1">正常 1×</option><option value="0.5">慢放 0.5×</option><option value="0.25">慢放 0.25×</option></select></label></div>
        <div class="timeline"><label for="progress">实验进度</label><input id="progress" type="range" min="0" max="1000" value="0" step="1" aria-label="实验进度"/><output id="time-label" for="progress">0.00 s</output></div>
      </div>
    </div>
    <aside class="controls-panel" aria-label="实验设置"><h2>实验参数</h2>
      ${parameter('speed', '水平初速度', 'm/s', defaults.speed, limits.speed)}
      ${parameter('height', '抛出高度', 'm', defaults.height, limits.height)}
      <div class="control-divider"></div><h2>观察选项</h2>
      <label class="toggle-row" for="compare"><span>对比上一组轨迹</span><input id="compare" type="checkbox" checked role="switch"/></label>
      <p id="comparison-note" class="option-note">调整参数后，可对比前后轨迹。</p>
      <label class="toggle-row" for="split"><span>显示运动分解</span><input id="split" type="checkbox" checked role="switch"/></label>
      <button id="restore" class="restore-button">恢复默认设置</button>
    </aside>
  </section>`;

  function el<T extends Element = HTMLElement>(id: string): T { return root.querySelector<T>(`#${id}`)! }
  let params = { ...defaults };
  let previous: ProjectileParams | null = null;
  let comparisonBaseline = { ...params };
  let time = 0;
  let running = false;
  let frame = 0;
  let lastTimestamp = 0;
  let disposed = false;
  const scale = 10;
  const ox = 70, width = 750;
  let ground = 462;
  const play = el<HTMLButtonElement>('play');
  const progress = el<HTMLInputElement>('progress');
  const compare = el<HTMLInputElement>('compare');
  const split = el<HTMLInputElement>('split');
  const playbackSpeed = el<HTMLSelectElement>('playback-speed');
  const stage = el<SVGSVGElement>('stage');
  const viewport = createViewport(stage, {
    scale,
    controls: el<HTMLElement>('projectile-view-controls'),
    origin: () => ({ x: ox + width / 2, y: (32 + ground) / 2 }),
    home: currentScale => ({ x: (width / 2 - 24) / currentScale, y: ((ground - 32) / 2 - 20) / currentScale }),
    onChange: updateScene,
  });

  function sx(x: number) { return viewport.sx(x) }
  function sy(y: number) { return viewport.sy(y) }
  function path(points: { x: number; y: number }[]) {
    return points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(2)},${sy(p.y).toFixed(2)}`).join(' ');
  }
  function same(a: ProjectileParams, b: ProjectileParams) { return a.speed === b.speed && a.height === b.height }
  function setCoordinates(node: Element, x: number, y: number) { node.setAttribute('cx', `${sx(x)}`); node.setAttribute('cy', `${sy(y)}`) }
  function updateScene() {
    const reference = compare.checked ? previous : null;
    const scale = viewport.scale, step = viewport.gridSize;
    const minX = (ox - sx(0)) / scale, maxX = (ox + width - sx(0)) / scale;
    const minY = (sy(0) - ground) / scale, maxY = (sy(0) - 32) / scale;
    let grid = '', ticks = '';
    for (let x = Math.ceil((minX - 1e-9) / step) * step; x <= maxX + 1e-9; x += step) {
      grid += `<path d="M${sx(x)} 32V${ground}"/>`;
      if (tickLabel(x).length < 5 || Math.round(x / step) % 2 === 0) ticks += `<path d="M${sx(x)} ${ground}v6" stroke="#88949d"/><text x="${sx(x)}" y="${ground + 26}" text-anchor="middle">${tickLabel(x)}</text>`;
    }
    for (let y = Math.ceil((minY - 1e-9) / step) * step; y <= maxY + 1e-9; y += step) {
      grid += `<path d="M${ox} ${sy(y)}H${ox + width}"/>`;
      ticks += `<path d="M${ox - 5} ${sy(y)}h5" stroke="#88949d"/><text x="${ox - 12}" y="${sy(y) + 5}" text-anchor="end">${tickLabel(y)}</text>`;
    }
    el('axes').innerHTML = `<g clip-path="url(#projectile-plot-clip)" fill="none"><g stroke="#e9edef" stroke-width="1">${grid}</g><path d="M${sx(0)} 32V${ground}M${ox} ${sy(0)}H${ox + width}" stroke="#9da8af" stroke-width="1.5"/></g><path d="M${ox} 32V${ground}H${ox + width}" fill="none" stroke="#b5bec4" stroke-width="1"/><g fill="#65717b" font-size="16">${ticks}<text x="${ox}" y="19">高度 / m</text><text x="840" y="${ground + 48}" text-anchor="end">水平位移 / m</text></g>`;
    el('launcher').innerHTML = `<path d="M${sx(0) - 22} ${sy(params.height) + 10}H${sx(0)}" fill="none" stroke="#b0b9c0" stroke-width="4"/>`;
    el('guide-path').setAttribute('d', path(trajectory(params)));
    el('previous-path').setAttribute('d', reference ? path(trajectory(reference)) : '');
    el('previous-legend').hidden = !reference;
    el('comparison-note').textContent = previous
      ? `上一组：${previous.speed} m/s · ${previous.height} m`
      : '调整参数后，可对比前后轨迹。';
    el('start-label').setAttribute('x', `${sx(0) + 16}`);
    el('start-label').setAttribute('y', `${sy(params.height) - 15}`);
    el('landing-label').setAttribute('x', `${sx(range(params)) + 12}`);
    el('landing-label').setAttribute('y', `${sy(0) - 14}`);
    el('decomposition').style.display = split.checked ? '' : 'none';
    el('decomposition-labels').style.display = split.checked ? '' : 'none';
    render();
  }
  function render() {
    const end = flightTime(params);
    const p = position(params, time);
    setCoordinates(el('ball'), p.x, p.y);
    setCoordinates(el('ball-halo'), p.x, p.y);
    setCoordinates(el('horizontal-dot'), p.x, 0);
    setCoordinates(el('vertical-dot'), 0, p.y);
    el('projection-lines').setAttribute('d', `M${sx(0)} ${sy(p.y)}H${sx(p.x)}V${sy(0)}`);
    const completed = trajectory(params).filter((_, i) => i / 100 * end < time);
    completed.push(p);
    el('active-path').setAttribute('d', path(completed));
    progress.value = `${Math.round(time / end * 1000)}`;
    el<HTMLOutputElement>('time-label').value = `${time.toFixed(2)} s`;
    play.textContent = running ? '暂停' : time >= end ? '重新播放' : time > 0 ? '继续' : '开始实验';
    const status = running ? '运动中' : time >= end ? '已落地' : time > 0 ? '已暂停' : '准备就绪';
    if (el('run-status').textContent !== status) el('run-status').textContent = status;
    stage.setAttribute('aria-label', `平抛运动模拟图：初速度 ${params.speed} 米每秒，高度 ${params.height} 米，时间 ${time.toFixed(2)} 秒。可拖动画面查看轨迹。`);
    Object.assign(stage.dataset, { time: `${time}`, x: `${p.x}`, y: `${p.y}`, running: `${running}` });
  }
  function stop() { running = false; cancelAnimationFrame(frame); lastTimestamp = 0 }
  function tick(timestamp: number) {
    if (!running || disposed) return;
    if (lastTimestamp) time = Math.min(flightTime(params), time + Math.min((timestamp - lastTimestamp) / 1000, 0.1) * Number(playbackSpeed.value));
    lastTimestamp = timestamp;
    if (time >= flightTime(params)) stop();
    render();
    if (running) frame = requestAnimationFrame(tick);
  }
  play.addEventListener('click', () => {
    if (running) stop();
    else { if (time >= flightTime(params)) time = 0; running = true; lastTimestamp = 0; frame = requestAnimationFrame(tick) }
    render();
  });
  el('reset').addEventListener('click', () => { stop(); time = 0; render() });
  el('projectile-home').addEventListener('click', () => viewport.home());
  el('projectile-locate').addEventListener('click', () => { const p = position(params, time); viewport.centerOn(p.x, p.y) });
  progress.addEventListener('input', () => { stop(); time = Number(progress.value) / 1000 * flightTime(params); render() });
  compare.addEventListener('change', updateScene);
  split.addEventListener('change', updateScene);
  function syncInputs() {
    for (const key of ['speed', 'height'] as const) {
      el<HTMLInputElement>(key).value = `${params[key]}`;
      el<HTMLInputElement>(`${key}-number`).value = `${params[key]}`;
    }
  }
  function changeParam(key: keyof ProjectileParams, value: number) {
    if (!Number.isFinite(value)) { syncInputs(); return }
    const { min, max, step } = limits[key];
    const next = { ...params, [key]: Math.max(min, Math.min(max, Math.round(value / step) * step)) };
    if (same(params, next)) { syncInputs(); return }
    if (!same(comparisonBaseline, next)) previous = { ...comparisonBaseline };
    params = next;
    stop(); time = 0; syncInputs(); updateScene();
  }
  for (const key of ['speed', 'height'] as const) {
    const slider = el<HTMLInputElement>(key);
    const numeric = el<HTMLInputElement>(`${key}-number`);
    slider.addEventListener('pointerdown', () => { comparisonBaseline = { ...params } });
    slider.addEventListener('keydown', () => { comparisonBaseline = { ...params } });
    slider.addEventListener('input', () => changeParam(key, Number(slider.value)));
    slider.addEventListener('change', () => { comparisonBaseline = { ...params } });
    numeric.addEventListener('change', () => { comparisonBaseline = { ...params }; changeParam(key, numeric.value.trim() ? numeric.valueAsNumber : NaN) });
  }
  el('restore').addEventListener('click', () => {
    stop(); params = { ...defaults }; comparisonBaseline = { ...params }; previous = null; time = 0;
    compare.checked = true; split.checked = true; playbackSpeed.value = '1'; syncInputs(); viewport.reset(); updateScene();
  });
  function onVisibility() { if (document.hidden && running) { stop(); render() } }
  document.addEventListener('visibilitychange', onVisibility);
  updateScene();
  let sized = false;
  const resize = new ResizeObserver(() => {
    const bounds = stage.getBoundingClientRect();
    const compact = matchMedia('(min-width:901px) and (max-height:1000px)').matches;
    const viewHeight = compact && bounds.width ? 900 * bounds.height / bounds.width : 560;
    stage.setAttribute('viewBox', `0 0 900 ${viewHeight}`);
    ground = viewHeight - 98;
    el('projectile-clip-area').setAttribute('height', `${ground - 32}`);
    el('horizontal-label').setAttribute('y', `${viewHeight - 30}`);
    el('vertical-label').setAttribute('y', `${viewHeight - 30}`);
    if (!sized) { sized = true; viewport.home() }
    updateScene();
  });
  resize.observe(el('stage'));
  return () => { disposed = true; stop(); viewport.dispose(); resize.disconnect(); document.removeEventListener('visibilitychange', onVisibility) };
}

function tickLabel(value: number) { return `${+value.toFixed(2)}` }
function parameter(id: string, title: string, unit: string, value: number, l: { min: number; max: number; step: number }) {
  return `<div class="parameter"><label for="${id}">${title}</label><div class="parameter-value"><input type="number" id="${id}-number" aria-label="${title}数值" value="${value}" min="${l.min}" max="${l.max}" step="${l.step}" inputmode="decimal"/><span>${unit}</span></div><input type="range" id="${id}" aria-label="${title}" min="${l.min}" max="${l.max}" step="${l.step}" value="${value}"/><div class="range-labels"><span>${l.min} ${unit}</span><span>${l.max} ${unit}</span></div></div>`;
}
