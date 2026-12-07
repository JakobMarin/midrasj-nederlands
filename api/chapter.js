/**
 * Vercel Serverless Function
 * Haalt een hoofdstuk op van Openvertaling
 * Vereist environment variable: OPENVERTALING_API_KEY
 */
export default async function handler(req, res) {
  const { book = 'genesis', chapter = '1' } = req.query;
  const apiKey = process.env.OPENVERTALING_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'API key niet geconfigureerd' });
  }

  try {
    const response = await fetch(
      `https://openvertaling.nl/api/endpoints/v1.php?req=chapter&book=${book}&chapter=${chapter}`,
      { headers: { 'X-Api-Key': apiKey } }
    );

    if (!response.ok) {
      return res.status(response.status).json({ error: 'Openvertaling API fout' });
    }

    const data = await response.json();
    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}
