// 保存した重ね撮りの写真を見る画面。元の画像との見比べ、共有、削除ができる
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import IosShareIcon from '@mui/icons-material/IosShare';
import CompareIcon from '@mui/icons-material/Compare';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { photoStore } from '../../services/photoStore';
import type { PhotoWithUrl } from '../../hooks/usePilgrimagePhotos';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useElementSize } from '../../hooks/useElementSize';
import { createCompareImage, shareImage } from '../../utils/compareImage';
import { toast } from '../../utils/toast';
import IconLabel from '../Common/IconLabel';
import CompareView, { CompareModeSwitch, type CompareMode } from './CompareView';

interface PhotoViewerProps {
  photos: PhotoWithUrl[];
  initialIndex: number;
  onClose: () => void;
  // スポット名を押したときに、そのスポットへ移る。なければ名前は押せない
  onOpenSpot?: (spotId: string) => void;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function PhotoViewer({ photos, initialIndex, onClose, onOpenSpot }: PhotoViewerProps) {
  const [index, setIndex] = useState(initialIndex);
  const [mode, setMode] = useState<CompareMode>('photo');
  const [stageRef, stage] = useElementSize<HTMLDivElement>();
  // 比較画像は先に作っておく。共有ボタンを押してから作ると、
  // Safari では操作から時間が空いたとみなされて共有シートが開かないことがある
  const [compareBlob, setCompareBlob] = useState<Blob | null>(null);
  const [compareState, setCompareState] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useBodyScrollLock(true);

  const photo = photos[Math.min(index, photos.length - 1)];

  useEffect(() => {
    if (!photo) return;
    let cancelled = false;
    setCompareBlob(null);
    setCompareState('loading');
    createCompareImage(photo.scene_url, photo.blob)
      .then((blob) => {
        if (cancelled) return;
        setCompareBlob(blob);
        setCompareState('ready');
      })
      .catch((e) => {
        console.warn('比較画像を作れません:', e);
        if (!cancelled) setCompareState('unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, [photo?.id]);

  // 最後の 1 枚を消したら閉じる
  useEffect(() => {
    if (photos.length === 0) onClose();
  }, [photos.length, onClose]);

  if (!photo) return null;

  const handleDelete = async () => {
    if (!window.confirm('この写真を削除しますか？\n元に戻せません')) return;
    await photoStore.remove(photo.id);
    toast.info('写真を削除しました');
    if (index >= photos.length - 1) setIndex(Math.max(0, photos.length - 2));
  };

  const handleShare = (blob: Blob, name: string) =>
    shareImage(blob, name).catch(() => toast.error('共有できませんでした'));

  const actionButton: React.CSSProperties = {
    flex: 1,
    padding: '10px 8px',
    borderRadius: 12,
    border: 'none',
    backgroundColor: 'rgba(255,255,255,0.12)',
    color: '#fff',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  };

  const navButton = (disabled: boolean): React.CSSProperties => ({
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    width: 40,
    height: 40,
    borderRadius: '50%',
    border: 'none',
    backgroundColor: 'rgba(0,0,0,0.45)',
    color: '#fff',
    display: disabled ? 'none' : 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    zIndex: 1,
  });

  return createPortal(
    <div
      role="dialog"
      aria-label="巡礼フォト"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9000,
        backgroundColor: '#000',
        color: '#fff',
        display: 'flex',
        flexDirection: 'column',
        paddingTop: 'env(safe-area-inset-top)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
      }}
    >
      {/* 上：閉じる・スポット名・日時 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px' }}>
        <button
          onClick={onClose}
          aria-label="閉じる"
          style={{
            width: 36,
            height: 36,
            borderRadius: '50%',
            border: 'none',
            backgroundColor: 'rgba(255,255,255,0.15)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <CloseIcon style={{ fontSize: 22 }} />
        </button>
        <div style={{ minWidth: 0, flex: 1 }}>
          <button
            onClick={onOpenSpot ? () => onOpenSpot(photo.spot_id) : undefined}
            disabled={!onOpenSpot}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: '#fff',
              fontSize: 15,
              fontWeight: 700,
              cursor: onOpenSpot ? 'pointer' : 'default',
              textDecoration: onOpenSpot ? 'underline' : 'none',
              textUnderlineOffset: 3,
              maxWidth: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              display: 'block',
            }}
          >
            {photo.spot_name}
          </button>
          <div style={{ fontSize: 12, opacity: 0.7 }}>
            {formatDate(photo.taken_at)}・{index + 1} / {photos.length}
          </div>
        </div>
      </div>

      {/* 写真 */}
      <div
        ref={stageRef}
        style={{
          flex: 1,
          minHeight: 0,
          margin: '0 8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        <button onClick={() => setIndex(index - 1)} aria-label="前の写真" style={{ ...navButton(index === 0), left: 4 }}>
          <ChevronLeftIcon />
        </button>
        {stage.width > 0 && (
          <CompareView
            key={photo.id}
            photoUrl={photo.url}
            sceneUrl={photo.scene_url}
            mode={mode}
            maxWidth={stage.width}
            maxHeight={stage.height}
            ratio={photo.width / photo.height}
          />
        )}
        <button
          onClick={() => setIndex(index + 1)}
          aria-label="次の写真"
          style={{ ...navButton(index >= photos.length - 1), right: 4 }}
        >
          <ChevronRightIcon />
        </button>
      </div>

      {/* 下：見比べ方と操作 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '12px 16px 16px' }}>
        <CompareModeSwitch mode={mode} onChange={setMode} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => handleShare(photo.blob, 'hasu-fantasy.jpg')} style={actionButton}>
            <IconLabel icon={IosShareIcon} size={18}>写真を共有</IconLabel>
          </button>
          <button
            onClick={() => compareBlob && handleShare(compareBlob, 'hasu-fantasy-compare.jpg')}
            disabled={compareState !== 'ready'}
            style={{ ...actionButton, opacity: compareState === 'ready' ? 1 : 0.4 }}
          >
            <IconLabel icon={CompareIcon} size={18}>比較画像を共有</IconLabel>
          </button>
          <button onClick={handleDelete} aria-label="削除" style={{ ...actionButton, flex: '0 0 48px' }}>
            <DeleteOutlineIcon style={{ fontSize: 20 }} />
          </button>
        </div>
        {compareState === 'unavailable' && (
          <p style={{ fontSize: 11, opacity: 0.6, textAlign: 'center', margin: 0 }}>
            元の画像を読み込めないため、比較画像は作れません
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
}
