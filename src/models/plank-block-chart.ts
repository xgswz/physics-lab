import type { PlankBlockSummary, PlankBlockState } from './plank-block';

/** Exact vertices of the analytic velocity functions, including every contact event. */
export function mountPlankVelocityChart(root: HTMLElement) {
  root.innerHTML = `<div class="plank-chart-heading"><h2>速度—时间图像</h2><span id="plank-chart-time">t = 0.000 s</span></div>
    <div class="plank-chart-legend">
      <span class="plank-chart-block"><i></i>物块 v物 <strong id="plank-chart-block-value"></strong></span>
      <span class="plank-chart-plank"><i></i>木板 v板 <strong id="plank-chart-plank-value"></strong></span>
    </div>
    <svg id="plank-velocity-chart" viewBox="0 0 640 302" role="img" aria-label="物块与木板的速度—时间图像，横轴时间 t，单位秒；纵轴速度 v，单位米每秒">
      <title>物块与木板的速度—时间图像</title>
      <desc>蓝色实线表示物块，橙色虚线表示木板。竖线和圆点标记当前时刻，速度相同时两条线重合。</desc>
      <g id="plank-chart-axes"></g>
      <path id="plank-chart-block-line" class="plank-chart-block" fill="none" stroke-width="3" vector-effect="non-scaling-stroke"/>
      <path id="plank-chart-plank-line" class="plank-chart-plank" fill="none" stroke-width="3" stroke-dasharray="8 6" vector-effect="non-scaling-stroke"/>
      <path id="plank-chart-cursor" stroke="#63717b" stroke-width="1.5" stroke-dasharray="3 5" vector-effect="non-scaling-stroke"/>
      <circle id="plank-chart-block-point" class="plank-chart-block" r="6" stroke="white" stroke-width="2"/>
      <circle id="plank-chart-plank-point" class="plank-chart-plank" r="4" stroke="white" stroke-width="1.5"/>
    </svg>
    <p class="plank-chart-note">以地面为参考系，向右为正。两线重合表示速度相等；木板用虚线区分。拖动上方实验进度可查看对应时刻。</p>`;
  const el = (id: string) => root.querySelector<SVGElement | HTMLElement>(`#${id}`)!;
  const left = 64, right = 620, top = 40, bottom = 242;
  let previous: PlankBlockSummary | undefined;
  let x = (time: number) => left + time;
  let y = (speed: number) => bottom - speed;
  const label = (value: number) => `${+value.toPrecision(3)}`;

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
    x = time => left + time / summary.endTime * (right - left);
    y = speed => bottom - (speed - min) / (max - min) * (bottom - top);
    let axes = '';
    for (let i = 0; i <= 4; i++) {
      const time = summary.endTime * i / 4, px = x(time);
      axes += `<path d="M${px} ${top}V${bottom}" class="plank-chart-grid"/><text x="${px}" y="270" text-anchor="middle">${label(time)}</text>`;
    }
    const count = Math.round((max - min) / step);
    for (let i = 0; i <= count; i++) {
      const speed = min + i * step, py = y(speed);
      axes += `<path d="M${left} ${py}H${right}" class="${Math.abs(speed) < step / 100 ? 'plank-chart-zero' : 'plank-chart-grid'}"/><text x="${left - 10}" y="${py + 7}" text-anchor="end">${label(speed)}</text>`;
    }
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

  return (summary: PlankBlockSummary, state: PlankBlockState) => {
    if (previous !== summary) { setCurves(summary); previous = summary }
    const px = x(state.time);
    el('plank-chart-cursor').setAttribute('d', `M${px} ${top}V${bottom}`);
    for (const [body, speed] of [['block', state.vBlock], ['plank', state.vPlank]] as const) {
      el(`plank-chart-${body}-point`).setAttribute('cx', `${px}`);
      el(`plank-chart-${body}-point`).setAttribute('cy', `${y(speed)}`);
      el(`plank-chart-${body}-value`).textContent = `${Math.abs(speed) < 0.005 ? '0.00' : speed.toFixed(2)} m/s`;
    }
    el('plank-chart-time').textContent = `t = ${state.time.toFixed(3)} s`;
  };
}
