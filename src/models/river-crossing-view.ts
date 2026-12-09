import './river-crossing.css';
import { defaults, limits, motion, shortestPath, stateAt, MAX_OBSERVATION, type RiverParameters } from './river-crossing';
import { createViewport, viewportTools } from '../viewport';

const fields = { width: ['河宽', 'm'], waterSpeed: ['水流速度', 'm/s'], boatSpeed: ['船相对水的速度', 'm/s'], angle: ['船头偏角', '°'] } as const;
type Field = keyof typeof fields;

export function mountRiverCrossing(root: HTMLElement) {
  root.innerHTML = `<section class="lab-layout river-lab" aria-label="小船过河实验台">
    <div class="experiment-panel">
      <div class="stage-heading"><h2>航行与速度合成</h2><span id="river-status" role="status">准备就绪</span></div>
      <div class="playback-buttons river-top-playback"><button id="river-play" class="primary-button">开始实验</button><button id="river-reset" class="secondary-button">重置</button><label class="speed-picker">播放速度<select id="river-playback-speed" aria-label="播放速度"><option value="0.5">慢放 0.5×</option><option value="1" selected>正常 1×</option><option value="2">快放 2×</option><option value="5">快放 5×</option></select></label></div>
      <div class="legend river-legend"><span><i class="line"></i>实际航迹</span><span><i class="line previous-line"></i>预计航线</span><span>水流向右，下游为 x 正方向</span></div>
      ${viewportTools('river', { locateLabel: '定位小船', hint: '拖动画面查看航迹' })}
      <svg id="river-stage" viewBox="0 0 900 460" role="img" aria-describedby="river-pan-hint" aria-label="小船过河俯视图；水流向右，过河方向向上，横纵轴等比例，单位为米">
        <title>小船过河</title><desc>船头方向是相对水的速度方向，实际航迹由船速和水流速度合成决定。</desc>
        <defs><clipPath id="river-clip"><rect x="70" y="40" width="770" height="360"/></clipPath>
          ${[['boat', '#3079b3'], ['water', '#b77720'], ['ground', '#147d70']].map(([id, color]) => `<marker id="river-${id}-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="${color}"/></marker>`).join('')}
        </defs>
        <g clip-path="url(#river-clip)"><rect id="river-water" x="70" width="770" fill="#eff7f7"/><g id="river-grid"></g><g id="river-banks"></g><g id="river-flow"></g>
          <path id="river-prediction" fill="none" stroke="#8c969f" stroke-width="2" stroke-dasharray="7 6"/>
          <path id="river-trail" fill="none" stroke="#147d70" stroke-width="4"/>
          <circle id="river-origin" r="4" fill="white" stroke="#81958f" stroke-width="2"/>
          <circle id="river-landing" r="5" fill="white" stroke="#147d70" stroke-width="2"/>
          <g id="river-vectors"></g>
          <g id="river-boat"><path d="M0 -15Q10 -5 8 12H-8Q-10 -5 0 -15Z" fill="#147d70" stroke="white" stroke-width="2"/><path d="M0 -7V7" stroke="white" stroke-width="2"/></g>
        </g><g id="river-axis-labels"></g>
      </svg>
      <p id="river-view-note" class="river-note">坐标比例由你设定；小船视为质点。</p>
      <div class="playback river-bottom-playback"><div class="river-events"><button id="river-arrival" class="quiet-button">到达对岸</button><label class="river-checkbox"><input id="river-show-vectors" type="checkbox" checked/>显示速度合成</label><label class="river-checkbox"><input id="river-show-prediction" type="checkbox" checked/>显示预计航线</label></div>
        <div class="timeline"><label for="river-progress">实验进度</label><input id="river-progress" type="range" min="0" max="1000" step="1" value="0" aria-label="实验进度"/><output id="river-time">0.00 s</output></div></div>
      <div class="river-results">
        <p id="river-observation" role="status"></p>
        <div class="river-vector-legend"><span class="river-blue">蓝：船相对水</span><span class="river-orange">橙：水相对岸</span><span class="river-green">绿：船相对岸</span></div>
        <p class="river-note">右下速度图使用独立比例，三种速度箭头共用比例。船对岸速度 = 船对水速度 + 水对岸速度。</p>
        <dl class="river-readouts">
          ${[['x','当前沿岸位置 x'],['y','当前过河距离 y'],['vx','沿岸速度 vₓ'],['vy','过河速度 vᵧ'],['speed','对岸速率'],['crossing','预计过河时间'],['drift','预计落点 x'],['distance','预计对岸航程']].map(([id, label]) => `<div><dt>${label}</dt><dd id="river-${id}-value"></dd></div>`).join('')}
        </dl>
        <p id="river-equations" class="river-equations"></p>
      </div>
    </div>
    <aside class="controls-panel river-controls" aria-label="实验设置"><h2>实验参数</h2>
      <div class="river-parameters">${(Object.keys(fields) as Field[]).map(parameter).join('')}</div>
      <p class="river-note river-angle-note">0° 正对对岸；正角度向上游偏，负角度向下游偏。±90° 沿河岸行驶。</p>
      <div class="river-presets"><button id="river-min-time" class="quiet-button">最短时间</button><button id="river-min-distance" class="quiet-button">最短航程</button></div>
      <p id="river-min-time-note" class="river-strategy-note"></p><p id="river-min-distance-note" class="river-strategy-note"></p>
      <p class="river-note">航程指相对河岸的轨迹长度。改变参数或选择策略后，从出发点重新实验。</p>
      <button id="river-restore" class="restore-button">恢复默认设置</button>
    </aside>
  </section>`;

  const el = <T extends Element = HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  let params = { ...defaults };
  let time = 0, running = false, frame = 0, lastTimestamp = 0, disposed = false;
  const stage = el<SVGSVGElement>('river-stage');
  const play = el<HTMLButtonElement>('river-play'), progress = el<HTMLInputElement>('river-progress');
  const playbackSpeed = el<HTMLSelectElement>('river-playback-speed');
  const left = 70, right = 840, top = 40, bottom = 400;
  const viewport = createViewport(stage, {
    scale: 5, origin: () => ({ x: (left + right) / 2, y: (top + bottom) / 2 }),
    home: () => ({ x: 0, y: params.width / 2 }),
    controls: el<HTMLElement>('river-view-controls'), onChange: render,
  });
  const { sx, sy } = viewport;
  el('river-view-controls').querySelector('.viewport-actions')!.insertAdjacentHTML('beforeend', '<button id="river-fit" class="quiet-button">显示整条河</button>');

  function render() {
    const s = stateAt(params, time), { scale, gridSize: step } = viewport;
    const minX = (left - sx(0)) / scale, maxX = (right - sx(0)) / scale;
    const minY = (sy(0) - bottom) / scale, maxY = (sy(0) - top) / scale;
    const nearY = sy(0), farY = sy(params.width);
    el('river-water').setAttribute('y', `${farY}`); el('river-water').setAttribute('height', `${params.width * scale}`);
    let grid = '', labels = '';
    for (let x = Math.ceil(minX / step) * step; x <= maxX; x += step) {
      grid += `<path d="M${sx(x)} ${top}V${bottom}" stroke="#e0ebed"/>`;
      if (Math.round(x / step) % 2 === 0) labels += `<text x="${sx(x)}" y="${bottom + 26}" text-anchor="middle">${compact(x)}</text>`;
    }
    for (let y = Math.ceil(minY / step) * step; y <= maxY; y += step) {
      grid += `<path d="M${left} ${sy(y)}H${right}" stroke="#e0ebed"/>`;
      labels += `<text x="${left - 12}" y="${sy(y) + 6}" text-anchor="end">${compact(y)}</text>`;
    }
    el('river-grid').innerHTML = grid;
    el('river-axis-labels').innerHTML = `<g fill="#63717b" font-size="19">${labels}<text x="${left}" y="25">y / m</text><text x="${right}" y="450" text-anchor="end">x / m</text></g>`;
    el('river-banks').innerHTML = `<path d="M${left} ${nearY}H${right}M${left} ${farY}H${right}" stroke="#9bb6ad" stroke-width="3"/><g fill="#536d64" font-size="19"><text x="${left + 12}" y="${nearY - 10}">出发岸</text><text x="${left + 12}" y="${farY + 25}">对岸</text></g>`;
    let flow = '';
    if (params.waterSpeed > 0) for (const fraction of [0.25, 0.5, 0.75]) {
      const y = sy(params.width * fraction);
      for (let x = left + 35; x < right - 40; x += 185) flow += `<path d="M${x} ${y}h38m-8 -5l8 5-8 5" fill="none" stroke="#b8cecf" stroke-width="2"/>`;
    }
    el('river-flow').innerHTML = flow;
    const end = stateAt(params, s.endTime);
    el('river-prediction').setAttribute('d', `M${sx(0)} ${sy(0)}L${sx(end.x)} ${sy(end.y)}`);
    el('river-prediction').setAttribute('visibility', el<HTMLInputElement>('river-show-prediction').checked ? 'visible' : 'hidden');
    el('river-trail').setAttribute('d', `M${sx(0)} ${sy(0)}L${sx(s.x)} ${sy(s.y)}`);
    el('river-origin').setAttribute('cx', `${sx(0)}`); el('river-origin').setAttribute('cy', `${sy(0)}`);
    el('river-landing').setAttribute('cx', `${sx(end.x)}`); el('river-landing').setAttribute('cy', `${sy(end.y)}`);
    el('river-landing').setAttribute('visibility', end.arrived ? 'visible' : 'hidden');
    el('river-boat').setAttribute('transform', `translate(${sx(s.x)} ${sy(s.y)}) rotate(${-params.angle})`);
    const vectorScale = 82 / Math.max(1, params.boatSpeed + params.waterSpeed);
    const x = right - 120, y = bottom - 35, bx = vectorScale * s.boatX, by = -vectorScale * s.boatY;
    const wx = vectorScale * params.waterSpeed, gx = vectorScale * s.vx, gy = -vectorScale * s.vy;
    const vectors = [
      ['boat', x, y, x + bx, y + by, '#3079b3', params.boatSpeed],
      ['water', x + bx, y + by, x + bx + wx, y + by, '#b77720', params.waterSpeed],
      ['ground', x, y, x + gx, y + gy, '#147d70', s.speed],
    ] as const;
    el('river-vectors').innerHTML = `<rect x="${right - 225}" y="${bottom - 160}" width="210" height="150" fill="white" fill-opacity="0.94"/><text x="${right - 210}" y="${bottom - 134}" fill="#63717b" font-size="18">速度合成（独立比例）</text>` + vectors.filter(v => v[6] > 1e-12).map(([id, x1, y1, x2, y2, color]) => `<path id="river-${id}-vector" d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="3" marker-end="url(#river-${id}-head)"/>`).join('');
    el('river-vectors').setAttribute('visibility', el<HTMLInputElement>('river-show-vectors').checked ? 'visible' : 'hidden');
    for (const key of ['time','x','y','vx','vy','speed','endTime'] as const) stage.dataset[key] = `${s[key]}`;
    stage.dataset.angle = `${params.angle}`; stage.dataset.arrived = `${s.arrived}`; stage.dataset.running = `${running}`;
    stage.dataset.crossingTime = s.crossingTime === null ? '' : `${s.crossingTime}`;
    const finished = time >= s.endTime;
    play.textContent = running ? '暂停' : finished ? '重新实验' : time > 0 ? '继续' : '开始实验';
    const status = running ? '航行中' : s.arrived ? '已到达对岸' : finished ? '本次观察结束' : time > 0 ? '已暂停' : '准备就绪';
    if (el('river-status').textContent !== status) el('river-status').textContent = status;
    el('river-time').textContent = `${fixed(time)} s`; progress.value = `${Math.round(time / s.endTime * 1000)}`;
    const upstream = s.vx < -1e-10;
    const direction = Math.abs(s.vx) < 1e-10 ? '正对岸' : upstream ? '上游' : '下游';
    el('river-x-value').textContent = `${signed(s.x)} m`;
    el('river-y-value').textContent = `${fixed(s.y)} m`;
    el('river-vx-value').textContent = `${signed(s.vx)} m/s`;
    el('river-vy-value').textContent = `${fixed(s.vy)} m/s`;
    el('river-speed-value').textContent = `${fixed(s.speed)} m/s`;
    el('river-crossing-value').textContent = s.crossingTime === null ? '无法过河' : `${fixed(s.crossingTime)} s`;
    el('river-drift-value').textContent = s.drift === null ? '—' : `${signed(s.drift)} m`;
    el('river-distance-value').textContent = s.distance === null ? '—' : `${fixed(s.distance)} m`;
    let observation = s.crossingTime === null ? '当前方向没有过河速度，无法抵达对岸。' : direction === '正对岸' ? '保持当前船头方向，小船将抵达出发点正对岸。' : `保持当前船头方向，小船将向${direction}偏移，预计沿岸位移为 ${signed(s.drift!)} m。`;
    if (s.arrived) observation = `已到达对岸，沿岸位移 ${signed(s.x)} m，航程 ${fixed(s.distance!)} m。`;
    else if (finished) observation += ` 本次已观察 ${MAX_OBSERVATION} s，暂停不表示小船停止运动。`;
    else if (s.crossingTime !== null && s.crossingTime > MAX_OBSERVATION) observation += ` 预计用时超过 ${MAX_OBSERVATION} s，动画只观察前 ${MAX_OBSERVATION} s。`;
    if (el('river-observation').textContent !== observation) el('river-observation').textContent = observation;
    el('river-equations').textContent = `vₓ = v水 − v船 sin α = ${signed(s.vx)} m/s；vᵧ = v船 cos α = ${fixed(s.vy)} m/s。`;
    const visible = nearY <= bottom && nearY >= top && farY >= top && farY <= bottom;
    const boatVisible = sx(s.x) >= left && sx(s.x) <= right && sy(s.y) >= top && sy(s.y) <= bottom;
    el('river-view-note').textContent = !visible ? '河岸超出视野，可缩小或点击“显示整条河”。' : !boatVisible ? '小船已移出视野，可拖动、缩小或点击“定位小船”。' : '坐标比例由你设定；小船视为质点，船头方向与实际航向可能不同。';
  }

  function stop() { running = false; cancelAnimationFrame(frame); lastTimestamp = 0 }
  function reset() { stop(); time = 0; render() }
  function tick(timestamp: number) {
    if (!running || disposed) return;
    const end = motion(params).endTime;
    if (lastTimestamp) time = Math.min(end, time + Math.min((timestamp - lastTimestamp) / 1000, 0.1) * Number(playbackSpeed.value));
    lastTimestamp = timestamp;
    if (time >= end) stop();
    render(); if (running) frame = requestAnimationFrame(tick);
  }
  function sync() {
    for (const key of Object.keys(fields) as Field[]) {
      el<HTMLInputElement>(`river-${key}`).value = `${params[key]}`;
      el<HTMLInputElement>(`river-${key}-number`).value = `${+params[key].toFixed(6)}`;
    }
    const m = motion(params), best = shortestPath(params);
    el<HTMLButtonElement>('river-min-time').disabled = params.boatSpeed === 0;
    el<HTMLButtonElement>('river-min-distance').disabled = best.angle === null;
    el<HTMLButtonElement>('river-arrival').disabled = m.crossingTime === null || m.crossingTime > MAX_OBSERVATION;
    el('river-min-time-note').textContent = params.boatSpeed === 0 ? '船相对水的速度为零，不能过河。' : `最短时间：船头正对对岸，t最短 = 河宽 / 船速 = ${fixed(params.width / params.boatSpeed)} s；水流会影响落点。`;
    el('river-min-distance-note').textContent = best.kind === 'unavailable' ? '增加船相对水的速度后，可比较两种过河策略。'
      : best.kind === 'limit' ? '船速等于水速：不存在有限时间的最短航程。向上游偏转可使航程趋近河宽，但耗时趋于无限；正对上游时船对岸静止。'
      : best.kind === 'direct' ? `最短航程：船头向上游偏 ${fixed(best.angle!)}°，可抵达正对岸，航程等于河宽，用时 ${fixed(best.time!)} s。`
      : `水速大于船速，无法抵达正对岸。最短航程：向上游偏 ${fixed(best.angle!)}°，航程 ${fixed(best.distance!)} m，下游位移 ${fixed(best.drift!)} m。`;
  }
  function setParameter(key: Field, raw: number) {
    if (!Number.isFinite(raw)) { sync(); return }
    const { min, max } = limits[key];
    const next = Math.max(min, Math.min(max, raw));
    if (params[key] !== next) { params[key] = next; reset() }
    sync();
  }
  for (const key of Object.keys(fields) as Field[]) {
    const slider = el<HTMLInputElement>(`river-${key}`), number = el<HTMLInputElement>(`river-${key}-number`);
    slider.addEventListener('input', () => setParameter(key, slider.valueAsNumber));
    number.addEventListener('change', () => setParameter(key, number.value.trim() ? number.valueAsNumber : NaN));
  }
  play.addEventListener('click', () => {
    if (running) stop();
    else { if (time >= motion(params).endTime) time = 0; running = true; lastTimestamp = 0; frame = requestAnimationFrame(tick) }
    render();
  });
  el('river-reset').addEventListener('click', reset);
  progress.addEventListener('input', () => { stop(); time = motion(params).endTime * Number(progress.value) / 1000; render() });
  el('river-arrival').addEventListener('click', () => { const end = motion(params).crossingTime; if (end === null || end > MAX_OBSERVATION) return; stop(); time = end; render() });
  el('river-min-time').addEventListener('click', () => { if (params.boatSpeed === 0) return; params.angle = 0; reset(); sync() });
  el('river-min-distance').addEventListener('click', () => { const best = shortestPath(params); if (best.angle === null) return; params.angle = best.angle; reset(); sync() });
  el('river-show-vectors').addEventListener('change', render);
  el('river-show-prediction').addEventListener('change', render);
  el('river-home').addEventListener('click', () => viewport.home());
  el('river-locate').addEventListener('click', () => { const s = stateAt(params, time); viewport.centerOn(s.x, s.y) });
  el('river-fit').addEventListener('click', () => { viewport.setGridSize(Math.max(0.1, Math.ceil(params.width / 6 * 10) / 10)); viewport.home() });
  el('river-restore').addEventListener('click', () => { params = { ...defaults }; playbackSpeed.value = '1'; el<HTMLInputElement>('river-show-vectors').checked = true; el<HTMLInputElement>('river-show-prediction').checked = true; sync(); reset(); viewport.reset() });
  function onVisibility() { if (document.hidden && running) { stop(); render() } }
  document.addEventListener('visibilitychange', onVisibility);
  sync(); render();
  return () => { disposed = true; stop(); viewport.dispose(); document.removeEventListener('visibilitychange', onVisibility) };
}

function fixed(value: number) { return (Math.abs(value) < 0.005 ? 0 : value).toFixed(2) }
function signed(value: number) { return `${value >= 0.005 ? '+' : ''}${fixed(value)}` }
function compact(value: number) { return `${+value.toFixed(2)}` }
function parameter(key: Field) {
  const [label, unit] = fields[key], range = limits[key];
  return `<div class="parameter"><label for="river-${key}">${label}</label><div class="parameter-value"><input id="river-${key}-number" type="number" aria-label="${label}数值" min="${range.min}" max="${range.max}" step="any" inputmode="decimal" value="${defaults[key]}"/><span>${unit}</span></div><input id="river-${key}" type="range" aria-label="${label}" min="${range.min}" max="${range.max}" step="${range.step}" value="${defaults[key]}"/><div class="range-labels"><span>${range.min}</span><span>${range.max}</span></div></div>`;
}
