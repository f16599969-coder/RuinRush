// Local development only. Serve just the game and the two installed Three.js runtime modules.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files = ['index.html', 'main.mjs', 'race.mjs', 'audio.mjs', 'track.json',
  'node_modules/three/build/three.module.js', 'node_modules/three/build/three.core.js'];
const routes = new Map(files.map(file => ['/' + file, new URL(file, import.meta.url)]));
routes.set('/', routes.get('/index.html'));
const server = createServer(async (req, res) => {
  const file = routes.get(req.url.split('?')[0]);
  if (!file) return res.writeHead(404).end();
  const type = file.pathname.endsWith('.html') ? 'text/html'
    : file.pathname.endsWith('.json') ? 'application/json' : 'text/javascript';
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(500).end('Missing file. Install dependencies with npm install.');
  }
});
server.listen(Number(process.env.PORT || 6341), '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + '/');
});
