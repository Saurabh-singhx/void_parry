import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const isSingleFile = process.env.SINGLEFILE === '1';

function embeddedModelsPlugin(): Plugin {
  const virtualId = 'virtual:embedded-models';
  const resolvedId = '\0' + virtualId;
  return {
    name: 'void-parry-embedded-models',
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return null;
    },
    load(id) {
      if (id !== resolvedId) return null;
      if (!isSingleFile) {
        return 'export const EMBEDDED_MODELS = {};';
      }
      const modelsDir = path.resolve(__dirname, 'public/models');
      const map: Record<string, string> = {};
      for (const file of ['hero.glb', 'awakened.glb', 'hat.glb', 'bat.glb']) {
        const full = path.join(modelsDir, file);
        if (fs.existsSync(full)) {
          map[`./models/${file}`] = fs.readFileSync(full).toString('base64');
        }
      }
      return `export const EMBEDDED_MODELS = ${JSON.stringify(map)};`;
    },
  };
}

export default defineConfig({
  base: './',
  resolve: {
    alias: {
      '@app': path.resolve(__dirname, 'src/app'),
      '@core': path.resolve(__dirname, 'src/core'),
      '@features': path.resolve(__dirname, 'src/features'),
      '@shared': path.resolve(__dirname, 'src/shared'),
    },
  },
  plugins: isSingleFile ? [embeddedModelsPlugin(), viteSingleFile()] : [embeddedModelsPlugin()],
  build: {
    target: 'es2022',
    outDir: isSingleFile ? 'dist-singlefile' : 'dist',
    sourcemap: false,
    minify: 'esbuild',
    assetsInlineLimit: isSingleFile ? 100000000 : 4096,
    rollupOptions: isSingleFile
      ? undefined
      : {
          output: {
            manualChunks(id) {
              if (id.includes('/node_modules/three/')) return 'three';
              if (id.includes('/node_modules/posthog-js/')) return 'posthog';
            },
          },
        },
  },
});
