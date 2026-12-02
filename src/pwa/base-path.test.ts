// @vitest-environment node
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'vite';

interface Manifest {
  start_url: string;
  scope: string;
  icons: { src: string }[];
}

interface Built {
  outDir: string;
  html: string;
  sw: string;
  manifest: Manifest;
  mainJs: string;
}

// vite.config.ts reads APP_BASE when Vite loads it, so set it for the build and restore it.
async function buildWithBase(appBase: string | undefined): Promise<Built> {
  const outDir = mkdtempSync(join(tmpdir(), 'notes-base-'));
  const previous = process.env.APP_BASE;
  if (appBase === undefined) delete process.env.APP_BASE;
  else process.env.APP_BASE = appBase;
  try {
    await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  } finally {
    if (previous === undefined) delete process.env.APP_BASE;
    else process.env.APP_BASE = previous;
  }
  const jsFile = readdirSync(join(outDir, 'assets')).find((f) => /^index-.*\.js$/.test(f))!;
  return {
    outDir,
    html: readFileSync(join(outDir, 'index.html'), 'utf8'),
    sw: readFileSync(join(outDir, 'sw.js'), 'utf8'),
    manifest: JSON.parse(readFileSync(join(outDir, 'manifest.webmanifest'), 'utf8')) as Manifest,
    mainJs: readFileSync(join(outDir, 'assets', jsFile), 'utf8'),
  };
}

const ICONS = ['pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'];

describe('production build with APP_BASE=/notes-app/', () => {
  let out: Built;
  const original = process.env.APP_BASE;

  beforeAll(async () => {
    out = await buildWithBase('/notes-app/');
  }, 120_000);

  afterAll(() => rmSync(out.outDir, { recursive: true, force: true }));

  it('restores APP_BASE after building', () => {
    expect(process.env.APP_BASE).toBe(original);
  });

  it('serves index.html assets and the manifest link from /notes-app/', () => {
    const urls = [...out.html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
    expect(urls).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^\/notes-app\/assets\/index-.*\.js$/),
        expect.stringMatching(/^\/notes-app\/assets\/index-.*\.css$/),
        '/notes-app/manifest.webmanifest',
      ]),
    );
    expect(urls.filter((u) => u.startsWith('/') && !u.startsWith('/notes-app/'))).toEqual([]);
  });

  it('registers the service worker with the /notes-app/ url and scope', () => {
    expect(out.mainJs).toContain('/notes-app/sw.js');
    expect(out.mainJs).toContain('scope:`/notes-app/`');
  });

  it('has a manifest with start_url and scope /notes-app/', () => {
    expect(out.manifest.start_url).toBe('/notes-app/');
    expect(out.manifest.scope).toBe('/notes-app/');
  });

  it('has manifest icons that resolve under /notes-app/ and exist in the build', () => {
    const manifestUrl = new URL('/notes-app/manifest.webmanifest', 'http://localhost');
    const resolved = out.manifest.icons.map((i) => new URL(i.src, manifestUrl).pathname);
    expect(resolved.sort()).toEqual(ICONS.map((f) => `/notes-app/${f}`).sort());
    const files = readdirSync(out.outDir);
    for (const f of ICONS) expect(files).toContain(f);
  });

  it('still precaches the shell and the icons', () => {
    expect(out.sw).toMatch(/"?url"?:\s*["']index\.html["']/);
    for (const f of readdirSync(join(out.outDir, 'assets')).filter((n) => /\.(js|css)$/.test(n))) {
      expect(out.sw).toContain(`assets/${f}`);
    }
    for (const icon of ICONS) expect(out.sw).toContain(icon);
  });
});

describe('default production build (no APP_BASE)', () => {
  let out: Built;

  beforeAll(async () => {
    out = await buildWithBase(undefined);
  }, 120_000);

  afterAll(() => rmSync(out.outDir, { recursive: true, force: true }));

  it('uses / for start_url and scope', () => {
    expect(out.manifest.start_url).toBe('/');
    expect(out.manifest.scope).toBe('/');
  });

  it('serves assets from the root and registers the service worker at /', () => {
    expect(out.html).toMatch(/src="\/assets\/index-.*\.js"/);
    expect(out.html).not.toContain('/notes-app/');
    expect(out.mainJs).toContain('`/sw.js`');
    expect(out.mainJs).toContain('scope:`/`');
  });
});
