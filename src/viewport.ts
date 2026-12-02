interface Point { x: number; y: number }
interface ViewportOptions {
  scale: number;
  origin: () => Point;
  home: () => Point;
  onChange: () => void;
}

/** A fixed meter scale; moving the camera never changes simulation state. */
export function createViewport(stage: SVGSVGElement, options: ViewportOptions) {
  let center = options.home();
  let drag: { id: number; start: Point; center: Point } | null = null;
  const { scale } = options;
  const sx = (x: number) => options.origin().x + (x - center.x) * scale;
  const sy = (y: number) => options.origin().y - (y - center.y) * scale;
  function publish() {
    stage.dataset.viewScale = `${scale}`;
    stage.dataset.viewCenterX = `${center.x}`;
    stage.dataset.viewCenterY = `${center.y}`;
  }
  function centerOn(x: number, y: number) {
    center = { x, y }; publish(); options.onChange();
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
    centerOn(drag.center.x - (current.x - drag.start.x) / scale, drag.center.y + (current.y - drag.start.y) / scale);
    event.preventDefault();
  }
  function onEnd(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null; stage.classList.remove('is-panning');
    if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
  }
  function onKey(event: KeyboardEvent) {
    const movement: Record<string, Point> = {
      ArrowLeft: { x: -5, y: 0 }, ArrowRight: { x: 5, y: 0 },
      ArrowUp: { x: 0, y: 5 }, ArrowDown: { x: 0, y: -5 }
    };
    const step = movement[event.key];
    if (!step || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault(); centerOn(center.x + step.x, center.y + step.y);
  }
  stage.classList.add('pannable-stage');
  stage.setAttribute('tabindex', '0');
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onEnd);
  stage.addEventListener('pointercancel', onEnd);
  stage.addEventListener('lostpointercapture', onEnd);
  stage.addEventListener('keydown', onKey);
  publish();
  return {
    sx, sy, centerOn,
    home() { const target = options.home(); centerOn(target.x, target.y) },
    contains(x: number, y: number, margin = 0) {
      const box = stage.viewBox.baseVal;
      return sx(x) >= box.x + margin && sx(x) <= box.x + box.width - margin && sy(y) >= box.y + margin && sy(y) <= box.y + box.height - margin;
    },
    dispose() {
      const pointerId = drag?.id;
      drag = null;
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onEnd);
      stage.removeEventListener('pointercancel', onEnd);
      stage.removeEventListener('lostpointercapture', onEnd);
      stage.removeEventListener('keydown', onKey);
      stage.classList.remove('is-panning', 'pannable-stage');
      if (pointerId !== undefined && stage.hasPointerCapture(pointerId)) stage.releasePointerCapture(pointerId);
    }
  };
}
