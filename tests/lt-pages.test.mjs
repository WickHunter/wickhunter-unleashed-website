import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { settle, page, card, click } from './website-fixture.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
execFileSync(process.execPath, [path.join(root, 'scripts/build-site.mjs')], { cwd: root, stdio: 'pipe' });
const source = (rel) => readFileSync(path.join(root, rel), 'utf8');
const doc = (rel) => new JSDOM(readFileSync(path.join(dist, rel), 'utf8')).window.document;
const BASE = 'https://www.wickhunterunleashed.com';
const PAGES = [
  { en: 'index.html', lt: 'lt/index.html', enUrl: BASE + '/', ltUrl: BASE + '/lt/' },
  { en: 'partners/index.html', lt: 'lt/partners/index.html', enUrl: BASE + '/partners/', ltUrl: BASE + '/lt/partners/' },
];
const alternates = (d) => Object.fromEntries([...d.querySelectorAll('link[rel="alternate"][hreflang]')].map(l => [l.getAttribute('hreflang'), l.getAttribute('href')]));
// Attributes whose values are visible or spoken copy and are translated on purpose.
const TRANSLATED = new Set(['alt', 'aria-label', 'title', 'content', 'data-caption', 'lang', 'hreflang', 'href']);

test('Lithuanian pages exist, are published and are marked for native review', () => {
  for (const { lt } of PAGES) {
    assert.ok(existsSync(path.join(root, lt)), `${lt} exists`);
    assert.ok(existsSync(path.join(dist, lt)), `${lt} is published to dist`);
    const html = source(lt);
    assert.match(html, /<html lang="lt">/);
    assert.ok(html.includes('<!-- Lithuanian machine-assisted translation 2026-12-04; pending native review -->'));
    const d = doc(lt);
    assert.equal(d.documentElement.lang, 'lt');
    assert.ok((d.querySelector('meta[name="description"]')?.getAttribute('content') || '').length >= 50);
    assert.equal(d.querySelectorAll('h1').length, 1);
  }
});

test('hreflang alternates are present on both languages and LT canonicals point to themselves', () => {
  for (const { en, lt, enUrl, ltUrl } of PAGES) {
    for (const rel of [en, lt]) {
      assert.deepEqual(alternates(doc(rel)), { en: enUrl, lt: ltUrl, 'x-default': enUrl }, `${rel} alternates`);
    }
    assert.equal(doc(lt).querySelector('link[rel="canonical"]').getAttribute('href'), ltUrl);
  }
});

test('each language links to the other from its header navigation', () => {
  assert.ok(doc('index.html').querySelector('#navigation a[href="/lt/"][hreflang="lt"]'));
  assert.ok(doc('lt/index.html').querySelector('#navigation a[href="/"][hreflang="en"]'));
  assert.ok(doc('partners/index.html').querySelector('.navlinks a[href="/lt/partners/"][hreflang="lt"]'));
  assert.ok(doc('partners/index.html').querySelector('#mobileMenu a[href="/lt/partners/"][hreflang="lt"]'));
  assert.ok(doc('lt/partners/index.html').querySelector('.navlinks a[href="/partners/"][hreflang="en"]'));
  assert.ok(doc('lt/partners/index.html').querySelector('#mobileMenu a[href="/partners/"][hreflang="en"]'));
});

test('sitemap lists the Lithuanian URLs', () => {
  const sitemap = readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
  for (const { ltUrl } of PAGES) assert.ok(sitemap.includes(`<loc>${ltUrl}</loc>`), ltUrl);
});

test('LT pages keep the English structure the scripts depend on', () => {
  for (const { en, lt } of PAGES) {
    const a = doc(en), b = doc(lt);
    const ids = (d) => [...d.querySelectorAll('[id]')].map(e => e.id);
    assert.deepEqual(ids(b), ids(a), `${lt} ids`);
    const dataAttrs = (d) => [...d.querySelectorAll('*')].flatMap(e => [...e.attributes]
      .filter(x => x.name.startsWith('data-') && !TRANSLATED.has(x.name)).map(x => `${e.tagName}[${x.name}=${x.value}]`));
    assert.deepEqual(dataAttrs(b), dataAttrs(a), `${lt} data-* attributes`);
    const classes = (d) => [...d.body.querySelectorAll('[class]')].map(e => e.getAttribute('class'));
    // The language link is an extra plain anchor; every classed element matches one to one.
    assert.deepEqual(classes(b), classes(a), `${lt} classes`);
    const scripts = (d) => [...d.querySelectorAll('script[src]')].map(s => s.getAttribute('src').split('?')[0]);
    assert.deepEqual(scripts(b), scripts(a), `${lt} scripts`);
    for (const sel of ['[name="hosting"]', '[data-plan]', '[data-software-buy]', '[data-crypto-buy]', '[data-bot]', 'details', '.faq-item'])
      assert.equal(b.querySelectorAll(sel).length, a.querySelectorAll(sel).length, `${lt} ${sel}`);
  }
});

test('LT risk and legal lines keep their meaning and make no return promises', () => {
  const partners = doc('lt/partners/index.html').querySelector('main').textContent.replace(/\s+/g, ' ');
  assert.ok(partners.includes('Prekiaujant su svertu galima prarasti daugiau, nei sudaro jūsų depozitas. Wick Hunter yra prekybos programinė įranga, o ne finansinis patarimas.'));
  for (const s of ['60 dienų', '$50', 'partners@getwickhunter.com', 'Pasikartojantys']) assert.ok(partners.includes(s), `contains ${s}`);
  const home = doc('lt/index.html').body.textContent.replace(/\s+/g, ' ');
  assert.ok(home.includes('Wick Hunter neteikia investavimo patarimų.'));
  assert.ok(home.includes('Ar automatizavimas garantuoja pelną?'));
  for (const bad of [/garantuotas pelnas/i, /garantuojam/i, /pasyvi(?:os|ų) pajam(?!ų“)/i]) {
    assert.doesNotMatch(home, bad); assert.doesNotMatch(partners, bad);
  }
});

test('LT homepage renders pricing and Lithuanian checkout copy with the live fixture', async () => {
  const ctx = await page('lt/index.html', { ref: 'partner-42' });
  try {
    const d = ctx.dom.window.document;
    assert.equal(card(ctx, 'monthly').querySelector('[data-plan-price]').textContent, '99');
    assert.equal(card(ctx, 'yearly').querySelector('[data-plan-price]').textContent, '699');
    assert.equal(card(ctx, 'lifetime').querySelector('[data-plan-price]').textContent, '999');
    const buy = card(ctx, 'monthly').querySelector('[data-software-buy]');
    assert.equal(buy.textContent, 'Pirkti mėnesinį');
    assert.equal(buy.getAttribute('aria-disabled'), 'false');
    assert.equal(new URL(buy.href).searchParams.get('ref'), 'partner-42');
    assert.equal(card(ctx, 'monthly').querySelector('[data-plan-caption]').textContent, 'programinė įranga · atnaujinama kas mėnesį');
    assert.equal(card(ctx, 'yearly').querySelector('[data-crypto-buy]').textContent, 'Mokėti $699 kriptovaliuta');
    assert.equal(card(ctx, 'monthly').querySelector('[data-hosting-card-status]').textContent, 'Pridėkite hostingą už $20 per mėnesį.');
    assert.match(d.querySelector('[data-hosting-selection-status]').textContent, /^Prieinama/);
    assert.equal(d.querySelector('.support-launch span').textContent, 'Pagalba pokalbyje');
    d.querySelector('[data-bot="hedge"]').click();
    assert.match(d.querySelector('#bot-title').textContent, /priešingai pozicijai/);
    for (const a of d.querySelectorAll('a[href^="#"]')) assert.ok(d.getElementById(a.getAttribute('href').slice(1)));
    // Hosted checkout still sends the same contract from the LT page.
    const radio = d.querySelector('[name="hosting"][value="managed"]');
    radio.checked = true; radio.dispatchEvent(new ctx.dom.window.Event('change', { bubbles: true }));
    const c = card(ctx, 'yearly');
    assert.equal(c.querySelector('[data-software-buy]').textContent, 'Pirkti metinį + VPS');
    assert.equal(c.querySelector('[data-plan-price]').textContent, '939');
    click(ctx, c.querySelector('[data-software-buy]')); await settle();
    const body = JSON.parse(ctx.calls.filter(x => x.url.endsWith('/api/billing/checkout')).at(-1).init.body);
    assert.equal(body.plan, 'yearly'); assert.equal(body.hosting, true); assert.equal(body.referral, 'partner-42');
    assert.equal(ctx.navigation.at(-1), 'https://checkout.stripe.com/c/pay/verified');
  } finally { ctx.dom.window.close(); }
});

test('English homepage copy is unchanged by the language lookup', async () => {
  const ctx = await page('index.html');
  try {
    const d = ctx.dom.window.document;
    assert.equal(card(ctx, 'monthly').querySelector('[data-software-buy]').textContent, 'Buy Monthly');
    assert.equal(card(ctx, 'monthly').querySelector('[data-plan-caption]').textContent, 'software · renews monthly');
    assert.equal(card(ctx, 'yearly').querySelector('[data-crypto-buy]').textContent, 'Pay $699 with crypto');
    assert.equal(card(ctx, 'monthly').querySelector('[data-hosting-card-status]').textContent, 'Add hosting for $20 per month.');
    assert.equal(d.querySelector('.support-launch span').textContent, 'Chat with support');
  } finally { ctx.dom.window.close(); }
});
