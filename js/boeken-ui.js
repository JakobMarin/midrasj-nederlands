/**
 * HTML voor de boekenkiezer (alleen strings, geen DOM). De pagina zet dit in de <dialog>.
 */
import { escapeHtml } from './bijbel.js';
import { boekenPerGroep, zoekBoeken, parseVerwijzing, aantalHoofdstukken, hoofdstukken, getBoek, hashVoor, TESTAMENTEN } from './boeken.js';

export const FILTERS = [{ id: 'alles', titel: 'Alles' }, ...TESTAMENTEN.map((t) => ({ id: t.id, titel: t.titel }))];

export function renderFilterChips(actief = 'alles') {
  return FILTERS.map((f) => `<button type="button" class="chip" data-filter="${f.id}" aria-pressed="${f.id === actief}">${escapeHtml(f.titel)}</button>`).join('');
}

/** Eén tegel: afkorting, volledige naam en aantal hoofdstukken rechtsboven. */
export function renderBoekTegel(b, { huidig = false } = {}) {
  const n = aantalHoofdstukken(b);
  return `<button type="button" class="tile g-${escapeHtml(b.groep)}" data-slug="${escapeHtml(b.slug)}"${huidig ? ' aria-current="true"' : ''}`
    + ` aria-label="${escapeHtml(b.naam)}, ${n} hoofdstuk${n === 1 ? '' : 'ken'}">`
    + `<span class="tile-n" aria-hidden="true">${n}</span>`
    + `<span class="tile-afk">${escapeHtml(b.afk)}</span>`
    + `<span class="tile-naam">${escapeHtml(b.naam)}</span></button>`;
}

/**
 * De lijst met boeken: zonder zoekterm per testament en groep, met zoekterm een lijst op relevantie
 * (plus een snelkoppeling als de term een verwijzing is, zoals "Joh 3:16").
 */
export function renderBoekenLijst({ query = '', filter = 'alles', huidig = null } = {}) {
  const q = String(query ?? '').trim();
  const pas = (b) => filter === 'alles' || b.testament === filter;
  if (q) {
    const hits = zoekBoeken(q).filter(pas);
    const ref = parseVerwijzing(q);
    let html = '';
    if (ref) {
      const label = `${ref.boek.naam} ${ref.chapter}${ref.verse != null ? `:${ref.verse}${ref.verseEnd !== ref.verse ? `–${ref.verseEnd}` : ''}` : ''}`;
      html += `<a class="goto g-${escapeHtml(ref.boek.groep)}" href="${escapeHtml(hashVoor(ref.boek.slug, ref.chapter, ref.verse, ref.verseEnd))}" data-goto="1">Ga naar <strong>${escapeHtml(label)}</strong> <span aria-hidden="true">→</span></a>`;
    }
    if (!hits.length) return ref ? html : `<p class="picker-empty">Geen boek gevonden voor “${escapeHtml(q)}”.</p>`;
    return html + `<div class="tiles">${hits.map((b) => renderBoekTegel(b, { huidig: b.slug === huidig })).join('')}</div>`;
  }
  const delen = boekenPerGroep().filter((t) => filter === 'alles' || t.id === filter);
  return delen.map((t) => {
    const meerdere = t.groepen.length > 1;
    return `<section class="picker-section" aria-label="${escapeHtml(t.titel)}"><h3 class="picker-testament">${escapeHtml(t.titel)}</h3>`
      + t.groepen.map((g) => `<div class="picker-group">${meerdere ? `<h4 class="picker-groupname">${escapeHtml(g.titel)}</h4>` : ''}`
        + `<div class="tiles">${g.boeken.map((b) => renderBoekTegel(b, { huidig: b.slug === huidig })).join('')}</div></div>`).join('')
      + `</section>`;
  }).join('');
}

/** Stap 2: de hoofdstukken van één boek. */
export function renderHoofdstukkenGrid(slug, huidigHoofdstuk = null) {
  const b = getBoek(slug);
  if (!b) return '';
  const n = aantalHoofdstukken(b);
  return `<div class="picker-book g-${escapeHtml(b.groep)}"><h3 class="picker-book-title">${escapeHtml(b.naam)}</h3>`
    + `<p class="picker-book-sub">${n} hoofdstuk${n === 1 ? '' : 'ken'}</p></div>`
    + `<div class="chapters" role="list">${hoofdstukken(b).map((c) => `<a role="listitem" class="ch g-${escapeHtml(b.groep)}" href="${escapeHtml(hashVoor(b.slug, c))}" data-chapter="${c}"`
      + `${c === huidigHoofdstuk ? ' aria-current="page"' : ''} aria-label="${escapeHtml(b.naam)} ${c}">${c}</a>`).join('')}</div>`;
}
