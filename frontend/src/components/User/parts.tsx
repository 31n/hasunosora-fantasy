// マイページと設定で共通の部品
import { useNavigate } from 'react-router-dom';
import '../../styles/mypage.css';

/** マイページの下のページの見出し */
export function SubPageTitle({ title }: { title: string }) {
  const navigate = useNavigate();
  return (
    <div className="mp-title">
      <button className="mp-button-outline" onClick={() => navigate('/mypage')} style={{ marginBottom: 16 }}>
        ← マイページに戻る
      </button>
      <h1>{title}</h1>
    </div>
  );
}
