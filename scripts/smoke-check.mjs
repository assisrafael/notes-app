#!/usr/bin/env node
// Post-deploy smoke check: node scripts/smoke-check.mjs <site-url>
// Verifies the page, its web app manifest and the service worker are served.
// Env: SMOKE_TIMEOUT_SECONDS (default 120), SMOKE_INTERVAL_SECONDS (default 5).

const input = process.argv[2];
if (!input) {
  console.error('usage: smoke-check.mjs <site-url>');
  process.exit(2);
}

const siteUrl = new URL(input);
if (!siteUrl.pathname.endsWith('/')) siteUrl.pathname += '/';
const sitePath = siteUrl.pathname;
const timeoutMs = Number(process.env.SMOKE_TIMEOUT_SECONDS ?? 120) * 1000;
const intervalMs = Number(process.env.SMOKE_INTERVAL_SECONDS ?? 5) * 1000;

async function get(url) {
  const res = await fetch(url, { headers: { 'cache-control': 'no-cache' } });
  if (res.status !== 200) throw new Error(`${url} returned HTTP ${res.status}`);
  return res;
}

async function check() {
  const html = await (await get(siteUrl)).text();
  if (!/id=["']app["']/.test(html)) {
    throw new Error(`${siteUrl} does not contain the mount point id="app"`);
  }

  const link = html.match(/<link\b[^>]*\brel=["']manifest["'][^>]*>/i)?.[0];
  const href = link?.match(/\bhref=["']([^"']+)["']/i)?.[1];
  if (!href) throw new Error('page has no <link rel="manifest" href>');
  const manifestUrl = new URL(href, siteUrl);
  const res = await get(manifestUrl);
  let manifest;
  try {
    manifest = JSON.parse(await res.text());
  } catch {
    throw new Error(`manifest ${manifestUrl} is not valid JSON`);
  }
  for (const key of ['start_url', 'scope']) {
    const value = manifest[key];
    const resolved = typeof value === 'string' ? new URL(value, manifestUrl).pathname : value;
    if (resolved !== sitePath) {
      throw new Error(`manifest ${key} is ${JSON.stringify(value)}, expected path ${sitePath}`);
    }
  }

  await get(new URL('sw.js', siteUrl));
}

const deadline = Date.now() + timeoutMs;
for (let attempt = 1; ; attempt++) {
  try {
    await check();
    console.log(`smoke check passed for ${siteUrl} (attempt ${attempt})`);
    break;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (Date.now() + intervalMs > deadline) {
      console.error(`smoke check FAILED for ${siteUrl}: ${msg}`);
      process.exit(1);
    }
    console.log(`attempt ${attempt} failed (${msg}); retrying in ${intervalMs / 1000}s`);
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}
