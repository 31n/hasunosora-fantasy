import type { User } from '../../types';
import { useVisitHistory } from '../../hooks/useVisitHistory';
import VisitList, { useVisitItems } from './VisitList';
import { SubPageTitle } from './parts';

export default function VisitHistoryPage({ user }: { user: User }) {
  const { history, status } = useVisitHistory(user.user_id);
  const items = useVisitItems(history);

  return (
    <div className="mp">
      <section className="mp-section">
        <SubPageTitle title="訪問の記録" />
        {status === 'error' && <p className="mp-note mp-pad">訪問の記録を読み込めませんでした</p>}
        {status === 'ready' && items.length === 0 && <p className="mp-note mp-pad">まだ訪問の記録がありません</p>}
        <VisitList items={items} from="/mypage/history" />
      </section>
    </div>
  );
}
