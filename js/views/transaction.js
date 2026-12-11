const TransactionView = (function () {
  let state = { range: "month", customStart: null, customEnd: null };
  let filters = { type: "all", account: "all", category: "all", search: "", sort: "date_desc" };
  let cache = { tx: [], accounts: [], categories: { income: [], expense: [] } };
  let currentPage = 1;
  const PAGE_SIZE = 20;

  function scrollListToTop() {
    const scroller = document.getElementById("viewRoot");
    if (scroller) scroller.scrollTo({ top: 0, behavior: "smooth" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function render(root, session) {
    _lastRenderKey = "";
    const username = session.username;
    root.innerHTML = `
      <div class="txdz">
      <div class="topbar topbar-stacked">
        <div class="topbar-title"><h1>Transaksi</h1><p>Riwayat pemasukan, pengeluaran &amp; transfer</p></div>
        <div class="topbar-actions">
          ${renderSortFilter(filters.sort, TX_SORT_OPTIONS, "txSort")}
          ${renderPeriodFilter(state)}
          <button class="btn btn-primary hide-mobile" id="addTxBtn" type="button"><i data-lucide="plus"></i> Tambah</button>
        </div>
      </div>
      <div class="card mb txdz-console dz-deco-host">
        ${ScrapDeco.deco("txConsole")}
        <div class="search-box txdz-search">
          <i data-lucide="search"></i>
          <input type="text" class="form-control" id="searchInput" placeholder="Cari catatan, merchant, nominal, atau kategori..." autocomplete="off">
          <kbd class="txdz-kbd" title="Fokus pencarian">⌘K</kbd>
        </div>
        <div class="txdz-filterrow">
          <div class="filter-pills" id="typeFilterPills">
            <button class="filter-pill active" data-type="all" type="button"><span>Semua</span><b id="cntAll">0</b></button>
            <button class="filter-pill" data-type="income" type="button"><span>Pemasukan</span><b id="cntIncome">0</b></button>
            <button class="filter-pill" data-type="expense" type="button"><span>Pengeluaran</span><b id="cntExpense">0</b></button>
            <button class="filter-pill" data-type="transfer" type="button"><span>Transfer</span><b id="cntTransfer">0</b></button>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group" style="margin-bottom:0;"><label>Akun</label><select class="form-control" id="accountFilterSelect"><option value="all">Semua Akun</option></select></div>
          <div class="form-group" style="margin-bottom:0;"><label>Kategori</label><select class="form-control" id="categoryFilterSelect"><option value="all">Semua Kategori</option></select></div>
        </div>
      </div>
      <div class="card txdz-ledger dz-deco-host">
        ${ScrapDeco.deco("txLedger")}
        <div class="section-head"><h3>Daftar Transaksi</h3><span class="badge neutral" id="totalCountBadge">0 transaksi</span></div>
        <div class="tx-list txdz-list" id="txListContainer"></div>
      </div>
      </div>`;

    wirePeriodFilter(root, state, () => { currentPage = 1; renderList(); });
    wireSortFilter(root, (s) => { filters.sort = s; currentPage = 1; renderList(); }, "txSort", TX_SORT_OPTIONS);
    const addBtn = document.getElementById("addTxBtn");
    const searchInput = document.getElementById("searchInput");
    if (addBtn) addBtn.addEventListener("click", () => window.openAddTransaction());
    if (searchInput) searchInput.addEventListener("input", (e) => { filters.search = e.target.value.trim().toLowerCase(); currentPage = 1; renderList(); });
    document.querySelectorAll("#typeFilterPills .filter-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        document.querySelectorAll("#typeFilterPills .filter-pill").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active"); filters.type = pill.dataset.type; currentPage = 1; renderList();
      });
    });
    const accountSelect = document.getElementById("accountFilterSelect");
    const categorySelect = document.getElementById("categoryFilterSelect");
    if (accountSelect) accountSelect.addEventListener("change", (e) => { filters.account = e.target.value; currentPage = 1; renderList(); });
    if (categorySelect) categorySelect.addEventListener("change", (e) => { filters.category = e.target.value; currentPage = 1; renderList(); });
    if (!window.__txdzKbdWired) {
      window.__txdzKbdWired = true;
      window.addEventListener("keydown", (e) => {
        if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
          const si = document.getElementById("searchInput");
          if (si) { e.preventDefault(); si.focus(); }
        }
      });
    }

    refreshIcons();
    loadAndRender(username);
  }

  function refreshList(username, skipSkeleton) {
    const container = document.getElementById("txListContainer");
    if (!skipSkeleton && container) {
      container.innerHTML = Array.from({ length: 5 }, () => `
        <div class="skeleton-row">
          <div class="skeleton skeleton-circle"></div>
          <div class="skeleton-lines">
            <div class="skeleton skeleton-line w80"></div>
            <div class="skeleton skeleton-line w50"></div>
          </div>
          <div class="skeleton skeleton-amount"></div>
        </div>`).join("");
    }
    Promise.all([DataStore.getTransactions(username), DataStore.getAccounts(username), DataStore.getCategories(username)])
      .then(([tx, accounts, categories]) => {
        cache = { tx, accounts, categories, username };
        populateFilterSelects();
        renderList();
      }).catch((err) => {
        console.error("[Transaction] load error:", err);
        Toast.error("Gagal memuat data transaksi.");
      });
  }

  function loadAndRender(username) {
    refreshList(username, false);
  }

  function populateFilterSelects() {
    const accSel = document.getElementById("accountFilterSelect");
    const preservedAcc = filters.account;
    accSel.innerHTML = `<option value="all">Semua Akun</option>` + cache.accounts.map((a) => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join("");
    accSel.value = preservedAcc;

    const catSel = document.getElementById("categoryFilterSelect");
    const preservedCat = filters.category;
    const allCats = [...(cache.categories.income || []), ...(cache.categories.expense || [])];
    catSel.innerHTML = `<option value="all">Semua Kategori</option>` + allCats.map((c) => `<option value="${c.id}">${c.emoji} ${escapeHtml(c.name)}</option>`).join("");
    catSel.value = preservedCat;
  }

  // Filter, then sort — both read from the same `cache.tx` and the same
  // catMap, so Filter + Sorting + Search + the count badge can never disagree
  // with each other or require re-deriving data separately.
  function applyFilters(list, catMap, skipType) {
    return list.filter((t) => {
      if (!isWithinRange(t.date, state.range, state.customStart, state.customEnd)) return false;
      if (!skipType && filters.type !== "all" && t.type !== filters.type) return false;
      if (filters.account !== "all") {
        const matches = t.accountId === filters.account || t.fromAccountId === filters.account || t.toAccountId === filters.account;
        if (!matches) return false;
      }
      if (filters.category !== "all" && t.categoryId !== filters.category) return false;
      if (filters.search && !buildSearchHaystack(t, catMap).includes(filters.search)) return false;
      return true;
    });
  }

  function sortTransactions(list, sortKey, catMap) {
    const sorted = list.slice();
    switch (sortKey) {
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

  let _lastRenderKey = "";
  function renderList() {
    const txStamp = cache.tx.reduce((acc, t) => acc + "|" + t.id + ":" + (t.updatedAt || "") + ":" + t.amount, "");
    const cacheKey = [
      cache.tx.length, txStamp,
      filters.type, filters.account, filters.category, filters.search, filters.sort,
      state.range, state.customStart, state.customEnd, currentPage,
    ].join("|");
    if (cacheKey === _lastRenderKey) return;
    _lastRenderKey = cacheKey;

    const catMap = flattenCategories(cache.categories);
    const accountsById = {}; cache.accounts.forEach((a) => (accountsById[a.id] = a));
    const base = applyFilters(cache.tx, catMap, true);
    const filtered = filters.type === "all" ? base : base.filter((t) => t.type === filters.type);
    const sorted = sortTransactions(filtered, filters.sort, catMap);

    const counts = { all: base.length, income: 0, expense: 0, transfer: 0 };
    base.forEach((t) => { if (counts[t.type] !== undefined) counts[t.type]++; });
    const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setText("cntAll", counts.all);
    setText("cntIncome", counts.income);
    setText("cntExpense", counts.expense);
    setText("cntTransfer", counts.transfer);

    const container = document.getElementById("txListContainer");
    const badge = document.getElementById("totalCountBadge");
    if (badge) badge.textContent = `${sorted.length} transaksi`;

    if (cache.tx.length === 0) {
      if (container) container.innerHTML = emptyStateHtml("inbox", "Belum ada transaksi.", "Tambahkan transaksi pertamamu menggunakan tombol Tambah di atas.");
      refreshIcons(); return;
    }
    if (sorted.length === 0) {
      if (container) container.innerHTML = emptyStateHtml("search-x", "Tidak ditemukan.", "Coba ubah kata kunci pencarian atau filter yang digunakan.");
      refreshIcons(); return;
    }
    const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    const paged = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
    const showPagination = sorted.length > PAGE_SIZE;

    let html = "";
    let lastDate = null;
    paged.forEach((t) => {
      if (t.date !== lastDate) {
        lastDate = t.date;
        const dayCount = paged.filter((x) => x.date === t.date).length;
        html += `<div class="txdz-date"><span class="txdz-date-stamp"><i data-lucide="calendar-days"></i>${escapeHtml(formatDateID(t.date))}<em>• ${dayCount} item</em></span><span class="txdz-date-line" aria-hidden="true"></span></div>`;
      }
      html += txRowHtml(t, catMap, accountsById);
    });

    if (showPagination) {
      const from = (currentPage - 1) * PAGE_SIZE + 1;
      const to = Math.min(currentPage * PAGE_SIZE, sorted.length);
      html += `
      <div class="pagination">
        <span class="pagination-info">Menampilkan <b>${from}–${to}</b> dari <b>${sorted.length}</b></span>
        <div class="pagination-btns">
          <button class="page-btn" id="pgPrev" ${currentPage === 1 ? "disabled" : ""}>‹ Prev</button>
          ${pageWindow(currentPage, totalPages).map((p) => `<button class="page-btn${p === currentPage ? " cur" : ""}" data-page="${p}"${p === currentPage ? " disabled" : ""}>${p}</button>`).join("")}
          <button class="page-btn" id="pgNext" ${currentPage === totalPages ? "disabled" : ""}>Next ›</button>
        </div>
      </div>`;
    }
    if (container) container.innerHTML = html;
    refreshIcons();
    if (container) wireTxRowActions(container, cache.username, cache.accounts, cache.categories);
    if (showPagination && container) {
      const prev = document.getElementById("pgPrev");
      const next = document.getElementById("pgNext");
      if (prev) prev.addEventListener("click", () => { currentPage--; renderList(); scrollListToTop(); });
      if (next) next.addEventListener("click", () => { currentPage++; renderList(); scrollListToTop(); });
      container.querySelectorAll("[data-page]").forEach((btn) => {
        btn.addEventListener("click", () => { currentPage = Number(btn.dataset.page); renderList(); scrollListToTop(); });
      });
    }
  }

  function pageWindow(cur, total) {
    let start = Math.max(1, Math.min(cur - 2, total - 4));
    const end = Math.min(total, start + 4);
    start = Math.max(1, end - 4);
    const arr = [];
    for (let p = start; p <= end; p++) arr.push(p);
    return arr;
  }

  return { render };
})();

