// Draaien met: node --test test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import handler from '../api/chapter.js';
import { sanitizeHtml } from '../lib/sanitize-html.js';
import { renderVerse, renderMidrashPassage, refHash, parseHash, refLabel, sefariaLabel, sefariaUrl } from '../js/bijbel.js';

// Fixture: Genesis 1 in de vorm van het Openvertaling-antwoord met notes=1&refs=1&format=html
// (afgeleid van https://github.com/code4missions/open-vertaling, CC0).
const fixture = JSON.parse(readFileSync(new URL('./fixtures/genesis-1.json', import.meta.url)));

function mockRes() {
  const r = { headers: {}, statusCode: 0, body: null };
  r.setHeader = (k, v) => { r.headers[k] = v; };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
}

test('chapter.js vraagt notes, refs en html op en stuurt de API-key mee', async () => {
  process.env.OPENVERTALING_API_KEY = 'ov_test';
  let seen;
  globalThis.fetch = async (url, opts) => { seen = { url: new URL(url), opts }; return { ok: true, status: 200, json: async () => structuredClone(fixture) }; };
  const res = mockRes();
  await handler({ query: { book: 'genesis', chapter: '1' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(seen.url.searchParams.get('notes'), '1');
  assert.equal(seen.url.searchParams.get('refs'), '1');
  assert.equal(seen.url.searchParams.get('format'), 'html');
  assert.equal(seen.opts.headers['X-Api-Key'], 'ov_test');
  assert.equal(res.body.verses.length, fixture.verses.length);
  assert.ok(res.body.verses[0].notes.length >= 1);
  assert.ok(res.body.verses[0].references.length === 7);
});

test('chapter.js weigert ongeldige invoer en meldt not_found', async () => {
  process.env.OPENVERTALING_API_KEY = 'ov_test';
  let res = mockRes();
  await handler({ query: { book: '../x', chapter: '1' } }, res);
  assert.equal(res.statusCode, 400);
  globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({ result: '0', error: 'not_found' }) });
  res = mockRes();
  await handler({ query: { book: 'genesis', chapter: '99' } }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.error, 'not_found');
});

test('sanitizeHtml houdt markeringen en verwijdert scripts/handlers', () => {
  const ok = '<sup class="note-marker" data-note="a">a</sup>Hij <span class="god-speaks"><i>zei</i></span><br>';
  assert.equal(sanitizeHtml(ok), ok.replace('<br>', '<br>'));
  const bad = '<script>alert(1)</script><img src=x onerror=alert(1)><span onclick="x()" class="a">t</span><a href="javascript:1">l</a>';
  const clean = sanitizeHtml(bad);
  assert.ok(!/<script|<img|onclick|onerror|<a /.test(clean), clean);
  assert.equal(sanitizeHtml('<span class="x">open'), '<span class="x">open</span>');
});

test('renderVerse: uitklapbare kanttekeningen, blauwe klikbare verwijzingen', () => {
  const v = fixture.verses[0];
  const html = renderVerse(v);
  assert.match(html, /<details class="notes">/);
  assert.ok(!/<details class="notes" open/.test(html), 'standaard dicht');
  assert.match(html, /Kanttekeningen \(\d+\)/);
  assert.match(html, /<a class="ref" href="#job\/38\/4"[^>]*>Job 38:4<\/a>/);
  assert.match(html, /href="#psalmen\/33\/6"/);
  assert.match(html, /href="https:\/\/openvertaling\.nl\/views\/lezer\/lezer\.view\.html#hebreeen\/11\/3"/);
  assert.match(html, /class="note-marker" data-note="a"/);
});

test('renderVerse escaped platte tekst en verwijzingshelpers', () => {
  assert.match(renderVerse({ verse: 1, text: '<b>x</b> & y' }), /&lt;b&gt;x&lt;\/b&gt; &amp; y/);
  assert.equal(refHash({ book: 'psalmen', chapter: 23, verse: null, verseEnd: null }), '#psalmen/23');
  assert.equal(refHash({ book: 'johannes', chapter: 3, verse: 16, verseEnd: 18 }), '#johannes/3/16-18');
  assert.equal(refLabel({ book: 'johannes', chapter: 3, verse: 16, verseEnd: null }), 'Johannes 3:16');
  assert.deepEqual(parseHash('#romeinen/5/8-10'), { book: 'romeinen', chapter: 5, verse: 8, verseEnd: 10 });
  assert.deepEqual(parseHash(''), { book: 'genesis', chapter: 1, verse: null, verseEnd: null });
  assert.deepEqual(parseHash('#<script>'), { book: 'genesis', chapter: 1, verse: null, verseEnd: null });
});

test('renderMidrashPassage: klikbare Sefaria-bron, ontbrekende ref weggelaten', () => {
  const html = renderMidrashPassage({
    verse_start: 1,
    dutch_text: 'Uitleg',
    sefaria_ref: 'Bereshit_Rabbah.1.1',
  });
  assert.match(html, /Bron: <a class="ref" href="https:\/\/www\.sefaria\.org\/Bereshit_Rabbah\.1\.1"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener"/);
  assert.match(html, />Bereshit Rabba 1:1</);
  assert.equal(sefariaLabel('Bereshit_Rabbah.1.1'), 'Bereshit Rabba 1:1');
  assert.equal(sefariaUrl('Bereshit_Rabbah.1.1'), 'https://www.sefaria.org/Bereshit_Rabbah.1.1');
  const none = renderMidrashPassage({ verse_start: 2, dutch_text: 'x' });
  assert.ok(!/Bron:|sefaria\.org/.test(none));
  const empty = renderMidrashPassage({ verse_start: 2, dutch_text: 'x', sefaria_ref: '' });
  assert.ok(!/Bron:|sefaria\.org/.test(empty));
  const bad = renderMidrashPassage({ verse_start: 1, dutch_text: '<b>x</b>', sefaria_ref: 'javascript:alert(1)' });
  assert.match(bad, /&lt;b&gt;x&lt;\/b&gt;/);
  assert.ok(!/javascript:|sefaria\.org/.test(bad));
});

