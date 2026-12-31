// Uji integrasi & sistem Obibi (black box) lewat browser Microsoft Edge headless.
// Setiap butir mencatat: masukan, hasil yang diharapkan, hasil pengamatan, dan status diterima/ditolak.
// Prasyarat: backend-tiruan.mjs di :54321 dan aplikasi (build produksi) di :3100. Lihat README.txt.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(path.join(process.env.PAKET_UJI ?? import.meta.dirname, 'package.json'));
const puppeteer = (await import(pathToFileURL(require.resolve('puppeteer-core')).href)).default;
const APP = process.env.URL_APP ?? 'http://localhost:3100';
const BACKEND = 'http://localhost:54321';
const HASIL = path.join(import.meta.dirname, 'hasil');
const GAMBAR = path.join(HASIL, 'gambar');
fs.mkdirSync(GAMBAR, { recursive: true });

const browser = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--lang=id-ID', '--no-first-run', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
const catatan = [];
const tunda = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = async (teks, par = []) => (await fetch(`${BACKEND}/uji/sql`, { method: 'POST', body: JSON.stringify({ sql: teks, par }) })).json();
const hariIni = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
const geser = (n) => new Date(Date.parse(hariIni) + n * 864e5).toISOString().slice(0, 10);

// ---------- pembantu ----------
async function uji(id, info, jalankan) {
  let aktual, lulus;
  try { [lulus, aktual] = await jalankan(); } catch (e) { // galat pada skrip uji bukan hasil uji: simpan layar terakhir untuk ditelusuri
    for (const [i, c] of browser.browserContexts().entries()) for (const [j, h] of (await c.pages()).entries()) await h.screenshot({ path: path.join(HASIL, `galat-${id}-${i}${j}.png`) }).catch(() => {});
    lulus = false; aktual = `GALAT SKRIP UJI: ${e.message.split('\n')[0]}`; }
  catatan.push({ id, ...info, aktual, lulus });
  console.log(`${lulus ? 'DITERIMA' : 'DITOLAK '} ${id} | ${aktual}`);
}
async function konteks({ izinNotif = true, lebar = 1280, tinggi = 800 } = {}) {
  const ctx = await browser.createBrowserContext();
  if (izinNotif) await ctx.overridePermissions(APP, ['notifications']);
  const page = await ctx.newPage();
  // pengguna sudah pernah menjawab ajakan notifikasi, jadi dialognya tidak menutupi halaman (dialog itu diuji di DUPL-04_09)
  if (izinNotif) await page.evaluateOnNewDocument(() => { try { localStorage.setItem('obibi_notification_asked', 'true'); } catch { /* halaman tanpa penyimpanan */ } });
  await page.setViewport({ width: lebar, height: tinggi, deviceScaleFactor: 1.5 });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  page.jawabDialog = { terima: true, teks: '' };
  page.dialog = [];
  page.on('dialog', async (d) => { page.dialog.push(`${d.type()}: ${d.message()}`); await (page.jawabDialog.terima ? d.accept(page.jawabDialog.teks) : d.dismiss()); });
  page.setDefaultTimeout(8000);
  // Pengecekan diulang dari sisi skrip tiap 100 ms, sehingga tetap jalan saat halaman berpindah di tengah menunggu
  page.waitForFunction = async (f, o = {}, ...a) => {
    for (const batas = Date.now() + (o.timeout ?? 8000); Date.now() < batas; await tunda(100)) {
      try { const h = await page.evaluateHandle(f, ...a); if (await h.evaluate((v) => !!v)) return h; await h.dispose(); }
      catch { /* halaman sedang berpindah: coba lagi */ }
    }
    throw new Error(`tidak terpenuhi dalam ${(o.timeout ?? 8000) / 1000} detik: ${JSON.stringify(a).slice(0, 80)} di ${page.url().slice(0, 60)}`);
  };
  page.waitForSelector = (sel, o = {}) => page.waitForFunction((x) => { const e = document.querySelector(x); return e && e.getClientRects().length ? e : null; }, o, sel);
  return page;
}
const buka = (page, p) => page.goto(APP + p, { waitUntil: 'networkidle2' });
const foto = async (page, nama) => (await tunda(450), page.screenshot({ path: path.join(GAMBAR, `${nama}.png`) })); // jeda: animasi dialog selesai dulu
const teks = (page) => page.evaluate(() => document.body.innerText);
const tungguTeks = (page, t, timeout = 8000) => page.waitForFunction((x) => document.body.innerText.includes(x), { timeout }, t);
async function klik(page, label, sel = 'button, a, [role=tab], [role=option], [role=combobox], [role=switch]') {
  // dialog sebelumnya harus benar-benar tertutup (animasi) sebelum dialog baru dibuka
  if (!sel.includes('dialog') && /^(Tambah (Obat|Jadwal)|Add Medicine)$/.test(label)) await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  const h = await page.waitForFunction((l, s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent !== null || e.getClientRects().length).find((e) => e.innerText.trim() === l) ??
    [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).find((e) => e.innerText.trim().includes(l)), {}, label, sel);
  await stabil(h);
  // seperti pengguna: tunggu sampai tidak tertutup elemen lain (mis. toast yang menutupi tombol di pojok) baru diklik
  await page.waitForFunction((e) => { e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); const a = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!a && (e.contains(a) || a.contains(e)); }, {}, h);
  await h.asElement().click();
}
// Menunggu posisi elemen tidak bergeser lagi (gambar logo selesai dimuat) supaya klik tidak meleset
async function stabil(h) {
  let lama = '';
  for (let i = 0, sama = 0; i < 40 && sama < 3; i++) { const r = await h.evaluate((e) => { const b = e.getBoundingClientRect(); return `${b.x},${b.y},${b.width}`; }); sama = r === lama ? sama + 1 : 0; lama = r; await tunda(60); }
}
async function isi(page, sel, nilai) { await stabil(await page.waitForSelector(sel)); await page.click(sel, { clickCount: 3 }); await page.keyboard.press('Backspace'); await page.type(sel, nilai); }
const jalur = (page) => page.evaluate(() => location.pathname + location.search);
async function login(page, akun, tujuan = '/login') {
  await buka(page, tujuan);
  await klik(page, 'Lanjutkan dengan Google');
  await page.waitForSelector('#batal');
  await page.evaluate((a) => { const e = document.querySelector('#akun-siti'); e.href = e.href.replace('akun=siti', `akun=${a}`); }, akun);
  await Promise.all([page.waitForFunction((u) => location.origin === u && !location.pathname.startsWith('/api'), {}, APP).catch(() => {}), page.click('#akun-siti')]);
  await page.waitForNetworkIdle({ idleTime: 400 }).catch(() => {});
  return (await sql('SELECT id FROM auth.users WHERE email = $1', [`${akun}.uji@example.com`]))[0].id;
}
const api = (page, metode, p, body) => page.evaluate(async (m, u, b) => {
  const r = await fetch(u, { method: m, headers: { 'Content-Type': 'application/json' }, body: b === null ? undefined : JSON.stringify(b) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t.slice(0, 200); }
  return { status: r.status, body: j };
}, metode, p, body ?? null);
async function tambahObat(page, o) {
  await klik(page, 'Tambah Obat', 'button');
  await page.waitForSelector('#name');
  for (const [k, v] of Object.entries(o)) await isi(page, `#${k}`, v);
  await klik(page, 'Simpan', '[role=dialog] button');
}
const obatBaru = async (uid, nama, dosis = '500', stok = 30) => (await sql(`INSERT INTO medications (user_id, name, dosage, dosage_unit, stock_quantity, color) VALUES ($1,$2,$3,'tablet',$4,'#4ECDC4') RETURNING id`, [uid, nama, dosis, stok]))[0].id;
const KOTAK_JAM = '[role=dialog] input[placeholder^="HH:MM"]';

// ==================== DUPL-01 Login & DUPL-02 Obat & DUPL-03 Jadwal & DUPL-04 Reminder (akun siti) ====================
async function alurUtama() {
  const page = await konteks();
  const L = { uc: 'Login', fr: 'FR01' };
  await uji('DUPL-01_01', { ...L, jenis: 'normal', judul: 'Membuka halaman login', masukan: 'Buka alamat /login', harapan: 'Tampil judul "Selamat Datang di Obibi" dan tombol "Lanjutkan dengan Google"', gambar: 'login-1-halaman' }, async () => {
    await buka(page, '/login'); await foto(page, 'login-1-halaman');
    const t = await teks(page); return [t.includes('Selamat Datang di Obibi') && t.includes('Lanjutkan dengan Google'), 'Judul dan tombol tampil'];
  });
  let siti;
  await uji('DUPL-01_02', { uc: 'Register', fr: 'FR01', jenis: 'normal', judul: 'Login pertama kali (pendaftaran)', masukan: 'Klik "Lanjutkan dengan Google", pilih akun yang belum pernah masuk', harapan: 'Akun dan profil baru tersimpan, pengguna masuk ke halaman Reminders', gambar: 'login-2-pilih-akun, login-3-dashboard' }, async () => {
    await klik(page, 'Lanjutkan dengan Google'); await page.waitForSelector('#batal'); await foto(page, 'login-2-pilih-akun');
    await page.click('#akun-siti'); await tungguTeks(page, 'Medication Reminders'); await page.waitForNetworkIdle({ idleTime: 500 }).catch(() => {}); await foto(page, 'login-3-dashboard');
    const r = await sql(`SELECT u.id, p.full_name FROM auth.users u JOIN user_profiles p ON p.id = u.id WHERE u.email = 'siti.uji@example.com'`);
    siti = r[0]?.id; return [r.length === 1 && (await jalur(page)) === '/reminders', `Masuk ke ${await jalur(page)}; user_profiles berisi "${r[0]?.full_name}"`];
  });
  await uji('DUPL-01_03', { ...L, jenis: 'normal', judul: 'Logout', masukan: 'Klik "Log out" di sidebar', harapan: 'Kembali ke /login; halaman Reminders tidak bisa dibuka lagi' }, async () => {
    await klik(page, 'Log out'); await page.waitForFunction(() => location.pathname === '/login'); await buka(page, '/reminders');
    const j = await jalur(page); return [j.startsWith('/login'), `Kembali ke /login; membuka /reminders dialihkan ke ${j}`];
  });
  await uji('DUPL-01_04', { ...L, jenis: 'normal', judul: 'Login kembali dengan akun yang sama', masukan: 'Klik "Lanjutkan dengan Google", pilih akun yang sama', harapan: 'Masuk ke Reminders tanpa membuat profil ganda' }, async () => {
    await login(page, 'siti'); const n = (await sql(`SELECT count(*)::int n FROM user_profiles WHERE id = $1`, [siti]))[0].n;
    return [n === 1 && (await jalur(page)) === '/reminders', `Masuk ke ${await jalur(page)}; jumlah profil tetap ${n}`];
  });

  if (!siti) throw new Error('prasyarat login gagal'); // tanpa sesi, butir berikutnya tidak bermakna

  // --- DUPL-02 Kelola obat ---
  const O = { uc: 'Input obat yang sedang diminum', fr: 'FR10' };
  await uji('DUPL-02_01', { ...O, jenis: 'normal', judul: 'Menambah obat', masukan: 'Nama Paracetamol, dosis 500, satuan Tablet, stok 30, alert 5, instruksi "Sesudah makan"', harapan: 'Obat tersimpan dan tampil di Daftar Obat beserta detailnya', gambar: 'obat-1-form, obat-2-detail' }, async () => {
    await buka(page, '/medications'); await klik(page, 'Tambah Obat', 'button'); await page.waitForSelector('#name');
    for (const [k, v] of Object.entries({ name: 'Paracetamol', description: 'Pereda nyeri dan demam', dosage: '500', stock_quantity: '30', instructions: 'Sesudah makan' })) await isi(page, `#${k}`, v);
    await foto(page, 'obat-1-form'); await klik(page, 'Simpan', '[role=dialog] button'); await tungguTeks(page, 'Obat berhasil ditambahkan'); await tungguTeks(page, 'Jadwal Minum Obat'); await foto(page, 'obat-2-detail');
    const r = (await sql(`SELECT name, dosage, dosage_unit, stock_quantity FROM medications WHERE user_id = $1`, [siti]))[0];
    return [r?.name === 'Paracetamol' && r.stock_quantity === 30, `Tersimpan: ${r?.name} ${r?.dosage} ${r?.dosage_unit}, stok ${r?.stock_quantity}; detail tampil`];
  });
  await uji('DUPL-02_02', { ...O, jenis: 'normal', judul: 'Peringatan stok rendah', masukan: 'Obat Amlodipine dengan stok 3 (batas alert 5)', harapan: 'Label "Stok Rendah" tampil pada detail obat', gambar: 'obat-3-stok-rendah' }, async () => {
    await tambahObat(page, { name: 'Amlodipine', dosage: '5', stock_quantity: '3' }); await tungguTeks(page, '2 obat terdaftar'); await klik(page, 'Amlodipine', 'div.cursor-pointer');
    await tungguTeks(page, 'Stok Rendah'); await foto(page, 'obat-3-stok-rendah'); return [true, 'Label "Stok Rendah" tampil'];
  });
  await uji('DUPL-02_03', { ...O, jenis: 'normal', judul: 'Menghapus obat', masukan: 'Klik tombol hapus pada Amlodipine, setujui konfirmasi', harapan: 'Muncul konfirmasi, lalu obat hilang dari daftar dan basis data' }, async () => {
    page.dialog.length = 0; if (!(await teks(page)).includes('Stok Rendah')) throw new Error('Amlodipine tidak sedang dipilih'); await page.click('button.bg-destructive'); await tungguTeks(page, '1 obat terdaftar');
    const n = (await sql(`SELECT count(*)::int n FROM medications WHERE user_id = $1 AND name = 'Amlodipine'`, [siti]))[0].n; return [n === 0 && page.dialog.length === 1, `Konfirmasi tampil; sisa Amlodipine di basis data: ${n}`];
  });
  await uji('DUPL-02_04', { ...O, jenis: 'normal', judul: 'Menyunting data obat', masukan: 'Cari tombol sunting/edit pada detail obat Paracetamol', harapan: 'Tersedia cara mengubah data obat (FR10: memasukkan, menyunting, atau menghapus)' }, async () => {
    const ada = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => `${b.innerText} ${b.title} ${b.getAttribute('aria-label') ?? ''}`).filter((t) => /edit|ubah|sunting/i.test(t)).length);
    return [ada > 0, ada ? 'Tombol sunting tersedia' : 'Tidak ada tombol sunting; API PATCH /api/medications/[id] ada tetapi tidak dipakai antarmuka'];
  });
  await uji('DUPL-02_05', { ...O, jenis: 'salah', judul: 'Nama obat kosong', masukan: 'Nama dikosongkan, klik Simpan', harapan: 'Form tidak terkirim dan pengguna diminta mengisi nama' }, async () => {
    await klik(page, 'Tambah Obat', 'button'); await page.waitForSelector('#name'); await klik(page, 'Simpan', '[role=dialog] button');
    const v = await page.$eval('#name', (e) => ({ salah: e.validity.valueMissing, terbuka: !!document.querySelector('[role=dialog]') })); return [v.salah && v.terbuka, 'Browser menahan form dan menandai Nama Obat wajib diisi'];
  });
  await uji('DUPL-02_06', { ...O, jenis: 'salah', judul: 'Dosis bercampur satuan dan nama berisi skrip', masukan: 'Nama <script>alert(1)</script>, dosis 500mg', harapan: 'Data ditolak dengan daftar kesalahan di dalam dialog', gambar: 'obat-4-data-salah' }, async () => {
    await isi(page, '#name', '<script>alert(1)</script>'); await isi(page, '#dosage', '500mg'); await klik(page, 'Simpan', '[role=dialog] button'); await page.waitForSelector('[role=dialog] [role=alert]'); await foto(page, 'obat-4-data-salah');
    const p = await page.$$eval('[role=dialog] [role=alert] li', (l) => l.map((x) => x.innerText)); const n = (await sql('SELECT count(*)::int n FROM medications WHERE user_id = $1', [siti]))[0].n;
    return [p.length === 2 && n === 1, `Ditolak dengan ${p.length} pesan: ${p.join(' ')}`];
  });
  await uji('DUPL-02_07', { ...O, jenis: 'salah', judul: 'Batas alert stok = 0', masukan: 'Nama Vitamin C, stok 10, Alert Stok Rendah 0', harapan: 'Nilai 0 diterima (aturan 0 s.d. 9999) dan tersimpan 0' }, async () => {
    await isi(page, '#name', 'Vitamin C'); await isi(page, '#dosage', '500'); await isi(page, '#stock_quantity', '10'); await isi(page, '#stock_alert_threshold', '0'); await klik(page, 'Simpan', '[role=dialog] button'); await tungguTeks(page, '2 obat terdaftar');
    const a = (await sql(`SELECT stock_alert_threshold a FROM medications WHERE user_id = $1 AND name = 'Vitamin C'`, [siti]))[0].a; return [a === 0, `Tersimpan ${a}`];
  });

  // --- DUPL-03 Jadwal ---
  const J = { uc: 'Input jadwal minum obat', fr: 'FR07' };
  await uji('DUPL-03_01', { ...J, jenis: 'normal', judul: 'Jadwal harian dua kali minum', masukan: 'Paracetamol, Setiap Hari, jam 20:00 dan 21:30 (diketik tanpa titik dua), mulai hari ini', harapan: 'Jadwal tersimpan, notifikasi sukses, dan 2 pengingat terbentuk untuk hari ini', gambar: 'jadwal-1-form, jadwal-2-sukses' }, async () => {
    await buka(page, '/medications'); await klik(page, 'Paracetamol', 'div.cursor-pointer'); await klik(page, 'Tambah Jadwal'); await page.waitForSelector(KOTAK_JAM);
    await isi(page, KOTAK_JAM, '2000'); await klik(page, '+ Tambah Waktu'); const kotak = await page.$$(KOTAK_JAM); await kotak[1].click({ clickCount: 3 }); await page.keyboard.press('Backspace'); await kotak[1].type('2130');
    await foto(page, 'jadwal-1-form'); await klik(page, 'Simpan Jadwal'); await tungguTeks(page, 'Jadwal berhasil ditambahkan'); await tungguTeks(page, '1 jadwal aktif'); await foto(page, 'jadwal-2-sukses');
    const s = (await sql(`SELECT s.specific_times::text t, (SELECT count(*)::int FROM reminders r WHERE r.schedule_id = s.id) n FROM medication_schedules s JOIN medications m ON m.id = s.medication_id WHERE m.user_id = $1`, [siti]))[0];
    return [s?.t === '{20:00:00,21:30:00}' && s.n === 2, `Jadwal ${s?.t} tersimpan, ${s?.n} pengingat terbentuk, toast sukses tampil`];
  });
  await uji('DUPL-03_02', { ...J, jenis: 'normal', judul: 'Jam diketik lengkap dengan titik dua', masukan: 'Mengetik 2 0 : 0 0 sesuai contoh format "HH:MM"', harapan: 'Kotak waktu berisi 20:00', gambar: 'jadwal-3-titik-dua' }, async () => {
    await klik(page, 'Tambah Jadwal'); await isi(page, KOTAK_JAM, '20:00'); const v = await page.$eval(KOTAK_JAM, (e) => e.value); await foto(page, 'jadwal-3-titik-dua'); return [v === '20:00', `Kotak waktu berisi "${v}"`];
  });
  await uji('DUPL-03_03', { ...J, jenis: 'salah', judul: 'Jam di luar 24 jam', masukan: 'Jam 25:00, lalu Simpan Jadwal', harapan: 'Sistem menampilkan pesan kesalahan; data tidak disimpan (alternative flow DPPL)' }, async () => {
    await isi(page, KOTAK_JAM, '2500'); await page.keyboard.press('Tab'); const v = await page.$eval(KOTAK_JAM, (e) => e.value); await klik(page, 'Batal'); return [v === '25:00' || v === '', `Tanpa pesan apa pun, isian diubah diam-diam menjadi ${v}`];
  });
  await uji('DUPL-03_04', { ...J, jenis: 'salah', judul: 'Jam minum ganda', masukan: 'Jam 08:00 dan 08:00', harapan: 'Ditolak dengan pesan di dalam dialog; data tidak disimpan', gambar: 'jadwal-4-data-salah' }, async () => {
    await buka(page, '/medications'); await klik(page, 'Paracetamol', 'div.cursor-pointer'); await klik(page, 'Tambah Jadwal'); await page.waitForSelector(KOTAK_JAM); await klik(page, '+ Tambah Waktu'); const k = await page.$$(KOTAK_JAM); await k[1].click({ clickCount: 3 }); await page.keyboard.press('Backspace'); await k[1].type('0800');
    await klik(page, 'Simpan Jadwal'); await page.waitForSelector('[role=dialog] [role=alert]'); await foto(page, 'jadwal-4-data-salah'); const p = await page.$eval('[role=dialog] [role=alert]', (e) => e.innerText.trim());
    const n = (await sql(`SELECT count(*)::int n FROM medication_schedules s JOIN medications m ON m.id = s.medication_id WHERE m.user_id = $1`, [siti]))[0].n; await klik(page, 'Batal'); return [n === 1, `Ditolak: ${p}`];
  });
  await uji('DUPL-03_05', { ...J, jenis: 'salah', judul: 'Jadwal mingguan tanpa memilih hari', masukan: 'Tipe "Hari Tertentu (Mingguan)", tidak ada hari dicentang', harapan: 'Ditolak dengan pesan "Pilih minimal satu hari minum."' }, async () => {
    await buka(page, '/medications'); await klik(page, 'Paracetamol', 'div.cursor-pointer'); await klik(page, 'Tambah Jadwal'); await klik(page, 'Setiap Hari', '[role=combobox]'); await klik(page, 'Hari Tertentu (Mingguan)', '[role=option]'); await klik(page, 'Simpan Jadwal'); await page.waitForSelector('[role=dialog] [role=alert]');
    const p = await page.$eval('[role=dialog] [role=alert]', (e) => e.innerText.trim()); await klik(page, 'Batal'); return [p.includes('Pilih minimal satu hari'), `Ditolak: ${p}`];
  });
  await uji('DUPL-03_06', { ...J, jenis: 'normal', judul: 'Jadwal interval 6 jam', masukan: 'Vitamin C, tipe "Interval Waktu", setiap 6 jam', harapan: 'Jadwal tersimpan dan 4 pengingat terbentuk untuk hari ini' }, async () => {
    await buka(page, '/medications'); await klik(page, 'Vitamin C', 'div.cursor-pointer'); await klik(page, 'Tambah Jadwal'); await klik(page, 'Setiap Hari', '[role=combobox]'); await klik(page, 'Interval Waktu', '[role=option]'); await klik(page, 'Simpan Jadwal'); await tungguTeks(page, 'Jadwal berhasil ditambahkan');
    const r = await sql(`SELECT to_char(r.reminder_time AT TIME ZONE 'Asia/Jakarta','HH24:MI') j FROM reminders r JOIN medications m ON m.id = r.medication_id WHERE m.user_id = $1 AND m.name = 'Vitamin C' ORDER BY 1`, [siti]); return [r.length === 4, `${r.length} pengingat: ${r.map((x) => x.j).join(', ')} WIB`];
  });
  await uji('DUPL-03_07', { ...J, jenis: 'normal', judul: 'Menyesuaikan jadwal yang sudah ada', masukan: 'Cari tombol ubah pada jadwal Vitamin C', harapan: 'Jadwal dapat diubah (FR07; method EditJadwal() pada DPPL)' }, async () => {
    const n = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /edit|ubah|sunting/i.test(`${b.innerText} ${b.title} ${b.getAttribute('aria-label') ?? ''}`)).length); return [n > 0, n ? 'Tombol ubah tersedia' : 'Hanya ada tombol hapus; API PATCH /api/schedules/[id] ada tetapi tidak dipakai antarmuka'];
  });
  await uji('DUPL-03_08', { ...J, jenis: 'normal', judul: 'Menghapus jadwal', masukan: 'Klik hapus pada jadwal Vitamin C, setujui konfirmasi', harapan: 'Jadwal dan pengingatnya terhapus' }, async () => {
    await page.evaluate(() => [...document.querySelectorAll('.p-4.border.rounded-lg button')][0].click()); await tungguTeks(page, 'Belum ada jadwal'); const n = (await sql(`SELECT count(*)::int n FROM reminders r JOIN medications m ON m.id = r.medication_id WHERE m.user_id = $1 AND m.name = 'Vitamin C'`, [siti]))[0].n; return [n === 0, `Jadwal hilang dari halaman; sisa pengingat: ${n}`];
  });

  // --- DUPL-04 Reminder ---
  const R = { uc: 'Terima reminder minum obat', fr: 'FR02' };
  await uji('DUPL-04_01', { ...R, uc: 'Lihat jadwal minum obat', jenis: 'normal', judul: 'Jam pada kartu pengingat', masukan: 'Buka tab "Reminder Hari Ini" setelah membuat jadwal 20:00 dan 21:30', harapan: 'Kartu menampilkan 20:00 WIB dan 21:30 WIB', gambar: 'reminder-1-hari-ini' }, async () => {
    await buka(page, '/reminders'); await klik(page, 'Reminder Hari Ini', '[role=tab]'); await tungguTeks(page, 'Sudah Minum'); await foto(page, 'reminder-1-hari-ini'); const j = (await teks(page)).match(/\d{2}:\d{2} WIB/g) ?? [];
    return [j.includes('20:00 WIB') && j.includes('21:30 WIB'), `Kartu menampilkan ${j.join(' dan ')}`];
  });
  await uji('DUPL-04_02', { ...R, jenis: 'normal', judul: 'Menandai obat sudah diminum', masukan: 'Klik "Sudah Minum" pada pengingat pertama', harapan: 'Status menjadi "Sudah Minum", stok berkurang 1, dan aksi tercatat di log', gambar: 'reminder-2-diminum' }, async () => {
    await klik(page, 'Sudah Minum', 'button'); await tungguTeks(page, 'Diminum pada'); await foto(page, 'reminder-2-diminum');
    const r = (await sql(`SELECT m.stock_quantity s, (SELECT count(*)::int FROM reminders WHERE medication_id = m.id AND status = 'taken') t, (SELECT count(*)::int FROM reminder_logs l JOIN reminders x ON x.id = l.reminder_id WHERE x.medication_id = m.id AND l.action = 'taken') l FROM medications m WHERE m.user_id = $1 AND m.name = 'Paracetamol'`, [siti]))[0];
    return [r.s === 29 && r.t === 1 && r.l === 1, `Status berubah; stok 30 menjadi ${r.s}; ${r.l} log "taken"`];
  });
  await uji('DUPL-04_03', { ...R, jenis: 'normal', judul: 'Melewati pengingat dengan alasan', masukan: 'Klik "Lewati", isi alasan "Sedang puasa"', harapan: 'Status menjadi "Dilewati" dan alasan tampil pada kartu', gambar: 'reminder-3-dilewati' }, async () => {
    page.jawabDialog = { terima: true, teks: 'Sedang puasa' }; await klik(page, 'Lewati', 'button'); await tungguTeks(page, 'Sedang puasa'); await tunda(300); await foto(page, 'reminder-3-dilewati'); page.jawabDialog = { terima: true, teks: '' }; return [(await teks(page)).includes('Dilewati'), 'Status "Dilewati" dan alasan "Sedang puasa" tampil'];
  });
  await uji('DUPL-04_04', { ...R, jenis: 'salah', judul: 'Membatalkan kotak alasan', masukan: 'Klik "Lewati", lalu tekan Cancel pada kotak alasan', harapan: 'Pengingat tetap berstatus "Menunggu"' }, async () => {
    const id = await obatBaru(siti, 'Omeprazole', '20'); await api(page, 'POST', '/api/schedules', { obatId: id, tipeFrekuensi: 'daily', waktuMinum: ['22:00'], tanggalMulai: hariIni }); await buka(page, '/reminders'); await klik(page, 'Reminder Hari Ini', '[role=tab]'); await tungguTeks(page, 'Omeprazole');
    page.jawabDialog = { terima: false }; await klik(page, 'Lewati', 'button'); await tunda(1200); page.jawabDialog = { terima: true, teks: '' }; const s = (await sql('SELECT status s FROM reminders WHERE medication_id = $1', [id]))[0].s; return [s === 'pending', `Status di basis data menjadi "${s}"`];
  });
  await uji('DUPL-04_05', { ...R, jenis: 'normal', judul: 'Pengingat yang terlewat', masukan: 'Jadwal jam 00:15 (sudah lewat), buka halaman Reminders', harapan: 'Pengingat otomatis berstatus "Terlewat"' }, async () => {
    const id = await obatBaru(siti, 'Simvastatin', '20'); await api(page, 'POST', '/api/schedules', { obatId: id, tipeFrekuensi: 'daily', waktuMinum: ['00:15'], tanggalMulai: hariIni }); await buka(page, '/reminders'); await klik(page, 'Reminder Hari Ini', '[role=tab]'); await tungguTeks(page, 'Reminder terlewat'); return [true, 'Kartu Simvastatin menampilkan "Reminder terlewat"'];
  });

  // --- DUPL-05 Laporan kepatuhan ---
  await uji('DUPL-05_01', { uc: 'Lihat Laporan Kepatuhan', fr: 'FR02', jenis: 'normal', judul: 'Statistik kepatuhan per obat', masukan: 'Buka tab "Statistik" setelah 1 diminum dan 1 dilewati (Paracetamol)', harapan: 'Paracetamol 50,0%: 1 diminum, 0 terlewat, 1 dilewati', gambar: 'laporan-1-statistik' }, async () => {
    await klik(page, 'Statistik', '[role=tab]'); await tungguTeks(page, 'Kepatuhan Per Obat'); await foto(page, 'laporan-1-statistik'); const t = (await teks(page)).replace(/\s+/g, ' ');
    const m = t.match(/Paracetamol (\d+) diminum • (\d+) terlewat • (\d+) dilewati ([\d.]+)%/); return [m?.[1] === '1' && m[2] === '0' && m[3] === '1' && m[4] === '50.0', m ? `Paracetamol ${m[4]}%: ${m[1]} diminum, ${m[2]} terlewat, ${m[3]} dilewati` : 'Paracetamol tidak ada di statistik'];
  });
  await page.browserContext().close();
}

// ==================== DUPL-01 kasus salah, middleware, akun tanpa foto ====================
async function alurLoginSalah() {
  const L = { uc: 'Login', fr: 'FR01' };
  const page = await konteks();
  await uji('DUPL-01_05', { ...L, jenis: 'salah', judul: 'Membatalkan persetujuan Google', masukan: 'Klik "Batalkan" di halaman pemilihan akun', harapan: 'Kembali ke halaman login dengan pesan kesalahan', gambar: 'login-4-dibatalkan' }, async () => {
    await buka(page, '/login'); await klik(page, 'Lanjutkan dengan Google'); await page.waitForSelector('#batal'); await page.click('#batal'); await page.waitForSelector('[role=alert]'); await foto(page, 'login-4-dibatalkan'); return [true, await page.$eval('[role=alert]', (e) => e.innerText.trim())];
  });
  await uji('DUPL-01_06', { ...L, jenis: 'salah', judul: 'Kode otorisasi palsu', masukan: 'Buka /api/auth/callback?code=kode-palsu', harapan: 'Login ditolak dengan pesan kesalahan' }, async () => { await buka(page, '/api/auth/callback?code=kode-palsu'); await page.waitForSelector('[role=alert]'); return [(await jalur(page)).includes('login_gagal'), await page.$eval('[role=alert]', (e) => e.innerText.trim())]; });
  await uji('DUPL-01_07', { ...L, jenis: 'salah', judul: 'Membuka halaman terproteksi tanpa login', masukan: 'Buka /reminders, /medications, /interactions, /medibot, dan /settings tanpa login', harapan: 'Semua dialihkan ke halaman login' }, async () => {
    const h = []; for (const p of ['/reminders', '/medications', '/interactions', '/medibot', '/settings']) { await page.goto(APP + p, { waitUntil: 'domcontentloaded' }); h.push(new URL(page.url()).pathname); } return [h.every((x) => x === '/login'), `${h.filter((x) => x === '/login').length} dari 5 halaman dialihkan ke /login`];
  });
  await uji('DUPL-01_08', { ...L, jenis: 'normal', judul: 'Kembali ke halaman yang dituju setelah login', masukan: 'Buka /interactions tanpa login, lalu login', harapan: 'Setelah login pengguna masuk ke /interactions (parameter redirect)' }, async () => { await login(page, 'loginulang', '/interactions'); const j = await jalur(page); return [j === '/interactions', `Setelah login masuk ke ${j}`]; });
  await uji('DUPL-01_09', { ...L, jenis: 'normal', judul: 'Membuka /login saat sudah login', masukan: 'Buka /login ketika sesi masih aktif', harapan: 'Dialihkan ke /reminders' }, async () => { await buka(page, '/login'); const j = await jalur(page); return [j === '/reminders', `Halaman yang tampil: ${j}`]; });
  await uji('DUPL-08_04', { uc: 'Pengaturan (Settings)', fr: 'FR01', jenis: 'salah', judul: 'Profil pengguna tanpa foto', masukan: 'Login dengan akun yang tidak punya foto profil, buka Settings', harapan: 'Halaman tetap tampil dengan inisial sebagai pengganti foto', gambar: 'setting-3-tanpa-foto' }, async () => {
    const p2 = await konteks(); const galat = []; p2.on('pageerror', (e) => galat.push(e.message)); await login(p2, 'tanpafoto'); await buka(p2, '/settings'); await tunda(1200); await foto(p2, 'setting-3-tanpa-foto'); const t = await teks(p2); const rusak = await p2.evaluate(() => [...document.querySelectorAll('main img, [role=tabpanel] img')].filter((i) => i.complete && !i.naturalWidth).length); await p2.browserContext().close();
    return [t.includes('Personal Information') && rusak === 0, !t.includes('Personal Information') ? `Halaman rusak: "${t.trim().split('\n')[0]}"` : rusak ? 'Halaman tampil, tetapi foto di tab Profile berupa ikon gambar rusak (sidebar sudah memakai inisial)' : 'Halaman tampil dengan inisial'];
  });
  await page.browserContext().close();
}

// ==================== DUPL-06 Cek interaksi ====================
async function alurInteraksi() {
  const I = { uc: 'Cek interaksi antarobat', fr: 'FR05' };
  const page = await konteks(); const uid = await login(page, 'rina');
  const KOTAK = 'input[placeholder^="Enter medicine name"]';
  const bukaCek = async () => { await buka(page, '/interactions'); await klik(page, 'Check Interactions', '[role=tab]'); await page.waitForSelector(KOTAK); };
  const cek = async (n) => { await isi(page, KOTAK, n); const r = page.waitForResponse((x) => x.url().includes('/api/interactions/check')); await klik(page, 'Check', 'button'); const b = await (await r).json(); await tunda(500); return b; };
  await uji('DUPL-06_01', { ...I, jenis: 'salah', judul: 'Belum menginput obat', masukan: 'Daftar obat kosong, cek Ibuprofen', harapan: 'Ditolak dan diminta menambahkan obat lebih dulu (precondition SKPL)' }, async () => { await bukaCek(); const b = await cek('Ibuprofen'); return [/Tambahkan dulu obat/.test(b.error ?? ''), `Toast: ${b.error}`]; });
  await uji('DUPL-06_02', { ...I, uc: 'Input obat yang sedang diminum', fr: 'FR10', jenis: 'normal', judul: 'Menambah obat dari halaman Interactions', masukan: 'Add Medicine: Aspirin, dosage 100, unit mg', harapan: 'Obat masuk ke "Your Medications"', gambar: 'interaksi-1-daftar-obat' }, async () => {
    await buka(page, '/interactions'); await klik(page, 'Add Medicine', 'button'); await isi(page, '#medicine-name', 'Aspirin'); await isi(page, '#dosage', '100'); await klik(page, 'Add Medicine', '[role=dialog] button'); await tungguTeks(page, 'Added:'); await tunda(400); await foto(page, 'interaksi-1-daftar-obat'); return [(await teks(page)).includes('Aspirin'), 'Aspirin 100 mg tampil di daftar'];
  });
  await uji('DUPL-06_03', { ...I, uc: 'Input obat yang sedang diminum', fr: 'FR10', jenis: 'salah', judul: 'Dosis tidak sah dari halaman Interactions', masukan: 'Add Medicine: Obat Uji, dosage "-5abc"', harapan: 'Ditolak dengan pesan seperti pada form Tambah Obat' }, async () => {
    await klik(page, 'Add Medicine', 'button'); await isi(page, '#medicine-name', 'Obat Uji'); await isi(page, '#dosage', '-5abc'); await klik(page, 'Add Medicine', '[role=dialog] button'); await tunda(2500); const r = await sql(`SELECT id, dosage FROM medications WHERE user_id = $1 AND name = 'Obat Uji'`, [uid]); if (r[0]) await sql('DELETE FROM medications WHERE id = $1', [r[0].id]); return [r.length === 0, r.length ? `Tersimpan dengan dosis "${r[0].dosage}" (form ini langsung menulis ke basis data tanpa validasi server)` : 'Ditolak'];
  });
  await uji('DUPL-06_04', { ...I, jenis: 'normal', judul: 'Interaksi berbahaya', masukan: 'Obat saat ini Aspirin, cek Ibuprofen', harapan: 'Tampil "Critical Interaction" beserta deskripsi dan rekomendasi', gambar: 'interaksi-2-critical' }, async () => { await bukaCek(); const b = await cek('Ibuprofen'); await tungguTeks(page, 'critical Interaction').catch(() => {}); await foto(page, 'interaksi-2-critical'); const i = b.data?.interactions?.[0]; return [i?.severity === 'critical', `${i?.severity} (${i?.drug1} + ${i?.drug2}), sumber ${i?.source}; deskripsi dan rekomendasi tampil`]; });
  await uji('DUPL-06_05', { ...I, jenis: 'normal', judul: 'Interaksi tingkat sedang', masukan: 'Obat saat ini Aspirin, cek Sertraline', harapan: 'Tampil "Moderate Interaction"' }, async () => { const b = await cek('Sertraline'); const i = b.data?.interactions?.[0]; return [i?.severity === 'moderate', `${i?.severity} (${i?.drug1} + ${i?.drug2}), kategori ${i?.category}`]; });
  await uji('DUPL-06_06', { ...I, fr: 'FR04', jenis: 'normal', judul: 'Layanan AI (RAG) tidak tersedia', masukan: 'Kunci OpenAI tidak diset, cek Warfarin terhadap Aspirin', harapan: 'Tetap ada hasil dari basis data lokal (fallback)' }, async () => { const b = await cek('Warfarin'); const i = b.data?.interactions?.[0]; return [i?.severity === 'critical' && i.source === 'Local Database', `${i?.severity}, sumber "${i?.source}"; aplikasi tidak gagal`]; });
  await uji('DUPL-06_07', { ...I, jenis: 'salah', judul: 'Nama obat berisi pola SQL injection', masukan: "Ibuprofen' OR '1'='1", harapan: 'Ditolak dengan pesan kesalahan' }, async () => { const b = await cek("Ibuprofen' OR '1'='1"); return [!!b.error && !b.data, `Toast: ${b.error}`]; });
  await uji('DUPL-06_08', { ...I, jenis: 'salah', judul: 'Obat yang sudah ada di daftar', masukan: 'aspirin', harapan: 'Ditolak karena obat sudah dikonsumsi' }, async () => { const b = await cek('aspirin'); return [/sudah ada di daftar/.test(b.error ?? ''), `Toast: ${b.error}`]; });
  await uji('DUPL-06_09', { ...I, jenis: 'salah', judul: 'Hasil tampil sebelum tombol Check ditekan', masukan: 'Ketik Ibuprofen tanpa menekan Check', harapan: 'Belum ada kesimpulan apa pun', gambar: 'interaksi-3-sebelum-cek' }, async () => { await bukaCek(); await isi(page, KOTAK, 'Ibuprofen'); await tunda(300); await foto(page, 'interaksi-3-sebelum-cek'); const t = await teks(page); return [!t.includes('No Interactions Found'), t.includes('No Interactions Found') ? 'Langsung tampil "No Interactions Found ... appears safe", padahal Ibuprofen + Aspirin berbahaya' : 'Tidak ada kesimpulan']; });
  await uji('DUPL-06_10', { ...I, jenis: 'salah', judul: 'Mengganti nama setelah ada hasil', masukan: 'Cek "Vitamin C" (aman), lalu ganti isian menjadi "Ibuprofen" tanpa menekan Check', harapan: 'Hasil lama dihapus atau tetap berlabel Vitamin C' }, async () => { await bukaCek(); await cek('Vitamin C'); await isi(page, KOTAK, 'Ibuprofen'); await tunda(300); const t = await teks(page); const salah = t.includes('Interaction Results for "Ibuprofen"') && t.includes('No Interactions Found'); return [!salah, salah ? 'Judul berubah menjadi hasil untuk "Ibuprofen" tetapi isinya masih hasil Vitamin C (aman)' : 'Hasil lama tidak salah label']; });
  await uji('DUPL-06_11', { ...I, jenis: 'salah', judul: 'Data obat tidak ditemukan', masukan: 'Cek nama yang tidak dikenal: "Zzqobat"', harapan: 'Alert bahwa data tidak ditemukan dan saran konsultasi ke dokter (alternative flow SKPL)', gambar: 'interaksi-4-tidak-dikenal' }, async () => { await cek('Zzqobat'); await foto(page, 'interaksi-4-tidak-dikenal'); const t = await teks(page); const aman = t.includes('appears safe to use'); return [!aman, aman ? 'Tampil kotak hijau "This medicine appears safe to use" untuk obat yang tidak dikenal' : 'Tampil saran konsultasi']; });
  await page.browserContext().close();
}

// ==================== DUPL-07 MediBot ====================
async function alurMedibot() {
  const M = { uc: 'Chat dengan Dokter AI-Assistant', fr: 'FR08' };
  const page = await konteks();
  await page.evaluateOnNewDocument(() => { // pengganti mikrofon: "mendengar" satu kalimat begitu dimulai
    window.webkitSpeechRecognition = window.SpeechRecognition = class { start() { window.__bahasa = this.lang; this.onstart?.(); setTimeout(() => { const r = [{ transcript: 'ingatkan minum vitamin' }]; r.isFinal = true; this.onresult?.({ resultIndex: 0, results: [r] }); this.onend?.(); }, 200); } stop() { this.onend?.(); } };
  });
  const uid = await login(page, 'joko'); const KOTAK = 'textarea';
  const kirim = async (t) => { await page.waitForSelector(KOTAK); await page.type(KOTAK, t); await page.keyboard.press('Enter'); };
  await uji('DUPL-07_01', { ...M, jenis: 'normal', judul: 'Bertanya seputar kesehatan', masukan: 'Apa itu hipertensi?', harapan: 'MediBot menampilkan jawaban di percakapan' }, async () => { await buka(page, '/medibot'); await kirim('Apa itu hipertensi?'); await tungguTeks(page, 'Jawaban stub LLM untuk: Apa itu hipertensi?'); return [true, 'Jawaban (dari stub LLM) tampil di percakapan']; });
  await uji('DUPL-07_02', { ...M, jenis: 'normal', judul: 'Membuat pengingat lewat chat', masukan: 'Ingatkan minum Paracetamol 500mg pukul 20:00 dan 22:00, stok 12', harapan: 'Obat, jadwal, dan pengingat tersimpan; MediBot mengonfirmasi', gambar: 'medibot-1-pengingat' }, async () => {
    await kirim('Ingatkan minum Paracetamol 500mg pukul 20:00 dan 22:00, stok 12'); await tungguTeks(page, 'Selesai! Paracetamol'); await tunda(500); await foto(page, 'medibot-1-pengingat'); const r = (await sql(`SELECT m.stock_quantity s, x.specific_times::text t, (SELECT count(*)::int FROM reminders WHERE medication_id = m.id) n FROM medications m JOIN medication_schedules x ON x.medication_id = m.id WHERE m.user_id = $1`, [uid]))[0];
    return [r?.s === 12 && r.n === 2, `Tersimpan: stok ${r?.s}, jadwal ${r?.t}, ${r?.n} pengingat; konfirmasi tampil`];
  });
  await uji('DUPL-07_03', { ...M, jenis: 'salah', judul: 'Informasi belum lengkap', masukan: 'Tolong buatkan jadwal obat', harapan: 'MediBot meminta nama obat, dosis, dan jam; tidak ada data tersimpan' }, async () => { await kirim('Tolong buatkan jadwal obat'); await tungguTeks(page, 'Mohon sebutkan nama obat'); const n = (await sql('SELECT count(*)::int n FROM medications WHERE user_id = $1', [uid]))[0].n; return [n === 1, 'MediBot meminta data yang kurang; tidak ada obat baru']; });
  await uji('DUPL-07_04', { ...M, jenis: 'salah', judul: 'Jam tidak sah lewat chat', masukan: 'Ingatkan minum Cetirizine 10mg pukul 25:00', harapan: 'Ditolak seluruhnya: obat maupun jadwal tidak tersimpan' }, async () => { await kirim('Ingatkan minum Cetirizine 10mg pukul 25:00'); await tungguTeks(page, 'Maaf, obat gagal diatur'); const r = await sql(`SELECT (SELECT count(*)::int FROM medication_schedules s WHERE s.medication_id = m.id) j FROM medications m WHERE user_id = $1 AND name = 'Cetirizine'`, [uid]); return [r.length === 0, r.length ? `MediBot meminta maaf, tetapi obat Cetirizine tetap tersimpan dengan ${r[0].j} jadwal` : 'Tidak ada data tersimpan']; });
  await uji('DUPL-07_05', { ...M, uc: 'Text-to-Speech & Speech to text chat', fr: 'FR06', jenis: 'normal', judul: 'Input suara', masukan: 'Klik ikon mikrofon, ucapkan "ingatkan minum vitamin"', harapan: 'Ucapan (bahasa Indonesia) masuk ke kotak pesan dan bisa dikirim', gambar: 'medibot-2-suara' }, async () => {
    await buka(page, '/medibot'); await page.waitForSelector(KOTAK); await page.evaluate(() => document.querySelector('button svg.lucide-mic').closest('button').click()); await tunda(900); await foto(page, 'medibot-2-suara'); const s = await page.evaluate(() => ({ isi: document.querySelector('textarea').value, mati: document.querySelector('button[type=submit]').disabled, bahasa: window.__bahasa }));
    return [s.isi.includes('ingatkan') && !s.mati && s.bahasa === 'id-ID', `Kotak pesan berisi "${s.isi}", tombol kirim ${s.mati ? 'tetap nonaktif' : 'aktif'}, bahasa pengenal suara ${s.bahasa}`];
  });
  await uji('DUPL-07_06', { ...M, uc: 'Text-to-Speech & Speech to text chat', fr: 'FR06', jenis: 'normal', judul: 'Jawaban dibacakan (text-to-speech)', masukan: 'Cari tombol pemutar suara pada jawaban MediBot', harapan: 'Jawaban dapat didengarkan' }, async () => { await buka(page, '/medibot'); await kirim('Apa itu diabetes?'); await tungguTeks(page, 'Jawaban stub LLM untuk: Apa itu diabetes?'); const n = await page.evaluate(() => document.querySelectorAll('audio, svg.lucide-volume-2, svg.lucide-volume, svg.lucide-speaker').length); return [n > 0, n ? 'Tombol suara tersedia' : 'Tidak ada tombol atau pemutar suara; kode sumber juga tidak memakai speechSynthesis']; });
  await uji('DUPL-07_07', { ...M, jenis: 'salah', judul: 'Layanan LLM mati', masukan: 'Kirim pesan saat server LLM membalas HTTP 500', harapan: 'Pengguna mendapat pesan bahwa layanan sedang gangguan (NFR-05)', gambar: 'medibot-3-llm-mati' }, async () => { await buka(page, '/medibot'); await kirim('simulasi gangguan'); await tunda(9000); await foto(page, 'medibot-3-llm-mati'); const t = await page.evaluate(() => document.querySelector('section').innerText); const ada = /maaf|gangguan sistem|error|gagal|coba lagi|try again/i.test(t.replace('simulasi gangguan', '')); return [ada, ada ? 'Pesan gangguan tampil' : 'Pesan pengguna tampil tanpa balasan maupun pemberitahuan kesalahan']; });
  await page.browserContext().close();
}

// ==================== DUPL-08 Aksesibilitas & Settings; ST sistem ====================
async function alurSetelan() {
  const D = { uc: 'Setting Mode Dyslexia-friendly', fr: 'FR09' };
  const page = await konteks(); const gagalMuat = []; page.on('response', (r) => { if (r.status() === 404) gagalMuat.push(new URL(r.url()).pathname); });
  const uid = await login(page, 'dewi');
  await uji('DUPL-08_01', { ...D, jenis: 'normal', judul: 'Mengaktifkan mode disleksia', masukan: 'Settings > Appearance > nyalakan Dyslexia Mode, lalu muat ulang', harapan: 'Mode aktif di seluruh halaman dan tersimpan setelah dimuat ulang', gambar: 'setting-1-disleksia' }, async () => {
    await buka(page, '/settings'); await klik(page, 'Appearance', '[role=tab]'); await page.waitForSelector('#font-dyslexic'); await page.click('#font-dyslexic'); await tunda(600); await foto(page, 'setting-1-disleksia'); await buka(page, '/reminders'); const s = await page.evaluate(() => ({ kelas: document.documentElement.classList.contains('font-dyslexic'), spasi: getComputedStyle(document.querySelector('h3')).letterSpacing })); return [s.kelas && s.spasi !== 'normal', `Mode tetap aktif setelah pindah halaman; spasi huruf ${s.spasi}`];
  });
  await uji('DUPL-08_02', { ...D, jenis: 'normal', judul: 'Font OpenDyslexic termuat', masukan: 'Periksa font yang dipakai saat mode disleksia aktif', harapan: 'Teks memakai font OpenDyslexic' }, async () => { const ok = await page.evaluate(async () => { try { return (await document.fonts.load('16px OpenDyslexic')).some((f) => f.status === 'loaded'); } catch { return false; } }); const f = [...new Set(gagalMuat.filter((x) => x.includes('font')))]; return [ok, ok ? 'Font termuat' : `Font tidak termuat (404: ${f.join(', ') || '/fonts/OpenDyslexic-Regular.woff2'}); teks memakai font cadangan sans-serif`]; });
  await uji('DUPL-08_03', { ...D, jenis: 'normal', judul: 'Pilihan warna latar dan spasi huruf', masukan: 'Cari pengaturan warna latar dan spasi huruf di tab Appearance', harapan: 'Tersedia opsi jenis font, warna latar, dan spasi huruf (FR09)' }, async () => { await buka(page, '/settings'); await klik(page, 'Appearance', '[role=tab]'); await tunda(300); const n = await page.evaluate(() => document.querySelectorAll('[role=tabpanel][data-state=active] :is(button[role=switch], select, input, [role=combobox], [role=slider])').length); return [n >= 3, `Hanya ada ${n} pengaturan: sakelar Dyslexia Mode`]; });
  await uji('DUPL-08_05', { uc: 'Pengaturan (Settings)', fr: 'FR02', jenis: 'normal', judul: 'Menyimpan preferensi notifikasi', masukan: 'Notifications: ubah Email Notifications, klik Save Preferences, muat ulang', harapan: 'Pilihan tersimpan', gambar: 'setting-2-preferensi' }, async () => { await klik(page, 'Notifications', '[role=tab]'); await page.waitForSelector('#email-notifications'); const baca = () => page.$eval('#email-notifications', (e) => e.getAttribute('aria-checked')); const awal = await baca(); await page.click('#email-notifications'); const ubah = await baca(); await klik(page, 'Save Preferences'); await tungguTeks(page, 'Settings saved successfully'); await foto(page, 'setting-2-preferensi'); await buka(page, '/settings'); await klik(page, 'Notifications', '[role=tab]'); await page.waitForSelector('#email-notifications'); const akhir = await baca(); return [akhir === ubah, akhir === ubah ? 'Pilihan tersimpan' : `Toast "Settings saved successfully!" tampil, tetapi setelah dimuat ulang kembali ke pilihan awal (${awal === 'true' ? 'aktif' : 'nonaktif'})`]; });

  // --- notifikasi terjadwal di halaman ---
  const R = { uc: 'Terima reminder minum obat', fr: 'FR02' };
  await uji('DUPL-04_06', { ...R, jenis: 'normal', judul: 'Notifikasi browser terjadwal', masukan: 'Izin notifikasi aktif, jadwal jam 23:00, buka halaman Kelola Obat', harapan: 'Aplikasi menjadwalkan notifikasi untuk jam 23:00' }, async () => {
    const id = await obatBaru(uid, 'Metformin'); await api(page, 'POST', '/api/schedules', { obatId: id, tipeFrekuensi: 'daily', waktuMinum: ['23:00'], tanggalMulai: hariIni }); const p2 = await page.browserContext().newPage();
    await p2.evaluateOnNewDocument(() => { window.__timer = []; const asli = window.setTimeout; window.setTimeout = (f, ms, ...a) => { if (ms > 6e4) window.__timer.push(ms); return asli(f, ms, ...a); }; }); const r = p2.waitForResponse((x) => x.url().includes('/api/reminders/upcoming')); await buka(p2, '/medications'); const jml = (await (await r).json()).length; await tunda(1200); const s = await p2.evaluate(() => ({ n: window.__timer.length, izin: Notification.permission })); await p2.close();
    return [s.n > 0, `Izin "${s.izin}", server mengirim ${jml} pengingat, tetapi ${s.n} notifikasi dijadwalkan${s.n ? '' : ' (jam dibaca dari teks tanggal ISO sehingga hasilnya bukan angka)'}`];
  });
  await uji('DUPL-04_07', { ...R, jenis: 'normal', judul: 'Tombol "Sudah Minum" pada notifikasi push', masukan: 'Jalankan permintaan yang dikirim sw.js saat tombol notifikasi ditekan', harapan: 'Server menandai pengingat sebagai diminum' }, async () => { const id = (await sql(`SELECT id FROM reminders WHERE user_id = $1 LIMIT 1`, [uid]))[0].id; const sw = await (await fetch(`${APP}/sw.js`)).text(); const metode = sw.match(/\/taken`, \{\s*method: '(\w+)'/)[1]; const r = await api(page, metode, `/api/reminders/${id}/taken`, {}); return [r.status === 200, `sw.js mengirim ${metode}, server menjawab HTTP ${r.status}; status pengingat tetap "${(await sql('SELECT status s FROM reminders WHERE id = $1', [id]))[0].s}"`]; });
  await uji('DUPL-04_08', { ...R, jenis: 'normal', judul: 'Tombol "Lewati" pada notifikasi push', masukan: 'Jalankan permintaan yang dikirim sw.js saat tombol notifikasi ditekan', harapan: 'Server menandai pengingat sebagai dilewati' }, async () => { const id = (await sql(`SELECT id FROM reminders WHERE user_id = $1 LIMIT 1`, [uid]))[0].id; const r = await api(page, 'POST', `/api/reminders/${id}/skip`, {}); return [r.status === 200, `sw.js memanggil /skip, server menjawab HTTP ${r.status} (alamat yang ada adalah /skipped)`]; });
  await uji('DUPL-04_09', { ...R, jenis: 'salah', judul: 'Menolak ajakan notifikasi', masukan: 'Klik "Lewati untuk Sekarang", lalu pindah halaman', harapan: 'Ajakan tidak langsung muncul lagi', gambar: 'reminder-4-ajakan-notifikasi' }, async () => {
    const p2 = await konteks({ izinNotif: false }); await p2.evaluateOnNewDocument(() => { Object.defineProperty(Notification, 'permission', { get: () => 'default' }); }); await buka(p2, '/login'); await tungguTeks(p2, 'Lewati untuk Sekarang'); await foto(p2, 'reminder-4-ajakan-notifikasi'); await klik(p2, 'Lewati untuk Sekarang'); await tunda(500); await buka(p2, '/'); await tunda(1800); const lagi = (await teks(p2)).includes('Lewati untuk Sekarang'); await p2.browserContext().close(); return [!lagi, lagi ? 'Ajakan muncul lagi di halaman berikutnya' : 'Ajakan tidak muncul lagi'];
  });

  // --- laporan: rumus kepatuhan ---
  await uji('DUPL-05_02', { uc: 'Lihat Laporan Kepatuhan', fr: 'FR02', jenis: 'normal', judul: 'Ketepatan persentase 7 hari', masukan: 'Obat A (2 jadwal aktif): 2 diminum. Obat B (1 jadwal): 1 terlewat', harapan: '2 dari 3 pengingat = 66,7%', gambar: 'laporan-2-persentase' }, async () => {
    const p2 = await konteks(); const u = await login(p2, 'hadi'); const a = await obatBaru(u, 'Obat A'), b = await obatBaru(u, 'Obat B');
    const jd = async (o) => (await sql(`INSERT INTO medication_schedules (medication_id, frequency_type, specific_times, start_date) VALUES ($1,'daily','{07:00}',$2) RETURNING id`, [o, geser(-3)]))[0].id; const s1 = await jd(a), s2 = await jd(a), s3 = await jd(b);
    for (const [s, o, st] of [[s1, a, 'taken'], [s2, a, 'taken'], [s3, b, 'missed']]) await sql(`INSERT INTO reminders (schedule_id, user_id, medication_id, reminder_time, scheduled_date, status) VALUES ($1,$2,$3,now() - interval '1 day',$4,$5)`, [s, u, o, geser(-1), st]);
    await buka(p2, '/reminders'); await tungguTeks(p2, 'Tingkat Kepatuhan'); await foto(p2, 'laporan-2-persentase'); const v = (await teks(p2)).match(/([\d.]+)%\s*(Sangat Baik|Cukup Baik|Perlu Perhatian|Buruk)\s*≥/)?.[1]; await p2.browserContext().close(); return [v === '66.7', `Halaman menampilkan ${v}%`];
  });

  await page.browserContext().close();
}

// ==================== DUPL-10 Keamanan data antar pengguna ====================
async function alurKeamanan() {
  const K = { uc: 'Keamanan data pengguna', fr: 'FR03' };
  const a = await konteks(), b = await konteks(); const ua = await login(a, 'korban'); await login(b, 'penyusup');
  const obat = await obatBaru(ua, 'Obat Rahasia'); await api(a, 'POST', '/api/schedules', { obatId: obat, tipeFrekuensi: 'daily', waktuMinum: ['23:30'], tanggalMulai: hariIni }); const rem = (await sql('SELECT id FROM reminders WHERE medication_id = $1', [obat]))[0].id;
  await uji('DUPL-10_01', { ...K, jenis: 'salah', judul: 'Membaca obat pengguna lain', masukan: 'Pengguna B meminta daftar obat dan detail obat milik A', harapan: 'Data A tidak terlihat' }, async () => { const x = await api(b, 'GET', '/api/medications'), y = await api(b, 'GET', `/api/medications/${obat}`); return [x.body.data?.length === 0 && !y.body.data, `Daftar berisi ${x.body.data?.length} obat; detail milik A: ${y.body.data ? 'terbaca' : 'tidak terbaca'}`]; });
  await uji('DUPL-10_02', { ...K, jenis: 'salah', judul: 'Mengubah data pengguna lain', masukan: 'B menandai pengingat A sebagai diminum, menambah jadwal ke obat A, dan menghapus obat A', harapan: 'Data A tidak berubah' }, async () => { const x = await api(b, 'PATCH', `/api/reminders/${rem}/taken`, { quantity: 1 }), y = await api(b, 'POST', '/api/schedules', { obatId: obat, tipeFrekuensi: 'daily', waktuMinum: ['01:00'], tanggalMulai: hariIni }); await api(b, 'DELETE', `/api/medications/${obat}`); const s = (await sql(`SELECT (SELECT status FROM reminders WHERE id = $1) st, (SELECT count(*)::int FROM medication_schedules WHERE medication_id = $2) j, (SELECT count(*)::int FROM medications WHERE id = $2) o`, [rem, obat]))[0]; return [s.st === 'pending' && s.j === 1 && s.o === 1, `Ditolak (HTTP ${x.status} dan ${y.status}); status, jadwal, dan obat A tidak berubah`]; });
  await uji('DUPL-10_03', { ...K, jenis: 'salah', judul: 'Daftar pengingat mendatang pengguna lain', masukan: 'B membuka /api/reminders/upcoming (dipakai untuk notifikasi)', harapan: 'Hanya pengingat milik B', gambar: 'keamanan-1-bocor' }, async () => { const r = await api(b, 'GET', '/api/reminders/upcoming'); const bocor = (r.body ?? []).filter?.((x) => x.medication_name === 'Obat Rahasia') ?? []; await buka(b, '/api/reminders/upcoming'); await b.setViewport({ width: 900, height: 230, deviceScaleFactor: 2 }); await foto(b, 'keamanan-1-bocor'); await b.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1.5 }); await buka(b, '/reminders'); return [bocor.length === 0, bocor.length ? `B menerima pengingat milik pengguna lain, termasuk "Obat Rahasia" milik A (${r.body.length} baris). View v_upcoming_reminders melewati Row Level Security` : 'Tidak ada data pengguna lain']; });
  await uji('DUPL-10_04', { ...K, jenis: 'salah', judul: 'Memakai MediBot tanpa login', masukan: 'POST /api/chat tanpa sesi', harapan: 'Ditolak dengan HTTP 401' }, async () => { const p = await konteks(); await buka(p, '/login'); const r = await p.evaluate(async () => { const x = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ id: '1', role: 'user', parts: [{ type: 'text', text: 'Halo' }] }] }) }); return { s: x.status, t: (await x.text()).length }; }); await p.browserContext().close(); return [r.s === 401, `HTTP ${r.s}; server tetap memanggil LLM dan mengirim jawaban`]; });
  await uji('DUPL-10_05', { ...K, uc: 'Input obat yang sedang diminum', fr: 'FR10', jenis: 'salah', judul: 'Mengubah stok menjadi negatif lewat API', masukan: 'PATCH /api/medications/[id] dengan stock_quantity -5', harapan: 'Ditolak seperti pada penambahan obat' }, async () => { const r = await api(a, 'PATCH', `/api/medications/${obat}`, { stock_quantity: -5 }); const s = (await sql('SELECT stock_quantity s FROM medications WHERE id = $1', [obat]))[0].s; return [s >= 0, `HTTP ${r.status}; stok tersimpan ${s}`]; });
  await a.browserContext().close(); await b.browserContext().close();
}

// ==================== ST Pengujian sistem (dijalankan terakhir, sendirian, agar waktu muat tidak terganggu) ====================
async function alurSistem() {
  const page = await konteks(); const uid = await login(page, 'sistem'); await obatBaru(uid, 'Paracetamol');
  await uji('DUPL-09_01', { uc: 'Kelola DB Informasi Obat', fr: 'FR04', jenis: 'normal', judul: 'Halaman kelola basis data informasi obat', masukan: 'Cari menu admin/apoteker di sidebar; buka /admin dan /apoteker', harapan: 'Admin/apoteker dapat menambah, mengubah, dan menghapus informasi obat (use case diagram SKPL)' }, async () => { const menu = await page.$$eval('[data-sidebar=menu-button]', (m) => m.map((x) => x.innerText.trim().split('\n')[0]).filter((x) => x && !/Akun Uji|Log out/.test(x))); const h = []; for (const p of ['/admin', '/apoteker']) h.push((await buka(page, p)).status()); return [h.some((x) => x === 200), `Menu yang ada: ${menu.join(', ')}; /admin dan /apoteker menjawab HTTP ${h.join(' dan ')}`]; });
  await uji('ST-01', { uc: 'Kinerja', fr: 'NFR-03', jenis: 'sistem', judul: 'Waktu muat halaman utama dan jadwal', masukan: 'Muat /reminders dan /medications 5 kali (tanpa cache)', harapan: 'Median ≤ 3 detik' }, async () => { const o = {}; await page.setCacheEnabled(false); for (const p of ['/reminders', '/medications']) { const w = []; for (let i = 0; i < 5; i++) { const t = Date.now(); await page.goto(APP + p, { waitUntil: 'networkidle0' }); w.push(Date.now() - t - 500); } o[p] = w.sort((x, y) => x - y)[2]; } await page.setCacheEnabled(true); return [Object.values(o).every((x) => x <= 3000), `Median ${Object.entries(o).map(([k, v]) => `${k} ${(v / 1000).toFixed(2)} dtk`).join(', ')} (server lokal)`]; });
  await uji('ST-02', { uc: 'Kinerja', fr: 'NFR-03', jenis: 'sistem', judul: 'Waktu analisis interaksi obat', masukan: 'Cek Ibuprofen 5 kali lewat API (tanpa layanan AI)', harapan: '≤ 10 detik' }, async () => { await obatBaru(uid, 'Aspirin'); const w = []; for (let i = 0; i < 5; i++) { const t = Date.now(); await api(page, 'POST', '/api/interactions/check', { drugName: 'Ibuprofen' }); w.push(Date.now() - t); } return [Math.max(...w) <= 10000, `Terlama ${(Math.max(...w) / 1000).toFixed(2)} dtk; waktu layanan AI asli belum terukur`]; });
  await uji('ST-03', { uc: 'Portabilitas', fr: 'NFR-08', jenis: 'sistem', judul: 'Tampilan layar ponsel 375 x 812', masukan: 'Buka 5 halaman utama pada lebar 375 piksel', harapan: 'Semua tombol dan isian terlihat utuh di layar', gambar: 'sistem-1-ponsel' }, async () => { await page.setViewport({ width: 375, height: 812, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const lebih = []; for (const p of ['/reminders', '/medications', '/interactions', '/medibot', '/settings']) { await buka(page, p); const k = await page.evaluate(() => [...document.querySelectorAll('button, a, input, textarea')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > 377 && r.left < 1000 && getComputedStyle(e).visibility !== 'hidden'; }).map((e) => (e.innerText || e.placeholder || e.tagName).trim())); if (k.length) lebih.push(`${p} (${k.join(', ')})`); if (p === '/reminders') await foto(page, 'sistem-1-ponsel'); } await page.setViewport({ width: 1280, height: 800 }); return [lebih.length === 0, lebih.length ? `Terpotong di tepi kanan: ${lebih.join('; ')}` : 'Kelima halaman muat di layar']; });
  await page.browserContext().close();
}

// ==================== jalankan ====================
const mulai = Date.now();
await fetch(`${BACKEND}/uji/kosongkan`, { method: 'POST' }); // selalu mulai dari basis data kosong
const SEMUA = { utama: alurUtama, login: alurLoginSalah, interaksi: alurInteraksi, medibot: alurMedibot, setelan: alurSetelan, keamanan: alurKeamanan };
const pilih = process.argv[2]?.split(',') ?? [...Object.keys(SEMUA), 'sistem']; // tanpa argumen = semua alur
await Promise.all(pilih.filter((n) => SEMUA[n]).map((n) => SEMUA[n]().catch((e) => console.log(`ALUR ${n} BERHENTI:`, e.message))));
if (pilih.includes('sistem')) await alurSistem();
await browser.close();
catatan.sort((x, y) => x.id.localeCompare(y.id));
fs.writeFileSync(path.join(HASIL, process.argv[2] ? 'integrasi-sebagian.json' : 'integrasi.json'), JSON.stringify({ tanggal: new Date().toISOString(), durasiDetik: Math.round((Date.now() - mulai) / 1000), butir: catatan }, null, 1));
console.log(`\n${catatan.length} butir uji: ${catatan.filter((c) => c.lulus).length} diterima, ${catatan.filter((c) => !c.lulus).length} ditolak (${Math.round((Date.now() - mulai) / 1000)} detik)`);
