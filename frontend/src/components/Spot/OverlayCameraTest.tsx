// 重ね撮りカメラの試作（/camera-test）。本番の画面からはリンクしない。
// スポットの画像を半透明でカメラの映像に重ね、構図を合わせて撮れるかを実機で確かめる。
import { useEffect, useRef, useState } from 'react';
import { masterApi } from '../../services/api';
import type { Spot } from '../../types';

type Info = {
  width: number;
  height: number;
  zoom?: { min: number; max: number; step: number };
};

export default function OverlayCameraTest() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [spots, setSpots] = useState<Spot[]>([]);
  const [spotError, setSpotError] = useState<string | null>(null);
  const [spotId, setSpotId] = useState('');
  const [imageIndex, setImageIndex] = useState(0);
  const [localImage, setLocalImage] = useState<string | null>(null);

  const [opacity, setOpacity] = useState(0.5);
  const [zoom, setZoom] = useState(1);
  const [info, setInfo] = useState<Info | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);

  // スポットの読み込み。API の CORS で弾かれたら、手元の画像を選んで試せるようにする
  useEffect(() => {
    masterApi
      .getSpots()
      .then((res) => setSpots(res.spots.filter((s) => s.images?.length)))
      .catch((e) => setSpotError(String(e?.message ?? e)));
  }, []);

  useEffect(() => () => stopCamera(), []);

  const spot = spots.find((s) => s.spot_id === spotId);
  const overlaySrc = localImage ?? spot?.images[imageIndex] ?? null;

  async function startCamera() {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 3840 },
          height: { ideal: 2160 },
        },
      });
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();

      const track = stream.getVideoTracks()[0];
      const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
        zoom?: { min: number; max: number; step: number };
      };
      setInfo({
        width: video.videoWidth,
        height: video.videoHeight,
        zoom: caps.zoom,
      });
      if (caps.zoom) setZoom(caps.zoom.min);
    } catch (e) {
      setCameraError(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  async function applyZoom(value: number) {
    setZoom(value);
    const track = streamRef.current?.getVideoTracks()[0];
    try {
      await track?.applyConstraints({ advanced: [{ zoom: value } as MediaTrackConstraintSet] });
    } catch (e) {
      setCameraError(`zoom: ${String(e)}`);
    }
  }

  // 映像の 1 コマだけを保存する（重ねた画像は入れない）
  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')!.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        if (photo) URL.revokeObjectURL(photo);
        setPhotoBlob(blob);
        setPhoto(URL.createObjectURL(blob));
      },
      'image/jpeg',
      0.92,
    );
  }

  async function sharePhoto() {
    if (!photoBlob) return;
    const file = new File([photoBlob], 'camera-test.jpg', { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {});
    } else {
      window.open(photo!, '_blank');
    }
  }

  const aspect = info ? `${info.width} / ${info.height}` : '16 / 9';

  return (
    <div style={{ padding: 12, maxWidth: 900, margin: '0 auto', fontSize: 14 }}>
      <h2 style={{ fontSize: 18, margin: '4px 0 12px' }}>重ね撮りカメラ（試作）</h2>

      <section style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
        {spotError ? (
          <div style={{ color: '#b00' }}>スポットを読み込めません（{spotError}）。下で画像を選んでください。</div>
        ) : (
          <select
            value={spotId}
            onChange={(e) => {
              setSpotId(e.target.value);
              setImageIndex(0);
              setLocalImage(null);
            }}
          >
            <option value="">スポットを選ぶ（{spots.length} 件）</option>
            {spots.map((s) => (
              <option key={s.spot_id} value={s.spot_id}>
                {s.spot_name}（画像 {s.images.length}）
              </option>
            ))}
          </select>
        )}
        {spot && spot.images.length > 1 && !localImage && (
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
            {spot.images.map((src, i) => (
              <img
                key={src}
                src={src}
                onClick={() => setImageIndex(i)}
                style={{
                  height: 48,
                  border: i === imageIndex ? '2px solid #1976d2' : '2px solid transparent',
                }}
              />
            ))}
          </div>
        )}
        <label>
          手元の画像で試す：
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setLocalImage(URL.createObjectURL(f));
            }}
          />
        </label>
      </section>

      <div style={{ position: 'relative', width: '100%', aspectRatio: aspect, background: '#000' }}>
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          // 端末を回すと映像の縦横が入れ替わるので、枠の比率を合わせ直す
          onResize={(e) => {
            const v = e.currentTarget;
            setInfo((prev) => (prev ? { ...prev, width: v.videoWidth, height: v.videoHeight } : prev));
          }}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        />
        {overlaySrc && (
          <img
            src={overlaySrc}
            alt=""
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              opacity,
              pointerEvents: 'none',
            }}
          />
        )}
      </div>

      <section style={{ display: 'grid', gap: 8, marginTop: 12 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={startCamera}>カメラを開始</button>
          <button onClick={capture} disabled={!info}>
            撮影
          </button>
        </div>
        <label>
          透明度 {Math.round(opacity * 100)}%
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </label>
        {info?.zoom && (
          <label>
            ズーム {zoom.toFixed(1)}（{info.zoom.min}〜{info.zoom.max}）
            <input
              type="range"
              min={info.zoom.min}
              max={info.zoom.max}
              step={info.zoom.step || 0.1}
              value={zoom}
              onChange={(e) => applyZoom(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </label>
        )}
        {info && (
          <div style={{ color: '#666' }}>
            映像 {info.width}×{info.height}・ズーム{info.zoom ? 'あり' : 'なし'}
          </div>
        )}
        {cameraError && <div style={{ color: '#b00' }}>{cameraError}</div>}
      </section>

      {photo && (
        <section style={{ marginTop: 16 }}>
          <img src={photo} alt="撮影した写真" style={{ width: '100%' }} />
          <button onClick={sharePhoto} style={{ marginTop: 8 }}>
            共有・保存
          </button>
        </section>
      )}
    </div>
  );
}
