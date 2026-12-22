// 元の画像と撮った写真を 1 枚に並べた比較画像を作る。
// 元の画像は S3 にあるので、canvas に描いて書き出すには S3 の CORS の許可が要る。
// 許可がないと書き出しで失敗するので、呼び出し側は写真だけの共有に切り替える

function loadCorsImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('元の画像を読み込めません'));
    // CORS なしで読んだときのキャッシュを使わせないよう、URL を変える
    img.src = src + (src.includes('?') ? '&' : '?') + 'compare=1';
  });
}

function loadBlobImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('写真を読み込めません'));
    };
    img.src = url;
  });
}

/**
 * 横長なら上下、縦長なら左右に並べる。幅（または高さ）は写真に合わせ、最大 2048px
 */
export async function createCompareImage(sceneUrl: string, photo: Blob): Promise<Blob> {
  const [scene, shot] = await Promise.all([loadCorsImage(sceneUrl), loadBlobImage(photo)]);
  const wide = shot.naturalWidth >= shot.naturalHeight;
  const gap = 8;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  if (wide) {
    const w = Math.min(2048, shot.naturalWidth);
    const h = Math.round((w * shot.naturalHeight) / shot.naturalWidth);
    canvas.width = w;
    canvas.height = h * 2 + gap;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(scene, 0, 0, w, h);
    ctx.drawImage(shot, 0, h + gap, w, h);
  } else {
    const h = Math.min(2048, shot.naturalHeight);
    const w = Math.round((h * shot.naturalWidth) / shot.naturalHeight);
    canvas.width = w * 2 + gap;
    canvas.height = h;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(scene, 0, 0, w, h);
    ctx.drawImage(shot, w + gap, 0, w, h);
  }

  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('比較画像を作れません'))),
        'image/jpeg',
        0.9,
      );
    } catch (e) {
      // CORS の許可がないと、ここで SecurityError になる
      reject(e);
    }
  });
}

/**
 * 写真を共有シートで送る。共有できないブラウザでは新しいタブで開く
 */
export async function shareImage(blob: Blob, filename: string, text?: string): Promise<void> {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
    } catch (e) {
      // 共有シートを閉じただけなら何もしない
      if ((e as Error).name !== 'AbortError') throw e;
    }
  } else {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}
