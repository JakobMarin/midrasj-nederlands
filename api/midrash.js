/**
 * Vercel Serverless Function – Midrasj uit Supabase
 * Vereist environment variables:
 * - SUPABASE_URL
 * - SUPABASE_ANON_KEY
 */
import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  const { book = 'genesis', chapter = '1' } = req.query;

  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY
  );

  try {
    const { data, error } = await supabase
      .from('midrash_passages')
      .select('*')
      .eq('book', book)
      .eq('chapter', parseInt(chapter))
      .order('verse_start');

    if (error) throw error;
    res.status(200).json(data || []);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}
