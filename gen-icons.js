/* CashFlowZ · generator aset logo.
   ────────────────────────────────────────────────────────────────
   SUMBER RESMI (TUNGGAL, TIDAK BOLEH DIUBAH):
       asset/LOGO FIKS/LOGO FULL.svg    (lockup lebar 4.4:1 - mark + wordmark)
       asset/LOGO FIKS/LOGO ONLY.svg    (mark bujur sangkar 1:1)

   File di folder asset/logo/ ini semuanya HASIL GENERATE TEKNIS
   (raster/ICO/splash) yang isinya diambil dari kedua SVG di atas.
   Tidak ada logo yang digambar ulang di sini.

   Catatan: kedua SVG resmi punya padding kosong besar di viewBox,
   jadi WAJIB di-trim dulu sebelum dipakai, kalau tidak logonya
   akan terpecah kecil di tengah kanvas.

   Cara pakai: node gen-icons.js   (butuh dependency `sharp`) */
const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const OFFICIAL = path.join(__dirname, "asset", "LOGO FIKS");
const SVG_ONLY = path.join(OFFICIAL, "LOGO ONLY.svg");
const SVG_FULL = path.join(OFFICIAL, "LOGO FULL.svg");
const OUT = path.join(__dirname, "asset", "logo");

/* Warna dasar aplikasi (splash / paper doodle). */
const CREAM = { r: 0xf8, g: 0xf5, b: 0xee, alpha: 1 };
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

function icoFromPngs(entries) {
  const n = entries.length;
  const header = Buffer.alloc(6 + n * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(n, 4);
  let offset = 6 + n * 16;
  entries.forEach((e, i) => {
    const o = 6 + i * 16;
    header.writeUInt8(e.size >= 256 ? 0 : e.size, o);
    header.writeUInt8(e.size >= 256 ? 0 : e.size, o + 1);
    header.writeUInt8(0, o + 2);
    header.writeUInt8(0, o + 3);
    header.writeUInt16LE(1, o + 4);
    header.writeUInt32LE(e.data.length, o + 8);
    header.writeUInt32LE(offset, o + 12);
    offset += e.data.length;
  });
  return Buffer.concat([header, ...entries.map((e) => e.data)]);
}

/* Render SVG resmi jadi PNG tightly-trimmed (tanpa paddingSVG). */
async function trimmed(svgPath, px) {
  const raw = await sharp(svgPath, { density: 1024 })
    .resize(px, px, { fit: "inside", background: CLEAR })
    .png()
    .toBuffer();
  return sharp(raw).trim({ background: CLEAR, threshold: 2 }).png().toBuffer();
}

/* Letakkan logo (sudah trim) di kanvas square, proporsi = rasio lebar logo. */
async function square(out, logo, px, ratio, bg) {
  const side = Math.round(px * ratio);
  return sharp({ create: { width: px, height: px, channels: 4, background: bg } })
    .composite([{ input: await sharp(logo).resize(side, side, { fit: "inside", background: CLEAR }).png().toBuffer(), gravity: "center" }])
    .png()
    .toBuffer();
}

async function main() {
  [SVG_ONLY, SVG_FULL].forEach((f) => {
    if (!fs.existsSync(f)) throw new Error("Logo resmi tidak ditemukan: " + f);
  });
  fs.mkdirSync(OUT, { recursive: true });

  const save = (name, buf) => {
    fs.writeFileSync(path.join(OUT, name), buf);
    console.log("  OK  " + name.padEnd(30) + (buf.length / 1024).toFixed(1) + " KB");
  };

  /* Mark bujur sangkar (LOGO ONLY) - dipakai di semua icon. */
  const mark = await trimmed(SVG_ONLY, 1200);
  const markMeta = await sharp(mark).metadata();
  const markRatio = markMeta.height / markMeta.width;
  console.log("  mark trim: " + markMeta.width + "x" + markMeta.height + " (rasio " + markRatio.toFixed(3) + ")");

  /* Logo full / wordmark (LOGO FULL) - dipotong rapat supaya tidak ada
     ruang kosong terbawa ke layout (rasio aslinya 4.4:1, sangat lebar). */
  const word = await trimmed(SVG_FULL, 1400);
  const wordMeta = await sharp(word).metadata();
  console.log("  wordmark trim: " + wordMeta.width + "x" + wordMeta.height + " (rasio " + (wordMeta.width / wordMeta.height).toFixed(3) + ":1)");

  /* Versi siap-pakai untuk <img> di halaman (tanpa padding SVG).
     Logo ini datar + gradien ringan, jadi PNG palet 128 warna secara
     visual identik tapi jauh lebih ringan untuk diunduh. */
  const opt = (buf, w) => sharp(buf).resize(w, w, { fit: "inside", background: CLEAR })
    .png({ palette: true, colours: 128, effort: 9, compressionLevel: 9 }).toBuffer();
  save("mark.png", await opt(mark, 320));
  save("wordmark.png", await opt(word, 1000));

  /* --- Favicon: transparan, logo memenuhi kanvas --- */
  const f16 = await square("f16", mark, 16, 0.96, CLEAR);
  const f32 = await square("f32", mark, 32, 0.96, CLEAR);
  save("favicon-16.png", f16);
  save("favicon-32.png", f32);
  save("favicon.ico", icoFromPngs([{ size: 16, data: f16 }, { size: 32, data: f32 }]));

  /* --- iOS apple-touch-icon: WAJIB opaque (alpha bikin layar hitam) --- */
  save("icon-180.png", await square("i180", mark, 180, 0.74, CREAM));

  /* --- PWA icons (purpose any): transparan --- */
  save("icon-192.png", await square("i192", mark, 192, 0.82, CLEAR));
  save("icon-512.png", await square("i512", mark, 512, 0.82, CLEAR));

  /* --- PWA maskable: opaque + konten di dalam safe-zone (lingkaran 80%) --- */
  /* mark persegi s_max = 0.4*2/sqrt(2) = 0.566 dari kanvas */
  save("icon-maskable-192.png", await square("m192", mark, 192, 0.54, CREAM));
  save("icon-maskable-512.png", await square("m512", mark, 512, 0.54, CREAM));

  /* --- Splash startup iOS: krem + mark bujur sangkar di tengah --- */
  const art = await sharp(mark).resize(512, 512, { fit: "inside", background: CLEAR }).png().toBuffer();
  for (const [w, h] of [[750, 1334], [1170, 2532], [1290, 2796]]) {
    const artW = Math.round(w * 0.42);
    const sized = await sharp(art).resize(artW, artW, { fit: "inside", background: CLEAR }).png().toBuffer();
    const splash = await sharp({ create: { width: w, height: h, channels: 4, background: CREAM } })
      .composite([{ input: sized, gravity: "center" }])
      .png()
      .toBuffer();
    save(`splash-${w}x${h}.png`, splash);
  }

  console.log("\nSelesai. Semua file di asset/logo/ berasal dari asset/LOGO FIKS/.");
}

main().catch((err) => { console.error(err); process.exit(1); });
