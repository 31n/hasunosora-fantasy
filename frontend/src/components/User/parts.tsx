// マイページと設定で共通の部品
import { useNavigate } from 'react-router-dom';
import BackButton from '../Common/BackButton';
import '../../styles/mypage.css';

/** マイページの下のページの見出し */
export function SubPageTitle({ title }: { title: string }) {
  const navigate = useNavigate();
  return (
    <div className="mp-title">
      <BackButton label="マイページに戻る" onClick={() => navigate('/mypage')} />
      <h1>{title}</h1>
    </div>
  );
}
