// 重ね撮りで保存した写真をすべて並べるページ
import { usePilgrimagePhotos } from '../../hooks/usePilgrimagePhotos';
import { SubPageTitle } from '../User/parts';
import AlbumGrid from './AlbumGrid';

export default function PhotoAlbumPage() {
  const { photos, loaded } = usePilgrimagePhotos();
  const spotCount = new Set(photos.map((p) => p.spot_id)).size;

  return (
    <div className="mp">
      <section className="mp-section">
        <SubPageTitle title="巡礼フォト" />
        <p className="mp-note mp-pad" style={{ marginTop: -8 }}>
          {photos.length > 0 && <>{spotCount}か所、{photos.length}枚。</>}
          写真はこの端末にだけ保存され、ブラウザのデータを消すと一緒に消えます。残したい写真は、開いて「写真を共有」から保存してください。
        </p>
        {loaded && photos.length === 0 && <p className="mp-note mp-pad">まだ写真がありません</p>}
        <AlbumGrid photos={photos} from="/mypage/photos" />
      </section>
    </div>
  );
}
