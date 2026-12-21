import { useEffect, useState } from 'react';

/**
 * 画面が横長か。撮影画面などで、操作の並びを右か下かに切り替えるのに使う
 */
export function useIsLandscape() {
  const [landscape, setLandscape] = useState(() => window.innerWidth > window.innerHeight);
  useEffect(() => {
    const onResize = () => setLandscape(window.innerWidth > window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return landscape;
}
