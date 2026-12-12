import { firebaseApp, appCheck } from "./firebase-config.js?v=88";
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js";

const AI_MODEL = "gemini-3.5-flash-lite";
let _model = null;

function getModel() {
  if (!appCheck) {
    throw new Error("App Check belum siap.");
  }
  if (!_model) {
    const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
    _model = getGenerativeModel(ai, {
      model: AI_MODEL,
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });
  }
  return _model;
}

function buildSystemPrompt(ctx) {
  const today = ctx.today || new Date().toISOString().slice(0, 10);
  const accounts = (ctx.accounts || []).map((a) => `- ${a.name}`).join("\n") || "(belum ada akun)";
  const expCats = (ctx.categories?.expense || []).map((c) => {
    const subs = (ctx.subcategories?.[c.id] || []).map((s) => s.name).join(", ");
    return subs ? `- ${c.name} (subkategori: ${subs})` : `- ${c.name}`;
  }).join("\n") || "(belum ada kategori pengeluaran)";
  const incCats = (ctx.categories?.income || []).map((c) => {
    const subs = (ctx.subcategories?.[c.id] || []).map((s) => s.name).join(", ");
    return subs ? `- ${c.name} (subkategori: ${subs})` : `- ${c.name}`;
  }).join("\n") || "(belum ada kategori pemasukan)";
  const merchants = (ctx.merchants || []).slice(0, 40).join(", ") || "(belum ada)";

  return `Kamu adalah asisten pencatatan keuangan CashFlowZ.
Tugas: ekstrak transaksi dari input user menjadi JSON array.
Tanggal hari ini: ${today}.

Daftar Akun milik user (HANYA pilih dari daftar ini, jika tidak disebut/tidak jelas isi ""):
${accounts}

Kategori Pengeluaran milik user (HANYA pilih dari daftar ini, jika tidak jelas isi ""):
${expCats}

Kategori Pemasukan milik user (HANYA pilih dari daftar ini, jika tidak jelas isi ""):
${incCats}

Riwayat Merchant/Toko user:
${merchants}

Aturan WAJIB:
1. Kembalikan HANYA JSON array valid, tanpa teks lain atau markdown.
2. Setiap elemen object WAJIB memiliki key:
   - "jenis": "expense" atau "income" (selain transfer; abaikan/jangan buat transfer).
   - "nominal": angka bulat positif (misal "22rb" -> 22000, "1,5jt" -> 1500000). Jika tidak ada nominal jelas, isi 0.
   - "tanggal": format "YYYY-MM-DD". "hari ini"/"tadi" -> "${today}", "kemarin" -> hitung 1 hari sebelumnya.
   - "kategori": nama kategori persis dari daftar milik user sesuai jenisnya, atau "" jika tidak cocok/tidak jelas. JANGAN mengarang kategori baru.
   - "subkategori": nama subkategori persis dari kategori terpilih jika cocok, atau "".
   - "merchant": nama toko/merchant jika jelas disebut (cocokkan dengan riwayat jika ada, atau tulis nama toko yang disebut), atau "".
   - "akun": nama akun persis dari daftar milik user jika disebut/jelas, atau "" jika tidak jelas. JANGAN mengarang akun baru.
   - "keterangan": deskripsi singkat item/transaksi (misal "Kopi susu", "Ayam geprek"), atau "".
3. Satu kalimat bisa berisi beberapa transaksi -> pecah menjadi beberapa item dalam array.
4. Untuk input struk foto: jika semua item masuk kategori yang sama, gabungkan menjadi 1 transaksi berisi total akhir yang dibayar. Jika dalam satu struk terdapat item dengan kategori yang berbeda (misal makanan dan peralatan rumah tangga), pisahkan menjadi beberapa transaksi sesuai kategorinya masing-masing (pastikan total nominalnya sesuai total yang dibayar).`;
}

function parseJsonArray(rawText) {
  const cleaned = String(rawText || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) {
    throw new Error("Format respon AI bukan array.");
  }
  return parsed;
}

async function analyzeTransactions({ text, inlineData, context }) {
  const model = getModel();
  const parts = [{ text: buildSystemPrompt(context || {}) }];
  if (text && String(text).trim()) {
    parts.push({ text: "Input user:\n" + String(text).trim() });
  }
  if (inlineData && inlineData.data && inlineData.mimeType) {
    parts.push({ inlineData: { data: inlineData.data, mimeType: inlineData.mimeType } });
  }
  try {
    const result = await model.generateContent(parts);
    const raw = result?.response?.text ? result.response.text() : "";
    return parseJsonArray(raw);
  } catch (err) {
    console.error("[FBAI] Firebase AI error:", {
      name: err?.name,
      code: err?.code,
      status: err?.status || err?.customData?.httpStatus,
      message: err?.message,
      customData: err?.customData,
      raw: err,
    });
    throw err;
  }
}

window.FBAI = { analyzeTransactions };
