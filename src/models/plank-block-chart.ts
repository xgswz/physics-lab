import type { PlankBlockSummary, PlankBlockState } from './plank-block';

interface ChartRange { timeMin: number; timeMax: number; speedMin: number; speedMax: number }
const rangeFields = ['timeMin', 'timeMax', 'speedMin', 'speedMax'] as const;

/** Exact vertices of the analytic velocity functions, including every contact event. */
export function mountPlankVelocityChart(root: HTMLElement) {
  root.innerHTML = `<div class="plank-chart-heading"><h2>速度—时间图像</h2><span id="plank-chart-time">t = 0.000 s</span></div>
    <div class="plank-chart-legend">
      <span class="plank-chart-block"><i></i>物块 v物 <strong id="plank-chart-block-value"></strong></span>
      <span class="plank-chart-plank"><i></i>木板 v板 <strong id="plank-chart-plank-value"></strong></span>
    </div>
    <form id="plank-chart-range-form" class="plank-chart-range-form" novalidate>
      <fieldset><legend>横轴时间 t / s</legend><div class="plank-chart-range-pair">
        <label>最小值<input id="plank-chart-timeMin" type="number" aria-label="时间最小值" min="0" max="1000" step="any" inputmode="decimal" required/></label>
        <label>最大值<input id="plank-chart-timeMax" type="number" aria-label="时间最大值" min="0" max="1000" step="any" inputmode="decimal" required/></label>
      </div></fieldset>
      <fieldset><legend>纵轴速度 v / (m/s)</legend><div class="plank-chart-range-pair">
        <label>最小值<input id="plank-chart-speedMin" type="number" aria-label="速度最小值" min="-10000" max="10000" step="any" inputmode="decimal" required/></label>
        <label>最大值<input id="plank-chart-speedMax" type="number" aria-label="速度最大值" min="-10000" max="10000" step="any" inputmode="decimal" required/></label>
      </div></fieldset>
      <div class="plank-chart-range-actions"><button type="submit" class="quiet-button">应用范围</button><button type="button" id="plank-chart-auto" class="quiet-button">自动范围</button><span id="plank-chart-range-mode">自动范围</span></div>
      <p id="plank-chart-range-error" class="plank-chart-range-error" role="alert" hidden></p>
    </form>
    <svg id="plank-velocity-chart" viewBox="0 0 640 302" role="img" aria-label="物块与木板的速度—时间图像，横轴时间 t，单位秒；纵轴速度 v，单位米每秒">
      <title>物块与木板的速度—时间图像</title>
      <desc>蓝色实线表示物块，橙色虚线表示木板。竖线和圆点标记当前时刻，速度相同时两条线重合。</desc>
      <defs><clipPath id="plank-chart-clip"><rect x="64" y="40" width="556" height="202"/></clipPath></defs>
      <g id="plank-chart-axes"></g>
      <g clip-path="url(#plank-chart-clip)">
      <path id="plank-chart-block-line" class="plank-chart-block" fill="none" stroke-width="3" vector-effect="non-scaling-stroke"/>
      <path id="plank-chart-plank-line" class="plank-chart-plank" fill="none" stroke-width="3" stroke-dasharray="8 6" vector-effect="non-scaling-stroke"/>
      <path id="plank-chart-cursor" stroke="#63717b" stroke-width="1.5" stroke-dasharray="3 5" vector-effect="non-scaling-stroke"/>
      <circle id="plank-chart-block-point" class="plank-chart-block" r="6" stroke="white" stroke-width="2"/>
      <circle id="plank-chart-plank-point" class="plank-chart-plank" r="4" stroke="white" stroke-width="1.5"/>
      </g>
    </svg>
    <p class="plank-chart-note">以地面为参考系，向右为正。两线重合表示速度相等；木板用虚线区分。拖动上方实验进度可查看对应时刻。</p>`;
  const el = <T extends Element = HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const left = 64, right = 620, top = 40, bottom = 242;
  let previous: PlankBlockSummary | undefined;
  let customRange: ChartRange | undefined;
  let current: { summary: PlankBlockSummary; state: PlankBlockState } | undefined;
  let x = (time: number) => left + time;
  let y = (speed: number) => bottom - speed;
  const label = (value: number, span: number) => `${+value.toFixed(Math.min(10, Math.max(0, Math.ceil(-Math.log10(span / 4)) + 1)))}`;

  function setCurves(summary: PlankBlockSummary) {
    const speeds = summary.segments.flatMap(segment => {
      const dt = segment.endTime - segment.startTime;
      return [segment.vBlock, segment.vPlank, segment.vBlock + segment.aBlock * dt, segment.vPlank + segment.aPlank * dt];
    });
    let min = Math.min(0, ...speeds), max = Math.max(0, ...speeds);
    if (max === min) { min = -1; max = 1 }
    const rawStep = (max - min) / 4;
    const power = 10 ** Math.floor(Math.log10(rawStep));
    const step = [1, 2, 5, 10].find(n => n * power >= rawStep)! * power;
    min = Math.floor(min / step) * step;
    max = Math.ceil(max / step) * step;
    const range = customRange ?? { timeMin: 0, timeMax: summary.endTime || 1, speedMin: min, speedMax: max };
    min = range.speedMin; max = range.speedMax;
    for (const key of rangeFields) (el(`plank-chart-${key}`) as HTMLInputElement).value = `${range[key]}`;
    el('plank-chart-range-mode').textContent = customRange ? '手动范围 · 调参时保留' : '自动范围';
    x = time => left + (time - range.timeMin) / (range.timeMax - range.timeMin) * (right - left);
    y = speed => bottom - (speed - min) / (max - min) * (bottom - top);
    let axes = '';
    for (let i = 0; i <= 4; i++) {
      const time = range.timeMin + (range.timeMax - range.timeMin) * i / 4, px = x(time);
      axes += `<path d="M${px} ${top}V${bottom}" class="plank-chart-grid"/><text x="${px}" y="270" text-anchor="${i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}">${label(time, range.timeMax - range.timeMin)}</text>`;
    }
    const count = customRange ? 4 : Math.round((max - min) / step);
    for (let i = 0; i <= count; i++) {
      const speed = min + i * (max - min) / count, py = y(speed);
      const text = label(speed, max - min);
      axes += `<path d="M${left} ${py}H${right}" class="${Math.abs(speed) < 1e-10 ? 'plank-chart-zero' : 'plank-chart-grid'}"/><text x="${left - 10}" y="${py + 7}" text-anchor="end" ${text.length > 5 ? 'textLength="46" lengthAdjust="spacingAndGlyphs"' : ''}>${text}</text>`;
    }
    if (min < 0 && max > 0) axes += `<path d="M${left} ${y(0)}H${right}" class="plank-chart-zero"/>`;
    axes += `<path d="M${left} ${bottom}H${right}" class="plank-chart-zero"/>`;
    axes += `<path d="M${left} ${top}V${bottom}" class="plank-chart-zero"/><text x="${left}" y="23">v / (m/s)</text><text x="${right}" y="298" text-anchor="end">t / s</text>`;
    el('plank-chart-axes').innerHTML = axes;
    for (const body of ['block', 'plank'] as const) {
      const key = body === 'block' ? 'vBlock' : 'vPlank';
      const acceleration = body === 'block' ? 'aBlock' : 'aPlank';
      const first = summary.segments[0];
      let path = `M${x(0)} ${y(first[key])}`;
      for (const segment of summary.segments) {
        path += `L${x(segment.endTime)} ${y(segment[key] + segment[acceleration] * (segment.endTime - segment.startTime))}`;
      }
      el(`plank-chart-${body}-line`).setAttribute('d', path);
    }
  }

  function render(summary: PlankBlockSummary, state: PlankBlockState) {
    current = { summary, state };
    if (previous !== summary) { setCurves(summary); previous = summary }
    const px = x(state.time);
    el('plank-chart-cursor').setAttribute('d', `M${px} ${top}V${bottom}`);
    for (const [body, speed] of [['block', state.vBlock], ['plank', state.vPlank]] as const) {
      el(`plank-chart-${body}-point`).setAttribute('cx', `${px}`);
      el(`plank-chart-${body}-point`).setAttribute('cy', `${y(speed)}`);
      el(`plank-chart-${body}-value`).textContent = `${Math.abs(speed) < 0.005 ? '0.00' : speed.toFixed(2)} m/s`;
    }
    el('plank-chart-time').textContent = `t = ${state.time.toFixed(3)} s`;
  }

  function clearError() { el('plank-chart-range-error').hidden = true }
  function redraw() { previous = undefined; if (current) render(current.summary, current.state) }
  el('plank-chart-range-form').addEventListener('submit', event => {
    event.preventDefault();
    const inputs = rangeFields.map(key => el(`plank-chart-${key}`) as HTMLInputElement);
    const values = inputs.map(input => input.valueAsNumber);
    let error = '';
    if (inputs.some(input => !input.validity.valid) || !values.every(Number.isFinite)) error = '请填写有效范围：时间为 0–1000 s，速度为 −10000–10000 m/s。';
    else if (values[1] - values[0] < 0.000001 || values[3] - values[2] < 0.000001) error = '横轴、纵轴的最大值都必须大于最小值，间隔至少为 0.000001。';
    if (error) { el('plank-chart-range-error').textContent = error; el('plank-chart-range-error').hidden = false; return }
    customRange = { timeMin: values[0], timeMax: values[1], speedMin: values[2], speedMax: values[3] };
    clearError(); redraw();
  });
  el('plank-chart-auto').addEventListener('click', () => { customRange = undefined; clearError(); redraw() });
  return { render, resetRanges() { customRange = undefined; previous = undefined; clearError() } };
}
