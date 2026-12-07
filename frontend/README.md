# Frontend Genesis 1

## Lokaal testen met echte API

1. Zet je API-sleutel:
   ```bash
   export OPENVERTALING_API_KEY=jouw-sleutel
   ```
   Of maak een `.env` en laad die (bijv. met `dotenv`).

2. Start de proxy:
   ```bash
   node proxy/server.js
   ```

3. Open `frontend/index.html` in je browser.

De pagina haalt Genesis 1 op via de proxy (sleutel blijft server-side) en toont de Midrasj ernaast.

## Volgende stappen
- Meer Midrasj-passages toevoegen
- Suggestieformulier
- Hosting (bijv. Vercel/Netlify met serverless function)
