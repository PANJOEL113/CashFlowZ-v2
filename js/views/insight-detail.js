const InsightDetailView = (function () {
  let state = { range: "month", customStart: null, customEnd: null };
  let sort = "date_desc";
  let search = "";
  let cache = { tx: [], accounts: [], categories: { income: [], expense: [] } };

  function render(root, session, params) {
    const username = session.username;
    const kind = params.get("kind");
    const id = params.get("id");

    Promise.all([DataStore.getTransactions(username), DataStore.getAccounts(username), DataStore.getCategories(username), DataStore.getMerchants(username)])
      .then(([tx, accounts, categories, merchants]) => {
        cache = { tx, accounts, categories, username, merchants };
        const catMap = flattenCategories(categories);
        if (window.innerWidth <= 900) {
          renderMobile(root, username, kind, id, catMap);
          return;
        }
        let title, icon;
        if (kind === "account") {
          const acc = accounts.find((a) => a.id === id);
          title = acc ? acc.name : "Akun";
          icon = acc && acc.logo ? `<img src="${acc.logo}" alt="">` : `<i data-lucide="wallet"></i>`;
        } else if (kind === "merchant") {
          const idKey = String(id || "").trim().toLowerCase();
          const mer = (merchants || []).find((m) => m.id === id || String(m.name || "").trim().toLowerCase() === idKey);
          const txMatch = tx.find((t) => t.merchantId === id || resolveMerchantName(t, merchants).toLowerCase() === idKey);
          title = mer ? mer.name : (txMatch ? resolveMerchantName(txMatch, merchants) : (id || "Merchant"));
          icon = mer && mer.logo ? `<img src="${mer.logo}" alt="">` : `<i data-lucide="store"></i>`;
        } else {
          const cat = catMap[id];
          title = cat ? cat.name : "Kategori";
          icon = `<span class="emo" style="font-size:18px;">${cat ? cat.emoji : "🏷️"}</span>`;
        }

        root.innerHTML = `
          <a class="back-link" href="#/insight"><i data-lucide="arrow-left"></i> Kembali ke Insight</a>
          <div class="topbar topbar-stacked">
            <div class="topbar-title" style="display:flex;align-items:center;gap:10px;">
              <div class="account-logo" style="width:34px;height:34px;">${icon}</div>
              <div><h1 style="font-size:17px;">${escapeHtml(title)}</h1><p>Riwayat transaksi terkait</p></div>
            </div>
            <div class="topbar-actions">${renderSortFilter(sort, TX_SORT_OPTIONS, "txSort")}${renderPeriodFilter(state)}</div>
          </div>
          <div class="card mb dz-deco-host">
            ${ScrapDeco.deco("dtSearch")}
            <div class="search-box"><i data-lucide="search"></i><input type="text" class="form-control" id="detailSearch" placeholder="Cari catatan atau kategori..." value="${escapeHtml(search)}"></div>
          </div>
          ${kind === "category" ? `
          <div class="card mb dz-deco-host">
            ${ScrapDeco.deco("dtInsight")}
            <div class="section-head"><h3>Insight Kategori</h3></div>
            <div id="categoryInsightSummary"></div>
            <div id="categoryBreakdownRincian" style="margin-top:10px;"></div>
          </div>` : kind === "merchant" ? `
          <div class="card mb dz-deco-host">
            ${ScrapDeco.deco("dtInsight")}
            <div class="section-head"><h3>Insight Merchant</h3></div>
            <div id="categoryInsightSummary"></div>
            <div id="categoryBreakdownRincian" style="margin-top:10px;"></div>
          </div>
          <div class="card dz-deco-host">
            ${ScrapDeco.deco("dtList")}
            <div class="section-head"><h3>Daftar Transaksi</h3><span class="badge neutral" id="detailCountBadge">0 transaksi</span></div>
            <div class="tx-list" id="detailTxList"></div>
          </div>` : `
          <div class="card dz-deco-host">
            ${ScrapDeco.deco("dtList")}
            <div class="section-head"><h3>Daftar Transaksi</h3><span class="badge neutral" id="detailCountBadge">0 transaksi</span></div>
            <div class="tx-list" id="detailTxList"></div>
          </div>`}`;

        wirePeriodFilter(root, state, () => renderList(kind, id));
        wireSortFilter(root, (s) => { sort = s; renderList(kind, id); }, "txSort", TX_SORT_OPTIONS);
        const searchInput = document.getElementById("detailSearch");
        if (searchInput) {
          const onDetailSearch = typeof debounce === "function"
            ? debounce((val) => { search = val; renderList(kind, id); }, 150)
            : (val) => { search = val; renderList(kind, id); };
          searchInput.addEventListener("input", (e) => onDetailSearch(e.target.value.trim().toLowerCase()));
        }
        refreshIcons();
        renderList(kind, id);
      }).catch((err) => {
        console.error("[InsightDetail] load error:", err);
        Toast.error("Gagal memuat data detail.");
      });
  }

  function renderMobile(root, username, kind, id, catMap) {
    const accounts = cache.accounts || [];
    const merchants = cache.merchants || [];
    let title = "Rincian";
    let eyebrow = "RINCIAN";
    let entityHtml = `<span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">pie_chart</span>`;

    if (kind === "account") {
      const acc = accounts.find((a) => a.id === id);
      title = acc ? acc.name : "Akun";
      eyebrow = "RINCIAN AKUN";
      entityHtml = acc ? accountLogoMarkup(acc, 24) : `<span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">account_balance_wallet</span>`;
    } else if (kind === "merchant") {
      const idKey = String(id || "").trim().toLowerCase();
      const mer = merchants.find((m) => m.id === id || String(m.name || "").trim().toLowerCase() === idKey);
      const txMatch = (cache.tx || []).find((t) => t.merchantId === id || resolveMerchantName(t, merchants).toLowerCase() === idKey);
      title = mer ? mer.name : (txMatch ? resolveMerchantName(txMatch, merchants) : (id || "Merchant"));
      eyebrow = "RINCIAN MERCHANT";
      entityHtml = mer && mer.logo
        ? `<img src="${escapeHtml(mer.logo)}" alt="${escapeHtml(title)}">`
        : `<span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">storefront</span>`;
    } else {
      const cat = catMap[id];
      title = cat ? cat.name : "Kategori";
      eyebrow = "RINCIAN KATEGORI";
      entityHtml = `<span>${escapeHtml((cat && cat.emoji) || "🏷️")}</span>`;
    }

    const periodOptsHtml = PERIOD_OPTS.map(([k, l]) => `<option value="${k}" ${state.range === k ? "selected" : ""}>${escapeHtml(l)}</option>`).join("");
    const sortOptsHtml = TX_SORT_OPTIONS.map(([k, l]) => `<option value="${k}" ${sort === k ? "selected" : ""}>${escapeHtml(l)}</option>`).join("");

    root.innerHTML = `
      <div class="cfm-page" style="gap:16px;">
        <a href="#/insight" class="cfm-detail-back">
          <span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">chevron_left</span>
          <span>Kembali ke Evaluasi</span>
        </a>

        <div class="cfm-detail-hero">
          <div style="min-width:0;">
            <span class="cfm-mono-label">${eyebrow}</span>
            <h1 class="cfm-greeting" style="font-size:26px;line-height:32px;margin-top:2px;">${escapeHtml(title)}.</h1>
          </div>
          <div class="cfm-detail-entity">${entityHtml}</div>
        </div>

        <section class="cfm-tx-controls">
          <div class="cfm-search-wrap">
            <span class="material-symbols-outlined cfm-search-ico" aria-hidden="true">search</span>
            <input type="text" class="cfm-search-input" id="detailSearch" placeholder="Cari catatan atau kategori..." value="${escapeHtml(search)}">
          </div>
          <div class="cfm-filter-grid">
            <select class="cfm-select" id="detailPeriodSel" aria-label="Filter periode">${periodOptsHtml}</select>
            <select class="cfm-select" id="detailSortSel" aria-label="Urutkan transaksi">${sortOptsHtml}</select>
          </div>
          <div id="detailCustomRow" style="display:${state.range === "custom" ? "grid" : "none"};grid-template-columns:1fr 1fr;gap:8px;">
            <input type="date" id="detailCustomStart" class="cfm-search-input" style="padding:8px 10px;font-size:12px;" value="${escapeHtml(state.customStart || "")}">
            <input type="date" id="detailCustomEnd" class="cfm-search-input" style="padding:8px 10px;font-size:12px;" value="${escapeHtml(state.customEnd || "")}">
          </div>
        </section>

        <div id="cfmDetailContent" style="display:flex;flex-direction:column;gap:14px;"></div>
      </div>`;

    const periodSel = document.getElementById("detailPeriodSel");
    const sortSel = document.getElementById("detailSortSel");
    const customRow = document.getElementById("detailCustomRow");
    const customStart = document.getElementById("detailCustomStart");
    const customEnd = document.getElementById("detailCustomEnd");
    const searchInput = document.getElementById("detailSearch");

    if (typeof CFSelect !== "undefined") {
      CFSelect.enhance(periodSel);
      CFSelect.enhance(sortSel);
    }

    periodSel.addEventListener("change", () => {
      state.range = periodSel.value;
      if (customRow) customRow.style.display = state.range === "custom" ? "grid" : "none";
      renderMobileContent(kind, id, catMap);
    });
    if (customStart) customStart.addEventListener("change", () => { state.customStart = customStart.value; renderMobileContent(kind, id, catMap); });
    if (customEnd) customEnd.addEventListener("change", () => { state.customEnd = customEnd.value; renderMobileContent(kind, id, catMap); });
    sortSel.addEventListener("change", () => { sort = sortSel.value; renderMobileContent(kind, id, catMap); });
    const onMobDetailSearch = typeof debounce === "function"
      ? debounce((val) => { search = val; renderMobileContent(kind, id, catMap); }, 150)
      : (val) => { search = val; renderMobileContent(kind, id, catMap); };
    searchInput.addEventListener("input", () => onMobDetailSearch(searchInput.value.trim().toLowerCase()));

    renderMobileContent(kind, id, catMap);
  }

  function renderMobileContent(kind, id, catMap) {
    const contentEl = document.getElementById("cfmDetailContent");
    if (!contentEl) return;
    const accountsById = {};
    (cache.accounts || []).forEach((a) => { accountsById[a.id] = a; });
    const base = baseFilteredList(kind, id, catMap);
    const list = sortDetailTxs(base, catMap);

    if (list.length === 0) {
      contentEl.innerHTML = `<div class="cfm-inz-card"><p class="cfm-subbox-note" style="text-align:center;margin:8px 0;">Tidak ada transaksi yang cocok dengan filter ini.</p></div>`;
      return;
    }

    const total = list.reduce((s, t) => s + t.amount, 0);
    const inc = list.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const exp = list.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

    const buildTxCards = (txs) => txs.map((t) => {
      const cat = t.type === "transfer" ? { name: getTxTitle(t, catMap) || "Transfer" } : resolveCategory(t, catMap);
      const acc = accountsById[t.accountId];
      const sign = t.type === "income" ? "+" : (t.type === "transfer" ? "" : "-");
      const color = t.type === "income" ? "var(--cf-sage-ink)" : (t.type === "transfer" ? "var(--cf-ink)" : "var(--cf-accent-ink)");
      return `
        <button type="button" class="cfm-acc-row cfm-detail-tx" data-tx-id="${escapeHtml(t.id)}" style="width:100%;text-align:left;">
          <div style="min-width:0;flex:1;">
            <span style="font-size:13.5px;font-weight:600;color:var(--cf-ink);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(formatTxDisplayLabel(t, cat.name))}</span>
            <span style="font-size:11px;color:var(--cf-muted);display:block;margin-top:2px;">${formatDateID(t.date)}${acc ? ` · ${escapeHtml(acc.name)}` : ""}</span>
          </div>
          <span style="font-family:var(--cf-font-display);font-size:15px;font-weight:600;color:${color};font-variant-numeric:tabular-nums;white-space:nowrap;">${sign}${formatRupiah(t.amount)}</span>
        </button>`;
    }).join("");

    const wireMobileTxClicks = (wrap) => {
      wrap.querySelectorAll(".cfm-detail-tx").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tx = list.find((x) => x.id === btn.dataset.txId);
          if (!tx) return;
          if (typeof TxDetailModal !== "undefined" && typeof TxDetailModal.open === "function") {
            TxDetailModal.open(tx, cache.username, cache.accounts, cache.categories);
          } else if (typeof TxModal !== "undefined" && typeof TxModal.open === "function") {
            TxModal.open(cache.username, { editTx: tx });
          }
        });
      });
    };

    if (kind === "category") {
      const groups = {};
      list.forEach((t) => {
        const key = t.subcategoryName || "Tanpa Subkategori";
        if (!groups[key]) groups[key] = { name: key, count: 0, total: 0, txs: [] };
        groups[key].count += 1;
        groups[key].total += t.amount;
        groups[key].txs.push(t);
      });
      const arr = Object.values(groups).sort((a, b) => b.total - a.total);
      contentEl.innerHTML = `
        <section class="cfm-inz-card">
          <span class="cfm-mono-label">RINGKASAN KATEGORI</span>
          <p class="cfm-inz-big-val" style="margin:4px 0 2px;">${formatRupiah(total)}</p>
          <span class="cfm-subbox-note">${list.length} transaksi · ${arr.length} subkategori</span>
        </section>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${arr.map((g, idx) => `
            <div class="cfm-detail-acc ${idx === 0 ? "is-open" : ""}">
              <button type="button" class="cfm-detail-acc-head">
                <div style="min-width:0;">
                  <span style="font-size:14px;font-weight:600;color:var(--cf-ink);display:block;">${escapeHtml(g.name)}</span>
                  <span style="font-size:11px;color:var(--cf-muted);font-variant-numeric:tabular-nums;">${g.count} transaksi · ${formatRupiah(g.total)}</span>
                </div>
                <span class="material-symbols-outlined cfm-detail-chev" style="font-size:20px;" aria-hidden="true">expand_more</span>
              </button>
              <div class="cfm-detail-acc-body">
                <div class="cfm-acc-box" style="margin-top:8px;">${buildTxCards(g.txs)}</div>
              </div>
            </div>`).join("")}
        </div>`;
      contentEl.querySelectorAll(".cfm-detail-acc-head").forEach((hd) => {
        hd.addEventListener("click", () => {
          hd.closest(".cfm-detail-acc").classList.toggle("is-open");
        });
      });
      wireMobileTxClicks(contentEl);
      return;
    }

    const maxTx = list.reduce((m, t) => (t.amount > m ? t.amount : m), 0);
    const avgTx = Math.round(total / list.length);
    contentEl.innerHTML = `
      <section class="cfm-inz-card">
        <div class="cfm-detail-stats">
          <div class="cfm-detail-stat">
            <span class="cfm-mono-label">PEMASUKAN</span>
            <span class="cfm-detail-stat-val" style="color:var(--cf-sage-ink);">+${formatRupiah(inc)}</span>
          </div>
          <div class="cfm-detail-stat">
            <span class="cfm-mono-label">PENGELUARAN</span>
            <span class="cfm-detail-stat-val" style="color:var(--cf-accent-ink);">-${formatRupiah(exp)}</span>
          </div>
          ${kind === "merchant" ? `
          <div class="cfm-detail-stat">
            <span class="cfm-mono-label">TERTINGGI</span>
            <span class="cfm-detail-stat-val">${formatRupiah(maxTx)}</span>
          </div>
          <div class="cfm-detail-stat">
            <span class="cfm-mono-label">RATA-RATA</span>
            <span class="cfm-detail-stat-val">${formatRupiah(avgTx)}</span>
          </div>` : ""}
        </div>
      </section>
      <section class="cfm-inz-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <span class="cfm-mono-label">DAFTAR TRANSAKSI</span>
          <span class="cfm-mono-label">${list.length} item</span>
        </div>
        <div class="cfm-acc-box">${buildTxCards(list)}</div>
      </section>`;
    wireMobileTxClicks(contentEl);
  }

  // Period filter + entity filter (account/category) + search are applied
  // once here; the raw transaction list and the category "Rincian" insight
  // both read from this same `base` array so they can never disagree.
  function baseFilteredList(kind, id, catMap) {
    let list = cache.tx.filter((t) => isWithinRange(t.date, state.range, state.customStart, state.customEnd));
    if (kind === "account") {
      list = list.filter((t) => t.accountId === id || t.fromAccountId === id || t.toAccountId === id);
    } else if (kind === "merchant") {
      const idKey = String(id || "").trim().toLowerCase();
      list = list.filter((t) => t.merchantId === id || resolveMerchantName(t, cache.merchants).toLowerCase() === idKey);
    } else {
      list = list.filter((t) => t.categoryId === id);
    }
    if (search) {
      list = list.filter((t) => buildSearchHaystack(t, catMap).includes(search));
    }
    return list;
  }

  function sortDetailTxs(list, catMap) {
    const sorted = list.slice();
    switch (sort) {
      case "date_asc": sorted.sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || "").localeCompare(b.createdAt || "")); break;
      case "amount_desc": sorted.sort((a, b) => b.amount - a.amount); break;
      case "amount_asc": sorted.sort((a, b) => a.amount - b.amount); break;
      case "name_asc": sorted.sort((a, b) => getTxTitle(a, catMap).localeCompare(getTxTitle(b, catMap), "id")); break;
      case "name_desc": sorted.sort((a, b) => getTxTitle(b, catMap).localeCompare(getTxTitle(a, catMap), "id")); break;
      case "date_desc":
      default: sorted.sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || ""));
    }
    return sorted;
  }

  function renderCategoryInsight(base, id, catMap, accountsById) {
    const summaryEl = document.getElementById("categoryInsightSummary");
    const listEl = document.getElementById("categoryBreakdownRincian");
    if (!summaryEl || !listEl) return;
    const cat = catMap[id];
    if (base.length === 0) {
      summaryEl.innerHTML = `<p class="muted-note">Tidak ada transaksi untuk filter ini.</p>`;
      listEl.innerHTML = "";
      return;
    }
    const orderedBase = sortDetailTxs(base, catMap);
    const total = orderedBase.reduce((sum, t) => sum + t.amount, 0);
    const label = cat ? `${cat.emoji} ${cat.name}` : "Kategori";

    // Main category accordion — click to expand all transactions
    summaryEl.innerHTML = `
      <div class="acc-item" id="mainCatAcc">
        <button class="acc-header" type="button">
          <div class="acc-header-info">
            <strong>${escapeHtml(label)}</strong>
            <span>Total ${formatRupiah(total)} · ${orderedBase.length} Transaksi</span>
          </div>
          <i data-lucide="chevron-down" class="acc-chev"></i>
        </button>
        <div class="acc-body">
          <div class="tx-list">${orderedBase.map((t) => txRowHtml(t, catMap, accountsById)).join("")}</div>
        </div>
      </div>`;

    summaryEl.querySelector(".acc-header").addEventListener("click", () => {
      summaryEl.querySelector(".acc-item").classList.toggle("open");
    });

    const groups = {};
    orderedBase.forEach((t) => {
      const key = t.subcategoryName || "Tanpa Subkategori";
      if (!groups[key]) groups[key] = { name: key, count: 0, total: 0, txs: [] };
      groups[key].count += 1;
      groups[key].total += t.amount;
      groups[key].txs.push(t);
    });

    const arr = Object.values(groups).sort((a, b) => b.count - a.count);
    if (arr.length === 0) { listEl.innerHTML = ""; refreshIcons(); return; }

    // Sub-category accordions — one open at a time
    listEl.innerHTML = arr.map((g, i) => `
      <div class="acc-item">
        <button class="acc-header" type="button">
          <div class="acc-header-info">
            <strong>${i + 1}. ${escapeHtml(g.name)}</strong>
            <span>${g.count} transaksi · ${formatRupiah(g.total)}</span>
          </div>
          <i data-lucide="chevron-down" class="acc-chev"></i>
        </button>
        <div class="acc-body">
          <div class="tx-list">${g.txs.map((t) => txRowHtml(t, catMap, accountsById)).join("")}</div>
        </div>
      </div>`).join("");

    listEl.querySelectorAll(".acc-item").forEach((item) => {
      item.querySelector(".acc-header").addEventListener("click", () => {
        const isOpen = item.classList.contains("open");
        listEl.querySelectorAll(".acc-item").forEach((i) => i.classList.remove("open"));
        if (!isOpen) item.classList.add("open");
      });
    });

    wireTxRowActions(summaryEl, cache.username, cache.accounts, cache.categories);
    wireTxRowActions(listEl, cache.username, cache.accounts, cache.categories);
    refreshIcons();
  }

  function renderMerchantInsight(base, id, catMap, accountsById) {
    const merchants = cache.merchants || [];
    const idKey = String(id || "").trim().toLowerCase();
    const merchant = merchants.find((m) => m.id === id || String(m.name || "").trim().toLowerCase() === idKey);
    const summaryEl = document.getElementById("categoryInsightSummary");
    const listEl = document.getElementById("categoryBreakdownRincian");
    if (!summaryEl || !listEl) return;
    if (base.length === 0) {
      summaryEl.innerHTML = `<p class="muted-note">Tidak ada transaksi untuk filter ini.</p>`;
      listEl.innerHTML = "";
      return;
    }

    const total = base.reduce((sum, t) => sum + t.amount, 0);
    const income = base.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
    const expense = base.filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
    const maxTx = base.reduce((max, t) => (t.amount > max ? t.amount : max), 0);
    const avg = Math.round(total / base.length);
    const firstDate = base.length ? base.reduce((earliest, t) => (t.date < earliest ? t.date : earliest), base[0].date) : "";
    const lastTx = base.length ? base.reduce((latest, t) => (t.date > latest ? t.date : latest), base[0].date) : "";

    const logo = merchant && merchant.logo
      ? `<div class="account-logo" style="width:48px;height:48px;"><img src="${merchant.logo}" alt="${escapeHtml(merchant.name || "")}" loading="lazy"></div>`
      : `<div class="account-logo" style="width:48px;height:48px;"><i data-lucide="store" style="width:22px;height:22px;"></i></div>`;

    summaryEl.innerHTML = `
      <div class="cat-acc-info">
        ${logo}
        <div class="cat-acc-bal">${formatRupiah(total)}</div>
        <div class="cat-acc-sub">${base.length} transaksi</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px;">
        <div style="padding:10px;border-radius:var(--radius-sm);background:var(--bg);text-align:center;">
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Pemasukan</div>
          <div style="font-size:13px;font-weight:700;color:#22C55E;margin-top:4px;">${formatRupiah(income)}</div>
        </div>
        <div style="padding:10px;border-radius:var(--radius-sm);background:var(--bg);text-align:center;">
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Pengeluaran</div>
          <div style="font-size:13px;font-weight:700;color:#EF4444;margin-top:4px;">${formatRupiah(expense)}</div>
        </div>
        <div style="padding:10px;border-radius:var(--radius-sm);background:var(--bg);text-align:center;">
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Tertinggi</div>
          <div style="font-size:13px;font-weight:700;color:var(--text-primary);margin-top:4px;font-family:var(--font-mono);">${formatRupiah(maxTx)}</div>
        </div>
        <div style="padding:10px;border-radius:var(--radius-sm);background:var(--bg);text-align:center;">
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Rata-rata</div>
          <div style="font-size:13px;font-weight:700;color:var(--text-primary);margin-top:4px;font-family:var(--font-mono);">${formatRupiah(avg)}</div>
        </div>
      </div>
      <div style="margin-top:12px;font-size:11px;color:var(--text-muted);">
        <div>Pertama: ${firstDate ? formatDateID(firstDate) : "—"}</div>
        <div>Terakhir: ${lastTx ? formatDateID(lastTx) : "—"}</div>
      </div>`;
    refreshIcons();
    listEl.innerHTML = "";
  }

  function renderList(kind, id) {
    const catMap = flattenCategories(cache.categories);
    const accountsById = {}; cache.accounts.forEach((a) => (accountsById[a.id] = a));

    const base = baseFilteredList(kind, id, catMap);

    // Category kind: all output goes through accordion — no separate list
    if (kind === "category") {
      renderCategoryInsight(base, id, catMap, accountsById);
      return;
    }

    // Merchant kind: show merchant insight + transaction list
    if (kind === "merchant") {
      renderMerchantInsight(base, id, catMap, accountsById);
      renderTxList(base, kind, id, catMap, accountsById);
      return;
    }

    // Account kind: show sortable transaction list
    renderTxList(base, kind, id, catMap, accountsById);
  }

  function renderTxList(base, kind, id, catMap, accountsById) {
    const list = sortDetailTxs(base, catMap);

    const countBadge = document.getElementById("detailCountBadge");
    if (countBadge) countBadge.textContent = `${list.length} transaksi`;
    const container = document.getElementById("detailTxList");
    if (!container) return;
    if (list.length === 0) {
      container.innerHTML = emptyStateHtml("search-x", "Tidak ada transaksi.", "Tidak ada transaksi yang cocok dengan pencarian atau filter ini.");
      refreshIcons(); return;
    }
    container.innerHTML = list.map((t) => txRowHtml(t, catMap, accountsById)).join("");
    refreshIcons();
    wireTxRowActions(container, cache.username, cache.accounts, cache.categories);
  }

  return { render };
})();

