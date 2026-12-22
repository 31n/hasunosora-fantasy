import { useEffect } from 'react';
import { userApi } from '../services/api';
import type { QuizType, User } from '../types';

/**
 * クイズタイプが未選択なら、表示順がいちばん後ろのものを選んでおく
 */
export function useDefaultQuizType(user: User, setUser: (user: User) => void, quizTypes: QuizType[]) {
  useEffect(() => {
    if (user.selected_quiz_type) return;
    const last = quizTypes.filter((qt) => qt.is_active).sort((a, b) => b.display_order - a.display_order)[0];
    if (!last) return;
    userApi.setSelectedQuizType(user.user_id, last.quiz_type_id)
      .then(setUser)
      .catch((e) => console.error('クイズタイプの初期設定エラー:', e));
  }, [quizTypes]);
}
