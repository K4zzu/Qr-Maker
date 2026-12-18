import { makeCanvas } from './dom.js';

const MAX_SIDE = 1000;

/** La cámara solo existe en páginas seguras (HTTPS o localhost). */
export const HAS_CAMERA = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export function openCamera(facing) {
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } },
  });
}

export function stopStream(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}

/** true si la imagen debe verse como en un espejo: todas menos la cámara trasera. */
export const isMirrored = (stream) => stream.getVideoTracks()[0]?.getSettings().facingMode !== 'environment';

export async function hasSeveralCameras() {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((d) => d.kind === 'videoinput').length > 1;
}

/** Recorte cuadrado del centro, lo mismo que se ve en el visor. */
export function squareCrop(vw, vh) {
  const side = Math.min(vw, vh);
  return { sx: (vw - side) / 2, sy: (vh - side) / 2, side, out: Math.min(MAX_SIDE, side) };
}

/** Foto del fotograma actual, tal como se ve en el visor. */
export function grabPhoto(video, mirror) {
  const { sx, sy, side, out } = squareCrop(video.videoWidth, video.videoHeight);
  const canvas = makeCanvas(out, out);
  const c = canvas.getContext('2d');
  if (mirror) {
    c.translate(out, 0);
    c.scale(-1, 1);
  }
  c.drawImage(video, sx, sy, side, side, 0, 0, out, out);
  return canvas;
}

export function canvasToFile(canvas, name) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(new File([blob], name, { type: blob.type })) : reject(new Error('no-blob'))),
      'image/jpeg',
      0.92,
    );
  });
}

/** Mensaje para la persona según el error de getUserMedia. */
export function cameraError(err) {
  switch (err?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'No hay permiso para usar la cámara. Actívalo en los ajustes del navegador para este sitio y vuelve a intentarlo.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No encontré ninguna cámara en este dispositivo.';
    case 'NotReadableError':
    case 'AbortError':
      return 'Otra aplicación está usando la cámara. Ciérrala y vuelve a intentarlo.';
    default:
      return 'No se pudo abrir la cámara.';
  }
}
