// スポットの詳細ページに置く、そのスポットで撮った重ね撮りの写真
import { useState } from 'react';
import type { Spot } from '../../types';
import { usePilgrimagePhotos } from '../../hooks/usePilgrimagePhotos';
import PhotoGrid from './PhotoGrid';
import PhotoViewer from './PhotoViewer';

export default function SpotPhotosSection({ spot }: { spot: Spot }) {
  const { photos } = usePilgrimagePhotos(spot.spot_id);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  if (photos.length === 0) return null;

  return (
    <div style={{ marginTop: '20px' }}>
      <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '8px' }}>
        このスポットの巡礼フォト（{photos.length} 枚）
      </h3>
      <PhotoGrid photos={photos} onSelect={setViewerIndex} />
      {viewerIndex !== null && (
        <PhotoViewer photos={photos} initialIndex={viewerIndex} onClose={() => setViewerIndex(null)} />
      )}
    </div>
  );
}
