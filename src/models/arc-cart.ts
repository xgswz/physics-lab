export interface ArcParameters {
  ballMass: number; cartMass: number; initialSpeed: number;
  radius: number; length: number; friction: number; gravity: number; floorHeight: number;
  start: 'left' | 'top';
}
export const defaults: ArcParameters = {
  ballMass: 2, cartMass: 4, initialSpeed: 6, radius: 1.2,
  length: 2, friction: 0, gravity: 10, floorHeight: 0.5, start: 'left',
};
export const limits = {
  ballMass: { min: 1, max: 10, step: 0.1 }, cartMass: { min: 1, max: 20, step: 0.1 },
  initialSpeed: { min: 0, max: 15, step: 0.1 }, radius: { min: 0.1, max: 15, step: 0.01 },
  length: { min: 0.2, max: 8, step: 0.1 }, friction: { min: 0, max: 1, step: 0.001 },
  floorHeight: { min: 0.1, max: 5, step: 0.1 },
};
export type Phase = 'outward' | 'up' | 'down' | 'returning' | 'flight';
export type Ending = 'ground' | 'together';
interface LocalState { q: number; y: number; rx: number; vy: number; theta: number; omega: number; heat: number; phase: Phase }
interface Segment { start: number; duration: number; at: (elapsed: number) => LocalState }
export interface ArcEvent { id: string; label: string; time: number }

function validate(p: ArcParameters) {
  const { start, ...numbers } = p;
  if (!Object.values(numbers).every(Number.isFinite) || p.ballMass <= 0 || p.cartMass <= 0
      || p.radius <= 0 || p.length <= 0 || p.gravity <= 0 || p.floorHeight <= 0 || p.initialSpeed < 0 || p.friction < 0
      || !['left', 'top'].includes(start)) throw new RangeError('Invalid ball-cart parameters.');
}

/** Radius for zero relative speed at the quarter-circle top, after the outward friction loss. */
export function criticalRadius(p: ArcParameters) {
  validate(p);
  return p.cartMass * p.initialSpeed ** 2 / (2 * (p.ballMass + p.cartMass) * p.gravity) - p.friction * p.length;
}

/** Only applies to a complete left→arc→left trip; radius must also allow a turn on the arc. */
export function freeFallFriction(p: ArcParameters): number | null {
  validate(p);
  if (p.initialSpeed === 0 || p.ballMass > p.cartMass) return null;
  return p.initialSpeed ** 2 * (1 - p.ballMass / p.cartMass) / (4 * p.gravity * p.length);
}

/** Horizontal momentum and energy determine states; quadrature supplies the physical clock. */
export function createMotion(input: ArcParameters) {
  validate(input);
  const p = { ...input }, m = p.ballMass, M = p.cartMass, total = m + M;
  const alpha = m / total, beta = M / total, reduced = m * beta;
  const momentum = p.start === 'left' ? m * p.initialSpeed : 0;
  const comSpeed = momentum / total, q0 = p.start === 'left' ? 0 : p.length + p.radius;
  const initialEnergy = p.start === 'left' ? m * p.initialSpeed ** 2 / 2 : m * p.gravity * p.radius;
  const segments: Segment[] = [], events: ArcEvent[] = [];
  let duration = 0, ending: Ending = 'together';
  let landingTime: number | null = null;
  function add(label: string, id: string, span: number, at: Segment['at']) {
    segments.push({ start: duration, duration: span, at }); duration += span;
    events.push({ id, label, time: duration });
  }
  function flight(q: number, y: number, rx: number, vy: number, heat: number, span: number, label: string, id: string) {
    add(label, id, span, elapsed => {
      const t = Math.max(0, Math.min(span, elapsed));
      return { q: q + rx * t, y: y + vy * t - p.gravity * t * t / 2, rx, vy: vy - p.gravity * t,
        theta: 0, omega: 0, heat, phase: 'flight' };
    });
  }
  function leaveLeft(local: LocalState) {
    const fallTime = Math.sqrt(2 * p.floorHeight / p.gravity);
    flight(0, 0, local.rx, 0, local.heat, fallTime, '落地瞬间', 'landing');
    ending = 'ground'; landingTime = duration;
  }
  function horizontal(q: number, u: number, distance: number, heat: number, phase: 'outward' | 'returning') {
    const sign = Math.sign(u), speed = Math.abs(u);
    const deceleration = p.friction * p.gravity / beta;
    const stopDistance = deceleration > 0 ? speed ** 2 / (2 * deceleration) : Infinity;
    const stopped = stopDistance <= distance * (1 + 1e-12);
    const travel = stopped ? Math.min(stopDistance, distance) : distance;
    const endSpeed = stopped ? 0 : Math.sqrt(Math.max(0, speed ** 2 - 2 * deceleration * travel));
    const span = travel === 0 ? 0 : 2 * travel / (speed + endSpeed);
    const at = (elapsed: number): LocalState => {
      const t = Math.max(0, Math.min(elapsed, span));
      const d = t === span ? travel : speed * t - deceleration * t * t / 2;
      const currentSpeed = t === span ? endSpeed : Math.max(0, speed - deceleration * t);
      return { q: q + sign * d, y: 0, rx: sign * currentSpeed, vy: 0, theta: 0, omega: 0,
        heat: heat + p.friction * m * p.gravity * d, phase };
    };
    const id = stopped ? 'together' : phase === 'outward' ? 'bottom' : 'left-edge';
    const label = stopped ? '相对滑动停止' : phase === 'outward' ? '进入圆弧' : '到达左端';
    add(label, id, span, at);
    return { stopped, state: at(span), speed: endSpeed };
  }
  function arc(energy: number, heat: number, fromTop: boolean) {
    const potentialTop = m * p.gravity * p.radius;
    const turns = energy <= potentialTop * (1 + 1e-12);
    if (turns && energy > potentialTop) energy = potentialTop;
    const angle = turns ? 2 * Math.asin(Math.sqrt(Math.min(1, energy / (2 * potentialTop)))) : Math.PI / 2;
    const endpoint = Math.PI / 2, count = 2048, step = endpoint / count;
    function geometry(phase: number) {
      // This form keeps the small difference from the turning angle accurate.
      const difference = angle * 2 * Math.sin((endpoint - phase) / 2) ** 2;
      const theta = phase === endpoint ? angle : angle - difference;
      const sin = Math.sin(theta), cos = theta === endpoint ? 0 : Math.cos(theta);
      const D = 1 - alpha * cos ** 2;
      const available = turns
        ? 2 * potentialTop * Math.sin((theta + angle) / 2) * Math.sin(difference / 2)
        : energy - potentialTop + potentialTop * cos;
      const omega = Math.sqrt(Math.max(0, 2 * available / (m * p.radius ** 2 * D)));
      const clock = phase === endpoint
        ? turns ? Math.sqrt(angle * p.radius * D / (p.gravity * Math.sin(angle))) : 0
        : angle * Math.cos(phase) / omega;
      return { theta, sin, cos, omega, clock };
    }
    const times = new Float64Array(count + 1);
    for (let i = 1; i <= count; i++) {
      const left = (i - 1) * step, right = i * step;
      times[i] = times[i - 1] + step / 6 * (geometry(left).clock + 4 * geometry((left + right) / 2).clock + geometry(right).clock);
    }
    const span = times[count];
    function state(elapsed: number, direction: 1 | -1): LocalState {
      const clock = direction === 1 ? elapsed : span - elapsed;
      let low = 0, high = count;
      while (high - low > 1) { const middle = (low + high) >> 1; if (times[middle] <= clock) low = middle; else high = middle }
      const fraction = Math.max(0, Math.min(1, (clock - times[low]) / (times[high] - times[low])));
      const g = geometry((low + fraction) * step), omega = direction * g.omega;
      return { q: p.length + p.radius * g.sin, y: p.radius * (1 - g.cos),
        rx: p.radius * g.cos * omega, vy: p.radius * g.sin * omega,
        theta: g.theta, omega, heat, phase: direction === 1 ? 'up' : 'down' };
    }
    if (!fromTop) add(turns ? '最高点' : '从顶端离轨', turns ? 'turn' : 'top-exit', span, t => state(t, 1));
    if (turns || fromTop) {
      add('返回圆弧底端', 'return-bottom', span, t => state(t, -1));
      const bottomSpeed = Math.sqrt(2 * energy / reduced);
      const back = horizontal(p.length, -bottomSpeed, p.length, heat, 'returning');
      if (back.stopped) ending = 'together';
      else leaveLeft(back.state);
    } else {
      const speed = state(span, 1).vy;
      const riseTime = speed / p.gravity, peakHeight = p.radius + speed ** 2 / (2 * p.gravity);
      flight(p.length + p.radius, p.radius, 0, speed, heat, riseTime, '腾空最高点', 'flight-peak');
      flight(p.length + p.radius, peakHeight, 0, 0, heat, riseTime, '重新进入圆弧', 'reentry');
      arc(energy, heat, true);
    }
  }
  if (p.start === 'top') arc(m * p.gravity * p.radius, 0, true);
  else if (p.initialSpeed > 0) {
    const outward = horizontal(0, p.initialSpeed, p.length, 0, 'outward');
    if (!outward.stopped) arc(reduced * outward.speed ** 2 / 2, outward.state.heat, false);
  }

  function stateAt(requested: number) {
    if (Number.isNaN(requested)) throw new RangeError('Time must be a number.');
    const time = Math.max(0, Math.min(duration, requested));
    // The arriving segment owns an event instant, preserving its endpoint exactly.
    const segment = segments.find(s => time <= s.start + s.duration) ?? segments.at(-1);
    const local: LocalState = segment ? segment.at(time - segment.start) : {
      q: q0, y: p.start === 'top' ? p.radius : 0, rx: 0, vy: 0, theta: 0, omega: 0, heat: 0, phase: 'outward',
    };
    const cartX = comSpeed * time - alpha * (local.q - q0), ballX = cartX + local.q;
    const cartV = comSpeed - alpha * local.rx, ballVx = cartV + local.rx;
    const onArc = local.phase === 'up' || local.phase === 'down';
    const cos = local.theta === Math.PI / 2 ? 0 : Math.cos(local.theta), sin = Math.sin(local.theta);
    let normal = onArc ? m * beta * (p.gravity * cos + p.radius * local.omega ** 2) / (1 - alpha * cos ** 2) : m * p.gravity;
    const onHorizontal = local.phase === 'outward' || local.phase === 'returning';
    let friction = onHorizontal && Math.abs(local.rx) > 1e-10 ? -Math.sign(local.rx) * p.friction * m * p.gravity : 0;
    const finished = time === duration, landed = landingTime !== null && time === landingTime;
    const detached = local.phase === 'flight' || events.some(e => ['left-edge', 'top-exit'].includes(e.id) && time === e.time);
    if (detached) { normal = 0; friction = 0 }
    const cartA = (normal * sin - friction) / M;
    const ballAx = (-normal * sin + friction) / m, ballAy = normal * cos / m - p.gravity;
    const ballK = m * (ballVx ** 2 + local.vy ** 2) / 2, cartK = M * cartV ** 2 / 2;
    const potential = m * p.gravity * local.y;
    return { ...local, time, cartX, ballX, ballDisplacement: ballX - q0, cartV, ballVx,
      cartA, ballAx, ballAy, normal, friction, ballK, cartK, potential,
      mechanical: ballK + cartK + potential, totalEnergy: ballK + cartK + potential + local.heat,
      ballMomentum: m * ballVx, cartMomentum: M * cartV, momentum,
      workOnCart: cartK, finished, detached, landed,
      freeFall: detached && Math.abs(ballVx) <= 1e-8 * Math.max(1, p.initialSpeed) };
  }
  const flights = segments.filter(s => s.at(0).phase === 'flight').map(s => ({ start: s.start, end: s.start + s.duration }));
  return { parameters: p, events, duration, ending, landingTime, flights, initialEnergy, momentum, stateAt };
}
export type ArcMotion = ReturnType<typeof createMotion>;
