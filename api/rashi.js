/**
 * Vercel Serverless Function – Rashi-commentaar uit Supabase (tabel rashi_comments)
 * Vereist environment variables:
 * - SUPABASE_URL
 * - SUPABASE_ANON_KEY
 * Antwoord: array van gepubliceerde commentaren, gesorteerd op vers en volgnummer.
 */
const COLUMNS = 'id,sefaria_ref,book,chapter,verse,comment_index,dibur_hamatchil,dibur_hamatchil_nl,hebrew_text,dutch_text,status';

export function makeHandler(getClient) {
  return async function handler(req, res) {
    const { book = 'genesis', chapter = '1' } = req.query || {};
    const ch = Number.parseInt(chapter, 10);
    if (!/^[a-z0-9]{1,40}$/.test(String(book)) || !Number.isInteger(ch) || ch < 1 || ch > 200) {
      res.status(400).json({ error: 'invalid_request' });
      return;
    }
    try {
      const supabase = await getClient();
      const { data, error } = await supabase
        .from('rashi_comments')
        .select(COLUMNS)
        .eq('book', book)
        .eq('chapter', ch)
        .eq('status', 'published')
        .order('verse')
        .order('comment_index');
      if (error) throw error;
      res.setHeader?.('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      res.status(200).json(data || []);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  };
}

export default makeHandler(async () => {
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
});
