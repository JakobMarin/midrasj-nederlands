/**
 * Pure helpers voor het tonen van bijbelverzen met kanttekeningen en tekstverwijzingen.
 * Geen DOM nodig, dus ook in Node te testen.
 */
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
  const name = ref.book.charAt(0).toUpperCase() + ref.book.slice(1);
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

/** De hele midrasj-kolom: groepen per vers, "Hele hoofdstuk", en de CC-BY-regel. */
export function renderMidrashSection(passages, refCtx = { book: 'genesis', chapter: 1 }) {
  const { groups, whole } = groupPassages(passages);
  const groupHtml = ({ id, heading, headingHref, passages: ps, showRange }) =>
    `<section class="midrash-group" id="${escapeHtml(id)}" aria-label="${escapeHtml(heading)}">`
    + `<h4 class="midrash-heading">${headingHref ? `<a href="${escapeHtml(headingHref)}" title="Ga naar ${escapeHtml(heading.toLowerCase())}">${escapeHtml(heading)}</a>` : escapeHtml(heading)}`
    + ` <span class="midrash-count">(${ps.length})</span></h4>`
    + ps.map((p) => renderMidrashPassage(p, { showRange, ref: refCtx })).join('')
    + `</section>`;
  const html = groups.map((g) => groupHtml({
    id: `mg-${g.verse}`,
    heading: `Vers ${g.verse}`,
    headingHref: refHash({ ...refCtx, verse: g.verse }),
    passages: g.passages,
    showRange: true,
  })).join('')
    + (whole.length ? groupHtml({ id: 'mg-hoofdstuk', heading: 'Hele hoofdstuk', passages: whole, showRange: true }) : '');
  return html + `<p class="note midrash-credit">Vertaling gebaseerd op <a class="ref" href="${SEFARIA_RABBAH_URL}" target="_blank" rel="noopener">The Sefaria Midrash Rabbah</a> (CC-BY)</p>`;
}
