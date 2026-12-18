import { useCallback, useEffect, useRef } from 'react';
import Backdrop from './components/Backdrop.jsx';
import Loader from './components/Loader.jsx';
import Gallery from './components/gallery/Gallery.jsx';
import Studio from './components/studio/Studio.jsx';
import { useDeviceMotion } from './hooks/useDeviceMotion.js';
import { useGlobalEffects } from './hooks/useGlobalEffects.js';
import { useHashView } from './hooks/useHashView.js';
import { useLoaded } from './hooks/useLoaded.js';
import { cx } from './lib/dom.js';
import { decodeAll } from './lib/scramble.js';

export default function App() {
  const { view, leaving } = useHashView();
  const loaded = useLoaded();
  useGlobalEffects();
  const motion = useDeviceMotion();
  const studioRef = useRef(null);

  const sendPhoto = useCallback((file) => {
    studioRef.current.setPhoto(file);
    window.location.hash = '#studio';
  }, []);

  // al entrar en una vista sus textos se descifran, en cascada
  useEffect(() => {
    if (!loaded) return;
    const texts = document.querySelectorAll(view === 'gallery' ? '#gallery .scr, #hero .scr' : `#${view} .scr`);
    decodeAll([...texts], (i) => (view === 'gallery' ? 120 + i * 70 : i * 35));
  }, [loaded, view]);

  return (
    <div className={cx('app', leaving && 'is-leaving')} data-view={view}>
      <Loader done={loaded} />
      <Backdrop />
      <Gallery
        active={view === 'gallery'}
        loaded={loaded}
        onAskMotion={motion.canAsk ? motion.ask : null}
        motionOn={motion.on}
        onPhoto={sendPhoto}
      />
      <Studio ref={studioRef} active={view === 'studio'} />
    </div>
  );
}
