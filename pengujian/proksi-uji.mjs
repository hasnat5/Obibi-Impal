// Pengganti load balancer Vercel untuk uji lokal: browser -> :3100 (proksi ini) -> :3101 (aplikasi).
// Pada build produksi, /api/auth/callback mengalihkan ke https://<host> karena menganggap ada load balancer ber-TLS
// di depannya. Komputer uji tidak memakai TLS, jadi proksi ini mengganti awalan https menjadi http pada alamat pengalihan.
// Isi permintaan dan jawaban lain diteruskan apa adanya.
import http from 'node:http';

const [, , portProksi = '3100', portAplikasi = '3101'] = process.argv;
http.createServer((req, res) => {
  const terus = http.request({ host: '127.0.0.1', port: portAplikasi, path: req.url, method: req.method, headers: req.headers }, (r) => {
    const kepala = { ...r.headers };
    if (kepala.location) kepala.location = kepala.location.replace(`https://localhost:${portProksi}`, `http://localhost:${portProksi}`);
    res.writeHead(r.statusCode, kepala);
    r.pipe(res);
  });
  terus.on('error', (e) => { if (!res.headersSent) res.writeHead(502); res.end(e.message); });
  res.on('close', () => terus.destroy());
  req.pipe(terus);
}).listen(Number(portProksi), () => console.log(`proksi uji :${portProksi} -> :${portAplikasi}`));
