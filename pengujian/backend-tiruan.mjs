// Backend tiruan (stub) pengganti project Supabase untuk pengujian DUPL Obibi.
//  - Basis data : PostgreSQL sungguhan (PGlite) + migrasi asli dari repositori + Row Level Security
//  - /rest/v1   : bagian PostgREST yang dipakai aplikasi (select, filter, insert, update, delete, rpc)
//  - /auth/v1   : alur OAuth PKCE Supabase Auth; halaman persetujuan Google diganti halaman simulasi
// Pakai: node backend-tiruan.mjs <folder-app> [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const APP = process.argv[2];
const PORT = Number(process.argv[3] ?? 54321);
const require = createRequire(path.join(process.env.PAKET_UJI ?? import.meta.dirname, 'package.json'));
const impor = async (nama) => import(pathToFileURL(require.resolve(nama)).href);
const { PGlite } = await impor('@electric-sql/pglite');
const { vector } = await impor('@electric-sql/pglite-pgvector');

// ---------- basis data ----------
const db = new PGlite({ extensions: { vector } });
await db.exec("SET TIME ZONE 'UTC'"); // sama dengan Supabase
await db.exec(fs.readFileSync(path.join(import.meta.dirname, 'skema-uji.sql'), 'utf8'));
for (const m of ['20241121000000_create_embeddings_tables', 'create_push_subscriptions_table', 'fix_generate_daily_reminders_timezone',
  'fix_timezone_reminder_generation', 'fix_upcoming_reminders_view', 'fix_get_user_medication_stats_timezone']) {
  await db.exec(fs.readFileSync(path.join(APP, 'supabase', 'migrations', `${m}.sql`), 'utf8'));
}
await db.exec(`GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
  GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public, auth TO anon, authenticated;`);

// ---------- JWT & sesi ----------
const RAHASIA = 'rahasia-lingkungan-uji';
const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
const tandaTangan = (s) => crypto.createHmac('sha256', RAHASIA).update(s).digest('base64url');
function buatJwt(user) {
  const now = Math.floor(Date.now() / 1000);
  const isi = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated', iat: now, exp: now + 3600 })}`;
  return `${isi}.${tandaTangan(isi)}`;
}
function bacaJwt(req) {
  const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
  const [h, p, s] = token.split('.');
  if (!s || tandaTangan(`${h}.${p}`) !== s) return null;
  const klaim = JSON.parse(Buffer.from(p, 'base64url').toString());
  return klaim.exp > Date.now() / 1000 ? klaim : null;
}
const AKUN = {
  siti: { email: 'siti.uji@example.com', nama: 'Siti Aminah (Akun Uji)', picture: '/assets/img/logo/block71_logo.png' },
  budi: { email: 'budi.uji@example.com', nama: 'Budi Santoso (Akun Uji)', picture: '/assets/img/logo/block71_logo.png' },
  tanpafoto: { email: 'tanpafoto.uji@example.com', nama: 'Akun Tanpa Foto', picture: undefined },
};
const kodeOtorisasi = new Map(); // code -> { user, challenge }
const refresh = new Map();
async function ambilAtauBuatUser(kunci) {
  // akun di luar daftar dibuat otomatis supaya tiap kelompok uji punya data terpisah
  const a = AKUN[kunci] ?? { email: `${kunci}.uji@example.com`, nama: `Akun Uji ${kunci}`, picture: AKUN.siti.picture };
  const meta = { full_name: a.nama, name: a.nama, picture: a.picture, avatar_url: a.picture };
  const r = await db.query(`INSERT INTO auth.users (email, raw_user_meta_data) VALUES ($1, $2)
    ON CONFLICT (email) DO UPDATE SET raw_user_meta_data = excluded.raw_user_meta_data RETURNING *`, [a.email, JSON.stringify(meta)]);
  return r.rows[0];
}
const bentukUser = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, user_metadata: u.raw_user_meta_data,
  app_metadata: { provider: 'google', providers: ['google'] }, identities: [], created_at: u.created_at });
function bentukSesi(u) {
  const rt = crypto.randomUUID();
  refresh.set(rt, u);
  return { access_token: buatJwt(u), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: rt, user: bentukUser(u) };
}
const halamanSimulasi = (q) => `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Simulasi Penyedia Login</title><style>
body{font-family:Segoe UI,Arial;background:#f3f4f6;display:grid;place-items:center;height:100vh;margin:0}main{background:#fff;border:1px solid #d1d5db;border-radius:12px;padding:32px;width:400px}
.tanda{background:#fef3c7;border:1px solid #f59e0b;padding:8px 12px;border-radius:8px;font-size:13px}a{display:block;border:1px solid #d1d5db;border-radius:8px;padding:12px;margin-top:10px;color:#111;text-decoration:none}a.batal{text-align:center;color:#b91c1c}</style></head>
<body><main><p class="tanda"><b>LINGKUNGAN UJI</b> &ndash; halaman ini mensimulasikan persetujuan akun Google. Bukan halaman Google.</p><h2>Pilih akun uji</h2>
${Object.entries(AKUN).map(([k, a]) => `<a id="akun-${k}" href="/auth/v1/simulasi?akun=${k}&${q}"><b>${a.nama}</b><br><small>${a.email}</small></a>`).join('')}
<a id="batal" class="batal" href="/auth/v1/simulasi?batal=1&${q}">Batalkan</a></main></body></html>`;

// ---------- PostgREST mini ----------
const RELASI = { // tabel -> embed -> SQL
  reminders: { medication: '(SELECT row_to_json(m) FROM medications m WHERE m.id = t.medication_id)' },
  medications: { schedules: "(SELECT coalesce(json_agg(s), '[]') FROM medication_schedules s WHERE s.medication_id = t.id)" },
};
const nama = (s) => { if (!/^[a-z_][a-z0-9_]*$/i.test(s)) throw Object.assign(new Error(`nama tidak sah: ${s}`), { code: 'PGRST100' }); return `"${s}"`; };
const OP = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };
function filter(q, par) {
  const w = [];
  for (const [k, v] of q) {
    if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(k)) continue;
    const [, op, isi] = v.match(/^([a-z]+)\.(.*)$/s) ?? [];
    if (OP[op]) { par.push(isi); w.push(`t.${nama(k)}::text ${OP[op]} $${par.length}`.replace('::text', OP[op] === '=' ? '::text' : '')); }
    else if (op === 'in') { par.push(isi.slice(1, -1).split(',').map((x) => x.replace(/^"|"$/g, ''))); w.push(`t.${nama(k)}::text = ANY($${par.length})`); }
    else if (op === 'is') w.push(`t.${nama(k)} IS ${isi === 'null' ? 'NULL' : isi === 'true' ? 'TRUE' : 'FALSE'}`);
    else throw Object.assign(new Error(`operator tidak didukung: ${k}=${v}`), { code: 'PGRST100' });
  }
  return w.length ? ` WHERE ${w.join(' AND ')}` : '';
}
function kolom(tabel, select) {
  const s = (select ?? '*').replace(/\s/g, '');
  const bagian = s.match(/[^,()]+(\([^)]*\))?/g) ?? ['*'];
  return bagian.map((b) => {
    const e = b.match(/^(\w+):\w+\(.*\)$/);
    if (e) return `${RELASI[tabel][e[1]]} AS ${nama(e[1])}`;
    return b === '*' ? 't.*' : `t.${nama(b)}`;
  }).join(', ');
}
async function rest(req, tabel, q, body, tx) {
  const tunggal = (req.headers.accept ?? '').includes('vnd.pgrst.object');
  const prefer = req.headers.prefer ?? '';
  const par = [];
  let sql;
  if (req.method === 'GET') {
    const w = filter(q, par);
    const urut = q.get('order')?.split(',').map((o) => { const [k, arah] = o.split('.'); return `t.${nama(k)} ${arah === 'desc' ? 'DESC' : 'ASC'}`; }).join(', ');
    sql = `SELECT ${kolom(tabel, q.get('select'))} FROM ${nama(tabel)} t${w}${urut ? ` ORDER BY ${urut}` : ''}${q.get('limit') ? ` LIMIT ${Number(q.get('limit'))}` : ''}`;
  } else if (req.method === 'POST') {
    const baris = Array.isArray(body) ? body : [body];
    const kol = [...new Set(baris.flatMap((b) => Object.keys(b)))].map(nama).join(', ');
    par.push(JSON.stringify(baris));
    const konflik = prefer.includes('merge-duplicates')
      ? ` ON CONFLICT (${q.get('on_conflict').split(',').map(nama).join(',')}) DO UPDATE SET ${kol.split(', ').map((c) => `${c} = excluded.${c}`).join(', ')}` : '';
    sql = `INSERT INTO ${nama(tabel)} AS t (${kol}) SELECT ${kol} FROM json_populate_recordset(null::${nama(tabel)}, $1::json)${konflik} RETURNING t.*`;
  } else if (req.method === 'PATCH') {
    par.push(JSON.stringify(body));
    const kol = Object.keys(body).map(nama);
    const w = filter(q, par);
    sql = `UPDATE ${nama(tabel)} t SET ${kol.map((c) => `${c} = b.${c}`).join(', ')} FROM json_populate_record(null::${nama(tabel)}, $1::json) b${w} RETURNING t.*`;
  } else sql = `DELETE FROM ${nama(tabel)} t${filter(q, par)} RETURNING t.*`;

  const bungkus = req.method === 'GET' ? `SELECT coalesce(json_agg(x), '[]')::text AS j FROM (${sql}) x` : `WITH x AS (${sql}) SELECT coalesce(json_agg(x), '[]')::text AS j FROM x`;
  const hasil = JSON.parse((await tx.query(bungkus, par)).rows[0].j);
  if (tunggal) {
    if (hasil.length !== 1) throw Object.assign(new Error('JSON object requested, multiple (or no) rows returned'), { code: 'PGRST116', status: 406 });
    return hasil[0];
  }
  return req.method === 'GET' || prefer.includes('return=representation') ? hasil : undefined;
}
async function rpc(fungsi, arg, tx) {
  const k = Object.keys(arg ?? {});
  const teks = k.map((x, i) => `${nama(x)} := $${i + 1}`).join(', ');
  const set = (await tx.query('SELECT proretset FROM pg_proc WHERE proname = $1 LIMIT 1', [fungsi])).rows[0];
  if (!set) throw Object.assign(new Error(`Could not find the function public.${fungsi}`), { code: 'PGRST202', status: 404 });
  const nilai = k.map((x) => (typeof arg[x] === 'object' ? JSON.stringify(arg[x]) : arg[x]));
  const sql = set.proretset ? `SELECT coalesce(json_agg(x), '[]')::text AS j FROM ${nama(fungsi)}(${teks}) x` : `SELECT to_json(${nama(fungsi)}(${teks}))::text AS j`;
  return JSON.parse((await tx.query(sql, nilai)).rows[0].j ?? 'null');
}
const kodeHttp = (e) => e.status ?? ({ 42501: 403, 23505: 409, 23503: 409 }[e.code] ?? 400);

// ---------- server ----------
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const cors = { 'Access-Control-Allow-Origin': req.headers.origin ?? '*', 'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] ?? '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Expose-Headers': '*' };
  const kirim = (status, isi, h = {}) => {
    res.writeHead(status, { ...cors, 'Content-Type': typeof isi === 'string' ? 'text/html; charset=utf-8' : 'application/json', ...h });
    res.end(isi === undefined || status === 204 ? undefined : typeof isi === 'string' ? isi : JSON.stringify(isi));
  };
  if (req.method === 'OPTIONS') return kirim(204);
  let mentah = ''; for await (const c of req) mentah += c;
  const body = mentah ? JSON.parse(mentah) : undefined;
  const p = url.pathname, q = url.searchParams;
  try {
    // --- auth ---
    if (p === '/auth/v1/authorize') return kirim(200, halamanSimulasi(new URLSearchParams({ redirect_to: q.get('redirect_to'), cc: q.get('code_challenge') ?? '' }).toString()));
    if (p === '/auth/v1/simulasi') {
      const tujuan = new URL(q.get('redirect_to'));
      if (q.get('batal')) { tujuan.searchParams.set('error', 'access_denied'); tujuan.searchParams.set('error_description', 'The user denied the request'); }
      else { const kode = crypto.randomUUID(); kodeOtorisasi.set(kode, { user: await ambilAtauBuatUser(q.get('akun')), challenge: q.get('cc') }); tujuan.searchParams.set('code', kode); }
      return kirim(302, '', { Location: tujuan.toString() });
    }
    if (p === '/auth/v1/token') {
      if (q.get('grant_type') === 'pkce') {
        const k = kodeOtorisasi.get(body.auth_code);
        kodeOtorisasi.delete(body.auth_code);
        const cocok = k && crypto.createHash('sha256').update(body.code_verifier ?? '').digest('base64url') === k.challenge;
        return cocok ? kirim(200, bentukSesi(k.user)) : kirim(403, { code: 403, error_code: 'flow_state_not_found', msg: 'invalid flow state, no valid flow state found' });
      }
      const u = refresh.get(body.refresh_token);
      return u ? kirim(200, bentukSesi(u)) : kirim(400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' });
    }
    if (p === '/auth/v1/user') {
      const klaim = bacaJwt(req);
      if (!klaim) return kirim(403, { code: 403, error_code: 'bad_jwt', msg: 'invalid JWT' });
      return kirim(200, bentukUser((await db.query('SELECT * FROM auth.users WHERE id = $1', [klaim.sub])).rows[0]));
    }
    if (p === '/auth/v1/logout') return kirim(204);

    // --- khusus penguji: baca/siapkan data langsung sebagai pemilik basis data ---
    if (p === '/uji/kosongkan') { await db.exec('TRUNCATE auth.users, resources CASCADE'); return kirim(200, { ok: true }); }
    if (p === '/uji/sql') { const r = await db.query(body.sql, body.par ?? []); return kirim(200, r.rows); }

    // --- rest ---
    if (p.startsWith('/rest/v1/')) {
      const klaim = bacaJwt(req);
      const hasil = await db.transaction(async (tx) => {
        await tx.query("SELECT set_config('request.jwt.claims', $1, true)", [klaim ? JSON.stringify(klaim) : '']);
        await tx.exec(`SET LOCAL ROLE ${klaim ? 'authenticated' : 'anon'}`);
        const target = p.slice('/rest/v1/'.length);
        return target.startsWith('rpc/') ? rpc(target.slice(4), body, tx) : rest(req, target, q, body, tx);
      });
      return hasil === undefined ? kirim(204) : kirim(req.method === 'POST' && !p.includes('/rpc/') ? 201 : 200, hasil);
    }
    kirim(404, { message: `tidak ada: ${p}` });
  } catch (e) {
    kirim(kodeHttp(e), { code: e.code ?? 'XX000', message: e.message, details: e.detail ?? null, hint: e.hint ?? null });
  }
}).listen(PORT, () => console.log(`backend tiruan siap di http://localhost:${PORT}`));
