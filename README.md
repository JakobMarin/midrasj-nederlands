# Midrasj Nederlands

Open-source project om de klassieke Midrasj beschikbaar te maken in helder Nederlands, gekoppeld aan de Openvertaling.

## Stack
- **Frontend**: statische HTML (GitHub Pages of Vercel)
- **API**: Vercel Serverless Functions
- **Database**: Supabase (PostgreSQL)
- **Bijbeltekst**: Openvertaling API
- **Bron Midrasj**: Sefaria

## Deployen op Vercel
1. Importeer deze GitHub-repo in Vercel.
2. Zet de volgende Environment Variables:
   - `OPENVERTALING_API_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
3. Deploy.

## Database
Voer `database/schema.sql` uit in de Supabase SQL Editor.

## Lokaal ontwikkelen
Zie eerdere instructies of gebruik `vercel dev`.

## Kanttekeningen en tekstverwijzingen
`/api/chapter` vraagt bij Openvertaling `notes=1&refs=1&format=html` op: per vers de kanttekeningen
(uitklapbaar onder het vers) en de tekstverwijzingen (blauw, klikbaar). Een verwijzing laadt het
hoofdstuk in dezelfde pagina via een hash zoals `#psalmen/33/6` (hetzelfde formaat als de
Openvertaling-lezer); het ↗-icoontje opent de passage op openvertaling.nl.
Parallelle plaatsen (UBS, CC BY-SA 4.0) worden met bronvermelding getoond als de API ze meegeeft.

Tests: `node --test test/chapter.test.mjs`

## Midrasj per vers
De midrasj-kolom is gegroepeerd per vers (`Vers 5`; passages die meerdere verzen beslaan staan onder hun
`verse_start` met een label `Vers 2–5`; passages die ≥10 verzen beslaan staan onder "Hele hoofdstuk").
Binnen een vers sorteren we numeriek op parasja en sectie uit `sefaria_ref`. Bij elk vers staat een knop
"Midrasj (n)" (ook het versnummer is klikbaar) die naar de passages scrolt en ze markeert. Elke passage toont
3 regels en klapt open met klik of de knop "Meer lezen"/"Minder". Tests: `node --test test/chapter.test.mjs`.

Op desktop (twee kolommen) blijft de bijbeltekst plakken (`position: sticky`) en volgt automatisch het
midrasj-vers dat bovenaan in beeld is. Handmatig scrollen in de bijbelkolom pauzeert die sync een paar seconden.
Op mobiel verschijnt bij de midrasj een vaste balk met het huidige vers (2 regels, tik om uit te klappen of naar het vers te springen).

## Rashi-commentaar (Genesis 1)
Naast de midrasj kan de commentaarkolom Rashi tonen. Boven de kolom staat een keuze **Midrasj / Rashi / Beide**
(bewaard in `localStorage` onder `midrasj-bron`; `?bron=rashi|midrasj|beide` in de URL wint daarvan en laat de
hash-routing zoals `#genesis/1/26` intact). Bij "Beide" staat per vers eerst *Rashi* en dan *Midrasj*, elk met een eigen label.

- **Tabel** `rashi_comments` (zie `database/schema.sql`): `sefaria_ref` (uniek, bv. `Rashi_on_Genesis.1.26.1`), `book`, `chapter`, `verse`,
  `comment_index`, `dibur_hamatchil` (Hebreeuwse lemma), `dibur_hamatchil_nl` (Nederlandse weergave van de lemma), `hebrew_text`, `english_text`,
  `dutch_text`, `status`. RLS: anonieme lezers zien alleen `status = 'published'`.
- **API** `/api/rashi?book=genesis&chapter=1` (zelfde patroon als `/api/midrash`, zonder `english_text`).
- **Data**: `data/rashi/genesis-1.json` en `database/seed-rashi-genesis-1.sql` (55 commentaren). Hebreeuws en Engels komen uit
  *Pentateuch with Rashi’s Commentary* van M. Rosenbaum en A.M. Silbermann (Londen, 1929–1934, Public Domain) via Sefaria;
  de Nederlandse tekst is een eigen vertaling daarvan en kan nog door een kenner worden nagelezen.
- Bij Rashi geldt dezelfde 3-regel-weergave, "Meer lezen", sticky bijbelkolom en mobiele versbalk als bij de midrasj; het Hebreeuws is uitklapbaar.

## Alle bijbelboeken, boekenkiezer en navigatie
De site toont alle 82 boeken van de OpenVertaling (Oude Testament, Apocriefen, Nieuwe Testament) via `/api/chapter`
(kanttekeningen, verwijzingen, kopjes en hoofdstuk-samenvatting; `headings=1`). Routing blijft `#boek/hoofdstuk[/vers[-vers]]`
met de slugs van de API (`#johannes/3/16`, `#psalmen/119`); kruisverwijzingen openen elk boek.

- **Kiezer** (knop "Johannes 1 ⌄" in de kop): zoeken op naam, afkorting of verwijzing (`joh`, `1 kor`, `joël`, `joh 3:16`),
  filter Alles / Oude Testament / Apocriefen / Nieuwe Testament, gekleurde tegels per groep met aantal hoofdstukken,
  "Verder lezen" (localStorage `midrasj-laatst`; alleen bewust gekozen hoofdstukken, de standaardpagina Genesis 1 telt niet mee)
  en daarna een hoofdstukkenraster (eenhoofdstuksboeken openen direct). Apocriefe boeken hebben niet altijd hoofdstuk 1
  (Esther (apocrief) loopt van 10 t/m 16); de kiezer gebruikt de echte nummers.
- **Vorige/volgende** (pijlen in de kop en onder de tekst) lopen over boekgrenzen heen. OT → NT gaat rechtstreeks (Maleachi 4 → Mattheüs 1);
  de apocriefen vormen een eigen reeks die aan beide kanten op die twee punten aansluit.
- **Commentaarkolom** (midrasj/Rashi + toggle) verschijnt alleen voor hoofdstukken in `COMMENTAAR_HOOFDSTUKKEN` (`js/boeken.js`, nu `genesis/1`);
  overal elders staat de bijbeltekst op leesbare breedte zonder kolom. Voeg een hoofdstuk daar toe zodra er data voor is.
- **Boekeninleidingen** ("Inleiding op …") komen uit `data/inleidingen/<slug>.json` (CC0, uit de open-vertaling-repository).
- **Data**: `js/boeken-data.js` (boeken, hoofdstukken, groepen) en `data/inleidingen/` worden gegenereerd met
  `node scripts/bouw-boeken.mjs` (haalt `boeken.json` en de boekbestanden van GitHub; optioneel een lokale kopie als argument).
  Afkortingen en groepering staan in dat script.

## Vaste kopbalk met banner en logo
De kopbalk (`.site-header`) is `position: fixed` bovenaan en 72px hoog (was ±190px). Achtergrond: de banner met thorarol en
Statenbijbel (`assets/header-banner.webp`, mobiel `header-banner-768.webp`), `background-size: cover`, `background-position: left 66%`
(zodat de onderkant van de rol en het boek in de smalle strook zichtbaar zijn), met een donkere waas rechts voor de leesbaarheid van de knoppen.
Links staat het logo (`assets/logo.webp`, witte achtergrond verwijderd) met het woordmerk "Midrasj"; het is de Home-knop naar `#genesis/1`
(label "Naar Genesis 1") en scrollt naar de bovenkant. Favicon: `assets/favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`.
De hoofdstuktitel (broodkruimel, h1, links) staat onder de balk en scrollt mee.
De hoogte staat in `--header-h` (JS werkt hem bij via ResizeObserver). De sticky bijbelkolom, de bron-toggle, de mobiele versbalk en de
`scroll-margin-top` van verzen en commentaargroepen tellen die hoogte mee.
Het woordmerk naast het logo luidt "Bijbel ספרים" (Hebreeuws in `<span lang="he" dir="rtl">`, lettertype Noto Serif Hebrew e.d.).
Op mobiel is de ruimte tussen de hoofdstuklinks en de samenvatting verkleind tot ongeveer 8px (kleinere padding boven de bijbelkolom, geen marge boven de samenvatting).
