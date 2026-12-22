// 写真の一覧と、押したときに開く写真の画面。スポット名を押すとそのスポットへ移る
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { PhotoWithUrl } from '../../hooks/usePilgrimagePhotos';
import PhotoGrid from './PhotoGrid';
import PhotoViewer from './PhotoViewer';

interface AlbumGridProps {
  photos: PhotoWithUrl[];
  // 一覧に出す枚数。開いたあとは残りの写真にも送れる
  limit?: number;
  // スポットの詳細から戻る先
  from: string;
}

export default function AlbumGrid({ photos, limit, from }: AlbumGridProps) {
  const navigate = useNavigate();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  return (
    <>
      <PhotoGrid photos={limit ? photos.slice(0, limit) : photos} onSelect={setViewerIndex} />
      {viewerIndex !== null && (
        <PhotoViewer
          photos={photos}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onOpenSpot={(spotId) => navigate(`/spots/${spotId}`, { state: { from } })}
        />
      )}
    </>
  );
}
