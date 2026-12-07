interface Point { x: number; y: number }
interface ViewportOptions {
  scale: number;
  origin: () => Point;
  home: (scale: number) => Point;
  controls?: HTMLElement;
  axis?: 'both' | 'x';
  onPan?: () => void;
  onChange: () => void;
}

const MIN_GRID_SIZE = 0.1;
const MAX_GRID_SIZE = 1000;

export function viewportTools(prefix: string, labels: { locateLabel?: string; hint?: string } = {}): string {
  return `<div class="viewport-tools" id="${prefix}-view-controls">
    <div class="viewport-zoom">
      <label for="${prefix}-grid-size">每格</label>
      <input id="${prefix}-grid-size" data-grid-size type="number" value="5" min="0.1" max="1000" step="0.1" inputmode="decimal" aria-label="坐标每格距离" />
      <span>m</span>
      <button class="quiet-button" type="button" data-zoom-in>放大</button>
      <button class="quiet-button" type="button" data-zoom-out>缩小</button>
    </div>
    <span id="${prefix}-pan-hint">${labels.hint ?? '拖动画面查看轨迹'}</span>
    <div class="viewport-actions">
      <button class="quiet-button" type="button" id="${prefix}-home">回到起点</button>
      <button class="quiet-button" type="button" id="${prefix}-locate">${labels.locateLabel ?? '定位小球'}</button>
    </div>
  </div>`;
}

/** Camera position and meter scale are independent from simulation state. */
export function createViewport(stage: SVGSVGElement, options: ViewportOptions) {
  let scale = options.scale;
  let center = options.home(scale);
  let drag: { id: number; start: Point; center: Point } | null = null;
  const gridInput = options.controls?.querySelector<HTMLInputElement>('input[data-grid-size]');
  const zoomIn = options.controls?.querySelector<HTMLButtonElement>('button[data-zoom-in]');
  const zoomOut = options.controls?.querySelector<HTMLButtonElement>('button[data-zoom-out]');
  const gridSize = () => Math.round(50 / scale * 10) / 10;
  const sx = (x: number) => options.origin().x + (x - center.x) * scale;
  const sy = (y: number) => options.origin().y - (y - center.y) * scale;
  function publish() {
    stage.dataset.viewScale = `${scale}`;
    stage.dataset.viewGridSize = `${gridSize()}`;
    stage.dataset.viewCenterX = `${center.x}`;
    stage.dataset.viewCenterY = `${center.y}`;
  }
  function syncControls() {
    const meters = gridSize();
    if (gridInput) gridInput.value = `${meters}`;
    if (zoomIn) zoomIn.disabled = meters <= MIN_GRID_SIZE;
    if (zoomOut) zoomOut.disabled = meters >= MAX_GRID_SIZE;
  }
  function endDrag() {
    const pointerId = drag?.id;
    drag = null;
    stage.classList.remove('is-panning');
    if (pointerId !== undefined && stage.hasPointerCapture(pointerId)) stage.releasePointerCapture(pointerId);
  }
  function setGridSize(meters: number) {
    if (!Number.isFinite(meters)) { syncControls(); return }
    const normalized = Math.round(Math.min(MAX_GRID_SIZE, Math.max(MIN_GRID_SIZE, meters)) * 10) / 10;
    const nextScale = 50 / normalized;
    endDrag();
    if (scale === nextScale) { syncControls(); return }
    scale = nextScale;
    publish(); syncControls(); options.onChange();
  }
  function onGridChange() {
    const raw = gridInput?.value.trim() ?? '';
    if (!raw || !Number.isFinite(Number(raw))) { syncControls(); return }
    setGridSize(Number(raw));
  }
  function onZoomIn() { setGridSize(gridSize() / 2) }
  function onZoomOut() { setGridSize(gridSize() * 2) }
  function centerOn(x: number, y: number, { notify = true } = {}) {
    center = { x, y }; publish();
    if (notify) options.onChange();
  }
  function point(event: PointerEvent): Point | null {
    const matrix = stage.getScreenCTM();
    return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : null;
  }
  function onDown(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    const start = point(event);
    if (!start) return;
    stage.focus({ preventScroll: true });
    try { stage.setPointerCapture(event.pointerId) } catch { return }
    drag = { id: event.pointerId, start, center: { ...center } };
    stage.classList.add('is-panning'); event.preventDefault();
  }
  function onMove(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    const current = point(event);
    if (!current) return;
    const nextX = drag.center.x - (current.x - drag.start.x) / scale;
    const nextY = options.axis === 'x' ? drag.center.y : drag.center.y + (current.y - drag.start.y) / scale;
    if (nextX === center.x && nextY === center.y) return;
    options.onPan?.();
    centerOn(nextX, nextY);
    event.preventDefault();
  }
  function onEnd(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    endDrag();
  }
  function onKey(event: KeyboardEvent) {
    const meters = gridSize();
    const movement: Record<string, Point> = {
      ArrowLeft: { x: -meters, y: 0 }, ArrowRight: { x: meters, y: 0 },
      ArrowUp: { x: 0, y: meters }, ArrowDown: { x: 0, y: -meters }
    };
    const step = movement[event.key];
    if (!step || event.ctrlKey || event.metaKey || event.altKey) return;
    if (options.axis === 'x' && step.y !== 0) return;
    event.preventDefault(); options.onPan?.(); centerOn(center.x + step.x, center.y + step.y);
  }
  stage.classList.add('pannable-stage');
  stage.setAttribute('tabindex', '0');
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onEnd);
  stage.addEventListener('pointercancel', onEnd);
  stage.addEventListener('lostpointercapture', onEnd);
  stage.addEventListener('keydown', onKey);
  gridInput?.addEventListener('change', onGridChange);
  zoomIn?.addEventListener('click', onZoomIn);
  zoomOut?.addEventListener('click', onZoomOut);
  publish(); syncControls();
  return {
    sx, sy, centerOn, setGridSize,
    get scale() { return scale },
    get gridSize() { return gridSize() },
    home() {
      endDrag();
      const target = options.home(scale); centerOn(target.x, target.y);
    },
    reset() {
      endDrag();
      scale = options.scale; center = options.home(scale);
      publish(); syncControls(); options.onChange();
    },
    contains(x: number, y: number, margin = 0) {
      const box = stage.viewBox.baseVal;
      return sx(x) >= box.x + margin && sx(x) <= box.x + box.width - margin && sy(y) >= box.y + margin && sy(y) <= box.y + box.height - margin;
    },
    dispose() {
      endDrag();
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onEnd);
      stage.removeEventListener('pointercancel', onEnd);
      stage.removeEventListener('lostpointercapture', onEnd);
      stage.removeEventListener('keydown', onKey);
      gridInput?.removeEventListener('change', onGridChange);
      zoomIn?.removeEventListener('click', onZoomIn);
      zoomOut?.removeEventListener('click', onZoomOut);
      stage.classList.remove('is-panning', 'pannable-stage');
    }
  };
}
