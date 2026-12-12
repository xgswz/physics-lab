import './orbit-transfer.css';
import { createOrbit, defaults, limits, EARTH_RADIUS, type OrbitParameters, type BurnSide } from './orbit-transfer';
import { createViewport, viewportTools } from '../viewport';
const fields = { lowAltitude: ['低圆轨道高度 h₁', 'km'], highAltitude: ['高圆轨道高度 h₂', 'km'], massFactor: ['中心天体质量', '地球倍'] } as const;
type Field = keyof typeof fields;
const colors = { low: '#3079b3', transfer: '#b77720', high: '#147d70' };

export function mountOrbitTransfer(root: HTMLElement) {
  const tools = viewportTools('orbit', { locateLabel: '定位卫星', hint: '拖动画面平移；两轴等比例' }).replace('<span>m</span>', '<span>千 km</span>').replace('>回到起点<', '>回到中心<');
  root.innerHTML = `<section class="lab-layout orbit-lab" aria-label="天体变轨实验台">
    <div class="experiment-panel"><div class="stage-heading"><h2>低圆轨道 → 转移椭圆 → 高圆轨道</h2><span id="orbit-status" role="status">准备就绪</span></div>
      <div class="playback-buttons orbit-top-playback"><button id="orbit-play" class="primary-button">开始实验</button><button id="orbit-reset" class="secondary-button">重置</button><label class="speed-picker">时间倍率<select id="orbit-speed" aria-label="时间倍率"><option value="300">1 秒 = 5 分钟</option><option value="1800" selected>1 秒 = 30 分钟</option><option value="7200">1 秒 = 2 小时</option></select></label></div>
      <div class="legend orbit-legend"><span class="orbit-blue">蓝：低圆轨道</span><span class="orbit-orange">橙：转移椭圆</span><span class="orbit-green">绿：高圆轨道</span></div>
      ${tools}<div class="orbit-view-options"><button id="orbit-fit" class="quiet-button">适配全部轨道</button><label><input id="orbit-vectors" type="checkbox" checked>显示速度与引力方向</label><label><input id="orbit-reference" type="checkbox" checked>显示完整转移椭圆</label></div>
      <svg id="orbit-stage" viewBox="0 0 900 470" role="img" aria-label="中心天体位于转移椭圆的左焦点，P 为近地点，Q 为远地点" aria-describedby="orbit-pan-hint">
        <title>两次点火的霍曼变轨</title><defs><clipPath id="orbit-clip"><rect x="60" y="25" width="790" height="380"/></clipPath>
          <marker id="orbit-velocity-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="#3079b3"/></marker>
          <marker id="orbit-gravity-head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="#b77720"/></marker></defs>
        <g clip-path="url(#orbit-clip)"><g id="orbit-grid"></g><g id="orbit-paths"></g><g id="orbit-trails"></g><circle id="orbit-body" fill="#d9e8e2" stroke="#8fa99d" stroke-width="2"/><g id="orbit-labels"></g><g id="orbit-vectors-group"></g><circle id="orbit-satellite" r="7" fill="#263e37" stroke="white" stroke-width="2"/></g><g id="orbit-axis"></g>
      </svg>
      <p id="orbit-view-note" class="orbit-note orbit-inset"></p>
      <div class="playback orbit-playback"><div class="orbit-events">
        <button class="quiet-button" data-orbit-event="first-before">P 点火前</button><button class="quiet-button" data-orbit-event="first-after">P 点火后</button>
        <button class="quiet-button" data-orbit-event="second-before">Q 点火前</button><button class="quiet-button" data-orbit-event="second-after">Q 点火后</button>
        <button class="quiet-button" data-orbit-event="end" id="orbit-end">高轨一周后</button></div>
        <div class="timeline"><label for="orbit-progress">实验进度</label><input id="orbit-progress" type="range" min="0" max="1000" step="1" value="0" aria-label="实验进度"><output id="orbit-time">00:00:00</output></div></div>
      <div class="orbit-results"><p id="orbit-observation" role="status"></p>
        <dl class="orbit-readouts">${[['altitude','当前离地高度'],['speed','当前速率'],['gravity','引力加速度'],['energy','单位质量机械能'],['dv','累计速度增量'],['transfer-time','P → Q 转移时间']].map(([id,label]) => `<div><dt>${label}</dt><dd id="orbit-${id}-value"></dd></div>`).join('')}</dl>
        <table class="orbit-table"><caption>四个关键速度（km/s）</caption><thead><tr><th scope="col">低圆轨道 v₁</th><th scope="col">P 点转移 vₚ</th><th scope="col">Q 点转移 vQ</th><th scope="col">高圆轨道 v₃</th></tr></thead><tbody><tr>${['v1','vp','vq','v3'].map(id => `<td id="orbit-${id}"></td>`).join('')}</tr></tbody></table>
        <p id="orbit-comparison" class="orbit-note"></p><dl class="orbit-burns"><div><dt>P 第一次点火：沿速度加速</dt><dd id="orbit-dv1"></dd></div><div><dt>Q 第二次点火：沿速度加速</dt><dd id="orbit-dv2"></dd></div></dl>
        <p id="orbit-equations" class="orbit-note"></p><p class="orbit-note">蓝色箭头表示速度方向，橙色表示引力方向，箭头长度不比较物理量。细线是参考轨道，粗线是已运动轨迹；无点火时仅受中心引力。</p>
      </div></div>
    <aside class="controls-panel orbit-controls" aria-label="实验设置"><h2>实验参数</h2><div class="orbit-parameters">${(Object.keys(fields) as Field[]).map(parameter).join('')}</div>
      <p id="orbit-parameter-error" class="orbit-error" role="alert" hidden></p>
      <label class="orbit-checkbox"><input id="orbit-second-burn" type="checkbox" checked>在 Q 点进行第二次点火</label>
      <p id="orbit-mode-note" class="orbit-note"></p><div class="orbit-presets"><button id="orbit-default" class="quiet-button">教学示例</button><button id="orbit-geostationary" class="quiet-button">500 → 35786 km</button></div>
      <p class="orbit-note">高度从天体表面量起，轨道半径 r = 6371 km + h。中心天体半径固定；1 地球质量时 GM 取 398600 km³/s²。卫星按质点处理，质量不影响理想轨道。</p>
      <p class="orbit-note">点火按瞬时切向变速处理。改变参数会重新实验；时间倍率只影响播放快慢，不改变轨道和物理时间关系。</p>
      <button id="orbit-restore" class="restore-button">恢复默认设置</button>
    </aside></section>`;
  const el = <T extends Element = HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  let params = { ...defaults }, motion = createOrbit(params), time = 0, side: BurnSide = 'after';
  let running = false, frame = 0, lastTimestamp = 0, disposed = false;
  const stage = el<SVGSVGElement>('orbit-stage'), play = el<HTMLButtonElement>('orbit-play'), progress = el<HTMLInputElement>('orbit-progress');
  const viewport = createViewport(stage, { scale: 5, origin: () => ({ x: 455, y: 215 }), home: () => ({ x: 0, y: 0 }), controls: el<HTMLElement>('orbit-view-controls'), onChange: render });
  const sx = (km: number) => viewport.sx(km / 1000), sy = (km: number) => viewport.sy(km / 1000);
  const path = (points: { x: number; y: number }[]) => points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x)} ${sy(p.y)}`).join('');
  function circleArc(radius: number, from: number, to: number) { return path(Array.from({ length: 101 }, (_, i) => { const a = from + (to - from) * i / 100; return { x: radius * Math.cos(a), y: radius * Math.sin(a) } })) }
  function ellipseArc(angle: number) { return path(Array.from({ length: 141 }, (_, i) => { const E = angle * i / 140; return { x: motion.c - motion.a * Math.cos(E), y: -motion.b * Math.sin(E) } })) }
  function render() {
    const s = motion.stateAt(time, side), k = viewport.scale / 1000, step = viewport.gridSize;
    let grid = '', labels = '';
    const minX = (60 - viewport.sx(0)) / viewport.scale, maxX = (850 - viewport.sx(0)) / viewport.scale;
    const minY = (viewport.sy(0) - 405) / viewport.scale, maxY = (viewport.sy(0) - 25) / viewport.scale;
    for (let x = Math.ceil(minX / step) * step; x <= maxX; x += step) { grid += `<path d="M${viewport.sx(x)} 25V405" stroke="#e0ebed"/>`; labels += `<text x="${viewport.sx(x)}" y="435" text-anchor="middle">${compact(x)}</text>` }
    for (let y = Math.ceil(minY / step) * step; y <= maxY; y += step) { grid += `<path d="M60 ${viewport.sy(y)}H850" stroke="#e0ebed"/>`; labels += `<text x="48" y="${viewport.sy(y) + 6}" text-anchor="end">${compact(y)}</text>` }
    el('orbit-grid').innerHTML = grid; el('orbit-axis').innerHTML = `<g fill="#63717b" font-size="18">${labels}<text x="60" y="18">y / 千 km</text><text x="850" y="461" text-anchor="end">x / 千 km</text></g>`;
    const ellipseVisible = el<HTMLInputElement>('orbit-reference').checked;
    el('orbit-paths').innerHTML = `<circle cx="${sx(0)}" cy="${sy(0)}" r="${motion.r1 * k}" fill="none" stroke="${colors.low}" stroke-width="1.6"/><circle cx="${sx(0)}" cy="${sy(0)}" r="${motion.r2 * k}" fill="none" stroke="${colors.high}" stroke-width="1.6"/><ellipse cx="${sx(motion.c)}" cy="${sy(0)}" rx="${motion.a * k}" ry="${motion.b * k}" fill="none" stroke="${colors.transfer}" stroke-width="1.6" stroke-dasharray="6 5" visibility="${ellipseVisible ? 'visible' : 'hidden'}"/>`;
    el('orbit-body').setAttribute('cx', `${sx(0)}`); el('orbit-body').setAttribute('cy', `${sy(0)}`); el('orbit-body').setAttribute('r', `${EARTH_RADIUS * k}`);
    const lowAngle = s.phase === 'low' ? s.angle : Math.PI;
    let trails = `<path d="${circleArc(motion.r1, Math.PI / 2, lowAngle)}" fill="none" stroke="${colors.low}" stroke-width="3.5"/>`;
    if (s.phase !== 'low') trails += `<path d="${ellipseArc(s.phase === 'transfer' ? s.angle : Math.PI)}" fill="none" stroke="${colors.transfer}" stroke-width="3.5"/>`;
    if (s.phase === 'high') trails += `<path d="${circleArc(motion.r2, 0, s.angle)}" fill="none" stroke="${colors.high}" stroke-width="3.5"/>`;
    el('orbit-trails').innerHTML = trails;
    el('orbit-labels').innerHTML = `<g font-size="19" font-weight="600" fill="#263e37"><circle cx="${sx(-motion.r1)}" cy="${sy(0)}" r="4" fill="${colors.transfer}"/><text x="${sx(-motion.r1) - 14}" y="${sy(0) - 13}" text-anchor="end">P</text><circle cx="${sx(motion.r2)}" cy="${sy(0)}" r="4" fill="${colors.transfer}"/><text x="${sx(motion.r2) + 12}" y="${sy(0) - 13}">Q</text><circle cx="${sx(0)}" cy="${sy(0)}" r="3"/></g>`;
    const x = sx(s.x), y = sy(s.y);
    const arrow = (name: string, vx: number, vy: number, color: string) => { const magnitude = Math.hypot(vx, vy), length = name === 'gravity' ? Math.min(62, Math.hypot(x - sx(0), y - sy(0)) * 0.65) : 62; return magnitude ? `<path d="M${x} ${y}l${vx / magnitude * length} ${-vy / magnitude * length}" stroke="${color}" stroke-width="3" fill="none" marker-end="url(#orbit-${name}-head)"/>` : '' };
    el('orbit-vectors-group').innerHTML = el<HTMLInputElement>('orbit-vectors').checked ? arrow('velocity', s.vx, s.vy, colors.low) + arrow('gravity', s.ax, s.ay, colors.transfer) : '';
    el('orbit-satellite').setAttribute('cx', `${x}`); el('orbit-satellite').setAttribute('cy', `${y}`);
    const phaseLabel = { low: '低圆轨道', transfer: '转移椭圆', high: '高圆轨道' };
    el('orbit-status').textContent = running ? `${phaseLabel[s.phase]}运动中` : s.finished ? '本次观察结束' : time > 0 ? '已暂停' : '准备就绪';
    play.textContent = running ? '暂停' : s.finished ? '重新实验' : time > 0 ? '继续' : '开始实验';
    progress.value = `${Math.round(time / motion.duration * 1000)}`; el('orbit-time').textContent = clock(time);
    let observation = s.phase === 'low' ? '卫星在低圆轨道匀速运行，将在 P 点沿速度方向第一次点火。'
      : s.phase === 'high' ? '第二次点火后进入高圆轨道，卫星继续运行；高轨圆周速率低于低轨圆周速率。'
      : s.radialSpeed >= -1e-10 ? '第一次点火后沿椭圆向外运动：高度增加、速率减小，中心天体位于椭圆的一个焦点。'
      : '没有第二次点火，卫星仍在同一椭圆上运动，正在向近地点返回。';
    if (s.burn === 1) observation = side === 'before' ? 'P 点火前：低圆轨道速度 v₁。点火前后位置不变，引力大小也不变。' : 'P 点火后：沿速度方向加速至 vₚ，抬高远地点，进入转移椭圆。';
    if (time === motion.secondBurnTime) observation = !params.secondBurn ? '到达 Q 点但没有点火：vQ 小于高轨圆周速度 v₃，卫星不会自动进入高圆轨道，将沿原椭圆返回。'
      : side === 'before' ? 'Q 点火前：转移椭圆上的速度 vQ，小于该处所需的圆周速度 v₃。' : 'Q 点火后：再次沿速度方向加速至 v₃，抬高近地点，进入高圆轨道。';
    if (s.finished) observation += ' 本次观察结束；暂停不表示卫星实际停止。';
    el('orbit-observation').textContent = observation;
    el('orbit-altitude-value').textContent = `${fixed(s.altitude, 0)} km`; el('orbit-speed-value').textContent = `${fixed(s.speed, 3)} km/s`;
    el('orbit-gravity-value').textContent = `${fixed(s.gravity * 1000, 3)} m/s²`; el('orbit-energy-value').textContent = `${fixed(s.energy, 3)} MJ/kg`;
    el('orbit-dv-value').textContent = `${fixed(s.deltaV, 3)} km/s`; el('orbit-transfer-time-value').textContent = clock(motion.transferTime);
    for (const id of ['v1','vp','vq','v3'] as const) el(`orbit-${id}`).textContent = fixed(motion[id], 3);
    el('orbit-dv1').textContent = `Δv₁ = ${fixed(motion.dv1, 3)} km/s`;
    el('orbit-dv2').textContent = params.secondBurn ? `Δv₂ = ${fixed(motion.dv2, 3)} km/s` : `已关闭；若点火需要 ${fixed(motion.dv2, 3)} km/s`;
    el('orbit-comparison').textContent = '速度关系：vₚ > v₁ > v₃ > vQ。两次点火都加速，但在转移椭圆上远离天体时会减速。';
    el('orbit-equations').textContent = `圆轨道 v = √(GM/r)；椭圆 v² = GM(2/r − 1/a)，a = ${fixed(motion.a, 0)} km。单位质量机械能 ε = v²/2 − GM/r，无点火时保持不变，点火时增加。`;
    const fit = sx(-motion.r2) > 72 && sx(motion.r2) < 825 && sy(motion.r2) > 45 && sy(-motion.r2) < 390;
    el('orbit-view-note').textContent = fit ? '中心天体位于焦点，不在椭圆中心。距离按同一比例绘制；低轨距表面较近，可放大查看。' : '部分轨道超出视野，可缩小、拖动或点“适配全部轨道”。';
    for (const key of ['time','x','y','vx','vy','speed','radius','altitude','energy','deltaV','radialSpeed'] as const) stage.dataset[key] = `${s[key]}`;
    stage.dataset.phase = s.phase; stage.dataset.side = side; stage.dataset.running = `${running}`; stage.dataset.finished = `${s.finished}`;
  }
  function stop() { running = false; cancelAnimationFrame(frame); lastTimestamp = 0 }
  function reset() { stop(); time = 0; side = 'after'; render() }
  function sync() {
    for (const key of Object.keys(fields) as Field[]) { el<HTMLInputElement>(`orbit-${key}`).value = `${params[key]}`; el<HTMLInputElement>(`orbit-${key}-number`).value = `${params[key]}` }
    el<HTMLInputElement>('orbit-second-burn').checked = params.secondBurn;
    root.querySelector<HTMLButtonElement>('[data-orbit-event="second-after"]')!.disabled = !params.secondBurn;
    el('orbit-end').textContent = params.secondBurn ? '高轨一周后' : '返回 P 点';
    el('orbit-mode-note').textContent = params.secondBurn ? '完整变轨：P 点加速进入椭圆，Q 点加速进入高圆轨道，随后继续运行一周。' : '仅第一次点火：卫星在完整转移椭圆上运行一周，不会在 Q 点自动变为圆轨道。';
  }
  function rebuild() { motion = createOrbit(params); sync(); reset() }
  function fitAll() { viewport.setGridSize(Math.ceil(motion.r2 / 1000 / 3.1 * 10) / 10); viewport.home() }
  function tick(timestamp: number) {
    if (!running || disposed) return;
    if (lastTimestamp) time = Math.min(motion.duration, time + Math.min((timestamp - lastTimestamp) / 1000, 0.1) * Number(el<HTMLSelectElement>('orbit-speed').value));
    lastTimestamp = timestamp; side = 'after'; if (time >= motion.duration) stop(); render(); if (running) frame = requestAnimationFrame(tick);
  }
  for (const key of Object.keys(fields) as Field[]) {
    const update = (raw: number) => {
      const message = el('orbit-parameter-error');
      if (!Number.isFinite(raw)) { sync(); return }
      const bound = limits[key], value = Math.max(bound.min, Math.min(bound.max, raw)), next = { ...params, [key]: value };
      if (next.highAltitude <= next.lowAltitude) { message.hidden = false; message.textContent = '高圆轨道高度必须大于低圆轨道高度。请先增大高轨高度，或减小低轨高度。'; sync(); return }
      message.hidden = true; params = next; rebuild();
    };
    const slider = el<HTMLInputElement>(`orbit-${key}`), number = el<HTMLInputElement>(`orbit-${key}-number`);
    slider.addEventListener('input', () => update(slider.valueAsNumber)); number.addEventListener('change', () => update(number.value.trim() ? number.valueAsNumber : NaN));
  }
  el('orbit-second-burn').addEventListener('change', () => { params.secondBurn = el<HTMLInputElement>('orbit-second-burn').checked; rebuild() });
  play.addEventListener('click', () => { if (running) stop(); else { if (time >= motion.duration) time = 0; side = 'after'; running = true; frame = requestAnimationFrame(tick) } render() });
  el('orbit-reset').addEventListener('click', reset);
  progress.addEventListener('input', () => { stop(); side = 'after'; time = motion.duration * Number(progress.value) / 1000; render() });
  for (const button of Array.from(root.querySelectorAll<HTMLButtonElement>('[data-orbit-event]'))) button.addEventListener('click', () => {
    stop(); const id = button.dataset.orbitEvent!; side = id.endsWith('before') ? 'before' : 'after';
    time = id.startsWith('first') ? motion.firstBurnTime : id.startsWith('second') ? motion.secondBurnTime : motion.duration; render();
  });
  el('orbit-fit').addEventListener('click', fitAll); el('orbit-home').addEventListener('click', () => viewport.home());
  el('orbit-locate').addEventListener('click', () => { const s = motion.stateAt(time, side); viewport.centerOn(s.x / 1000, s.y / 1000) });
  el('orbit-vectors').addEventListener('change', render); el('orbit-reference').addEventListener('change', render);
  function preset(highAltitude: number) { el('orbit-parameter-error').hidden = true; params = { ...defaults, highAltitude }; rebuild(); fitAll() }
  el('orbit-default').addEventListener('click', () => preset(defaults.highAltitude)); el('orbit-geostationary').addEventListener('click', () => preset(35786));
  el('orbit-restore').addEventListener('click', () => { el<HTMLSelectElement>('orbit-speed').value = '1800'; el<HTMLInputElement>('orbit-vectors').checked = true; el<HTMLInputElement>('orbit-reference').checked = true; preset(defaults.highAltitude) });
  function onVisibility() { if (document.hidden && running) { stop(); render() } }
  document.addEventListener('visibilitychange', onVisibility); sync(); fitAll();
  return () => { disposed = true; stop(); viewport.dispose(); document.removeEventListener('visibilitychange', onVisibility) };
}
function fixed(n: number, digits = 2) { return (Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n).toFixed(digits) }
function compact(n: number) { return `${+n.toFixed(2)}` }
function clock(seconds: number) { const n = Math.round(seconds); return `${Math.floor(n / 3600).toString().padStart(2,'0')}:${Math.floor(n % 3600 / 60).toString().padStart(2,'0')}:${(n % 60).toString().padStart(2,'0')}` }
function parameter(key: Field) {
  const [label, unit] = fields[key], { min, max, step } = limits[key];
  return `<div class="parameter"><label for="orbit-${key}">${label}</label><div class="parameter-value"><input id="orbit-${key}-number" type="number" min="${min}" max="${max}" step="${step}" value="${defaults[key]}" inputmode="decimal" aria-label="${label}数值"><span>${unit}</span></div><input id="orbit-${key}" type="range" min="${min}" max="${max}" step="${step}" value="${defaults[key]}"><div class="range-labels"><span>${min} ${unit}</span><span>${max} ${unit}</span></div></div>`;
}
