import { useCallback, useEffect, useState } from 'react';
import { REDUCE, TOUCH } from '../lib/dom.js';
import { angleDiff, tiltFromOrientation, tiltToPointer } from '../lib/motion.js';
import { pointer, setPointer } from '../lib/pointer.js';

const SUPPORTED = TOUCH && !REDUCE && 'DeviceOrientationEvent' in window;
// solo iOS: hay que pedir permiso, y desde un toque del usuario
const NEEDS_PERMISSION = SUPPORTED && typeof window.DeviceOrientationEvent.requestPermission === 'function';

/**
 * Inclinar el móvil mueve el fondo y el brillo holográfico, igual que el mouse en escritorio.
 * Devuelve `canAsk` (mostrar el botón de permiso), `ask` (pedirlo; llamar desde un clic) y `on`.
 */
export function useDeviceMotion() {
  const [status, setStatus] = useState(NEEDS_PERMISSION ? 'ask' : SUPPORTED ? 'on' : 'off');

  const ask = useCallback(() => {
    // inclinación y sacudida son permisos distintos, pero iOS los pide juntos; hay que hacer las
    // dos llamadas en el mismo toque
    window.DeviceMotionEvent?.requestPermission?.().catch(() => {});
    return window.DeviceOrientationEvent.requestPermission().then(
      (answer) => setStatus(answer === 'granted' ? 'on' : 'off'),
      () => {}, // sin un toque previo iOS lo rechaza: el botón sigue disponible
    );
  }, []);

  // si ya se concedió en esta sesión, iOS responde sin necesidad de un toque
  useEffect(() => {
    if (NEEDS_PERMISSION) ask();
  }, [ask]);

  useEffect(() => {
    if (status !== 'on') return;
    let rest = null;
    let target = { mx: 0, my: 0 };
    let raf = 0;

    // suaviza el ruido del sensor y se detiene al llegar, para no redibujar con el móvil quieto
    const step = () => {
      const dx = target.mx - pointer.mx;
      const dy = target.my - pointer.my;
      if (Math.abs(dx) + Math.abs(dy) < 0.008) {
        raf = 0;
        return;
      }
      setPointer(pointer.mx + dx * 0.16, pointer.my + dy * 0.16);
      raf = requestAnimationFrame(step);
    };

    const onTilt = (e) => {
      if (e.beta === null || e.gamma === null) return; // sin giroscopio
      const tilt = tiltFromOrientation(e.beta, e.gamma, window.screen.orientation?.angle ?? 0);
      if (!rest) {
        rest = tilt;
        document.documentElement.classList.add('has-motion');
      }
      // la postura de reposo sigue despacio a la actual: sirve igual de pie que acostado
      rest = {
        roll: rest.roll + angleDiff(tilt.roll, rest.roll) * 0.002,
        pitch: rest.pitch + angleDiff(tilt.pitch, rest.pitch) * 0.002,
      };
      target = tiltToPointer(tilt, rest);
      if (!raf) raf = requestAnimationFrame(step);
    };
    const recenter = () => {
      rest = null;
    };

    window.addEventListener('deviceorientation', onTilt);
    window.addEventListener('orientationchange', recenter);
    document.addEventListener('visibilitychange', recenter);
    return () => {
      window.removeEventListener('deviceorientation', onTilt);
      window.removeEventListener('orientationchange', recenter);
      document.removeEventListener('visibilitychange', recenter);
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove('has-motion');
    };
  }, [status]);

  return { canAsk: status === 'ask', ask, on: status === 'on' };
}
