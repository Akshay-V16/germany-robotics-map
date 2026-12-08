// Local preview server. Run with:  npm start
// Opens the site at http://localhost:3000 and reloads the page whenever you save a file.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.csv': 'text/csv', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.md': 'text/plain' };
const RELOAD = `<script>new EventSource('/__reload').onmessage = () => location.reload();</script>`;
const clients = new Set();

http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  let file = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': (TYPES[ext] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(ext === '.html' ? buf.toString().replace('</body>', RELOAD + '</body>') : buf);
  });
}).listen(PORT, '0.0.0.0', () => {
  console.log('\n  Website running! Open one of these links:\n');
  console.log(`  On this computer:  http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces()))
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal)
      console.log(`  On your phone:     http://${a.address}:${PORT}   (phone must be on the same Wi-Fi)`);
  console.log('\n  Press Ctrl + C to stop.\n');
});

let timer;
const watched = ['index.html', 'style.css', 'app.js', 'data'];
for (const w of watched) {
  const p = path.join(ROOT, w);
  if (fs.existsSync(p)) fs.watch(p, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => clients.forEach(c => c.write('data: reload\n\n')), 150);
  });
}
