// サーバーの日時はタイムゾーンなしの UTC で届くので、そろえてから日本時間に直す
const toJst = (utcStr: string) => {
  const normalized = /Z|[+-]\d{2}:?\d{2}$/.test(utcStr) ? utcStr : utcStr + 'Z';
  return new Date(new Date(normalized).getTime() + 9 * 3600000).toISOString();
};

/** 日本時間の日付（YYYY-MM-DD） */
export const toJstDate = (utcStr: string) => toJst(utcStr).slice(0, 10);

/** 日本時間の時刻（HH:mm） */
export const toJstTime = (utcStr: string) => toJst(utcStr).slice(11, 16);

/** 今日から days 日前の、日本時間の日付（YYYY-MM-DD） */
export const jstDaysAgo = (days: number) => toJstDate(new Date(Date.now() - days * 86400000).toISOString());

/** 見出し用の日付。今年なら「12月20日(日)」、違う年なら「2025年12月20日(土)」 */
export function formatDateHeading(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  const dow = '日月火水木金土'[new Date(y, m - 1, d).getDay()];
  const year = date.slice(0, 4) === jstDaysAgo(0).slice(0, 4) ? '' : `${y}年`;
  return `${year}${m}月${d}日(${dow})`;
}
