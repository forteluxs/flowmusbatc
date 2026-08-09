import http from 'node:http';

const PORT = 43123;
const server = http.createServer((req, res) => {
  if (req.url?.startsWith('/log')) {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const line = url.searchParams.get('line');
    if (line) {
      const decoded = decodeURIComponent(line);
      console.log(`[EXT] ${decoded}`);
    }
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Content-Type': 'text/plain'
    });
    res.end('ok');
  } else {
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Content-Type': 'text/plain'
    });
    res.end('FlowMusic Log Monitor running');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`🎵 FlowMusic Log Monitor listening on http://127.0.0.1:${PORT}`);
  console.log(`Waiting for extension logs...\n`);
});
