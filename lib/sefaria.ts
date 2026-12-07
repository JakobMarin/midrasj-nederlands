/**
 * Client voor Sefaria API (public domain Hebreeuwse teksten)
 */
export async function getText(ref: string) {
  const url = `https://www.sefaria.org/api/v3/texts/${encodeURIComponent(ref)}?lang=he`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Sefaria API error: ${res.status}`);
  return res.json();
}

export async function getLinks(ref: string) {
  const url = `https://www.sefaria.org/api/links/${encodeURIComponent(ref)}?category=Midrash`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Sefaria links error: ${res.status}`);
  return res.json();
}
