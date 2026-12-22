// 訪問の記録を、日付ごとに新しい順で並べる
import { Fragment, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CheckInHistory, Spot } from '../../types';
import { loadMyMapCheckins, type MyMapCheckin } from '../../utils/myMaps';
import { formatDateHeading, toJstDate, toJstTime } from '../../utils/jstDate';

export type VisitItem = CheckInHistory & { myMap?: MyMapCheckin };

/**
 * サーバーの訪問履歴に、この端末だけにあるマイマップのチェックインを混ぜる
 * （統計やマップ画像には入れない）
 */
export function useVisitItems(history: CheckInHistory[]): VisitItem[] {
  return useMemo(() => {
    const items: VisitItem[] = [
      ...history,
      ...loadMyMapCheckins().map((c) => ({
        spot_id: '',
        spot_name: c.name,
        checked_in_at: c.checked_in_at,
        quiz_answered: false,
        quiz_correct: false,
        score_earned: 0,
        myMap: c,
      })),
    ];
    const time = (v: VisitItem) => `${toJstDate(v.checked_in_at)} ${toJstTime(v.checked_in_at)}`;
    return items.sort((a, b) => time(b).localeCompare(time(a)));
  }, [history]);
}

interface VisitListProps {
  items: VisitItem[];
  spots: Spot[];
  // スポットの詳細から戻る先
  from: string;
}

export default function VisitList({ items, spots, from }: VisitListProps) {
  const navigate = useNavigate();
  const images = useMemo(() => new Map(spots.map((s) => [s.spot_id, s.images[0]])), [spots]);

  return (
    <div className="mp-visits">
      {items.map((item, i) => {
        const date = toJstDate(item.checked_in_at);
        const isFirstOfDay = i === 0 || toJstDate(items[i - 1].checked_in_at) !== date;
        const image = images.get(item.spot_id);
        return (
          <Fragment key={i}>
            {isFirstOfDay && <h3 className="mp-date">{formatDateHeading(date)}</h3>}
            <button
              className="mp-card mp-tap"
              onClick={() => item.myMap
                ? navigate(`/?mymap=${encodeURIComponent(item.myMap.mid)}`)
                : navigate(`/spots/${item.spot_id}`, { state: { from } })}
            >
              {image && <img src={image} alt="" loading="lazy" className="mp-visit-image" />}
              <span className="mp-visit-body">
                <span className="mp-visit-name">{item.spot_name}</span>
                <span className="mp-note">
                  {toJstTime(item.checked_in_at)}
                  {item.quiz_answered && `　クイズ${item.quiz_correct ? `正解 +${item.score_earned}点` : '不正解'}`}
                  {item.myMap && `　マイマップ${item.myMap.mapName && `：${item.myMap.mapName}`}`}
                </span>
              </span>
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}
