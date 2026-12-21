// マイページの「巡礼フォト」。重ね撮りで保存した写真を新しい順に並べる
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import { usePilgrimagePhotos } from '../../hooks/usePilgrimagePhotos';
import IconLabel from '../Common/IconLabel';
import PhotoGrid from './PhotoGrid';
import PhotoViewer from './PhotoViewer';

export default function PhotoAlbumSection() {
  const navigate = useNavigate();
  const { photos, loaded } = usePilgrimagePhotos();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const spotCount = new Set(photos.map((p) => p.spot_id)).size;

  return (
    <div
      style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        padding: '24px',
        marginBottom: '24px',
        boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '4px' }}>
        <h2 style={{ fontSize: '20px' }}>
          <IconLabel icon={PhotoCameraIcon} size={22}>巡礼フォト</IconLabel>
        </h2>
        {photos.length > 0 && (
          <span style={{ fontSize: '13px', color: '#6b7280' }}>
            {spotCount} か所・{photos.length} 枚
          </span>
        )}
      </div>
      <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '16px', lineHeight: 1.6 }}>
        スポットの画像に重ねて撮った写真です。この端末にだけ保存されます。残しておきたい写真は「写真を共有」から写真アプリに保存してください
      </p>

      {loaded && photos.length === 0 ? (
        <div
          style={{
            padding: '24px 16px',
            textAlign: 'center',
            backgroundColor: '#fdf2f8',
            borderRadius: '10px',
            color: '#9d174d',
            fontSize: '14px',
            lineHeight: 1.7,
          }}
        >
          まだ写真がありません
          <br />
          スポットの「重ねて撮る」から、同じ構図で撮ってみましょう
        </div>
      ) : (
        <PhotoGrid photos={photos} onSelect={setViewerIndex} showSpotName />
      )}

      {viewerIndex !== null && (
        <PhotoViewer
          photos={photos}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onOpenSpot={(spotId) => {
            setViewerIndex(null);
            navigate(`/spots/${spotId}`);
          }}
        />
      )}
    </div>
  );
}
