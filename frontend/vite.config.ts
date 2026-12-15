/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 *
 * Interfaz React de la Plataforma de Redes y Telecomunicaciones y del portal WiFi.
 * «npm run build» deja los archivos en dist/; Django los sirve en /static/app/ (etiqueta {% vite %}).
 * Fuentes e imágenes siguen en los estáticos de Django (/static/comun, /static/panel, /static/portal).
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/static/app/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    manifest: true,
    sourcemap: false,
    rollupOptions: {
      input: { panel: 'src/panel/main.tsx', login: 'src/login/main.tsx', portal: 'src/portal/main.tsx' },
    },
  },
});
