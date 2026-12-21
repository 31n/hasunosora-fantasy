import { useState } from 'react';

export type CompareMode = 'photo' | 'overlay' | 'side';

export const COMPARE_MODES: { value: CompareMode; label: string }[] = [
  { value: 'photo', label: '写真' },
  { value: 'overlay', label: '重ねる' },
  { value: 'side', label: '並べる' },
];

interface CompareViewProps {
  photoUrl: string;
  sceneUrl: string;
  mode: CompareMode;
  // 表示できる領域の大きさ（px）
  maxWidth: number;
  maxHeight: number;
  // 写真の縦横比（幅 / 高さ）
  ratio: number;
}

function fit(ratio: number, w: number, h: number) {
  return w / h > ratio ? { width: h * ratio, height: h } : { width: w, height: w / ratio };
}

/**
 * 撮った写真と元の画像の見比べ。写真だけ・半透明で重ねる・並べる の 3 通り
 */
export default function CompareView({ photoUrl, sceneUrl, mode, maxWidth, maxHeight, ratio }: CompareViewProps) {
  const [overlayOpacity, setOverlayOpacity] = useState(0.5);

  if (mode === 'side') {
    // 横長の写真は上下、縦長は左右に並べる
    const vertical = ratio >= 1;
    const gap = 6;
    const each = vertical
      ? fit(ratio, maxWidth, (maxHeight - gap) / 2)
      : fit(ratio, (maxWidth - gap) / 2, maxHeight);
    const imgStyle = { width: each.width, height: each.height, objectFit: 'cover' as const, borderRadius: 4 };
    return (
      <div style={{ display: 'flex', flexDirection: vertical ? 'column' : 'row', gap }}>
        <img src={sceneUrl} alt="元の画像" style={imgStyle} />
        <img src={photoUrl} alt="撮った写真" style={imgStyle} />
      </div>
    );
  }

  const box = fit(ratio, maxWidth, mode === 'overlay' ? maxHeight - 36 : maxHeight);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div style={{ position: 'relative', width: box.width, height: box.height }}>
        <img
          src={photoUrl}
          alt="撮った写真"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', borderRadius: 4 }}
        />
        {mode === 'overlay' && (
          <img
            src={sceneUrl}
            alt=""
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: overlayOpacity,
              pointerEvents: 'none',
              borderRadius: 4,
            }}
          />
        )}
      </div>
      {mode === 'overlay' && (
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={overlayOpacity}
          onChange={(e) => setOverlayOpacity(Number(e.target.value))}
          aria-label="元の画像の濃さ"
          style={{ width: Math.min(box.width, 280) }}
        />
      )}
    </div>
  );
}

/**
 * 写真・重ねる・並べる の切り替えボタン
 */
export function CompareModeSwitch({ mode, onChange }: { mode: CompareMode; onChange: (m: CompareMode) => void }) {
  return (
    <div
      role="tablist"
      style={{
        display: 'flex',
        backgroundColor: 'rgba(255,255,255,0.15)',
        borderRadius: 999,
        padding: 3,
      }}
    >
      {COMPARE_MODES.map((m) => (
        <button
          key={m.value}
          role="tab"
          aria-selected={mode === m.value}
          onClick={() => onChange(m.value)}
          style={{
            flex: 1,
            padding: '6px 12px',
            border: 'none',
            borderRadius: 999,
            backgroundColor: mode === m.value ? '#fff' : 'transparent',
            color: mode === m.value ? '#111827' : '#fff',
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
