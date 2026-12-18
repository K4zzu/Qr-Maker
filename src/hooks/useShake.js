import { useEffect, useRef } from 'react';
import { createGravityFilter, createShakeDetector } from '../lib/shake.js';

/**
 * Llama a `onShake` al sacudir el móvil mientras `enabled`. `onReady` avisa, una vez, de que el
 * sensor funciona de verdad.
 */
export function useShake(enabled, onShake, onReady) {
  const handlers = useRef({ onShake, onReady });
  useEffect(() => {
    handlers.current = { onShake, onReady };
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const detect = createShakeDetector();
    const withoutGravity = createGravityFilter();
    let ready = false;

    const onMotion = (e) => {
      const pure = e.acceleration;
      const raw = e.accelerationIncludingGravity;
      let a = null;
      if (pure && pure.x !== null) a = pure;
      else if (raw && raw.x !== null) a = withoutGravity(raw);
      if (!a) return; // sin sensor
      if (!ready) {
        ready = true;
        handlers.current.onReady();
      }
      if (detect(a.x, a.y, a.z, e.timeStamp)) handlers.current.onShake();
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [enabled]);
}
