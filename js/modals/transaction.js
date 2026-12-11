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
    if (!state.editTx && batch && batch.rows.length > 1) { renderBatchShell(); return; }
    renderSingle();
  }

  function renderSingle() {
    const tx = state.editTx || activeDraft, isEdit = !!state.editTx;
    Modal.open(`
      <div class="txdz-modal">
      <div class="modal-head"><h3>${isEdit ? "Edit Transaksi" : "Tambah Transaksi"}</h3><button class="modal-close" id="txModalClose"><i data-lucide="x"></i></button></div>
      <div class="modal-body">
        ${formFieldsHtml(tx)}
        ${isEdit ? "" : addMoreBtnHtml()}
      </div>
      <div class="modal-foot">
        <button class="btn btn-outline" id="txCancelBtn" type="button">Batal</button>
        <button class="btn btn-primary" id="txSaveBtn" type="button">${isEdit ? "Simpan Perubahan" : "Simpan Transaksi"}</button>
      </div>
      </div>`);
    wireFormFields();
    const addMore = document.getElementById("batchAddMore");
    if (addMore) addMore.onclick = startBatch;
    document.getElementById("txSaveBtn").onclick = () => save(batchOnSaved);
  }

  /* Isi form — dipakai ulang persis oleh mode single & baris batch aktif. */
  function formFieldsHtml(tx) {
    return `
        <div class="type-switch" id="typeSwitch">
          <button type="button" data-type="income" class="${state.type === "income" ? "active" : ""}">Pemasukan</button>
          <button type="button" data-type="expense" class="${state.type === "expense" ? "active" : ""}">Pengeluaran</button>
          <button type="button" data-type="transfer" class="${state.type === "transfer" ? "active" : ""}">Transfer</button>
        </div>
        <div class="form-group"><label>Tanggal</label><input type="date" class="form-control" id="fDate" value="${tx ? tx.date : todayISO()}"></div>
        <div class="form-group"><label>Jumlah (Rp)</label><input type="text" inputmode="numeric" autocomplete="off" class="form-control" id="fAmount" placeholder="0" value="${tx && tx.amount !== "" && tx.amount != null ? formatThousandID(tx.amount) : ""}"></div>
        <div id="accountFieldWrap"></div>
        <div id="categoryFieldWrap"></div>
        <div class="form-group" id="merchantFieldWrap"></div>
        <div class="form-group"><label>Catatan</label><textarea class="form-control" id="fNote" rows="2" placeholder="Opsional">${tx && tx.note ? escapeHtml(tx.note) : ""}</textarea></div>`;
  }

  function addMoreBtnHtml() {
    return `<button type="button" class="batch-add" id="batchAddMore"><i data-lucide="plus"></i> Tambah Transaksi Lagi</button>`;
  }

  function wireFormFields() {
    renderDynamicFields();

    document.getElementById("txModalClose").onclick = Modal.close;
    const cancelBtn = document.getElementById("txCancelBtn");
    if (cancelBtn) cancelBtn.onclick = Modal.close;
    document.querySelectorAll("#typeSwitch button").forEach((btn) => {
      btn.onclick = () => {
        state.type = btn.dataset.type;
        quickAddOpen = false; quickSubcatOpen = false;
        // Di mode batch, ganti tipe = pilihan kategori ikut reset seperti mode single.
        if (batch && activeDraft) { activeDraft.type = state.type; activeDraft.categoryId = ""; activeDraft.subcategoryId = ""; }
        document.querySelectorAll("#typeSwitch button").forEach((b) => b.classList.toggle("active", b === btn));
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
  }

  function renderDynamicFields() {
    const accWrap = document.getElementById("accountFieldWrap");
    const catWrap = document.getElementById("categoryFieldWrap");
    if (!accWrap || !catWrap) return;
    const tx = state.editTx || activeDraft;

    if (state.type === "transfer") {
      accWrap.innerHTML = `
        <div class="form-group"><label>Jenis Transfer</label><select class="form-control" id="fTransferDestination">${renderTransferDestinationOptions()}</select></div>
        <div id="transferDestinationWrap"></div>`;
      renderTransferDestinationField();
      catWrap.innerHTML = "";
      clearMerchantField();
    } else {
      accWrap.innerHTML = `<div class="form-group"><label>Akun</label><select class="form-control" id="fAccount">${accountOptions(tx ? tx.accountId : null)}</select></div>`;
      renderCategoryField(catWrap);
      renderMerchantField();
    }
    refreshIcons();
  }

  function clearMerchantField() {
    const wrap = document.getElementById("merchantFieldWrap");
    if (wrap) wrap.innerHTML = "";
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
    const tx = state.editTx || activeDraft;
    const initialName = selectedOverride != null
      ? selectedOverride
      : (tx ? (tx.merchantName != null ? tx.merchantName : resolveMerchantName(tx, state.merchants)) : "");
    const suggestions = buildMerchantSuggestions();

    wrap.innerHTML = `
      <label for="fMerchant">Merchant / Toko (Opsional)</label>
      <input type="text" class="form-control" id="fMerchant" list="merchantSuggestionsList" placeholder="Ketik nama toko atau pilih dari riwayat..." value="${escapeHtml(initialName)}" autocomplete="off">
      <datalist id="merchantSuggestionsList">
        ${suggestions.map((name) => `<option value="${escapeHtml(name)}"></option>`).join("")}
      </datalist>`;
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

    if (state.transferDestination === "account") {
      wrap.innerHTML = `
        <div class="form-row">
          <div class="form-group"><label>Dari Dompet</label><select class="form-control" id="fFromAccount">${accountOptions(fromId)}</select></div>
          <div class="form-group"><label>Ke Dompet</label><select class="form-control" id="fToAccount">${accountOptions(toAccountId)}</select></div>
        </div>`;
    } else if (state.transferDestination === "savings") {
      if (state.savingsTargets.length === 0) {
        wrap.innerHTML = `
          <div class="form-group">
            <label>Ke Tabungan</label>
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
        <div class="form-row">
          <div class="form-group"><label>Dari Dompet</label><select class="form-control" id="fFromAccount">${accountOptions(fromId)}</select></div>
          <div class="form-group"><label>Ke Tabungan</label><select class="form-control" id="fToSavings">${savingsTargetOptions(toSavingsId, true)}</select></div>
        </div>`;
    } else {
      if (state.savingsTargets.length === 0) {
        wrap.innerHTML = `
          <div class="form-group">
            <label>Dari Tabungan</label>
            ${emptyStateHtml("piggy-bank", "Belum ada target tabungan.", "Belum ada saldo tabungan yang dapat ditarik.")}
          </div>`;
        return;
      }
      wrap.innerHTML = `
        <div class="form-row">
          <div class="form-group"><label>Dari Tabungan</label><select class="form-control" id="fFromSavings">${savingsTargetOptions(fromSavingsId, true)}</select></div>
          <div class="form-group"><label>Ke Dompet</label><select class="form-control" id="fToAccount">${accountOptions(toAccountId)}</select></div>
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

    catWrap.innerHTML = `
      <div class="form-group">
        <label>Kategori</label>
        <div class="select-tiles" id="categoryTiles">
          ${cats.map((c) => `<button type="button" class="select-tile clickable ${c.id === selectedId ? "active" : ""}" data-cat="${c.id}"><span class="emo">${c.emoji}</span>${escapeHtml(c.name)}</button>`).join("")}
          <button type="button" class="select-tile clickable" id="quickCatOpen"><i data-lucide="plus"></i>Baru</button>
        </div>
        <input type="hidden" id="fCategory" value="${selectedId || ""}">
      </div>
      <div class="form-group" id="subcategoryFieldWrap"></div>`;
    refreshIcons();
    document.querySelectorAll("#categoryTiles .select-tile[data-cat]").forEach((tile) => {
      tile.onclick = () => {
        document.querySelectorAll("#categoryTiles .select-tile").forEach((t) => t.classList.remove("active"));
        tile.classList.add("active");
        document.getElementById("fCategory").value = tile.dataset.cat;
        renderSubcategoryField(catWrap);
      };
    });
    document.getElementById("quickCatOpen").onclick = () => { quickAddOpen = true; renderCategoryField(catWrap); };
    renderSubcategoryField(catWrap);
  }

  function renderSubcategoryField(catWrap, selectedOverride) {
    const wrap = catWrap.querySelector("#subcategoryFieldWrap");
    if (!wrap) return;
    const selectedCategoryId = document.getElementById("fCategory")?.value;
    const tx = state.editTx || activeDraft;
    if (!selectedCategoryId || state.type === "transfer") {
      wrap.innerHTML = "";
      return;
    }
    const subcats = state.subcategories[selectedCategoryId] || [];
    const currentValue = selectedOverride || (tx ? (tx.subcategoryId || tx.subcategoryName || "") : "");
    if (quickSubcatOpen) {
      wrap.innerHTML = `
        <label>Subkategori (Opsional)</label>
        <input type="text" class="form-control mb" id="quickSubcatName" placeholder="Contoh: Valorant">
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-outline btn-sm" id="quickSubcatCancel" style="flex:1;">Batal</button>
          <button type="button" class="btn btn-primary btn-sm" id="quickSubcatSave" style="flex:1;">Simpan</button>
        </div>`;
      document.getElementById("quickSubcatCancel").onclick = () => { quickSubcatOpen = false; renderSubcategoryField(catWrap); };
      document.getElementById("quickSubcatSave").onclick = () => {
        const name = document.getElementById("quickSubcatName").value.trim();
        if (!name) return Toast.error("Nama subkategori wajib diisi.");
        const newSubcat = { id: generateId("subcat"), name };
        DataStore.addSubcategory(state.username, selectedCategoryId, newSubcat).then(() => {
          state.subcategories[selectedCategoryId] = state.subcategories[selectedCategoryId] || [];
          state.subcategories[selectedCategoryId].push(newSubcat);
          quickSubcatOpen = false;
          renderSubcategoryField(catWrap, newSubcat.id);
          Toast.success("Subkategori ditambahkan.");
        }).catch((err) => {
          console.error(err); Toast.error("Gagal menyimpan subkategori. Coba lagi.");
        });
      };
      return;
    }
    if (subcats.length === 0) {
      wrap.innerHTML = `
        <label>Subkategori (Opsional)</label>
        <div style="display:flex;gap:8px;align-items:center;">
          <select class="form-control" id="fSubcategory" style="flex:1;" disabled>
            <option value="">Tidak pakai</option>
          </select>
          <button type="button" class="btn btn-outline btn-sm" id="quickSubcatOpen" style="flex-shrink:0;width:36px;height:36px;display:flex;align-items:center;justify-content:center;" title="Tambah subkategori"><i data-lucide="plus" style="width:14px;height:14px;"></i></button>
        </div>`;
      refreshIcons();
      document.getElementById("quickSubcatOpen").onclick = () => { quickSubcatOpen = true; renderSubcategoryField(catWrap); };
      return;
    }
    wrap.innerHTML = `
      <label>Subkategori (Opsional)</label>
      <div style="display:flex;gap:8px;align-items:center;">
        <select class="form-control" id="fSubcategory" style="flex:1;">
          <option value="">Tidak pakai</option>
          ${subcats.map((s) => `<option value="${s.id}" ${currentValue === s.id ? "selected" : ""}>${escapeHtml(s.name)}</option>`).join("")}
        </select>
        <button type="button" class="btn btn-outline btn-sm" id="quickSubcatOpen" style="flex-shrink:0;width:36px;height:36px;display:flex;align-items:center;justify-content:center;" title="Tambah subkategori"><i data-lucide="plus" style="width:14px;height:14px;"></i></button>
      </div>`;
    refreshIcons();
    document.getElementById("quickSubcatOpen").onclick = () => { quickSubcatOpen = true; renderSubcategoryField(catWrap); };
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
        { key: ++batchSeq, type: state.type, transferDestination: state.transferDestination, fields: f, error: null, saved: false },
        blankRow(),
      ],
      active: 1,
    };
    renderBatchShell();
    const box = document.getElementById("modalBox");
    if (box) box.scrollTop = box.scrollHeight;
  }

  function addAnotherRow() {
    if (!batch || !batchNavGuard()) return;
    captureActive();
    batch.rows.push(blankRow());
    batch.active = batch.rows.length - 1;
    paintRows();
    const box = document.getElementById("modalBox");
    if (box) box.scrollTop = box.scrollHeight;
  }

  function expandRow(i) {
    if (!batch || i === batch.active || !batchNavGuard()) return;
    captureActive();
    batch.active = i;
    paintRows();
    scrollRowIntoView(i);
  }

  function deleteRow(i) {
    if (!batch || !batchNavGuard()) return;
    captureActive();
    batch.rows.splice(i, 1);
    if (batch.rows.length <= 1) {
      // Sisa 1 baris → kembali ke mode single biasa.
      const last = batch.rows[0];
      batch = null;
      activeDraft = last.fields;
      state.type = last.type;
      state.transferDestination = last.transferDestination;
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

  function renderBatchShell() {
    const box = document.getElementById("modalBox");
    if (!box || !batch) return;
    box.innerHTML = `
      <div class="txdz-modal batch-mode">
      <div class="modal-head"><h3>Tambah Transaksi <span class="dz-chip batch-count" id="batchCount">${batch.rows.length}</span></h3><button class="modal-close" id="txModalClose"><i data-lucide="x"></i></button></div>
      <div class="modal-body batch-body">
        <div class="batch-rows" id="batchRows"></div>
        ${addMoreBtnHtml()}
      </div>
      <div class="modal-foot">
        <button class="btn btn-outline" id="txBatchCancel" type="button">Batal</button>
        <button class="btn btn-primary" id="txBatchSave" type="button">Simpan Semua (${batch.rows.length})</button>
      </div>
      </div>`;
    box.scrollTop = 0;
    paintRows();
    document.getElementById("txModalClose").onclick = Modal.close;
    document.getElementById("txBatchCancel").onclick = Modal.close;
    document.getElementById("batchAddMore").onclick = addAnotherRow;
    document.getElementById("txBatchSave").onclick = saveBatch;
    refreshIcons();
  }

  function paintRows() {
    const host = document.getElementById("batchRows");
    if (!host || !batch) return;
    const act = batch.rows[batch.active];
    activeDraft = act.fields;
    state.type = act.type;
    state.transferDestination = act.transferDestination;
    host.innerHTML = batch.rows.map((r, i) => (i === batch.active ? expandedRowHtml(r, i) : collapsedRowHtml(r, i))).join("");
    wireFormFields();
    // Bersihkan tanda error baris aktif begitu user mulai memperbaiki.
    const expWrap = host.querySelector(".batch-rowwrap.expanded");
    if (expWrap) {
      expWrap.addEventListener("input", () => clearActiveErrorVisual());
      expWrap.addEventListener("change", () => clearActiveErrorVisual());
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
  }

  function clearActiveErrorVisual() {
    if (!batch) return;
    const act = batch.rows[batch.active];
    if (act) act.error = null;
    const host = document.getElementById("batchRows");
    if (!host) return;
    host.querySelectorAll(".form-control.error").forEach((el) => el.classList.remove("error"));
    const err = host.querySelector(".batch-err");
    if (err) err.hidden = true;
    host.querySelectorAll(".batch-summary.has-error").forEach((el) => el.classList.remove("has-error"));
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
    if (btn && !btn.disabled) btn.textContent = `Simpan Semua (${n})`;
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

  function saveBatch() {
    if (!batch || !batchNavGuard()) return;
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
    const btn = document.getElementById("txBatchSave");
    if (btn) { btn.disabled = true; }
    const pending = results.map((res, i) => ({ res, i })).filter((x) => !batch.rows[x.i].saved);
    let done = 0;
    const failed = [];
    const step = () => {
      if (!batch) return;
      if (done >= pending.length) { finishBatch(failed); return; }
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
    if (btn) { btn.disabled = false; btn.textContent = `Simpan Semua (${batch.rows.length})`; }
    Toast.error(`Transaksi ${failed.join(", ")} gagal tersimpan. Yang berhasil sudah masuk daftar.`);
    if (batchOnSaved) batchOnSaved();
  }

  function save(onSaved) {
    const saveBtn = document.getElementById("txSaveBtn");
    if (!document.getElementById("fDate") || !document.getElementById("fAmount") || !document.getElementById("fNote")) return Toast.error("Form belum siap.");
    const r = validateFields(readFormFields());
    if (!r.ok) return Toast.error(r.error);
    const payload = r.payload;

    saveBtn.disabled = true;
    saveBtn.innerHTML = '<span class="btn-spinner"></span> Menyimpan...';

    const action = state.editTx
      ? DataStore.updateTransaction(state.username, state.editTx.id, payload)
      : DataStore.addTransaction(state.username, payload);

    action
      .then(() => {
        Toast.success(state.editTx ? "Transaksi berhasil diperbarui." : "Transaksi berhasil ditambahkan.");
        Modal.close(() => {
          onSaved && onSaved();
        });
      })
      .catch((err) => {
        console.error("[TransactionModal] save error:", err);
        saveBtn.disabled = false;
        saveBtn.innerHTML = state.editTx ? "Simpan Perubahan" : "Simpan Transaksi";
        Toast.error("Gagal menyimpan transaksi. Coba lagi.");
      });
  }

  function confirmDelete(username, tx, onDeleted) {
    if (!tx) {
      Toast.error("Transaksi tidak ditemukan.");
      return Promise.resolve();
    }
    const txId = tx.id;
    return DataStore.deleteTransaction(username, txId).then(() => {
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
  }

  return { open, confirmDelete };
})();

