import { useEffect, useState } from 'react';
import { userApi } from '../services/api';
import type { CheckInHistory } from '../types';

// 統計と全件の一覧に使うので、まとめて全部もらう（既定は 50 件まで）
const ALL = 10000;

// 前に読んだ履歴。マイページと履歴のページを行き来したとき、待たずに出す
let cache: { userId: string; checkins: CheckInHistory[] } | null = null;

/**
 * サーバーの訪問履歴。前回の分があれば先に返し、裏で取り直す
 */
export function useVisitHistory(userId: string) {
  const cached = cache?.userId === userId ? cache.checkins : null;
  const [history, setHistory] = useState<CheckInHistory[]>(cached ?? []);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(cached ? 'ready' : 'loading');

  useEffect(() => {
    let cancelled = false;
    userApi.getHistory(userId, ALL)
      .then((data) => {
        cache = { userId, checkins: data.checkins };
        if (cancelled) return;
        setHistory(data.checkins);
        setStatus('ready');
      })
      .catch((error) => {
        console.error('履歴取得エラー:', error);
        if (!cancelled) setStatus((s) => (s === 'ready' ? s : 'error'));
      });
    return () => { cancelled = true; };
  }, [userId]);

  return { history, status };
}
