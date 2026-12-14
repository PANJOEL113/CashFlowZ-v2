const AITxModal = (function () {
  let state = {
    username: null,
    activeTab: "text",
    promptText: "",
    receiptFile: null,
    receiptPreviewUrl: "",
    receiptStrukUrl: "",
    receiptUploadErr: "",
    receiptNote: "",
    accounts: [],
    categories: { income: [], expense: [] },
    subcategories: {},
    merchants: [],
    merchantNames: [],
    items: [],
    editingIdx: -1,
    editingDraft: null,
    isAnalyzing: false,
    isSaving: false,
    errorMsg: "",
  };

  let _analyzeSeq = 0;
  const AI_TIMEOUT_MS = 25000;

  function revokeReceiptPreview() {
    if (state.receiptPreviewUrl && state.receiptPreviewUrl.startsWith("blob:")) {
      try { URL.revokeObjectURL(state.receiptPreviewUrl); } catch (e) { /* ignore */ }
    }
  }

  function open(username) {
    revokeReceiptPreview();
    state.username = username;
    state.activeTab = "text";
    state.promptText = "";
    state.receiptFile = null;
    state.receiptPreviewUrl = "";
    state.receiptStrukUrl = "";
    state.receiptUploadErr = "";
    state.receiptNote = "";
    state.items = [];
    state.editingIdx = -1;
    state.isAnalyzing = false;
    state.isSaving = false;
    state.errorMsg = "";

    Promise.all([
      DataStore.getAccounts(username),
      DataStore.getCategories(username),
      DataStore.getSubcategories(username),
      DataStore.getMerchants(username),
      DataStore.getTransactions(username),
    ]).then(([accounts, categories, subcategories, merchants, allTx]) => {
      state.accounts = accounts || [];
      state.categories = {
        income: categories?.income || [],
        expense: categories?.expense || [],
      };
      state.subcategories = subcategories || {};
      state.merchants = merchants || [];

      const merSet = new Set();
      (allTx || []).forEach((t) => {
        const n = resolveMerchantName(t, state.merchants);
        if (n) merSet.add(n);
      });
      (state.merchants || []).forEach((m) => {
        if (m && m.name) merSet.add(String(m.name).trim());
      });
      state.merchantNames = Array.from(merSet);

      render();
    }).catch((err) => {
      console.error("[AITxModal] load error:", err);
      Toast.error("Gagal memuat data untuk AI.");
    });
  }

  function findByName(list, name) {
    const q = String(name || "").trim().toLowerCase();
    if (!q || !Array.isArray(list)) return null;
    return list.find((x) => String(x.name || "").trim().toLowerCase() === q)
      || list.find((x) => String(x.name || "").trim().toLowerCase().includes(q))
      || null;
  }

  function normalizeItem(raw) {
    const jenis = raw && raw.jenis === "income" ? "income" : "expense";
    const nominal = Math.max(0, Math.round(Number(raw?.nominal) || 0));
    const dateRaw = String(raw?.tanggal || "").trim();
    const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : todayISO();

    const acc = findByName(state.accounts, raw?.akun);
    const catList = state.categories[jenis] || [];
    const cat = findByName(catList, raw?.kategori);
    const subList = cat ? (state.subcategories[cat.id] || []) : [];
    const sub = findByName(subList, raw?.subkategori);

    return {
      jenis,
      nominal,
      tanggal,
      accountId: acc ? acc.id : "",
      categoryId: cat ? cat.id : "",
      subcategoryId: sub ? sub.id : "",
      merchantName: String(raw?.merchant || "").trim(),
      note: String(raw?.keterangan || "").trim(),
    };
  }

  function isItemValid(item) {
    return item
      && (item.jenis === "income" || item.jenis === "expense")
      && Number(item.nominal) > 0
      && /^\d{4}-\d{2}-\d{2}$/.test(item.tanggal || "")
      && !!item.accountId
      && !!item.categoryId;
  }

  function formatRupiahSpaced(amount) {
    const n = Math.round(Number(amount) || 0);
    const sign = n < 0 ? "-" : "";
    return sign + "Rp " + Math.abs(n).toLocaleString("id-ID");
  }

  function render() {
    const isMob = window.innerWidth <= 900;
    const tabsHtml = `
      <div class="cf-ai-tabs${isMob ? " is-mobile" : ""}" role="tablist" aria-label="Metode input AI">
        <button type="button" role="tab" aria-selected="${state.activeTab === "text"}" data-ai-tab="text" class="cf-ai-tab${state.activeTab === "text" ? " is-active" : ""}">
          <span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">auto_awesome</span>
          <span>Teks Bebas</span>
        </button>
        <button type="button" role="tab" aria-selected="${state.activeTab === "receipt"}" data-ai-tab="receipt" class="cf-ai-tab${state.activeTab === "receipt" ? " is-active" : ""}">
          <span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">receipt_long</span>
          <span>Scan Struk</span>
        </button>
      </div>`;

    Modal.open(`
      <div class="cf-ai-modal${isMob ? " is-mobile" : ""}">
        <header class="cf-ai-head">
          <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
            <h1 class="cf-ai-title">Catat pakai AI.</h1>
            <p class="cfm-mono-xs" style="margin:0;letter-spacing:0.1em;">+ TAMBAH DENGAN AI</p>
          </div>

          <div class="cf-ai-head-right">
            ${isMob ? "" : tabsHtml}
            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
              <button type="button" id="aiManualBtn" class="cf-ai-manual-btn">
                <span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">edit_note</span>
                <span>${isMob ? "Manual" : "Form Manual"}</span>
              </button>
              <button type="button" id="aiCloseBtn" class="cfd-qp-close" aria-label="Tutup Tambah dengan AI">
                <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
              </button>
            </div>
          </div>
        </header>

        ${isMob ? tabsHtml : ""}

        <div class="cf-ai-grid">
          <div class="cf-ai-col-left" id="aiInputPanelWrap"></div>
          <div class="cf-ai-col-right" id="aiResultPanelWrap"></div>
        </div>

        <footer class="cf-ai-foot" id="aiFooterWrap"></footer>
      </div>`);

    renderInputPanel();
    renderResultsPanel();
    renderFooter();
    wireHeader();
  }

  function cancelAndClose() {
    _analyzeSeq++;
    state.isAnalyzing = false;
    state.isSaving = false;
    revokeReceiptPreview();
    Modal.close();
  }

  function wireHeader() {
    const closeBtn = document.getElementById("aiCloseBtn");
    if (closeBtn) closeBtn.onclick = cancelAndClose;

    const manualBtn = document.getElementById("aiManualBtn");
    if (manualBtn) {
      manualBtn.onclick = () => {
        _analyzeSeq++;
        state.isAnalyzing = false;
        revokeReceiptPreview();
        Modal.swap(() => {
          if (typeof window.openAddTransaction === "function") {
            window.openAddTransaction();
          }
        });
      };
    }

    document.querySelectorAll("[data-ai-tab]").forEach((btn) => {
      btn.onclick = () => {
        if (state.isSaving) return;
        if (state.isAnalyzing) {
          _analyzeSeq++;
          state.isAnalyzing = false;
        }
        state.activeTab = btn.getAttribute("data-ai-tab") || "text";
        document.querySelectorAll("[data-ai-tab]").forEach((b) => {
          const on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", String(on));
        });
        renderInputPanel();
        const inputWrap = document.getElementById("aiInputPanelWrap");
        if (inputWrap) {
          inputWrap.classList.remove("cf-ai-panel-in");
          void inputWrap.offsetWidth;
          inputWrap.classList.add("cf-ai-panel-in");
        }
      };
    });
  }

  function renderInputPanel() {
    const wrap = document.getElementById("aiInputPanelWrap");
    if (!wrap) return;

    const errHtml = state.errorMsg
      ? `<div class="cf-ai-err" role="alert">${escapeHtml(state.errorMsg)}</div>`
      : "";

    if (state.activeTab === "text") {
      const isMob = window.innerWidth <= 900;
      wrap.innerHTML = `
        <div class="cf-ai-card">
          <div style="display:flex;flex-direction:column;gap:8px;flex:1;">
            <label for="aiPromptInput" class="cfm-mono-xs">CERITAKAN TRANSAKSIMU</label>
            <textarea id="aiPromptInput" class="cf-ai-textarea" rows="${isMob ? 4 : 8}" style="${isMob ? "min-height:104px;" : ""}" placeholder="Contoh: Tadi pagi beli kopi susu 22rb pakai Brimo, terus makan siang 18rb cash...">${escapeHtml(state.promptText)}</textarea>
            <details class="cf-ai-dictate-box">
              <summary class="cf-ai-dictate-summary">
                <span class="material-symbols-outlined" style="font-size:15px;color:var(--cf-accent-ink);" aria-hidden="true">mic</span>
                <span>Cara pakai dikte suara</span>
                <span class="material-symbols-outlined cf-ai-dictate-chev" style="font-size:16px;margin-left:auto;" aria-hidden="true">expand_more</span>
              </summary>
              <div class="cf-ai-dictate-body">
                <div><strong>Android:</strong> Ketuk teks → ikon <strong>🎤</strong> di keyboard.</div>
                <div><strong>iOS:</strong> Ketuk teks → ikon <strong>🎤</strong> di kanan bawah keyboard.</div>
                <div><strong>PC:</strong> Klik teks → <strong>Win + H</strong> (Win) / <strong>Fn 2×</strong> (Mac).</div>
              </div>
            </details>
            ${errHtml}
          </div>
          <div class="cf-ai-input-actions">
            <button type="button" id="aiClearBtn" class="cf-ai-btn-ghost" ${state.isAnalyzing ? "disabled" : ""}>Bersihkan</button>
            <button type="button" id="aiAnalyzeBtn" class="cf-ai-btn-primary" ${state.isAnalyzing ? "disabled" : ""}>
              ${state.isAnalyzing
                ? `<span class="btn-spinner"></span><span>Menganalisis...</span>`
                : `<span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">auto_awesome</span><span>Analisis AI</span>`}
            </button>
          </div>
        </div>`;

      const promptEl = document.getElementById("aiPromptInput");
      if (promptEl) {
        promptEl.addEventListener("input", () => {
          state.promptText = promptEl.value;
          if (state.errorMsg) {
            state.errorMsg = "";
            const errEl = wrap.querySelector(".cf-ai-err");
            if (errEl) errEl.remove();
          }
        });
      }
      const clearBtn = document.getElementById("aiClearBtn");
      if (clearBtn) {
        clearBtn.onclick = () => {
          state.promptText = "";
          state.errorMsg = "";
          renderInputPanel();
          const el = document.getElementById("aiPromptInput");
          if (el) el.focus();
        };
      }
      const analyzeBtn = document.getElementById("aiAnalyzeBtn");
      if (analyzeBtn) analyzeBtn.onclick = runTextAnalysis;
    } else if (state.activeTab === "receipt") {
      const uploadErrHtml = state.receiptUploadErr ? `
        <div class="cf-photo-err" role="alert">
          <p class="cf-photo-err-msg">${escapeHtml(state.receiptUploadErr)}</p>
          <div class="cf-photo-err-actions">
            <button type="button" class="cf-photo-btn is-retry" id="aiReceiptRetryBtn">Coba Lagi</button>
            <button type="button" class="cf-photo-btn is-skip" id="aiReceiptSkipBtn">Simpan Tanpa Foto</button>
          </div>
        </div>` : "";

      const dropOrPreview = state.receiptPreviewUrl ? `
        <div class="cf-photo-preview-card">
          <button type="button" class="cf-photo-thumb-btn" id="aiReceiptZoomBtn" title="Lihat ukuran penuh">
            <img src="${escapeHtml(state.receiptPreviewUrl)}" alt="Preview foto struk" class="cf-photo-preview-img" style="max-height:170px;">
          </button>
          <div class="cf-photo-preview-actions">
            <button type="button" class="cf-photo-btn" id="aiReceiptChangeBtn" ${state.isAnalyzing || state.isSaving ? "disabled" : ""}>
              <span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">upload_file</span>
              <span>Ganti</span>
            </button>
            <button type="button" class="cf-photo-btn is-del" id="aiReceiptRemoveBtn" ${state.isAnalyzing || state.isSaving ? "disabled" : ""}>
              <span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">delete</span>
              <span>Hapus</span>
            </button>
          </div>
        </div>` : `
        <div class="cf-ai-dropzone" id="aiReceiptDropzone" role="button" tabindex="0" aria-label="Pilih atau seret foto struk">
          <span class="cf-ai-drop-icon">
            <span class="material-symbols-outlined" style="font-size:24px;" aria-hidden="true">receipt_long</span>
          </span>
          <div style="display:flex;flex-direction:column;gap:4px;">
            <p style="margin:0;font-family:var(--cf-font-display);font-size:17px;font-weight:600;color:var(--cf-ink);">Seret &amp; lepas foto struk di sini</p>
            <p style="margin:0;font-size:12px;color:var(--cf-muted);">AI otomatis membaca toko, nominal total, dan metode bayar</p>
          </div>
          <div class="cf-ai-drop-btns">
            <button type="button" class="cf-ai-btn-ghost" id="aiReceiptPickBtn" style="color:var(--cf-ink);display:inline-flex;align-items:center;gap:6px;">
              <span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">upload_file</span>
              <span>Pilih File</span>
            </button>
            <button type="button" class="cf-ai-btn-ghost" id="aiReceiptCamBtn" style="color:var(--cf-ink);display:inline-flex;align-items:center;gap:6px;">
              <span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">photo_camera</span>
              <span>Kamera</span>
            </button>
          </div>
        </div>`;

      wrap.innerHTML = `
        <div class="cf-ai-card">
          <div style="display:flex;flex-direction:column;gap:10px;flex:1;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span class="cfm-mono-xs">UNGGAH FOTO STRUK</span>
              <span class="cf-ai-fmt-pill">JPG · PNG · WEBP</span>
            </div>
            ${dropOrPreview}
            <div style="display:flex;flex-direction:column;gap:4px;">
              <label for="aiReceiptNote" class="cfm-mono-xs">CATATAN UNTUK AI (OPSIONAL)</label>
              <input type="text" id="aiReceiptNote" class="cf-ai-note-input" placeholder="Misal: Pisahkan kopi &amp; snack, bayar QRIS Brimo..." value="${escapeHtml(state.receiptNote)}" ${state.isAnalyzing || state.isSaving ? "disabled" : ""}>
            </div>
            ${errHtml}
            ${uploadErrHtml}
            <input type="file" id="aiReceiptFile" accept="image/jpeg,image/png,image/webp" hidden>
            <input type="file" id="aiReceiptCam" accept="image/jpeg,image/png,image/webp" capture="environment" hidden>
          </div>
          <div class="cf-ai-input-actions" style="justify-content:center;">
            <button type="button" id="aiScanBtn" class="cf-ai-btn-primary" ${!state.receiptFile || state.isAnalyzing ? "disabled" : ""}>
              ${state.isAnalyzing
                ? `<span class="btn-spinner"></span><span>Memindai Struk...</span>`
                : `<span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">document_scanner</span><span>Scan &amp; Analisis</span>`}
            </button>
          </div>
        </div>`;

      wireReceiptPanel();
    }
  }

  function handleReceiptFile(file) {
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      Toast.error("Hanya gambar JPG, PNG, atau WEBP yang diperbolehkan.");
      return;
    }
    compressImageFile(file, 1600, 0.8).then((processed) => {
      revokeReceiptPreview();
      state.receiptFile = processed;
      state.receiptPreviewUrl = URL.createObjectURL(processed);
      state.receiptStrukUrl = "";
      state.receiptUploadErr = "";
      state.errorMsg = "";
      renderInputPanel();
    }).catch((err) => {
      console.error("[AITxModal] receipt compress error:", err);
      Toast.error(err.message || "Gagal memproses foto struk.");
    });
  }

  function clearReceiptFile() {
    revokeReceiptPreview();
    state.receiptFile = null;
    state.receiptPreviewUrl = "";
    state.receiptStrukUrl = "";
    state.receiptUploadErr = "";
    state.receiptNote = "";
    renderInputPanel();
  }

  function wireReceiptPanel() {
    const fileIn = document.getElementById("aiReceiptFile");
    const camIn = document.getElementById("aiReceiptCam");
    if (fileIn) fileIn.onchange = (e) => handleReceiptFile(e.target.files && e.target.files[0]);
    if (camIn) camIn.onchange = (e) => handleReceiptFile(e.target.files && e.target.files[0]);

    const pickBtn = document.getElementById("aiReceiptPickBtn");
    const camBtn = document.getElementById("aiReceiptCamBtn");
    if (pickBtn && fileIn) pickBtn.onclick = (e) => { e.stopPropagation(); fileIn.click(); };
    if (camBtn && camIn) camBtn.onclick = (e) => { e.stopPropagation(); camIn.click(); };

    const drop = document.getElementById("aiReceiptDropzone");
    if (drop && fileIn) {
      drop.onclick = (e) => { if (!e.target.closest("button")) fileIn.click(); };
      drop.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileIn.click(); } };
      ["dragenter", "dragover"].forEach((ev) => {
        drop.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); drop.classList.add("is-dragover"); });
      });
      ["dragleave", "drop"].forEach((ev) => {
        drop.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); drop.classList.remove("is-dragover"); });
      });
      drop.addEventListener("drop", (e) => {
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) handleReceiptFile(f);
      });
    }

    const zoomBtn = document.getElementById("aiReceiptZoomBtn");
    if (zoomBtn && state.receiptPreviewUrl) {
      zoomBtn.onclick = () => openPhotoViewer(state.receiptPreviewUrl, "Foto Struk");
    }
    const changeBtn = document.getElementById("aiReceiptChangeBtn");
    if (changeBtn && fileIn) changeBtn.onclick = () => fileIn.click();
    const removeBtn = document.getElementById("aiReceiptRemoveBtn");
    if (removeBtn) removeBtn.onclick = clearReceiptFile;

    const noteInput = document.getElementById("aiReceiptNote");
    if (noteInput) {
      noteInput.oninput = (e) => {
        state.receiptNote = e.target.value;
      };
    }

    const scanBtn = document.getElementById("aiScanBtn");
    if (scanBtn) scanBtn.onclick = runReceiptAnalysis;

    const retryBtn = document.getElementById("aiReceiptRetryBtn");
    if (retryBtn) retryBtn.onclick = () => saveAll();
    const skipBtn = document.getElementById("aiReceiptSkipBtn");
    if (skipBtn) {
      skipBtn.onclick = () => {
        clearReceiptFile();
        saveAll({ skipPhoto: true });
      };
    }
  }

  async function runReceiptAnalysis() {
    if (state.isAnalyzing || state.isSaving) return;
    if (!state.receiptFile) {
      Toast.error("Pilih atau ambil foto struk terlebih dahulu.");
      return;
    }
    if (!window.FBAI || typeof window.FBAI.analyzeTransactions !== "function") {
      state.errorMsg = "Layanan AI belum siap. Muat ulang halaman lalu coba lagi.";
      renderInputPanel();
      return;
    }

    state.isAnalyzing = true;
    state.errorMsg = "";
    state.receiptUploadErr = "";
    renderInputPanel();

    try {
      const b64 = await blobToBase64(state.receiptFile);
      const extraNote = String(state.receiptNote || "").trim();
      const prompt = extraNote
        ? `Baca foto struk ini dan ekstrak transaksinya. Catatan tambahan user: "${extraNote}". Ikuti instruksi/konteks pada catatan user (termasuk pemisahan item, akun bayar, atau keterangan), dan pisahkan transaksi jika ada item dengan kategori/subkategori berbeda.`
        : "Baca foto struk ini dan ekstrak transaksinya. Periksa setiap item: jika ada item berbeda kategori atau subkategori (misal kopi/minuman vs snack/makanan), pisahkan menjadi beberapa transaksi; gabungkan hanya jika semua item berada di kategori & subkategori yang sama.";
      const rawList = await window.FBAI.analyzeTransactions({
        text: prompt,
        inlineData: { data: b64, mimeType: state.receiptFile.type || "image/jpeg" },
        context: {
          today: todayISO(),
          accounts: state.accounts,
          categories: state.categories,
          subcategories: state.subcategories,
          merchants: state.merchantNames,
        },
      });
      const mapped = (rawList || []).map(normalizeItem);
      if (mapped.length === 0) {
        state.errorMsg = "AI tidak dapat membaca transaksi dari foto struk ini. Pastikan foto jelas dan tidak buram.";
      } else {
        state.items = mapped;
        state.editingIdx = -1;
      }
    } catch (err) {
      console.error("[AITxModal] scan receipt error:", err);
      const code = String(err && err.code || "");
      const rawMsg = String(err && err.message || err || "");
      const combined = (code + " " + rawMsg).toLowerCase();
      if (combined.includes("429") || combined.includes("resource-exhausted") || combined.includes("quota")) {
        state.errorMsg = "Batas permintaan AI tercapai sementara. Tunggu sebentar lalu coba lagi.";
      } else if (combined.includes("appcheck") || combined.includes("403") || combined.includes("permission")) {
        state.errorMsg = "Akses AI ditolak / App Check gagal: " + (code || rawMsg.slice(0, 120));
      } else {
        state.errorMsg = "Gagal memindai struk dengan AI: " + (code ? code + " — " : "") + rawMsg.slice(0, 140);
      }
    } finally {
      state.isAnalyzing = false;
      renderInputPanel();
      renderResultsPanel();
      renderFooter();
    }
  }

  async function runTextAnalysis() {
    if (state.isAnalyzing || state.isSaving) return;
    const text = String(state.promptText || "").trim();
    if (!text) {
      Toast.error("Tulis transaksi terlebih dahulu.");
      const el = document.getElementById("aiPromptInput");
      if (el) {
        if (typeof triggerShake === "function") triggerShake(el);
        el.focus();
      }
      return;
    }
    if (!window.FBAI || typeof window.FBAI.analyzeTransactions !== "function") {
      state.errorMsg = "Layanan AI belum siap. Muat ulang halaman lalu coba lagi.";
      renderInputPanel();
      return;
    }

    state.isAnalyzing = true;
    state.errorMsg = "";
    renderInputPanel();

    try {
      const rawList = await window.FBAI.analyzeTransactions({
        text,
        context: {
          today: todayISO(),
          accounts: state.accounts,
          categories: state.categories,
          subcategories: state.subcategories,
          merchants: state.merchantNames,
        },
      });
      const mapped = (rawList || []).map(normalizeItem);
      if (mapped.length === 0) {
        state.errorMsg = "AI tidak menemukan transaksi dari teks tersebut. Coba tuliskan nominal dan keterangannya lebih jelas.";
      } else {
        state.items = mapped;
        state.editingIdx = -1;
      }
    } catch (err) {
      console.error("[AITxModal] analyze error:", err);
      const code = String(err && err.code || "");
      const rawMsg = String(err && err.message || err || "");
      const combined = (code + " " + rawMsg).toLowerCase();
      if (combined.includes("429") || combined.includes("resource-exhausted") || combined.includes("quota")) {
        state.errorMsg = "Batas permintaan AI tercapai sementara. Tunggu sebentar lalu coba lagi.";
      } else if (combined.includes("appcheck") || combined.includes("403") || combined.includes("permission")) {
        state.errorMsg = "Akses AI ditolak / App Check gagal: " + (code || rawMsg.slice(0, 120));
      } else {
        state.errorMsg = "Gagal menganalisis teks dengan AI: " + (code ? code + " — " : "") + rawMsg.slice(0, 140);
      }
    } finally {
      state.isAnalyzing = false;
      renderInputPanel();
      renderResultsPanel();
      renderFooter();
    }
  }

  function renderResultsPanel() {
    const wrap = document.getElementById("aiResultPanelWrap");
    if (!wrap) return;
    const n = state.items.length;
    const allValid = n > 0 && state.items.every(isItemValid);

    let badgeHtml = `<span class="cf-ai-status-pill is-empty">Belum ada hasil</span>`;
    if (n > 0) {
      badgeHtml = allValid
        ? `<span class="cf-ai-status-pill is-ready">Simpan</span>`
        : `<span class="cf-ai-status-pill is-warn">Lengkapi</span>`;
    }

    let listHtml = "";
    if (n === 0) {
      listHtml = `
        <div class="cf-ai-empty">
          <span class="material-symbols-outlined" style="font-size:28px;color:var(--cf-muted);" aria-hidden="true">auto_awesome</span>
          <p style="margin:0;font-family:var(--cf-font-display);font-size:17px;font-weight:600;color:var(--cf-ink);">Belum ada transaksi terdeteksi</p>
          <p style="margin:0;font-size:12px;color:var(--cf-muted);">Ketik transaksi di sebelah kiri lalu tekan <strong>Analisis AI</strong>.</p>
        </div>`;
    } else {
      listHtml = state.items.map((item, idx) => renderResultItem(item, idx)).join("");
    }

    const netTotal = state.items.reduce((sum, it) => sum + (it.jenis === "income" ? it.nominal : -it.nominal), 0);
    const totalCls = netTotal > 0 ? "is-inc" : (netTotal < 0 ? "" : "is-zero");
    const totalSign = netTotal > 0 ? "+" : "";

    wrap.innerHTML = `
      <div class="cf-ai-card">
        <div style="display:flex;flex-direction:column;gap:10px;flex:1;min-height:0;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span class="cfm-mono-xs" style="font-size:11px;">HASIL DETEKSI · ${n} TRANSAKSI</span>
            ${badgeHtml}
          </div>
          <div class="cf-ai-list" id="aiParsedList">${listHtml}</div>
        </div>
        <div class="cf-ai-total-row">
          <span style="font-size:12.5px;color:var(--cf-muted);">Total terdeteksi (${n} item)</span>
          <span class="cf-ai-total-amt ${totalCls}">${n > 0 ? totalSign + formatRupiahSpaced(netTotal) : "Rp 0"}</span>
        </div>
      </div>`;

    wireResultEvents();
  }

  function renderResultItem(item, idx) {
    if (state.editingIdx === idx) {
      return renderItemEditor(item, idx);
    }
    const acc = state.accounts.find((a) => a.id === item.accountId);
    const cat = (state.categories[item.jenis] || []).find((c) => c.id === item.categoryId);
    const sub = item.categoryId && item.subcategoryId
      ? (state.subcategories[item.categoryId] || []).find((s) => s.id === item.subcategoryId)
      : null;
    const valid = isItemValid(item);
    const sign = item.jenis === "income" ? "+" : "-";
    const amtCls = item.jenis === "income" ? "is-inc" : "";
    const metaParts = [item.note, sub ? sub.name : "", item.merchantName, formatDateID(item.tanggal)].filter(Boolean);
    const isMob = window.innerWidth <= 900;

    if (isMob) {
      return `
        <div class="cf-ai-item is-mobile${valid ? "" : " is-invalid"}" data-idx="${idx}">
          <div class="cf-ai-mob-top">
            <div class="cf-ai-item-left">
              <span class="cf-ai-item-emo">${escapeHtml(cat ? (cat.emoji || "🏷️") : "❓")}</span>
              <div style="min-width:0;flex:1;">
                <span class="cf-ai-item-cat">${cat ? escapeHtml(cat.name) : '<em style="color:var(--cf-accent-ink);font-style:normal;">Pilih kategori</em>'}${sub ? ` <span style="font-weight:500;color:var(--cf-muted);">· ${escapeHtml(sub.name)}</span>` : ""}</span>
                <p class="cf-ai-item-sub">${escapeHtml(metaParts.join(" · ") || "—")}</p>
              </div>
            </div>
            <button type="button" class="cf-ai-icon-btn" data-edit-idx="${idx}" title="Ubah transaksi" aria-label="Ubah transaksi ${idx + 1}">
              <span class="material-symbols-outlined" style="font-size:14px;" aria-hidden="true">edit</span>
            </button>
          </div>
          <div class="cf-ai-mob-bot">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="cf-ai-item-acc${acc ? "" : " is-missing"}">${acc ? escapeHtml(acc.name) : "Pilih akun"}</span>
              <span class="cf-ai-item-type" style="display:inline;">${item.jenis === "income" ? "PENDAPATAN" : "PENGELUARAN"}</span>
            </div>
            <span class="cf-ai-item-amt ${amtCls}">${item.nominal > 0 ? sign + formatRupiahSpaced(item.nominal) : "Rp 0"}</span>
          </div>
        </div>`;
    }

    return `
      <div class="cf-ai-item${valid ? "" : " is-invalid"}" data-idx="${idx}">
        <div class="cf-ai-item-left">
          <span class="cf-ai-item-emo">${escapeHtml(cat ? (cat.emoji || "🏷️") : "❓")}</span>
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="cf-ai-item-cat">${cat ? escapeHtml(cat.name) : '<em style="color:var(--cf-accent-ink);font-style:normal;">Pilih kategori</em>'}</span>
              <span class="cf-ai-item-acc${acc ? "" : " is-missing"}">${acc ? escapeHtml(acc.name) : "Pilih akun"}</span>
            </div>
            <p class="cf-ai-item-sub">${escapeHtml(metaParts.join(" · ") || "—")}</p>
          </div>
        </div>
        <div class="cf-ai-item-right">
          <div style="text-align:right;">
            <span class="cf-ai-item-amt ${amtCls}">${item.nominal > 0 ? sign + formatRupiahSpaced(item.nominal) : "Rp 0"}</span>
            <span class="cf-ai-item-type">${item.jenis === "income" ? "PENDAPATAN" : "PENGELUARAN"}</span>
          </div>
          <button type="button" class="cf-ai-icon-btn" data-edit-idx="${idx}" title="Ubah transaksi" aria-label="Ubah transaksi ${idx + 1}">
            <span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">edit</span>
          </button>
        </div>
      </div>`;
  }

  function renderItemEditor(item, idx) {
    const draft = state.editingDraft || item;
    const cats = state.categories[draft.jenis] || [];
    const subs = draft.categoryId ? (state.subcategories[draft.categoryId] || []) : [];
    return `
      <div class="cf-ai-editor" data-edit-form="${idx}">
        <div class="cf-ai-ed-head">
          <span class="cf-ai-ed-title">UBAH TRANSAKSI #${idx + 1}</span>
          <div class="cf-ai-ed-type-pill">
            <button type="button" data-ed-type="expense" class="cf-ai-ed-type-btn${draft.jenis === "expense" ? " is-active" : ""}">Keluar</button>
            <button type="button" data-ed-type="income" class="cf-ai-ed-type-btn${draft.jenis === "income" ? " is-active" : ""}">Masuk</button>
          </div>
        </div>

        <div class="cf-ai-ed-row3">
          <div class="cf-ai-ed-field">
            <label class="cfm-mono-xs">NOMINAL (RP)</label>
            <input type="text" inputmode="numeric" class="cf-ai-ed-input" id="aiEdAmount" value="${draft.nominal > 0 ? formatThousandID(draft.nominal) : ""}" placeholder="0">
          </div>
          <div class="cf-ai-ed-field">
            <label class="cfm-mono-xs">KATEGORI</label>
            <select class="cf-ai-ed-input" id="aiEdCategory">
              <option value="">— Pilih —</option>
              ${cats.map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === draft.categoryId ? "selected" : ""}>${escapeHtml((c.emoji || "") + " " + c.name)}</option>`).join("")}
            </select>
          </div>
          <div class="cf-ai-ed-field">
            <label class="cfm-mono-xs">SUB KATEGORI</label>
            <select class="cf-ai-ed-input" id="aiEdSubcategory">
              <option value="">Tidak pakai</option>
              ${subs.map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === draft.subcategoryId ? "selected" : ""}>${escapeHtml(s.name)}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="cf-ai-ed-row12">
          <div class="cf-ai-ed-field" style="grid-column:span 4;">
            <label class="cfm-mono-xs">SUMBER DANA</label>
            <select class="cf-ai-ed-input" id="aiEdAccount">
              <option value="">— Pilih —</option>
              ${state.accounts.map((a) => `<option value="${escapeHtml(a.id)}" ${a.id === draft.accountId ? "selected" : ""}>${escapeHtml(a.name)}</option>`).join("")}
            </select>
          </div>
          <div class="cf-ai-ed-field" style="grid-column:span 4;">
            <label class="cfm-mono-xs">CATATAN</label>
            <input type="text" class="cf-ai-ed-input" id="aiEdNote" value="${escapeHtml(draft.note || "")}" placeholder="Opsional">
          </div>
          <div class="cf-ai-ed-field" style="grid-column:span 4;">
            <label class="cfm-mono-xs">TANGGAL</label>
            <input type="date" class="cf-ai-ed-input" id="aiEdDate" value="${escapeHtml(draft.tanggal)}">
          </div>
        </div>

        ${draft.jenis === "expense" ? `
          <div class="cf-ai-ed-field" style="margin-top:6px;">
            <label class="cfm-mono-xs">MERCHANT / TOKO (OPSIONAL)</label>
            <input type="text" class="cf-ai-ed-input" id="aiEdMerchant" list="aiMerchantList" value="${escapeHtml(draft.merchantName || "")}" placeholder="Ketik atau pilih toko...">
            <datalist id="aiMerchantList">
              ${state.merchantNames.map((m) => `<option value="${escapeHtml(m)}"></option>`).join("")}
            </datalist>
          </div>` : ""}

        <div class="cf-ai-ed-foot">
          <button type="button" class="cf-ai-ed-del" id="aiEdDelBtn">
            <span class="material-symbols-outlined" style="font-size:14px;" aria-hidden="true">delete</span>
            <span>Hapus</span>
          </button>
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" class="cf-ai-btn-ghost" id="aiEdCancelBtn" style="padding:5px 10px;font-size:11.5px;border-radius:8px;">Batal</button>
            <button type="button" class="cf-ai-ed-apply" id="aiEdDoneBtn">Terapkan</button>
          </div>
        </div>
      </div>`;
  }

  function readDraftFromEditor() {
    if (!state.editingDraft) return;
    const val = (id) => { const el = document.getElementById(id); return el ? el.value : ""; };
    const parsedAmt = parseThousandID(val("aiEdAmount"));
    state.editingDraft.nominal = Number.isFinite(parsedAmt) && parsedAmt > 0 ? parsedAmt : 0;
    state.editingDraft.tanggal = val("aiEdDate") || todayISO();
    state.editingDraft.accountId = val("aiEdAccount");
    state.editingDraft.categoryId = val("aiEdCategory");
    state.editingDraft.subcategoryId = val("aiEdSubcategory");
    if (document.getElementById("aiEdMerchant")) {
      state.editingDraft.merchantName = val("aiEdMerchant").trim();
    }
    state.editingDraft.note = val("aiEdNote").trim();
  }

  function commitEditor(idx) {
    readDraftFromEditor();
    if (state.items[idx] && state.editingDraft) {
      state.items[idx] = { ...state.editingDraft };
    }
    state.editingDraft = null;
  }

  function wireResultEvents() {
    document.querySelectorAll("[data-edit-idx]").forEach((btn) => {
      btn.onclick = () => {
        if (state.editingIdx !== -1) commitEditor(state.editingIdx);
        const idx = Number(btn.getAttribute("data-edit-idx"));
        state.editingIdx = idx;
        state.editingDraft = { ...state.items[idx] };
        renderResultsPanel();
        renderFooter();
      };
    });

    if (state.editingIdx !== -1) {
      const idx = state.editingIdx;
      const amtEl = document.getElementById("aiEdAmount");
      if (amtEl) wireCurrencyInput(amtEl);

      document.querySelectorAll("[data-ed-type]").forEach((tb) => {
        tb.onclick = () => {
          readDraftFromEditor();
          const chosen = tb.getAttribute("data-ed-type") === "income" ? "income" : "expense";
          if (state.editingDraft && state.editingDraft.jenis !== chosen) {
            state.editingDraft.jenis = chosen;
            state.editingDraft.categoryId = "";
            state.editingDraft.subcategoryId = "";
            if (chosen === "income") state.editingDraft.merchantName = "";
            renderResultsPanel();
          }
        };
      });

      const catEl = document.getElementById("aiEdCategory");
      if (catEl) {
        catEl.onchange = () => {
          readDraftFromEditor();
          if (state.editingDraft) state.editingDraft.subcategoryId = "";
          renderResultsPanel();
        };
      }
      const cancelBtn = document.getElementById("aiEdCancelBtn");
      if (cancelBtn) {
        cancelBtn.onclick = () => {
          state.editingIdx = -1;
          state.editingDraft = null;
          renderResultsPanel();
          renderFooter();
        };
      }
      const doneBtn = document.getElementById("aiEdDoneBtn");
      if (doneBtn) {
        doneBtn.onclick = () => {
          commitEditor(idx);
          state.editingIdx = -1;
          renderResultsPanel();
          renderFooter();
        };
      }
      const delBtn = document.getElementById("aiEdDelBtn");
      if (delBtn) {
        delBtn.onclick = () => {
          state.items.splice(idx, 1);
          state.editingIdx = -1;
          state.editingDraft = null;
          renderResultsPanel();
          renderFooter();
        };
      }
    }
  }

  function renderFooter() {
    const foot = document.getElementById("aiFooterWrap");
    if (!foot) return;
    const n = state.items.length;
    const canSave = n > 0 && state.items.every(isItemValid) && !state.isAnalyzing && !state.isSaving;
    foot.innerHTML = `
      <button type="button" id="aiCancelBtn" class="cf-ai-foot-cancel" ${state.isSaving ? "disabled" : ""}>Batal</button>
      <button type="button" id="aiSaveBtn" class="cf-ai-foot-save" ${canSave ? "" : "disabled"}>
        ${state.isSaving
          ? `<span class="btn-spinner"></span><span>Menyimpan...</span>`
          : `<span>Simpan ${n > 0 ? n + " " : ""}Transaksi</span><span aria-hidden="true">✓</span>`}
      </button>`;

    const cancelBtn = document.getElementById("aiCancelBtn");
    if (cancelBtn) cancelBtn.onclick = cancelAndClose;

    const saveBtn = document.getElementById("aiSaveBtn");
    if (saveBtn) saveBtn.onclick = saveAll;
  }

  async function saveAll(opts) {
    opts = opts || {};
    if (state.isSaving || state.isAnalyzing) return;
    if (state.editingIdx !== -1) {
      commitEditor(state.editingIdx);
      state.editingIdx = -1;
    }
    if (state.items.length === 0 || !state.items.every(isItemValid)) {
      renderResultsPanel();
      renderFooter();
      if (typeof triggerShake === "function") triggerShake(document.getElementById("aiSaveBtn") || document.querySelector(".cf-ai-results-list"));
      Toast.error("Lengkapi data wajib (nominal, tanggal, akun, kategori) terlebih dahulu.");
      return;
    }

    state.isSaving = true;
    state.receiptUploadErr = "";
    renderFooter();

    const saveBtn = document.getElementById("aiSaveBtn");
    if (!opts.skipPhoto && state.receiptFile && !state.receiptStrukUrl) {
      if (saveBtn) saveBtn.innerHTML = `<span class="btn-spinner"></span><span>Mengunggah foto...</span>`;
      try {
        state.receiptStrukUrl = await uploadStrukToCloudinary(state.receiptFile);
      } catch (err) {
        console.error("[AITxModal] receipt upload error:", err);
        state.isSaving = false;
        state.receiptUploadErr = "Gagal mengunggah foto struk. Coba lagi atau simpan tanpa foto.";
        renderInputPanel();
        renderFooter();
        Toast.error("Gagal mengunggah foto struk.");
        return;
      }
    }

    if (saveBtn) saveBtn.innerHTML = `<span class="btn-spinner"></span><span>Menyimpan...</span>`;

    let savedCount = 0;
    try {
      for (const item of state.items) {
        const cat = (state.categories[item.jenis] || []).find((c) => c.id === item.categoryId);
        const sub = item.subcategoryId
          ? (state.subcategories[item.categoryId] || []).find((s) => s.id === item.subcategoryId)
          : null;
        const matchedLegacyMer = item.merchantName
          ? (state.merchants.find((m) => String(m.name || "").trim().toLowerCase() === item.merchantName.toLowerCase()) || null)
          : null;

        const payload = {
          type: item.jenis,
          date: item.tanggal,
          amount: item.nominal,
          note: item.note || "",
          accountId: item.accountId,
          fromAccountId: "",
          fromSavingsId: "",
          fromSavingsName: "",
          fromSavingsIcon: "",
          toAccountId: "",
          toSavingsId: "",
          toSavingsName: "",
          toSavingsIcon: "",
          categoryId: item.categoryId,
          categoryName: cat ? cat.name : "",
          categoryEmoji: cat ? (cat.emoji || "🏷️") : "🏷️",
          subcategoryId: item.subcategoryId || "",
          subcategoryName: sub ? sub.name : "",
          merchantId: matchedLegacyMer ? matchedLegacyMer.id : "",
          merchantName: item.merchantName || "",
        };

        if (state.receiptStrukUrl) {
          payload.strukUrl = state.receiptStrukUrl;
        }

        await DataStore.addTransaction(state.username, payload);
        savedCount++;
      }

      revokeReceiptPreview();
      if (typeof triggerHaptic === "function") triggerHaptic();
      if (saveBtn) {
        saveBtn.classList.add("is-saved");
        saveBtn.innerHTML = `<span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">check</span><span>Tersimpan!</span>`;
      }
      Toast.success(`${savedCount} transaksi berhasil disimpan.`);
      setTimeout(() => {
        Modal.close(() => {
          if (typeof renderRoute === "function") renderRoute();
        });
      }, 260);
    } catch (err) {
      console.error("[AITxModal] saveAll error:", err);
      state.isSaving = false;
      if (saveBtn) saveBtn.classList.remove("is-saved");
      renderFooter();
      Toast.error("Gagal menyimpan transaksi. Coba lagi.");
    }
  }

  return { open };
})();
