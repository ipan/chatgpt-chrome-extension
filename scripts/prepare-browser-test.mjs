import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

await rm('dist-test', { recursive: true, force: true });
await mkdir('dist-test', { recursive: true });
await cp('dist', 'dist-test', { recursive: true });
const manifest = JSON.parse(await readFile('dist-test/manifest.json', 'utf8'));
manifest.host_permissions = [...new Set([...manifest.host_permissions, 'http://127.0.0.1:4173/*'])];
manifest.content_scripts[0].matches = [...manifest.content_scripts[0].matches, 'http://127.0.0.1:4173/*'];
await writeFile('dist-test/manifest.json', `${JSON.stringify(manifest, null, 2)}\n`);
