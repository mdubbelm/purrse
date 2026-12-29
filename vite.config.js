import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

/**
 * Zet de gebouwde bestanden en een versiestempel in sw.js, zodat de app
 * na de eerste keer openen volledig offline werkt.
 */
function serviceWorkerManifest() {
  let outDir;
  let assets = [];
  return {
    name: 'purrse-service-worker-manifest',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    writeBundle(_options, bundle) {
      assets = Object.keys(bundle).filter(file => file.startsWith('assets/')).sort();
    },
    closeBundle() {
      const swPath = join(outDir, 'sw.js');
      const sw = readFileSync(swPath, 'utf8');
      const hash = createHash('sha256').update(sw).update(assets.join());
      for (const file of ['index.html', 'manifest.json']) hash.update(readFileSync(join(outDir, file)));

      writeFileSync(swPath, sw
        .replace('__PURRSE_BUILD__', hash.digest('hex').slice(0, 10))
        .replace('/* __PURRSE_ASSETS__ */', assets.map(file => `'./${file}'`).join(', ')));
    }
  };
}

export default defineConfig({
  // Base URL - voor GitHub Pages moet dit de repo naam zijn
  base: '/purrse/',

  // Plugins
  plugins: [
    basicSsl(), // HTTPS voor camera toegang op iOS
    serviceWorkerManifest(),
  ],

  // Build configuratie
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },

  // Development server
  server: {
    port: 5173,
    host: true, // Toegankelijk vanaf andere devices (iPhone testen)
    https: true, // Activeer HTTPS
  },

  // Preview server (voor productie build testen)
  preview: {
    port: 4173,
  },
});
