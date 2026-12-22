// 期間を選んで、訪問した場所のマップ画像を作る
import { useEffect, useMemo, useState } from 'react';
import type { Spot, User } from '../../types';
import { useVisitHistory } from '../../hooks/useVisitHistory';
import { usePilgrimagePhotos } from '../../hooks/usePilgrimagePhotos';
import { createVisitMap } from '../../utils/visitMap';
import { MAX_MAP_PHOTOS } from '../../utils/visitMapPhotos';
import { jstDaysAgo, toJstDate } from '../../utils/jstDate';
import { shareImage } from '../../utils/compareImage';
import { toast } from '../../utils/toast';
import { SubPageTitle } from './parts';

export default function VisitMapPage({ user, spots }: { user: User; spots: Spot[] }) {
  const { history, status } = useVisitHistory(user.user_id);
  const { photos } = usePilgrimagePhotos();
  const [from, setFrom] = useState(() => jstDaysAgo(6));
  const [to, setTo] = useState(() => jstDaysAgo(0));
  // 人や車が写っていることがあるので、写真は選んだときだけ入れる
  const [includePhotos, setIncludePhotos] = useState(false);
  const [creating, setCreating] = useState(false);
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);

  const visits = useMemo(
    () => history
      .filter((h) => { const d = toJstDate(h.checked_in_at); return d >= from && d <= to; })
      .sort((a, b) => a.checked_in_at.localeCompare(b.checked_in_at)),
    [history, from, to],
  );
  const spotCount = new Set(visits.map((v) => v.spot_id)).size;

  // 載せられる写真：期間中に訪問したスポットで、期間中に撮ったもの。1 スポット 1 枚（最新）
  const mapPhotos = useMemo(() => {
    const located = new Set(spots.map((s) => s.spot_id));
    const visited = new Set(visits.map((v) => v.spot_id));
    const used = new Set<string>();
    return photos.filter((p) => { // photos は新しい順
      const d = toJstDate(p.taken_at);
      if (d < from || d > to || !visited.has(p.spot_id) || !located.has(p.spot_id) || used.has(p.spot_id)) return false;
      used.add(p.spot_id);
      return true;
    }).slice(0, MAX_MAP_PHOTOS);
  }, [photos, visits, spots, from, to]);

  // 条件を変えたら、前に作った画像は消す
  useEffect(() => setImage(null), [from, to, includePhotos]);
  useEffect(() => () => {
    if (image) URL.revokeObjectURL(image.url);
  }, [image]);

  const create = async () => {
    setCreating(true);
    try {
      const blob = await createVisitMap({ visits, spots, from, to, photos: includePhotos ? mapPhotos : [] });
      if (blob) setImage({ blob, url: URL.createObjectURL(blob) });
      else toast.warning('地図に表示できるスポットがありません');
    } catch (e) {
      console.error('マップ生成エラー:', e);
      toast.error('画像を作れませんでした。しばらく時間をおいて再試行してください');
    } finally {
      setCreating(false);
    }
  };

  const share = () => {
    if (!image) return;
    shareImage(image.blob, `hasunosora-map-${from}-to-${to}.png`, `${from}〜${to}の巡礼記録（${spotCount}スポット）`)
      .catch(() => toast.error('共有できませんでした'));
  };

  return (
    <div className="mp">
      <section className="mp-section">
        <SubPageTitle title="マップ画像" />
        <div className="mp-pad">
          <div className="mp-inline">
            <input className="mp-input" type="date" aria-label="開始日" value={from} max={to} disabled={creating}
              onChange={(e) => e.target.value && setFrom(e.target.value)} />
            〜
            <input className="mp-input" type="date" aria-label="終了日" value={to} min={from} disabled={creating}
              onChange={(e) => e.target.value && setTo(e.target.value)} />
          </div>
          <p className="mp-note" style={{ margin: '8px 0' }}>
            {status === 'loading' ? '読み込み中'
              : status === 'error' ? '訪問の記録を読み込めませんでした'
              : visits.length === 0 ? 'この期間の訪問はありません'
              : `${spotCount}スポット、${visits.length}回の訪問`}
            {spotCount > 79 && '（ピンは79か所まで）'}
          </p>
          {mapPhotos.length > 0 && (
            <label className="mp-check" style={{ marginBottom: 8 }}>
              <input type="checkbox" checked={includePhotos} disabled={creating}
                onChange={(e) => setIncludePhotos(e.target.checked)} />
              <span>巡礼フォトを入れる（{mapPhotos.length}枚）</span>
            </label>
          )}
          {image ? (
            <>
              <img src={image.url} alt="作ったマップ画像" style={{ display: 'block', width: '100%', marginBottom: 12 }} />
              <button className="mp-button" onClick={share}>共有・保存</button>
            </>
          ) : (
            <button className="mp-button" onClick={create} disabled={creating || visits.length === 0}>
              {creating ? '作成中' : '画像を作る'}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
