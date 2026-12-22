// マイページ。統計・写真・訪問の記録を見る。設定は SettingsPage
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Area, QuizType, Spot, User } from '../../types';
import { useDefaultQuizType } from '../../hooks/useDefaultQuizType';
import { usePilgrimagePhotos } from '../../hooks/usePilgrimagePhotos';
import { useVisitHistory } from '../../hooks/useVisitHistory';
import AlbumGrid from '../Photo/AlbumGrid';
import VisitList, { useVisitItems } from './VisitList';
import '../../styles/mypage.css';

const RECENT_PHOTOS = 6;
const RECENT_VISITS = 5;

interface MyPageProps {
  user: User;
  setUser: (user: User) => void;
  spots: Spot[];
  areas: Area[];
  quizTypes: QuizType[];
}

export default function MyPage({ user, setUser, spots, areas, quizTypes }: MyPageProps) {
  const navigate = useNavigate();
  const { history, status } = useVisitHistory(user.user_id);
  const visits = useVisitItems(history);
  const { photos, loaded: photosLoaded } = usePilgrimagePhotos();
  const [statArea, setStatArea] = useState('all');
  useDefaultQuizType(user, setUser, quizTypes);

  const stats = useMemo(() => {
    const inArea = new Set(spots.filter((s) => s.areas?.includes(statArea)).map((s) => s.spot_id));
    const list = statArea === 'all' ? history : history.filter((h) => inArea.has(h.spot_id));
    return [
      { label: '得点', value: list.reduce((sum, h) => sum + h.score_earned, 0) },
      { label: 'スポット', value: new Set(list.map((h) => h.spot_id)).size },
      { label: '訪問', value: list.length },
      { label: 'クイズ正解', value: list.filter((h) => h.quiz_correct).length },
    ];
  }, [history, spots, statArea]);

  return (
    <div className="mp">
      <div className="mp-title is-top">
        <div style={{ minWidth: 0 }}>
          <h1>マイページ</h1>
          {user.nickname && <p className="mp-note" style={{ overflowWrap: 'anywhere' }}>{user.nickname}</p>}
        </div>
        <button className="mp-button-outline" onClick={() => navigate('/settings')}>設定</button>
      </div>

      <section className="mp-section">
        <div className="mp-head">
          <h2>統計</h2>
          <select className="mp-input" value={statArea} onChange={(e) => setStatArea(e.target.value)} aria-label="統計のエリア">
            <option value="all">全エリア</option>
            {areas.filter((a) => a.is_active).sort((a, b) => a.display_order - b.display_order).map((a) => (
              <option key={a.area_id} value={a.area_id}>{a.area_name}</option>
            ))}
          </select>
        </div>
        <dl className="mp-card mp-stats">
          {stats.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>{status === 'ready' ? s.value.toLocaleString() : '-'}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mp-section">
        <div className="mp-head">
          <h2>巡礼フォト</h2>
          {photos.length > 0 && (
            <button className="mp-link" onClick={() => navigate('/mypage/photos')}>すべて見る（{photos.length}枚）</button>
          )}
        </div>
        <div className="mp-card">
          {photos.length > 0
            ? <AlbumGrid photos={photos} limit={RECENT_PHOTOS} from="/mypage" />
            : photosLoaded && <p className="mp-note">スポットの「重ねて撮る」で撮った写真が、ここに並びます</p>}
        </div>
      </section>

      <section className="mp-section">
        <div className="mp-head">
          <h2>最近の訪問</h2>
          {visits.length > RECENT_VISITS && (
            <button className="mp-link" onClick={() => navigate('/mypage/history')}>すべて見る（{visits.length}件）</button>
          )}
        </div>
        {visits.length === 0 && status !== 'loading' && (
          <p className="mp-note">{status === 'error' ? '訪問の記録を読み込めませんでした' : 'まだ訪問の記録がありません'}</p>
        )}
        <VisitList items={visits.slice(0, RECENT_VISITS)} spots={spots} from="/mypage" />
      </section>

      {history.length > 0 && (
        <button className="mp-card mp-tap" onClick={() => navigate('/mypage/map')}>マップ画像を作る</button>
      )}
    </div>
  );
}
