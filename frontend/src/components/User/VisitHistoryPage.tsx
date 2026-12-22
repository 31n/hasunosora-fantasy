import type { Spot, User } from '../../types';
import { useVisitHistory } from '../../hooks/useVisitHistory';
import VisitList, { useVisitItems } from './VisitList';
import { SubPageTitle } from './parts';

export default function VisitHistoryPage({ user, spots }: { user: User; spots: Spot[] }) {
  const { history, status } = useVisitHistory(user.user_id);
  const items = useVisitItems(history);

  return (
    <div className="mp">
      <SubPageTitle title="訪問の記録" />
      {status === 'error' && <p className="mp-note">訪問の記録を読み込めませんでした</p>}
      {status === 'ready' && items.length === 0 && <p className="mp-note">まだ訪問の記録がありません</p>}
      {items.length > 0 && <p className="mp-note" style={{ marginBottom: 16 }}>{items.length}件の訪問</p>}
      <VisitList items={items} spots={spots} from="/mypage/history" />
    </div>
  );
}
