/**
 * Simpele lokale proxy voor Openvertaling API
 * Start met: node proxy/server.js
 * Vereist: OPENVERTALING_API_KEY in omgeving of .env
 */
const http = require('http');
const https = require('https');
const url = require('url');

const API_KEY = process.env.OPENVERTALING_API_KEY;
const PORT = 3001;

if (!API_KEY) {
  console.error('Zet OPENVERTALING_API_KEY in de omgeving');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');

  const parsed = url.parse(req.url, true);
  if (parsed.pathname !== '/chapter') {
    res.writeHead(404);
    return res.end(JSON.stringify({ error: 'Not found' }));
  }

  const { book = 'genesis', chapter = '1' } = parsed.query;
  const apiUrl = `https://openvertaling.nl/api/endpoints/v1.php?req=chapter&book=${book}&chapter=${chapter}`;

  https.get(apiUrl, { headers: { 'X-Api-Key': API_KEY } }, (apiRes) => {
    let data = '';
    apiRes.on('data', chunk => data += chunk);
    apiRes.on('end', () => {
      res.writeHead(apiRes.statusCode);
      res.end(data);
    });
  }).on('error', err => {
    res.writeHead(500);
    res.end(JSON.stringify({ error: err.message }));
  });
});

server.listen(PORT, () => {
  console.log(`Proxy draait op http://localhost:${PORT}/chapter?book=genesis&chapter=1`);
});
