/**
 * Boekenlijst, zoeken, navigatie tussen hoofdstukken en "verder lezen".
 * Pure functies (geen DOM), zodat ze ook in Node te testen zijn.
 * De data (js/boeken-data.js) wordt gegenereerd door scripts/bouw-boeken.mjs.
 */
import { BOEKEN, GROEPEN } from './boeken-data.js';

export { BOEKEN, GROEPEN };

export const TESTAMENTEN = [
  { id: 'OT', titel: 'Oude Testament', kort: 'Oude Testament' },
  { id: 'AP', titel: 'Apocriefen', kort: 'Apocriefen' },
  { id: 'NT', titel: 'Nieuwe Testament', kort: 'Nieuwe Testament' },
];

/** Hoofdstukken waarvoor we midrasj/Rashi hebben; alleen daar tonen we de commentaarkolom. */
export const COMMENTAAR_HOOFDSTUKKEN = ['genesis/1'];
export const heeftCommentaar = (book, chapter) => COMMENTAAR_HOOFDSTUKKEN.includes(`${book}/${chapter}`);

export const LAATST_KEY = 'midrasj-laatst';

const BY_SLUG = new Map(BOEKEN.map((b) => [b.slug, b]));

export const getBoek = (slug) => BY_SLUG.get(String(slug ?? '')) ?? null;
export const aantalHoofdstukken = (b) => b.h[1] - b.h[0] + 1;
export const hoofdstukken = (b) => Array.from({ length: aantalHoofdstukken(b) }, (_, i) => b.h[0] + i);
export const heeftHoofdstuk = (b, n) => !!b && Number.isInteger(n) && n >= b.h[0] && n <= b.h[1];
export const testamentLabel = (t) => TESTAMENTEN.find((x) => x.id === t)?.titel ?? 'Oude Testament';

/** Boeken per testament en groep, in boekvolgorde: [{ testament, groepen: [{ id, titel, boeken }] }]. */
export function boekenPerGroep(boeken = BOEKEN) {
  return TESTAMENTEN.map((t) => ({
    ...t,
    groepen: GROEPEN.filter((g) => g.testament === t.id)
      .map((g) => ({ ...g, boeken: boeken.filter((b) => b.groep === g.id) }))
      .filter((g) => g.boeken.length),
  })).filter((t) => t.groepen.length);
}

/* ---------- Zoeken ---------- */

/** Kleine letters, zonder accenten, zonder spaties en leestekens: "1 Joh." → "1joh", "Joël" → "joel". */
export function normaliseer(s) {
  return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

const woorden = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

// Extra schrijfwijzen die mensen intikken en die niet een voorvoegsel van naam of afkorting zijn.
const ALIAS = {
  psalmen: ['psalm', 'ps'], mattheus: ['mat', 'mt', 'matteus'], markus: ['mar', 'mc', 'marcus'], lukas: ['luc', 'lc', 'lucas'],
  johannes: ['jn', 'joh'], handelingen: ['hand', 'acts'], openbaring: ['openb', 'apoc', 'apokalyps'], '1korinthiers': ['1cor', '1korinte'],
  '2korinthiers': ['2cor', '2korinte'], efeziers: ['ef', 'efez'], hebreeen: ['hebr', 'heb'], '1tessalonicensen': ['1tes', '1thes'],
  '2tessalonicensen': ['2tes', '2thes'], klaagliederen: ['klaagl', 'klg'], hooglied: ['hoogl', 'hl'], prediker: ['pred', 'ekklesiastes'],
  jezussirach: ['sirach', 'siracide'], boekderwijsheid: ['wijsheid', 'wijsh'], deuteronomium: ['deut', 'dt'], numeri: ['num', 'numeri', 'numberi'],
};

/**
 * Score van een boek voor een zoekterm (lager = beter); null = geen treffer.
 * 0 afkorting gelijk · 1 naam begint ermee · 2 een woord in de naam begint ermee (bv. "joh" → "1 Johannes")
 * 3 afkorting of alias begint ermee · 4 komt ergens in de naam voor
 */
export function boekScore(b, q) {
  const n = normaliseer(q);
  if (!n) return null;
  const afk = normaliseer(b.afk);
  const naam = normaliseer(b.naam);
  const alias = (ALIAS[b.slug] || []).map(normaliseer);
  if (afk === n || normaliseer(b.slug) === n || alias.includes(n)) return 0;
  if (naam.startsWith(n)) return 1;
  if (woorden(b.naam).some((w) => w.startsWith(n))) return 2;
  if (afk.startsWith(n) || alias.some((a) => a.startsWith(n))) return 3;
  if (naam.includes(n)) return 4;
  return null;
}

export function zoekBoeken(q, boeken = BOEKEN) {
  return boeken
    .map((b, i) => ({ b, s: boekScore(b, q), i }))
    .filter((x) => x.s !== null)
    .sort((x, y) => x.s - y.s || x.i - y.i)
    .map((x) => x.b);
}

/**
 * "Joh 3:16", "1 kor 13", "psalm119:105-106" → { boek, chapter, verse, verseEnd } of null.
 * Het boek moet bestaan en het hoofdstuk moet in dat boek voorkomen.
 */
export function parseVerwijzing(q) {
  const m = /^\s*(.*[^\d\s:.,;–-])\s*(\d{1,3})(?:\s*[:.,]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?\s*$/.exec(String(q ?? ''));
  if (!m) return null;
  const boek = zoekBoeken(m[1])[0];
  const chapter = Number(m[2]);
  if (!boek || !heeftHoofdstuk(boek, chapter)) return null;
  const verse = m[3] ? Number(m[3]) : null;
  const verseEnd = m[4] ? Number(m[4]) : verse;
  return { boek, chapter, verse, verseEnd };
}

/** "#johannes/3/16-18" */
export function hashVoor(book, chapter, verse = null, verseEnd = null) {
  let h = `#${book}/${chapter}`;
  if (verse != null) h += `/${verse}` + (verseEnd != null && verseEnd !== verse ? `-${verseEnd}` : '');
  return h;
}

/* ---------- Vorige / volgende hoofdstuk ---------- */

/**
 * Lezen volgt OT → NT. De apocriefen vormen een eigen reeks: die sluit aan op Maleachi 4 (vorige)
 * en Mattheüs 1 (volgende), zodat wie het OT uitleest niet ongevraagd in de apocriefen belandt.
 */
const flat = (boeken) => boeken.flatMap((b) => hoofdstukken(b).map((n) => ({ book: b.slug, chapter: n })));
const HOOFD = flat(BOEKEN.filter((b) => b.testament !== 'AP'));
const APOC = flat(BOEKEN.filter((b) => b.testament === 'AP'));
const posKey = (x) => `${x.book}/${x.chapter}`;
const HOOFD_POS = new Map(HOOFD.map((x, i) => [posKey(x), i]));
const APOC_POS = new Map(APOC.map((x, i) => [posKey(x), i]));
const OT_LAATSTE = HOOFD[HOOFD.findIndex((x) => getBoek(x.book).testament === 'NT') - 1];
const NT_EERSTE = HOOFD[HOOFD.findIndex((x) => getBoek(x.book).testament === 'NT')];

export function vorigHoofdstuk(book, chapter) {
  const k = `${book}/${chapter}`;
  if (APOC_POS.has(k)) { const i = APOC_POS.get(k); return i > 0 ? APOC[i - 1] : OT_LAATSTE; }
  const i = HOOFD_POS.get(k);
  return i > 0 ? HOOFD[i - 1] : null;
}

export function volgendHoofdstuk(book, chapter) {
  const k = `${book}/${chapter}`;
  if (APOC_POS.has(k)) { const i = APOC_POS.get(k); return i < APOC.length - 1 ? APOC[i + 1] : NT_EERSTE; }
  const i = HOOFD_POS.get(k);
  return i !== undefined && i < HOOFD.length - 1 ? HOOFD[i + 1] : null;
}

export const hoofdstukLabel = (x) => (x ? `${getBoek(x.book)?.naam ?? x.book} ${x.chapter}` : '');

/* ---------- Verder lezen (localStorage) ---------- */

export function leesLaatst(storage) {
  try {
    const v = JSON.parse(storage.getItem(LAATST_KEY));
    const b = getBoek(v?.book);
    return b && heeftHoofdstuk(b, Number(v.chapter)) ? { book: b.slug, chapter: Number(v.chapter) } : null;
  } catch { return null; }
}

export function bewaarLaatst(storage, book, chapter) {
  try { storage.setItem(LAATST_KEY, JSON.stringify({ book, chapter })); } catch { /* privémodus */ }
}
