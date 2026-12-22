// 訪問の記録を、日付ごとに新しい順で並べる
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CheckInHistory } from '../../types';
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

// from：スポットの詳細から戻る先
export default function VisitList({ items, from }: { items: VisitItem[]; from: string }) {
  const navigate = useNavigate();

  const days: { date: string; items: VisitItem[] }[] = [];
  for (const item of items) {
    const date = toJstDate(item.checked_in_at);
    if (days[days.length - 1]?.date !== date) days.push({ date, items: [] });
    days[days.length - 1].items.push(item);
  }

  return (
    <div style={{ paddingBottom: 8 }}>
      {days.map((day) => (
        <div key={day.date}>
          <h3 className="mp-date">{formatDateHeading(day.date)}</h3>
          {day.items.map((item, i) => (
            <button
              key={i}
              className="mp-visit"
              onClick={() => item.myMap
                ? navigate(`/?mymap=${encodeURIComponent(item.myMap.mid)}`)
                : navigate(`/spots/${item.spot_id}`, { state: { from } })}
            >
              <time>{toJstTime(item.checked_in_at)}</time>
              <span className="mp-visit-name">
                {item.spot_name}
                {item.myMap && <small>マイマップ{item.myMap.mapName && `：${item.myMap.mapName}`}</small>}
              </span>
              {item.quiz_answered && (
                <span className="mp-visit-result">
                  {item.quiz_correct ? `正解 +${item.score_earned}点` : '不正解'}
                </span>
              )}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
