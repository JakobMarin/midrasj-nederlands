/**
 * Pure helpers voor het tonen van bijbelverzen met kanttekeningen en tekstverwijzingen.
 * Geen DOM nodig, dus ook in Node te testen.
 */
import { getBoek } from './boeken.js';

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const OV_READER = 'https://openvertaling.nl/views/lezer/lezer.view.html';

/** Hash zoals de Openvertaling-lezer: #boek/hoofdstuk[/vers[-vers]] */
export function refHash(ref) {
  let h = `#${ref.book}/${ref.chapter}`;
  if (ref.verse != null) h += `/${ref.verse}` + (ref.verseEnd != null && ref.verseEnd !== ref.verse ? `-${ref.verseEnd}` : '');
  return h;
}

export function parseHash(hash, fallback = { book: 'genesis', chapter: 1 }) {
  const m = /^#?\/?([a-z0-9]+)\/(\d{1,3})(?:\/(\d{1,3})(?:-(\d{1,3}))?)?$/.exec(hash || '');
  if (!m) return { ...fallback, verse: null, verseEnd: null };
  const verse = m[3] ? Number(m[3]) : null;
  return { book: m[1], chapter: Number(m[2]), verse, verseEnd: m[4] ? Number(m[4]) : verse };
}

export function externalUrl(ref) {
  return OV_READER + refHash(ref);
}

/** "Efeziërs 6:5" – gebruikt `reference` van de API, anders een eenvoudige terugval. */
export function refLabel(ref) {
  if (ref.reference) return ref.reference;
  const name = getBoek(ref.book)?.naam ?? ref.book.charAt(0).toUpperCase() + ref.book.slice(1);
  let s = `${name} ${ref.chapter}`;
  if (ref.verse != null) s += `:${ref.verse}` + (ref.verseEnd != null && ref.verseEnd !== ref.verse ? `-${ref.verseEnd}` : '');
  return s;
}

export function renderRef(ref) {
  return `<a class="ref" href="${escapeHtml(refHash(ref))}" data-ref="1" title="Open ${escapeHtml(refLabel(ref))} hier op de site">${escapeHtml(refLabel(ref))}</a>`
    + `<a class="ref-ext" href="${escapeHtml(externalUrl(ref))}" target="_blank" rel="noopener" aria-label="${escapeHtml(refLabel(ref))} op openvertaling.nl" title="Op openvertaling.nl">↗</a>`;
}

function renderNote(note, refs) {
  const own = refs.filter((r) => r.marker != null && String(r.marker) === String(note.marker));
  let body;
  if (note.kind === 'crossref' && own.length) {
    body = own.map(renderRef).join('<span class="ref-sep">; </span>');
  } else {
    body = escapeHtml(note.text);
  }
  return `<li class="note note-${escapeHtml(note.kind || 'other')}" data-marker="${escapeHtml(note.marker)}">`
    + `<span class="note-label">${escapeHtml(note.marker)}</span> ${body}</li>`;
}

/** Eén vers: tekst (met klikbare markeringen) + uitklapbare kanttekeningen. */
export function renderVerse(v, { open = false } = {}) {
  const textHtml = v.html ? v.html : escapeHtml(v.text);
  const notes = v.notes || [];
  const refs = v.references || [];
  // Parallelle plaatsen (UBS) hebben geen marker en horen bij geen enkele kanttekening.
  const parallel = refs.filter((r) => r.marker == null);
  let details = '';
  if (notes.length || parallel.length) {
    const nRefs = refs.filter((r) => r.marker != null).length;
    const label = `Kanttekeningen (${notes.length})` + (nRefs ? ` · ${nRefs} verwijzing${nRefs === 1 ? '' : 'en'}` : '');
    details = `<details class="notes"${open ? ' open' : ''}><summary>${escapeHtml(label)}</summary>`
      + (notes.length ? `<ul>${notes.map((n) => renderNote(n, refs)).join('')}</ul>` : '')
      + (parallel.length
        ? `<p class="parallel"><span class="note-label">Parallelle plaatsen</span> ${parallel.map(renderRef).join('<span class="ref-sep">; </span>')}</p>`
        : '')
      + `</details>`;
  }
  return `<div class="verse" id="v${Number(v.verse)}" data-verse="${Number(v.verse)}">`
    + `<p class="verse-text"><strong>${Number(v.verse)}</strong> ${textHtml}</p>${details}</div>`;
}

/**
 * Samenvatting van het hoofdstuk. De API zet vers-nummers in de lopende tekst ("1 De persoon … 14 En dat …");
 * die krijgen een eigen (gedempte, vette) opmaak zodat ze niet met de tekst versmelten.
 */
export function renderSummary(text) {
  return escapeHtml(String(text ?? '').trim()).replace(/(^|[.!?;:]\s+)(\d{1,3}(?:[-–]\d{1,3})?)(?=\s+\p{L})/gu, '$1<span class="sum-n">$2</span>');
}

/** Kopje boven een tekstgedeelte, bv. "Het Woord is vlees geworden". */
export function renderHeading(h) {
  return `<h3 class="pericope" data-before-verse="${Number(h.verse)}">${escapeHtml(h.title)}</h3>`;
}

/**
 * De verzen van een hoofdstuk, met de kopjes van de API (`headings: [{ verse, title }]`) vóór het vers waar ze bij horen.
 * Kopjes zonder titel of voor een vers dat er niet is, worden overgeslagen.
 */
export function renderChapterBody(verses, headings = [], opts = {}) {
  const byVerse = new Map();
  for (const h of Array.isArray(headings) ? headings : []) {
    if (!h || !h.title || !Number.isFinite(Number(h.verse))) continue;
    const k = Number(h.verse);
    if (!byVerse.has(k)) byVerse.set(k, []);
    byVerse.get(k).push(h);
  }
  const shown = new Set((verses || []).map((v) => Number(v.verse)));
  const first = (verses || [])[0] ? Number((verses || [])[0].verse) : null;
  let html = '';
  // Een kopje voor een niet-bestaand vers (bv. vers 0) komt vóór het eerste vers.
  for (const [k, hs] of byVerse) if (!shown.has(k) && first !== null && k < first) html += hs.map(renderHeading).join('');
  for (const v of verses || []) {
    html += (byVerse.get(Number(v.verse)) || []).map(renderHeading).join('') + renderVerse(v, opts);
  }
  return html;
}

export function hasParallel(verses) {
  return (verses || []).some((v) => (v.references || []).some((r) => r.marker == null));
}

const SEFARIA = 'https://www.sefaria.org';

/** Alleen Sefaria-achtige refs: letters, cijfers, underscore, punt, komma, apostrof, koppelteken. */
export function isSefariaRef(ref) {
  return typeof ref === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.,'\-]*$/.test(ref);
}

export function sefariaUrl(ref) {
  if (!isSefariaRef(ref)) return null;
  return `${SEFARIA}/${encodeURIComponent(ref)}`;
}

/** "Bereshit_Rabbah.1.1" → "Bereshit Rabba 1:1" */
export function sefariaLabel(ref) {
  if (!ref) return '';
  const [work, ...parts] = String(ref).split('.');
  const name = work.replace(/_/g, ' ').replace(/\bRabbah\b/g, 'Rabba');
  if (!parts.length) return name;
  const loc = parts.every((p) => /^\d+[a-z]?$/i.test(p)) ? parts.join(':') : parts.join('.');
  return `${name} ${loc}`;
}

export function renderSefariaSource(ref) {
  const url = sefariaUrl(ref);
  if (!url) return '';
  return `<a class="ref" href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(sefariaLabel(ref))}</a>`;
}

/* ---------- Midrasj gekoppeld aan bijbelverzen ---------- */

export const SEFARIA_RABBAH_URL = 'https://www.sefaria.org/texts/Midrash/Aggadah/Midrash%20Rabbah';

/** Passages die minstens zoveel verzen beslaan horen bij "Hele hoofdstuk" i.p.v. bij één vers. */
export const WHOLE_CHAPTER_MIN_SPAN = 10;

/** "Bereshit_Rabbah.42.3" → { parasha: 42, section: 3 } (numeriek; onbekend = Infinity). */
export function parseSefariaRef(ref) {
  const parts = String(ref ?? '').split('.').slice(1);
  const num = (x) => (/^\d+/.test(x ?? '') ? parseInt(x, 10) : Infinity);
  return { parasha: num(parts[0]), section: num(parts[1]) };
}

function range(p) {
  const start = Number(p?.verse_start);
  const end = Number(p?.verse_end);
  const s = Number.isFinite(start) ? start : 0;
  return { start: s, end: Number.isFinite(end) && end >= s ? end : s };
}

/** Op verse_start, dan parasha en sectie (numeriek), dan verse_end; geeft een nieuwe array. */
export function sortPassages(passages) {
  return [...(passages || [])]
    .map((p, i) => ({ p, i, r: range(p), ref: parseSefariaRef(p?.sefaria_ref) }))
    .sort((a, b) => a.r.start - b.r.start || a.ref.parasha - b.ref.parasha || a.ref.section - b.ref.section || a.r.end - b.r.end || a.i - b.i)
    .map((x) => x.p);
}

export function isWholeChapter(p) {
  const { start, end } = range(p);
  return end - start + 1 >= WHOLE_CHAPTER_MIN_SPAN;
}

export function coversVerse(p, verse) {
  const { start, end } = range(p);
  return verse >= start && verse <= end;
}

/** "Vers 5" of "Vers 2–5" */
export function verseRangeLabel(p) {
  const { start, end } = range(p);
  return end > start ? `Vers ${start}–${end}` : `Vers ${start}`;
}

/**
 * Groepeert per verse_start (gesorteerd). Passages die (bijna) het hele hoofdstuk beslaan
 * komen in `whole` (getoond onder "Hele hoofdstuk", onderaan).
 * → { groups: [{ verse, passages }], whole: [...] }
 */
export function groupPassages(passages) {
  const groups = [];
  const whole = [];
  for (const p of sortPassages(passages)) {
    if (isWholeChapter(p)) { whole.push(p); continue; }
    const v = range(p).start;
    const last = groups[groups.length - 1];
    if (last && last.verse === v) last.passages.push(p);
    else groups.push({ verse: v, passages: [p] });
  }
  return { groups, whole };
}

/** Aantal (niet-hoofdstukbrede) passages dat dit vers dekt, per vers. → { [vers]: n } */
export function midrashCounts(passages) {
  const counts = {};
  for (const p of passages || []) {
    if (isWholeChapter(p)) continue;
    const { start, end } = range(p);
    for (let v = start; v <= end; v++) counts[v] = (counts[v] || 0) + 1;
  }
  return counts;
}

let uid = 0;
function passageId(p) {
  const ref = isSefariaRef(p?.sefaria_ref) ? p.sefaria_ref : `p${++uid}`;
  return `m-${ref}-${range(p).start}-${range(p).end}`.replace(/[^A-Za-z0-9_-]/g, '_');
}

/**
 * Eén midrasj-passage: vertaling (standaard 3 regels, klik/knop om uit te klappen)
 * + optionele klikbare Sefaria-bron. Met `showRange` een label "Vers 2–5" dat naar de verzen linkt.
 */
export function renderMidrashPassage(p, { showRange = false, ref: refCtx } = {}) {
  const verse = p?.verse_start ?? '?';
  const text = p?.dutch_text || 'Nog geen vertaling';
  const source = renderSefariaSource(p?.sefaria_ref);
  const id = passageId(p);
  const { start, end } = range(p);
  const chip = showRange && refCtx && end > start
    ? `<a class="midrash-range" href="${escapeHtml(refHash({ ...refCtx, verse: start, verseEnd: end }))}" title="Markeer ${escapeHtml(verseRangeLabel(p).toLowerCase())} in de tekst">${escapeHtml(verseRangeLabel(p))}</a>`
    : '';
  return `<div class="midrash-block" id="${escapeHtml(id)}" data-start="${start}" data-end="${end}">`
    + (chip ? `<div class="midrash-meta">${chip}</div>` : '')
    + `<div class="midrash-text" id="${escapeHtml(id)}-t"><strong class="midrash-verse">${escapeHtml(verse)}</strong> ${escapeHtml(text)}</div>`
    + `<button type="button" class="midrash-toggle" aria-expanded="false" aria-controls="${escapeHtml(id)}-t">Meer lezen</button>`
    + (source ? `<div class="midrash-source">Bron: ${source}</div>` : '')
    + `</div>`;
}

/* ---------- Bron-keuze: Midrasj / Rashi / Beide ---------- */

export const BRON_KEY = 'midrasj-bron';
export const BRONNEN = ['midrasj', 'rashi', 'beide'];

/** Geldige bron of `fallback` (standaard 'midrasj'). */
export function normalizeBron(v, fallback = 'midrasj') {
  const s = String(v ?? '').toLowerCase().trim();
  return BRONNEN.includes(s) ? s : fallback;
}

/** Leest ?bron=… uit location.search; null als afwezig of ongeldig. */
export function bronFromSearch(search) {
  const m = /[?&]bron=([^&#]*)/.exec(search || '');
  if (!m) return null;
  let v = m[1];
  try { v = decodeURIComponent(v); } catch { /* laat ruwe waarde staan */ }
  return normalizeBron(v, null);
}

/** Zet ?bron=… in een query-string zonder andere parameters te verliezen. */
export function searchWithBron(search, bron) {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  params.set('bron', normalizeBron(bron));
  const q = params.toString();
  return q ? `?${q}` : '';
}

export const SEFARIA_RASHI_URL = 'https://www.sefaria.org/Rashi_on_Genesis';
export const RASHI_SOURCE_URL = 'https://archive.org/details/pentateuch-with-rashis-commentary-london-1929-1934-images';

/** "Rashi_on_Genesis.1.2.3" → "Rashi op Genesis 1:2:3" */
export function rashiLabel(ref) {
  const m = /^Rashi_on_([A-Za-z_]+)\.(\d+)\.(\d+)\.(\d+)$/.exec(String(ref ?? ''));
  if (!m) return sefariaLabel(ref);
  return `Rashi op ${m[1].replace(/_/g, ' ')} ${m[2]}:${m[3]}:${m[4]}`;
}

function rashiRows(rows) {
  return [...(rows || [])].sort((a, b) => Number(a?.verse) - Number(b?.verse) || Number(a?.comment_index) - Number(b?.comment_index));
}

/** Aantal Rashi-commentaren per vers. → { [vers]: n } */
export function rashiCounts(rows) {
  const counts = {};
  for (const r of rows || []) {
    const v = Number(r?.verse);
    if (Number.isFinite(v)) counts[v] = (counts[v] || 0) + 1;
  }
  return counts;
}

/** Tekst van de knop bij een vers: "Midrasj (3)", "Rashi (2)" of "Rashi (2) · Midrasj (3)". */
export function verseLinkLabel(bron, midrashN = 0, rashiN = 0) {
  const parts = [];
  if (bron !== 'midrasj' && rashiN) parts.push(`Rashi (${rashiN})`);
  if (bron !== 'rashi' && midrashN) parts.push(`Midrasj (${midrashN})`);
  return parts.join(' · ');
}

export function commentaryTitle(bron, book = 'genesis', chapter = 1) {
  const gen1 = book === 'genesis' && Number(chapter) === 1;
  if (bron === 'rashi') return gen1 ? 'Rashi – commentaar op Genesis 1' : 'Rashi';
  if (bron === 'beide') return 'Rashi en Midrasj';
  return gen1 ? 'Midrasj – Bereshit Rabbah 1' : 'Midrasj';
}

/** Hebreeuwse lemma + Nederlandse weergave, gevolgd door de vertaling (3 regels, uitklapbaar) en de bron. */
export function renderRashiComment(c) {
  const verse = Number(c?.verse);
  const idBase = `r-${String(c?.sefaria_ref ?? `${verse}-${c?.comment_index ?? 0}`)}`.replace(/[^A-Za-z0-9_-]/g, '_');
  const text = c?.dutch_text || 'Nog geen vertaling';
  const he = c?.dibur_hamatchil ? `<span class="rashi-lemma-he" lang="he" dir="rtl">${escapeHtml(c.dibur_hamatchil)}</span>` : '';
  const nl = c?.dibur_hamatchil_nl ? `<span class="rashi-lemma-nl">${escapeHtml(c.dibur_hamatchil_nl)}</span>` : '';
  const source = isSefariaRef(c?.sefaria_ref)
    ? `<div class="midrash-source">Bron: <a class="ref" href="${escapeHtml(sefariaUrl(c.sefaria_ref))}" target="_blank" rel="noopener">${escapeHtml(rashiLabel(c.sefaria_ref))}</a></div>`
    : '';
  const hebrew = c?.hebrew_text
    ? `<details class="rashi-hebrew"><summary>Hebreeuws</summary><div lang="he" dir="rtl">${escapeHtml(c.hebrew_text)}</div></details>`
    : '';
  return `<div class="midrash-block rashi-block" id="${escapeHtml(idBase)}" data-start="${verse}" data-end="${verse}" data-source="rashi">`
    + (he || nl ? `<div class="rashi-lemma">${he}${nl}</div>` : '')
    + `<div class="midrash-text" id="${escapeHtml(idBase)}-t">${escapeHtml(text)}</div>`
    + `<button type="button" class="midrash-toggle" aria-expanded="false" aria-controls="${escapeHtml(idBase)}-t">Meer lezen</button>`
    + hebrew
    + source
    + `</div>`;
}

/**
 * De hele commentaar-kolom voor de gekozen bron.
 * Per vers één groep (`mg-<vers>`); bij 'beide' staat Rashi (uitleg bij het vers) boven de Midrasj,
 * elk met een eigen label. "Hele hoofdstuk" (midrasj-passages ≥10 verzen) staat onderaan.
 */
export function renderCommentarySection({ passages = [], rashi = [], bron = 'midrasj', refCtx = { book: 'genesis', chapter: 1 } } = {}) {
  const b = normalizeBron(bron);
  const showM = b !== 'rashi';
  const showR = b !== 'midrasj';
  const { groups, whole } = showM ? groupPassages(passages) : { groups: [], whole: [] };
  const rows = showR ? rashiRows(rashi) : [];
  const midByVerse = new Map(groups.map((g) => [g.verse, g.passages]));
  const rashiByVerse = new Map();
  for (const r of rows) {
    const v = Number(r.verse);
    if (!rashiByVerse.has(v)) rashiByVerse.set(v, []);
    rashiByVerse.get(v).push(r);
  }
  const verses = [...new Set([...midByVerse.keys(), ...rashiByVerse.keys()])].sort((x, y) => x - y);
  const label = (cls, text) => (b === 'beide' ? `<h5 class="source-label ${cls}">${text}</h5>` : '');
  const head = (id, heading, href, n) =>
    `<section class="midrash-group" id="${escapeHtml(id)}" aria-label="${escapeHtml(heading)}">`
    + `<h4 class="midrash-heading">${href ? `<a href="${escapeHtml(href)}" title="Ga naar ${escapeHtml(heading.toLowerCase())}">${escapeHtml(heading)}</a>` : escapeHtml(heading)}`
    + ` <span class="midrash-count">(${n})</span></h4>`;
  let html = '';
  for (const v of verses) {
    const rs = rashiByVerse.get(v) || [];
    const ms = midByVerse.get(v) || [];
    html += head(`mg-${v}`, `Vers ${v}`, refHash({ ...refCtx, verse: v }), rs.length + ms.length)
      + (rs.length ? label('source-rashi', 'Rashi') + rs.map(renderRashiComment).join('') : '')
      + (ms.length ? label('source-midrasj', 'Midrasj') + ms.map((p) => renderMidrashPassage(p, { showRange: true, ref: refCtx })).join('') : '')
      + `</section>`;
  }
  if (whole.length) {
    html += head('mg-hoofdstuk', 'Hele hoofdstuk', null, whole.length)
      + label('source-midrasj', 'Midrasj')
      + whole.map((p) => renderMidrashPassage(p, { showRange: true, ref: refCtx })).join('')
      + `</section>`;
  }
  if (showR && rows.length) {
    html += `<p class="note midrash-credit rashi-credit">Rashi: vertaling gebaseerd op <a class="ref" href="${RASHI_SOURCE_URL}" target="_blank" rel="noopener">Pentateuch with Rashi’s Commentary van M. Rosenbaum en A.M. Silbermann (Londen, 1929–1934)</a>, Public Domain, via <a class="ref" href="${SEFARIA_RASHI_URL}" target="_blank" rel="noopener">Sefaria</a>.</p>`;
  }
  if (showM && passages.length) {
    html += `<p class="note midrash-credit">Vertaling gebaseerd op <a class="ref" href="${SEFARIA_RABBAH_URL}" target="_blank" rel="noopener">The Sefaria Midrash Rabbah</a> (CC-BY)</p>`;
  }
  return html;
}

/** Alleen midrasj (bestaand gedrag). */
export function renderMidrashSection(passages, refCtx = { book: 'genesis', chapter: 1 }) {
  return renderCommentarySection({ passages, bron: 'midrasj', refCtx });
}
