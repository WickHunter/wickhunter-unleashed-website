import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
const script = readFileSync(new URL('../assets/attribution.js', import.meta.url), 'utf8');
async function page(url, referrer = '') {
  const dom = new JSDOM('<!doctype html><body><a id="t" href="https://hub.wickhunterunleashed.com/trial">t</a><a id="o" href="https://example.com/x">o</a></body>', { url, ...(referrer ? { referrer } : {}), runScripts: 'outside-only' });
  dom.window.eval(script);
  await new Promise(r => setTimeout(r, 20));
  return dom;
}
test('utm params on landing are passed to Hub links', async () => {
  const d = await page('https://www.wickhunterunleashed.com/?utm_source=finantres&utm_campaign=review');
  const u = new URL(d.window.document.getElementById('t').href);
  assert.equal(u.searchParams.get('utm_source'), 'finantres');
  assert.equal(u.searchParams.get('utm_campaign'), 'review');
  assert.equal(d.window.document.getElementById('o').href, 'https://example.com/x');
});
test('external referrer is recorded when no utm params', async () => {
  const d = await page('https://www.wickhunterunleashed.com/', 'https://finantres.com/wick-hunter-opiniones/');
  const u = new URL(d.window.document.getElementById('t').href);
  assert.equal(u.searchParams.get('utm_source'), 'finantres.com');
  assert.equal(u.searchParams.get('utm_medium'), 'referral');
});
test('no source leaves Hub links untouched', async () => {
  const d = await page('https://www.wickhunterunleashed.com/');
  assert.equal(d.window.document.getElementById('t').href, 'https://hub.wickhunterunleashed.com/trial');
});
test('every site page loads the attribution script and the wickhunter.io page exists', () => {
  for (const p of ['index.html', 'partners/index.html', 'from-wickhunter-io/index.html', 'liquidation-bot/index.html']) {
    assert.ok(existsSync(new URL('../' + p, import.meta.url)), p);
    assert.match(readFileSync(new URL('../' + p, import.meta.url), 'utf8'), /attribution\.js/, p);
  }
  assert.match(readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8'), /from-wickhunter-io/);
});
