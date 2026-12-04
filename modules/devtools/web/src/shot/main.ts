import './shot.css';

type InvokeFn = (cmd: string, payload?: unknown) => Promise<unknown>;
type Tool = 'select' | 'rect' | 'ellipse' | 'arrow' | 'pen' | 'mosaic' | 'text';
type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface Point {
  x: number;
  y: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ShapeBase {
  color: string;
  width: number;
}

interface RectShape extends ShapeBase {
  kind: 'rect' | 'ellipse' | 'mosaic';
  rect: Rect;
  pixels?: HTMLCanvasElement;
}

interface ArrowShape extends ShapeBase {
  kind: 'arrow';
  from: Point;
  to: Point;
}

interface PenShape extends ShapeBase {
  kind: 'pen';
  points: Point[];
}

interface TextShape {
  kind: 'text';
  color: string;
  size: number;
  pos: Point;
  text: string;
}

type Shape = RectShape | ArrowShape | PenShape | TextShape;

interface DragState {
  mode: 'new' | 'move' | 'resize' | 'draw';
  start: Point;
  origin: Rect;
  handle?: Handle;
}

const HANDLE_HIT_CSS = 9;
const MIN_SELECTION = 6;
const TEXT_CSS_SIZE = 18;
const DEFAULT_COLOR = '#e5484d';
const COLOR_CHOICES = ['#e5484d', '#f76b15', '#f5d90a', '#30a46c', '#0091ff', '#ffffff'];
const DEFAULT_HINT = '拖动选区后可选择工具标注　·　双击复制　·　Esc 取消';

const tauri = (
  window as unknown as {
    __TAURI__?: {
      core?: { invoke?: InvokeFn };
      invoke?: InvokeFn;
      window?: { getCurrentWindow?: () => { label: string } };
    };
  }
).__TAURI__;
const invoke = tauri?.core?.invoke ?? tauri?.invoke;
const getCurrentWindow = tauri?.window?.getCurrentWindow;

const canvas = document.getElementById('shot-canvas') as HTMLCanvasElement;
const context = canvas.getContext('2d');
const hint = document.getElementById('shot-hint') as HTMLElement;
const sizeBadge = document.getElementById('shot-size') as HTMLElement;
const toolbar = document.getElementById('shot-toolbar') as HTMLElement;
const textarea = document.getElementById('shot-text') as HTMLTextAreaElement;
const toast = document.getElementById('shot-toast') as HTMLElement;

let bitmap: ImageBitmap | null = null;
let ratio = 1;
let tool: Tool = 'select';
let color = DEFAULT_COLOR;
let selection: Rect | null = null;
let shapes: Shape[] = [];
let drawing: Shape | null = null;
let drag: DragState | null = null;
let editingText = false;
let textPoint: Point = { x: 0, y: 0 };
let closing = false;

const ICONS: Record<string, string> = {
  select: '<path d="M6 3l12 8-5.4 1.4L15 19l-2.4 1-2.4-6.6L6 17z"/>',
  rect: '<rect x="4" y="5" width="16" height="14" rx="1.6"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8" ry="6.6"/>',
  arrow: '<path d="M5 19L19 5"/><path d="M11.5 5H19v7.5"/>',
  pen: '<path d="M4.5 19.5l4.4-1 9.6-9.6-3.4-3.4L5.5 15z"/><path d="M13.6 6.9l3.4 3.4"/>',
  mosaic:
    '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  text: '<path d="M5 6h14"/><path d="M12 6v13"/><path d="M9 19h6"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-2"/>',
  save: '<path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 20h14"/>',
  copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
  cancel: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
};

const TOOL_HINTS: Record<Tool, string> = {
  select: '拖动选区内可移动选区，拖动边角可缩放',
  rect: '按住左键绘制矩形',
  ellipse: '按住左键绘制椭圆',
  arrow: '按住左键从起点拖向终点绘制箭头',
  pen: '按住左键自由绘制线条',
  mosaic: '按住左键框选需要打码的区域',
  text: '点击选区内任意位置输入文字（Enter 确认）',
};

function icon(name: string): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] ?? ''}</svg>`;
}

function buildToolbar(): void {
  const toolButtons = (['select', 'rect', 'ellipse', 'arrow', 'pen', 'mosaic', 'text'] as Tool[])
    .map(
      (name) =>
        `<button class="tb-btn${name === tool ? ' is-active' : ''}" data-tool="${name}" title="${TOOL_HINTS[name]}">${icon(name)}</button>`,
    )
    .join('');

  const colorButtons = COLOR_CHOICES.map(
    (value) =>
      `<button class="tb-color${value === color ? ' is-active' : ''}" data-color="${value}" title="${value}" style="--swatch:${value}"></button>`,
  ).join('');

  toolbar.innerHTML = `
    <div class="tb-group">${toolButtons}</div>
    <div class="tb-sep"></div>
    <div class="tb-colors">${colorButtons}</div>
    <div class="tb-sep"></div>
    <div class="tb-group">
      <button class="tb-btn" data-action="undo" title="撤销 (Ctrl+Z)">${icon('undo')}</button>
      <button class="tb-btn" data-action="save" title="保存 (Ctrl+S)">${icon('save')}</button>
      <button class="tb-btn" data-action="copy" title="复制 (Enter)">${icon('copy')}</button>
      <button class="tb-btn is-danger" data-action="cancel" title="取消 (Esc)">${icon('cancel')}</button>
    </div>
  `;

  toolbar.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest('button');
    if (!button) return;
    const toolName = button.dataset.tool as Tool | undefined;
    if (toolName) {
      setTool(toolName);
      return;
    }
    const swatch = button.dataset.color;
    if (swatch) {
      color = swatch;
      toolbar.querySelectorAll('.tb-color').forEach((node) => {
        node.classList.toggle('is-active', (node as HTMLElement).dataset.color === swatch);
      });
      return;
    }
    switch (button.dataset.action) {
      case 'undo':
        undo();
        break;
      case 'save':
        void finish('save');
        break;
      case 'copy':
        void finish('copy');
        break;
      case 'cancel':
        cancelAll();
        break;
    }
  });
}

function setTool(next: Tool): void {
  tool = next;
  toolbar.querySelectorAll('.tb-btn').forEach((node) => {
    node.classList.toggle('is-active', (node as HTMLElement).dataset.tool === next);
  });
  setHint(next === 'select' ? '' : TOOL_HINTS[next]);
}

function setHint(message: string): void {
  hint.textContent = message || DEFAULT_HINT;
  hint.classList.toggle('hidden', Boolean(selection));
}

function normalizeRect(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}

function clampRect(rect: Rect): Rect {
  const left = Math.max(0, Math.min(canvas.width, rect.x));
  const top = Math.max(0, Math.min(canvas.height, rect.y));
  const right = Math.max(0, Math.min(canvas.width, rect.x + rect.w));
  const bottom = Math.max(0, Math.min(canvas.height, rect.y + rect.h));
  return { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top) };
}

function inside(rect: Rect, point: Point): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.w &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.h
  );
}

function handlePoints(rect: Rect): Array<[Handle, number, number]> {
  return [
    ['nw', rect.x, rect.y],
    ['n', rect.x + rect.w / 2, rect.y],
    ['ne', rect.x + rect.w, rect.y],
    ['w', rect.x, rect.y + rect.h / 2],
    ['e', rect.x + rect.w, rect.y + rect.h / 2],
    ['sw', rect.x, rect.y + rect.h],
    ['s', rect.x + rect.w / 2, rect.y + rect.h],
    ['se', rect.x + rect.w, rect.y + rect.h],
  ];
}

function handleAt(point: Point): Handle | null {
  if (!selection) return null;
  const radius = HANDLE_HIT_CSS * ratio;
  for (const [name, x, y] of handlePoints(selection)) {
    if (Math.abs(point.x - x) <= radius && Math.abs(point.y - y) <= radius) return name;
  }
  return null;
}

function resizeSelection(origin: Rect, handle: Handle, point: Point): Rect {
  let left = origin.x;
  let top = origin.y;
  let right = origin.x + origin.w;
  let bottom = origin.y + origin.h;
  if (handle.includes('w')) left = point.x;
  if (handle.includes('e')) right = point.x;
  if (handle.includes('n')) top = point.y;
  if (handle.includes('s')) bottom = point.y;
  return clampRect(normalizeRect({ x: left, y: top }, { x: right, y: bottom }));
}

function mouseToDevice(event: PointerEvent): Point {
  const bounds = canvas.getBoundingClientRect();
  const cssWidth = bounds.width || window.innerWidth || 1;
  const cssHeight = bounds.height || window.innerHeight || 1;
  return {
    x: ((event.clientX - bounds.left) / cssWidth) * canvas.width,
    y: ((event.clientY - bounds.top) / cssHeight) * canvas.height,
  };
}

function strokeWidth(): number {
  return Math.max(2, Math.round(3 * ratio));
}

function makeShape(start: Point, end: Point): Shape {
  const base: ShapeBase = { color, width: strokeWidth() };
  switch (tool) {
    case 'ellipse':
      return { kind: 'ellipse', rect: normalizeRect(start, end), ...base };
    case 'arrow':
      return { kind: 'arrow', from: start, to: end, ...base };
    case 'pen':
      return { kind: 'pen', points: [start, end], ...base };
    case 'mosaic':
      return { kind: 'mosaic', rect: normalizeRect(start, end), ...base };
    default:
      return { kind: 'rect', rect: normalizeRect(start, end), ...base };
  }
}

function updateShape(shape: Shape, point: Point): void {
  switch (shape.kind) {
    case 'rect':
    case 'ellipse':
    case 'mosaic':
      shape.rect = normalizeRect(drag?.start ?? { x: 0, y: 0 }, point);
      break;
    case 'arrow':
      shape.to = point;
      break;
    case 'pen': {
      const last = shape.points[shape.points.length - 1];
      if (last && Math.hypot(point.x - last.x, point.y - last.y) < 1.5 * ratio) return;
      shape.points.push(point);
      break;
    }
    case 'text':
      break;
  }
}

function shapeIsTooSmall(shape: Shape): boolean {
  if (shape.kind === 'rect' || shape.kind === 'ellipse' || shape.kind === 'mosaic') {
    return shape.rect.w < MIN_SELECTION * ratio || shape.rect.h < MIN_SELECTION * ratio;
  }
  if (shape.kind === 'arrow') {
    return Math.hypot(shape.to.x - shape.from.x, shape.to.y - shape.from.y) < MIN_SELECTION * ratio;
  }
  if (shape.kind === 'pen') {
    return shape.points.length < 2;
  }
  return false;
}

function buildMosaic(rect: Rect): HTMLCanvasElement | null {
  if (!bitmap || rect.w < 2 || rect.h < 2) return null;
  const block = Math.max(4, Math.round(9 * ratio));
  const smallWidth = Math.max(1, Math.round(rect.w / block));
  const smallHeight = Math.max(1, Math.round(rect.h / block));
  const small = document.createElement('canvas');
  small.width = smallWidth;
  small.height = smallHeight;
  const smallContext = small.getContext('2d');
  if (!smallContext) return null;
  smallContext.imageSmoothingEnabled = false;
  smallContext.drawImage(bitmap, rect.x, rect.y, rect.w, rect.h, 0, 0, smallWidth, smallHeight);

  const output = document.createElement('canvas');
  output.width = Math.max(1, Math.round(rect.w));
  output.height = Math.max(1, Math.round(rect.h));
  const outputContext = output.getContext('2d');
  if (!outputContext) return null;
  outputContext.imageSmoothingEnabled = false;
  outputContext.drawImage(small, 0, 0, smallWidth, smallHeight, 0, 0, output.width, output.height);
  return output;
}

function drawShapes(target: CanvasRenderingContext2D, list: Shape[]): void {
  for (const shape of list) {
    switch (shape.kind) {
      case 'rect':
      case 'ellipse': {
        target.save();
        target.strokeStyle = shape.color;
        target.lineWidth = shape.width;
        target.beginPath();
        if (shape.kind === 'rect') {
          target.rect(shape.rect.x, shape.rect.y, shape.rect.w, shape.rect.h);
        } else {
          target.ellipse(
            shape.rect.x + shape.rect.w / 2,
            shape.rect.y + shape.rect.h / 2,
            Math.max(0.5, shape.rect.w / 2),
            Math.max(0.5, shape.rect.h / 2),
            0,
            0,
            Math.PI * 2,
          );
        }
        target.stroke();
        target.restore();
        break;
      }
      case 'arrow': {
        const angle = Math.atan2(shape.to.y - shape.from.y, shape.to.x - shape.from.x);
        const head = Math.max(shape.width * 3.4, 10 * ratio);
        target.save();
        target.strokeStyle = shape.color;
        target.fillStyle = shape.color;
        target.lineWidth = shape.width;
        target.lineCap = 'round';
        target.beginPath();
        target.moveTo(shape.from.x, shape.from.y);
        target.lineTo(shape.to.x, shape.to.y);
        target.stroke();
        target.beginPath();
        target.moveTo(shape.to.x, shape.to.y);
        target.lineTo(
          shape.to.x - head * Math.cos(angle - Math.PI / 7),
          shape.to.y - head * Math.sin(angle - Math.PI / 7),
        );
        target.lineTo(
          shape.to.x - head * Math.cos(angle + Math.PI / 7),
          shape.to.y - head * Math.sin(angle + Math.PI / 7),
        );
        target.closePath();
        target.fill();
        target.restore();
        break;
      }
      case 'pen': {
        target.save();
        target.strokeStyle = shape.color;
        target.lineWidth = shape.width;
        target.lineCap = 'round';
        target.lineJoin = 'round';
        target.beginPath();
        shape.points.forEach((point, index) => {
          if (index === 0) target.moveTo(point.x, point.y);
          else target.lineTo(point.x, point.y);
        });
        target.stroke();
        target.restore();
        break;
      }
      case 'mosaic': {
        if (shape.pixels) {
          target.drawImage(shape.pixels, shape.rect.x, shape.rect.y, shape.rect.w, shape.rect.h);
        }
        break;
      }
      case 'text': {
        target.save();
        target.fillStyle = shape.color;
        target.font = `600 ${shape.size}px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif`;
        target.textBaseline = 'top';
        target.shadowColor = 'rgba(0, 0, 0, 0.35)';
        target.shadowBlur = 2 * ratio;
        const lines = shape.text.split('\n');
        lines.forEach((line, index) => {
          target.fillText(line, shape.pos.x, shape.pos.y + index * shape.size * 1.35);
        });
        target.restore();
        break;
      }
    }
  }
}

function render(): void {
  if (!context || !bitmap) return;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0);

  if (!selection) {
    context.fillStyle = 'rgba(0, 0, 0, 0.38)';
    context.fillRect(0, 0, canvas.width, canvas.height);
    hint.classList.remove('hidden');
    sizeBadge.classList.add('hidden');
    toolbar.classList.add('hidden');
    return;
  }

  hint.classList.add('hidden');
  context.fillStyle = 'rgba(0, 0, 0, 0.46)';
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.save();
  context.beginPath();
  context.rect(selection.x, selection.y, selection.w, selection.h);
  context.clip();
  context.drawImage(bitmap, 0, 0);
  drawShapes(context, shapes);
  if (drawing) drawShapes(context, [drawing]);
  context.restore();

  drawSelectionFrame();

  sizeBadge.textContent = `${Math.round(selection.w)} × ${Math.round(selection.h)}`;
  sizeBadge.classList.remove('hidden');
  const badgeLeft = selection.x / ratio;
  const badgeTop = selection.y / ratio;
  sizeBadge.style.left = `${Math.round(badgeLeft)}px`;
  sizeBadge.style.top = `${Math.round(badgeTop >= 26 ? badgeTop - 6 : badgeTop + 26)}px`;

  placeToolbar();
}

function drawSelectionFrame(): void {
  if (!selection || !context) return;
  const line = Math.max(1, Math.round(ratio));
  context.save();
  context.strokeStyle = '#3b82f6';
  context.lineWidth = line;
  context.strokeRect(
    selection.x + line / 2,
    selection.y + line / 2,
    Math.max(1, selection.w - line),
    Math.max(1, selection.h - line),
  );

  const size = 8 * ratio;
  context.fillStyle = '#ffffff';
  context.lineWidth = line;
  for (const [, x, y] of handlePoints(selection)) {
    context.beginPath();
    context.rect(x - size / 2, y - size / 2, size, size);
    context.fill();
    context.stroke();
  }
  context.restore();
}

function placeToolbar(): void {
  if (!selection) {
    toolbar.classList.add('hidden');
    return;
  }
  toolbar.classList.remove('hidden');
  const bounds = toolbar.getBoundingClientRect();
  const width = bounds.width || 320;
  const height = bounds.height || 44;
  const top = selection.y / ratio;
  const right = (selection.x + selection.w) / ratio;
  const bottom = (selection.y + selection.h) / ratio;

  let x = right - width;
  let y = bottom + 10;
  if (y + height > window.innerHeight - 8) y = top - height - 10;
  x = Math.min(Math.max(8, x), Math.max(8, window.innerWidth - width - 8));
  y = Math.min(Math.max(8, y), Math.max(8, window.innerHeight - height - 8));
  toolbar.style.left = `${Math.round(x)}px`;
  toolbar.style.top = `${Math.round(y)}px`;
}

function updateCursor(point: Point): void {
  const handle = handleAt(point);
  if (handle) {
    const cursors: Record<Handle, string> = {
      nw: 'nwse-resize',
      n: 'ns-resize',
      ne: 'nesw-resize',
      e: 'ew-resize',
      se: 'nwse-resize',
      s: 'ns-resize',
      sw: 'nesw-resize',
      w: 'ew-resize',
    };
    canvas.style.cursor = cursors[handle];
    return;
  }
  if (selection && inside(selection, point)) {
    canvas.style.cursor = tool === 'select' ? 'move' : 'crosshair';
    return;
  }
  canvas.style.cursor = 'crosshair';
}

function beginSelection(point: Point): void {
  selection = { x: point.x, y: point.y, w: 0, h: 0 };
  shapes = [];
  drawing = null;
}

function onPointerDown(event: PointerEvent): void {
  if (event.button !== 0 || editingText) return;
  const point = mouseToDevice(event);
  canvas.setPointerCapture(event.pointerId);

  if (!selection) {
    const start = { x: point.x, y: point.y, w: 0, h: 0 };
    beginSelection(point);
    drag = { mode: 'new', start: point, origin: start };
    render();
    return;
  }

  if (!inside(selection, point)) {
    const start = { x: point.x, y: point.y, w: 0, h: 0 };
    beginSelection(point);
    drag = { mode: 'new', start: point, origin: start };
    render();
    return;
  }

  const handle = handleAt(point);
  if (handle) {
    drag = { mode: 'resize', start: point, origin: { ...selection }, handle };
    return;
  }

  if (tool === 'select') {
    drag = { mode: 'move', start: point, origin: { ...selection } };
    return;
  }

  if (tool === 'text') {
    openTextInput(point);
    return;
  }

  drag = { mode: 'draw', start: point, origin: { ...selection } };
  drawing = makeShape(point, point);
  render();
}

function onPointerMove(event: PointerEvent): void {
  if (editingText) return;
  const point = mouseToDevice(event);
  if (!drag) {
    updateCursor(point);
    return;
  }
  if (drag.mode === 'new') {
    selection = clampRect(normalizeRect(drag.start, point));
  } else if (drag.mode === 'move' && selection) {
    const dx = point.x - drag.start.x;
    const dy = point.y - drag.start.y;
    selection = {
      x: Math.max(0, Math.min(canvas.width - drag.origin.w, drag.origin.x + dx)),
      y: Math.max(0, Math.min(canvas.height - drag.origin.h, drag.origin.y + dy)),
      w: drag.origin.w,
      h: drag.origin.h,
    };
  } else if (drag.mode === 'resize' && selection && drag.handle) {
    selection = resizeSelection(drag.origin, drag.handle, point);
  } else if (drag.mode === 'draw' && drawing) {
    updateShape(drawing, point);
  }
  render();
}

function onPointerUp(): void {
  if (!drag) return;
  if (drag.mode === 'new') {
    if (selection && (selection.w < MIN_SELECTION * ratio || selection.h < MIN_SELECTION * ratio)) {
      selection = null;
    }
  } else if (drag.mode === 'draw' && drawing) {
    if (shapeIsTooSmall(drawing)) {
      drawing = null;
    } else {
      if (drawing.kind === 'mosaic') {
        drawing.pixels = buildMosaic(drawing.rect) ?? undefined;
      }
      shapes.push(drawing);
      drawing = null;
    }
  }
  drag = null;
  render();
}

function undo(): void {
  shapes.pop();
  render();
}

function openTextInput(point: Point): void {
  textPoint = point;
  editingText = true;
  textarea.value = '';
  textarea.style.color = color;
  textarea.style.left = `${point.x / ratio}px`;
  textarea.style.top = `${point.y / ratio}px`;
  textarea.classList.remove('hidden');
  textarea.focus();
}

function commitText(): void {
  if (!editingText) return;
  const value = textarea.value.replace(/\r\n/g, '\n').trim();
  editingText = false;
  textarea.classList.add('hidden');
  if (value) {
    shapes.push({
      kind: 'text',
      color,
      size: TEXT_CSS_SIZE * ratio,
      pos: textPoint,
      text: value,
    });
  }
  render();
}

function resetText(): void {
  editingText = false;
  textarea.classList.add('hidden');
  textarea.value = '';
}

function cancelAll(): void {
  if (closing) return;
  closing = true;
  resetText();
  if (invoke) {
    void invoke('shot_cancel').catch(() => {});
  }
}

function showToast(message: string, isError = false): void {
  toast.textContent = message;
  toast.classList.toggle('is-error', isError);
  toast.classList.remove('hidden');
}

function closeSoon(): void {
  if (closing) return;
  window.setTimeout(() => cancelAll(), 360);
}

function renderSelectionImage(): HTMLCanvasElement | null {
  if (!bitmap || !selection || selection.w < 1 || selection.h < 1) return null;
  const output = document.createElement('canvas');
  output.width = Math.max(1, Math.round(selection.w));
  output.height = Math.max(1, Math.round(selection.h));
  const outputContext = output.getContext('2d');
  if (!outputContext) return null;
  outputContext.save();
  outputContext.beginPath();
  outputContext.rect(0, 0, output.width, output.height);
  outputContext.clip();
  outputContext.translate(-selection.x, -selection.y);
  outputContext.drawImage(bitmap, 0, 0);
  drawShapes(outputContext, shapes);
  outputContext.restore();
  return output;
}

async function finish(kind: 'copy' | 'save'): Promise<void> {
  if (!invoke || closing) return;
  const output = renderSelectionImage();
  if (!output) return;
  const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, 'image/png'));
  if (!blob) {
    showToast('生成截图失败', true);
    return;
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  try {
    if (kind === 'copy') {
      await invoke('shot_copy', bytes);
      showToast('已复制到剪贴板');
      closeSoon();
    } else {
      const saved = (await invoke('shot_save', bytes)) as string | null;
      if (!saved) return;
      showToast('已保存');
      closeSoon();
    }
  } catch (error) {
    showToast(`操作失败：${error instanceof Error ? error.message : String(error)}`, true);
  }
}

function bindKeyboard(): void {
  window.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (editingText) {
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      cancelAll();
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      void finish('copy');
      return;
    }
    const withModifier = event.ctrlKey || event.metaKey;
    if (!withModifier) return;
    const key = event.key.toLowerCase();
    if (key === 'c') {
      event.preventDefault();
      void finish('copy');
    } else if (key === 's') {
      event.preventDefault();
      void finish('save');
    } else if (key === 'z') {
      event.preventDefault();
      undo();
    }
  });
}

function bindPointer(): void {
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('dblclick', () => {
    if (selection) void finish('copy');
  });
  window.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    cancelAll();
  });
  window.addEventListener('resize', () => {
    if (!bitmap) return;
    recomputeRatio();
    render();
  });
}

function bindTextInput(): void {
  textarea.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      resetText();
      render();
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      event.stopPropagation();
      commitText();
    }
  });
  textarea.addEventListener('input', () => {
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight + 4}px`;
  });
  textarea.addEventListener('blur', () => {
    if (editingText) commitText();
  });
}

function recomputeRatio(): void {
  const cssWidth = window.innerWidth || canvas.getBoundingClientRect().width || 1;
  ratio = canvas.width / Math.max(1, cssWidth);
  if (!Number.isFinite(ratio) || ratio <= 0) ratio = 1;
}

async function boot(): Promise<void> {
  if (!invoke || !getCurrentWindow) {
    throw new Error('Tauri 运行时不可用');
  }
  const label = getCurrentWindow().label;
  if (!label.startsWith('shot-')) {
    throw new Error(`未知截图窗口：${label}`);
  }

  const buffer = (await invoke('shot_frame')) as ArrayBuffer;
  bitmap = await createImageBitmap(new Blob([buffer], { type: 'image/png' }));
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  recomputeRatio();

  buildToolbar();
  bindPointer();
  bindKeyboard();
  bindTextInput();
  setHint('');
  render();
  await invoke('shot_show');
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  recomputeRatio();
  render();
}

boot().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  hint.textContent = `截图加载失败：${message}`;
  hint.classList.remove('hidden');
  if (invoke) {
    window.setTimeout(() => {
      void invoke('shot_cancel').catch(() => {});
    }, 1500);
  }
});
