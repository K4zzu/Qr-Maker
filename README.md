# QR Maker · Convierte tu QR en arte

Generador de códigos QR visuales: QR escaneables dibujados como puntos sobre tu propia imagen,
con figuras (tarjeta, sello, burbuja, ticket y polaroid) y descarga en PNG.

La portada es una galería animada (espiral u órbita) de cartas holográficas con arte generativo,
bajo un titular que invierte su color según lo que pasa por detrás (`mix-blend-mode: difference`).

**No necesita backend.** Todo ocurre en el navegador: el QR se genera en el cliente, la imagen
nunca se sube y la lectura de prueba se hace con [jsQR](https://github.com/cozmo/jsQR) en la propia página.

## Stack

- React 19 + Vite, JavaScript
- [`qrcode-generator`](https://github.com/kazuhikoarase/qrcode-generator) (corrección de errores H, UTF-8)
- [`jsqr`](https://github.com/cozmo/jsQR) para comprobar que el código se lee
- Fuentes autoalojadas con Fontsource (Instrument Sans, JetBrains Mono)
- ESLint (reglas de React Hooks) y Vitest

## Scripts

```bash
npm install       # dependencias
npm run dev       # servidor de desarrollo en http://localhost:5173
npm run build     # compila el sitio en docs/
npm run preview   # sirve docs/ como lo servirá GitHub Pages
npm run lint      # ESLint
npm test          # pruebas de la lógica de QR
```

## Comprobación de lectura

Cada cambio se prueba con jsQR a dos tamaños de módulo: 6 px y uno pequeño como prueba de estrés
(3 px con imagen; 4 px sin imagen, porque a 3 px los puntos sin fondo quedan grises por el
suavizado y daban un falso aviso). Ver `src/lib/qr/scan.js`.

## Mezclar artes

Sacudir el móvil, o pulsar «Mezclar artes», cambia las muestras de la galería por otras nuevas: otras
formas, colores y figuras. El mazo siguiente se prepara en segundo plano (`lib/gallery/deck.js`), el
vuelo de las cartas se calcula en `lib/gallery/shuffle.js` y la sensibilidad de la sacudida se ajusta
con `FORCE` en `lib/shake.js`. En iOS usa el mismo permiso que la inclinación.

## Cámara

El botón «Foto a QR» del inicio abre la cámara, toma una foto y la enseña ya convertida en QR con
los ajustes actuales del estudio (enlace, figura, puntos). Si se acepta, pasa al estudio como
imagen. Necesita HTTPS (o localhost); sin él, el botón no aparece. La foto no se sube a ningún sitio.

## Notas para móvil

- **Memoria de canvas en iOS:** Safari limita la memoria total de canvas y, al superarla, los
  canvas nuevos salen en blanco sin avisar. Por eso los canvas auxiliares (luminancia,
  lector) se reutilizan, los de exportación y la carta ampliada se liberan al terminar,
  y las 30 cartas de la galería comparten 9 imágenes PNG en vez de tener un canvas cada una.
- **Nitidez:** las muestras se generan a doble resolución y la carta ampliada se vuelve a dibujar
  a la resolución real de la pantalla, con tamaño de módulo entero (sin rayas entre módulos).
- **Toque:** la vista previa solo captura el gesto cuando hay imagen que arrastrar; sin imagen,
  el dedo desplaza la página.
- **Capas:** la carta ampliada se monta en `<body>` (portal) para quedar por encima del titular.
- **Parpadeo:** en pantallas táctiles (`hover: none` / `pointer: coarse`) se desactivan las
  mezclas de color sobre capas en movimiento (titular en `difference`, lámina holográfica en
  `color-dodge`) y el `backdrop-filter` del panel del estudio, que en GPUs de móvil hacen
  parpadear la pantalla. El titular pasa a blanco con sombra. La inclinación 3D y el brillo de
  las cartas solo responden al mouse o a la inclinación del móvil, no al dedo.
- **Inclinación:** al mover el teléfono se desplazan el fondo, las cartas y el brillo holográfico
  (`useDeviceMotion`, `lib/motion.js`). Necesita HTTPS. En Android funciona directamente; en iOS
  hay que aceptar el permiso con el botón «Activar movimiento» de la galería. El punto de reposo
  se adapta a cómo se sostiene el móvil, y con «reducir movimiento» activado no se usa.
- **Un solo canvas:** en táctil, las cartas se dibujan en el mismo canvas que el fondo
  (`lib/gallery/sprites.js`) y las manchas de color en otro diminuto (`Backdrop.jsx`). Con una capa
  del navegador por carta, la memoria gráfica del móvil se llenaba y las capas se borraban y
  redibujaban. Con mouse siguen siendo HTML, por la inclinación y el brillo al pasar por encima.
- **Orden de las cartas:** cuál va encima cambia poco a poco al pasar de espiral a órbita. Si
  cambian todas en un fotograma, se ve como un parpadeo.
- **Entrada de la galería:** preparar 30 cartas a la vez trababa los primeros fotogramas. Ahora las
  imágenes se decodifican y las capas se crean durante la pantalla de carga, con las cartas casi
  transparentes (`WARM_FRAMES` en `Gallery.jsx`), y el título se anima sin recalcular el texto.

## Estructura

```
src/
  App.jsx                 vistas, carga y efectos globales
  components/
    Scramble.jsx          texto que se mezcla
    Disclosure.jsx        <details> con animación
    gallery/              galería animada, carta ampliada y panel de créditos
    camera/               cabina de fotos: cámara, revisión y paso al estudio
    studio/               estudio: controles, vista previa, exportación y FAQ
  hooks/                  ruta por hash, pantalla de carga, parallax, inclinación 3D y del móvil
  lib/
    qr/core.js            motor de render (funciones puras sobre canvas)
    qr/generate.js        matriz del QR
    qr/compose.js         de los ajustes del estudio a las opciones del motor
    qr/scan.js            lectura de prueba con jsQR
    gallery/samples.js    arte generativo de las muestras (9 obras con semilla fija, cada una con su figura)
    gallery/trails.js     fondo vivo: líneas en el mismo espacio (curva y profundidad) que las cartas
    gallery/deck.js       mazos de muestras: plan, preparación y limpieza
    gallery/shuffle.js    remolino y módulos de las cartas al mezclar
    gallery/sprites.js    cartas dibujadas en canvas, para táctil
    gallery/sheen.js      brillo holográfico de esas cartas
    motion.js             de la orientación del móvil a la posición (-1..1)
    settings.js           valores por defecto, controles y persistencia
    image.js              carga, ajustes de imagen y descarga
    flight.js             viaje de la carta ampliada hasta la vista previa del estudio
    camera.js             acceso a la cámara, recorte y mensajes de error
    cover.js              telón de módulos de las transiciones de la cámara
    typing.js             escritura de los textos de Créditos y Acerca
    shake.js              detector de sacudidas
    modules.js            recorte por módulos (paneles y llegada de la carta)
```

## Despliegue en GitHub Pages

El sitio compilado vive en `docs/` (lo genera `npm run build`) y se sube al repositorio.

1. `npm run build`
2. Haz commit de los cambios, incluida la carpeta `docs/`, y haz push a `main`.
3. En GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   rama `main`, carpeta **`/docs`**, y **Save**.

A los pocos minutos queda en `https://<usuario>.github.io/<repositorio>/`.
La app usa rutas por hash (`#studio`) y rutas relativas (`base: './'`), así que funciona
con cualquier nombre de repositorio. `public/.nojekyll` evita que Pages procese el sitio con Jekyll.

**Cada vez que cambies el código, vuelve a ejecutar `npm run build` y sube `docs/`.**

## Créditos

Inspirado en Visual QR Codes, de [Aleksandra](https://www.instagram.com/aleksandra.desssign/).
Diseño y desarrollo: [K4zzu](https://github.com/K4zzu).
