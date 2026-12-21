import { useEffect, useState } from 'react';
import { photoStore, PHOTOS_CHANGED_EVENT, type PilgrimagePhoto } from '../services/photoStore';

export interface PhotoWithUrl extends PilgrimagePhoto {
  url: string;
}

/**
 * 保存した重ね撮りの写真を、表示用の URL 付きで読む。spotId を渡すとそのスポットの分だけ。
 * 保存・削除があると読み直す
 */
export function usePilgrimagePhotos(spotId?: string) {
  const [photos, setPhotos] = useState<PhotoWithUrl[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let urls: string[] = [];
    let cancelled = false;

    const load = async () => {
      try {
        const list = spotId ? await photoStore.listBySpot(spotId) : await photoStore.list();
        if (cancelled) return;
        urls.forEach(URL.revokeObjectURL);
        const withUrls = list.map((p) => ({ ...p, url: URL.createObjectURL(p.blob) }));
        urls = withUrls.map((p) => p.url);
        setPhotos(withUrls);
      } catch (e) {
        console.error('写真の読み込みエラー:', e);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    };

    load();
    window.addEventListener(PHOTOS_CHANGED_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(PHOTOS_CHANGED_EVENT, load);
      urls.forEach(URL.revokeObjectURL);
    };
  }, [spotId]);

  return { photos, loaded };
}
