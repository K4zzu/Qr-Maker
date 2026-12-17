import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages ("Deploy from a branch") publica archivos estáticos ya compilados.
// Compilamos en docs/ para elegir la rama main y la carpeta /docs en Settings → Pages.
// base relativa: el sitio funciona en https://<usuario>.github.io/<repo>/ sin fijar el nombre del repo.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'docs',
    emptyOutDir: true,
  },
  test: {
    environment: 'node',
  },
});
