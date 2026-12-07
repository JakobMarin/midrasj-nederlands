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
