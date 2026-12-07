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
