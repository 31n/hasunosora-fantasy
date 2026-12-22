// 訪問マップの画像に、重ね撮りの写真を吹き出しで載せる。
// 吹き出しをピンと線で結ぶため、地図の中心とズームをこちらで決めて、ピンの位置（px）を計算する

export type LngLat = [number, number];
type Point = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };

export interface MapView {
  center: LngLat;
  zoom: number;
  width: number;
  height: number;
}

export interface MapPhoto {
  image: HTMLImageElement;
  coords: LngLat;
  color: string; // ピンと同じ色（#RRGGBB）
}

export const MAX_MAP_PHOTOS = 6;

const TILE_SIZE = 512; // Mapbox のズーム 0 の世界の幅
const MAX_ZOOM = 15; // スポットが 1 つだけのときに寄りすぎない
// 端のピンのまわりにも吹き出しを置けるよう、余白を広く取る
const PADDING = { x: 210, y: 130 };

// Web メルカトルで、世界全体を 0〜1 とした位置
function toWorld([lng, lat]: LngLat): Point {
  const sin = Math.sin((lat * Math.PI) / 180);
  return { x: lng / 360 + 0.5, y: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI) };
}

/**
 * すべての地点が収まる中心とズームを決める
 */
export function fitMapView(coords: LngLat[], width: number, height: number): MapView {
  const points = coords.map(toWorld);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min(
    (width - PADDING.x * 2) / Math.max(maxX - minX, 1e-9),
    (height - PADDING.y * 2) / Math.max(maxY - minY, 1e-9),
  );
  // Static API が受け取る桁数に合わせて丸める。はみ出さないよう切り捨てる
  const zoom = Math.max(0, Math.min(MAX_ZOOM, Math.floor(Math.log2(scale / TILE_SIZE) * 100) / 100));
  const cy = (minY + maxY) / 2;
  const lng = ((minX + maxX) / 2 - 0.5) * 360;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * cy))) * 180) / Math.PI;
  return { center: [Number(lng.toFixed(6)), Number(lat.toFixed(6))], zoom, width, height };
}

export function projectToMap(view: MapView, coords: LngLat): Point {
  const scale = TILE_SIZE * 2 ** view.zoom;
  const c = toWorld(view.center);
  const p = toWorld(coords);
  return { x: (p.x - c.x) * scale + view.width / 2, y: (p.y - c.y) * scale + view.height / 2 };
}

const overlaps = (a: Rect, b: Rect, gap = 0) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

// 点に一番近い、枠の上の位置
const nearest = (r: Rect, p: Point): Point => ({
  x: Math.max(r.x, Math.min(r.x + r.w, p.x)),
  y: Math.max(r.y, Math.min(r.y + r.h, p.y)),
});

function crosses(a: Point, b: Point, c: Point, d: Point) {
  const side = (p: Point, q: Point, r: Point) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
}

const lineHitsRect = (a: Point, b: Point, r: Rect) =>
  crosses(a, b, { x: r.x, y: r.y }, { x: r.x + r.w, y: r.y + r.h }) ||
  crosses(a, b, { x: r.x + r.w, y: r.y }, { x: r.x, y: r.y + r.h });

/**
 * 吹き出しの置き場所を順に決める。吹き出しどうしは重ねず、ピンや線にはなるべくかぶせない。
 * 置ける場所がないものは null
 */
export function layoutBubbles(
  items: { pin: Point; w: number; h: number }[],
  pins: Point[],
  width: number,
  height: number,
): (Rect | null)[] {
  const pinRects = pins.map((p) => ({ x: p.x - 12, y: p.y - 34, w: 24, h: 38 }));
  const placed: { rect: Rect; from: Point; to: Point }[] = [];
  const STEP = 12;
  const MARGIN = 14;
  const BOTTOM_MARGIN = 40; // 地図の下端のロゴと著作権表示を隠さない

  return items.map(({ pin, w, h }) => {
    let best: Rect | null = null;
    let bestCost = Infinity;
    for (let y = MARGIN; y + h <= height - BOTTOM_MARGIN; y += STEP) {
      for (let x = MARGIN; x + w <= width - MARGIN; x += STEP) {
        const rect = { x, y, w, h };
        if (placed.some((p) => overlaps(rect, p.rect, 10))) continue;
        const to = nearest(rect, pin);
        const distance = Math.hypot(to.x - pin.x, to.y - pin.y);
        let cost = distance < 30 ? 200 : distance;
        for (const r of pinRects) if (overlaps(rect, r)) cost += 400;
        for (const p of placed) {
          if (crosses(pin, to, p.from, p.to)) cost += 300;
          if (lineHitsRect(pin, to, p.rect)) cost += 500;
          if (lineHitsRect(p.from, p.to, rect)) cost += 500;
        }
        if (cost < bestCost) {
          best = rect;
          bestCost = cost;
        }
      }
    }
    if (best) placed.push({ rect: best, from: pin, to: nearest(best, pin) });
    return best;
  });
}

function roundedRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number) {
  ctx.beginPath();
  ctx.moveTo(r.x + radius, r.y);
  ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, radius);
  ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, radius);
  ctx.arcTo(r.x, r.y + r.h, r.x, r.y, radius);
  ctx.arcTo(r.x, r.y, r.x + r.w, r.y, radius);
  ctx.closePath();
}

/**
 * 地図の上に写真の吹き出しを描く
 */
export function drawMapPhotos(ctx: CanvasRenderingContext2D, view: MapView, photos: MapPhoto[], allPins: LngLat[]) {
  const BORDER = 5;
  const items = photos.map(({ image, coords }) => {
    const ratio = image.naturalWidth / image.naturalHeight;
    // 横長は幅、縦長は高さをそろえる
    const [w, h] = ratio >= 1 ? [190, 190 / ratio] : [160 * ratio, 160];
    return { pin: projectToMap(view, coords), w: w + BORDER * 2, h: h + BORDER * 2 };
  });
  const rects = layoutBubbles(items, allPins.map((c) => projectToMap(view, c)), view.width, view.height);

  ctx.save();
  // 線を先に描き、写真の上にかからないようにする
  rects.forEach((rect, i) => {
    if (!rect) return;
    const { pin } = items[i];
    const to = nearest(rect, pin);
    ctx.lineCap = 'round';
    for (const [style, lineWidth] of [['#fff', 7], [photos[i].color, 3]] as const) {
      ctx.strokeStyle = style;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(pin.x, pin.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
  });
  rects.forEach((rect, i) => {
    if (!rect) return;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#fff';
    roundedRect(ctx, rect, 10);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = photos[i].color;
    ctx.lineWidth = 2;
    ctx.stroke();

    const inner = { x: rect.x + BORDER, y: rect.y + BORDER, w: rect.w - BORDER * 2, h: rect.h - BORDER * 2 };
    ctx.save();
    roundedRect(ctx, inner, 6);
    ctx.clip();
    ctx.drawImage(photos[i].image, inner.x, inner.y, inner.w, inner.h);
    ctx.restore();
  });
  ctx.restore();
}
