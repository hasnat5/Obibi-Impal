// Stub layanan LLM (Huawei ModelArts, deepseek-v3.1) untuk pengujian MediBot.
// Dimuat ke proses Next.js lewat NODE_OPTIONS=--require. Yang diganti HANYA panggilan ke server LLM;
// seluruh logika MediBot di src/app/api/chat/route.ts tetap kode asli.
// Aturan: nama obat = kata sebelum dosis "<angka>mg", jam = semua pola HH:MM, stok = "stok <angka>".
// Pesan yang memuat "simulasi gangguan" dijawab HTTP 500 untuk menguji layanan AI yang mati.
const asli = globalThis.fetch;
const HOST = 'modelarts-maas.com';
const teksDari = (isi) => (typeof isi === 'string' ? isi : (isi ?? []).map((b) => b.text ?? '').join(' '));

function maksud(pesan) {
  const obat = pesan.match(/([A-Za-z][A-Za-z ]*?)\s+(\d+\s?mg)/i);
  const jam = pesan.match(/\b\d{1,2}:\d{2}\b/g);
  const stok = pesan.match(/stok\s+(\d+)/i);
  const minta = /ingat|jadwal|remind/i.test(pesan);
  return { isMedicationReminder: minta, medicationName: obat ? obat[1].trim().split(' ').pop() : null, dosage: obat ? obat[2].replace(/\s/g, '') : null,
    frequencyType: 'daily', times: jam, stockQuantity: stok ? Number(stok[1]) : null, needsMoreInfo: !(minta && obat && jam) };
}
function jawab(body) {
  const pesan = body.messages.map((m) => teksDari(m.content));
  const akhir = pesan[pesan.length - 1];
  const analisis = akhir.match(/medication reminder request: "([\s\S]*?)"\n/);
  if (analisis) return JSON.stringify(maksud(analisis[1]));
  const sukses = akhir.match(/Medication "(.+?)" \((.+?)\) has been successfully added[\s\S]*?at (.+?)\n/);
  if (sukses) return `Selesai! ${sukses[1]} ${sukses[2]} sudah ditambahkan dan pengingat diatur setiap hari pukul ${sukses[3]}.`;
  const galat = akhir.match(/There was an error setting up the medication: ([\s\S]*?)\. Please apologize/);
  if (galat) return `Maaf, obat gagal diatur (${galat[1]}). Silakan coba lagi.`;
  if (/ingat|jadwal|remind/i.test(akhir)) return 'Boleh. Mohon sebutkan nama obat, dosis, dan jam minumnya (contoh: Paracetamol 500mg pukul 08:00).';
  return `Jawaban stub LLM untuk: ${akhir}`;
}

globalThis.fetch = async function (input, init) {
  const url = typeof input === 'string' ? input : input.url ?? String(input);
  if (!url.includes(HOST)) return asli(input, init);
  const body = JSON.parse(init.body);
  const semua = body.messages.map((m) => teksDari(m.content)).join('\n');
  console.log(`[stub-llm] stream=${!!body.stream} tools=${(body.tools ?? []).map((t) => t.function.name).join(',') || '-'}`);
  if (/simulasi gangguan/i.test(semua)) return new Response(JSON.stringify({ error: { message: 'layanan LLM tidak tersedia (simulasi)' } }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  const isi = jawab(body);
  const dasar = { id: 'stub', created: Math.floor(Date.now() / 1000), model: body.model };
  const pakai = { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 };
  if (!body.stream) {
    return Response.json({ ...dasar, object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: isi }, finish_reason: 'stop' }], usage: pakai });
  }
  const potongan = isi.match(/[\s\S]{1,24}/g).map((t, i) => ({ ...dasar, object: 'chat.completion.chunk', choices: [{ index: 0, delta: i ? { content: t } : { role: 'assistant', content: t }, finish_reason: null }] }));
  potongan.push({ ...dasar, object: 'chat.completion.chunk', choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: pakai });
  return new Response(potongan.map((c) => `data: ${JSON.stringify(c)}\n\n`).join('') + 'data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
};
