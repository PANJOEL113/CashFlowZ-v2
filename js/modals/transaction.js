const TxModal = (function () {
  let state = {
    type: "expense",
    accounts: [],
    categories: { income: [], expense: [] },
    subcategories: {},
    savingsTargets: [],
    allTransactions: [],
    merchants: [],
    transferDestination: "account",
    defaultSavingsId: null,
    editTx: null,
    username: null,
  };
  let quickAddOpen = false;
  let quickSubcatOpen = false;

  /* ---- Mode batch (input banyak sekaligus) ----
     batch = null → mode single (persis seperti dulu).
     batch = { rows, active } → hanya SATU form penuh di DOM (baris
     aktif); sisanya ringkasan. Jadi tidak ada ID ganda dan semua
     render/wiring lama bisa dipakai ulang apa adanya. */
  let batch = null;
  let activeDraft = null;
  let batchOnSaved = null;
  let batchSeq = 0;
  let isSaving = false;

  function emptyPhotoState(existingUrl) {
    const url = existingUrl ? String(existingUrl) : "";
    return { file: null, previewUrl: url, strukUrl: url, error: "" };
  }

  function revokePhotoPreview(p) {
    if (p && p.previewUrl && p.previewUrl.startsWith("blob:")) {
      try { URL.revokeObjectURL(p.previewUrl); } catch (e) { /* ignore */ }
    }
  }

  function getActivePhoto() {
    if (batch && batch.rows[batch.active]) {
      if (!batch.rows[batch.active].photo) batch.rows[batch.active].photo = emptyPhotoState();
      return batch.rows[batch.active].photo;
    }
    if (!state.photo) state.photo = emptyPhotoState();
    return state.photo;
  }

  function open(username, opts) {
    opts = opts || {};
    state.username = username;
    state.editTx = opts.editTx || null;
    state.type = state.editTx ? state.editTx.type : (opts.defaultType || "expense");
    state.transferDestination = opts.transferDestination || "account";
    state.defaultSavingsId = opts.defaultSavingsId || null;
    quickAddOpen = false;
    quickSubcatOpen = false;
    batch = null;
    activeDraft = null;
    isSaving = false;
    revokePhotoPreview(state.photo);
    state.photo = emptyPhotoState(state.editTx && state.editTx.strukUrl);
    batchOnSaved = opts.onSaved || null;

    Promise.all([
      DataStore.getAccounts(username),
      DataStore.getCategories(username),
      DataStore.getSubcategories(username),
      DataStore.getSavingsTargets(username),
      DataStore.getAccountUsage(username),
      DataStore.getCategoryUsage(username),
      DataStore.getMerchants(username),
      DataStore.getTransactions(username),
    ]).then(([accounts, categories, subcategories, savingsTargets, accUsage, catUsage, merchants, allTransactions]) => {
      state.accounts = [...accounts].sort((a, b) => (accUsage[b.id] || 0) - (accUsage[a.id] || 0));
      state.categories = {
        income: (categories.income || []).sort((a, b) => (catUsage[b.id] || 0) - (catUsage[a.id] || 0)),
        expense: (categories.expense || []).sort((a, b) => (catUsage[b.id] || 0) - (catUsage[a.id] || 0)),
      };
      state.subcategories = subcategories;
      state.savingsTargets = savingsTargets;
      state.merchants = merchants || [];
      state.allTransactions = allTransactions || [];
      if (state.editTx && state.editTx.type === "transfer") {
        if (state.editTx.toSavingsId) state.transferDestination = "savings";
        else if (state.editTx.fromSavingsId) state.transferDestination = "withdraw_savings";
        else state.transferDestination = "account";
      }
      render(opts.onSaved);
    }).catch((err) => {
      console.error("[TxModal] load error:", err);
      Toast.error("Gagal memuat data transaksi.");
    });
  }

  function render(onSaved) {
    if (onSaved !== undefined) batchOnSaved = onSaved || null;
    if (!state.editTx && !isMobileLayout()) {
      if (!batch) batch = { rows: [blankRow()], active: 0 };
      renderBatchShell(true);
      return;
    }
    if (!state.editTx && batch && batch.rows.length > 1) { renderBatchShell(true); return; }
    renderSingle();
  }

  function isMobileLayout() {
    return window.innerWidth <= 900;
  }

  function renderSingle() {
    const tx = state.editTx || activeDraft, isEdit = !!state.editTx;
    if (isMobileLayout()) {
      Modal.open(`
        <div class="cfm-txm">
          <header class="cfm-txm-head">
            <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
              <h2 class="cfm-txm-title">${isEdit ? "Edit" : "Tambah"} <em>Transaksi.</em></h2>
              <p class="cfm-mono-xs" style="margin:0;letter-spacing:0.1em;">${isEdit ? "EDIT CATATAN" : "+ CATAT BARU"}</p>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
              ${isEdit ? "" : `<button type="button" id="txSwitchToAI" class="cf-ai-manual-btn" style="padding:6px 10px;border-radius:9999px;" title="Pindah ke Tambah dengan AI"><span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">auto_awesome</span><span>AI</span></button>`}
              <button class="cf-icon-circle-btn" id="txModalClose" type="button" aria-label="Tutup popup">
                <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
              </button>
            </div>
          </header>
          ${formFieldsHtml(tx)}
          ${isEdit ? "" : `<button type="button" class="cfm-txm-batch-btn" id="batchAddMore"><span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">add</span><span>Tambah Transaksi Lagi</span></button>`}
          <div class="cfm-txm-foot">
            <button class="cfm-txm-cancel" id="txCancelBtn" type="button">Batal</button>
            <button class="cfm-txm-save" id="txSaveBtn" type="button"><span>${isEdit ? "Simpan Perubahan" : "Simpan Transaksi"}</span><span aria-hidden="true">✓</span></button>
          </div>
        </div>`);
    } else {
      const modeTitles = { expense: "Berapa keluar?", income: "Berapa masuk?", transfer: "Transfer berapa?" };
      const headTitle = isEdit ? "Edit Transaksi." : (modeTitles[state.type] || "Berapa keluar?");
      Modal.open(`
        <div class="cfd-txm">
          <header class="cfd-txm-head">
            <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
              <h1 id="cfdTxmTitle" class="cfd-txm-title">${headTitle}</h1>
              <p class="cfm-mono-xs" style="margin:0;letter-spacing:0.1em;">${isEdit ? "EDIT CATATAN" : "+ CATAT BARU"}</p>
            </div>

            <div style="display:flex;align-items:center;gap:12px;flex-shrink:0;">
              <div class="cfd-txm-tabs" id="typeSwitch" role="tablist" aria-label="Jenis catatan">
                <button type="button" role="tab" aria-selected="${state.type === "expense"}" data-type="expense" class="cfd-txm-tab ${state.type === "expense" ? "active" : ""}">
                  <span>−</span><span>Pengeluaran</span>
                </button>
                <button type="button" role="tab" aria-selected="${state.type === "income"}" data-type="income" class="cfd-txm-tab ${state.type === "income" ? "active" : ""}">
                  <span>+</span><span>Pendapatan</span>
                </button>
                <button type="button" role="tab" aria-selected="${state.type === "transfer"}" data-type="transfer" class="cfd-txm-tab ${state.type === "transfer" ? "active" : ""}">
                  <span>↔</span><span>Transfer</span>
                </button>
              </div>

              ${isEdit ? "" : `<button type="button" id="txSwitchToAI" class="cf-ai-manual-btn" title="Pindah ke Tambah dengan AI"><span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">auto_awesome</span><span>Pakai AI</span></button>`}
              <button class="cfd-qp-close" id="txModalClose" type="button" aria-label="Tutup Catat Baru">
                <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
              </button>
            </div>
          </header>

          ${formFieldsHtml(tx)}

          <footer class="cfd-txm-foot">
            <button class="cfd-txm-cancel" id="txCancelBtn" type="button">Batal</button>
            ${isEdit ? "" : `<button type="button" class="cfd-txm-batch" id="batchAddMore"><span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">add</span><span>Tambah Lagi</span></button>`}
            <button class="cfd-txm-save" id="txSaveBtn" type="button" ${isEdit ? 'style="grid-column:span 9 / span 9;"' : ""}>
              <span>${isEdit ? "Simpan Perubahan" : "Simpan"}</span>
              <span aria-hidden="true">✓</span>
            </button>
          </footer>
        </div>`);
    }
    wireFormFields();
    if (!isMobileLayout()) triggerDesktopModalEntrance();
    const addMore = document.getElementById("batchAddMore");
    if (addMore) addMore.onclick = startBatch;
    document.getElementById("txSaveBtn").onclick = () => save(batchOnSaved);
  }

  /* Isi form — dipakai ulang persis oleh mode single & baris batch aktif. */
  function formFieldsHtml(tx) {
    if (isMobileLayout()) {
      return `
        <div class="cfm-txm-tabs" id="typeSwitch" role="tablist" aria-label="Jenis transaksi">
          <button type="button" role="tab" data-type="income" class="cfm-txm-tab ${state.type === "income" ? "active" : ""}"><span>+</span><span>Pemasukan</span></button>
          <button type="button" role="tab" data-type="expense" class="cfm-txm-tab ${state.type === "expense" ? "active" : ""}"><span>−</span><span>Pengeluaran</span></button>
          <button type="button" role="tab" data-type="transfer" class="cfm-txm-tab ${state.type === "transfer" ? "active" : ""}"><span>↔</span><span>Transfer</span></button>
        </div>

        <section class="cfm-txm-hero">
          <div class="cfm-txm-amount-row">
            <span class="cfm-txm-rp">Rp</span>
            <div style="display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0;flex:1;">
              <svg viewBox="0 0 140 8" style="width:144px;height:8px;" fill="none" aria-hidden="true"><path d="M2,4 Q20,1 38,4 T74,4 T110,4 T138,4" stroke="#E07A50" stroke-width="2" stroke-linecap="round"></path></svg>
              <input id="fAmount" type="text" inputmode="numeric" autocomplete="off" placeholder="0" aria-label="Jumlah dalam Rupiah" class="cfm-txm-amount-input" value="${tx && tx.amount !== "" && tx.amount != null ? formatThousandID(tx.amount) : ""}">
              <svg viewBox="0 0 140 8" style="width:144px;height:8px;" fill="none" aria-hidden="true"><path d="M2,4 Q20,7 38,4 T74,4 T110,4 T138,4" stroke="#E07A50" stroke-width="2" stroke-linecap="round"></path></svg>
            </div>
            <button type="button" id="cfmResetAmountBtn" aria-label="Reset nominal" class="cfm-txm-reset">
              <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">backspace</span>
            </button>
          </div>
          <div class="cfm-txm-chips">
            <button type="button" data-add="10000" class="cfm-txm-chip">10rb</button>
            <button type="button" data-add="25000" class="cfm-txm-chip">25rb</button>
            <button type="button" data-add="50000" class="cfm-txm-chip">50rb</button>
            <button type="button" data-add="100000" class="cfm-txm-chip">100rb</button>
            <button type="button" data-mul="1000" class="cfm-txm-chip is-dashed">000</button>
          </div>
        </section>

        <section class="cfm-txm-field">
          <label for="fDate" class="cfm-mono-xs">TANGGAL</label>
          <input type="date" class="cfm-txm-input" id="fDate" value="${tx ? tx.date : todayISO()}">
        </section>

        <div id="accountFieldWrap" style="display:flex;flex-direction:column;gap:12px;"></div>
        <div id="categoryFieldWrap" style="display:flex;flex-direction:column;gap:14px;"></div>
        <div class="cfm-txm-field" id="merchantFieldWrap"></div>

        <section class="cfm-txm-field">
          <label for="fNote" class="cfm-mono-xs">CATATAN</label>
          <textarea class="cfm-txm-textarea" id="fNote" rows="2" placeholder="Opsional">${tx && tx.note ? escapeHtml(tx.note) : ""}</textarea>
        </section>

        <section class="cfm-txm-field" id="photoFieldWrap"></section>`;
    }
    return `
      <div class="cfd-txm-grid">
        <div class="cfd-txm-col">
          <div class="cfd-txm-hero">
            <div class="cfd-txm-amount-row">
              <span class="cfd-txm-rp">Rp</span>
              <div style="display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0;flex:1;">
                <svg viewBox="0 0 140 8" style="width:144px;height:8px;" fill="none" aria-hidden="true"><path d="M2,4 Q20,1 38,4 T74,4 T110,4 T138,4" stroke="#E07A50" stroke-width="2" stroke-linecap="round"></path></svg>
                <input id="fAmount" type="text" inputmode="numeric" autocomplete="off" placeholder="0" aria-label="Jumlah dalam Rupiah" class="cfd-txm-amount-input" value="${tx && tx.amount !== "" && tx.amount != null ? formatThousandID(tx.amount) : ""}">
                <svg viewBox="0 0 140 8" style="width:144px;height:8px;" fill="none" aria-hidden="true"><path d="M2,4 Q20,7 38,4 T74,4 T110,4 T138,4" stroke="#E07A50" stroke-width="2" stroke-linecap="round"></path></svg>
              </div>
              <button type="button" id="cfmResetAmountBtn" aria-label="Reset nominal" class="cfd-txm-reset">
                <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">backspace</span>
              </button>
            </div>
            <div class="cfd-txm-chips">
              <button type="button" data-add="10000" class="cfd-txm-chip">10rb</button>
              <button type="button" data-add="25000" class="cfd-txm-chip">25rb</button>
              <button type="button" data-add="50000" class="cfd-txm-chip">50rb</button>
              <button type="button" data-add="100000" class="cfd-txm-chip">100rb</button>
              <button type="button" data-mul="1000" class="cfd-txm-chip is-dashed">000</button>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:4px;">
            <label for="fDate" class="cfm-mono-xs">TANGGAL</label>
            <input type="date" class="cfd-txm-input" id="fDate" value="${tx ? tx.date : todayISO()}">
          </div>

          <div style="display:flex;flex-direction:column;gap:4px;">
            <label for="fNote" class="cfm-mono-xs">CATATAN</label>
            <textarea class="cfd-txm-textarea" id="fNote" rows="1" placeholder="Opsional">${tx && tx.note ? escapeHtml(tx.note) : ""}</textarea>
          </div>

          <div id="accountFieldWrap" style="display:flex;flex-direction:column;gap:10px;"></div>
        </div>

        <div class="cfd-txm-col">
          <div id="categoryFieldWrap" style="display:flex;flex-direction:column;gap:10px;"></div>
          <div class="cfd-sub-mer-row">
            <div id="subcategoryFieldWrap"></div>
            <div id="merchantFieldWrap"></div>
          </div>
          <div id="photoFieldWrap" style="display:flex;flex-direction:column;gap:6px;"></div>
        </div>
      </div>`;
  }

  function addMoreBtnHtml() {
    return `<button type="button" class="batch-add" id="batchAddMore"><i data-lucide="plus"></i> Tambah Transaksi Lagi</button>`;
  }

  function wireFormFields() {
    renderDynamicFields();
    renderPhotoField();

    document.getElementById("txModalClose").onclick = Modal.close;
    const cancelBtn = document.getElementById("txCancelBtn");
    if (cancelBtn) cancelBtn.onclick = Modal.close;
    const aiSwitchBtn = document.getElementById("txSwitchToAI");
    if (aiSwitchBtn) {
      aiSwitchBtn.onclick = () => {
        Modal.swap(() => {
          if (typeof window.openAddWithAI === "function") window.openAddWithAI();
        });
      };
    }
    document.querySelectorAll("#typeSwitch button").forEach((btn) => {
      btn.onclick = () => {
        state.type = btn.dataset.type;
        quickAddOpen = false; quickSubcatOpen = false;
        // Di mode batch, ganti tipe = pilihan kategori ikut reset seperti mode single.
        if (batch && activeDraft) {
          activeDraft.type = state.type;
          activeDraft.categoryId = "";
          activeDraft.subcategoryId = "";
          if (batch.rows[batch.active]) batch.rows[batch.active].type = state.type;
          const activeRailBtn = document.querySelector(`#cfdTxmRailList .cfd-txm-rail-btn[data-idx="${batch.active}"]`);
          if (activeRailBtn) {
            activeRailBtn.classList.remove("is-expense", "is-income", "is-transfer");
            activeRailBtn.classList.add(`is-${state.type}`);
          }
        }
        document.querySelectorAll("#typeSwitch button").forEach((b) => {
          b.classList.toggle("active", b === btn);
          b.setAttribute("aria-selected", String(b === btn));
        });
        const titleEl = document.getElementById("cfdTxmTitle");
        if (titleEl && !state.editTx) {
          const modeTitles = { expense: "Berapa keluar?", income: "Berapa masuk?", transfer: "Transfer berapa?" };
          titleEl.textContent = modeTitles[state.type] || "Berapa keluar?";
        }
        renderDynamicFields();
      };
    });
    const amountInput = document.getElementById("fAmount");
    if (amountInput) {
      wireCurrencyInput(amountInput);
      amountInput.addEventListener("input", () => {
        const v = parseThousandID(amountInput.value);
        const invalid = amountInput.value !== "" && (isNaN(v) || v <= 0);
        amountInput.classList.toggle("error", invalid);
      });
      amountInput.addEventListener("blur", () => {
        amountInput.classList.remove("error");
      });
    }
    const resetAmtBtn = document.getElementById("cfmResetAmountBtn");
    if (resetAmtBtn && amountInput) {
      resetAmtBtn.addEventListener("click", () => {
        amountInput.value = "";
        amountInput.classList.remove("error");
      });
    }
    document.querySelectorAll(".cfm-txm-chip, .cfd-txm-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        if (!amountInput) return;
        let val = parseThousandID(amountInput.value) || 0;
        const add = Number(chip.getAttribute("data-add") || 0);
        const mul = Number(chip.getAttribute("data-mul") || 0);
        if (add) val += add;
        if (mul && val > 0) val *= mul;
        amountInput.value = val > 0 ? formatThousandID(val) : "";
        amountInput.classList.remove("error");
      });
    });
  }

  function renderDynamicFields() {
    const accWrap = document.getElementById("accountFieldWrap");
    const catWrap = document.getElementById("categoryFieldWrap");
    if (!accWrap || !catWrap) return;
    const tx = state.editTx || activeDraft;

    if (state.type === "transfer") {
      if (isMobileLayout()) {
        accWrap.innerHTML = `
          <div class="cfm-txm-field"><label for="fTransferDestination" class="cfm-mono-xs">JENIS TRANSFER</label><select class="cfm-txm-select" id="fTransferDestination">${renderTransferDestinationOptions()}</select></div>
          <div id="transferDestinationWrap"></div>`;
        catWrap.innerHTML = "";
      } else {
        accWrap.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:4px;"><label for="fTransferDestination" class="cfm-mono-xs">JENIS TRANSFER</label><select class="cfd-txm-select" id="fTransferDestination">${renderTransferDestinationOptions()}</select></div>
          <div id="transferDestinationWrap"></div>`;
        catWrap.innerHTML = `
          <div class="cfd-txm-cat-card" style="text-align:center;padding:28px 16px;">
            <span class="cfm-mono-xs" style="color:var(--cf-accent-ink);">MODE TRANSFER</span>
            <p style="margin:0;font-family:var(--cf-font-display);font-size:18px;font-weight:600;color:var(--cf-ink);">Pindah saldo antar dompet atau tabungan</p>
            <p style="margin:0;font-size:12.5px;color:var(--cf-muted);">Pilih sumber dan tujuan transfer pada kolom sebelah kiri.</p>
          </div>`;
      }
      renderTransferDestinationField();
      clearMerchantField();
    } else {
      const selectedAccId = (tx && tx.accountId) || (state.accounts[0] ? state.accounts[0].id : "");
      const isOdd = state.accounts.length % 2 === 1;
      if (isMobileLayout()) {
        accWrap.innerHTML = `
          <div class="cfm-txm-field">
            <span class="cfm-mono-xs">AKUN DOMPET</span>
            <div class="cfm-acc-grid" id="cfmAccGrid">
              ${state.accounts.map((a, idx) => `
                <button type="button" data-acc-id="${escapeHtml(a.id)}" class="cfm-acc-pill ${a.id === selectedAccId ? "is-active" : ""} ${(isOdd && idx === state.accounts.length - 1) ? "is-span-2" : ""}">
                  <span style="width:24px;height:24px;border-radius:6px;background:var(--cf-bg);display:flex;align-items:center;justify-content:center;flex-shrink:0;">${accountLogoMarkup(a, 18)}</span>
                  <span>${escapeHtml(a.name)}</span>
                </button>`).join("")}
            </div>
            <input type="hidden" id="fAccount" value="${escapeHtml(selectedAccId)}">
          </div>`;
        accWrap.querySelectorAll(".cfm-acc-pill").forEach((pill) => {
          pill.addEventListener("click", () => {
            accWrap.querySelectorAll(".cfm-acc-pill").forEach((p) => p.classList.remove("is-active"));
            pill.classList.add("is-active");
            const hiddenAcc = document.getElementById("fAccount");
            if (hiddenAcc) hiddenAcc.value = pill.getAttribute("data-acc-id");
          });
        });
      } else {
        accWrap.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <span class="cfm-mono-xs">SUMBER DANA</span>
            <div class="cfd-txm-acc-grid" id="cfdAccGrid">
              ${state.accounts.map((a, idx) => `
                <button type="button" data-acc-id="${escapeHtml(a.id)}" class="cfd-txm-acc-pill ${a.id === selectedAccId ? "is-active" : ""} ${(isOdd && idx === state.accounts.length - 1) ? "is-span-2" : ""}">
                  <span style="width:20px;height:20px;border-radius:5px;background:var(--cf-bg);display:flex;align-items:center;justify-content:center;flex-shrink:0;">${accountLogoMarkup(a, 15)}</span>
                  <span>${escapeHtml(a.name)}</span>
                </button>`).join("")}
            </div>
            <input type="hidden" id="fAccount" value="${escapeHtml(selectedAccId)}">
          </div>`;
        accWrap.querySelectorAll(".cfd-txm-acc-pill").forEach((pill) => {
          pill.addEventListener("click", () => {
            accWrap.querySelectorAll(".cfd-txm-acc-pill").forEach((p) => p.classList.remove("is-active"));
            pill.classList.add("is-active");
            const hiddenAcc = document.getElementById("fAccount");
            if (hiddenAcc) hiddenAcc.value = pill.getAttribute("data-acc-id");
          });
        });
      }
      renderCategoryField(catWrap);
      if (state.type === "expense") renderMerchantField();
      else clearMerchantField();
    }
    refreshIcons();
    if (window.CFSelect && isMobileLayout()) {
      CFSelect.enhanceAll(document.getElementById("modalBox"));
    }
  }

  function clearMerchantField() {
    const wrap = document.getElementById("merchantFieldWrap");
    if (wrap) { wrap.innerHTML = ""; wrap.hidden = true; }
  }

  function buildMerchantSuggestions() {
    const counts = {};
    const displayByKey = {};
    (state.allTransactions || []).forEach((t) => {
      const name = resolveMerchantName(t, state.merchants);
      if (!name) return;
      const key = name.toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
      if (!displayByKey[key]) displayByKey[key] = name;
    });
    (state.merchants || []).forEach((m) => {
      const name = String((m && m.name) || "").trim();
      if (!name) return;
      const key = name.toLowerCase();
      if (!(key in counts)) counts[key] = 0;
      if (!displayByKey[key]) displayByKey[key] = name;
    });
    return Object.keys(counts)
      .sort((a, b) => counts[b] - counts[a] || displayByKey[a].localeCompare(displayByKey[b], "id"))
      .map((k) => displayByKey[k]);
  }

  function renderMerchantField(selectedOverride) {
    const wrap = document.getElementById("merchantFieldWrap");
    if (!wrap) return;
    wrap.hidden = false;
    const tx = state.editTx || activeDraft;
    const initialName = selectedOverride != null
      ? selectedOverride
      : (tx ? (tx.merchantName != null ? tx.merchantName : resolveMerchantName(tx, state.merchants)) : "");
    const suggestions = buildMerchantSuggestions();
    const inputCls = isMobileLayout() ? "cfm-txm-input" : "cfd-txm-input";

    wrap.innerHTML = `
      <div class="cfd-mer-card">
        <label for="fMerchant" class="cfm-mono-xs">MERCHANT / TOKO (OPSIONAL)</label>
        <div class="cfm-subcat-wrap" id="merchant-dropdown">
          <div class="cf-combo-box">
            <input type="text" class="${inputCls} cf-combo-input" id="fMerchant" placeholder="Ketik atau pilih toko..." value="${escapeHtml(initialName)}" autocomplete="off">
            <button type="button" id="merchant-toggle" class="cf-combo-toggle" aria-label="Tampilkan daftar merchant" aria-expanded="false">
              <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">expand_more</span>
            </button>
          </div>
          <div id="merchant-menu" role="listbox" aria-label="Pilihan merchant" class="cfm-subcat-menu">
            <div id="merchant-options" class="cfm-subcat-opts"></div>
          </div>
        </div>
      </div>`;

    const merDropdown = document.getElementById("merchant-dropdown");
    const merInput = document.getElementById("fMerchant");
    const merToggle = document.getElementById("merchant-toggle");
    const merMenu = document.getElementById("merchant-menu");
    const merOpts = document.getElementById("merchant-options");

    function renderMerOptions(filterText) {
      if (!merOpts) return;
      const q = (filterText || "").trim().toLowerCase();
      const list = q ? suggestions.filter((s) => s.toLowerCase().includes(q)) : suggestions;
      const curVal = (merInput ? merInput.value : "").trim().toLowerCase();
      const clearOpt = `<button type="button" role="option" data-value="" class="cfm-subcat-opt ${!curVal ? "is-selected" : ""}"><span>Tidak ada / Umum</span></button>`;
      const itemsHtml = list.map((name) => {
        const active = curVal === name.toLowerCase();
        return `<button type="button" role="option" data-value="${escapeHtml(name)}" class="cfm-subcat-opt ${active ? "is-selected" : ""}">
          <span>${escapeHtml(name)}</span>
          ${active ? `<span class="material-symbols-outlined" style="font-size:16px;color:var(--cf-accent-ink);" aria-hidden="true">check</span>` : ""}
        </button>`;
      }).join("");
      merOpts.innerHTML = clearOpt + (itemsHtml || (q ? `<div style="padding:8px 12px;font-size:12px;color:var(--cf-muted);">Tekan Simpan untuk pakai "${escapeHtml(merInput.value.trim())}"</div>` : ""));
    }

    function setMerOpen(open) {
      if (!merMenu || !merToggle) return;
      if (open) renderMerOptions("");
      merMenu.classList.toggle("is-open", open);
      merToggle.setAttribute("aria-expanded", String(open));
      const chev = merToggle.querySelector(".material-symbols-outlined");
      if (chev) chev.style.transform = open ? "rotate(180deg)" : "";
    }

    if (merToggle) {
      merToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        setMerOpen(!merMenu.classList.contains("is-open"));
      });
    }
    if (merInput) {
      merInput.addEventListener("focus", () => {
        if (suggestions.length > 0 && !merMenu.classList.contains("is-open")) {
          renderMerOptions("");
          setMerOpen(true);
        }
      });
      merInput.addEventListener("input", () => {
        renderMerOptions(merInput.value);
        if (!merMenu.classList.contains("is-open")) setMerOpen(true);
      });
    }
    if (merOpts) {
      merOpts.addEventListener("click", (e) => {
        const opt = e.target.closest(".cfm-subcat-opt");
        if (!opt || !merInput) return;
        merInput.value = opt.getAttribute("data-value") || "";
        setMerOpen(false);
      });
    }
    document.addEventListener("click", (e) => {
      if (merDropdown && document.body.contains(merDropdown) && !merDropdown.contains(e.target)) setMerOpen(false);
    });
  }

  function renderTransferDestinationOptions() {
    const fallback = state.editTx
      ? (state.editTx.toSavingsId ? "savings" : state.editTx.fromSavingsId ? "withdraw_savings" : "account")
      : "account";
    const current = state.transferDestination || fallback;
    state.transferDestination = current;
    return `
      <option value="account" ${current === "account" ? "selected" : ""}>Antar Dompet</option>
      <option value="savings" ${current === "savings" ? "selected" : ""}>Setor ke Tabungan (Dompet → Tabungan)</option>
      <option value="withdraw_savings" ${current === "withdraw_savings" ? "selected" : ""}>Tarik dari Tabungan (Tabungan → Dompet)</option>`;
  }

  function renderTransferDestinationField() {
    const wrap = document.getElementById("transferDestinationWrap");
    const tx = state.editTx || activeDraft;
    const fromId = tx ? tx.fromAccountId : null;
    const toAccountId = tx ? tx.toAccountId : null;
    const toSavingsId = (tx && tx.toSavingsId) || state.defaultSavingsId || null;
    const fromSavingsId = (tx && tx.fromSavingsId) || state.defaultSavingsId || null;

    if (!wrap) return;

    const destinationSelect = document.getElementById("fTransferDestination");
    if (destinationSelect) {
      destinationSelect.onchange = (e) => {
        state.transferDestination = e.target.value;
        renderDynamicFields();
      };
    }

    const selCls = isMobileLayout() ? "cfm-txm-select" : "form-control";
    const lblCls = isMobileLayout() ? " class=\"cfm-mono-xs\"" : "";
    const rowStyle = isMobileLayout() ? " style=\"display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;\"" : "";
    const grpCls = isMobileLayout() ? "cfm-txm-field" : "form-group";

    if (state.transferDestination === "account") {
      wrap.innerHTML = `
        <div class="form-row"${rowStyle}>
          <div class="${grpCls}"><label${lblCls}>DARI DOMPET</label><select class="${selCls}" id="fFromAccount">${accountOptions(fromId)}</select></div>
          <div class="${grpCls}"><label${lblCls}>KE DOMPET</label><select class="${selCls}" id="fToAccount">${accountOptions(toAccountId)}</select></div>
        </div>`;
    } else if (state.transferDestination === "savings") {
      if (state.savingsTargets.length === 0) {
        wrap.innerHTML = `
          <div class="${grpCls}">
            <label${lblCls}>KE TABUNGAN</label>
            ${emptyStateHtml("piggy-bank", "Belum ada target tabungan.", "Buat target tabungan terlebih dahulu.", `<button type="button" class="btn btn-primary btn-sm" id="openSavingsMgmtBtn">Buat Tabungan</button>`)}
          </div>`;
        const btn = document.getElementById("openSavingsMgmtBtn");
        if (btn) btn.addEventListener("click", () => {
          if (typeof SettingView === "undefined") {
            loadScript("js/views/setting.js").then(() => SettingView.openSavingsModal(state.username)).catch(() => Toast.error("Gagal membuka pengaturan tabungan."));
          } else {
            SettingView.openSavingsModal(state.username);
          }
        });
        return;
      }
      wrap.innerHTML = `
        <div class="form-row"${rowStyle}>
          <div class="${grpCls}"><label${lblCls}>DARI DOMPET</label><select class="${selCls}" id="fFromAccount">${accountOptions(fromId)}</select></div>
          <div class="${grpCls}"><label${lblCls}>KE TABUNGAN</label><select class="${selCls}" id="fToSavings">${savingsTargetOptions(toSavingsId, true)}</select></div>
        </div>`;
    } else {
      if (state.savingsTargets.length === 0) {
        wrap.innerHTML = `
          <div class="${grpCls}">
            <label${lblCls}>DARI TABUNGAN</label>
            ${emptyStateHtml("piggy-bank", "Belum ada target tabungan.", "Belum ada saldo tabungan yang dapat ditarik.")}
          </div>`;
        return;
      }
      wrap.innerHTML = `
        <div class="form-row"${rowStyle}>
          <div class="${grpCls}"><label${lblCls}>DARI TABUNGAN</label><select class="${selCls}" id="fFromSavings">${savingsTargetOptions(fromSavingsId, true)}</select></div>
          <div class="${grpCls}"><label${lblCls}>KE DOMPET</label><select class="${selCls}" id="fToAccount">${accountOptions(toAccountId)}</select></div>
        </div>`;
    }
  }

  function savingsTargetOptions(selectedId, showBalance) {
    return state.savingsTargets.map((s) => {
      const bal = DataStore.computeSavingsBalance(state.allTransactions, s);
      const suffix = showBalance ? ` (${formatRupiah(Math.max(0, bal))})` : "";
      return `<option value="${s.id}" ${s.id === selectedId ? "selected" : ""}>${escapeHtml(s.name)}${escapeHtml(suffix)}</option>`;
    }).join("");
  }

  function renderCategoryField(catWrap, selectedOverride) {
    const tx = state.editTx || activeDraft;
    const cats = state.categories[state.type] || [];
    const selectedId = selectedOverride || (tx && tx.categoryId) || (cats[0] ? cats[0].id : null);

    if (quickAddOpen) {
      if (isMobileLayout()) {
        catWrap.innerHTML = `
          <div style="border-radius:16px;background:var(--cf-surface);border:1px solid var(--cf-border);padding:14px;display:flex;flex-direction:column;gap:10px;">
            <label for="quickCatName" class="cfm-mono-xs">KATEGORI BARU (${state.type === "income" ? "PEMASUKAN" : "PENGELUARAN"})</label>
            <input type="text" class="cfm-txm-input" id="quickCatName" placeholder="Contoh: Investasi">
            <span class="cfm-mono-xs" style="margin-top:2px;">PILIH EMOJI</span>
            ${emojiPickerHtml("quickCat", "")}
            <div style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:8px;margin-top:4px;">
              <button type="button" class="cfm-txm-cancel" id="quickCatCancel" style="grid-column:span 5;padding:10px;">Batal</button>
              <button type="button" class="cfm-txm-save" id="quickCatSave" style="grid-column:span 7;padding:10px;">Simpan Kategori</button>
            </div>
          </div>`;
      } else {
        catWrap.innerHTML = `
          <div class="form-group">
            <label>Kategori Baru (${state.type === "income" ? "Pemasukan" : "Pengeluaran"})</label>
            <input type="text" class="form-control mb" id="quickCatName" placeholder="Contoh: Investasi">
            <label>Pilih Emoji</label>
            ${emojiPickerHtml("quickCat", "")}
            <div style="display:flex;gap:8px;margin-top:10px;">
              <button type="button" class="btn btn-outline btn-sm" id="quickCatCancel" style="flex:1;">Batal</button>
              <button type="button" class="btn btn-primary btn-sm" id="quickCatSave" style="flex:1;">Simpan Kategori</button>
            </div>
          </div>`;
      }
      refreshIcons();
      let quickEmoji = "";
      wireEmojiPicker(catWrap, "quickCat", "", (v) => { quickEmoji = v; });
      document.getElementById("quickCatCancel").onclick = () => { quickAddOpen = false; renderCategoryField(catWrap); };
      document.getElementById("quickCatSave").onclick = () => {
        const name = document.getElementById("quickCatName").value.trim();
        if (!name) return Toast.error("Nama kategori wajib diisi.");
        const newCat = { id: generateId("cat"), name, emoji: quickEmoji || "🏷️" };
        DataStore.addCategory(state.username, state.type, newCat).then(() => {
          state.categories[state.type].push(newCat);
          quickAddOpen = false;
          renderCategoryField(catWrap, newCat.id);
          Toast.success("Kategori berhasil ditambahkan.");
        }).catch((err) => {
          console.error(err); Toast.error("Gagal menyimpan kategori. Coba lagi.");
        });
      };
      return;
    }

    if (cats.length === 0) {
      catWrap.innerHTML = `
        <div class="form-group">
          <label>Kategori</label>
          ${emptyStateHtml("tag", "Belum ada kategori.", `Buat kategori ${state.type === "income" ? "pemasukan" : "pengeluaran"} pertamamu.`, `<button type="button" class="btn btn-primary btn-sm" id="quickCatOpen">Tambah Kategori</button>`)}
        </div>`;
      refreshIcons();
      document.getElementById("quickCatOpen").onclick = () => { quickAddOpen = true; renderCategoryField(catWrap); };
      return;
    }

    const catTints = ["var(--cf-sage-bg)", "var(--cf-blush)", "#F7E3A8", "var(--cf-sky)", "#F8D3BF", "var(--cf-lavender)", "var(--cf-butter)"];
    if (isMobileLayout()) {
      catWrap.innerHTML = `
        <div class="cfm-txm-field" style="gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span class="cfm-mono-xs">KATEGORI</span>
            <span class="cfm-mono-xs" style="font-variant-numeric:tabular-nums;">${cats.length} PILIHAN</span>
          </div>
          <div class="cfm-cat-grid" id="categoryTiles">
            ${cats.map((c, idx) => `
              <button type="button" class="cfm-cat-btn ${c.id === selectedId ? "is-active" : ""}" data-cat="${escapeHtml(c.id)}">
                <span class="cfm-cat-circle" style="background:${catTints[idx % catTints.length]};">${escapeHtml(c.emoji || "🏷️")}</span>
                <span class="cfm-cat-name">${escapeHtml(c.name)}</span>
              </button>`).join("")}
            <button type="button" class="cfm-cat-btn is-new" id="quickCatOpen">
              <span class="cfm-cat-circle"><span class="material-symbols-outlined" style="font-size:22px;" aria-hidden="true">add</span></span>
              <span class="cfm-cat-name" style="color:var(--cf-accent-ink);font-weight:600;">Baru</span>
            </button>
          </div>
          <input type="hidden" id="fCategory" value="${escapeHtml(selectedId || "")}">
        </div>
        <div class="cfm-txm-field" id="subcategoryFieldWrap"></div>`;
    } else {
      catWrap.innerHTML = `
        <div class="cfd-txm-cat-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span class="cfm-mono-xs" style="font-size:11px;">UNTUK APA?</span>
            <span class="cfm-mono-xs" style="font-variant-numeric:tabular-nums;">${cats.length} PILIHAN</span>
          </div>
          <div class="cfd-txm-cat-grid" id="categoryTiles">
            ${cats.map((c, idx) => `
              <button type="button" class="cfd-txm-cat-btn ${c.id === selectedId ? "is-active" : ""}" data-cat="${escapeHtml(c.id)}">
                <span class="cfd-txm-cat-circle" style="background:${catTints[idx % catTints.length]};">${escapeHtml(c.emoji || "🏷️")}</span>
                <span class="cfd-txm-cat-name">${escapeHtml(c.name)}</span>
              </button>`).join("")}
            <button type="button" class="cfd-txm-cat-btn" id="quickCatOpen">
              <span class="cfd-txm-cat-circle" style="background:var(--cf-bg);border:1px dashed var(--cf-accent-ink);color:var(--cf-accent-ink);">
                <span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">add</span>
              </span>
              <span class="cfd-txm-cat-name" style="color:var(--cf-accent-ink);font-weight:600;">Baru</span>
            </button>
          </div>
          <input type="hidden" id="fCategory" value="${escapeHtml(selectedId || "")}">
        </div>`;
    }
    refreshIcons();
    document.querySelectorAll("#categoryTiles [data-cat]").forEach((tile) => {
      tile.onclick = () => {
        document.querySelectorAll("#categoryTiles [data-cat]").forEach((t) => {
          t.classList.remove("active", "is-active");
        });
        tile.classList.add("is-active");
        document.getElementById("fCategory").value = tile.dataset.cat;
        renderSubcategoryField(catWrap);
      };
    });
    document.getElementById("quickCatOpen").onclick = () => { quickAddOpen = true; renderCategoryField(catWrap); };
    renderSubcategoryField(catWrap);
  }

  function renderSubcategoryField(catWrap, selectedOverride) {
    const wrap = document.getElementById("subcategoryFieldWrap") || (catWrap && catWrap.querySelector("#subcategoryFieldWrap"));
    if (!wrap) return;
    const selectedCategoryId = document.getElementById("fCategory")?.value;
    const tx = state.editTx || activeDraft;
    if (!selectedCategoryId || state.type === "transfer") {
      wrap.innerHTML = "";
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    const subcats = state.subcategories[selectedCategoryId] || [];
    const currentValue = selectedOverride || (tx ? (tx.subcategoryId || tx.subcategoryName || "") : "");
    const selectedObj = subcats.find((s) => s.id === currentValue || s.name === currentValue);
    const selectedVal = selectedObj ? selectedObj.id : "";
    const selectedLabel = selectedObj ? selectedObj.name : "Tidak pakai";
    const isMob = isMobileLayout();

    const innerHtml = `
      <label for="subcat-trigger" class="cfm-mono-xs">SUBKATEGORI (OPSIONAL)</label>
      <div class="cfm-subcat-wrap" id="subcat-dropdown">
        <button type="button" id="subcat-trigger" aria-haspopup="listbox" aria-expanded="false" class="cfm-subcat-trigger${isMob ? "" : " is-desktop"}">
          <span id="subcat-label">${escapeHtml(selectedLabel)}</span>
          <span id="subcat-chevron" class="material-symbols-outlined" style="font-size:18px;color:var(--cf-muted);transition:transform 150ms;" aria-hidden="true">expand_more</span>
        </button>
        <input type="hidden" id="fSubcategory" value="${escapeHtml(selectedVal)}">
        <div id="subcat-menu" role="listbox" aria-label="Pilihan subkategori" class="cfm-subcat-menu">
          <div id="subcat-options" class="cfm-subcat-opts">
            <button type="button" role="option" data-value="" data-label="Tidak pakai" class="cfm-subcat-opt ${!selectedVal ? "is-selected" : ""}">
              <span>Tidak pakai</span>
              ${!selectedVal ? `<span class="material-symbols-outlined" style="font-size:16px;color:var(--cf-accent-ink);" aria-hidden="true">check</span>` : ""}
            </button>
            ${subcats.map((s) => {
              const active = s.id === selectedVal;
              return `
                <button type="button" role="option" data-value="${escapeHtml(s.id)}" data-label="${escapeHtml(s.name)}" class="cfm-subcat-opt ${active ? "is-selected" : ""}">
                  <span>${escapeHtml(s.name)}</span>
                  ${active ? `<span class="material-symbols-outlined" style="font-size:16px;color:var(--cf-accent-ink);" aria-hidden="true">check</span>` : ""}
                </button>`;
            }).join("")}
            <button type="button" id="subcat-add-trigger" class="cfm-subcat-opt is-add">
              <span>+ Tambah sub</span>
            </button>
            <div id="subcat-add-form" class="cfm-subcat-add-form">
              <input id="subcat-new-input" type="text" placeholder="Nama sub..." class="cfm-subcat-new-input">
              <button type="button" id="subcat-save-new" class="cfm-subcat-save-btn">Tambah</button>
            </div>
          </div>
        </div>
      </div>`;

    wrap.innerHTML = isMob ? innerHtml : `<div class="cfd-mer-card">${innerHtml}</div>`;

    const subDropdown = document.getElementById("subcat-dropdown");
    const subTrigger = document.getElementById("subcat-trigger");
    const subMenu = document.getElementById("subcat-menu");
    const subLabelEl = document.getElementById("subcat-label");
    const subChevron = document.getElementById("subcat-chevron");
    const subHidden = document.getElementById("fSubcategory");
    const subOptsWrap = document.getElementById("subcat-options");
    const subAddTrigger = document.getElementById("subcat-add-trigger");
    const subAddForm = document.getElementById("subcat-add-form");
    const subNewInput = document.getElementById("subcat-new-input");
    const subSaveNew = document.getElementById("subcat-save-new");

    function setOpen(open) {
      if (!subMenu || !subTrigger) return;
      subMenu.classList.toggle("is-open", open);
      subTrigger.setAttribute("aria-expanded", String(open));
      if (subChevron) subChevron.style.transform = open ? "rotate(180deg)" : "";
      if (!open && subAddForm && subAddTrigger) {
        subAddForm.classList.remove("is-open");
        subAddTrigger.style.display = "flex";
      }
    }

    if (subTrigger) {
      subTrigger.addEventListener("click", (e) => {
        e.stopPropagation();
        setOpen(!subMenu.classList.contains("is-open"));
      });
    }
    if (subOptsWrap) {
      subOptsWrap.addEventListener("click", (e) => {
        const opt = e.target.closest(".cfm-subcat-opt:not(.is-add)");
        if (!opt) return;
        if (subHidden) subHidden.value = opt.getAttribute("data-value") || "";
        if (subLabelEl) subLabelEl.textContent = opt.getAttribute("data-label") || "Tidak pakai";
        subOptsWrap.querySelectorAll(".cfm-subcat-opt").forEach((o) => {
          const isSel = o === opt;
          o.classList.toggle("is-selected", isSel);
          const chk = o.querySelector(".material-symbols-outlined");
          if (isSel && !chk) {
            o.insertAdjacentHTML("beforeend", `<span class="material-symbols-outlined" style="font-size:16px;color:var(--cf-accent-ink);" aria-hidden="true">check</span>`);
          } else if (!isSel && chk) {
            chk.remove();
          }
        });
        setOpen(false);
      });
    }
    if (subAddTrigger) {
      subAddTrigger.addEventListener("click", (e) => {
        e.stopPropagation();
        subAddTrigger.style.display = "none";
        subAddForm.classList.add("is-open");
        if (subOptsWrap) subOptsWrap.scrollTop = subOptsWrap.scrollHeight;
        if (subNewInput) subNewInput.focus();
      });
    }
    function saveNewSubcat() {
      const name = (subNewInput && subNewInput.value || "").trim();
      if (!name) return Toast.error("Nama subkategori wajib diisi.");
      const newSubcat = { id: generateId("subcat"), name };
      DataStore.addSubcategory(state.username, selectedCategoryId, newSubcat).then(() => {
        state.subcategories[selectedCategoryId] = state.subcategories[selectedCategoryId] || [];
        state.subcategories[selectedCategoryId].push(newSubcat);
        Toast.success("Subkategori ditambahkan.");
        renderSubcategoryField(catWrap, newSubcat.id);
      }).catch((err) => {
        console.error(err);
        Toast.error("Gagal menyimpan subkategori. Coba lagi.");
      });
    }
    if (subSaveNew) subSaveNew.addEventListener("click", (e) => { e.stopPropagation(); saveNewSubcat(); });
    if (subNewInput) subNewInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); saveNewSubcat(); } });
    document.addEventListener("click", (e) => {
      if (subDropdown && document.body.contains(subDropdown) && !subDropdown.contains(e.target)) setOpen(false);
    });
  }

  function accountOptions(selectedId) {
    return state.accounts.map((a) => `<option value="${a.id}" ${a.id === selectedId ? "selected" : ""}>${escapeHtml(a.name)}</option>`).join("");
  }

  /* Baca seluruh isi form yang sedang terbuka ke objek data murni
     (tanpa validasi). Dipakai mode single & capture baris batch. */
  function readFormFields() {
    const v = (id) => { const el = document.getElementById(id); return el ? el.value : ""; };
    const noteEl = document.getElementById("fNote");
    return {
      type: state.type,
      transferDestination: state.transferDestination,
      date: v("fDate"),
      amount: v("fAmount"),
      note: noteEl ? noteEl.value : "",
      accountId: v("fAccount"),
      fromAccountId: v("fFromAccount"),
      fromSavingsId: v("fFromSavings"),
      transferDestSel: v("fTransferDestination"),
      toAccountId: v("fToAccount"),
      toSavingsId: v("fToSavings"),
      categoryId: v("fCategory"),
      subcategoryId: v("fSubcategory"),
      merchantName: v("fMerchant"),
    };
  }

  /* Validasi murni (tanpa toast/DOM): cerminan 1:1 aturan di save()
     single — pesan & urutan sama persis. Kembalian:
     { ok:true, payload } atau { ok:false, error, field }. */
  function validateFields(f) {
    const fail = (error, field) => ({ ok: false, error, field });
    if (!f.date) return fail("Tanggal wajib diisi.", "fDate");
    const amount = parseThousandID(f.amount);
    if (isNaN(amount) || amount <= 0) return fail("Jumlah harus lebih dari 0 dan valid.", "fAmount");

    const payload = { date: f.date, amount, note: (f.note || "").trim(), type: f.type };

    if (f.type === "transfer") {
      if (f.transferDestSel === "withdraw_savings") {
        if (!f.fromSavingsId) return fail("Pilih tabungan asal.", "fFromSavings");
        if (!f.toAccountId) return fail("Pilih dompet tujuan.", "fToAccount");
        const savings = (state.savingsTargets || []).find((s) => s.id === f.fromSavingsId);
        let avail = savings ? DataStore.computeSavingsBalance(state.allTransactions, savings) : 0;
        if (state.editTx && state.editTx.fromSavingsId === f.fromSavingsId) {
          avail += Number(state.editTx.amount) || 0;
        }
        if (amount > avail) {
          return fail("Saldo tabungan tidak cukup (tersedia " + formatRupiah(Math.max(0, avail)) + ").", "fAmount");
        }
        payload.fromAccountId = "";
        payload.fromSavingsId = f.fromSavingsId;
        payload.fromSavingsName = savings ? savings.name : "Tabungan";
        payload.fromSavingsIcon = savings ? savings.icon : "🎯";
        payload.toAccountId = f.toAccountId;
        payload.toSavingsId = "";
        payload.toSavingsName = "";
        payload.toSavingsIcon = "";
      } else if (f.transferDestSel === "savings") {
        if (!f.fromAccountId) return fail("Pilih akun asal.", "fFromAccount");
        if (!f.toSavingsId) return fail("Pilih tabungan tujuan.", "fToSavings");
        const savings = (state.savingsTargets || []).find((s) => s.id === f.toSavingsId);
        payload.fromAccountId = f.fromAccountId;
        payload.fromSavingsId = "";
        payload.fromSavingsName = "";
        payload.fromSavingsIcon = "";
        payload.toAccountId = "";
        payload.toSavingsId = f.toSavingsId;
        payload.toSavingsName = savings ? savings.name : "Tabungan";
        payload.toSavingsIcon = savings ? savings.icon : "🎯";
      } else {
        if (!f.fromAccountId) return fail("Pilih akun asal.", "fFromAccount");
        if (!f.toAccountId) return fail("Pilih akun tujuan.", "fToAccount");
        if (f.fromAccountId === f.toAccountId) return fail("Akun asal dan tujuan tidak boleh sama.", "fToAccount");
        payload.fromAccountId = f.fromAccountId;
        payload.fromSavingsId = "";
        payload.fromSavingsName = "";
        payload.fromSavingsIcon = "";
        payload.toAccountId = f.toAccountId;
        payload.toSavingsId = "";
        payload.toSavingsName = "";
        payload.toSavingsIcon = "";
      }
    } else {
      if (!f.accountId) return fail("Pilih akun terlebih dahulu.", "fAccount");
      payload.accountId = f.accountId;
      payload.fromAccountId = "";
      payload.fromSavingsId = "";
      payload.fromSavingsName = "";
      payload.fromSavingsIcon = "";
      payload.toAccountId = "";
      payload.toSavingsId = "";
      payload.toSavingsName = "";
      payload.toSavingsIcon = "";
      if (!f.categoryId) return fail("Pilih kategori terlebih dahulu.", "fCategory");
      const cat = ((state.categories || {})[f.type] || []).find((c) => c.id === f.categoryId);
      const subcatName = f.subcategoryId ? (((state.subcategories || {})[f.categoryId] || []).find((s) => s.id === f.subcategoryId) || {}).name || "" : "";
      const cleanMerchantName = String(f.merchantName || "").trim();
      const matchedLegacy = cleanMerchantName
        ? ((state.merchants || []).find((m) => String(m.name || "").trim().toLowerCase() === cleanMerchantName.toLowerCase()) || null)
        : null;
      payload.categoryId = f.categoryId;
      payload.categoryName = cat ? cat.name : "";
      payload.categoryEmoji = cat ? cat.emoji : "🏷️";
      payload.subcategoryId = f.subcategoryId || "";
      payload.subcategoryName = subcatName || "";
      payload.merchantId = matchedLegacy ? matchedLegacy.id : "";
      payload.merchantName = cleanMerchantName;
    }
    return { ok: true, payload };
  }

  /* ============================================================
     MODE BATCH — input banyak transaksi sekaligus.
     Hanya untuk TAMBAH (editTx selalu single). Satu form penuh
     dalam satu waktu; baris lain berupa ringkasan collapsed.
     ============================================================ */

  function blankRow() {
    return {
      key: ++batchSeq,
      type: state.type,
      transferDestination: "account",
      fields: {
        type: state.type, transferDestination: "account",
        date: todayISO(), amount: "", note: "",
        accountId: "", fromAccountId: "", fromSavingsId: "", transferDestSel: "account",
        toAccountId: "", toSavingsId: "",
        categoryId: "", subcategoryId: "",
        merchantName: "",
      },
      photo: emptyPhotoState(),
      error: null, saved: false,
    };
  }

  /* Pindah form yang sedang terbuka ke state barisnya. */
  function captureActive() {
    if (!batch || !batch.rows[batch.active]) return;
    const r = batch.rows[batch.active];
    const f = readFormFields();
    // Kalau inline quick-add kategori/subkategori sedang terbuka, DOM
    // form utama tidak lengkap — jangan timpa data baris.
    if (quickAddOpen || quickSubcatOpen) return;
    r.fields = f;
    r.type = state.type;
    r.transferDestination = state.transferDestination;
  }

  function batchNavGuard() {
    if (quickAddOpen || quickSubcatOpen) {
      Toast.error("Selesaikan tambah kategori/subkategori dulu.");
      return false;
    }
    return true;
  }

  function startBatch() {
    if (state.editTx || !batchNavGuard()) return;
    const f = readFormFields();
    batch = {
      rows: [
        { key: ++batchSeq, type: state.type, transferDestination: state.transferDestination, fields: f, photo: state.photo || emptyPhotoState(), error: null, saved: false },
        blankRow(),
      ],
      active: 1,
    };
    state.photo = emptyPhotoState();
    renderBatchShell();
    const box = document.getElementById("modalBox");
    if (box) box.scrollTop = box.scrollHeight;
  }

  let batchNavDir = "none";
  let batchAddedNew = false;

  function triggerDesktopModalEntrance() {
    if (isMobileLayout()) return;
    const box = document.getElementById("modalBox");
    const root = box ? box.querySelector(".cfd-txm") : null;
    if (root) {
      root.querySelectorAll(".cfd-txm-acc-pill").forEach((el, idx) => {
        el.style.setProperty("--cf-stagger", `${Math.min(idx, 8) * 14}ms`);
      });
      root.querySelectorAll(".cfd-txm-cat-btn").forEach((el, idx) => {
        el.style.setProperty("--cf-stagger", `${Math.min(idx, 12) * 12}ms`);
      });
      root.classList.add("is-entering");
      setTimeout(() => root.classList.remove("is-entering"), 650);
    }
  }

  function addAnotherRow() {
    if (!batch || !batchNavGuard()) return;
    captureActive();
    batch.rows.push(blankRow());
    batchNavDir = "next";
    batchAddedNew = true;
    batch.active = batch.rows.length - 1;
    paintRows();
    const box = document.getElementById("modalBox");
    if (box) box.scrollTop = box.scrollHeight;
  }

  function expandRow(i) {
    if (!batch || i === batch.active || !batchNavGuard()) return;
    captureActive();
    batchNavDir = i > batch.active ? "next" : "prev";
    batchAddedNew = false;
    batch.active = i;
    paintRows();
    scrollRowIntoView(i);
  }

  function deleteRow(i) {
    if (!batch || !batchNavGuard()) return;
    if (!isMobileLayout() && batch.rows.length <= 1) return;
    captureActive();
    const removed = batch.rows.splice(i, 1)[0];
    revokePhotoPreview(removed && removed.photo);
    if (isMobileLayout() && batch.rows.length <= 1) {
      // Sisa 1 baris di mobile → kembali ke mode single biasa.
      const last = batch.rows[0];
      batch = null;
      activeDraft = last.fields;
      state.type = last.type;
      state.transferDestination = last.transferDestination;
      state.photo = last.photo || emptyPhotoState();
      renderSingle();
      return;
    }
    if (i === batch.active) batch.active = Math.min(i, batch.rows.length - 1);
    else if (i < batch.active) batch.active -= 1;
    paintRows();
  }

  function scrollRowIntoView(i) {
    const host = document.getElementById("batchRows");
    const el = host ? host.children[i] : null;
    if (el && typeof el.scrollIntoView === "function") {
      try { el.scrollIntoView({ block: "nearest" }); } catch (e) { /* abaikan */ }
    }
  }

  function renderBatchShell(isOpening) {
    if (!batch) return;
    if (isMobileLayout()) {
      Modal.open(`
        <div class="cfm-txm batch-mode">
          <header class="cfm-txm-head">
            <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
              <h2 class="cfm-txm-title">Tambah <em>Transaksi.</em></h2>
              <p class="cfm-mono-xs" style="margin:0;letter-spacing:0.1em;">+ CATAT BANYAK · <span id="batchCount">${batch.rows.length}</span></p>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
              <button type="button" id="txSwitchToAI" class="cf-ai-manual-btn" style="padding:6px 10px;border-radius:9999px;" title="Pindah ke Tambah dengan AI">
                <span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">auto_awesome</span>
                <span>AI</span>
              </button>
              <button class="cf-icon-circle-btn" id="txModalClose" type="button" aria-label="Tutup popup">
                <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
              </button>
            </div>
          </header>
          <div class="batch-rows" id="batchRows" style="display:flex;flex-direction:column;gap:12px;"></div>
          <button type="button" class="cfm-txm-batch-btn" id="batchAddMore"><span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">add</span><span>Tambah Transaksi Lagi</span></button>
          <div class="cfm-txm-foot">
            <button class="cfm-txm-cancel" id="txBatchCancel" type="button">Batal</button>
            <button class="cfm-txm-save" id="txBatchSave" type="button">Simpan Semua (${batch.rows.length})</button>
          </div>
        </div>`);
    } else {
      const modeTitles = { expense: "Berapa keluar?", income: "Berapa masuk?", transfer: "Transfer berapa?" };
      const headTitle = modeTitles[state.type] || "Berapa keluar?";
      const isMulti = batch.rows.length > 1;
      Modal.open(`
        <div class="cfd-txm cfd-txm-batch batch-mode">
          <aside class="cfd-txm-rail" aria-label="Daftar transaksi">
            <span class="cfm-mono-xs" style="font-size:11px;letter-spacing:0.08em;">NO</span>
            <div id="cfdTxmRailList" class="cfd-txm-rail-list"></div>
            <button type="button" id="cfdRailAddBtn" class="cfd-txm-rail-add" title="Tambah transaksi baru" aria-label="Tambah transaksi baru">
              <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">add</span>
            </button>
          </aside>

          <div class="cfd-txm-main">
            <header class="cfd-txm-head">
              <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
                <h1 id="cfdTxmTitle" class="cfd-txm-title">${headTitle}</h1>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <p id="cfdBatchSub" class="cfm-mono-xs" style="margin:0;letter-spacing:0.1em;">${isMulti ? `+ CATAT BANYAK · TRANSAKSI <span id="batchActiveNum">${batch.active + 1}</span> DARI <span id="batchCount">${batch.rows.length}</span>` : "+ CATAT BARU"}</p>
                  <button type="button" id="cfdBatchDelActive" class="cfd-txm-del-btn" title="Hapus transaksi ini dari daftar" ${isMulti ? "" : "hidden"}>
                    <span class="material-symbols-outlined" style="font-size:14px;" aria-hidden="true">delete</span>
                    <span>Hapus #${batch.active + 1}</span>
                  </button>
                </div>
              </div>

              <div style="display:flex;align-items:center;gap:12px;flex-shrink:0;">
                <div class="cfd-txm-tabs" id="typeSwitch" role="tablist" aria-label="Jenis catatan">
                  <button type="button" role="tab" aria-selected="${state.type === "expense"}" data-type="expense" class="cfd-txm-tab ${state.type === "expense" ? "active" : ""}">
                    <span>−</span><span>Pengeluaran</span>
                  </button>
                  <button type="button" role="tab" aria-selected="${state.type === "income"}" data-type="income" class="cfd-txm-tab ${state.type === "income" ? "active" : ""}">
                    <span>+</span><span>Pendapatan</span>
                  </button>
                  <button type="button" role="tab" aria-selected="${state.type === "transfer"}" data-type="transfer" class="cfd-txm-tab ${state.type === "transfer" ? "active" : ""}">
                    <span>↔</span><span>Transfer</span>
                  </button>
                </div>

                <button type="button" id="txSwitchToAI" class="cf-ai-manual-btn" title="Pindah ke Tambah dengan AI">
                  <span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">auto_awesome</span>
                  <span>Pakai AI</span>
                </button>
                <button class="cfd-qp-close" id="txModalClose" type="button" aria-label="Tutup Catat Baru">
                  <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
                </button>
              </div>
            </header>

            <div class="batch-rows" id="batchRows"></div>

            <footer class="cfd-txm-foot">
              <button class="cfd-txm-cancel" id="txBatchCancel" type="button">Batal</button>
              <button class="cfd-txm-save" id="txBatchSave" type="button" style="grid-column:span 9 / span 9;">
                <span class="cfd-txm-save-lbl">${isMulti ? `Simpan Semua (${batch.rows.length})` : "Simpan"}</span>
                <span aria-hidden="true">✓</span>
              </button>
            </footer>
          </div>
        </div>`);
    }
    const box = document.getElementById("modalBox");
    if (box) box.scrollTop = 0;
    paintRows();
    if (isOpening) triggerDesktopModalEntrance();
    document.getElementById("txModalClose").onclick = Modal.close;
    document.getElementById("txBatchCancel").onclick = Modal.close;
    const aiSwitchBtn = document.getElementById("txSwitchToAI");
    if (aiSwitchBtn) {
      aiSwitchBtn.onclick = () => {
        Modal.swap(() => {
          if (typeof window.openAddWithAI === "function") window.openAddWithAI();
        });
      };
    }
    const addMoreBtn = document.getElementById("batchAddMore");
    if (addMoreBtn) addMoreBtn.onclick = addAnotherRow;
    const railAddBtn = document.getElementById("cfdRailAddBtn");
    if (railAddBtn) railAddBtn.onclick = addAnotherRow;
    document.getElementById("txBatchSave").onclick = saveBatch;
    const delActiveBtn = document.getElementById("cfdBatchDelActive");
    if (delActiveBtn) delActiveBtn.onclick = () => deleteRow(batch.active);
    refreshIcons();
    if (window.CFSelect && isMobileLayout()) {
      CFSelect.enhanceAll(document.getElementById("modalBox"));
    }
  }

  function paintRows() {
    const host = document.getElementById("batchRows");
    if (!host || !batch) return;
    const act = batch.rows[batch.active];
    activeDraft = act.fields;
    state.type = act.type;
    state.transferDestination = act.transferDestination;

    const railList = document.getElementById("cfdTxmRailList");
    if (!isMobileLayout() && railList) {
      railList.innerHTML = batch.rows.map((r, i) => {
        const s = rowSummary(r);
        const typeCls = `is-${r.type || "expense"}`;
        const isNewCls = batchAddedNew && i === batch.rows.length - 1 ? "is-new" : "";
        const cls = ["cfd-txm-rail-btn", typeCls, i === batch.active ? "is-active" : "", r.error ? "has-error" : "", isNewCls].filter(Boolean).join(" ");
        return `<button type="button" class="${cls}" data-idx="${i}" title="Transaksi ${i + 1}: ${escapeHtml(s.title)} (${escapeHtml(s.amtTxt)})" aria-label="Transaksi ${i + 1}" aria-current="${i === batch.active ? "step" : "false"}">${i + 1}</button>`;
      }).join("");
      batchAddedNew = false;
      railList.querySelectorAll(".cfd-txm-rail-btn").forEach((btn) => {
        btn.addEventListener("click", () => expandRow(Number(btn.dataset.idx)));
      });

      document.querySelectorAll("#typeSwitch button").forEach((b) => {
        const on = b.dataset.type === state.type;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", String(on));
      });
      const titleEl = document.getElementById("cfdTxmTitle");
      if (titleEl) {
        const modeTitles = { expense: "Berapa keluar?", income: "Berapa masuk?", transfer: "Transfer berapa?" };
        titleEl.textContent = modeTitles[state.type] || "Berapa keluar?";
      }
      const isMulti = batch.rows.length > 1;
      const batchSubEl = document.getElementById("cfdBatchSub");
      if (batchSubEl) {
        batchSubEl.innerHTML = isMulti
          ? `+ CATAT BANYAK · TRANSAKSI <span id="batchActiveNum">${batch.active + 1}</span> DARI <span id="batchCount">${batch.rows.length}</span>`
          : "+ CATAT BARU";
      }
      const delActiveBtn = document.getElementById("cfdBatchDelActive");
      if (delActiveBtn) {
        delActiveBtn.hidden = !isMulti;
        const span = delActiveBtn.querySelector("span:last-child");
        if (span) span.textContent = `Hapus #${batch.active + 1}`;
      }

      const dir = batchNavDir || "none";
      batchNavDir = "none";
      host.innerHTML = `
        <div class="batch-rowwrap expanded" data-idx="${batch.active}" data-dir="${dir}" style="display:flex;flex-direction:column;gap:12px;">
          ${formFieldsHtml(act.fields)}
          <div class="batch-err" ${act.error ? "" : "hidden"}>${act.error ? escapeHtml(act.error.message) : ""}</div>
        </div>`;
    } else {
      host.innerHTML = batch.rows.map((r, i) => (i === batch.active ? expandedRowHtml(r, i) : collapsedRowHtml(r, i))).join("");
    }

    wireFormFields();
    // Bersihkan tanda error baris aktif begitu user mulai memperbaiki.
    const expWrap = host.querySelector(".batch-rowwrap.expanded");
    if (expWrap) {
      expWrap.addEventListener("input", () => clearActiveErrorVisual());
      expWrap.addEventListener("change", () => clearActiveErrorVisual());
      if (isMobileLayout()) {
        requestAnimationFrame(() => expWrap.scrollIntoView({ behavior: "smooth", block: "nearest" }));
      }
    }
    host.querySelectorAll(".batch-summary").forEach((el) => {
      const openIt = () => expandRow(Number(el.dataset.idx));
      el.addEventListener("click", (e) => { if (e.target.closest(".batch-del")) return; openIt(); });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openIt(); }
      });
    });
    host.querySelectorAll(".batch-del").forEach((btn) => {
      btn.addEventListener("click", (e) => { e.stopPropagation(); deleteRow(Number(btn.dataset.idx)); });
    });
    updateBatchChrome();
    paintRowError();
    refreshIcons();
    if (window.CFSelect && isMobileLayout()) {
      CFSelect.enhanceAll(document.getElementById("modalBox"));
    }
  }

  function clearActiveErrorVisual() {
    if (!batch) return;
    const act = batch.rows[batch.active];
    if (act) act.error = null;
    const host = document.getElementById("batchRows");
    if (!host) return;
    host.querySelectorAll(".form-control.error, .cfm-txm-input.error, .cfm-txm-amount-input.error, .cfm-txm-select.error").forEach((el) => el.classList.remove("error"));
    const err = host.querySelector(".batch-err");
    if (err) err.hidden = true;
    host.querySelectorAll(".batch-summary.has-error").forEach((el) => el.classList.remove("has-error"));
    const railBtn = document.querySelector(`#cfdTxmRailList .cfd-txm-rail-btn[data-idx="${batch.active}"]`);
    if (railBtn) railBtn.classList.remove("has-error");
  }

  function expandedRowHtml(r, i) {
    return `
      <div class="batch-rowwrap expanded" data-idx="${i}">
        <div class="batch-rownum">Transaksi ${i + 1} dari ${batch.rows.length}</div>
        ${formFieldsHtml(r.fields)}
        <div class="batch-err" ${r.error ? "" : "hidden"}>${r.error ? escapeHtml(r.error.message) : ""}</div>
      </div>`;
  }

  function accName(id) {
    const a = (state.accounts || []).find((x) => x.id === id);
    return a ? a.name : "—";
  }

  function rowSummary(r) {
    const f = r.fields || {};
    const parsedAmt = parseThousandID(f.amount);
    const amt = Number.isFinite(parsedAmt) ? parsedAmt : 0;
    const sign = r.type === "income" ? "+" : r.type === "expense" ? "-" : "";
    const amtTxt = sign + formatRupiah(amt);
    if (r.type === "transfer") {
      if (f.transferDestSel === "withdraw_savings") {
        const fromSav = (((state.savingsTargets || []).find((s) => s.id === f.fromSavingsId) || {}).name || "Tabungan");
        return { emoji: "🔁", title: "Tarik dari Tabungan", meta: `${fromSav} → ${accName(f.toAccountId)}`, amtTxt };
      }
      const to = f.transferDestSel === "savings"
        ? (((state.savingsTargets || []).find((s) => s.id === f.toSavingsId) || {}).name || "Tabungan")
        : accName(f.toAccountId);
      return { emoji: "🔁", title: f.transferDestSel === "savings" ? "Transfer ke Tabungan" : "Transfer", meta: `${accName(f.fromAccountId)} → ${to}`, amtTxt };
    }
    const cat = ((state.categories || {})[r.type] || []).find((c) => c.id === f.categoryId) || null;
    const sub = f.subcategoryId ? ((((state.subcategories || {})[f.categoryId] || []).find((s) => s.id === f.subcategoryId) || {}).name || "") : "";
    const parts = [f.date ? formatDateID(f.date) : "—", accName(f.accountId)];
    if (sub) parts.push(sub);
    if ((f.note || "").trim()) parts.push(f.note.trim());
    return { emoji: cat ? cat.emoji : "🏷️", title: cat ? cat.name : "Pilih kategori", meta: parts.join(" · "), amtTxt };
  }

  function collapsedRowHtml(r, i) {
    const s = rowSummary(r);
    return `
      <div class="batch-rowwrap" data-idx="${i}">
        <div class="tx-row batch-summary ${r.type}${r.error ? " has-error" : ""}" data-idx="${i}" role="button" tabindex="0" title="Klik untuk edit">
          <div class="tx-cat-icon ${r.type}"><span class="emo">${escapeHtml(s.emoji)}</span></div>
          <div class="tx-info">
            <div class="tx-title">${escapeHtml(s.title)}</div>
            <div class="tx-meta">${escapeHtml(s.meta)}</div>
          </div>
          <div class="tx-amount ${r.type}">${escapeHtml(s.amtTxt)}</div>
        </div>
        <button type="button" class="batch-del" data-idx="${i}" aria-label="Hapus baris ini">×</button>
      </div>`;
  }

  function updateBatchChrome() {
    if (!batch) return;
    const n = batch.rows.length;
    const chip = document.getElementById("batchCount");
    if (chip) chip.textContent = n;
    const btn = document.getElementById("txBatchSave");
    if (btn && !btn.disabled) {
      const label = n > 1 ? `Simpan Semua (${n})` : "Simpan";
      const lbl = btn.querySelector(".cfd-txm-save-lbl");
      if (lbl) lbl.textContent = label;
      else btn.textContent = `Simpan Semua (${n})`;
    }
  }

  /* Tandai field yang error di baris aktif (dipanggil setelah paint). */
  function paintRowError() {
    if (!batch) return;
    const act = batch.rows[batch.active];
    if (!act || !act.error || !act.error.field) return;
    const el = document.getElementById(act.error.field);
    if (el) {
      el.classList.add("error");
      if (typeof el.focus === "function") { try { el.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }
    }
  }

  function handleSelectedPhoto(file) {
    if (!file) return;
    if (!file.type || !file.type.startsWith("image/")) {
      Toast.error("Hanya file gambar yang diperbolehkan.");
      return;
    }
    compressImageFile(file).then((processed) => {
      const p = getActivePhoto();
      revokePhotoPreview(p);
      p.file = processed;
      p.previewUrl = URL.createObjectURL(processed);
      p.error = "";
      renderPhotoField();
    }).catch((err) => {
      console.error("[TxModal] photo error:", err);
      Toast.error(err.message || "Gagal memproses gambar.");
    });
  }

  function clearActivePhoto() {
    const p = getActivePhoto();
    revokePhotoPreview(p);
    p.file = null;
    p.previewUrl = "";
    p.strukUrl = "";
    p.error = "";
    renderPhotoField();
  }

  function renderPhotoField() {
    const wrap = document.getElementById("photoFieldWrap");
    if (!wrap) return;
    const p = getActivePhoto();
    const isMob = isMobileLayout();

    const errBanner = p.error ? `
      <div class="cf-photo-err" role="alert">
        <p class="cf-photo-err-msg">${escapeHtml(p.error)}</p>
        <div class="cf-photo-err-actions">
          <button type="button" class="cf-photo-btn is-retry" id="photoRetryBtn">Coba Lagi</button>
          <button type="button" class="cf-photo-btn is-skip" id="photoSkipBtn">Simpan Tanpa Foto</button>
        </div>
      </div>` : "";

    if (p.previewUrl) {
      wrap.innerHTML = `
        ${isMob ? `<span class="cfm-mono-xs">TAMBAH FOTO (OPSIONAL)</span>` : ""}
        <div class="cf-photo-preview-card${isMob ? "" : " is-desktop"}">
          ${isMob ? "" : `<span class="cfm-mono-xs" style="grid-column:1/-1;">TAMBAH FOTO (OPSIONAL)</span>`}
          <button type="button" class="cf-photo-thumb-btn" id="photoPreviewZoom" title="Lihat ukuran penuh">
            <img src="${escapeHtml(p.previewUrl)}" alt="Preview foto transaksi" class="cf-photo-preview-img">
          </button>
          <div class="cf-photo-preview-actions">
            <button type="button" class="cf-photo-btn" id="photoChangeBtn">
              <span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">add_a_photo</span>
              <span>Ganti</span>
            </button>
            <button type="button" class="cf-photo-btn is-del" id="photoRemoveBtn">
              <span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">delete</span>
              <span>Hapus</span>
            </button>
          </div>
          ${errBanner}
        </div>
        ${isMob
          ? `<input type="file" id="fPhotoCam" accept="image/*" capture="environment" hidden><input type="file" id="fPhotoGal" accept="image/*" hidden>`
          : `<input type="file" id="fPhotoFile" accept="image/*" hidden>`}`;
    } else if (isMob) {
      wrap.innerHTML = `
        <span class="cfm-mono-xs">TAMBAH FOTO (OPSIONAL)</span>
        <div class="cfm-photo-btns">
          <button type="button" class="cfm-photo-pick-btn" id="photoCamBtn">
            <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">photo_camera</span>
            <span>Kamera</span>
          </button>
          <button type="button" class="cfm-photo-pick-btn" id="photoGalBtn">
            <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">photo_library</span>
            <span>Galeri</span>
          </button>
        </div>
        ${errBanner}
        <input type="file" id="fPhotoCam" accept="image/*" capture="environment" hidden>
        <input type="file" id="fPhotoGal" accept="image/*" hidden>`;
    } else {
      wrap.innerHTML = `
        <div class="cfd-txm-cat-card" style="padding:8px 12px;gap:6px;">
          <span class="cfm-mono-xs">TAMBAH FOTO (OPSIONAL)</span>
          <div class="cfd-photo-drop" id="photoDropzone" role="button" tabindex="0" aria-label="Pilih atau seret foto transaksi">
            <span class="material-symbols-outlined cfd-photo-drop-icon" aria-hidden="true">add_a_photo</span>
            <div style="text-align:left;min-width:0;">
              <div class="cfd-photo-drop-title">Klik untuk pilih foto atau seret ke sini</div>
              <div class="cfd-photo-drop-sub">JPG, PNG, WEBP · Otomatis dikompres</div>
            </div>
          </div>
          ${errBanner}
          <input type="file" id="fPhotoFile" accept="image/*" hidden>
        </div>`;
    }

    const camIn = document.getElementById("fPhotoCam");
    const galIn = document.getElementById("fPhotoGal");
    const fileIn = document.getElementById("fPhotoFile");
    if (camIn) camIn.onchange = (e) => handleSelectedPhoto(e.target.files && e.target.files[0]);
    if (galIn) galIn.onchange = (e) => handleSelectedPhoto(e.target.files && e.target.files[0]);
    if (fileIn) fileIn.onchange = (e) => handleSelectedPhoto(e.target.files && e.target.files[0]);

    const camBtn = document.getElementById("photoCamBtn");
    const galBtn = document.getElementById("photoGalBtn");
    if (camBtn && camIn) camBtn.onclick = () => camIn.click();
    if (galBtn && galIn) galBtn.onclick = () => galIn.click();

    const drop = document.getElementById("photoDropzone");
    if (drop && fileIn) {
      drop.onclick = () => fileIn.click();
      drop.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileIn.click(); } };
      ["dragenter", "dragover"].forEach((ev) => {
        drop.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); drop.classList.add("is-dragover"); });
      });
      ["dragleave", "drop"].forEach((ev) => {
        drop.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); drop.classList.remove("is-dragover"); });
      });
      drop.addEventListener("drop", (e) => {
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) handleSelectedPhoto(f);
      });
    }

    const zoomBtn = document.getElementById("photoPreviewZoom");
    if (zoomBtn && p.previewUrl) {
      zoomBtn.onclick = () => openPhotoViewer(p.previewUrl, "Preview Foto");
    }
    const changeBtn = document.getElementById("photoChangeBtn");
    if (changeBtn) {
      changeBtn.onclick = () => {
        if (isMob && galIn) galIn.click();
        else if (fileIn) fileIn.click();
      };
    }
    const removeBtn = document.getElementById("photoRemoveBtn");
    if (removeBtn) removeBtn.onclick = clearActivePhoto;

    const retryBtn = document.getElementById("photoRetryBtn");
    const skipBtn = document.getElementById("photoSkipBtn");
    if (retryBtn) {
      retryBtn.onclick = () => {
        if (batch) saveBatch();
        else save(batchOnSaved);
      };
    }
    if (skipBtn) {
      skipBtn.onclick = () => {
        clearActivePhoto();
        if (batch) saveBatch({ skipPhoto: true });
        else save(batchOnSaved, { skipPhoto: true });
      };
    }
  }

  async function saveBatch(opts) {
    opts = opts || {};
    if (!batch || !batchNavGuard() || isSaving) return;
    captureActive();
    batch.rows.forEach((r) => { r.error = null; });
    const results = batch.rows.map((r) => validateFields(Object.assign({}, r.fields, { type: r.type, transferDestination: r.transferDestination })));
    // Validasi akumulasi penarikan tabungan lintas baris dalam 1 batch agar saldo tidak minus
    const cumulativeSavingsDelta = {};
    for (let idx = 0; idx < results.length; idx++) {
      const res = results[idx];
      if (!res.ok || batch.rows[idx].saved) continue;
      const p = res.payload;
      if (p.type === "transfer" && p.toSavingsId) {
        cumulativeSavingsDelta[p.toSavingsId] = (cumulativeSavingsDelta[p.toSavingsId] || 0) + p.amount;
      }
      if (p.type === "transfer" && p.fromSavingsId) {
        const sav = (state.savingsTargets || []).find((s) => s.id === p.fromSavingsId);
        const baseAvail = sav ? DataStore.computeSavingsBalance(state.allTransactions, sav) : 0;
        const nextDelta = (cumulativeSavingsDelta[p.fromSavingsId] || 0) - p.amount;
        if (baseAvail + nextDelta < 0) {
          const left = Math.max(0, baseAvail + (cumulativeSavingsDelta[p.fromSavingsId] || 0));
          results[idx] = { ok: false, error: "Total penarikan tabungan melebihi sisa saldo (tersisa " + formatRupiah(left) + ").", field: "fAmount" };
          break;
        }
        cumulativeSavingsDelta[p.fromSavingsId] = nextDelta;
      }
    }
    const badIdx = results.findIndex((x) => !x.ok);
    if (badIdx !== -1) {
      batch.rows[badIdx].error = { message: results[badIdx].error, field: results[badIdx].field };
      batch.active = badIdx;
      paintRows();
      scrollRowIntoView(badIdx);
      Toast.error(`Transaksi ${badIdx + 1}: ${results[badIdx].error}`);
      return;
    }
    isSaving = true;
    const btn = document.getElementById("txBatchSave");
    if (btn) btn.disabled = true;
    const pending = results.map((res, i) => ({ res, i })).filter((x) => !batch.rows[x.i].saved);

    for (let idx = 0; idx < pending.length; idx++) {
      const cur = pending[idx];
      const rowPhoto = batch.rows[cur.i].photo;
      if (!opts.skipPhoto && rowPhoto && rowPhoto.file) {
        if (btn) btn.innerHTML = `<span class="btn-spinner"></span> Mengunggah foto (${idx + 1}/${pending.length})...`;
        try {
          const url = await uploadStrukToCloudinary(rowPhoto.file);
          revokePhotoPreview(rowPhoto);
          rowPhoto.file = null;
          rowPhoto.strukUrl = url;
          rowPhoto.previewUrl = url;
          rowPhoto.error = "";
        } catch (err) {
          console.error("[TxModal] batch photo upload error:", err);
          isSaving = false;
          rowPhoto.error = "Gagal mengunggah foto. Coba lagi atau simpan tanpa foto.";
          batch.active = cur.i;
          paintRows();
          scrollRowIntoView(cur.i);
          if (btn) {
            btn.disabled = false;
            btn.innerHTML = isMobileLayout()
              ? `Simpan Semua (${batch.rows.length})`
              : `<span class="cfd-txm-save-lbl">${batch.rows.length > 1 ? `Simpan Semua (${batch.rows.length})` : "Simpan"}</span><span aria-hidden="true">✓</span>`;
          }
          Toast.error("Gagal mengunggah foto.");
          return;
        }
      }
      if (rowPhoto && rowPhoto.strukUrl) {
        cur.res.payload.strukUrl = rowPhoto.strukUrl;
      }
    }

    let done = 0;
    const failed = [];
    const step = () => {
      if (!batch) { isSaving = false; return; }
      if (done >= pending.length) { isSaving = false; finishBatch(failed); return; }
      const cur = pending[done];
      if (btn) btn.innerHTML = `<span class="btn-spinner"></span> Menyimpan ${done + 1}/${pending.length}...`;
      DataStore.addTransaction(state.username, cur.res.payload).then(() => {
        if (!batch) return;
        batch.rows[cur.i].saved = true;
        done += 1;
        step();
      }).catch((err) => {
        console.error("[TxModal] batch save error (baris " + (cur.i + 1) + "):", err);
        failed.push(cur.i + 1);
        done += 1;
        step();
      });
    };
    step();
  }

  function finishBatch(failed) {
    if (!batch) return;
    if (failed.length === 0) {
      const n = batch.rows.length;
      batch = null;
      activeDraft = null;
      Toast.success(n > 1 ? `${n} transaksi berhasil ditambahkan.` : "Transaksi berhasil ditambahkan.");
      Modal.close(() => { if (batchOnSaved) batchOnSaved(); });
      return;
    }
    // Sebagian gagal: yang berhasil TETAP tersimpan (tampil via refresh),
    // yang gagal tinggal sebagai baris + ditandai error untuk dicoba lagi
    // (tanpa dobel-simpan karena baris saved dilewati).
    batch.rows = batch.rows.filter((r) => !r.saved);
    batch.rows.forEach((r) => { r.error = { message: "Gagal tersimpan. Periksa koneksi lalu simpan ulang.", field: null }; });
    batch.active = 0;
    paintRows();
    const btn = document.getElementById("txBatchSave");
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = isMobileLayout()
        ? `Simpan Semua (${batch.rows.length})`
        : `<span class="cfd-txm-save-lbl">${batch.rows.length > 1 ? `Simpan Semua (${batch.rows.length})` : "Simpan"}</span><span aria-hidden="true">✓</span>`;
    }
    Toast.error(`Transaksi ${failed.join(", ")} gagal tersimpan. Yang berhasil sudah masuk daftar.`);
    if (batchOnSaved) batchOnSaved();
  }

  async function save(onSaved, opts) {
    opts = opts || {};
    if (isSaving) return;
    const saveBtn = document.getElementById("txSaveBtn");
    if (!document.getElementById("fDate") || !document.getElementById("fAmount") || !document.getElementById("fNote")) return Toast.error("Form belum siap.");
    const r = validateFields(readFormFields());
    if (!r.ok) {
      if (typeof triggerShake === "function") {
        triggerShake(document.getElementById("fAmount") || document.getElementById("modalBox"));
      }
      return Toast.error(r.error);
    }
    const payload = r.payload;

    isSaving = true;
    saveBtn.disabled = true;
    const restoreBtnLabel = () => {
      saveBtn.disabled = false;
      saveBtn.innerHTML = isMobileLayout()
        ? `<span>${state.editTx ? "Simpan Perubahan" : "Simpan Transaksi"}</span><span aria-hidden="true">✓</span>`
        : `<span>${state.editTx ? "Simpan Perubahan" : "Simpan"}</span><span aria-hidden="true">✓</span>`;
    };

    const photo = getActivePhoto();
    if (!opts.skipPhoto && photo.file) {
      saveBtn.innerHTML = '<span class="btn-spinner"></span> Mengunggah foto...';
      try {
        const url = await uploadStrukToCloudinary(photo.file);
        revokePhotoPreview(photo);
        photo.file = null;
        photo.strukUrl = url;
        photo.previewUrl = url;
        photo.error = "";
      } catch (err) {
        console.error("[TransactionModal] photo upload error:", err);
        isSaving = false;
        restoreBtnLabel();
        photo.error = "Gagal mengunggah foto. Coba lagi atau simpan tanpa foto.";
        renderPhotoField();
        Toast.error("Gagal mengunggah foto.");
        return;
      }
    }

    if (photo.strukUrl) {
      payload.strukUrl = photo.strukUrl;
    } else if (state.editTx && state.editTx.strukUrl) {
      payload.strukUrl = "";
    }

    saveBtn.innerHTML = '<span class="btn-spinner"></span> Menyimpan...';

    const action = state.editTx
      ? DataStore.updateTransaction(state.username, state.editTx.id, payload)
      : DataStore.addTransaction(state.username, payload);

    action
      .then(() => {
        isSaving = false;
        if (typeof triggerHaptic === "function") triggerHaptic();
        if (saveBtn) {
          saveBtn.classList.add("is-saved");
          saveBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size:17px;" aria-hidden="true">check</span><span>Tersimpan!</span>';
        }
        Toast.success(state.editTx ? "Transaksi berhasil diperbarui." : "Transaksi berhasil ditambahkan.");
        setTimeout(() => {
          Modal.close(() => {
            onSaved && onSaved();
          });
        }, 260);
      })
      .catch((err) => {
        console.error("[TransactionModal] save error:", err);
        isSaving = false;
        if (saveBtn) saveBtn.classList.remove("is-saved");
        restoreBtnLabel();
        Toast.error("Gagal menyimpan transaksi. Coba lagi.");
      });
  }

  function confirmDelete(username, tx, onDeleted, opts) {
    opts = opts || {};
    if (!tx) {
      Toast.error("Transaksi tidak ditemukan.");
      return Promise.resolve();
    }
    const doDelete = () => {
      const txId = tx.id;
      return DataStore.deleteTransaction(username, txId).then(() => {
        if (typeof triggerHaptic === "function") triggerHaptic();
        onDeleted && onDeleted();
        const stack = document.getElementById("toastStack");
        if (!stack) return;
        const el = document.createElement("div");
        el.className = "toast info";
        el.style.display = "flex"; el.style.alignItems = "center";
        el.innerHTML = `<div class="toast-icon"><i data-lucide="trash-2"></i></div><div class="toast-msg">Transaksi dihapus.</div><button class="toast-undo-btn">Batalkan</button>`;
        stack.appendChild(el);
        refreshIcons();
        let undone = false;
        el.querySelector(".toast-undo-btn").addEventListener("click", () => {
          if (undone) return;
          undone = true;
          const restored = { ...tx };
          DataStore.addTransaction(username, restored).then(() => {
            el.classList.add("hide");
            setTimeout(() => el.remove(), 240);
            Toast.success("Penghapusan dibatalkan.");
            onDeleted && onDeleted();
          }).catch((err) => {
            console.error(err); Toast.error("Gagal membatalkan penghapusan. Coba lagi.");
          });
        });
        setTimeout(() => { if (!undone) { el.classList.add("hide"); setTimeout(() => el.remove(), 240); } }, 5000);
      }).catch((err) => {
        console.error("[TxModal] delete error:", err);
        Toast.error("Gagal menghapus transaksi.");
      });
    };

    if (opts.skipConfirm) return doDelete();

    Modal.confirmDialog({
      title: "Hapus transaksi ini?",
      message: "Data transaksi yang dihapus masih bisa dikembalikan lewat tombol Batalkan.",
      confirmLabel: "Ya, Hapus",
      onConfirm: doDelete,
    });
    return Promise.resolve();
  }

  return { open, confirmDelete };
})();

