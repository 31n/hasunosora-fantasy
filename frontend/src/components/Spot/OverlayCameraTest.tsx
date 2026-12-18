// 重ね撮りカメラの試作（/camera-test）。本番の画面からはリンクしない。
// スポットの画像を半透明でカメラの映像に重ね、構図を合わせて撮れるかを実機で確かめる。
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { masterApi } from '../../services/api';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import type { Spot } from '../../types';

type Zoom = { min: number; max: number; step: number };

// 縦横比 ratio（幅 / 高さ）の枠を、w×h の中に収まる最大の大きさにする
function fit(ratio: number, w: number, h: number) {
  return w / h > ratio ? { width: h * ratio, height: h } : { width: w, height: w / ratio };
}

export default function OverlayCameraTest() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [spots, setSpots] = useState<Spot[]>([]);
  const [spotError, setSpotError] = useState<string | null>(null);
  const [spotId, setSpotId] = useState('');
  const [imageIndex, setImageIndex] = useState(0);
  const [localImage, setLocalImage] = useState<string | null>(null);

  const [active, setActive] = useState(false);
  const [opacity, setOpacity] = useState(0.5);
  const [zoom, setZoom] = useState(1);
  const [zoomCaps, setZoomCaps] = useState<Zoom | null>(null);
  const [videoSize, setVideoSize] = useState<{ w: number; h: number } | null>(null);
  const [overlayRatio, setOverlayRatio] = useState<number | null>(null);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });
  const [landscape, setLandscape] = useState(() => window.innerWidth > window.innerHeight);
  const [cameraError, setCameraError] = useState<string | null>(null);
  // 背面の超広角などを選べるか試すため、カメラの一覧を出す（ラベルは許可のあとで取れる）
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);

  useBodyScrollLock(active);

  // スポットの読み込み。API を呼べなければ、手元の画像を選んで試せるようにする
  useEffect(() => {
    masterApi
      .getSpots()
      .then((res) => setSpots(res.spots.filter((s) => s.images?.length)))
      .catch((e) => setSpotError(String(e?.message ?? e)));
  }, []);

  useEffect(() => () => stopCamera(), []);

  useEffect(() => {
    const onResize = () => setLandscape(window.innerWidth > window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 撮影画面で、枠を置ける領域の大きさを測る
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const r = entry.contentRect;
      setStageSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const spot = spots.find((s) => s.spot_id === spotId);
  const overlaySrc = localImage ?? spot?.images[imageIndex] ?? null;

  // 枠の比率は重ねる画像に合わせる。画像がなければカメラの映像の比率
  const ratio =
    (overlaySrc && overlayRatio) || (videoSize ? videoSize.w / videoSize.h : 16 / 9);
  const frame = fit(ratio, stageSize.w, stageSize.h);

  async function startCamera(id: string = deviceId) {
    setCameraError(null);
    setActive(true);
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          ...(id ? { deviceId: { exact: id } } : { facingMode: { ideal: 'environment' } }),
          width: { ideal: 3840 },
          height: { ideal: 2160 },
        },
      });
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      setVideoSize({ w: video.videoWidth, h: video.videoHeight });

      const all = await navigator.mediaDevices.enumerateDevices();
      setDevices(all.filter((d) => d.kind === 'videoinput'));
      setDeviceId(stream.getVideoTracks()[0].getSettings().deviceId ?? id);

      const track = stream.getVideoTracks()[0];
      const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { zoom?: Zoom };
      setZoomCaps(caps.zoom ?? null);
      if (caps.zoom) setZoom(caps.zoom.min);
    } catch (e) {
      setCameraError(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  function close() {
    stopCamera();
    setActive(false);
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

  // 枠に見えている範囲（映像の中央を枠の比率で切り取った部分）だけを保存する。重ねた画像は入れない
  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const crop = fit(ratio, vw, vh);
    const sx = (vw - crop.width) / 2;
    const sy = (vh - crop.height) / 2;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(crop.width);
    canvas.height = Math.round(crop.height);
    canvas.getContext('2d')!.drawImage(video, sx, sy, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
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

  const sceneIsWide = ratio > 1;
  const sliderStyle = { width: '100%' };
  const labelStyle = { display: 'grid', gap: 2, fontSize: 12 } as const;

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
        {overlaySrc && <img src={overlaySrc} alt="" style={{ width: '100%', maxWidth: 360 }} />}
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
        <button onClick={() => startCamera()} style={{ padding: '10px 0', fontSize: 16 }}>
          カメラを開く
        </button>
      </section>

      {photo && (
        <section style={{ marginTop: 16 }}>
          <img src={photo} alt="撮影した写真" style={{ width: '100%' }} />
          <button onClick={sharePhoto} style={{ marginTop: 8 }}>
            共有・保存
          </button>
        </section>
      )}

      {/* 撮影画面。ヘッダーより上に全画面で出す。video を残すため、閉じている間も消さずに隠す */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 2000,
          background: '#000',
          color: '#fff',
          display: active ? 'flex' : 'none',
          flexDirection: landscape ? 'row' : 'column',
          padding:
            'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)',
        }}
      >
        <div
          ref={stageRef}
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          <div style={{ position: 'relative', width: frame.width, height: frame.height, overflow: 'hidden' }}>
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              // 端末を回すと映像の縦横が入れ替わる
              onResize={(e) => {
                const v = e.currentTarget;
                setVideoSize({ w: v.videoWidth, h: v.videoHeight });
              }}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
            />
            {overlaySrc && (
              <img
                src={overlaySrc}
                alt=""
                onLoad={(e) => {
                  const img = e.currentTarget;
                  setOverlayRatio(img.naturalWidth / img.naturalHeight);
                }}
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
            )}
          </div>
          {sceneIsWide && !landscape && (
            <div style={{ position: 'absolute', bottom: 8, left: 0, right: 0, textAlign: 'center', fontSize: 13 }}>
              横向きにすると大きく撮れます
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            padding: 12,
            width: landscape ? 200 : 'auto',
            justifyContent: 'center',
          }}
        >
          <label style={labelStyle}>
            透明度 {Math.round(opacity * 100)}%
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              style={sliderStyle}
            />
          </label>
          {devices.length > 1 && (
            <label style={labelStyle}>
              カメラ
              <select
                value={deviceId}
                onChange={(e) => {
                  setDeviceId(e.target.value);
                  startCamera(e.target.value);
                }}
              >
                {devices.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `カメラ ${i + 1}`}
                  </option>
                ))}
              </select>
            </label>
          )}
          {zoomCaps && (
            <label style={labelStyle}>
              ズーム {zoom.toFixed(1)}（{zoomCaps.min}〜{zoomCaps.max}）
              <input
                type="range"
                min={zoomCaps.min}
                max={zoomCaps.max}
                step={zoomCaps.step || 0.1}
                value={zoom}
                onChange={(e) => applyZoom(Number(e.target.value))}
                style={sliderStyle}
              />
            </label>
          )}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <button onClick={close} style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
              閉じる
            </button>
            <button
              onClick={capture}
              aria-label="撮影"
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                border: '4px solid #fff',
                background: 'rgba(255,255,255,0.3)',
              }}
            />
            {photo ? (
              <img src={photo} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6 }} />
            ) : (
              <span style={{ width: 48 }} />
            )}
          </div>
          <div style={{ fontSize: 11, opacity: 0.7 }}>
            {videoSize ? `映像 ${videoSize.w}×${videoSize.h}` : '映像 —'}・ズーム{zoomCaps ? 'あり' : 'なし'}
          </div>
          {cameraError && <div style={{ color: '#f88', fontSize: 12 }}>{cameraError}</div>}
        </div>
      </div>
    </div>
  );
}
