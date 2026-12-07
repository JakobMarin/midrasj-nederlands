# Architectuur

## Overzicht
- Frontend toont Openvertaling-tekst (via API) + Nederlandse Midrasj uit eigen database.
- On-demand vertaling: als Dutch text ontbreekt, haal Hebreeuws op via Sefaria en vertaal.
- Community-suggesties via de suggestions-tabel.

## API-koppelingen
- Openvertaling: `https://openvertaling.nl/api/endpoints/v1.php` (X-Api-Key vereist)
- Sefaria: `https://www.sefaria.org/api/v3/texts/{ref}` (keyless)

## Volgende stappen
1. Seed data voor Genesis 1 / Bereshit Rabbah 1
2. Minimale frontend (Next.js of static)
3. Zoekindex
