/**
 * Client voor Openvertaling API
 * Zie https://openvertaling.nl/views/api/api.view.html
 */
export async function getChapter(book: string, chapter: number, apiKey: string) {
  const url = `https://openvertaling.nl/api/endpoints/v1.php?req=chapter&book=${book}&chapter=${chapter}`;
  const res = await fetch(url, {
    headers: { 'X-Api-Key': apiKey }
  });
  if (!res.ok) throw new Error(`Openvertaling API error: ${res.status}`);
  return res.json();
}

export async function getPassage(ref: string, apiKey: string) {
  const url = `https://openvertaling.nl/api/endpoints/v1.php?req=passage&ref=${encodeURIComponent(ref)}`;
  const res = await fetch(url, {
    headers: { 'X-Api-Key': apiKey }
  });
  if (!res.ok) throw new Error(`Openvertaling API error: ${res.status}`);
  return res.json();
}
