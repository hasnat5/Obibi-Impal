PENGUJIAN OBIBI
===============

Isi folder
  uji-unit/              uji white box dan uji class (node:test)
  uji-integrasi.mjs      67 butir uji integrasi dan sistem lewat Microsoft Edge
  backend-tiruan.mjs     pengganti Supabase: PostgreSQL lokal + halaman simulasi akun Google
  skema-uji.sql          tabel dasar dan RLS dari DATABASE_SCHEMA.md
  stub-llm.cjs           pengganti layanan LLM
  proksi-uji.mjs         pengganti load balancer Vercel (port 3100 ke 3101)
  ukur-oo-metric.cjs     penghitung cyclomatic complexity dan OO metric
  hasil/                 dibuat saat uji dijalankan, tidak ikut di-commit

Uji unit (dari folder utama repo, setelah npm install, Node.js 20.9 atau lebih baru)
      npm test
      node --import tsx --test pengujian/uji-unit/whitebox-interaction.test.ts
  W-17 pada uji white box memang gagal; penyebabnya ada di DUPL subbab 2.5.

Mengukur OO metric (dari folder utama repo)
      node pengujian/ukur-oo-metric.cjs . oo-metric.json

Uji integrasi
  Yang dibutuhkan
    - Node.js 22 dan Microsoft Edge
    - Salinan repo TANPA berkas .env.local, supaya data asli di Supabase tidak tersentuh
    - Paket uji di folder terpisah, misalnya C:\paket-uji:
        npm init -y
        npm install puppeteer-core @electric-sql/pglite @electric-sql/pglite-pgvector

  Langkah (PowerShell, empat jendela terpisah)

  1. Backend, dari folder pengujian:
       $env:PAKET_UJI = "C:\paket-uji"
       node backend-tiruan.mjs "<folder repo>" 54321

  2. Aplikasi, dari folder repo:
       $env:NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321"
       $env:NEXT_PUBLIC_SUPABASE_ANON_KEY = "kunci-anon-uji"
       $env:NEXT_PUBLIC_BASE_URL = "http://localhost:3100"
       $env:MODELARTS_API_TOKEN = "token-uji"
       npm install
       npx next build
       $env:NODE_OPTIONS = "--require <folder repo>\pengujian\stub-llm.cjs"
       npx next start -p 3101
     Bila path repo mengandung spasi, salin dulu stub-llm.cjs ke path tanpa spasi.

  3. Proksi, dari folder pengujian:
       node proksi-uji.mjs 3100 3101

  4. Uji, dari folder pengujian:
       mkdir hasil
       $env:PAKET_UJI = "C:\paket-uji"
       node uji-integrasi.mjs
     Uji sebagian: node uji-integrasi.mjs utama,login

Catatan
  - Semua akun, email, dan data obat di sini adalah data uji.
  - Kunci dan token di atas adalah nilai palsu untuk komputer lokal.
