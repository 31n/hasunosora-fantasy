// スポットの画面に置く「重ねて撮る」ボタン。押すと撮影画面を開く
import { useState } from 'react';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import type { Spot } from '../../types';
import { usePilgrimagePhotos } from '../../hooks/usePilgrimagePhotos';
import IconLabel from '../Common/IconLabel';
import OverlayCamera from './OverlayCamera';

interface OverlayCameraButtonProps {
  spot: Spot;
  // いま表示している画像から重ね始める
  imageIndex?: number;
  size?: 'small' | 'large';
}

export default function OverlayCameraButton({ spot, imageIndex = 0, size = 'large' }: OverlayCameraButtonProps) {
  const [open, setOpen] = useState(false);
  const { photos } = usePilgrimagePhotos(spot.spot_id);

  if (spot.images.length === 0) return null;

  const small = size === 'small';
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{
          width: '100%',
          padding: small ? '12px' : '14px',
          backgroundColor: 'white',
          color: '#db2777',
          border: '2px solid #f9a8d4',
          borderRadius: small ? '10px' : '12px',
          cursor: 'pointer',
          fontSize: small ? '15px' : '16px',
          fontWeight: 700,
        }}
      >
        <IconLabel icon={CameraAltIcon} size={small ? 20 : 22} gap={small ? 6 : 8}>
          重ねて撮る
          {photos.length > 0 && (
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#9d174d', marginLeft: '2px' }}>
              （{photos.length} 枚）
            </span>
          )}
        </IconLabel>
      </button>
      {open && <OverlayCamera spot={spot} initialImageIndex={imageIndex} onClose={() => setOpen(false)} />}
    </>
  );
}
