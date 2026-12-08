/**
 * Bouwt de boekenlijst (js/boeken-data.js) en de boekinleidingen (data/inleidingen/<slug>.json)
 * uit de open-vertaling-repository (CC0, https://github.com/code4missions/open-vertaling).
 *
 * Gebruik:  node scripts/bouw-boeken.mjs [map-met-lokale-kopie]
 * Zonder argument wordt alles van raw.githubusercontent.com gehaald (82 boekbestanden, ±80 MB).
 * Afkortingen en groepen staan hieronder; die komen niet uit de API.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = 'https://raw.githubusercontent.com/code4missions/open-vertaling/main';
const local = process.argv[2];

const AFK = {
  genesis: 'Gen', exodus: 'Ex', leviticus: 'Lev', numeri: 'Num', deuteronomium: 'Deut',
  jozua: 'Joz', richteren: 'Richt', ruth: 'Ruth', '1samuel': '1 Sam', '2samuel': '2 Sam', '1koningen': '1 Kon', '2koningen': '2 Kon',
  '1kronieken': '1 Kron', '2kronieken': '2 Kron', ezra: 'Ezra', nehemia: 'Neh', esther: 'Est',
  job: 'Job', psalmen: 'Ps', spreuken: 'Spr', prediker: 'Pred', hooglied: 'Hoogl',
  jesaja: 'Jes', jeremia: 'Jer', klaagliederen: 'Klaagl', ezechiel: 'Ez', daniel: 'Dan',
  hosea: 'Hos', joel: 'Joël', amos: 'Amos', obadja: 'Obad', jona: 'Jona', micha: 'Micha', nahum: 'Nah', habakuk: 'Hab',
  zefanja: 'Zef', haggai: 'Hag', zacharia: 'Zach', maleachi: 'Mal',
  '3ezra': '3 Ezra', '4ezra': '4 Ezra', tobit: 'Tob', judith: 'Judit', boekderwijsheid: 'Wijsh', jezussirach: 'Sir', baruch: 'Bar',
  estherapocrief: 'Est (ap.)', gebedvanazaria: 'Aza', gezangindevuuroven: 'Gez', susanna: 'Sus', belenddedraak: 'Bel', gebedvanmanasse: 'Man',
  '1makkabeeen': '1 Makk', '2makkabeeen': '2 Makk', '3makkabeeen': '3 Makk',
  mattheus: 'Matt', markus: 'Mark', lukas: 'Luk', johannes: 'Joh', handelingen: 'Hand', romeinen: 'Rom',
  '1korinthiers': '1 Kor', '2korinthiers': '2 Kor', galaten: 'Gal', efeziers: 'Ef', filippenzen: 'Filip', kolossenzen: 'Kol',
  '1tessalonicensen': '1 Thess', '2tessalonicensen': '2 Thess', '1timotheus': '1 Tim', '2timotheus': '2 Tim', titus: 'Tit', filemon: 'Filem',
  hebreeen: 'Hebr', jakobus: 'Jak', '1petrus': '1 Petr', '2petrus': '2 Petr', '1johannes': '1 Joh', '2johannes': '2 Joh', '3johannes': '3 Joh',
  judas: 'Jud', openbaring: 'Openb',
};

// Groep → slugs (in boekvolgorde). Het eerste getal is de groep-id die de CSS gebruikt.
const GROEPEN = [
  ['wet', 'OT', 'De wet', ['genesis', 'exodus', 'leviticus', 'numeri', 'deuteronomium']],
  ['geschiedenis', 'OT', 'Geschiedenis', ['jozua', 'richteren', 'ruth', '1samuel', '2samuel', '1koningen', '2koningen', '1kronieken', '2kronieken', 'ezra', 'nehemia', 'esther']],
  ['poezie', 'OT', 'Poëzie en wijsheid', ['job', 'psalmen', 'spreuken', 'prediker', 'hooglied']],
  ['grote-profeten', 'OT', 'Grote profeten', ['jesaja', 'jeremia', 'klaagliederen', 'ezechiel', 'daniel']],
  ['kleine-profeten', 'OT', 'Kleine profeten', ['hosea', 'joel', 'amos', 'obadja', 'jona', 'micha', 'nahum', 'habakuk', 'zefanja', 'haggai', 'zacharia', 'maleachi']],
  ['apocriefen', 'AP', 'Apocriefe boeken', ['3ezra', '4ezra', 'tobit', 'judith', 'boekderwijsheid', 'jezussirach', 'baruch', 'estherapocrief', 'gebedvanazaria', 'gezangindevuuroven', 'susanna', 'belenddedraak', 'gebedvanmanasse', '1makkabeeen', '2makkabeeen', '3makkabeeen']],
  ['evangelien', 'NT', 'Evangeliën', ['mattheus', 'markus', 'lukas', 'johannes']],
  ['nt-geschiedenis', 'NT', 'Geschiedenis', ['handelingen']],
  ['paulus', 'NT', 'Brieven van Paulus', ['romeinen', '1korinthiers', '2korinthiers', 'galaten', 'efeziers', 'filippenzen', 'kolossenzen', '1tessalonicensen', '2tessalonicensen', '1timotheus', '2timotheus', 'titus', 'filemon']],
  ['algemene-brieven', 'NT', 'Algemene brieven', ['hebreeen', 'jakobus', '1petrus', '2petrus', '1johannes', '2johannes', '3johannes', 'judas']],
  ['profetie', 'NT', 'Profetie', ['openbaring']],
];

async function readJson(rel) {
  if (local) return JSON.parse(readFileSync(join(local, rel), 'utf8'));
  const res = await fetch(`${RAW}/${rel}`);
  if (!res.ok) throw new Error(`${rel}: HTTP ${res.status}`);
  return res.json();
}

const index = await readJson('boeken.json');
const groupOf = new Map(GROEPEN.flatMap(([id, , , slugs]) => slugs.map((s) => [s, id])));
const out = [];
mkdirSync(join(ROOT, 'data/inleidingen'), { recursive: true });
for (const b of index) {
  const book = await readJson(`boeken/${b.slug}.json`);
  const nrs = book.chapters.map((c) => c.chapter);
  const first = nrs[0];
  const last = nrs[nrs.length - 1];
  if (nrs.length !== last - first + 1 || nrs.some((n, i) => n !== first + i)) throw new Error(`${b.slug}: hoofdstukken niet aaneengesloten`);
  if (!AFK[b.slug]) throw new Error(`${b.slug}: geen afkorting`);
  if (!groupOf.has(b.slug)) throw new Error(`${b.slug}: geen groep`);
  const grp = GROEPEN.find(([id]) => id === groupOf.get(b.slug));
  if (grp[1] !== b.testament) throw new Error(`${b.slug}: testament klopt niet met groep`);
  out.push({ slug: b.slug, naam: b.name, afk: AFK[b.slug], testament: b.testament, groep: groupOf.get(b.slug), h: [first, last] });
  if (book.intro) writeFileSync(join(ROOT, `data/inleidingen/${b.slug}.json`), JSON.stringify({ slug: b.slug, naam: b.name, inleiding: book.intro }) + '\n');
}
const groepen = GROEPEN.map(([id, testament, titel]) => ({ id, testament, titel }));
const src = `// Gegenereerd door scripts/bouw-boeken.mjs uit https://github.com/code4missions/open-vertaling (CC0). Niet met de hand wijzigen.
// h = [eerste, laatste hoofdstuk]; de hoofdstukken lopen niet altijd vanaf 1 (bv. Esther (apocrief) 10–16).
export const GROEPEN = [
${groepen.map((g) => ` ${JSON.stringify(g)},`).join('\n')}
];
export const BOEKEN = [
${out.map((b) => ` ${JSON.stringify(b)},`).join('\n')}
];
`;
writeFileSync(join(ROOT, 'js/boeken-data.js'), src);
console.log(`${out.length} boeken, ${GROEPEN.length} groepen`);
