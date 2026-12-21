// 重ね撮りで撮った写真の保存先。サーバーには送らず、この端末の IndexedDB にだけ置く。
// マスタデータの DB（spot-checkin-db）とは分ける。あちらは取り直しで中身を消すことがあるため
import { openDB, DBSchema, IDBPDatabase } from 'idb';

export interface PilgrimagePhoto {
  id: string;
  spot_id: string;
  spot_name: string;
  // 重ねた元の画像。見比べるときと、比較画像を作るときに使う
  scene_url: string;
  taken_at: string; // ISO 8601
  width: number;
  height: number;
  blob: Blob;
}

interface PhotoDB extends DBSchema {
  photos: {
    key: string;
    value: PilgrimagePhoto;
    indexes: { by_spot: string; by_taken_at: string };
  };
}

const DB_NAME = 'pilgrimage-photos';
const DB_VERSION = 1;
// 保存・削除のたびに出す。アルバムやスポットの写真の一覧が読み直す
export const PHOTOS_CHANGED_EVENT = 'pilgrimage-photos-changed';

let dbPromise: Promise<IDBPDatabase<PhotoDB>> | null = null;

function getDB() {
  dbPromise ??= openDB<PhotoDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      const store = db.createObjectStore('photos', { keyPath: 'id' });
      store.createIndex('by_spot', 'spot_id');
      store.createIndex('by_taken_at', 'taken_at');
    },
  });
  return dbPromise;
}

function notifyChanged() {
  window.dispatchEvent(new Event(PHOTOS_CHANGED_EVENT));
}

export const photoStore = {
  async add(photo: Omit<PilgrimagePhoto, 'id'>): Promise<PilgrimagePhoto> {
    const saved = { ...photo, id: crypto.randomUUID() };
    const db = await getDB();
    await db.put('photos', saved);
    // ブラウザが容量不足のときに消さないよう頼む（Safari は許可されないことが多いが害はない）
    navigator.storage?.persist?.().catch(() => {});
    notifyChanged();
    return saved;
  },

  // 新しい順
  async list(): Promise<PilgrimagePhoto[]> {
    const db = await getDB();
    const all = await db.getAllFromIndex('photos', 'by_taken_at');
    return all.reverse();
  },

  async listBySpot(spotId: string): Promise<PilgrimagePhoto[]> {
    const db = await getDB();
    const all = await db.getAllFromIndex('photos', 'by_spot', spotId);
    return all.sort((a, b) => b.taken_at.localeCompare(a.taken_at));
  },

  async remove(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('photos', id);
    notifyChanged();
  },
};
