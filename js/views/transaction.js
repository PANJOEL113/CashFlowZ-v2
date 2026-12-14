const TransactionView = (function () {
  let state = { range: "month", customStart: null, customEnd: null };
  let filters = { type: "all", account: "all", category: "all", search: "", sort: "date_desc" };
  let cache = { tx: [], accounts: [], categories: { income: [], expense: [] } };
  let currentPage = 1;
  let selectedTxId = null;
  const PAGE_SIZE = 20;

  function scrollListToTop() {
    const scroller = document.getElementById("viewRoot");
    if (scroller) scroller.scrollTo({ top: 0, behavior: "smooth" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const SHORT_MONTHS = ["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGU", "SEP", "OKT", "NOV", "DES"];

  function isMobileLayout() {
    return window.innerWidth <= 900;
  }

  function formatRupiahSpaced(amount) {
    const n = Math.round(Number(amount) || 0);
    const sign = n < 0 ? "-" : "";
    return sign + "Rp " + Math.abs(n).toLocaleString("id-ID");
  }

  function formatShortDateUpper(isoStr) {
    if (!isoStr) return "";
    const parts = String(isoStr).split("-");
    if (parts.length !== 3) return isoStr;
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${parts[2]} ${SHORT_MONTHS[mIdx] || parts[1]}`;
  }

  function formatTxTime(createdAt) {
    if (!createdAt) return "";
    const d = new Date(createdAt);
    if (isNaN(d.getTime())) return "";
    return String(d.getHours()).padStart(2, "0") + "." + String(d.getMinutes()).padStart(2, "0");
  }

  function render(root, session) {
    _lastRenderKey = "";
    const username = session.username;
    if (isMobileLayout()) {
      renderMobile(root, username);
      return;
    }
    root.innerHTML = `
      <div class="cft-page">
        <header class="cfd-header">
          <div class="cfd-header-left">
            <p class="cfd-eyebrow">
              <span class="cfd-eyebrow-brand">CFLOWZ</span> · <span id="txCountHeader">0 TRANSAKSI</span>
            </p>
            <h1 class="cfd-greeting">Catatan <em>Transaksi.</em></h1>
          </div>

          <div id="typeFilterPills" class="cft-type-tabs" role="tablist" aria-label="Filter tipe transaksi">
            <button data-type="all" type="button" class="cft-type-btn ${filters.type === "all" ? "is-active" : ""}">
              <span>Semua</span>
              <span class="cft-type-cnt" id="cntAll">0</span>
            </button>
            <button data-type="income" type="button" class="cft-type-btn ${filters.type === "income" ? "is-active" : ""}">
              <span>Pemasukan</span>
              <span class="cft-type-cnt" id="cntIncome">0</span>
            </button>
            <button data-type="expense" type="button" class="cft-type-btn ${filters.type === "expense" ? "is-active" : ""}">
              <span>Pengeluaran</span>
              <span class="cft-type-cnt" id="cntExpense">0</span>
            </button>
            <button data-type="transfer" type="button" class="cft-type-btn ${filters.type === "transfer" ? "is-active" : ""}">
              <span>Transfer</span>
              <span class="cft-type-cnt" id="cntTransfer">0</span>
            </button>
          </div>
        </header>

        <section class="cft-filter-bar" aria-label="Pencarian dan filter transaksi">
          <div class="cft-search-col">
            <span class="material-symbols-outlined cft-search-icon" aria-hidden="true">search</span>
            <input id="searchInput" type="search" placeholder="Cari kategori, catatan, atau akun..." autocomplete="off" class="cft-search-input" value="${escapeHtml(filters.search)}">
          </div>

          <div class="cft-select-col">
            <select id="txSortSelect" aria-label="Urutkan" class="cft-select">
              ${TX_SORT_OPTIONS.map(([val, lbl]) => `<option value="${val}" ${filters.sort === val ? "selected" : ""}>${escapeHtml(lbl)}</option>`).join("")}
            </select>
            <span class="material-symbols-outlined cft-select-chev" aria-hidden="true">expand_more</span>
          </div>

          <div class="cft-select-col">
            <select id="txPeriodSelect" aria-label="Periode" class="cft-select">
              <option value="today" ${state.range === "today" ? "selected" : ""}>Hari Ini</option>
              <option value="week" ${state.range === "week" ? "selected" : ""}>Minggu Ini</option>
              <option value="month" ${state.range === "month" ? "selected" : ""}>Bulan Ini</option>
              <option value="year" ${state.range === "year" ? "selected" : ""}>Tahun Ini</option>
              <option value="all" ${state.range === "all" ? "selected" : ""}>Semua Waktu</option>
            </select>
            <span class="material-symbols-outlined cft-select-chev" aria-hidden="true">expand_more</span>
          </div>

          <div class="cft-select-col">
            <select id="accountFilterSelect" aria-label="Filter Akun" class="cft-select">
              <option value="all">Semua Akun</option>
            </select>
            <span class="material-symbols-outlined cft-select-chev" aria-hidden="true">expand_more</span>
          </div>

          <div class="cft-select-col">
            <select id="categoryFilterSelect" aria-label="Filter Kategori" class="cft-select">
              <option value="all">Semua Kategori</option>
            </select>
            <span class="material-symbols-outlined cft-select-chev" aria-hidden="true">expand_more</span>
          </div>
        </section>

        <div class="cft-split">
          <section class="cft-table-card">
            <table class="cft-table">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Kategori</th>
                  <th>Akun</th>
                  <th>Nominal</th>
                </tr>
              </thead>
              <tbody id="txListContainer" class="cft-tbody">
                <tr><td colspan="4" style="padding:32px;text-align:center;color:var(--cf-muted);font-size:13px;">Memuat transaksi...</td></tr>
              </tbody>
            </table>
            <div id="cftPagination"></div>
          </section>

          <aside class="cft-detail-panel" id="cftDetailPanel" aria-label="Detail Transaksi">
            <div class="cft-det-head">
              <div class="cft-det-title-wrap">
                <span class="cft-det-dot"></span>
                <span class="cfd-mono-label">DETAIL TRANSAKSI</span>
              </div>
              <span class="cft-det-id">—</span>
            </div>
            <p style="margin:24px 0;text-align:center;font-size:13px;color:var(--cf-muted);">Pilih salah satu transaksi di tabel untuk melihat detailnya.</p>
          </aside>
        </div>
      </div>`;

    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
      const onSearch = typeof debounce === "function"
        ? debounce((val) => { filters.search = val; currentPage = 1; renderList(); }, 150)
        : (val) => { filters.search = val; currentPage = 1; renderList(); };
      searchInput.addEventListener("input", (e) => onSearch(e.target.value.trim().toLowerCase()));
    }
    document.querySelectorAll("#typeFilterPills .cft-type-btn").forEach((pill) => {
      pill.addEventListener("click", () => {
        document.querySelectorAll("#typeFilterPills .cft-type-btn").forEach((p) => p.classList.remove("is-active"));
        pill.classList.add("is-active");
        filters.type = pill.dataset.type;
        currentPage = 1;
        renderList();
      });
    });
    const sortSel = document.getElementById("txSortSelect");
    const periodSel = document.getElementById("txPeriodSelect");
    const accountSelect = document.getElementById("accountFilterSelect");
    const categorySelect = document.getElementById("categoryFilterSelect");
    if (sortSel) sortSel.addEventListener("change", (e) => { filters.sort = e.target.value; currentPage = 1; renderList(); });
    if (periodSel) periodSel.addEventListener("change", (e) => { state.range = e.target.value; currentPage = 1; renderList(); });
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

    loadAndRender(username);
  }

  function renderMobile(root, username) {
    root.innerHTML = `
      <div class="cfm-tx-page">
        <header class="cfm-header">
          <div class="cfm-header-left">
            <p class="cfm-eyebrow">
              <span class="cfm-eyebrow-brand">CFLOWZ</span> · <span id="txCountHeader">0 TRANSAKSI</span>
            </p>
            <h1 class="cfm-greeting">Catatan <em>Transaksi.</em></h1>
          </div>
          <button type="button" id="open-drawer-btn" aria-label="Buka Panel Profil" class="cfm-avatar-btn">
            <span class="cfm-avatar-circle" id="cfmTxAvatarCircle">U</span>
          </button>
        </header>

        <section class="cfm-tx-filter-card">
          <div class="cfm-search-wrap">
            <span class="material-symbols-outlined cfm-search-icon" aria-hidden="true">search</span>
            <input id="searchInput" type="search" placeholder="Cari transaksi" autocomplete="off" class="cfm-search-input" value="${escapeHtml(filters.search)}">
          </div>

          <div id="typeFilterPills" class="cfm-seg-4">
            <button data-type="all" type="button" class="cfm-seg-btn ${filters.type === "all" ? "is-active" : ""}">
              <span class="cfm-seg-label">Semua</span>
              <span class="cfm-seg-cnt" id="cntAll">0</span>
            </button>
            <button data-type="income" type="button" class="cfm-seg-btn ${filters.type === "income" ? "is-active" : ""}">
              <span class="cfm-seg-label">Pemasukan</span>
              <span class="cfm-seg-cnt" id="cntIncome">0</span>
            </button>
            <button data-type="expense" type="button" class="cfm-seg-btn ${filters.type === "expense" ? "is-active" : ""}">
              <span class="cfm-seg-label">Pengeluaran</span>
              <span class="cfm-seg-cnt" id="cntExpense">0</span>
            </button>
            <button data-type="transfer" type="button" class="cfm-seg-btn ${filters.type === "transfer" ? "is-active" : ""}">
              <span class="cfm-seg-label">Transfer</span>
              <span class="cfm-seg-cnt" id="cntTransfer">0</span>
            </button>
          </div>

          <div class="cfm-filter-grid">
            <div class="cfm-select-wrap">
              <select id="txSortSelect" aria-label="Urutkan transaksi" class="cfm-select">
                ${TX_SORT_OPTIONS.map(([val, lbl]) => `<option value="${val}" ${filters.sort === val ? "selected" : ""}>${escapeHtml(lbl)}</option>`).join("")}
              </select>
              <span class="material-symbols-outlined cfm-select-chev" aria-hidden="true">expand_more</span>
            </div>

            <div class="cfm-select-wrap">
              <select id="txPeriodSelect" aria-label="Rentang waktu" class="cfm-select">
                <option value="today" ${state.range === "today" ? "selected" : ""}>Hari Ini</option>
                <option value="week" ${state.range === "week" ? "selected" : ""}>Minggu Ini</option>
                <option value="month" ${state.range === "month" ? "selected" : ""}>Bulan Ini</option>
                <option value="year" ${state.range === "year" ? "selected" : ""}>Tahun Ini</option>
                <option value="all" ${state.range === "all" ? "selected" : ""}>Semua Waktu</option>
              </select>
              <span class="material-symbols-outlined cfm-select-chev" aria-hidden="true">expand_more</span>
            </div>

            <div class="cfm-select-wrap">
              <select id="accountFilterSelect" aria-label="Filter Akun" class="cfm-select">
                <option value="all">Semua Akun</option>
              </select>
              <span class="material-symbols-outlined cfm-select-chev" aria-hidden="true">expand_more</span>
            </div>

            <div class="cfm-select-wrap">
              <select id="categoryFilterSelect" aria-label="Filter Kategori" class="cfm-select">
                <option value="all">Semua Kategori</option>
              </select>
              <span class="material-symbols-outlined cfm-select-chev" aria-hidden="true">expand_more</span>
            </div>
          </div>
        </section>

        <section class="cfm-section" style="gap:16px;">
          <div id="txListContainer" class="cfm-tx-groups">${renderSkeletonRows()}</div>
        </section>
      </div>`;

    const drawerBtn = document.getElementById("open-drawer-btn");
    if (drawerBtn) {
      drawerBtn.addEventListener("click", () => {
        if (window.ProfileDrawer) window.ProfileDrawer.open();
      });
    }

    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
      const onSearch = typeof debounce === "function"
        ? debounce((val) => { filters.search = val; currentPage = 1; renderList(); }, 150)
        : (val) => { filters.search = val; currentPage = 1; renderList(); };
      searchInput.addEventListener("input", (e) => onSearch(e.target.value.trim().toLowerCase()));
    }

    document.querySelectorAll("#typeFilterPills .cfm-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#typeFilterPills .cfm-seg-btn").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        filters.type = btn.dataset.type;
        currentPage = 1;
        renderList();
      });
    });

    const sortSel = document.getElementById("txSortSelect");
    const periodSel = document.getElementById("txPeriodSelect");
    const accountSel = document.getElementById("accountFilterSelect");
    const categorySel = document.getElementById("categoryFilterSelect");
    if (sortSel) sortSel.addEventListener("change", (e) => { filters.sort = e.target.value; currentPage = 1; renderList(); });
    if (periodSel) periodSel.addEventListener("change", (e) => { state.range = e.target.value; currentPage = 1; renderList(); });
    if (accountSel) accountSel.addEventListener("change", (e) => { filters.account = e.target.value; currentPage = 1; renderList(); });
    if (categorySel) categorySel.addEventListener("change", (e) => { filters.category = e.target.value; currentPage = 1; renderList(); });

    if (window.CFSelect) CFSelect.enhanceAll(root);

    DataStore.getProfile(username).then((profile) => {
      const name = (profile && profile.name) || "User";
      const avatarEl = document.getElementById("cfmTxAvatarCircle");
      if (avatarEl) {
        if (profile && profile.photo) {
          avatarEl.innerHTML = `<img src="${escapeHtml(profile.photo)}" alt="${escapeHtml(name)}">`;
        } else {
          avatarEl.textContent = name.charAt(0).toUpperCase();
        }
      }
    }).catch(() => {});

    refreshList(username, true);
  }

  function renderSkeletonRows() {
    return Array.from({ length: 5 }, () => `
      <div class="skeleton-row">
        <div class="skeleton skeleton-circle"></div>
        <div class="skeleton-lines">
          <div class="skeleton skeleton-line w80"></div>
          <div class="skeleton skeleton-line w50"></div>
        </div>
        <div class="skeleton skeleton-amount"></div>
      </div>`).join("");
  }

  function refreshList(username, skipSkeleton) {
    const container = document.getElementById("txListContainer");
    if (!skipSkeleton && container) {
      container.innerHTML = isMobileLayout()
        ? renderSkeletonRows()
        : `<tr><td colspan="4" style="padding:28px;text-align:center;color:var(--cf-muted);font-size:13px;">Memuat transaksi...</td></tr>`;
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
    if (window.CFSelect) {
      CFSelect.sync(accSel);
      CFSelect.sync(catSel);
    }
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
    const paginationEl = document.getElementById("cftPagination");
    const badge = document.getElementById("totalCountBadge");
    if (badge) badge.textContent = `${sorted.length} transaksi`;
    const headerCnt = document.getElementById("txCountHeader");
    if (headerCnt) headerCnt.textContent = `${sorted.length} TRANSAKSI`;

    if (cache.tx.length === 0) {
      if (paginationEl) paginationEl.innerHTML = "";
      if (container) {
        container.innerHTML = isMobileLayout()
          ? `<div class="cfm-card" style="text-align:center;align-items:center;padding:28px 16px;">
              <p style="margin:0;font-family:var(--cf-font-display);font-size:20px;font-weight:600;color:var(--cf-ink);">Belum ada transaksi.</p>
              <p class="cfm-subbox-note">Tambahkan transaksi pertamamu menggunakan tombol + di bawah.</p>
            </div>`
          : `<tr><td colspan="4" style="padding:40px 20px;text-align:center;">
              <p style="margin:0 0 6px;font-family:var(--cf-font-display);font-size:20px;font-weight:600;color:var(--cf-ink);">Belum ada transaksi.</p>
              <p style="margin:0;font-size:13px;color:var(--cf-muted);">Klik Catat Baru di sidebar untuk menambahkan transaksi pertamamu.</p>
            </td></tr>`;
      }
      if (!isMobileLayout()) updateDesktopDetailPanel(null, catMap, accountsById);
      if (isMobileLayout()) refreshIcons();
      return;
    }
    if (sorted.length === 0) {
      if (paginationEl) paginationEl.innerHTML = "";
      if (container) {
        if (isMobileLayout()) {
          container.innerHTML = `
            <div class="cfm-card" style="text-align:center;align-items:center;padding:28px 16px;gap:12px;">
              <p style="margin:0;font-family:var(--cf-font-display);font-size:20px;font-weight:600;color:var(--cf-ink);">Tidak ditemukan.</p>
              <p class="cfm-subbox-note">Coba ubah kata kunci pencarian atau filter yang digunakan.</p>
              <button type="button" id="cfmResetTxFilters" class="cfm-pg-btn" style="background:var(--cf-accent);border-color:var(--cf-ink);color:#1F201D;padding:8px 16px;">Reset Filter</button>
            </div>`;
          const resetBtn = document.getElementById("cfmResetTxFilters");
          if (resetBtn) {
            resetBtn.addEventListener("click", resetAllFilters);
          }
        } else {
          container.innerHTML = `
            <tr><td colspan="4" style="padding:40px 20px;text-align:center;">
              <p style="margin:0 0 6px;font-family:var(--cf-font-display);font-size:20px;font-weight:600;color:var(--cf-ink);">Tidak ditemukan.</p>
              <p style="margin:0 0 14px;font-size:13px;color:var(--cf-muted);">Coba ubah kata kunci pencarian atau filter yang digunakan.</p>
              <button type="button" id="cftResetTxFilters" class="cfm-pg-btn" style="background:var(--cf-accent);border-color:var(--cf-ink);color:#1F201D;padding:8px 16px;">Reset Filter</button>
            </td></tr>`;
          const resetBtn = document.getElementById("cftResetTxFilters");
          if (resetBtn) resetBtn.addEventListener("click", resetAllFilters);
        }
      }
      if (!isMobileLayout()) updateDesktopDetailPanel(null, catMap, accountsById);
      return;
    }
    const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    const paged = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
    const showPagination = sorted.length > PAGE_SIZE;

    let html = "";
    let pgHtml = "";
    if (isMobileLayout()) {
      const grouped = [];
      const byDate = {};
      paged.forEach((t) => {
        if (!byDate[t.date]) {
          byDate[t.date] = { date: t.date, items: [], net: 0 };
          grouped.push(byDate[t.date]);
        }
        byDate[t.date].items.push(t);
        if (t.type === "income") byDate[t.date].net += t.amount;
        else if (t.type === "expense") byDate[t.date].net -= t.amount;
      });
      const tints = ["is-blush", "is-butter", "is-lavender", ""];
      html = grouped.map((g) => {
        const netSign = g.net > 0 ? "+" : "";
        const netClass = g.net > 0 ? "is-pos" : (g.net === 0 ? "is-zero" : "");
        const rowsHtml = g.items.map((t, idx) => {
          const isTransfer = t.type === "transfer";
          const cat = isTransfer ? { name: "Transfer", emoji: "🔁" } : resolveCategory(t, catMap);
          const acc = accountsById[t.accountId] || accountsById[t.fromAccountId];
          const accName = acc ? acc.name : "Akun";
          const timeStr = formatTxTime(t.createdAt);
          const subNote = formatTxSubNote(t);
          const parts = [timeStr, accName, subNote].filter(Boolean);
          const sub = parts.map((p) => escapeHtml(p)).join(" · ");
          const sign = t.type === "income" ? "+" : (t.type === "expense" ? "-" : "");
          const amtClass = t.type === "income" ? "is-inc" : (t.type === "transfer" ? "is-trf" : "");
          return `
            <div class="cfm-tx-row tx-row" data-id="${escapeHtml(t.id)}">
              <div class="cfm-tx-left">
                <div class="cfm-circle-icon ${tints[idx % tints.length]}">
                  <span aria-hidden="true">${escapeHtml(cat.emoji || "💳")}</span>
                </div>
                <div style="min-width:0;">
                  <p class="cfm-tx-title">${escapeHtml(cat.name)}</p>
                  <p class="cfm-tx-sub">${sub}</p>
                </div>
              </div>
              <span class="cfm-tx-amt ${amtClass}">${sign}${formatRupiahSpaced(t.amount)}</span>
            </div>`;
        }).join("");
        return `
          <div class="cfm-tx-group">
            <div class="cfm-tx-group-head">
              <span class="cfm-tx-group-date">${formatShortDateUpper(g.date)} · ${g.items.length} CATATAN</span>
              <span class="cfm-tx-group-net ${netClass}">${netSign}${formatRupiahSpaced(g.net)}</span>
            </div>
            <div class="cfm-tx-group-rows">${rowsHtml}</div>
          </div>`;
      }).join("");

      if (showPagination) {
        const from = (currentPage - 1) * PAGE_SIZE + 1;
        const to = Math.min(currentPage * PAGE_SIZE, sorted.length);
        html += `
        <footer class="cfm-pagination">
          <p class="cfm-pg-info"><strong>${from}–${to}</strong> dari <strong>${sorted.length}</strong></p>
          <div class="cfm-pg-btns">
            <button type="button" class="cfm-pg-btn" id="pgPrev" ${currentPage === 1 ? "disabled" : ""}>‹ Prev</button>
            ${pageWindow(currentPage, totalPages).map((p) => `<button type="button" class="cfm-pg-num${p === currentPage ? " is-active" : ""}" data-page="${p}"${p === currentPage ? " disabled" : ""}>${p}</button>`).join("")}
            <button type="button" class="cfm-pg-btn" id="pgNext" ${currentPage === totalPages ? "disabled" : ""}>Next ›</button>
          </div>
        </footer>`;
      }
      if (container) {
        if (typeof animateListFlip === "function") {
          animateListFlip(container, ".cfm-tx-row[data-id]", () => { container.innerHTML = html; });
        } else {
          container.innerHTML = html;
        }
        wireTxRowActions(container, cache.username, cache.accounts, cache.categories);
      }
    } else {
      const grouped = [];
      const byDate = {};
      paged.forEach((t) => {
        if (!byDate[t.date]) {
          byDate[t.date] = { date: t.date, items: [], net: 0 };
          grouped.push(byDate[t.date]);
        }
        byDate[t.date].items.push(t);
        if (t.type === "income") byDate[t.date].net += t.amount;
        else if (t.type === "expense") byDate[t.date].net -= t.amount;
      });

      const activeTx = paged.find((t) => t.id === selectedTxId) || paged[0];
      selectedTxId = activeTx ? activeTx.id : null;

      const tints = ["is-blush", "is-butter", "is-lavender", ""];
      html = grouped.map((g) => {
        const netSign = g.net > 0 ? "+" : "";
        const netClass = g.net > 0 ? "is-pos" : (g.net === 0 ? "is-zero" : "");
        const yearStr = String(g.date || "").slice(0, 4);
        const rowsHtml = g.items.map((t, idx) => {
          const isTransfer = t.type === "transfer";
          const cat = isTransfer ? { name: "Transfer", emoji: "🔁" } : resolveCategory(t, catMap);
          const acc = accountsById[t.accountId] || accountsById[t.fromAccountId];
          const accName = acc ? acc.name : "Akun";
          const timeStr = formatTxTime(t.createdAt) || "—";
          const noteStr = formatTxSubNote(t);
          const sign = t.type === "income" ? "+" : (t.type === "expense" ? "-" : "");
          const amtClass = t.type === "income" ? "is-inc" : (t.type === "transfer" ? "is-trf" : "");
          const selectedCls = t.id === selectedTxId ? " is-selected" : "";
          const tlPos = g.items.length > 1
            ? (idx === 0 ? "is-top" : (idx === g.items.length - 1 ? "is-bot" : "is-mid"))
            : "";
          const tlLine = tlPos ? `<span aria-hidden="true" class="cft-tl-line ${tlPos}"></span>` : "";
          return `
            <tr data-id="${escapeHtml(t.id)}" class="cft-tx-row${selectedCls}">
              <td class="cft-cell-date">
                ${tlLine}
                <div class="cft-tl-wrap">
                  <span class="cft-tl-dot ${amtClass}"></span>
                  <span>${escapeHtml(timeStr)}</span>
                </div>
              </td>
              <td>
                <div class="cft-cell-cat">
                  <span class="cfd-circle-icon ${tints[idx % tints.length]}"><span aria-hidden="true">${escapeHtml(cat.emoji || "💳")}</span></span>
                  <span class="cft-cell-cat-name">${escapeHtml(cat.name)}${noteStr ? ` <span class="cft-cell-cat-sub">· ${escapeHtml(noteStr)}</span>` : ""}</span>
                </div>
              </td>
              <td><span class="cft-acc-pill">${escapeHtml(accName)}</span></td>
              <td class="cft-cell-amt ${amtClass}">${sign}${formatRupiahSpaced(t.amount)}</td>
            </tr>`;
        }).join("");
        return `
          <tr class="cft-group-hdr">
            <td colspan="3">${formatShortDateUpper(g.date)} ${escapeHtml(yearStr)} · ${g.items.length} TRANSAKSI</td>
            <td class="cft-group-net ${netClass}">${netSign}${formatRupiahSpaced(g.net)}</td>
          </tr>
          ${rowsHtml}`;
      }).join("");

      if (showPagination) {
        const from = (currentPage - 1) * PAGE_SIZE + 1;
        const to = Math.min(currentPage * PAGE_SIZE, sorted.length);
        pgHtml = `
        <footer class="cft-pagination">
          <p class="cfm-pg-info"><strong>${from}–${to}</strong> dari <strong>${sorted.length}</strong></p>
          <div class="cfm-pg-btns">
            <button type="button" class="cfm-pg-btn" id="pgPrev" ${currentPage === 1 ? "disabled" : ""}>‹ Prev</button>
            ${pageWindow(currentPage, totalPages).map((p) => `<button type="button" class="cfm-pg-num${p === currentPage ? " is-active" : ""}" data-page="${p}"${p === currentPage ? " disabled" : ""}>${p}</button>`).join("")}
            <button type="button" class="cfm-pg-btn" id="pgNext" ${currentPage === totalPages ? "disabled" : ""}>Next ›</button>
          </div>
        </footer>`;
      }

      if (container) {
        if (typeof animateListFlip === "function") {
          animateListFlip(container, ".cft-tx-row[data-id]", () => { container.innerHTML = html; });
        } else {
          container.innerHTML = html;
        }
      }
      if (paginationEl) paginationEl.innerHTML = pgHtml;

      if (container && !container._cftDelegated) {
        container._cftDelegated = true;
        container.addEventListener("click", (e) => {
          const row = e.target.closest(".cft-tx-row[data-id]");
          if (!row) return;
          const id = row.getAttribute("data-id");
          selectedTxId = id;
          container.querySelectorAll(".cft-tx-row").forEach((r) => r.classList.toggle("is-selected", r === row));
          const liveCatMap = flattenCategories(cache.categories);
          const liveAccById = {};
          cache.accounts.forEach((a) => (liveAccById[a.id] = a));
          const tx = cache.tx.find((item) => item.id === id) || null;
          updateDesktopDetailPanel(tx, liveCatMap, liveAccById);
        });
      }

      updateDesktopDetailPanel(activeTx, catMap, accountsById);
    }

    const pgRoot = isMobileLayout() ? container : paginationEl;
    if (showPagination && pgRoot) {
      const prev = document.getElementById("pgPrev");
      const next = document.getElementById("pgNext");
      if (prev) prev.addEventListener("click", () => { currentPage--; renderList(); scrollListToTop(); });
      if (next) next.addEventListener("click", () => { currentPage++; renderList(); scrollListToTop(); });
      pgRoot.querySelectorAll("[data-page]").forEach((btn) => {
        btn.addEventListener("click", () => { currentPage = Number(btn.dataset.page); renderList(); scrollListToTop(); });
      });
    }
  }

  function resetAllFilters() {
    state.range = "month";
    filters = { type: "all", account: "all", category: "all", search: "", sort: "date_desc" };
    currentPage = 1;
    const si = document.getElementById("searchInput");
    if (si) si.value = "";
    const ss = document.getElementById("txSortSelect");
    if (ss) ss.value = "date_desc";
    const ps = document.getElementById("txPeriodSelect");
    if (ps) ps.value = "month";
    const as = document.getElementById("accountFilterSelect");
    if (as) as.value = "all";
    const cs = document.getElementById("categoryFilterSelect");
    if (cs) cs.value = "all";
    if (window.CFSelect) {
      [ss, ps, as, cs].forEach((el) => el && CFSelect.sync(el));
    }
    document.querySelectorAll("#typeFilterPills .cfm-seg-btn, #typeFilterPills .cft-type-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.type === "all");
    });
    renderList();
  }

  function updateDesktopDetailPanel(t, catMap, accountsById) {
    const panel = document.getElementById("cftDetailPanel");
    if (!panel) return;
    const prevId = panel.dataset.cfDetId || "";
    const nextId = t ? String(t.id || "") : "";
    panel.dataset.cfDetId = nextId;
    if (prevId !== nextId && nextId) {
      panel.classList.remove("is-detail-fade");
      void panel.offsetWidth;
      panel.classList.add("is-detail-fade");
    }
    if (!t) {
      panel.innerHTML = `
        <div class="cft-det-head">
          <div class="cft-det-title-wrap">
            <span class="cft-det-dot"></span>
            <span class="cfd-mono-label">DETAIL TRANSAKSI</span>
          </div>
          <span class="cft-det-id">—</span>
        </div>
        <p style="margin:24px 0;text-align:center;font-size:13px;color:var(--cf-muted);">Belum ada transaksi untuk ditampilkan.</p>`;
      return;
    }

    const isTransfer = t.type === "transfer";
    const cat = isTransfer ? { name: "Transfer", emoji: "🔁" } : resolveCategory(t, catMap);
    const typeLabel = t.type === "income" ? "PEMASUKAN" : (t.type === "transfer" ? "TRANSFER" : "PENGELUARAN");
    const typeCls = t.type === "income" ? "is-inc" : (t.type === "transfer" ? "is-trf" : "");
    const sign = t.type === "income" ? "+" : (t.type === "expense" ? "-" : "");
    const dateStr = formatDateID(t.date);
    const jamTx = formatTxTime(t.createdAt) || "—";
    const createdStr = formatMetaDateTime(t.createdAt);
    const updatedStr = (t.createdAt && t.updatedAt && t.createdAt === t.updatedAt)
      ? "Belum diubah"
      : `Diubah ${formatMetaDateTime(t.updatedAt)}`;

    let accHtml = "";
    if (isTransfer) {
      const fromName = t.fromSavingsId ? escapeHtml(t.fromSavingsName || "Tabungan") : (accountsById[t.fromAccountId] ? escapeHtml(accountsById[t.fromAccountId].name) : "-");
      const toName = t.toSavingsId ? escapeHtml(t.toSavingsName || "Tabungan") : (accountsById[t.toAccountId] ? escapeHtml(accountsById[t.toAccountId].name) : "-");
      accHtml = `<span class="cft-acc-pill">${fromName} → ${toName}</span>`;
    } else {
      const acc = accountsById[t.accountId];
      accHtml = `<span class="cft-acc-pill">${escapeHtml(acc ? acc.name : "-")}</span>`;
    }

    const noteText = formatTxSubNote(t) || "—";
    const isPending = Boolean(t.pendingSync);
    const photoUrl = t.strukUrl || t.attachment || "";
    const photoHtml = photoUrl ? `
      <div class="cft-det-photo-wrap">
        <span class="cfd-mono-xs" style="display:block;margin-bottom:6px;">FOTO STRUK</span>
        <img src="${escapeHtml(photoUrl)}" alt="Foto struk transaksi" class="cft-det-photo-thumb tx-attachment-link" loading="lazy" data-src="${escapeHtml(photoUrl)}" data-name="Foto Struk">
      </div>` : "";

    panel.innerHTML = `
      <div class="cft-det-head">
        <div class="cft-det-title-wrap">
          <span class="cft-det-dot"></span>
          <span class="cfd-mono-label">DETAIL TRANSAKSI</span>
        </div>
        <span class="cft-det-id" title="${escapeHtml(t.id)}">${escapeHtml(String(t.id || "—").toUpperCase())}</span>
      </div>

      <div class="cft-det-box">
        <div class="cft-det-cat-left">
          <span class="cft-det-emoji-box"><span aria-hidden="true">${escapeHtml(cat.emoji || "💳")}</span></span>
          <div style="min-width:0;">
            <span class="cfd-mono-xs" style="display:block;">KATEGORI</span>
            <span class="cft-det-cat-name">${escapeHtml(cat.name)}</span>
          </div>
        </div>
        <span class="cft-det-type-badge ${typeCls}">${typeLabel}</span>
      </div>

      <div class="cft-det-box">
        <div>
          <span class="cfd-mono-xs" style="display:block;">TOTAL NOMINAL</span>
          <span class="cfd-card-sub" style="margin:0;">1 Item Transaksi</span>
        </div>
        <span class="cft-det-amount ${typeCls}">${sign}${formatRupiahSpaced(t.amount)}</span>
      </div>

      <div class="cft-det-meta">
        <div class="cft-det-row">
          <span class="cft-det-k">Tanggal</span>
          <span class="cft-det-v" style="font-variant-numeric:tabular-nums;">${escapeHtml(dateStr)}</span>
        </div>
        <div class="cft-det-row">
          <span class="cft-det-k">Akun</span>
          ${accHtml}
        </div>
        <div class="cft-det-row">
          <span class="cft-det-k">Catatan / Subkategori</span>
          <span class="cft-det-v">${escapeHtml(noteText)}</span>
        </div>
        <div class="cft-det-row">
          <span class="cft-det-k">Jam Transaksi</span>
          <span class="cft-det-v" style="font-variant-numeric:tabular-nums;">${escapeHtml(jamTx)}</span>
        </div>
        <div class="cft-det-row">
          <span class="cft-det-k">Status Sinkronisasi</span>
          <span class="cft-sync-pill ${isPending ? "is-pending" : ""}">${isPending ? "Menunggu sinkron" : "Ter-sinkronisasi"}</span>
        </div>
      </div>

      <p class="cft-det-audit">Dibuat: ${escapeHtml(createdStr)} · ${escapeHtml(updatedStr)}</p>

      ${photoHtml}

      <div class="cft-det-actions">
        <button type="button" id="cftEditTxBtn" class="cft-det-btn is-edit">
          <span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">edit</span>
          <span>Edit</span>
        </button>
        <button type="button" id="cftDeleteTxBtn" class="cft-det-btn is-del">
          <span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">delete</span>
          <span>Hapus</span>
        </button>
      </div>`;

    const editBtn = document.getElementById("cftEditTxBtn");
    const delBtn = document.getElementById("cftDeleteTxBtn");
    const onChanged = () => refreshList(cache.username, true);

    if (editBtn) {
      editBtn.addEventListener("click", () => {
        if (typeof TxModal === "undefined") {
          loadScript("js/modals/transaction.js").then(() => {
            TxModal.open(cache.username, { editTx: t, onSaved: onChanged });
          }).catch(() => Toast.error("Gagal memuat form transaksi."));
          return;
        }
        TxModal.open(cache.username, { editTx: t, onSaved: onChanged });
      });
    }

    if (delBtn) {
      delBtn.addEventListener("click", () => {
        if (typeof TxModal === "undefined") {
          loadScript("js/modals/transaction.js").then(() => {
            TxModal.confirmDelete(cache.username, t, onChanged);
          }).catch(() => Toast.error("Gagal memuat form transaksi."));
          return;
        }
        TxModal.confirmDelete(cache.username, t, onChanged);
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

