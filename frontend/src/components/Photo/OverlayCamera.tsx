// 重ね撮りの撮影画面。スポットの画像を半透明でカメラの映像に重ね、構図を合わせて撮る。
// 写真は枠に見えている範囲だけを保存し（重ねた画像は入れない）、この端末にだけ置く
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import CloseIcon from '@mui/icons-material/Close';
import ReplayIcon from '@mui/icons-material/Replay';
import ScreenRotationIcon from '@mui/icons-material/ScreenRotation';
import SaveAltIcon from '@mui/icons-material/SaveAlt';
import type { Spot } from '../../types';
import { photoStore } from '../../services/photoStore';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useElementSize } from '../../hooks/useElementSize';
import { useIsLandscape } from '../../hooks/useIsLandscape';
import { toast } from '../../utils/toast';
import IconLabel from '../Common/IconLabel';
import CompareView, { CompareModeSwitch, type CompareMode } from './CompareView';

// 画面の回転を固定している人向けに、画面全体を回す角度（時計回り）。0 は回さない
type Turn = 0 | 90 | -90;

type Zoom = { min: number; max: number; step: number };

interface OverlayCameraProps {
  spot: Spot;
  initialImageIndex?: number;
  onClose: () => void;
}

// 縦横比 ratio（幅 / 高さ）の枠を、w×h に収まる最大の大きさにする
function fit(ratio: number, w: number, h: number) {
  if (!w || !h) return { width: 0, height: 0 };
  return w / h > ratio ? { width: h * ratio, height: h } : { width: w, height: w / ratio };
}

const PINK = '#ec4899';

// 画面を回したとき、ノッチなどの余白を回したあとの向きに合わせる（上・右・下・左の順）
const SAFE_AREA_SIDES: Record<Turn, [string, string, string, string]> = {
  0: ['top', 'right', 'bottom', 'left'],
  90: ['right', 'bottom', 'left', 'top'],
  [-90]: ['left', 'top', 'right', 'bottom'],
};

export default function OverlayCamera({ spot, initialImageIndex = 0, onClose }: OverlayCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [stageRef, stage] = useElementSize<HTMLDivElement>();
  const [rootRef, root] = useElementSize<HTMLDivElement>();
  const deviceLandscape = useIsLandscape();
  const [turnSetting, setTurn] = useState<Turn>(0);
  // 端末の画面自体が横向きになったら、こちらでは回さない
  const turn: Turn = deviceLandscape ? 0 : turnSetting;
  const landscape = deviceLandscape || turn !== 0;

  const [imageIndex, setImageIndex] = useState(Math.min(initialImageIndex, spot.images.length - 1));
  const [sceneRatio, setSceneRatio] = useState(16 / 9);
  const [opacity, setOpacity] = useState(0.5);
  const [zoomCaps, setZoomCaps] = useState<Zoom | null>(null);
  const [zoom, setZoom] = useState(1);
  const [starting, setStarting] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // 撮ったあとの確認
  const [shot, setShot] = useState<{ blob: Blob; url: string; width: number; height: number } | null>(null);
  const [compareMode, setCompareMode] = useState<CompareMode>('overlay');
  const [saving, setSaving] = useState(false);
  const [savedCount, setSavedCount] = useState(0);

  useBodyScrollLock(true);

  const sceneUrl = spot.images[imageIndex];
  const frame = fit(sceneRatio, stage.width, stage.height);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  useEffect(() => () => {
    if (shot) URL.revokeObjectURL(shot.url);
  }, [shot]);

  async function startCamera() {
    setStarting(true);
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } },
      });
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();

      const track = stream.getVideoTracks()[0];
      const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { zoom?: Zoom };
      if (caps.zoom && caps.zoom.max > caps.zoom.min) {
        setZoomCaps(caps.zoom);
        setZoom(caps.zoom.min);
      }
    } catch (e) {
      const name = e instanceof Error ? e.name : '';
      setCameraError(
        name === 'NotAllowedError'
          ? 'カメラの使用が許可されていません。設定でこのサイトのカメラを許可してください'
          : 'カメラを起動できませんでした',
      );
    } finally {
      setStarting(false);
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  async function applyZoom(value: number) {
    setZoom(value);
    const track = streamRef.current?.getVideoTracks()[0];
    await track?.applyConstraints({ advanced: [{ zoom: value } as MediaTrackConstraintSet] }).catch(() => {});
  }

  // 映像の中央を枠の比率で切り取って保存する。表示（object-fit: cover）と同じ範囲になる。
  // 画面を回しているときも映像は端末の向きのまま届くので、縦横を入れ替えて切り取り、回して正しい向きにする
  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const crop = fit(turn ? 1 / sceneRatio : sceneRatio, video.videoWidth, video.videoHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(turn ? crop.height : crop.width);
    canvas.height = Math.round(turn ? crop.width : crop.height);
    const ctx = canvas.getContext('2d')!;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((-turn * Math.PI) / 180);
    ctx.drawImage(
      video,
      (video.videoWidth - crop.width) / 2,
      (video.videoHeight - crop.height) / 2,
      crop.width,
      crop.height,
      -crop.width / 2,
      -crop.height / 2,
      crop.width,
      crop.height,
    );
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setShot({ blob, url: URL.createObjectURL(blob), width: canvas.width, height: canvas.height });
        setCompareMode('overlay');
      },
      'image/jpeg',
      0.92,
    );
  }

  async function save() {
    if (!shot || saving) return;
    setSaving(true);
    try {
      await photoStore.add({
        spot_id: spot.spot_id,
        spot_name: spot.spot_name,
        scene_url: sceneUrl,
        taken_at: new Date().toISOString(),
        width: shot.width,
        height: shot.height,
        blob: shot.blob,
      });
      setSavedCount((n) => n + 1);
      setShot(null);
      toast.success('マイページの「巡礼フォト」に保存しました');
    } catch (e) {
      console.error('写真の保存エラー:', e);
      toast.error('保存できませんでした。端末の空き容量を確認してください');
    } finally {
      setSaving(false);
    }
  }

  const controlsWidth = landscape ? 232 : undefined;
  const pillButton: React.CSSProperties = {
    padding: '10px 16px',
    borderRadius: 999,
    border: 'none',
    fontSize: 15,
    fontWeight: 700,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  };

  const turnButton: React.CSSProperties = {
    ...pillButton,
    padding: '9px 6px',
    fontSize: 11,
    backgroundColor: 'rgba(255,255,255,0.15)',
    color: '#fff',
  };
  const [safeTop, safeRight, safeBottom, safeLeft] = SAFE_AREA_SIDES[turn].map((side) => `env(safe-area-inset-${side})`);

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-label={`${spot.spot_name}で重ねて撮る`}
      style={{ position: 'fixed', inset: 0, zIndex: 9000, backgroundColor: '#000', color: '#fff', overflow: 'hidden' }}
    >
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: turn ? root.height : '100%',
          height: turn ? root.width : '100%',
          transform: `translate(-50%, -50%) rotate(${turn}deg)`,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: landscape ? 'row' : 'column',
          paddingTop: safeTop,
          paddingRight: safeRight,
          paddingBottom: safeBottom,
          paddingLeft: safeLeft,
        }}
      >
        {/* 縦向きでは上に、横向きでは操作の列の上にスポット名と閉じるボタン */}
        {!landscape && <TopBar name={spot.spot_name} onClose={onClose} />}

        {/* 枠を置く領域 */}
        <div
          ref={stageRef}
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            margin: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: frame.width,
              height: frame.height,
              overflow: 'hidden',
              borderRadius: 4,
              display: shot ? 'none' : 'block',
            }}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              // 映像は端末の向きのまま届くので、画面を回した分だけ戻す
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                width: turn ? frame.height : frame.width,
                height: turn ? frame.width : frame.height,
                maxWidth: 'none',
                transform: `translate(-50%, -50%) rotate(${-turn}deg)`,
                objectFit: 'cover',
              }}
            />
            <img
              src={sceneUrl}
              alt=""
              onLoad={(e) => setSceneRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'fill',
                opacity,
                pointerEvents: 'none',
              }}
            />
          </div>

          {shot && (
            <CompareView
              photoUrl={shot.url}
              sceneUrl={sceneUrl}
              mode={compareMode}
              maxWidth={stage.width}
              maxHeight={stage.height}
              ratio={shot.width / shot.height}
            />
          )}

          {(starting || cameraError) && !shot && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                padding: 24,
                textAlign: 'center',
                backgroundColor: cameraError ? 'rgba(0,0,0,0.75)' : 'transparent',
              }}
            >
              {cameraError ? (
                <>
                  <p style={{ fontSize: 15, lineHeight: 1.6 }}>{cameraError}</p>
                  <button onClick={startCamera} style={{ ...pillButton, backgroundColor: '#fff', color: '#111827' }}>
                    もう一度試す
                  </button>
                </>
              ) : (
                <p style={{ fontSize: 14, opacity: 0.8 }}>カメラを起動しています…</p>
              )}
            </div>
          )}

          {!shot && !landscape && sceneRatio > 1.1 && !cameraError && (
            <button
              onClick={() => setTurn(90)}
              style={{
                ...pillButton,
                position: 'absolute',
                bottom: 4,
                left: '50%',
                transform: 'translateX(-50%)',
                fontSize: 14,
                backgroundColor: 'rgba(255,255,255,0.15)',
                color: '#fff',
              }}
            >
              <IconLabel icon={ScreenRotationIcon} size={18}>横向きにして大きく撮る</IconLabel>
            </button>
          )}
        </div>

        {/* 操作 */}
        <div
          style={{
            width: controlsWidth,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: landscape ? 'space-between' : 'flex-end',
            gap: 12,
            padding: landscape ? '12px 16px' : '4px 20px 16px',
          }}
        >
          {landscape && <TopBar name={spot.spot_name} onClose={onClose} />}

          {shot ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <CompareModeSwitch mode={compareMode} onChange={setCompareMode} />
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => setShot(null)}
                  style={{ ...pillButton, flex: 1, backgroundColor: 'rgba(255,255,255,0.15)', color: '#fff' }}
                >
                  <IconLabel icon={ReplayIcon}>撮り直す</IconLabel>
                </button>
                <button
                  onClick={save}
                  disabled={saving}
                  style={{ ...pillButton, flex: 1, backgroundColor: PINK, color: '#fff', opacity: saving ? 0.6 : 1 }}
                >
                  <IconLabel icon={SaveAltIcon}>保存</IconLabel>
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {spot.images.length > 1 && (
                <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
                  {spot.images.map((src, i) => (
                    <button
                      key={src}
                      onClick={() => setImageIndex(i)}
                      aria-label={`${i + 1} 枚目の画像を重ねる`}
                      style={{
                        padding: 0,
                        border: `2px solid ${i === imageIndex ? PINK : 'transparent'}`,
                        borderRadius: 6,
                        background: 'none',
                        flexShrink: 0,
                        cursor: 'pointer',
                      }}
                    >
                      <img src={src} alt="" style={{ height: 44, display: 'block', borderRadius: 4 }} />
                    </button>
                  ))}
                </div>
              )}

              <Slider label="重ねる画像の濃さ" value={opacity} min={0} max={1} step={0.05} onChange={setOpacity}
                display={`${Math.round(opacity * 100)}%`} />
              {zoomCaps && (
                <Slider label="ズーム" value={zoom} min={zoomCaps.min} max={zoomCaps.max} step={zoomCaps.step || 0.1}
                  onChange={applyZoom} display={`${zoom.toFixed(1)}x`} />
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', height: 76 }}>
                {turn !== 0 && (
                  <div style={{ position: 'absolute', left: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <button onClick={() => setTurn(turn === 90 ? -90 : 90)} style={turnButton}>反対向き</button>
                    <button onClick={() => setTurn(0)} style={turnButton}>縦に戻す</button>
                  </div>
                )}
                <button
                  onClick={capture}
                  disabled={starting || !!cameraError}
                  aria-label="撮影"
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: '50%',
                    border: '4px solid #fff',
                    backgroundColor: 'transparent',
                    padding: 4,
                    cursor: 'pointer',
                    opacity: starting || cameraError ? 0.4 : 1,
                  }}
                >
                  <span style={{ display: 'block', width: '100%', height: '100%', borderRadius: '50%', backgroundColor: '#fff' }} />
                </button>
                {savedCount > 0 && (
                  <span style={{ position: 'absolute', right: 0, fontSize: 12, opacity: 0.8 }}>
                    {savedCount} 枚保存
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function TopBar({ name, onClose }: { name: string; onClose: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px 0' }}>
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
      <span style={{ fontSize: 15, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {name}
      </span>
    </div>
  );
}

function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', opacity: 0.85 }}>
        <span>{props.label}</span>
        <span>{props.display}</span>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        style={{ width: '100%', accentColor: PINK }}
      />
    </label>
  );
}
