import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import MapIcon from '@mui/icons-material/Map';
import {
  extractMyMapId,
  fetchMyMap,
  loadMyMapEntries,
  saveMyMapEntries,
  type MyMapEntry,
} from '../../utils/myMaps';

// 設定に置く、Google マイマップの登録と表示切り替え。
// 一覧はこの端末の localStorage にだけ保存し、地図画面がそれを読んで重ねる
export default function MyMapsSection() {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<MyMapEntry[]>(loadMyMapEntries);
  const [url, setUrl] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (next: MyMapEntry[]) => {
    setEntries(next);
    saveMyMapEntries(next);
  };

  const handleAdd = async () => {
    if (adding) return;
    const mid = extractMyMapId(url);
    if (!mid) {
      setError('マイマップの URL を確認してください（「mid=」を含む URL が必要です）');
      return;
    }
    if (entries.some((e) => e.mid === mid)) {
      setError('この地図は追加済みです');
      return;
    }
    setAdding(true);
    setError(null);
    try {
      const result = await fetchMyMap(mid);
      update([...entries, { mid, name: result.name, visible: true }]);
      setUrl('');
    } catch (e) {
      console.error('マイマップの読み込みエラー:', e);
      setError('読み込めませんでした。マイマップの共有が「リンクを知っている全員」になっているか確認してください');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="mp-field">
      <h3><label htmlFor="mymap-url">Google マイマップ</label></h3>
      <p className="mp-note">リンクで共有されているマイマップを地図に重ねます。登録はこの端末にだけ残ります。</p>

      {entries.map((entry) => (
        <div key={entry.mid} className="mp-inline" style={{ gap: 0 }}>
          <label className="mp-check" style={{ flex: 1, minWidth: 0 }}>
            <input
              type="checkbox"
              checked={entry.visible}
              onChange={() => update(entries.map((e) => (e.mid === entry.mid ? { ...e, visible: !e.visible } : e)))}
              aria-label={`${entry.name}を地図に表示`}
            />
            <span>{entry.name || 'マイマップ'}</span>
          </label>
          {entry.visible && (
            <button
              onClick={() => navigate(`/?mymap=${encodeURIComponent(entry.mid)}`)}
              className="mp-icon-button"
              aria-label={`${entry.name}を地図で見る`}
            >
              <MapIcon style={{ fontSize: '20px' }} />
            </button>
          )}
          <button
            onClick={() => update(entries.filter((e) => e.mid !== entry.mid))}
            className="mp-icon-button"
            aria-label={`${entry.name}を削除`}
          >
            <DeleteOutlineIcon style={{ fontSize: '20px' }} />
          </button>
        </div>
      ))}

      <form className="mp-inline" onSubmit={(e) => { e.preventDefault(); handleAdd(); }}>
        <input
          id="mymap-url"
          className="mp-input"
          type="text"
          inputMode="url"
          autoCapitalize="none"
          value={url}
          onChange={(e) => { setUrl(e.target.value); setError(null); }}
          placeholder="マイマップの URL"
        />
        <button className="mp-button" disabled={adding || !url.trim()}>{adding ? '確認中' : '追加'}</button>
      </form>
      {error && <div role="alert" className="mp-error">{error}</div>}
    </div>
  );
}
