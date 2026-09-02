const http = require('node:http');
const port = Number(process.env.AUDIT_PORT || 8082);
const metroPort = Number(process.env.METRO_PORT || 8081);
const html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Arus UI Audit</title><style>html,body,#root{height:100%;margin:0}#root{display:flex;flex-direction:column}</style></head><body><div id="root"></div><script src="/scripts/audit-ui.bundle?platform=web&dev=true&hot=false"></script></body></html>';
http.createServer((req, res) => {
  if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(html); return; }
  const proxy = http.request({ hostname: '127.0.0.1', port: metroPort, path: req.url, method: req.method, headers: req.headers }, (response) => {
    res.writeHead(response.statusCode, response.headers);
    response.pipe(res);
  });
  proxy.on('error', () => { res.writeHead(502); res.end('Metro is not available.'); });
  req.pipe(proxy);
}).listen(port, '127.0.0.1', () => console.log(`UI audit: http://127.0.0.1:${port}`));
