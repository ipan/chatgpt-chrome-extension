import { build as buildContent } from 'esbuild';
import { build as buildPopup } from 'vite';

await buildPopup();
await Promise.all([
  buildContent({
    entryPoints: ['src/content/index.ts'],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'chrome120',
    outfile: 'dist/content.js',
    legalComments: 'none',
  }),
  buildContent({
    entryPoints: ['src/background.ts'],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'chrome120',
    outfile: 'dist/background.js',
    legalComments: 'none',
  }),
]);
