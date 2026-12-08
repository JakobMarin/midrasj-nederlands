/**
 * Vercel Serverless Function
 * Haalt een hoofdstuk op van Openvertaling, inclusief kanttekeningen (`notes`),
 * tekstverwijzingen (`references`), opgemaakte tekst (`html`, met kanttekeningmarkeringen),
 * kopjes (`headings`) en de samenvatting van het hoofdstuk (`summary`).
 *
 * Query: book (slug, bv. genesis), chapter (nummer), verses (optioneel, bv. 16 of 16-18)
 * Vereist environment variable: OPENVERTALING_API_KEY
 */
import { sanitizeHtml } from '../lib/sanitize-html.js';

const API = 'https://openvertaling.nl/api/endpoints/v1.php';

export default async function handler(req, res) {
  const { book = 'genesis', chapter = '1', verses } = req.query;
  const apiKey = process.env.OPENVERTALING_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'API key niet geconfigureerd' });
  }
  if (!/^[a-z0-9]{1,40}$/.test(book) || !/^\d{1,3}$/.test(String(chapter))) {
    return res.status(400).json({ error: 'Ongeldig boek of hoofdstuk' });
  }
  if (verses !== undefined && !/^\d{1,3}(-\d{1,3})?$/.test(String(verses))) {
    return res.status(400).json({ error: 'Ongeldige verzen' });
  }

  const params = new URLSearchParams({
    req: 'chapter',
    book,
    chapter: String(chapter),
    notes: '1', // kanttekeningen per vers
    refs: '1', // tekstverwijzingen per vers
    format: 'html', // vers-html met kanttekeningmarkeringen
    headings: '1', // kopjes boven tekstgedeelten + samenvatting van het hoofdstuk
  });
  if (verses !== undefined) params.set('verses', String(verses));

  try {
    const response = await fetch(`${API}?${params}`, { headers: { 'X-Api-Key': apiKey } });
    const data = await response.json().catch(() => null);

    if (!response.ok || !data || data.result === '0') {
      return res.status(response.ok ? 502 : response.status).json({
        error: data?.error === 'not_found' ? 'not_found' : 'Openvertaling API fout',
      });
    }

    if (Array.isArray(data.verses)) {
      data.verses = data.verses.map((v) => ({
        ...v,
        html: v.html ? sanitizeHtml(v.html) : undefined,
        notes: Array.isArray(v.notes) ? v.notes : [],
        references: Array.isArray(v.references) ? v.references : [],
      }));
    }

    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}
