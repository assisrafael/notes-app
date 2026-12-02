// @vitest-environment node
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'vite';

describe('service worker build output', () => {
  let outDir: string;
  let sw: string;

  beforeAll(async () => {
    outDir = mkdtempSync(join(tmpdir(), 'notes-sw-'));
    await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
    sw = readFileSync(join(outDir, 'sw.js'), 'utf8');
  }, 120_000);

  afterAll(() => rmSync(outDir, { recursive: true, force: true }));

  it('precaches index.html', () => {
    expect(sw).toMatch(/"?url"?:\s*["']index\.html["']/);
  });

  it('precaches every built JS and CSS asset', () => {
    const assets = readdirSync(join(outDir, 'assets')).filter((f) => /\.(js|css)$/.test(f));
    expect(assets.some((f) => f.endsWith('.js'))).toBe(true);
    expect(assets.some((f) => f.endsWith('.css'))).toBe(true);
    for (const f of assets) expect(sw).toContain(`assets/${f}`);
  });

  it('precaches the icons', () => {
    for (const icon of ['pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png']) {
      expect(sw).toContain(icon);
    }
  });

  it('has no runtime caching of notes data', () => {
    expect(sw).not.toMatch(/registerRoute\((?!new \w+\.NavigationRoute)/);
  });
});
