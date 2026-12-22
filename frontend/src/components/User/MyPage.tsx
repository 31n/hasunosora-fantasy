// マイページ。統計・写真・訪問の記録を見る。設定は SettingsPage
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import type { Area, QuizType, Spot, User } from '../../types';
import { useDefaultQuizType } from '../../hooks/useDefaultQuizType';
import { usePilgrimagePhotos } from '../../hooks/usePilgrimagePhotos';
import { useVisitHistory } from '../../hooks/useVisitHistory';
import AlbumGrid from '../Photo/AlbumGrid';
import VisitList, { useVisitItems } from './VisitList';
import { LinkRow } from './parts';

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
      <section className="mp-section">
        <div className="mp-title is-top">
          <h1>{user.nickname || 'マイページ'}</h1>
          <button className="mp-link" onClick={() => navigate('/settings')}>
            <SettingsOutlinedIcon style={{ fontSize: 20 }} aria-hidden="true" />
            設定
          </button>
        </div>
      </section>

      <section className="mp-section">
        <div className="mp-head">
          <h2>統計</h2>
          <select value={statArea} onChange={(e) => setStatArea(e.target.value)} aria-label="統計のエリア">
            <option value="all">全エリア</option>
            {areas.filter((a) => a.is_active).sort((a, b) => a.display_order - b.display_order).map((a) => (
              <option key={a.area_id} value={a.area_id}>{a.area_name}</option>
            ))}
          </select>
        </div>
        <dl className="mp-stats">
          {stats.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>{status === 'ready' ? s.value.toLocaleString() : '-'}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mp-section">
        <div className="mp-head"><h2>巡礼フォト</h2></div>
        {photos.length > 0 ? (
          <>
            <AlbumGrid photos={photos} limit={RECENT_PHOTOS} from="/mypage" />
            <LinkRow to="/mypage/photos" label="すべて見る" value={`${photos.length}枚`} />
          </>
        ) : photosLoaded && (
          <p className="mp-note mp-pad">スポットの「重ねて撮る」で撮った写真が、ここに並びます</p>
        )}
      </section>

      <section className="mp-section">
        <div className="mp-head" style={{ paddingBottom: 0 }}><h2>最近の訪問</h2></div>
        {visits.length === 0 && status !== 'loading' && (
          <p className="mp-note mp-pad" style={{ paddingTop: 10 }}>
            {status === 'error' ? '訪問の記録を読み込めませんでした' : 'まだ訪問の記録がありません'}
          </p>
        )}
        <VisitList items={visits.slice(0, RECENT_VISITS)} from="/mypage" />
        {visits.length > RECENT_VISITS && (
          <LinkRow to="/mypage/history" label="すべて見る" value={`${visits.length}件`} />
        )}
        {history.length > 0 && <LinkRow to="/mypage/map" label="マップ画像を作る" />}
      </section>
    </div>
  );
}
