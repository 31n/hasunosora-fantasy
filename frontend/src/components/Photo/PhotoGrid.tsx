import type { PhotoWithUrl } from '../../hooks/usePilgrimagePhotos';

interface PhotoGridProps {
  photos: PhotoWithUrl[];
  onSelect: (index: number) => void;
}

/**
 * 写真の一覧（3 列）。押すと onSelect に番号を渡す
 */
export default function PhotoGrid({ photos, onSelect }: PhotoGridProps) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
      {photos.map((p, i) => (
        <button
          key={p.id}
          onClick={() => onSelect(i)}
          aria-label={`${p.spot_name}の写真を開く`}
          style={{ padding: 0, border: 'none', aspectRatio: '1', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#e5e7eb', cursor: 'pointer' }}
        >
          <img
            src={p.url}
            alt=""
            loading="lazy"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </button>
      ))}
    </div>
  );
}
