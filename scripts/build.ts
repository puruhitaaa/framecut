import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const DIST = join(ROOT, 'dist');
const ASSETS = join(DIST, 'assets');

export async function buildStaticSite(): Promise<void> {
  await rm(DIST, { recursive: true, force: true });
  await mkdir(ASSETS, { recursive: true });

  const appBuild = await Bun.build({
    entrypoints: [join(ROOT, 'src/main.ts')],
    outdir: ASSETS,
    naming: 'app.js',
    target: 'browser',
    format: 'esm',
    minify: true,
    sourcemap: 'linked',
  });

  if (!appBuild.success) {
    throw new Error(`App build failed: ${appBuild.logs.map((l) => l.message).join('\n')}`);
  }

  const workerBuild = await Bun.build({
    entrypoints: [join(ROOT, 'src/worker/image-worker.ts')],
    outdir: ASSETS,
    naming: 'image-worker.js',
    target: 'browser',
    format: 'esm',
    minify: true,
    sourcemap: 'linked',
  });

  if (!workerBuild.success) {
    throw new Error(`Worker build failed: ${workerBuild.logs.map((l) => l.message).join('\n')}`);
  }

  await cp(join(ROOT, 'index.html'), join(DIST, 'index.html'));
  await cp(join(ROOT, 'public/css/app.css'), join(ASSETS, 'app.css'));

  const htmxMinPath = require.resolve('htmx.org/dist/htmx.min.js');
  await cp(htmxMinPath, join(ASSETS, 'htmx.min.js'));

  const avifEncDir = join(dirname(require.resolve('@jsquash/avif/encode')), 'codec/enc');
  await cp(join(avifEncDir, 'avif_enc.wasm'), join(ASSETS, 'avif_enc.wasm'));
  await cp(join(avifEncDir, 'avif_enc_mt.wasm'), join(ASSETS, 'avif_enc_mt.wasm'));
  await cp(join(avifEncDir, 'avif_enc_mt.worker.mjs'), join(ASSETS, 'avif_enc_mt.worker.mjs'));
}

if (import.meta.main) {
  await buildStaticSite();
  console.log('FrameCut static bundle built into dist/');
}
