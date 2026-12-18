/** Fuerza mínima de cada sacudida, en m/s² sin contar la gravedad. Más alto = cuesta más. */
const FORCE = 13;
/** Cambios de sentido seguidos que hacen falta, y en cuánto tiempo. */
const SWINGS = 3;
const WINDOW_MS = 1000;
/** Tras una sacudida se ignoran las siguientes durante este tiempo. */
const REST_MS = 1600;

/**
 * Detector de sacudidas. Cuenta golpes fuertes en sentidos contrarios: caminar o inclinar el
 * móvil no llega a la fuerza, y un solo golpe (dejarlo en la mesa) no cambia de sentido.
 *
 * Devuelve `feed(x, y, z, t)`, con la aceleración sin gravedad y el tiempo en ms, que da true
 * cuando se completa una sacudida.
 */
export function createShakeDetector() {
  let last = null; // dirección del último golpe
  let times = [];
  let restUntil = -Infinity;

  return (x, y, z, t) => {
    const force = Math.hypot(x, y, z);
    if (t < restUntil || force < FORCE) return false;
    const dir = [x / force, y / force, z / force];
    const turned = !last || dir[0] * last[0] + dir[1] * last[1] + dir[2] * last[2] < -0.3;
    if (!turned) return false;
    last = dir;
    times = [...times.filter((at) => t - at < WINDOW_MS), t];
    if (times.length < SWINGS) return false;
    last = null;
    times = [];
    restUntil = t + REST_MS;
    return true;
  };
}

/**
 * Quita la gravedad a la aceleración, para los móviles que solo la dan con ella: la gravedad es
 * lo que cambia despacio.
 */
export function createGravityFilter() {
  let g = null;
  return ({ x, y, z }) => {
    if (!g) g = [x, y, z];
    g = [g[0] + (x - g[0]) * 0.08, g[1] + (y - g[1]) * 0.08, g[2] + (z - g[2]) * 0.08];
    return { x: x - g[0], y: y - g[1], z: z - g[2] };
  };
}
