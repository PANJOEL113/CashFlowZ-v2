const _loadedScripts = new Set();
function loadScript(src) {
  if (_loadedScripts.has(src)) return Promise.resolve();
  _loadedScripts.add(src);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src + (src.includes("?") ? "&" : "?") + "v=112";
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

function formatTxSubNote(t) {
  const sub = t && t.type !== "transfer" && t.subcategoryName ? String(t.subcategoryName).trim() : "";
  const note = t && t.note ? String(t.note).trim() : "";
  if (sub && note) return `${sub} (${note})`;
  if (sub) return sub;
  if (note) return `(${note})`;
  return "";
}

function formatTxDisplayLabel(t, catName) {
  const parts = [];
  if (catName) parts.push(catName);
  const sub = t && t.type !== "transfer" && t.subcategoryName ? String(t.subcategoryName).trim() : "";
  if (sub) parts.push(sub);
  let label = parts.join(" · ");
  const note = t && t.note ? String(t.note).trim() : "";
  if (note) label = label ? `${label} (${note})` : `(${note})`;
  return label || "—";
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
  if (t.merchantName) metaParts.push(escapeHtml(t.merchantName));
  const subNote = formatTxSubNote(t);
  if (subNote) metaParts.push(escapeHtml(subNote));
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

const CLOUDINARY_UPLOAD_URL = "https://api.cloudinary.com/v1_1/lta3np2m/image/upload";
const CLOUDINARY_UPLOAD_PRESET = "struk_unsigned";

function compressImageFile(file, maxSide, quality) {
  maxSide = maxSide || 1600;
  quality = quality || 0.8;
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith("image/")) {
      reject(new Error("Hanya file gambar yang diperbolehkan."));
      return;
    }
    const drawAndExport = (imgSource, width, height, cleanup) => {
      try {
        const maxDim = Math.max(width, height);
        const scale = maxDim > maxSide ? maxSide / maxDim : 1;
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(imgSource, 0, 0, targetW, targetH);
        if (cleanup) cleanup();
        canvas.toBlob((blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const base = (file.name || "struk").replace(/\.[^.]+$/, "");
          try {
            resolve(new File([blob], base + ".jpg", { type: "image/jpeg" }));
          } catch (e) {
            blob.name = base + ".jpg";
            resolve(blob);
          }
        }, "image/jpeg", quality);
      } catch (err) {
        if (cleanup) cleanup();
        reject(err);
      }
    };

    if (typeof createImageBitmap === "function") {
      createImageBitmap(file).then((bitmap) => {
        drawAndExport(bitmap, bitmap.width, bitmap.height, () => bitmap.close());
      }).catch(() => fallbackLoad());
    } else {
      fallbackLoad();
    }

    function fallbackLoad() {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => drawAndExport(img, img.naturalWidth || img.width, img.naturalHeight || img.height, () => URL.revokeObjectURL(url));
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Gagal membaca file gambar.")); };
      img.src = url;
    }
  });
}

async function uploadStrukToCloudinary(file) {
  const fd = new FormData();
  fd.append("file", file, file.name || "struk.jpg");
  fd.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  const res = await fetch(CLOUDINARY_UPLOAD_URL, { method: "POST", body: fd });
  if (!res.ok) throw new Error("Upload gagal (" + res.status + ")");
  const data = await res.json();
  if (!data || !data.secure_url) throw new Error("Respon upload tidak valid.");
  return data.secure_url;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || "");
      const idx = res.indexOf(",");
      resolve(idx !== -1 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error("Gagal membaca file."));
    reader.readAsDataURL(blob);
  });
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

    const photoUrl = t.strukUrl || t.attachment || "";
    const photoHtml = photoUrl ? `
      <div class="tx-ledger-attach">
        <div class="tx-ledger-attach-head"><span class="tx-ledger-attach-title"><i data-lucide="camera"></i> Lampiran</span><span class="tx-ledger-attach-name">${escapeHtml(t.attachmentName || "Foto Struk")}</span></div>
        <div class="tx-ledger-attach-frame">
          <img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(t.attachmentName || "Foto")}" class="tx-ledger-attach-img tx-attachment-link" loading="lazy" data-src="${escapeHtml(photoUrl)}" data-name="${escapeHtml(t.attachmentName || "Foto Struk")}">
        </div>
      </div>` : "";

    const isMobile = window.innerWidth <= 900;
    let html = "";
    if (isMobile) {
      const subName = t.type !== "transfer" && t.subcategoryName ? escapeHtml(t.subcategoryName) : "";
      const merName = t.type !== "transfer" ? resolveMerchantName(t, merchants) : "";
      const itemSub = escapeHtml(formatTxSubNote(t));
      const amtCls = t.type === "income" ? "is-inc" : (t.type === "transfer" ? "is-trf" : "");
      let dlRows = "";
      if (t.type === "transfer") {
        const fromName = t.fromSavingsId ? escapeHtml(t.fromSavingsName || "Tabungan") : (accountsById[t.fromAccountId] ? escapeHtml(accountsById[t.fromAccountId].name) : "-");
        const toName = t.toSavingsId ? escapeHtml(t.toSavingsName || "Tabungan") : (accountsById[t.toAccountId] ? escapeHtml(accountsById[t.toAccountId].name) : "-");
        dlRows += `<div class="cfm-receipt-dl-row"><dt>Dari</dt><dd><span class="cfm-receipt-acc-pill">${fromName}</span></dd></div>`;
        dlRows += `<div class="cfm-receipt-dl-row"><dt>Ke</dt><dd><span class="cfm-receipt-acc-pill">${toName}</span></dd></div>`;
      } else {
        const acc = accountsById[t.accountId];
        const accName = acc ? escapeHtml(acc.name) : "-";
        dlRows += `<div class="cfm-receipt-dl-row"><dt>Akun</dt><dd><span class="cfm-receipt-acc-pill">${accName}</span></dd></div>`;
        if (subName) {
          dlRows += `<div class="cfm-receipt-dl-row"><dt>Subkategori</dt><dd>${escapeHtml(catEmoji)} ${subName}</dd></div>`;
        }
        if (merName) {
          dlRows += `<div class="cfm-receipt-dl-row"><dt>Merchant</dt><dd>${escapeHtml(merName)}</dd></div>`;
        }
      }
      dlRows += `<div class="cfm-receipt-dl-row"><dt>Sinkronisasi</dt><dd>${syncBadge}</dd></div>`;
      dlRows += `<div class="cfm-receipt-dl-row"><dt>Diubah</dt><dd style="font-family:var(--cf-font-mono);font-size:11px;font-weight:500;color:var(--cf-muted);">${escapeHtml(updatedStr)}</dd></div>`;

      const attachMobile = photoUrl ? `
        <div class="tx-ledger-attach-frame" style="border-radius:12px;overflow:hidden;border:1px solid var(--cf-border);">
          <img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(t.attachmentName || "Foto Struk")}" class="tx-attachment-link" loading="lazy" data-src="${escapeHtml(photoUrl)}" data-name="${escapeHtml(t.attachmentName || "Foto Struk")}" style="width:100%;max-height:160px;object-fit:cover;display:block;cursor:pointer;">
        </div>` : "";

      html = `
        <div class="cfm-receipt">
          <svg viewBox="0 0 320 12" preserveAspectRatio="none" class="cfm-receipt-zig" aria-hidden="true">
            <path d="M0,12 L320,12 L320,10 L312,1 L304,10 L296,1 L288,10 L280,1 L272,10 L264,1 L256,10 L248,1 L240,10 L232,1 L224,10 L216,1 L208,10 L200,1 L192,10 L184,1 L176,10 L168,1 L160,10 L152,1 L144,10 L136,1 L128,10 L120,1 L112,10 L104,1 L96,10 L88,1 L80,10 L72,1 L64,10 L56,1 L48,10 L40,1 L32,10 L24,1 L16,10 L8,1 L0,10 Z"></path>
            <line x1="1" y1="12" x2="319" y2="12"></line>
          </svg>
          <div class="cfm-receipt-body">
            <header class="cfm-receipt-head">
              <div style="display:flex;align-items:center;gap:6px;min-width:0;">
                <span style="width:8px;height:8px;border-radius:50%;background:var(--cf-accent);flex-shrink:0;" aria-hidden="true"></span>
                <span class="cfm-mono-xs" style="font-weight:600;letter-spacing:0.1em;">STRUK TRANSAKSI</span>
              </div>
              <button class="cfm-receipt-close" id="txDetailClose" type="button" aria-label="Tutup detail transaksi">
                <span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">close</span>
              </button>
            </header>
            <div class="cfm-receipt-brand">
              <span style="font-family:var(--cf-font-display);font-weight:600;font-size:18px;line-height:1.2;color:var(--cf-ink);">CashFlowZ</span>
              <span class="cfm-mono-xs" style="font-variant-numeric:tabular-nums;">${escapeHtml(dateStr)}${jamTx ? ` · ${escapeHtml(jamTx)}` : ""}</span>
              <span class="cfm-mono-xs" style="font-size:11px;opacity:0.8;font-variant-numeric:tabular-nums;">NO: ${noStr}</span>
            </div>
            <hr class="cfm-receipt-dash">
            <div class="cfm-receipt-hero">
              <span style="font-size:13px;font-weight:600;color:var(--cf-ink);">${escapeHtml(catName || title)}</span>
              <p class="cfm-receipt-amt ${amtCls}">${sign}Rp ${Math.abs(Math.round(Number(t.amount) || 0)).toLocaleString("id-ID")}</p>
              <span style="font-size:11px;color:var(--cf-muted);">1 Item${itemSub ? ` · ${itemSub}` : ""}</span>
            </div>
            <hr class="cfm-receipt-dash">
            <dl class="cfm-receipt-dl">${dlRows}</dl>
            ${attachMobile}
            <hr class="cfm-receipt-dash">
            <div class="cfm-receipt-actions">
              <button class="cfm-receipt-edit" id="txDetailEdit" type="button">
                <span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">edit</span>
                <span>Edit</span>
              </button>
              <button class="cfm-receipt-del" id="txDetailDeletePrompt" type="button">
                <span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">delete</span>
                <span>Hapus</span>
              </button>
            </div>
            <div id="cfmReceiptConfirmBar" class="cfm-receipt-confirm">
              <span style="font-size:11.5px;font-weight:600;color:var(--cf-accent-ink);">Hapus transaksi?</span>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                <button type="button" id="cfmReceiptCancelDel" style="padding:4px 10px;border-radius:9999px;background:var(--cf-surface);border:1px solid var(--cf-border);font-size:11px;font-weight:600;color:var(--cf-ink);cursor:pointer;">Batal</button>
                <button type="button" id="txDetailDelete" style="padding:4px 10px;border-radius:9999px;background:var(--cf-accent-ink);border:none;font-size:11px;font-weight:700;color:#fff;cursor:pointer;">Hapus</button>
              </div>
            </div>
          </div>
        </div>`;
    } else {
      html = `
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
    }

    Modal.open(html);

    document.getElementById("txDetailClose").onclick = Modal.close;

    const delPromptBtn = document.getElementById("txDetailDeletePrompt");
    const confirmBar = document.getElementById("cfmReceiptConfirmBar");
    const cancelDelBtn = document.getElementById("cfmReceiptCancelDel");
    if (delPromptBtn && confirmBar && cancelDelBtn) {
      delPromptBtn.onclick = () => confirmBar.classList.add("is-open");
      cancelDelBtn.onclick = () => confirmBar.classList.remove("is-open");
    }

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
            TxModal.confirmDelete(username, t, onChanged, { skipConfirm: isMobile });
          }).catch((e) => {
            console.error("[TxDetail] load modal error:", e);
            Toast.error("Gagal memuat form transaksi.");
          });
          return;
        }
        TxModal.confirmDelete(username, t, onChanged, { skipConfirm: isMobile });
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

/* ==================== CUSTOM MOBILE DROPDOWN (CFSelect) ==================== */
function debounce(fn, wait) {
  let t = null;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), wait || 150);
  };
}

function animateListFlip(container, rowSelector, mutateFn) {
  if (!container || typeof mutateFn !== "function") return;
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    mutateFn();
    return;
  }
  const getKey = (el) => el.getAttribute("data-id") || el.getAttribute("data-tx-id") || "";
  const firstRects = new Map();
  container.querySelectorAll(rowSelector).forEach((el) => {
    const k = getKey(el);
    if (k) firstRects.set(k, el.getBoundingClientRect().top);
  });

  mutateFn();

  const rows = Array.from(container.querySelectorAll(rowSelector));
  if (rows.length === 0) return;

  if (firstRects.size === 0) {
    const limit = Math.min(rows.length, 10);
    for (let i = 0; i < limit; i++) {
      rows[i].style.setProperty("--cf-stagger", `${i * 35}ms`);
      rows[i].classList.add("cf-row-stagger");
    }
    return;
  }

  const moved = [];
  const cap = Math.min(rows.length, 16);
  for (let i = 0; i < cap; i++) {
    const el = rows[i];
    const k = getKey(el);
    if (!k) continue;
    if (firstRects.has(k)) {
      const dy = firstRects.get(k) - el.getBoundingClientRect().top;
      if (Math.abs(dy) > 1 && Math.abs(dy) < 420) {
        el.style.transition = "none";
        el.style.transform = `translate3d(0, ${dy}px, 0)`;
        moved.push(el);
      }
    } else {
      el.classList.add("cf-row-enter");
    }
  }
  if (moved.length > 0) {
    void container.offsetHeight;
    requestAnimationFrame(() => {
      moved.forEach((el) => {
        el.style.transition = "transform var(--cf-dur-in, 250ms) var(--cf-ease, cubic-bezier(0.22, 1, 0.36, 1))";
        el.style.transform = "translate3d(0, 0, 0)";
        setTimeout(() => {
          el.style.transition = "";
          el.style.transform = "";
        }, 270);
      });
    });
  }
}

function triggerHaptic() {
  if (window.innerWidth > 900 || !navigator.vibrate) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try { navigator.vibrate(8); } catch (e) { /* ignore */ }
}

function triggerShake(el) {
  if (!el) return;
  el.classList.remove("cf-shake");
  void el.offsetWidth;
  el.classList.add("cf-shake");
  clearTimeout(el._cfShakeTimer);
  el._cfShakeTimer = setTimeout(() => el.classList.remove("cf-shake"), 280);
}

function animateRollingRupiah(el, nextValue, formatFn) {
  if (!el) return;
  const target = Number(nextValue) || 0;
  const fmt = typeof formatFn === "function" ? formatFn : (v) => String(v);
  const prevRaw = el.dataset.cfPrevVal;
  el.dataset.cfPrevVal = String(target);
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prevRaw === undefined || reduced) {
    el.textContent = fmt(target);
    return;
  }
  const start = Number(prevRaw);
  if (!Number.isFinite(start) || start === target) {
    el.textContent = fmt(target);
    return;
  }
  if (el._cfRollRaf) cancelAnimationFrame(el._cfRollRaf);
  const dur = 250;
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    if (p < 1) {
      el.textContent = fmt(Math.round(start + (target - start) * eased));
      el._cfRollRaf = requestAnimationFrame(step);
    } else {
      el._cfRollRaf = 0;
      el.textContent = fmt(target);
    }
  };
  el._cfRollRaf = requestAnimationFrame(step);
}

const CFSelect = (function () {
  function closeAll(exceptWrap) {
    document.querySelectorAll(".cfm-cselect").forEach((w) => {
      if (w === exceptWrap) return;
      const trig = w.querySelector(".cfm-cselect-trigger");
      const menu = w.querySelector(".cfm-cselect-menu");
      if (trig) { trig.classList.remove("is-open"); trig.setAttribute("aria-expanded", "false"); }
      if (menu && menu.classList.contains("is-open")) {
        menu.classList.remove("is-open");
        menu.classList.add("is-closing");
        clearTimeout(menu._cfCloseTimer);
        menu._cfCloseTimer = setTimeout(() => menu.classList.remove("is-closing"), 150);
      }
    });
  }

  function wireGlobal() {
    if (window.__cfSelectGlobalWired) return;
    window.__cfSelectGlobalWired = true;
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".cfm-cselect")) closeAll(null);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAll(null);
    });
  }

  function sync(selectEl) {
    if (!selectEl || !selectEl._cfSelect) return;
    const wrap = selectEl._cfSelect;
    const labelEl = wrap.querySelector(".cfm-cselect-label");
    const menuEl = wrap.querySelector(".cfm-cselect-menu");
    const opts = Array.from(selectEl.options || []);
    const selOpt = opts.find((o) => o.value === selectEl.value) || opts[0];
    if (labelEl) labelEl.textContent = selOpt ? selOpt.textContent : "Pilih";
    if (!menuEl) return;
    menuEl.innerHTML = opts.map((o) => {
      const isSel = o.value === selectEl.value;
      return `
        <button type="button" role="option" aria-selected="${isSel}" data-val="${escapeHtml(o.value)}" class="cfm-cselect-opt ${isSel ? "is-selected" : ""}">
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(o.textContent)}</span>
          ${isSel ? `<span class="material-symbols-outlined" style="font-size:16px;color:var(--cf-accent-ink);flex-shrink:0;" aria-hidden="true">check</span>` : ""}
        </button>`;
    }).join("");
  }

  const _mobileMQ = typeof window.matchMedia === "function" ? window.matchMedia("(max-width: 900px)") : null;
  function isMobileViewport() {
    return _mobileMQ ? _mobileMQ.matches : window.innerWidth <= 900;
  }

  function enhance(selectEl) {
    if (!selectEl || !isMobileViewport()) return;
    wireGlobal();
    if (selectEl._cfSelect && document.body.contains(selectEl._cfSelect)) {
      sync(selectEl);
      return;
    }

    // Baca opsi terlebih dahulu sebelum mutasi DOM agar tidak memicu forced reflow.
    const sibChev = selectEl.parentElement && selectEl.parentElement.querySelector(".cfm-select-chev");
    const opts = Array.from(selectEl.options || []);
    const curVal = selectEl.value;
    const selOpt = opts.find((o) => o.value === curVal) || opts[0];

    const wrap = document.createElement("div");
    wrap.className = "cfm-cselect";
    wrap.innerHTML = `
      <button type="button" class="cfm-cselect-trigger" aria-haspopup="listbox" aria-expanded="false">
        <span class="cfm-cselect-label">${escapeHtml(selOpt ? selOpt.textContent : "Pilih")}</span>
        <span class="material-symbols-outlined cfm-cselect-chev" aria-hidden="true">expand_more</span>
      </button>
      <div class="cfm-cselect-menu" role="listbox">${opts.map((o) => {
        const isSel = o.value === curVal;
        return `
          <button type="button" role="option" aria-selected="${isSel}" data-val="${escapeHtml(o.value)}" class="cfm-cselect-opt ${isSel ? "is-selected" : ""}">
            <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(o.textContent)}</span>
            ${isSel ? `<span class="material-symbols-outlined" style="font-size:16px;color:var(--cf-accent-ink);flex-shrink:0;" aria-hidden="true">check</span>` : ""}
          </button>`;
      }).join("")}</div>`;

    selectEl.style.display = "none";
    if (sibChev) sibChev.style.display = "none";
    selectEl.insertAdjacentElement("afterend", wrap);
    selectEl._cfSelect = wrap;

    const trig = wrap.querySelector(".cfm-cselect-trigger");
    const menu = wrap.querySelector(".cfm-cselect-menu");

    trig.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !menu.classList.contains("is-open");
      closeAll(willOpen ? wrap : null);
      trig.classList.toggle("is-open", willOpen);
      trig.setAttribute("aria-expanded", String(willOpen));
      menu.classList.toggle("is-open", willOpen);
    });

    menu.addEventListener("click", (e) => {
      const optBtn = e.target.closest(".cfm-cselect-opt");
      if (!optBtn) return;
      const val = optBtn.getAttribute("data-val");
      selectEl.value = val;
      sync(selectEl);
      closeAll(null);
      selectEl.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  function enhanceAll(container) {
    if (!container || !isMobileViewport()) return;
    const selects = Array.from(container.querySelectorAll("select"));
    for (let i = 0; i < selects.length; i++) enhance(selects[i]);
  }

  return { enhance, enhanceAll, sync };
})();
window.CFSelect = CFSelect;

function gamaChanSvg(size) {
  const s = size || 22;
  return `<svg width="${s}" height="${s}" viewBox="0 0 36 36" fill="none" aria-hidden="true" style="display:block;flex-shrink:0;">
    <circle cx="15" cy="7.5" r="2.2" fill="#FCF7EC" stroke="#1F201D" stroke-width="1.3"/>
    <circle cx="21" cy="7.5" r="2.2" fill="#FCF7EC" stroke="#1F201D" stroke-width="1.3"/>
    <path d="M11 11.5 C13 8.5, 23 8.5, 25 11.5" stroke="#1F201D" stroke-width="1.5" stroke-linecap="round" fill="none"/>
    <ellipse cx="18" cy="22" rx="12.5" ry="9.8" fill="#789F62" stroke="#1F201D" stroke-width="1.4"/>
    <circle cx="11.5" cy="12.5" r="4.3" fill="#789F62" stroke="#1F201D" stroke-width="1.4"/>
    <circle cx="24.5" cy="12.5" r="4.3" fill="#789F62" stroke="#1F201D" stroke-width="1.4"/>
    <circle cx="11.5" cy="12.5" r="2.3" fill="#FCF7EC"/>
    <circle cx="24.5" cy="12.5" r="2.3" fill="#FCF7EC"/>
    <circle cx="11.8" cy="12.5" r="1.2" fill="#1F201D"/>
    <circle cx="24.2" cy="12.5" r="1.2" fill="#1F201D"/>
    <ellipse cx="18" cy="24.5" rx="7.8" ry="5.2" fill="#EBF2E7"/>
    <circle cx="10.2" cy="20.5" r="1.6" fill="#E07A50" fill-opacity="0.5"/>
    <circle cx="25.8" cy="20.5" r="1.6" fill="#E07A50" fill-opacity="0.5"/>
    <path d="M12.5 18.8 Q18 22.2 23.5 18.8" stroke="#1F201D" stroke-width="1.4" stroke-linecap="round" fill="none"/>
  </svg>`;
}

const AIStats = (function () {
  const FULL_MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const _inFlight = {};

  function getWeekKey(d = new Date()) {
    const local = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const day = local.getDay();
    local.setDate(local.getDate() + (day === 0 ? -6 : 1 - day));
    const y = local.getFullYear();
    const m = String(local.getMonth() + 1).padStart(2, "0");
    const dd = String(local.getDate()).padStart(2, "0");
    return `${y}-${m}-${dd}`;
  }

  function compactRp(v) {
    const abs = Math.abs(Math.round(v || 0));
    if (abs >= 1000000) {
      const jt = (abs / 1000000).toFixed(1).replace(/\.0$/, "").replace(".", ",");
      return `Rp ${jt}jt`;
    }
    if (abs >= 1000) return `Rp ${Math.round(abs / 1000)}rb`;
    return `Rp ${abs}`;
  }

  function formatSpacedRp(v) {
    const sign = v < 0 ? "-" : "";
    return `${sign}Rp ${Math.abs(Math.round(v || 0)).toLocaleString("id-ID")}`;
  }

  function formatTimestamp(ts) {
    if (!ts) return "Baru saja";
    const d = new Date(ts);
    const dd = d.getDate();
    const mon = SHORT_MONTHS[d.getMonth()] || "";
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${dd} ${mon} ${yyyy}, ${hh}:${mm}`;
  }

  function catIcon(name) {
    const s = String(name || "").toLowerCase();
    if (/makan|minum|jajan|kopi|kuliner|food|snack/.test(s)) return "restaurant";
    if (/belanja|mart|toko|kebutuhan|pakaian|shop|grocer/.test(s)) return "shopping_bag";
    if (/transport|bensin|ojek|parkir|tol|kendaraan|grab|gojek/.test(s)) return "directions_car";
    return "receipt_long";
  }

  function buildTrendSvg(currTx, prevTx, daysInMonth, prevDaysInMonth, currLabel, prevLabel) {
    const checkpoints = [6, 12, 18, 24, daysInMonth];
    const prevCheckpoints = [6, 12, 18, 24, prevDaysInMonth];
    const sumUpTo = (list, dayLimit) =>
      list.reduce((s, t) => (parseInt(String(t.date || "").slice(8, 10), 10) <= dayLimit ? s + (Number(t.amount) || 0) : s), 0);

    const currVals = checkpoints.map((d) => sumUpTo(currTx, d));
    const prevVals = prevCheckpoints.map((d) => sumUpTo(prevTx, d));
    const maxVal = Math.max(1, ...currVals, ...prevVals);
    const xs = [2, 35, 68, 102, 136];
    const toY = (v) => (36 - (v / maxVal) * 29).toFixed(1);

    const prevPts = xs.map((x, i) => `${x},${toY(prevVals[i])}`);
    const currPts = xs.map((x, i) => `${x},${toY(currVals[i])}`);
    const prevD = "M" + prevPts.join(" L");
    const currD = "M" + currPts.join(" L");
    const lastCurrY = toY(currVals[currVals.length - 1]);

    return `
      <div class="cf-rcp-trend-head">
        <span class="cf-rcp-mono-xs">TREN</span>
        <div class="cf-rcp-trend-legend">
          <span><i class="is-curr"></i>${escapeHtml(currLabel)}</span>
          <span><i class="is-prev"></i>${escapeHtml(prevLabel)}</span>
        </div>
      </div>
      <svg viewBox="0 0 140 44" class="cf-rcp-svg" role="img" aria-label="Grafik mini tren pengeluaran ${escapeHtml(currLabel)} vs ${escapeHtml(prevLabel)}">
        <line x1="0" y1="40" x2="140" y2="40" stroke="var(--cf-border)" stroke-dasharray="2 2"></line>
        ${prevTx.length > 0 ? `<path d="${prevD}" fill="none" stroke="var(--cf-muted)" stroke-width="1.5" stroke-dasharray="3 3" stroke-linecap="round" stroke-linejoin="round" opacity="0.65"></path>` : ""}
        <path d="${currD} L136,40 L2,40 Z" fill="var(--cf-blush)" fill-opacity="0.7"></path>
        <path d="${currD}" fill="none" stroke="var(--cf-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
        <circle cx="136" cy="${lastCurrY}" r="2.5" fill="var(--cf-accent-ink)"></circle>
      </svg>`;
  }

  function computeMetrics(year, month, txList, categories) {
    const mk = `${year}-${String(month + 1).padStart(2, "0")}`;
    const prevM = month === 0 ? 11 : month - 1;
    const prevY = month === 0 ? year - 1 : year;
    const prevMk = `${prevY}-${String(prevM + 1).padStart(2, "0")}`;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevDaysInMonth = new Date(prevY, prevM + 1, 0).getDate();

    const currTx = (txList || []).filter((t) => t.type === "expense" && String(t.date || "").startsWith(mk));
    const prevTx = (txList || []).filter((t) => t.type === "expense" && String(t.date || "").startsWith(prevMk));

    const currTotal = currTx.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const prevTotal = prevTx.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const hasPrev = prevTx.length > 0;
    const diffAmount = currTotal - prevTotal;
    const diffPct = hasPrev && prevTotal > 0 ? Math.round((diffAmount / prevTotal) * 100) : null;

    const catFlat = flattenCategories(categories || {});
    const catMap = {};
    const addCat = (t, key) => {
      const name = resolveCategory(t, catFlat).name;
      if (!catMap[name]) catMap[name] = { name, icon: catIcon(name), curr: 0, prev: 0 };
      catMap[name][key] += Number(t.amount) || 0;
    };
    currTx.forEach((t) => addCat(t, "curr"));
    prevTx.forEach((t) => addCat(t, "prev"));

    const allCats = Object.values(catMap).map((c) => ({ ...c, delta: c.curr - c.prev, absDelta: Math.abs(c.curr - c.prev) }));
    const juaraList = [...allCats].sort((a, b) => (hasPrev ? b.delta - a.delta : b.curr - a.curr));
    const juaraBoros = juaraList[0] || { name: "—", icon: "receipt_long", curr: 0, prev: 0, delta: 0 };

    const topShifts = [...allCats].sort((a, b) => b.absDelta - a.absDelta).slice(0, 3);
    const maxShiftBar = Math.max(1, ...topShifts.flatMap((s) => [s.curr, s.prev]));

    const notesSummary = currTx
      .slice(0, 12)
      .map((t) => `${resolveCategory(t, catFlat).name}: ${t.merchantName || t.note || "-"} (${compactRp(t.amount)})`);

    return {
      year,
      month,
      monthKey: mk,
      prevMonthKey: prevMk,
      monthName: FULL_MONTHS[month],
      monthShort: SHORT_MONTHS[month],
      prevMonthName: FULL_MONTHS[prevM],
      prevMonthShort: SHORT_MONTHS[prevM],
      prevMonthShortUp: SHORT_MONTHS[prevM].toUpperCase(),
      currCount: currTx.length,
      currTotal,
      prevTotal,
      hasPrev,
      diffAmount,
      diffPct,
      juaraBoros,
      topShifts,
      maxShiftBar,
      catMap,
      notesSummary,
      trendSvgHtml: buildTrendSvg(currTx, prevTx, daysInMonth, prevDaysInMonth, SHORT_MONTHS[month], SHORT_MONTHS[prevM]),
    };
  }

  function fallbackAi(metrics) {
    const up = metrics.diffAmount > 0;
    const pct = metrics.diffPct;
    const j = metrics.juaraBoros;
    const stamp = !metrics.hasPrev
      ? (metrics.currTotal > 0 ? "TERCATAT" : "KOSONG")
      : (pct !== null && pct >= 15 ? "BOROS" : pct !== null && pct > 0 ? "PERLU REM" : "HEMAT");
    const stampTone = stamp === "HEMAT" || stamp === "TERCATAT" ? "sage" : "accent";
    const limit = Math.max(50000, Math.round(((j.curr || metrics.currTotal || 300000) * 0.85) / 10000) * 10000);
    return {
      stamp,
      stampTone,
      dashboardQuote: metrics.currCount === 0
        ? "Belum ada pengeluaran bulan ini."
        : (up ? `Pos ${j.name} naik paling terasa bulan ini.` : `Pengeluaran ${metrics.monthName} masih cukup terkendali.`),
      headlineBefore: metrics.currCount === 0 ? "Belum ada catatan untuk " : `${j.name} jadi pos paling `,
      headlineEm: metrics.currCount === 0 ? metrics.monthName.toLowerCase() : (up ? "bengkak" : "dominan"),
      headlineAfter: metrics.currCount === 0 ? "." : " bulan ini.",
      evaluationNote: metrics.hasPrev
        ? `Total pengeluaran ${metrics.monthName} ${up ? "naik" : "turun"} ${formatSpacedRp(Math.abs(metrics.diffAmount))} dibanding ${metrics.prevMonthName}. Fokus utama ada di kategori ${j.name}.`
        : `Catatan ${metrics.prevMonthName} masih kosong. Terus catat transaksi agar AI bisa membandingkan pola pengeluaranmu.`,
      actionSteps: [
        { icon: j.icon || "restaurant", tone: "blush", text: `Jaga pos ${j.name !== "—" ? j.name.toLowerCase() : "harian"} maksimal ${formatSpacedRp(limit)} bulan depan.` },
        { icon: "savings", tone: "sage", text: `Sisihkan minimal ${compactRp(Math.max(25000, Math.round(limit * 0.15 / 5000) * 5000))} ke celengan sebelum belanja rutin.` },
        { icon: "shopping_bag", tone: "lavender", text: "Tunda pembelian non-darurat 24 jam agar pengeluaran tetap terkendali." },
      ],
    };
  }

  async function loadAnalysis({ year, month, metrics, username, force = false }) {
    const mk = metrics.monthKey;
    const now = new Date();
    const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
    const weekKey = getWeekKey(now);

    const settings = await DataStore.getSettings(username);
    const cache = settings.aiStatsCache || {};
    const entry = cache[mk];

    if (metrics.currCount === 0) {
      return { ai: fallbackAi(metrics), updatedAt: null, fromCache: true };
    }

    const needsFetch = force || !entry || !entry.result || (isCurrentMonth && entry.weekKey !== weekKey);
    if (!needsFetch) {
      return { ai: entry.result, updatedAt: entry.updatedAt || null, fromCache: true };
    }

    if (!window.FBAI || typeof window.FBAI.analyzeStatistics !== "function") {
      return { ai: entry?.result || fallbackAi(metrics), updatedAt: entry?.updatedAt || null, fromCache: true };
    }

    const flightKey = `${username}:${mk}`;
    if (!_inFlight[flightKey] || force) {
      const payload = {
        bulan: `${metrics.monthName} ${year}`,
        bulanLalu: metrics.prevMonthName,
        hasPrev: metrics.hasPrev,
        totalBulanIni: metrics.currTotal,
        totalBulanLalu: metrics.prevTotal,
        selisihPct: metrics.diffPct,
        juaraBoros: { nama: metrics.juaraBoros.name, bulanIni: metrics.juaraBoros.curr, bulanLalu: metrics.juaraBoros.prev, selisih: metrics.juaraBoros.delta },
        pergeseranKategori: metrics.topShifts.map((s) => ({ nama: s.name, bulanIni: s.curr, bulanLalu: s.prev, selisih: s.delta })),
        contohCatatan: metrics.notesSummary,
      };
      _inFlight[flightKey] = window.FBAI.analyzeStatistics(payload)
        .then(async (res) => {
          const freshSettings = await DataStore.getSettings(username);
          const nextCache = { ...(freshSettings.aiStatsCache || {}), [mk]: { weekKey, updatedAt: Date.now(), result: res } };
          await DataStore.saveSettings(username, { aiStatsCache: nextCache });
          return { ai: res, updatedAt: nextCache[mk].updatedAt, fromCache: false };
        })
        .catch((err) => {
          console.warn("[AIStats] fallback used:", err);
          return { ai: entry?.result || fallbackAi(metrics), updatedAt: entry?.updatedAt || null, error: true };
        })
        .finally(() => { delete _inFlight[flightKey]; });
    }
    return _inFlight[flightKey];
  }

  function renderDashboardHtml({ metrics, ai, loading, isMobile }) {
    const data = ai || fallbackAi(metrics);
    const stampTone = data.stampTone === "sage" ? "is-sage" : "is-accent";
    const hasPct = metrics.hasPrev && metrics.diffPct !== null;
    const pctUp = hasPct && metrics.diffPct >= 0;
    const pctText = hasPct
      ? `${pctUp ? "▲" : "▼"} ${Math.abs(metrics.diffPct)}% dari bulan lalu`
      : (metrics.currCount > 0 ? "Bulan pertama" : "Belum ada data");
    const pctClass = !hasPct ? "is-neutral" : (pctUp ? "is-accent" : "is-sage");

    const j = metrics.juaraBoros;
    const jMax = Math.max(1, j.curr, j.prev);
    const jCurrW = Math.round((j.curr / jMax) * 100);
    const jPrevW = Math.round((j.prev / jMax) * 100);
    const jDeltaSign = j.delta >= 0 ? "+" : "-";
    const jDeltaText = metrics.hasPrev ? `${jDeltaSign}${compactRp(Math.abs(j.delta))}` : compactRp(j.curr);
    const quoteHtml = loading
      ? `<span class="cf-rcp-skel" style="width:82%;height:13px;"></span>`
      : `<p class="cf-rcp-fade">${escapeHtml(`"${data.dashboardQuote || ""}"`)}</p>`;

    if (isMobile) {
      return `
        <div class="cf-rcp-head">
          <div class="cf-rcp-title-wrap">
            <span class="material-symbols-outlined cf-rcp-icon" aria-hidden="true">receipt_long</span>
            <span class="cf-rcp-label">Struk Bulan ${escapeHtml(metrics.monthName)}</span>
            <span class="cf-rcp-sub">· AI RINGKAS</span>
          </div>
          <span class="cf-rcp-stamp ${stampTone}">${escapeHtml(data.stamp || "RINGKAS")}</span>
        </div>
        <div class="cf-rcp-dash-line"></div>
        <div class="cf-rcp-mob-mid">
          <div class="cf-rcp-mob-total">
            <div>
              <span class="cf-rcp-kicker">TOTAL PENGELUARAN</span>
              <p class="cf-rcp-big">${formatSpacedRp(metrics.currTotal)}</p>
            </div>
            <span class="cf-rcp-pill ${pctClass}">${pctText}</span>
          </div>
          <div class="cf-rcp-dash-line is-soft"></div>
          <div class="cf-rcp-juara">
            <div class="cf-rcp-juara-badge">
              <div class="cf-rcp-juara-ico"><span class="material-symbols-outlined" aria-hidden="true">${j.icon}</span></div>
              <span class="cf-rcp-juara-medal" title="Juara 1 Boros"><span class="material-symbols-outlined" aria-hidden="true">workspace_premium</span></span>
            </div>
            <div class="cf-rcp-juara-body">
              <div class="cf-rcp-juara-top">
                <div class="cf-rcp-juara-name-row">
                  <span class="cf-rcp-kicker">JUARA BOROS</span>
                  <span class="cf-rcp-juara-name">${escapeHtml(j.name)}</span>
                </div>
                <span class="cf-rcp-juara-delta">${jDeltaText}</span>
              </div>
              <div class="cf-rcp-bars">
                <div class="cf-rcp-bar-row"><span>${escapeHtml(metrics.monthShort)}</span><div class="cf-rcp-bar-track"><div class="cf-rcp-bar-fill is-curr" style="width:${jCurrW}%;"></div></div></div>
                ${metrics.hasPrev ? `<div class="cf-rcp-bar-row"><span>${escapeHtml(metrics.prevMonthShort)}</span><div class="cf-rcp-bar-track"><div class="cf-rcp-bar-fill is-prev" style="width:${jPrevW}%;"></div></div></div>` : ""}
              </div>
            </div>
          </div>
        </div>
        <div class="cf-rcp-dash-line"></div>
        <div class="cf-rcp-mob-foot">
          <div class="cf-rcp-quote-box">
            <span class="material-symbols-outlined" aria-hidden="true">auto_awesome</span>
            ${quoteHtml}
          </div>
          <a href="#/insight" class="cf-rcp-link-btn" data-ai-stat-link="1">
            <span>Lihat struk lengkap</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>`;
    }

    return `
      <div class="cf-rcp-head">
        <div class="cf-rcp-title-wrap">
          <span class="material-symbols-outlined cf-rcp-icon" aria-hidden="true">receipt_long</span>
          <span class="cf-rcp-label">Struk Bulan ${escapeHtml(metrics.monthName)}</span>
          <span class="cf-rcp-sub">· AI RINGKAS</span>
        </div>
        <span class="cf-rcp-stamp ${stampTone}">${escapeHtml(data.stamp || "RINGKAS")}</span>
      </div>
      <div class="cf-rcp-dash-line"></div>
      <div class="cf-rcp-desk-mid">
        <div class="cf-rcp-desk-total">
          <span class="cf-rcp-kicker">TOTAL PENGELUARAN</span>
          <p class="cf-rcp-big">${formatSpacedRp(metrics.currTotal)}</p>
          <span class="cf-rcp-pill ${pctClass}">${pctText}</span>
        </div>
        <div class="cf-rcp-desk-juara">
          <div class="cf-rcp-juara">
            <div class="cf-rcp-juara-badge">
              <div class="cf-rcp-juara-ico"><span class="material-symbols-outlined" aria-hidden="true">${j.icon}</span></div>
              <span class="cf-rcp-juara-medal" title="Juara 1 Boros"><span class="material-symbols-outlined" aria-hidden="true">workspace_premium</span></span>
            </div>
            <div class="cf-rcp-juara-body">
              <div class="cf-rcp-juara-top">
                <span class="cf-rcp-kicker">JUARA BOROS</span>
                <span class="cf-rcp-juara-delta">${jDeltaText}</span>
              </div>
              <span class="cf-rcp-juara-name">${escapeHtml(j.name)}</span>
              <div class="cf-rcp-bars">
                <div class="cf-rcp-bar-row"><span>${escapeHtml(metrics.monthShort)}</span><div class="cf-rcp-bar-track"><div class="cf-rcp-bar-fill is-curr" style="width:${jCurrW}%;"></div></div></div>
                ${metrics.hasPrev ? `<div class="cf-rcp-bar-row"><span>${escapeHtml(metrics.prevMonthShort)}</span><div class="cf-rcp-bar-track"><div class="cf-rcp-bar-fill is-prev" style="width:${jPrevW}%;"></div></div></div>` : ""}
              </div>
            </div>
          </div>
        </div>
        <div class="cf-rcp-desk-trend">${metrics.trendSvgHtml}</div>
      </div>
      <div class="cf-rcp-dash-line"></div>
      <div class="cf-rcp-desk-foot">
        <div class="cf-rcp-quote-pill">
          <span class="material-symbols-outlined" aria-hidden="true">auto_awesome</span>
          ${quoteHtml}
        </div>
        <a href="#/insight" class="cf-rcp-link-inline" data-ai-stat-link="1">
          <span>Lihat struk lengkap</span>
          <span aria-hidden="true">→</span>
        </a>
      </div>`;
  }

  function renderStatistikHtml({ metrics, ai, updatedAt, loading }) {
    const data = ai || fallbackAi(metrics);
    const stampTone = data.stampTone === "sage" ? "is-sage" : "is-accent";
    const diffUp = metrics.diffAmount >= 0;
    const diffBadgeText = metrics.hasPrev
      ? `${diffUp ? "+" : "-"}${formatSpacedRp(Math.abs(metrics.diffAmount))} (${diffUp ? "▲" : "▼"} ${Math.abs(metrics.diffPct || 0)}%)`
      : "Belum ada pembanding";

    const shiftsHtml = metrics.topShifts.map((s) => {
      const up = s.delta >= 0;
      const prevW = ((s.prev / metrics.maxShiftBar) * 100).toFixed(1);
      const currW = ((s.curr / metrics.maxShiftBar) * 100).toFixed(1);
      return `
        <div class="cf-rcp-shift-item">
          <div class="cf-rcp-shift-head">
            <div class="cf-rcp-shift-name">
              <span class="material-symbols-outlined ${up ? "is-up" : "is-down"}" aria-hidden="true">${s.icon}</span>
              <span>${escapeHtml(s.name)}</span>
            </div>
            <span class="cf-rcp-shift-pill ${up ? "is-up" : "is-down"}">${up ? "▲ +" : "▼ -"}${formatSpacedRp(Math.abs(s.delta))}</span>
          </div>
          <div class="cf-rcp-shift-bars">
            <div class="cf-rcp-shift-bar-row">
              <span class="cf-rcp-bar-lbl">${escapeHtml(metrics.prevMonthShort)}</span>
              <div class="cf-rcp-bar-track-lg"><div class="cf-rcp-bar-fill is-prev" style="width:${prevW}%;"></div></div>
              <span class="cf-rcp-bar-val">${compactRp(s.prev)}</span>
            </div>
            <div class="cf-rcp-shift-bar-row">
              <span class="cf-rcp-bar-lbl is-bold">${escapeHtml(metrics.monthShort)}</span>
              <div class="cf-rcp-bar-track-lg"><div class="cf-rcp-bar-fill ${up ? "is-up" : "is-down"}" style="width:${currW}%;"></div></div>
              <span class="cf-rcp-bar-val is-bold">${compactRp(s.curr)}</span>
            </div>
          </div>
        </div>`;
    }).join("");

    const allowedIcons = new Set(["restaurant", "savings", "shopping_bag", "directions_car", "receipt_long"]);
    const allowedTones = new Set(["blush", "sage", "lavender"]);
    const stepsList = Array.isArray(data.actionSteps) && data.actionSteps.length > 0
      ? data.actionSteps.slice(0, 3)
      : fallbackAi(metrics).actionSteps;
    const stepsHtml = stepsList.map((st, idx) => {
      const ico = allowedIcons.has(st?.icon) ? st.icon : ["restaurant", "savings", "shopping_bag"][idx % 3];
      const tone = allowedTones.has(st?.tone) ? st.tone : ["blush", "sage", "lavender"][idx % 3];
      return `
        <li class="cf-rcp-step-item">
          <span class="cf-rcp-step-ico is-${tone}"><span class="material-symbols-outlined" aria-hidden="true">${ico}</span></span>
          <span class="cf-rcp-step-text">${escapeHtml(st?.text || "")}</span>
        </li>`;
    }).join("");

    return `
      <div class="cf-rcp-stat-head">
        <div class="cf-rcp-stat-title-box">
          <div class="cf-rcp-stat-eyebrow">
            <span class="is-accent">STRUK EVALUASI</span>
            <span>·</span>
            <span>${escapeHtml(metrics.monthName.toUpperCase())} ${metrics.year}</span>
          </div>
          <h2 id="ai-main-title" class="cf-rcp-stat-headline ${loading ? "" : "cf-rcp-fade"}">
            ${loading ? `<span class="cf-rcp-skel" style="width:78%;height:22px;"></span>` : `${escapeHtml(data.headlineBefore || "")}<em class="is-em">${escapeHtml(data.headlineEm || "")}</em>${escapeHtml(data.headlineAfter || "")}`}
          </h2>
        </div>
        <div class="cf-rcp-stat-status">
          <div class="cf-rcp-stat-diff">
            <span class="cf-rcp-kicker">SELISIH VS ${escapeHtml(metrics.prevMonthShortUp)}</span>
            <span class="cf-rcp-stat-diff-val ${diffUp ? "is-up" : "is-down"}">${diffBadgeText}</span>
          </div>
          <span class="cf-rcp-stamp ${stampTone}">${escapeHtml(data.stamp || "RINGKAS")}</span>
        </div>
      </div>
      <div class="cf-rcp-dash-line"></div>
      ${metrics.hasPrev ? `
        <div class="cf-rcp-stat-grid">
          <div class="cf-rcp-stat-left">
            <div class="cf-rcp-stat-subhead">
              <h3>PERGESERAN POS TERBESAR (${escapeHtml(metrics.prevMonthShortUp)} → ${escapeHtml(metrics.monthShort.toUpperCase())})</h3>
              <div class="cf-rcp-stat-legend">
                <span><i class="is-prev"></i>${escapeHtml(metrics.prevMonthShort)}</span>
                <span><i class="is-up"></i>Naik</span>
                <span><i class="is-down"></i>Turun</span>
              </div>
            </div>
            <div class="cf-rcp-shifts">${shiftsHtml || `<p style="font-size:13px;color:var(--cf-muted);margin:8px 0;">Belum ada perubahan kategori.</p>`}</div>
          </div>
          <div class="cf-rcp-stat-right">
            <div class="cf-rcp-note-box">
              <span class="cf-rcp-note-kicker is-accent">CATATAN EVALUASI</span>
              ${loading
                ? `<span class="cf-rcp-skel" style="width:100%;height:14px;"></span><span class="cf-rcp-skel" style="width:76%;height:14px;"></span>`
                : `<p class="cf-rcp-note-text cf-rcp-fade">${escapeHtml(data.evaluationNote || "")}</p>`}
            </div>
            <div class="cf-rcp-dash-line"></div>
            <div class="cf-rcp-steps-box">
              <span class="cf-rcp-note-kicker is-sage">SARAN LANGKAH</span>
              ${loading
                ? `<span class="cf-rcp-skel" style="width:94%;height:14px;"></span><span class="cf-rcp-skel" style="width:86%;height:14px;"></span><span class="cf-rcp-skel" style="width:70%;height:14px;"></span>`
                : `<ul class="cf-rcp-steps cf-rcp-fade">${stepsHtml}</ul>`}
            </div>
          </div>
        </div>
      ` : `
        <div class="cf-rcp-stat-grid is-empty">
          <div class="cf-rcp-stat-left">
            <h3 class="cf-rcp-empty-title">Belum ada pembanding bulan lalu</h3>
            <p class="cf-rcp-note-text is-muted">Catatan ${escapeHtml(metrics.prevMonthName)} masih kosong. Grafik perbandingan per kategori akan muncul otomatis setelah ada dua bulan transaksi.</p>
          </div>
          <div class="cf-rcp-stat-right">
            <span class="cf-rcp-note-kicker is-sage">SARAN LANGKAH</span>
            <ul class="cf-rcp-steps">${stepsHtml}</ul>
          </div>
        </div>
      `}
      <div class="cf-rcp-dash-line"></div>
      <div class="cf-rcp-stat-foot">
        <span class="cf-rcp-printed">
          <span>Dicetak ${formatTimestamp(updatedAt || Date.now())}</span>
          <span aria-hidden="true">·</span>
          <span>Auto tiap minggu</span>
        </span>
        ${metrics.currCount > 0 ? `<button type="button" id="ai-refresh-btn" class="cf-rcp-refresh-btn" ${loading ? "disabled" : ""}>
          <span class="material-symbols-outlined ${loading ? "is-spin" : ""}" aria-hidden="true">refresh</span>
          <span>${loading ? "Memperbarui..." : "Perbarui analisis"}</span>
        </button>` : ""}
      </div>`;
  }

  return {
    getWeekKey,
    computeMetrics,
    loadAnalysis,
    renderDashboardHtml,
    renderStatistikHtml,
  };
})();
window.AIStats = AIStats;
