import type { PhotoWithUrl } from '../../hooks/usePilgrimagePhotos';

interface PhotoGridProps {
  photos: PhotoWithUrl[];
  onSelect: (index: number) => void;
  // アルバムではスポット名を写真の上に出す。スポットの画面では要らない
  showSpotName?: boolean;
}

/**
 * 写真の一覧（3 列）。押すと onSelect に番号を渡す
 */
export default function PhotoGrid({ photos, onSelect, showSpotName = false }: PhotoGridProps) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' }}>
      {photos.map((p, i) => (
        <button
          key={p.id}
          onClick={() => onSelect(i)}
          aria-label={`${p.spot_name}の写真を開く`}
          style={{
            position: 'relative',
            padding: 0,
            border: 'none',
            aspectRatio: '1',
            overflow: 'hidden',
            borderRadius: '6px',
            backgroundColor: '#f3f4f6',
            cursor: 'pointer',
          }}
        >
          <img
            src={p.url}
            alt=""
            loading="lazy"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
          {showSpotName && (
            <span
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                padding: '12px 6px 4px',
                background: 'linear-gradient(transparent, rgba(0,0,0,0.6))',
                color: '#fff',
                fontSize: '11px',
                fontWeight: 600,
                textAlign: 'left',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {p.spot_name}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
