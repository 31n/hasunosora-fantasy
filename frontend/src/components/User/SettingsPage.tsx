// 設定。地図とクイズ・アカウント・その他
import { useState, type FormEvent } from 'react';
import type { Announcement, Area, QuizType, User } from '../../types';
import { storage } from '../../services/storage';
import { userApi } from '../../services/api';
import { useDefaultQuizType } from '../../hooks/useDefaultQuizType';
import { toast } from '../../utils/toast';
import MyMapsSection from './MyMapsSection';
import { SubPageTitle } from './parts';

interface SettingsPageProps {
  user: User;
  setUser: (user: User) => void;
  areas: Area[];
  quizTypes: QuizType[];
  announcements: Announcement[];
  onShowAnnouncements: (announcements: Announcement[]) => void;
  onReload: () => void;
  reloading: boolean;
}

const RETRY = 'しばらく時間をおいてから再試行してください。';

// 期間限定エリアの、名前の下に出す説明
function campaignNote(area: Area) {
  const today = new Date().toISOString().slice(0, 10);
  const state = area.end_date && area.end_date < today ? '終了' : area.start_date && area.start_date > today ? '公開前' : '開催中';
  const period = area.start_date || area.end_date ? ` ${area.start_date ?? '未定'}〜${area.end_date ?? '未定'}` : '';
  return state + period;
}

export default function SettingsPage({
  user, setUser, areas, quizTypes, announcements, onShowAnnouncements, onReload, reloading,
}: SettingsPageProps) {
  const [busy, setBusy] = useState(false);
  const [nickname, setNickname] = useState('');
  const [areaCode, setAreaCode] = useState('');
  const [showUserId, setShowUserId] = useState(false);
  useDefaultQuizType(user, setUser, quizTypes);

  const visibleAreas = areas
    .filter((a) => a.is_active && (!a.is_restricted || user.unlocked_areas?.includes(a.area_id)))
    .sort((a, b) => a.display_order - b.display_order);
  const activeQuizTypes = quizTypes.filter((qt) => qt.is_active).sort((a, b) => a.display_order - b.display_order);
  const quizType = quizTypes.find((qt) => qt.quiz_type_id === user.selected_quiz_type);

  // 通信中はほかの操作を止める。errors はエラーコードごとの文言
  const run = async (action: () => Promise<void>, fallback: string, errors: Record<string, string> = {}) => {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      const code = Object.keys(errors).find((c) => message.includes(c));
      if (code) toast.warning(errors[code]);
      else toast.error(`${fallback}${RETRY}`);
    } finally {
      setBusy(false);
    }
  };

  const changeArea = (areaId: string, checked: boolean) => run(async () => {
    const current = user.selected_areas || [];
    const next = checked ? [...current, areaId] : current.filter((id) => id !== areaId);
    setUser(await userApi.setSelectedAreas(user.user_id, next));
  }, 'エリアの変更に失敗しました。');

  const changeQuizType = (id: string) => run(async () => {
    setUser(await userApi.setSelectedQuizType(user.user_id, id || null));
  }, 'クイズタイプの変更に失敗しました。');

  const unlockArea = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const result = await userApi.unlockArea(user.user_id, areaCode.trim());
      setUser(result.user);
      setAreaCode('');
      toast.success(`${result.unlocked_area}を解放しました`);
    }, 'エリアを解放できませんでした。', {
      INVALID_AREA_CODE: 'エリアコードが違います',
      AREA_ALREADY_UNLOCKED: 'このエリアはすでに解放済みです',
    });
  };

  const saveNickname = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      setUser(await userApi.setNickname(user.user_id, nickname.trim()));
      toast.success('ニックネームを設定しました');
    }, 'ニックネームの設定に失敗しました。', {
      NICKNAME_ALREADY_SET: 'ニックネームは既に設定済みです',
    });
  };

  const copyUserId = () => {
    navigator.clipboard.writeText(user.user_id)
      .then(() => toast.success('ユーザーIDをコピーしました'))
      .catch(() => toast.error('コピーできませんでした'));
  };

  const logout = () => {
    if (!confirm('ログアウトしますか？')) return;
    storage.clearUserId();
    window.location.href = '/login';
  };

  return (
    <div className="mp">
      <SubPageTitle title="設定" />

      <section className="mp-section">
        <div className="mp-head"><h2>地図とクイズ</h2></div>
        <div className="mp-card">
          <div className="mp-field">
            <h3>表示エリア</h3>
            <p className="mp-note">選んだエリアのスポットだけを地図に出します。何も選ばなければすべて出ます。</p>
            {visibleAreas.map((area) => (
              <div key={area.area_id}>
                <label className="mp-check">
                  <input
                    type="checkbox"
                    checked={(user.selected_areas || []).includes(area.area_id)}
                    onChange={(e) => changeArea(area.area_id, e.target.checked)}
                    disabled={busy}
                  />
                  <span>
                    {area.area_name}
                    {area.area_type === 'campaign' && (
                      <span className="mp-note" style={{ display: 'block' }}>
                        {campaignNote(area)}
                        {area.description && <><br />{area.description}</>}
                      </span>
                    )}
                  </span>
                </label>
                {area.area_type === 'campaign' && area.external_url && (
                  <a href={area.external_url} target="_blank" rel="noopener noreferrer"
                    className="mp-link" style={{ marginLeft: 28, paddingTop: 0 }}>
                    公式ページ
                  </a>
                )}
              </div>
            ))}
          </div>

          <form className="mp-field" onSubmit={unlockArea}>
            <h3><label htmlFor="area-code">隠しエリアの解放</label></h3>
            <p className="mp-note">解放したエリアは、上の表示エリアに加わります。</p>
            <div className="mp-inline">
              <input id="area-code" className="mp-input" value={areaCode} placeholder="エリアコード"
                autoComplete="off" autoCapitalize="none" onChange={(e) => setAreaCode(e.target.value)} />
              <button className="mp-button" disabled={busy || !areaCode.trim()}>解放</button>
            </div>
          </form>

          {activeQuizTypes.length > 0 && (
            <div className="mp-field">
              <h3 style={{ marginBottom: 8 }}><label htmlFor="quiz-type">クイズタイプ</label></h3>
              <select id="quiz-type" className="mp-input" value={user.selected_quiz_type || ''} disabled={busy}
                onChange={(e) => changeQuizType(e.target.value)}>
                {activeQuizTypes.map((qt) => <option key={qt.quiz_type_id} value={qt.quiz_type_id}>{qt.name}</option>)}
              </select>
              {quizType?.description && <p className="mp-note" style={{ marginTop: 6 }}>{quizType.description}</p>}
            </div>
          )}

          <MyMapsSection />
        </div>
      </section>

      <section className="mp-section">
        <div className="mp-head"><h2>アカウント</h2></div>
        <div className="mp-card">
          {user.nickname ? (
            <div className="mp-field mp-inline">
              <h3>ニックネーム</h3>
              <span style={{ marginLeft: 'auto', overflowWrap: 'anywhere' }}>{user.nickname}</span>
            </div>
          ) : (
            <form className="mp-field" onSubmit={saveNickname}>
              <h3><label htmlFor="nickname">ニックネーム</label></h3>
              <p className="mp-note">あとから変更できません。</p>
              <div className="mp-inline">
                <input id="nickname" className="mp-input" value={nickname} maxLength={20}
                  onChange={(e) => setNickname(e.target.value)} />
                <button className="mp-button" disabled={busy || !nickname.trim()}>決定</button>
              </div>
            </form>
          )}
          <div className="mp-field">
            <h3>ユーザーID</h3>
            <p className="mp-note">ログインに使います。なくすと元に戻せないので、控えておいてください。</p>
            <div className="mp-inline" style={{ gap: 16 }}>
              <code style={{ fontSize: 16, marginRight: 'auto' }}>{showUserId ? user.user_id : '•••••••••'}</code>
              <button className="mp-link" onClick={() => setShowUserId(!showUserId)}>{showUserId ? '隠す' : '表示'}</button>
              <button className="mp-link" onClick={copyUserId}>コピー</button>
            </div>
          </div>
          <button className="mp-field mp-action mp-danger" onClick={logout}>ログアウト</button>
        </div>
      </section>

      <section className="mp-section">
        <div className="mp-head"><h2>その他</h2></div>
        <div className="mp-card">
          <button className="mp-field mp-action" onClick={() => onShowAnnouncements(announcements)} disabled={announcements.length === 0}>
            お知らせ
            <span className="mp-note">{announcements.length > 0 ? `${announcements.length}件` : 'なし'}</span>
          </button>
          <button className="mp-field mp-action" onClick={onReload} disabled={reloading}>
            {reloading ? '更新中' : 'データを再読み込み'}
          </button>
        </div>
      </section>
    </div>
  );
}
