import { useState } from 'react';
import { cx } from '../../lib/dom.js';

/** Zona para soltar o elegir la imagen de fondo. La imagen nunca sale del navegador. */
export default function ImageDrop({ image, error, onFile, onRemove }) {
  const [over, setOver] = useState(false);

  const stop = (e) => {
    e.preventDefault();
  };

  return (
    <div
      className={cx('drop', over && 'is-over')}
      onDragEnter={(e) => {
        stop(e);
        setOver(true);
      }}
      onDragOver={(e) => {
        stop(e);
        setOver(true);
      }}
      onDragLeave={(e) => {
        stop(e);
        setOver(false);
      }}
      onDrop={(e) => {
        stop(e);
        setOver(false);
        onFile(e.dataTransfer.files[0]);
      }}
    >
      <div>
        <div
          className={cx('drop__icon', image && 'has-image')}
          style={image ? { backgroundImage: `url("${image.url}")` } : undefined}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M7 11V3M3.5 6 7 2.5 10.5 6M2 12.5h10" />
          </svg>
        </div>
        <strong>{image ? image.name : 'Arrastra una imagen aquí'}</strong>
        <span>{error || (image ? 'Haz clic para cambiarla' : 'o haz clic para buscar · PNG, JPG, SVG…')}</span>
      </div>
      <input
        type="file"
        name="image"
        accept="image/*"
        aria-label="Subir una imagen"
        onChange={(e) => {
          onFile(e.target.files[0]);
          e.target.value = '';
        }}
      />
      {image && (
        <button
          type="button"
          className="drop__remove"
          onClick={(e) => {
            e.preventDefault();
            onRemove();
          }}
        >
          Quitar imagen
        </button>
      )}
    </div>
  );
}
