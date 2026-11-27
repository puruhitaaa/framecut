import { watch } from 'node:fs';
import { join } from 'node:path';
import { buildStaticSite } from './build.ts';

const ROOT = join(import.meta.dir, '..');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT ?? 3000);

await buildStaticSite();

let building = false;
let pending = false;

async function rebuild() {
  if (building) {
    pending = true;
    return;
  }
  building = true;
  try {
    await buildStaticSite();
    console.log('[dev] Rebuilt dist/');
  } catch (err) {
    console.error('[dev] Build error:', err);
  } finally {
    building = false;
    if (pending) {
      pending = false;
      void rebuild();
    }
  }
}

for (const dir of ['src', 'public', 'index.html']) {
  watch(join(ROOT, dir), { recursive: true }, () => {
    void rebuild();
  });
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    const relPath = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
    const file = Bun.file(join(DIST, relPath));
    if (await file.exists()) {
      return new Response(file);
    }
    return new Response('Not Found', { status: 404 });
  },
});

console.log(`FrameCut static dev server running at http://localhost:${server.port}`);
