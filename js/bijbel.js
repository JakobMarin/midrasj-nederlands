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

/** Eén midrasj-passage: vertaling + optionele klikbare Sefaria-bron. */
export function renderMidrashPassage(p) {
  const verse = p?.verse_start ?? '?';
  const text = p?.dutch_text || 'Nog geen vertaling';
  const source = renderSefariaSource(p?.sefaria_ref);
  return `<div class="midrash-block"><strong>${escapeHtml(verse)}</strong> ${escapeHtml(text)}`
    + (source ? `<div class="midrash-source">Bron: ${source}</div>` : '')
    + `</div>`;
}
