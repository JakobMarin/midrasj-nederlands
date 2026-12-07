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
