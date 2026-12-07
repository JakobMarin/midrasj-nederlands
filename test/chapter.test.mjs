// Draaien met: node --test test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import handler from '../api/chapter.js';
import { sanitizeHtml } from '../lib/sanitize-html.js';
import { renderVerse, renderMidrashPassage, refHash, parseHash, refLabel, sefariaLabel, sefariaUrl,
  parseSefariaRef, sortPassages, groupPassages, midrashCounts, isWholeChapter, renderMidrashSection, SEFARIA_RABBAH_URL } from '../js/bijbel.js';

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


const midrashFixture = JSON.parse(readFileSync(new URL('./fixtures/midrash-genesis-1.json', import.meta.url)));
const P = (ref, a, b = a) => ({ sefaria_ref: ref, verse_start: a, verse_end: b, dutch_text: `t ${ref}` });

test('parseSefariaRef: numeriek, niet als string', () => {
  assert.deepEqual(parseSefariaRef('Bereshit_Rabbah.42.3'), { parasha: 42, section: 3 });
  assert.deepEqual(parseSefariaRef('Bereshit_Rabbah.3.12'), { parasha: 3, section: 12 });
  assert.equal(parseSefariaRef(null).parasha, Infinity);
});

test('sortPassages: verse_start, dan parasha en sectie numeriek', () => {
  const sorted = sortPassages([
    P('Bereshit_Rabbah.10.2', 5), P('Bereshit_Rabbah.9.20', 5), P('Bereshit_Rabbah.9.3', 5),
    P('Bereshit_Rabbah.1.1', 2), P('Bereshit_Rabbah.3.12', 5), P('Bereshit_Rabbah.3.8', 5),
  ]);
  assert.deepEqual(sorted.map((p) => p.sefaria_ref), [
    'Bereshit_Rabbah.1.1', 'Bereshit_Rabbah.3.8', 'Bereshit_Rabbah.3.12',
    'Bereshit_Rabbah.9.3', 'Bereshit_Rabbah.9.20', 'Bereshit_Rabbah.10.2',
  ]);
});

test('groupPassages: per verse_start, hoofdstukbrede passage apart', () => {
  const { groups, whole } = groupPassages([
    P('Bereshit_Rabbah.42.3', 3, 31), P('Bereshit_Rabbah.3.8', 2, 5), P('Bereshit_Rabbah.1.2', 2),
    P('Bereshit_Rabbah.1.1', 1), P('Bereshit_Rabbah.1.5', 1, 2),
  ]);
  assert.deepEqual(groups.map((g) => [g.verse, g.passages.map((p) => p.sefaria_ref)]), [
    [1, ['Bereshit_Rabbah.1.1', 'Bereshit_Rabbah.1.5']],
    [2, ['Bereshit_Rabbah.1.2', 'Bereshit_Rabbah.3.8']],
  ]);
  assert.deepEqual(whole.map((p) => p.sefaria_ref), ['Bereshit_Rabbah.42.3']);
  assert.ok(isWholeChapter(P('x.1.1', 3, 31)) && !isWholeChapter(P('x.1.1', 2, 5)));
  assert.deepEqual(midrashCounts([P('a.1.1', 1), P('a.1.2', 1, 3), P('a.9.9', 3, 31)]), { 1: 2, 2: 1, 3: 1 });
});

test('echte Genesis 1-data: alle 101 passages, gesorteerd, 42.3 apart', () => {
  const { groups, whole } = groupPassages(midrashFixture);
  assert.equal(groups.reduce((n, g) => n + g.passages.length, 0) + whole.length, midrashFixture.length);
  assert.deepEqual(whole.map((p) => p.sefaria_ref), ['Bereshit_Rabbah.42.3']);
  const verses = groups.map((g) => g.verse);
  assert.deepEqual(verses, [...verses].sort((a, b) => a - b));
  assert.equal(new Set(verses).size, verses.length);
  const counts = midrashCounts(midrashFixture);
  // Deze verzen hebben geen eigen passage; alleen de hoofdstukbrede (42.3) dekt ze.
  const without = [];
  for (let v = 1; v <= 31; v++) if (!counts[v]) without.push(v);
  assert.deepEqual(without, [19, 23, 29, 30]);
  for (const g of groups) {
    const keys = g.passages.map((p) => Object.values(parseSefariaRef(p.sefaria_ref)));
    assert.deepEqual(keys, [...keys].sort((a, b) => a[0] - b[0] || a[1] - b[1]));
  }
});

test('renderMidrashSection: kopjes, uitklapknop, bronlink en CC-BY-regel', () => {
  const html = renderMidrashSection([P('Bereshit_Rabbah.3.8', 2, 5), P('Bereshit_Rabbah.1.1', 2)], { book: 'genesis', chapter: 1 });
  assert.match(html, /id="mg-2"/);
  assert.match(html, /<a href="#genesis\/1\/2" title="[^"]*">Vers 2<\/a>/);
  assert.match(html, /class="midrash-range" href="#genesis\/1\/2-5"[^>]*>Vers 2–5</);
  assert.equal((html.match(/class="midrash-toggle" aria-expanded="false"/g) || []).length, 2);
  assert.match(html, /aria-controls="m-Bereshit_Rabbah_3_8-2-5-t"/);
  assert.match(html, /Bron: <a class="ref" href="https:\/\/www\.sefaria\.org\/Bereshit_Rabbah\.3\.8"/);
  assert.match(html, /Vertaling gebaseerd op <a [^>]*href="https:\/\/www\.sefaria\.org\/texts\/Midrash\/Aggadah\/Midrash%20Rabbah"[^>]*>The Sefaria Midrash Rabbah<\/a> \(CC-BY\)/);
  assert.equal(SEFARIA_RABBAH_URL, 'https://www.sefaria.org/texts/Midrash/Aggadah/Midrash%20Rabbah');
  const whole = renderMidrashSection([P('Bereshit_Rabbah.42.3', 3, 31)]);
  assert.match(whole, /id="mg-hoofdstuk"[^>]*>.*Hele hoofdstuk.*Vers 3–31/s);
});

// ---------- Rashi ----------
import { makeHandler as makeRashiHandler } from '../api/rashi.js';
import { BRONNEN, normalizeBron, bronFromSearch, searchWithBron, rashiLabel, rashiCounts, verseLinkLabel,
  commentaryTitle, renderRashiComment, renderCommentarySection, RASHI_SOURCE_URL } from '../js/bijbel.js';

const rashiSeed = JSON.parse(readFileSync(new URL('../data/rashi/genesis-1.json', import.meta.url)));
const R = (verse, idx, extra = {}) => ({ sefaria_ref: `Rashi_on_Genesis.1.${verse}.${idx}`, book: 'genesis', chapter: 1, verse, comment_index: idx,
  dibur_hamatchil: 'בראשית', dibur_hamatchil_nl: 'In het begin', hebrew_text: 'אמר רבי', dutch_text: 'Rabbi Jitschak zei …', ...extra });

test('seed: 55 Rashi-commentaren op Genesis 1, volledig en gepubliceerd', () => {
  assert.equal(rashiSeed.length, 55);
  assert.equal(new Set(rashiSeed.map((r) => r.sefaria_ref)).size, 55);
  for (const r of rashiSeed) {
    assert.match(r.sefaria_ref, /^Rashi_on_Genesis\.1\.\d+\.\d+$/);
    assert.equal(r.book, 'genesis');
    assert.equal(r.chapter, 1);
    assert.equal(r.status, 'published');
    assert.ok(r.dutch_text && r.dutch_text.length > 10, `${r.sefaria_ref} dutch_text`);
    assert.ok(r.hebrew_text && /[\u0590-\u05FF]/.test(r.hebrew_text), `${r.sefaria_ref} hebrew_text`);
    assert.ok(r.english_text, `${r.sefaria_ref} english_text`);
    assert.ok(r.dibur_hamatchil && /[\u0590-\u05FF]/.test(r.dibur_hamatchil), `${r.sefaria_ref} lemma`);
    assert.ok(r.dibur_hamatchil_nl, `${r.sefaria_ref} lemma nl`);
    assert.doesNotMatch(r.dutch_text, /<[a-z]/i, `${r.sefaria_ref} bevat HTML`);
    const [, , , v, i] = /\.(\d+)\.(\d+)\.(\d+)$/.exec(r.sefaria_ref) ?? []; // eslint-disable-line no-unused-vars
    const m = /\.1\.(\d+)\.(\d+)$/.exec(r.sefaria_ref);
    assert.equal(r.verse, Number(m[1]));
    assert.equal(r.comment_index, Number(m[2]));
  }
});

test('bron-helpers: normaliseren, ?bron uitlezen en bewaren', () => {
  assert.deepEqual(BRONNEN, ['midrasj', 'rashi', 'beide']);
  assert.equal(normalizeBron('Rashi'), 'rashi');
  assert.equal(normalizeBron('onzin'), 'midrasj');
  assert.equal(normalizeBron(null, null), null);
  assert.equal(bronFromSearch('?bron=beide'), 'beide');
  assert.equal(bronFromSearch('?x=1&bron=RASHI'), 'rashi');
  assert.equal(bronFromSearch('?bron=hack'), null);
  assert.equal(bronFromSearch(''), null);
  assert.equal(searchWithBron('', 'rashi'), '?bron=rashi');
  assert.equal(searchWithBron('?x=1&bron=beide', 'midrasj'), '?x=1&bron=midrasj');
  assert.equal(searchWithBron('?bron=rashi', 'xyz'), '?bron=midrasj');
});

test('rashiLabel, rashiCounts, verseLinkLabel, commentaryTitle', () => {
  assert.equal(rashiLabel('Rashi_on_Genesis.1.26.1'), 'Rashi op Genesis 1:26:1');
  assert.equal(sefariaUrl('Rashi_on_Genesis.1.26.1'), 'https://www.sefaria.org/Rashi_on_Genesis.1.26.1');
  assert.deepEqual(rashiCounts([R(1, 1), R(1, 2), R(3, 1)]), { 1: 2, 3: 1 });
  assert.equal(verseLinkLabel('midrasj', 3, 2), 'Midrasj (3)');
  assert.equal(verseLinkLabel('rashi', 3, 2), 'Rashi (2)');
  assert.equal(verseLinkLabel('beide', 3, 2), 'Rashi (2) · Midrasj (3)');
  assert.equal(verseLinkLabel('beide', 3, 0), 'Midrasj (3)');
  assert.equal(verseLinkLabel('rashi', 3, 0), '');
  assert.equal(commentaryTitle('rashi'), 'Rashi – commentaar op Genesis 1');
  assert.equal(commentaryTitle('beide'), 'Rashi en Midrasj');
  assert.equal(commentaryTitle('midrasj'), 'Midrasj – Bereshit Rabbah 1');
});

test('renderRashiComment: lemma, 3-regel-tekst, uitklapknop, Hebreeuws, bronlink, escaping', () => {
  const html = renderRashiComment(R(1, 1, { dutch_text: 'a <b>x</b> & b' }));
  assert.match(html, /class="rashi-lemma-he" lang="he" dir="rtl">בראשית</);
  assert.match(html, /class="rashi-lemma-nl">In het begin</);
  assert.match(html, /class="midrash-text" id="r-Rashi_on_Genesis_1_1_1-t">a &lt;b&gt;x&lt;\/b&gt; &amp; b</);
  assert.match(html, /class="midrash-toggle" aria-expanded="false" aria-controls="r-Rashi_on_Genesis_1_1_1-t"/);
  assert.match(html, /<details class="rashi-hebrew"><summary>Hebreeuws<\/summary><div lang="he" dir="rtl">אמר רבי</);
  assert.match(html, /Bron: <a class="ref" href="https:\/\/www\.sefaria\.org\/Rashi_on_Genesis\.1\.1\.1"[^>]*>Rashi op Genesis 1:1:1<\/a>/);
  assert.match(html, /data-start="1" data-end="1"/);
  assert.doesNotMatch(renderRashiComment(R(2, 1, { hebrew_text: null, dibur_hamatchil: null, dibur_hamatchil_nl: null, sefaria_ref: null })), /rashi-hebrew|rashi-lemma|Bron:/);
  assert.match(renderRashiComment(R(2, 1, { dutch_text: '' })), /Nog geen vertaling/);
});

test('renderCommentarySection: midrasj / rashi / beide', () => {
  const passages = [P('Bereshit_Rabbah.1.1', 1), P('Bereshit_Rabbah.3.8', 2, 5), P('Bereshit_Rabbah.42.3', 3, 31)];
  const rashi = [R(1, 2), R(1, 1), R(4, 1)];
  const ctx = { book: 'genesis', chapter: 1 };
  const only = renderCommentarySection({ passages, rashi, bron: 'midrasj', refCtx: ctx });
  assert.doesNotMatch(only, /rashi-block|source-label|Rashi/);
  assert.match(only, /id="mg-1"/);
  assert.equal(only, renderMidrashSection(passages, ctx));

  const r = renderCommentarySection({ passages, rashi, bron: 'rashi', refCtx: ctx });
  assert.doesNotMatch(r, /Bereshit_Rabbah|Midrash Rabbah|source-label/);
  assert.equal((r.match(/class="midrash-block rashi-block"/g) || []).length, 3);
  assert.ok(r.indexOf('id="mg-1"') < r.indexOf('id="mg-4"'));
  assert.ok(r.indexOf('Rashi_on_Genesis.1.1.1"') < r.indexOf('Rashi_on_Genesis.1.1.2"'), 'gesorteerd op comment_index');
  assert.doesNotMatch(r, /mg-2"/);
  assert.match(r, /Rosenbaum en A\.M\. Silbermann[^<]*<\/a>, Public Domain, via <a [^>]*>Sefaria<\/a>/);
  assert.ok(r.includes(RASHI_SOURCE_URL));
  assert.doesNotMatch(r, /CC-BY/);

  const b = renderCommentarySection({ passages, rashi, bron: 'beide', refCtx: ctx });
  const g1 = b.slice(b.indexOf('id="mg-1"'), b.indexOf('id="mg-2"'));
  assert.match(g1, /source-rashi">Rashi<\/h5>.*source-midrasj">Midrasj<\/h5>/s);
  assert.match(g1, /midrash-count">\(3\)</);
  assert.match(b, /id="mg-4"/);
  assert.match(b, /id="mg-hoofdstuk"/);
  assert.match(b, /Public Domain/);
  assert.match(b, /\(CC-BY\)/);
});

test('api/rashi: filtert op boek, hoofdstuk en status; sorteert; valideert', async () => {
  const calls = [];
  const q = { select(c) { calls.push(['select', c]); return q; }, eq(k, v) { calls.push(['eq', k, v]); return q; },
    order(c) { calls.push(['order', c]); return q; }, then(res) { res({ data: [R(1, 1)], error: null }); } };
  const h = makeRashiHandler(async () => ({ from: (t) => { calls.push(['from', t]); return q; } }));
  const res = mockRes();
  await h({ query: { book: 'genesis', chapter: '1' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.length, 1);
  assert.deepEqual(calls.filter((c) => c[0] === 'eq'), [['eq', 'book', 'genesis'], ['eq', 'chapter', 1], ['eq', 'status', 'published']]);
  assert.deepEqual(calls.filter((c) => c[0] === 'order'), [['order', 'verse'], ['order', 'comment_index']]);
  assert.equal(calls.find((c) => c[0] === 'from')[1], 'rashi_comments');
  assert.doesNotMatch(calls.find((c) => c[0] === 'select')[1], /english_text/);
  assert.match(res.headers['Cache-Control'], /s-maxage/);

  for (const query of [{ book: 'gen/../x', chapter: '1' }, { book: 'genesis', chapter: 'abc' }, { book: 'genesis', chapter: '0' }]) {
    const r2 = mockRes(); await h({ query }, r2);
    assert.equal(r2.statusCode, 400); assert.deepEqual(r2.body, { error: 'invalid_request' });
  }
  const bad = makeRashiHandler(async () => ({ from: () => ({ select: () => { throw new Error('boom'); } }) }));
  const r3 = mockRes(); await bad({ query: {} }, r3);
  assert.equal(r3.statusCode, 500); assert.deepEqual(r3.body, { error: 'boom' });
});
