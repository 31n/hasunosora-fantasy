// マイページと設定で共通の部品
import { useNavigate } from 'react-router-dom';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import '../../styles/mypage.css';

/** 別のページへ移る行 */
export function LinkRow({ to, label, value }: { to: string; label: string; value?: string }) {
  const navigate = useNavigate();
  return (
    <button className="mp-row" onClick={() => navigate(to)}>
      {label}
      {value && <span className="mp-row-value">{value}</span>}
      <ChevronRightIcon className="mp-row-arrow" style={{ fontSize: 20 }} aria-hidden="true" />
    </button>
  );
}

/** マイページの下のページの見出し */
export function SubPageTitle({ title }: { title: string }) {
  const navigate = useNavigate();
  return (
    <div className="mp-title">
      <button className="mp-link" onClick={() => navigate('/mypage')} style={{ gap: 0, marginLeft: -6 }}>
        <ChevronLeftIcon style={{ fontSize: 20 }} aria-hidden="true" />
        マイページ
      </button>
      <h1>{title}</h1>
    </div>
  );
}
