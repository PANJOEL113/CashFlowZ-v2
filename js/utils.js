const _loadedScripts = new Set();
function loadScript(src) {
  if (_loadedScripts.has(src)) return Promise.resolve();
  _loadedScripts.add(src);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src + (src.includes("?") ? "&" : "?") + "v=52";
    s.onload = resolve;
    s.onerror = () => { _loadedScripts.delete(src); reject(new Error("Gagal load " + src)); };
    document.body.appendChild(s);
  });
}

function formatRupiah(amount) {
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(Math.round(amount));
  return sign + "Rp" + abs.toLocaleString("id-ID");
}
function formatThousandID(val) {
  if (val == null || val === "") return "";
  const digits = String(val).replace(/\D+/g, "").replace(/^0+(?=\d)/, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
function parseThousandID(val) {
  if (typeof val === "number") return val;
  const digits = String(val == null ? "" : val).replace(/\D+/g, "");
  return digits ? Number(digits) : NaN;
}
function wireCurrencyInput(input) {
  if (!input) return;
  input.addEventListener("input", () => {
    const raw = input.value;
    const sel = input.selectionStart == null ? raw.length : input.selectionStart;
    const digitsBeforeCursor = raw.slice(0, sel).replace(/\D+/g, "").length;
    const formatted = formatThousandID(raw);
    input.value = formatted;
    if (document.activeElement === input && typeof input.setSelectionRange === "function") {
      let seen = 0, pos = formatted.length;
      if (digitsBeforeCursor === 0) {
        pos = 0;
      } else {
        for (let i = 0; i < formatted.length; i++) {
          if (/\d/.test(formatted[i])) seen++;
          if (seen >= digitsBeforeCursor) { pos = i + 1; break; }
        }
      }
      try { input.setSelectionRange(pos, pos); } catch (e) {}
    }
  });
}
function _parseLocalDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return new Date();
  const [y, m, d] = String(dateStr).slice(0, 10).split("-").map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return new Date();
  return new Date(y, m - 1, d);
}
function formatDateID(dateStr) {
  return _parseLocalDate(dateStr).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}
function formatDateShort(dateStr) {
  return _parseLocalDate(dateStr).toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
}
function localDateISO(d) {
  d = d || new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function todayISO() { return localDateISO(new Date()); }
function generateId(prefix) { return prefix + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7); }
function escapeHtml(str) { const div = document.createElement("div"); div.textContent = str == null ? "" : String(str); return div.innerHTML; }
function refreshIcons() { if (window.lucide) window.lucide.createIcons(); }

function formatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}
function formatMetaDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
function compactSyncBadge(status) {
  if (!status || status === "synced") return "";
  const icon = status === "pending" ? "clock" : "wifi-off";
  const color = status === "pending" ? "#D97706" : "#EF4444";
  const title = status === "pending" ? "Menunggu sinkronisasi" : "Offline";
  return `<span class="tx-sync-icon" title="${title}"><i data-lucide="${icon}" style="width:10px;height:10px;color:${color};"></i></span>`;
}
function syncStatusHtml(status) {
  if (!status || status === "synced") return `<span class="badge synced">Ter-sinkronisasi</span>`;
  if (status === "pending") return `<span class="badge pending">Menunggu Sinkronisasi</span>`;
  return `<span class="badge offline">Offline</span>`;
}

function graphemes(str) {
  if (!str) return [];
  try {
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
      return Array.from(seg.segment(str), (s) => s.segment);
    }
  } catch (e) {}
  return Array.from(str);
}
function lastGrapheme(str) { const g = graphemes(str); return g[g.length - 1] || ""; }

function emojiPickerHtml(id, initialEmoji) {
  const val = initialEmoji || "";
  return `
    <div class="emoji-input-row">
      <div class="emoji-live-preview" id="${id}Preview">${val || "🏷️"}</div>
      <input type="text" class="form-control" id="${id}Input" placeholder="Tap lalu ketik emoji dari keyboard HP" value="${escapeHtml(val)}" autocomplete="off" autocorrect="off" spellcheck="false">
    </div>
    <div class="form-hint mb">Buka keyboard emoji bawaan HP kamu di kolom ini untuk memilih emoji.</div>`;
}
function wireEmojiPicker(root, id, initialEmoji, onChange) {
  const input = root.querySelector(`#${id}Input`);
  const preview = root.querySelector(`#${id}Preview`);
  if (!input || !preview) return { setValue: () => {} };

  function setValue(v) {
    input.value = v;
    preview.textContent = v || "🏷️";
    onChange(v);
  }
  input.addEventListener("input", () => setValue(lastGrapheme(input.value)));

  return { setValue };
}

function applyTheme(theme) { document.documentElement.setAttribute("data-theme", theme); }
function initThemeFromStorage(username) { DataStore.getSettings(username).then((s) => applyTheme(s.theme || "light")).catch((err) => { console.error("[Theme] init error:", err); applyTheme("light"); }); }
function toggleTheme(username) {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  const next = current === "dark" ? "light" : "dark";
  applyTheme(next);
  DataStore.saveSettings(username, { theme: next }).catch((err) => { console.error("[Theme] save error:", err); Toast.error("Gagal menyimpan tema."); });
}

function _isoDate(y, m, d) {
  return y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}
function _rangeBoundsISO(rangeKey, customStart, customEnd) {
  const now = new Date();
  if (rangeKey === "today") {
    const t = _isoDate(now.getFullYear(), now.getMonth(), now.getDate());
    return { start: t, end: t };
  }
  if (rangeKey === "week") {
    const day = now.getDay();
    const diff = now.getDate() - (day === 0 ? 6 : day - 1);
    const start = new Date(now.getFullYear(), now.getMonth(), diff);
    const end = new Date(now.getFullYear(), now.getMonth(), diff + 6);
    return {
      start: _isoDate(start.getFullYear(), start.getMonth(), start.getDate()),
      end: _isoDate(end.getFullYear(), end.getMonth(), end.getDate()),
    };
  }
  if (rangeKey === "month") {
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return {
      start: _isoDate(now.getFullYear(), now.getMonth(), 1),
      end: _isoDate(end.getFullYear(), end.getMonth(), end.getDate()),
    };
  }
  if (rangeKey === "year") {
    return { start: _isoDate(now.getFullYear(), 0, 1), end: _isoDate(now.getFullYear(), 11, 31) };
  }
  if (rangeKey === "custom") {
    return {
      start: customStart || "0000-01-01",
      end: customEnd || _isoDate(now.getFullYear(), now.getMonth(), now.getDate()),
    };
  }
  return null;
}
function isWithinRange(dateStr, rangeKey, customStart, customEnd) {
  if (!dateStr) return false;
  const bounds = _rangeBoundsISO(rangeKey, customStart, customEnd);
  if (!bounds) return true;
  const txDate = String(dateStr).slice(0, 10);
  return txDate >= bounds.start && txDate <= bounds.end;
}

function periodLabel(rangeKey) {
  return { "today": "Hari Ini", "week": "Minggu Ini", "month": "Bulan Ini", "year": "Tahun Ini", "custom": "Custom" }[rangeKey] || "Hari Ini";
}

function accountLogoMarkup(account, size) {
  size = size || 30;
  if (account && account.logo) {
    return `<div class="account-logo" style="width:${size}px;height:${size}px;"><img src="${account.logo}" alt="${escapeHtml(account.name)}" loading="lazy"></div>`;
  }
  return `<div class="account-logo" style="width:${size}px;height:${size}px;"><i data-lucide="wallet"></i></div>`;
}

function flattenCategories(categories) {
  const map = {};
  (categories.income || []).forEach((c) => (map[c.id] = { ...c, type: "income" }));
  (categories.expense || []).forEach((c) => (map[c.id] = { ...c, type: "expense" }));
  return map;
}

function resolveCategory(tx, catMap) {
  const live = catMap[tx.categoryId];
  if (live) return { id: live.id, name: live.name, emoji: live.emoji };
  return { id: tx.categoryId, name: tx.categoryName || "Kategori Dihapus", emoji: tx.categoryEmoji || "🏷️" };
}

function resolveMerchantName(tx, merchants) {
  if (!tx) return "";
  const direct = String(tx.merchantName || "").trim();
  if (direct) return direct;
  if (tx.merchantId && Array.isArray(merchants)) {
    const found = merchants.find((m) => m.id === tx.merchantId);
    if (found && found.name) return String(found.name).trim();
  }
  return "";
}

function getTxTitle(t, catMap) {
  if (t.type === "transfer") {
    if (t.toSavingsId) return "Transfer ke Tabungan";
    if (t.fromSavingsId) return "Tarik dari Tabungan";
    return "Transfer Antar Akun";
  }
  const cat = resolveCategory(t, catMap);
  return cat.name;
}

function buildSearchHaystack(t, catMap) {
  const cat = resolveCategory(t, catMap);
  const title = getTxTitle(t, catMap);
  return [title, cat.name, t.subcategoryName, t.merchantName, t.note, String(t.amount), formatRupiah(t.amount)]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function emptyStateHtml(icon, title, sub, actionHtml) {
  return `
    <div class="empty-state">
      <div class="empty-illustration"><i data-lucide="${icon}"></i></div>
      <h4>${escapeHtml(title)}</h4>
      <p>${escapeHtml(sub)}</p>
      ${actionHtml || ""}
    </div>`;
}

function txRowHtml(t, catMap, accountsById) {
  let title, iconHtml, extraMeta = "";
  if (t.type === "transfer") {
    const from = t.fromSavingsId ? { name: t.fromSavingsName || "Tabungan" } : accountsById[t.fromAccountId];
    const to = t.toSavingsId ? { name: t.toSavingsName || "Tabungan" } : accountsById[t.toAccountId];
    title = getTxTitle(t, catMap);
    iconHtml = `<i data-lucide="repeat"></i>`;
    extraMeta = `${from ? escapeHtml(from.name) : "-"} → ${to ? escapeHtml(to.name) : "-"}`;
  } else {
    const cat = resolveCategory(t, catMap);
    title = cat.name;
    iconHtml = `<span class="emo">${cat.emoji}</span>`;
    const acc = accountsById[t.accountId];
    extraMeta = acc ? escapeHtml(acc.name) : "-";
  }
  const sign = t.type === "income" ? "+" : t.type === "expense" ? "-" : "";
  const jam = formatTime(t.createdAt);
  const metaParts = [formatDateID(t.date), extraMeta];
  if (jam) metaParts.splice(1, 0, jam);
  if (t.subcategoryName) metaParts.push(escapeHtml(t.subcategoryName));
  if (t.merchantName) metaParts.push(escapeHtml(t.merchantName));
  if (t.note) metaParts.push(escapeHtml(t.note));
  const syncIcon = compactSyncBadge(t.syncStatus);
  return `
    <div class="tx-row ${t.type}" data-id="${t.id}">
      <div class="tx-cat-icon ${t.type}">${iconHtml}</div>
      <div class="tx-info">
        <div class="tx-title">${escapeHtml(title)}${syncIcon}</div>
        <div class="tx-meta">${metaParts.join(" · ")}</div>
      </div>
      <div class="tx-amount ${t.type}">${sign}${formatRupiah(t.amount)}</div>
    </div>`;
}

function openPhotoViewer(dataUrl, fileName) {
  const overlay = document.createElement("div");
  overlay.className = "photo-viewer";
  overlay.innerHTML = `
    <div class="pv-backdrop"></div>
    <div class="pv-card">
      <button class="pv-close" type="button"><i data-lucide="x"></i></button>
      <img src="${escapeHtml(dataUrl)}" alt="${escapeHtml(fileName || "Foto")}" class="pv-img">
      <div class="pv-name">${escapeHtml(fileName || "Foto")}</div>
    </div>`;
  document.body.appendChild(overlay);
  refreshIcons();

  overlay.querySelector(".pv-close").addEventListener("click", () => overlay.remove());
  overlay.querySelector(".pv-backdrop").addEventListener("click", () => overlay.remove());
}

function wireTxRowActions(container, username, allAccounts, allCategories, onChanged) {
  if (container._txHandlerWired) return;
  container._txHandlerWired = true;

  const accountsById = {}; allAccounts.forEach((a) => (accountsById[a.id] = a));
  const catMap = flattenCategories(allCategories);

  container.addEventListener("click", (e) => {
    const photo = e.target.closest(".tx-photo-icon");
    if (photo) {
      e.stopPropagation();
      openPhotoViewer(photo.dataset.src, photo.dataset.name);
      return;
    }
    const row = e.target.closest(".tx-row[data-id]");
    if (row) {
      openTxDetailModal(username, row.dataset.id, catMap, accountsById, allAccounts, allCategories, onChanged);
    }
  });
}

function openTxDetailModal(username, txId, catMap, accountsById, allAccounts, allCategories, onChanged) {
  Promise.all([DataStore.getTransactions(username), DataStore.getMerchants(username)]).then(([txs, merchants]) => {
    const t = txs.find((tx) => tx.id === txId);
    if (!t) return;

    let catEmoji = "🏷️", catName = "", title = "", typeLabel = "";
    if (t.type === "transfer") {
      title = getTxTitle(t, catMap);
      catEmoji = "🔁";
      catName = title;
      typeLabel = "Transfer";
    } else {
      const cat = resolveCategory(t, catMap);
      catEmoji = cat.emoji || "🏷️";
      catName = cat.name;
      title = cat.name;
      typeLabel = t.type === "income" ? "Pemasukan" : "Pengeluaran";
    }

    const sign = t.type === "income" ? "+" : t.type === "expense" ? "-" : "";
    const amountCls = t.type === "income" ? "income" : t.type === "expense" ? "expense" : "transfer";
    const noStr = escapeHtml(String(t.id || "-").toUpperCase().slice(0, 24));
    const dateStr = formatDateID(t.date);
    const jamTx = formatTime(t.createdAt);
    const createdStr = formatMetaDateTime(t.createdAt);
    const updatedStr = (t.createdAt && t.updatedAt && t.createdAt === t.updatedAt)
      ? "Belum pernah diubah"
      : formatMetaDateTime(t.updatedAt);

    let accountRows = "";
    if (t.type === "transfer") {
      const fromName = t.fromSavingsId
        ? escapeHtml(t.fromSavingsName || "Tabungan")
        : (accountsById[t.fromAccountId] ? escapeHtml(accountsById[t.fromAccountId].name) : "-");
      const toName = t.toSavingsId
        ? escapeHtml(t.toSavingsName || "Tabungan")
        : (accountsById[t.toAccountId] ? escapeHtml(accountsById[t.toAccountId].name) : "-");
      accountRows = `
        <div class="tx-ledger-row"><span class="tx-ledger-k">Dari ${t.fromSavingsId ? "Tabungan" : "Akun"}</span><span class="tx-ledger-v">${fromName}</span></div>
        <div class="tx-ledger-row"><span class="tx-ledger-k">Ke ${t.toSavingsId ? "Tabungan" : "Akun"}</span><span class="tx-ledger-v">${toName}</span></div>`;
    } else {
      const acc = accountsById[t.accountId];
      const accName = acc ? escapeHtml(acc.name) : "-";
      accountRows = `<div class="tx-ledger-row"><span class="tx-ledger-k">Akun</span><span class="tx-ledger-acc">${accName}</span></div>`;
    }

    let catRows = "";
    if (t.type !== "transfer") {
      const subName = t.subcategoryName ? escapeHtml(t.subcategoryName) : "";
      const merName = resolveMerchantName(t, merchants);
      catRows = `
        <div class="tx-ledger-row"><span class="tx-ledger-k">Subkategori</span><span class="tx-ledger-v">${subName ? `${escapeHtml(catEmoji)} ${subName}` : "—"}</span></div>`;
      if (merName) {
        catRows += `<div class="tx-ledger-row"><span class="tx-ledger-k">Merchant</span><span class="tx-ledger-v">${escapeHtml(merName)}</span></div>`;
      }
    }

    const syncBadge = syncStatusHtml(t.syncStatus);
    const hashtag = t.type !== "transfer"
      ? "#" + String(catName || "transaksi").toLowerCase().replace(/[^a-z0-9\u00C0-\u024F]+/gi, "")
      : "#transfer";

    const noteHtml = t.note ? `
      <div class="tx-ledger-note">
        <div class="tx-ledger-note-head"><span class="tx-ledger-note-title"><i data-lucide="notebook-pen"></i> Catatan</span><span class="tx-ledger-note-tag">${escapeHtml(hashtag)}</span></div>
        <p class="tx-ledger-note-text">${escapeHtml(t.note)}</p>
      </div>` : "";

    const photoHtml = t.attachment ? `
      <div class="tx-ledger-attach">
        <div class="tx-ledger-attach-head"><span class="tx-ledger-attach-title"><i data-lucide="camera"></i> Lampiran</span><span class="tx-ledger-attach-name">${escapeHtml(t.attachmentName || "lampiran.jpg")}</span></div>
        <div class="tx-ledger-attach-frame">
          <img src="${t.attachment}" alt="${escapeHtml(t.attachmentName || "Foto")}" class="tx-ledger-attach-img tx-attachment-link" loading="lazy" data-src="${t.attachment}" data-name="${escapeHtml(t.attachmentName || "Foto")}">
        </div>
      </div>` : "";

    const html = `
      <div class="tx-ledger">
        <div class="tx-ledger-head">
          <div class="tx-ledger-head-label"><span class="tx-ledger-dot"></span><span>DETAIL TRANSAKSI</span></div>
          <button class="tx-ledger-close" id="txDetailClose" aria-label="Tutup"><i data-lucide="x"></i></button>
        </div>
        <div class="tx-ledger-body">
          <div class="tx-ledger-brand">
            <div class="tx-ledger-brand-row"><i data-lucide="wallet"></i><span>CashFlowZ</span></div>
            <span class="tx-ledger-brand-sub">Smart Money Flow</span>
            <span class="tx-ledger-no">NO: ${noStr}</span>
          </div>
          <div class="tx-ledger-catrow">
            <div class="tx-ledger-cat">
              <div class="tx-ledger-emoji">${escapeHtml(catEmoji)}</div>
              <div class="tx-ledger-cat-info"><span class="tx-ledger-k">Kategori</span><span class="tx-ledger-cat-name">${escapeHtml(catName || title)}</span></div>
            </div>
            <span class="tx-ledger-stamp ${t.type}">${typeLabel}</span>
          </div>
          <div class="tx-ledger-total">
            <div class="tx-ledger-total-info"><span class="tx-ledger-k">TOTAL NOMINAL</span><span class="tx-ledger-count">1 Item Transaksi</span></div>
            <span class="tx-ledger-amount ${amountCls}">${sign}${formatRupiah(t.amount)}</span>
          </div>
          <div class="tx-ledger-table">
            <div class="tx-ledger-row"><span class="tx-ledger-k">Tanggal</span><span class="tx-ledger-v strong">${dateStr}</span></div>
            ${accountRows}
            ${catRows}
            <div class="tx-ledger-row"><span class="tx-ledger-k">Jam Transaksi</span><span class="tx-ledger-v ${jamTx ? "strong" : "muted"}">${jamTx || "—"}</span></div>
            <div class="tx-ledger-row"><span class="tx-ledger-k">Status Sinkronisasi</span><span class="tx-ledger-v">${syncBadge}</span></div>
          </div>
          ${noteHtml}
          ${photoHtml}
          <div class="tx-ledger-meta-mini" style="text-align:center;margin-top:10px;" title="Dibuat: ${escapeHtml(createdStr)} | Diubah: ${escapeHtml(updatedStr)}">Dibuat: ${escapeHtml(createdStr)} • Diubah: ${escapeHtml(updatedStr)}</div>
          <div class="tx-ledger-actions">
            <button class="btn btn-outline" id="txDetailEdit" type="button"><i data-lucide="pencil"></i> Edit</button>
            <button class="btn btn-danger" id="txDetailDelete" type="button"><i data-lucide="trash-2"></i> Hapus</button>
          </div>
        </div>
      </div>`;

    Modal.open(html);

    document.getElementById("txDetailClose").onclick = Modal.close;

    document.getElementById("txDetailEdit").onclick = () => {
      Modal.close(() => {
        if (typeof TxModal === "undefined") {
          loadScript("js/modals/transaction.js").then(() => {
            TxModal.open(username, { editTx: t, onSaved: onChanged });
          }).catch((e) => {
            console.error("[TxDetail] load modal error:", e);
            Toast.error("Gagal memuat form transaksi.");
          });
          return;
        }
        TxModal.open(username, { editTx: t, onSaved: onChanged });
      });
    };

    document.getElementById("txDetailDelete").onclick = () => {
      Modal.close(() => {
        if (typeof TxModal === "undefined") {
          loadScript("js/modals/transaction.js").then(() => {
            TxModal.confirmDelete(username, t, onChanged);
          }).catch((e) => {
            console.error("[TxDetail] load modal error:", e);
            Toast.error("Gagal memuat form transaksi.");
          });
          return;
        }
        TxModal.confirmDelete(username, t, onChanged);
      });
    };
  }).catch((err) => {
    console.error("[TxDetail] getTransactions error:", err);
    Toast.error("Gagal memuat detail transaksi.");
  });
}

document.addEventListener("click", (e) => {
  const link = e.target.closest(".tx-attachment-link");
  if (link) { e.stopPropagation(); openPhotoViewer(link.dataset.src, link.dataset.name); }
});

/* Count-up animation for numbers */
function animateCountUp(el, target, duration, format) {
  if (!el) return;
  format = format || ((v) => formatRupiah(v));
  const start = performance.now();
  const from = 0;

  function step(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(from + (target - from) * eased);
    el.textContent = format(current);
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }
  requestAnimationFrame(step);
}

/* ============================================================
   ScrapDeco — dekorasi scrapbook yang bisa dipakai ulang
   ------------------------------------------------------------
   Setiap kartu di dashboard panggil:  ScrapDeco.deco("kartu")
   -> mengembalikan string HTML <span class="dz-deco ...">.

   Menghindarkan copy-paste dekorasi yang sama ke semua kartu:
   tiap kartu punya "personality" sendiri (jenis + warna + posisi +
   sudut miring), dipilih lewat REGISTRY di bawah. Assignment-nya
   FIX per kartu, jadi tidak berubah-ubah tiap reload.

   Lima jenis elemen tempelan yang tersedia:
     tape     → washi tape / selotip dekoratif
     torn     → sobekan tape (tear edge)
     pin      → push pin / pin kertas
     clip     → paper clip doodle
     sticker  → stiker bulat (bintang / heart / koin / dompet)

   Warna & posisi diambil dari palet tema (--dz-*), tidak ada
   warna hardcoded baru. Semua elemen absolutely-positioned di
   atas garis atas kartu (top negatif) jadi tidak menambah tinggi
   layout, tidak menutupi konten, dan tidak memicu overflow.

   CSS-nya ada di css/dashboard-doodle.css (blok "DEKORASI
   SCRAPBOOK"). Modul ini murni pembentuk markup, tanpa state.
   ============================================================ */
const ScrapDeco = (function () {
  /* Ikon stiker & clip — stroke-only supaya konsisten dengan
     gaya doodle (garis 2px, ujungnya bulat). */
  const SVG_ATTR = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
  const ICONS = {
    star: "M12 3.6l2.35 5.15 5.55.6-4.2 3.8 1.2 5.5L12 15.95 7.1 18.65l1.2-5.5L4.1 9.35l5.55-.6z",
    heart: "M12 19.6S4.4 14.9 4.4 9.9A3.95 3.95 0 0 1 12 7.7 3.95 3.95 0 0 1 19.6 9.9c0 5-7.6 9.7-7.6 9.7z",
    coin: "M12 4.4a7.6 7.6 0 1 0 0 15.2 7.6 7.6 0 0 0 0-15.2M9.8 16.6V7.6h3.1a2.1 2.1 0 0 1 0 4.2H9.8M9.8 11.8h3.4",
    wallet: "M4.2 9.3A2.6 2.6 0 0 1 6.8 6.7h10.4a2 2 0 0 1 2 2v.6M4.2 9.3v7.1a2.6 2.6 0 0 0 2.6 2.6h12.4a2 2 0 0 0 2-2v-6.5a1.6 1.6 0 0 0-1.6-1.6H4.2M15.6 12.9h2.8",
    sparkle: "M12 3.6l1.7 4.7 4.7 1.7-4.7 1.7L12 16.4l-1.7-4.7L5.6 10l4.7-1.7zM18.4 16.2l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z",
  };

  const CLIP_SVG =
    '<svg viewBox="0 0 24 34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M15.6 11.4v10a4.2 4.2 0 0 1-8.4 0V8.2a3 3 0 0 1 6 0v12.1a1.75 1.75 0 0 1-3.5 0V10"/></svg>';

  /* Registry dekorasi per kartu.
     type  : tape | torn | pin | clip | sticker
     color : nama warna (class --<type>--<color> di CSS)
     icon  : hanya untuk type "sticker"
     pos   : l | l2 | r | r2 | c  (posisi relatif kartu)
     rot   : sudut miring handmade, dalam derajat
     scl   : skala (opsional) — untuk kartu mungil seperti kartu
             laporan cetak, default 1                          */
  const REGISTRY = {
    /* Hanya 1 selotip halus pada kartu ringkasan utama tiap halaman
       agar fokus tetap pada angka & grafik (terutama di layar HP). */
    header: [],
    balance: [{ type: "tape", color: "mint", pos: "c", rot: -1.5 }],
    chart: [],
    wallets: [],
    tx: [],
    wish: [],
    insight: [],

    /* ---------- INSIGHT ---------- */
    inzSummary:    [],
    inzLine:       [],
    inzDonut:      [{ type: "tape", color: "mint", pos: "l2", rot: -1.5 }],
    inzPie:        [],
    inzTrend:      [],
    inzCompare:    [],
    inzByCategory: [],
    inzByAccount:  [],
    inzByMerchant: [],

    /* ---------- TRANSAKSI ---------- */
    txConsole: [],
    txLedger:  [],

    /* ---------- INSIGHT DETAIL ---------- */
    dtSearch:  [],
    dtInsight: [],
    dtList:    [],

    /* ---------- PROFIL ---------- */
    prfCard: [{ type: "tape", color: "mint", pos: "c", rot: -1.5 }],

    /* ---------- LAPORAN ---------- */
    rptChart:   [],
    rptDonut:   [],
    rptMonth:   [],
    rptSavings: [],
  };

  /* Pool untuk kartu baru yang belum didaftarkan — hasilnya
     deterministik (hash dari nama kartu), jadi tetap konsisten. */
  const POOL = {
    type: ["tape", "torn", "pin", "clip", "sticker"],
    color: ["coral", "mint", "yellow", "blue", "lavender", "pink"],
    pos: ["l", "l2", "r", "r2", "c"],
    icon: ["star", "heart", "coin", "wallet", "sparkle"],
    rot: [-9, -6, -3, 1.5, 3, 6, 9, -10],
    scl: [0.8, 0.9, 1],
  };

  function seeded(key) {
    let h = 7;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 100003;
    return h;
  }

  function specFor(key) {
    let h = seeded(key);
    const take = (arr) => { const v = arr[h % arr.length]; h = Math.floor(h / 7) + 13; return v; };
    const type = take(POOL.type);
    const color = take(POOL.color);
    const pos = take(POOL.pos);
    const rot = take(POOL.rot);
    const spec = { type, color, pos, rot, scl: take(POOL.scl) };
    if (type === "sticker") spec.icon = take(POOL.icon);
    return spec;
  }

  function iconSvg(name) {
    const d = ICONS[name] || ICONS.star;
    return '<svg ' + SVG_ATTR + '><path d="' + d + '"/></svg>';
  }

  /* Render satu spec dekorasi jadi HTML. */
  function render(spec) {
    const type = spec.type || "tape";
    const color = spec.color || "coral";
    const pos = "dz-deco-" + (spec.pos || "r");
    const style = "--dz-rot:" + (spec.rot == null ? 0 : spec.rot) + "deg;--dz-scl:" + (spec.scl == null ? 1 : spec.scl);
    let body = "";
    if (type === "pin") {
      body = "";
    } else if (type === "clip") {
      body = CLIP_SVG;
    } else if (type === "sticker") {
      body = iconSvg(spec.icon);
    }
    return (
      '<span class="dz-deco dz-' + type + ' dz-' + type + '--' + color + ' ' + pos +
      '" style="' + style + '" aria-hidden="true">' + body + "</span>"
    );
  }

  /* API utama: ScrapDeco.deco("balance") -> HTML dekorasi kartu. */
  function deco(cardKey) {
    const list = Object.prototype.hasOwnProperty.call(REGISTRY, cardKey) ? REGISTRY[cardKey] : [];
    let out = "";
    for (let i = 0; i < list.length; i++) out += render(list[i]);
    return out;
  }

  return { deco, render, registry: REGISTRY, specFor };
})();

/* Connection status tracking */
const ConnectionStatus = (function () {
  let _listeners = [];
  let _status = navigator.onLine ? "online" : "offline";
  let _pendingCount = 0;
  let _syncing = false;

  function notify() {
    _listeners.forEach((fn) => fn(_status, _pendingCount));
  }

  function setPending(count) {
    _pendingCount = count;
    notify();
  }

  function setSyncing(v) {
    _syncing = v;
    if (v) {
      _status = "syncing";
    } else {
      _status = navigator.onLine ? "online" : "offline";
    }
    notify();
  }

  window.addEventListener("online", () => {
    _status = navigator.onLine ? "online" : "offline";
    notify();
  });
  window.addEventListener("offline", () => {
    _status = "offline";
    notify();
  });

  function getStatus() {
    if (_syncing) return "syncing";
    if (_pendingCount > 0) return "pending";
    return _status;
  }

  function getPendingCount() { return _pendingCount; }

  function onChange(fn) {
    _listeners.push(fn);
    return () => { _listeners = _listeners.filter((f) => f !== fn); };
  }

  return { getStatus, getPendingCount, onChange, setPending, setSyncing, get status() { return getStatus(); } };
})();

/* Offline sync queue manager */
const SyncQueue = (function () {
  const STORAGE_KEY = "cashflowz_sync_queue";

  function getQueue() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch { return []; }
  }

  function saveQueue(queue) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
    ConnectionStatus.setPending(queue.length);
  }

  function add(operation) {
    const queue = getQueue();
    queue.push({ ...operation, timestamp: Date.now(), id: generateId("sync") });
    saveQueue(queue);
  }

  function remove(id) {
    const queue = getQueue().filter((item) => item.id !== id);
    saveQueue(queue);
  }

  function clear() {
    saveQueue([]);
  }

  async function processAll() {
    const queue = getQueue();
    if (queue.length === 0) return;

    ConnectionStatus.setSyncing(true);

    const remaining = [];
    for (const item of queue) {
      try {
        await processItem(item);
        Toast.success("Data berhasil disinkronkan.");
      } catch (err) {
        console.error("[SyncQueue] process error:", err);
        remaining.push(item);
      }
    }

    saveQueue(remaining);
    ConnectionStatus.setSyncing(false);
  }

  async function processItem(item) {
    const { type, username, data } = item;
    switch (type) {
      case "addTransaction":
        await DataStore.addTransaction(username, data);
        break;
      case "updateTransaction":
        await DataStore.updateTransaction(username, data.id, data.patch);
        break;
      case "deleteTransaction":
        await DataStore.deleteTransaction(username, data.id);
        break;
      default:
        console.warn("[SyncQueue] unknown type:", type);
    }
  }

  return { add, remove, clear, processAll, getQueue };
})();

/* Auto-sync when back online — ConnectionStatus.online listener di atas handle event */
ConnectionStatus.onChange((status) => {
  if (status === "online") SyncQueue.processAll();
});

async function readImageFromFile(file) {
  const rawDataUrl = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Gagal membaca file."));
    r.readAsDataURL(file);
  });
  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("File gambar tidak bisa dibaca. Gunakan JPG/PNG/WebP biasa."));
    img.src = rawDataUrl;
  });
}
