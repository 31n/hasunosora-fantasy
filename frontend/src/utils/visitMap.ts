// 訪問した場所を 1 枚の地図の画像にする（Mapbox Static API の地図に、写真・日付の凡例を描き足す）
import type { CheckInHistory, Spot } from '../types';
import type { PhotoWithUrl } from '../hooks/usePilgrimagePhotos';
import { toJstDate } from './jstDate';
import { drawMapPhotos, fitMapView } from './visitMapPhotos';

// Google Polyline encoding（Mapbox Static API路線オーバーレイ用）
const encodePolyline = (coords: [number, number][]): string => {
  const enc = (v: number): string => {
    let n = v < 0 ? ~(v << 1) : (v << 1);
    let s = '';
    while (n >= 0x20) { s += String.fromCharCode((0x20 | (n & 0x1f)) + 63); n >>= 5; }
    return s + String.fromCharCode(n + 63);
  };
  let pLat = 0, pLng = 0;
  return coords.map(([lng, lat]) => {
    const dLat = Math.round((lat - pLat) * 1e5);
    const dLng = Math.round((lng - pLng) * 1e5);
    const r = enc(dLat) + enc(dLng);
    pLat = lat; pLng = lng;
    return r;
  }).join('');
};

// 日付ごとの色パレット（Mapbox pin/path color: 6桁HEX, # なし）
const DATE_COLORS = [
  'F8B500', '5383C3', '68BE8D', 'BA2636',
  'E7609E', 'C8C2C6', 'A2D7DD', 'FAD764',
  '9D8DE2', 'F56455', '1EBECD'
] as const;

// 凡例用短縮日付（例: "7/1(月)"）
const formatLegendDate = (dateStr: string): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = ['日', '月', '火', '水', '木', '金', '土'][new Date(y, m - 1, d).getDay()];
  return `${m}/${d}(${dow})`;
};

export interface VisitMapOptions {
  visits: CheckInHistory[]; // 期間中の訪問。古い順
  spots: Spot[];
  from: string; // YYYY-MM-DD（日本時間）
  to: string;
  photos: PhotoWithUrl[]; // 吹き出しで載せる写真。1 スポット 1 枚
}

/**
 * 訪問マップの画像（PNG）を作る。地図に出せるスポットがなければ null
 */
export async function createVisitMap({ visits, spots, from, to, photos }: VisitMapOptions): Promise<Blob | null> {
  const getCoords = (spotId: string): [number, number] | null => {
    const s = spots.find(sp => sp.spot_id === spotId);
    return s ? [s.longitude, s.latitude] : null;
  };

  // 日付ごとに色を割り当て
  const uniqueDates = [...new Set(visits.map(h => toJstDate(h.checked_in_at)))].sort();
  const dateColorMap = new Map(
    uniqueDates.map((d, i) => [d, DATE_COLORS[i % DATE_COLORS.length]])
  );

  // ユニークスポット（初訪問時系列順）
  const seenSpots = new Set<string>();
  const uniqueVisits = visits.filter(h => {
    if (seenSpots.has(h.spot_id)) return false;
    seenSpots.add(h.spot_id);
    return true;
  });

  const env = (import.meta as unknown as { env: { VITE_MAPBOX_TOKEN: string; VITE_MAPBOX_STATIC_STYLE?: string } }).env;
  const token = env.VITE_MAPBOX_TOKEN;
  // VITE_MAPBOX_STATIC_STYLE に日本語Mapbox Studioスタイルを指定すると地図が日本語表示になる
  const mapStyle = env.VITE_MAPBOX_STATIC_STYLE ?? 'mapbox/streets-v12';
  const overlayParts: string[] = [];

  // 日付ごとのルートライン（paths を pins より先に追加して下層描画）
  uniqueDates.forEach(date => {
    const dayCoords: [number, number][] = visits
      .filter(h => toJstDate(h.checked_in_at) === date)
      .map(h => getCoords(h.spot_id))
      .filter((c): c is [number, number] => c !== null);
    if (dayCoords.length >= 2) {
      const color = dateColorMap.get(date)!;
      overlayParts.push(`path-4+${color}-0.85(${encodeURIComponent(encodePolyline(dayCoords))})`);
    }
  });

  // 日付色対応のピン（80オブジェクト上限に合わせた最大数）
  const maxPins = Math.max(1, 79 - overlayParts.length);
  let pinCount = 0;
  for (const h of uniqueVisits) {
    if (pinCount >= maxPins) break;
    const c = getCoords(h.spot_id);
    if (!c) continue;
    overlayParts.push(`pin-s+${dateColorMap.get(toJstDate(h.checked_in_at))!}(${c[0]},${c[1]})`);
    pinCount++;
  }

  if (overlayParts.length === 0) return null;

  // 写真を載せるときはピンの位置（px）が要るので、表示範囲を自動に任せずこちらで決める
  const pinCoords = uniqueVisits.map(h => getCoords(h.spot_id)).filter((c): c is [number, number] => c !== null);
  const view = photos.length > 0 ? fitMapView(pinCoords, 1200, 630) : null;
  const position = view ? `${view.center[0]},${view.center[1]},${view.zoom}` : 'auto';
  const staticUrl = `https://api.mapbox.com/styles/v1/${mapStyle}/static/${overlayParts.join(',')}/${position}/1200x630?${view ? '' : 'padding=60&'}access_token=${token}`;

  const mapRes = await fetch(staticUrl);
  if (!mapRes.ok) throw new Error(`Mapbox API error: ${mapRes.status}`);
  const mapBlob = await mapRes.blob();

  // フッター高さを日付数から計算
  const SIDE_PAD = 20;
  const ITEM_W = 130;
  const ITEMS_PER_ROW = Math.max(1, Math.floor((1200 - SIDE_PAD * 2) / ITEM_W));
  const legendRows = Math.ceil(uniqueDates.length / ITEMS_PER_ROW);
  const FOOTER_H = 14 + 26 + 8 + legendRows * 26 + 14;

  // Canvas 生成
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630 + FOOTER_H;
  const ctx = canvas.getContext('2d')!;

  // 地図画像を描画
  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(mapBlob);
    img.onload = () => { ctx.drawImage(img, 0, 0, 1200, 630); URL.revokeObjectURL(objUrl); resolve(); };
    img.onerror = () => { URL.revokeObjectURL(objUrl); reject(new Error('地図画像の読み込みに失敗')); };
    img.src = objUrl;
  });

  // 写真の吹き出し
  if (view) {
    const loaded = await Promise.all(photos.map(async (p) => {
      const image = new Image();
      image.src = p.url;
      await image.decode();
      const visit = uniqueVisits.find(h => h.spot_id === p.spot_id)!;
      return { image, coords: getCoords(p.spot_id)!, color: `#${dateColorMap.get(toJstDate(visit.checked_in_at))!}` };
    }));
    drawMapPhotos(ctx, view, loaded, pinCoords);
  }

  // フッター背景
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 630, 1200, FOOTER_H);
  // セパレーター
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 630.5); ctx.lineTo(1200, 630.5); ctx.stroke();

  const font = '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';
  const TITLE_Y = 630 + 14 + 18;

  // タイトル（日付範囲）
  const fmt = (s: string) => `${parseInt(s.slice(5, 7))}/${parseInt(s.slice(8, 10))}`;
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const titleStr = sameYear
    ? (from === to
        ? `${from.slice(0, 4)}/${fmt(from)} の巡礼マップ`
        : `${from.slice(0, 4)}/${fmt(from)}〜${fmt(to)} の巡礼マップ`)
    : `${from}〜${to} の巡礼マップ`;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `bold 18px ${font}`;
  ctx.fillText(titleStr, SIDE_PAD, TITLE_Y);

  // スポット数（右寄せ）
  const spotLabel = `${uniqueVisits.length} スポット`;
  ctx.font = `13px ${font}`;
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillText(spotLabel, 1200 - SIDE_PAD - ctx.measureText(spotLabel).width, TITLE_Y);

  // 日付凡例
  let lx = SIDE_PAD;
  let ly = 630 + 14 + 26 + 8 + 13;
  uniqueDates.forEach((date, i) => {
    const color = `#${dateColorMap.get(date)!}`;
    // カラードット
    ctx.beginPath();
    ctx.arc(lx + 7, ly, 7, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    // 日付ラベル
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `bold 13px ${font}`;
    ctx.fillText(formatLegendDate(date), lx + 18, ly + 5);

    lx += ITEM_W;
    if ((i + 1) % ITEMS_PER_ROW === 0) { lx = SIDE_PAD; ly += 26; }
  });

  // PNG として書き出し
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('Canvas toBlob failed')), 'image/png')
  );
}
