const DashboardView = (function () {
  let state = { range: "month", customStart: null, customEnd: null };

  function render(root, session) {
    const username = session.username;
    root.innerHTML = `
      <div class="dz-page">
        <header class="doodle-card dz-head">
          ${ScrapDeco.deco("header")}
          <div class="dz-head-main">
            <div class="dz-head-meta">
              <span class="dz-head-date">📅 <span id="dateText"></span></span>
              <span class="dz-badge-live" id="dzLiveBadge"><i aria-hidden="true"></i><b>Aktif</b></span>
            </div>
            <h2 class="dz-head-title" id="greetingText"></h2>
            <p class="dz-head-note"><span class="dz-dot" aria-hidden="true"></span><span id="dzHeaderNote">Menyiapkan ringkasan...</span></p>
          </div>
          <button class="doodle-btn dz-cta" id="addTxBtnDashboard" type="button">+ Catat Transaksi</button>
        </header>

        <section class="doodle-card dz-metrics" aria-label="Ringkasan keuangan">
          ${ScrapDeco.deco("balance")}
          <article class="dz-metric yellow">
            <div class="dz-metric-top">
              <span class="dz-metric-label">Saldo Saat Ini</span>
              <span class="dsc-compare" id="dscCompare"></span>
            </div>
            <p class="dz-metric-value" id="dscBalance">Rp0</p>
            <p class="dz-metric-sub" id="dscBalanceSub">Dompet Rp0 · Tabungan Rp0</p>
          </article>
          <div class="dz-metric-split">
            <article class="dz-metric green">
              <div class="dz-metric-top"><span class="dz-metric-label">Total Pemasukan</span><span class="dz-chip" id="dzIncomeChip">Bulan Ini</span></div>
              <p class="dz-metric-value" id="dscIncome">Rp0</p>
              <p class="dz-metric-sub">Rezeki masuk periode ini ✨</p>
            </article>
            <article class="dz-metric coral">
              <div class="dz-metric-top"><span class="dz-metric-label">Total Pengeluaran</span><span class="dz-chip" id="dzExpenseChip">Bulan Ini</span></div>
              <p class="dz-metric-value" id="dscExpense">Rp0</p>
              <p class="dz-metric-sub" id="dzExpenseNote">Menghitung...</p>
            </article>
          </div>
        </section>

        <section class="dz-row dz-row-main">
          <article class="doodle-card dz-card">
            ${ScrapDeco.deco("chart")}
            <div class="dz-card-head">
              <div class="dz-card-heading">
                <h3 class="dz-card-title">📈 Grafik Arus Kas Harian</h3>
                <p class="dz-card-sub">Kombinasi pemasukan mint vs pengeluaran coral</p>
              </div>
              <span class="dz-chip round" id="dzRangeChip">Bulan Ini</span>
            </div>
            <div class="dz-legend"><span><i class="inc"></i>Pemasukan</span><span><i class="exp"></i>Pengeluaran</span></div>
            <div class="chart-canvas-wrap" id="chartWrap"><canvas id="dashboardChart"></canvas></div>
          </article>

          <article class="doodle-card dz-card">
            ${ScrapDeco.deco("wallets")}
            <div class="dz-card-head">
              <div class="dz-card-heading">
                <h3 class="dz-card-title">Kantong Dompet</h3>
                <p class="dz-card-sub" id="dzWalletCount">Memuat akun...</p>
              </div>
              <span class="dz-chip round mint" id="dzWalletChip">0 Akun</span>
            </div>
            <div class="account-list" id="dashboardAccountList"></div>
            <div class="dz-total"><span>Total Likuiditas Kas</span><strong id="dzAccountTotal">Rp0</strong></div>
          </article>
        </section>

        <section class="dz-row dz-row-half">
          <article class="doodle-card dz-card">
            ${ScrapDeco.deco("tx")}
            <div class="dz-card-head">
              <div class="dz-card-heading">
                <h3 class="dz-card-title">Transaksi Terbaru</h3>
                <p class="dz-card-sub">Struk mutasi kas terkini</p>
              </div>
              <a class="dz-link" href="#/transaction">Lihat semua catatan →</a>
            </div>
            <div class="tx-list" id="recentTxList"></div>
            <div class="dz-tx-foot"><span id="dzTxFootLeft">—</span><span class="dz-pill-note" id="dzTxFootRight">—</span></div>
          </article>

          <article class="doodle-card dz-card">
            ${ScrapDeco.deco("wish")}
            <div class="dz-card-head">
              <div class="dz-card-heading">
                <h3 class="dz-card-title">Wishlist Tabungan / Impian</h3>
                <p class="dz-card-sub">Buku impian dan celengan berjangka kamu</p>
              </div>
            </div>
            <div class="dz-wish-list" id="savingsPreview"></div>
          </article>
        </section>

        <section class="doodle-card dz-card">
          ${ScrapDeco.deco("insight")}
          <div class="dz-card-head">
            <div class="dz-card-heading">
              <h3 class="dz-card-title">🧠 Evaluasi &amp; Insight Keuangan</h3>
              <p class="dz-card-sub">Analisis cerdas pola belanja &amp; tabungan berkala</p>
            </div>
          </div>
          <div class="dz-status" id="dzInsightStatus">Status: Memuat...</div>
          <div class="dz-insight-grid" id="insightList"></div>
        </section>
      </div>`;

    DataStore.getProfile(username).then((profile) => {
      updateGreeting(profile.name);
    }).catch((err) => {
      console.error("[Dashboard] greeting error:", err);
    });
    initHeaderMeta();

    const periodText = periodLabel(state.range);
    ["dzIncomeChip", "dzExpenseChip", "dzRangeChip"].forEach((id) => {
      const chip = document.getElementById(id);
      if (chip) chip.textContent = periodText;
    });

    const addBtn = document.getElementById("addTxBtnDashboard");
    if (addBtn) addBtn.addEventListener("click", () => window.openAddTransaction());

    refreshIcons();
    loadAndRender(username);
  }

  function getGreeting() {
    const h = new Date().getHours();
    if (h >= 5 && h < 11) return { text: "Pagi", emoji: "👋" };
    if (h >= 11 && h < 15) return { text: "Siang", emoji: "☀️" };
    if (h >= 15 && h < 18) return { text: "Sore", emoji: "🌇" };
    return { text: "Malam", emoji: "🌙" };
  }

  function updateGreeting(name) {
    const g = getGreeting();
    const el = document.getElementById("greetingText");
    if (el) el.textContent = `Selamat ${g.text}, ${name} ${g.emoji}`;
  }

  function formatDate() {
    const d = new Date();
    const days = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
    const months = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
    return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  function initHeaderMeta() {
    const dateEl = document.getElementById("dateText");
    if (dateEl) dateEl.textContent = formatDate();
    const syncLive = () => {
      const liveEl = document.getElementById("dzLiveBadge");
      if (!liveEl) return;
      const online = navigator.onLine;
      liveEl.classList.toggle("offline", !online);
      const liveLabel = liveEl.querySelector("b");
      if (liveLabel) liveLabel.textContent = online ? "Aktif" : "Offline";
    };
    syncLive();
  }

  function loadAndRender(username) {
    destroyActiveCharts();
    Promise.all([DataStore.getTransactions(username), DataStore.getAccounts(username), DataStore.getCategories(username), DataStore.getSavingsTargets(username), DataStore.getMerchants(username)])
      .then(([allTx, accounts, categories, savingsTargets, merchants]) => {
        const catMap = flattenCategories(categories);
        const accountsById = {}; accounts.forEach((a) => (accountsById[a.id] = a));
        const filtered = allTx.filter((t) => isWithinRange(t.date, state.range, state.customStart, state.customEnd));
        renderStats(allTx, filtered, accounts, savingsTargets);
        renderChart(filtered);
        renderSavingsPreview(allTx, savingsTargets, username);
        renderAccountBalances(allTx, accounts);
        renderRecent(allTx, catMap, accountsById, username, accounts, categories);
        renderInsights(filtered, allTx, savingsTargets, merchants, catMap);
        refreshIcons();
      }).catch((err) => {
        console.error("[Dashboard] load error:", err);
        Toast.error("Gagal memuat data dashboard.");
      });
  }

  function prevPeriodRange(range, customStart, customEnd) {
    const now = new Date();
    if (range === "today") {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const s = localDateISO(d);
      return [s, s];
    }
    if (range === "week") {
      const day = now.getDay();
      const diff = now.getDate() - (day === 0 ? 6 : day - 1);
      const prevStart = new Date(now.getFullYear(), now.getMonth(), diff - 7);
      const prevEnd = new Date(now.getFullYear(), now.getMonth(), diff - 1);
      return [localDateISO(prevStart), localDateISO(prevEnd)];
    }
    if (range === "month") {
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      const start = new Date(end.getFullYear(), end.getMonth(), 1);
      return [localDateISO(start), localDateISO(end)];
    }
    if (range === "year") {
      const y = now.getFullYear() - 1;
      return [`${y}-01-01`, `${y}-12-31`];
    }
    if (range === "custom" && customStart && customEnd) {
      const cs = _parseLocalDate(customStart);
      const ce = _parseLocalDate(customEnd);
      const days = Math.max(0, Math.round((ce - cs) / 86400000));
      const end = new Date(cs.getFullYear(), cs.getMonth(), cs.getDate() - 1);
      const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - days);
      return [localDateISO(start), localDateISO(end)];
    }
    return null;
  }

  function renderStats(allTx, filtered, accounts, savingsTargets) {
    let income = 0, expense = 0;
    filtered.forEach((t) => { if (t.type === "income") income += t.amount; if (t.type === "expense") expense += t.amount; });

    const wealth = DataStore.computeTotalWealth(allTx, accounts, savingsTargets);

    const balanceEl = document.getElementById("dscBalance");
    const balanceSubEl = document.getElementById("dscBalanceSub");
    const incomeEl = document.getElementById("dscIncome");
    const expenseEl = document.getElementById("dscExpense");
    if (balanceEl) animateCountUp(balanceEl, wealth.total, 800);
    if (balanceSubEl) {
      balanceSubEl.textContent = (savingsTargets && savingsTargets.length > 0) || wealth.tabungan !== 0
        ? `Dompet ${formatRupiah(wealth.dompet)} · Tabungan ${formatRupiah(wealth.tabungan)}`
        : `Total saldo di ${(accounts || []).length} dompet aktif`;
    }
    if (incomeEl) animateCountUp(incomeEl, income, 600);
    if (expenseEl) animateCountUp(expenseEl, expense, 600);

    const expenseNoteEl = document.getElementById("dzExpenseNote");
    if (expenseNoteEl) {
      if (income > 0) {
        const burnPct = Math.round((expense / income) * 100);
        expenseNoteEl.textContent = burnPct >= 100
          ? `Waduh, ${burnPct}% dari pemasukan sudah terpakai ⚠️`
          : `${burnPct}% dari pemasukan periode ini sudah terpakai.`;
      } else if (expense > 0) {
        expenseNoteEl.textContent = "Pengeluaran tercatat tanpa pemasukan periode ini ⚠️";
      } else {
        expenseNoteEl.textContent = "Belum ada pemasukan & pengeluaran periode ini.";
      }
    }

    const footLeftEl = document.getElementById("dzTxFootLeft");
    if (footLeftEl) footLeftEl.innerHTML = `💡 Pengeluaran periode ini: <b>${formatRupiah(expense)}</b>`;

    const compareEl = document.getElementById("dscCompare");
    if (compareEl && allTx) {
      const bal = income - expense;
      const prevRange = prevPeriodRange(state.range, state.customStart, state.customEnd);
      if (prevRange) {
        const prev = allTx.filter((t) => t.date >= prevRange[0] && t.date <= prevRange[1]);
        let prevIncome = 0, prevExpense = 0;
        prev.forEach((t) => { if (t.type === "income") prevIncome += t.amount; if (t.type === "expense") prevExpense += t.amount; });
        const prevBal = prevIncome - prevExpense;
        if (prevBal !== 0 && bal !== 0) {
          const pct = Math.abs(prevBal) === 0 ? 0 : ((bal - prevBal) / Math.abs(prevBal)) * 100;
          const up = pct >= 0;
          compareEl.innerHTML = `<span class="dsc-cmp-arrow ${up ? "up" : "down"}">${up ? "↗" : "↘"}</span><span class="dsc-cmp-pct ${up ? "up" : "down"}">${Math.abs(pct).toFixed(1)}%</span><span class="dsc-cmp-label">dibanding periode lalu</span>`;
        } else {
          compareEl.innerHTML = `<span class="dsc-cmp-label">Belum ada data perbandingan</span>`;
        }
      } else {
        compareEl.innerHTML = "";
      }
    }
  }

  function shortRp(v) {
    if (Math.abs(v) >= 1000 && Math.abs(v) % 1000 === 0) return "Rp" + (v / 1000) + "k";
    return "Rp" + Number(v).toLocaleString("id-ID");
  }

  function renderChart(filtered) {
    const wrap = document.getElementById("chartWrap");
    if (!wrap) return;
    const relevant = filtered.filter((t) => t.type === "income" || t.type === "expense");
    if (relevant.length === 0) {
      wrap.innerHTML = emptyStateHtml("line-chart", "Belum ada transaksi.", "Tambahkan transaksi pertamamu untuk melihat grafik tren keuangan.");
      refreshIcons();
      return;
    }
    if (!document.getElementById("dashboardChart")) wrap.innerHTML = `<canvas id="dashboardChart"></canvas>`;
    const byDate = {};
    relevant.forEach((t) => { byDate[t.date] = byDate[t.date] || { income: 0, expense: 0 }; byDate[t.date][t.type] += t.amount; });
    const dates = Object.keys(byDate).sort((a, b) => new Date(a) - new Date(b));
    const canvas = document.getElementById("dashboardChart");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const chart = new Chart(ctx, {
      type: "line",
      data: {
        labels: dates.map(formatDateShort),
        datasets: [
          { label: "Pemasukan", data: dates.map((d) => byDate[d].income), borderColor: chartIncomeColor("#22C55E"), backgroundColor: chartIncomeFill(), tension: 0.35, fill: true, pointRadius: 3, pointHoverRadius: 5, pointBackgroundColor: chartIncomeColor("#22C55E") },
          { label: "Pengeluaran", data: dates.map((d) => byDate[d].expense), borderColor: chartExpenseColor("#EF4444"), backgroundColor: chartExpenseFill(), tension: 0.35, fill: true, pointRadius: 3, pointHoverRadius: 5, pointBackgroundColor: chartExpenseColor("#EF4444") },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        animation: { duration: 800, easing: "easeOutQuart" },
        transitions: { show: { animations: { x: { from: 0 }, y: { from: 0 } } } },
        plugins: { legend: { display: false }, tooltip: { backgroundColor: "rgba(0,0,0,0.8)", titleFont: { size: 12 }, bodyFont: { size: 11 }, padding: 10, cornerRadius: 8 } },
        scales: {
          y: {
            ticks: {
              font: { size: 10 },
              callback: (v) => shortRp(v),
            },
            grid: { color: chartGrid("rgba(0,0,0,0.04)") },
          },
          x: {
            ticks: { font: { size: 10 }, autoSkip: true, maxTicksLimit: 6, maxRotation: 0 },
            grid: { display: false },
          },
        },
        hover: { mode: "index", intersect: false },
      },
    });
    trackChart(chart);
  }

  function calcSavingsProgress(target, saved) {
    const nominal = Number(target.targetAmount);
    const isFlexible = !(nominal > 0);
    const pct = isFlexible ? 100 : Math.max(0, Math.min(100, Math.round((saved / nominal) * 100)));
    return { isFlexible, nominal, pct, remaining: isFlexible ? 0 : Math.max(0, nominal - saved) };
  }

  function sanitizeBarColor(color) {
    return /^#[0-9a-fA-F]{3,8}$/.test(color || "") ? color : "#10B981";
  }

  function renderSavingsPreview(allTx, savingsTargets, username) {
    const el = document.getElementById("savingsPreview");
    const noteEl = document.getElementById("dzHeaderNote");
    if (!el) return;
    if (!savingsTargets || savingsTargets.length === 0) {
      el.innerHTML = emptyStateHtml("piggy-bank", "Belum ada target tabungan.", "Kelola target lewat menu Profil → Tabungan.");
      if (noteEl) noteEl.textContent = "Belum ada target tabungan. Kelola lewat menu Profil → Tabungan.";
      refreshIcons();
      return;
    }

    const items = savingsTargets.map((target) => {
      const saved = Math.max(0, DataStore.computeSavingsBalance(allTx, target));
      return { target, saved, ...calcSavingsProgress(target, saved) };
    });

    if (noteEl) {
      const nominalItems = items.filter((i) => !i.isFlexible);
      if (nominalItems.length > 0) {
        const totalTarget = nominalItems.reduce((sum, i) => sum + i.nominal, 0);
        const totalSaved = nominalItems.reduce((sum, i) => sum + i.saved, 0);
        const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;
        noteEl.textContent = `Target menabung ${overallPct}% tercapai dari total nominal. Semangat menabung! 🎯`;
      } else {
        noteEl.textContent = `${items.length} celengan fleksibel aktif. Nabung santai aja 🌟`;
      }
    }

    el.innerHTML = items.map(({ target, saved, isFlexible, nominal, pct, remaining }) => {
      const note = target.note
        ? escapeHtml(target.note)
        : target.dueDate
          ? `Target ${formatDateID(target.dueDate)}`
          : (isFlexible ? "Celengan bebas tanpa nominal target tertentu" : "Tanpa batas waktu");
      const barStyle = isFlexible ? "width:100%" : `width:${pct}%;background:${sanitizeBarColor(target.color)}`;
      const rightSide = isFlexible
        ? `<span class="dz-wish-hand">Target Fleksibel Aktif 🌟</span>`
        : `<span class="dz-wish-right">${pct >= 100 ? `${pct}% · Tercapai 🎉` : `${pct}% (Sisa ${formatRupiah(remaining)})`}</span>`;
      return `
        <div class="dz-wish${isFlexible ? " flex" : ""}">
          <div class="dz-wish-top">
            <span class="dz-wish-emoji">${escapeHtml(target.icon || "🎯")}</span>
            <div class="dz-wish-info">
              <div class="dz-wish-name">${escapeHtml(target.name)}${isFlexible ? `<span class="dz-badge-flex">Fleksibel</span>` : ""}</div>
              <p class="dz-wish-note">${note}</p>
            </div>
          </div>
          <div class="dz-bar"><div class="dz-bar-fill${isFlexible ? " stripes" : ""}" style="${barStyle}"></div></div>
          <div class="dz-wish-meta">
            <span>Terkumpul: <b>${formatRupiah(saved)}</b>${isFlexible ? "" : ` / ${formatRupiah(nominal)}`}</span>
            ${rightSide}
          </div>
        </div>`;
    }).join("");
  }

  function renderAccountBalances(allTx, accounts) {
    const list = document.getElementById("dashboardAccountList");
    if (!list) return;
    const countEl = document.getElementById("dzWalletCount");
    const totalEl = document.getElementById("dzAccountTotal");
    const chipEl = document.getElementById("dzWalletChip");
    if (countEl) countEl.textContent = `${accounts.length} akun terhubung`;
    if (chipEl) chipEl.textContent = `${accounts.length} Akun`;
    let total = 0;
    if (accounts.length === 0) {
      if (totalEl) totalEl.textContent = formatRupiah(0);
      list.innerHTML = emptyStateHtml("wallet", "Belum ada akun.", "Tambahkan akun untuk melihat saldo di sini.");
      refreshIcons();
      return;
    }
    list.innerHTML = accounts.map((a) => {
      const bal = DataStore.computeAccountBalance(allTx, a);
      total += bal;
      return `
        <div class="account-row" style="animation:dbFadeIn 0.3s ease-out">
          ${accountLogoMarkup(a, 30)}
          <div class="account-info"><div class="acc-name">${escapeHtml(a.name)}</div><div class="acc-type">Akun</div></div>
          <div class="account-balance ${bal < 0 ? "neg" : ""}">${formatRupiah(bal)}</div>
        </div>`;
    }).join("");
    if (totalEl) totalEl.textContent = formatRupiah(total);
  }

  function renderRecent(allTx, catMap, accountsById, username, allAccounts, allCategories) {
    const list = document.getElementById("recentTxList");
    const footRightEl = document.getElementById("dzTxFootRight");
    if (footRightEl) footRightEl.innerHTML = `<b>${Math.min(5, allTx.length)}</b> dari <b>${allTx.length}</b> transaksi`;
    if (allTx.length === 0) {
      list.innerHTML = emptyStateHtml("inbox", "Belum ada transaksi.", "Tambahkan transaksi pertamamu.");
      return;
    }
    const recent = allTx.slice(0, 5);
    list.innerHTML = recent.map((t) => txRowHtml(t, catMap, accountsById)).join("");
    wireTxRowActions(list, username, allAccounts, allCategories);
  }

  function insightIcon(title) {
    const t = (title || "").toLowerCase();
    if (t.includes("cashflow") || t.includes("saldo bersih")) return "📈";
    if (t.includes("rasio")) return "⚠️";
    if (t.includes("kenaikan") || t.includes("kategori") || t.includes("tertinggi")) return "📊";
    if (t.includes("tabungan") || t.includes("setoran")) return "🎯";
    if (t.includes("merchant")) return "🛍️";
    return "💡";
  }

  function renderInsights(filtered, allTx, savingsTargets, merchants, catMap) {
    const list = document.getElementById("insightList");
    const statusEl = document.getElementById("dzInsightStatus");
    const income = filtered.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
    const expense = filtered.filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
    const savedThisPeriod = filtered
      .filter((t) => t.type === "transfer" && (t.toSavingsId || t.fromSavingsId))
      .reduce((sum, t) => sum + (t.toSavingsId ? t.amount : 0) - (t.fromSavingsId ? t.amount : 0), 0);
    const hasFlow = income > 0 || expense > 0;

    let status = "Status: Belum ada data";
    if (income > 0) {
      const ratio = expense / income;
      const pct = Math.round(ratio * 100);
      if (ratio >= 1) status = `Status: Kritis · ${pct}% terpakai`;
      else if (ratio >= 0.8) status = `Status: Waspada · ${pct}% terpakai`;
      else status = `Status: Aman · ${pct}% terpakai`;
    } else if (expense > 0) {
      status = "Status: Kritis · tanpa pemasukan";
    } else if (savedThisPeriod > 0) {
      status = `Status: Menabung · +${formatRupiah(savedThisPeriod)}`;
    }
    if (statusEl) statusEl.textContent = status;

    if (!hasFlow && savedThisPeriod === 0) {
      list.innerHTML = filtered.length === 0
        ? emptyStateHtml("sparkles", "Belum ada insight.", "Belum ada transaksi pada periode ini. Tambahkan transaksi untuk melihat ringkasan otomatis.")
        : emptyStateHtml("sparkles", "Belum ada insight.", "Belum ada pemasukan/pengeluaran pada periode ini. Hanya transfer antar akun yang tercatat.");
      refreshIcons();
      return;
    }

    const net = income - expense;

    const expenseByCat = {};
    const catEmoji = {};
    filtered.filter((t) => t.type === "expense").forEach((t) => {
      const c = resolveCategory(t, catMap);
      expenseByCat[c.name] = (expenseByCat[c.name] || 0) + t.amount;
      catEmoji[c.name] = c.emoji;
    });
    const sortedCats = Object.entries(expenseByCat).sort((a, b) => b[1] - a[1]);
    const topCats = sortedCats.slice(0, 3);

    const prevRange = prevPeriodRange(state.range, state.customStart, state.customEnd);
    let prevIncome = 0, prevExpense = 0;
    const prevExpenseByCat = {};
    if (prevRange && allTx) {
      allTx.filter((t) => t.date >= prevRange[0] && t.date <= prevRange[1]).forEach((t) => {
        if (t.type === "income") prevIncome += t.amount;
        if (t.type === "expense") {
          prevExpense += t.amount;
          const catName = resolveCategory(t, catMap).name;
          prevExpenseByCat[catName] = (prevExpenseByCat[catName] || 0) + t.amount;
        }
      });
    }
    const prevNet = prevIncome - prevExpense;
    const hasPrevData = prevRange && (prevIncome > 0 || prevExpense > 0);

    const items = [];

    if (hasFlow) {
      if (hasPrevData && prevNet !== 0) {
        const pct = ((net - prevNet) / Math.abs(prevNet)) * 100;
        const up = pct >= 0;
        items.push({
          title: up ? "Cashflow membaik" : "Cashflow menurun",
          body: `Saldo bersih periode ini ${formatRupiah(Math.abs(net))}${net < 0 ? " (minus)" : ""}, ${up ? "naik" : "turun"} ${Math.abs(pct).toFixed(1)}% dibanding periode lalu.`,
          foot: `${up ? "+" : "\u2212"}${Math.abs(pct).toFixed(1)}% vs periode lalu`,
        });
      } else if (net === 0) {
        items.push({
          title: "Cashflow seimbang",
          body: `Pemasukan dan pengeluaran periode ini seimbang, selisih ${formatRupiah(0)}.`,
          foot: `${formatRupiah(0)} selisih periode ini`,
        });
      } else {
        items.push({
          title: net >= 0 ? "Saldo bersih positif" : "Pengeluaran perlu dikontrol",
          body: net >= 0 ? `Saldo bersih periode ini positif sebesar ${formatRupiah(net)}.` : `Saldo bersih periode ini negatif sebesar ${formatRupiah(Math.abs(net))}.`,
          foot: `${net >= 0 ? "+" : "\u2212"}${formatRupiah(Math.abs(net))} periode ini`,
        });
      }
    }

    if (income > 0) {
      const burnPct = Math.round((expense / income) * 100);
      let burnBody;
      if (burnPct >= 100) burnBody = `Pengeluaran sudah melebihi pemasukan (${burnPct}% dari income periode ini).`;
      else if (burnPct >= 80) burnBody = `${burnPct}% dari pemasukan sudah terpakai untuk pengeluaran, sisa ruang gerak menipis.`;
      else burnBody = `${burnPct}% dari pemasukan terpakai untuk pengeluaran, sisanya masih aman.`;
      items.push({
        title: "Rasio Pengeluaran",
        body: burnBody,
        foot: burnPct >= 100 ? `Lebih ${formatRupiah(expense - income)}` : `Sisa ${formatRupiah(income - expense)}`,
      });
    }

    if (topCats.length > 0) {
      const body = topCats.map(([name, amt]) => `${name} ${formatRupiah(amt)} (${expense > 0 ? Math.round((amt / expense) * 100) : 0}%)`).join(", ");
      const topShare = expense > 0 ? Math.round((topCats[0][1] / expense) * 100) : 0;
      items.push({
        title: topCats.length > 1 ? "Kategori pengeluaran teratas" : "Pengeluaran tertinggi",
        body,
        foot: `${topShare}% \u00B7 ${topCats[0][0]}`,
        icon: catEmoji[topCats[0][0]] || "📊",
      });
    }

    if (topCats.length > 0 && hasPrevData) {
      const [topName, topAmt] = topCats[0];
      const prevAmt = prevExpenseByCat[topName] || 0;
      if (prevAmt > 0) {
        const catPct = ((topAmt - prevAmt) / prevAmt) * 100;
        if (catPct >= 30) {
          items.push({
            title: "Kenaikan pengeluaran signifikan",
            body: `${topName} naik ${catPct.toFixed(0)}% dibanding periode lalu (${formatRupiah(prevAmt)} \u2192 ${formatRupiah(topAmt)}).`,
            foot: `${topName} +${catPct.toFixed(0)}%`,
            icon: catEmoji[topName] || "📊",
          });
        }
      }
    }

    if (savingsTargets && savingsTargets.length > 0) {
      if (savedThisPeriod > 0) {
        items.push({
          title: "Tabungan bertambah",
          body: `Kamu menabung ${formatRupiah(savedThisPeriod)} ke target tabungan pada periode ini.`,
          foot: `+${formatRupiah(savedThisPeriod)} periode ini`,
        });
      } else {
        items.push({
          title: "Belum ada setoran tabungan",
          body: `Belum ada transfer ke target tabungan pada periode ini.`,
          foot: `${formatRupiah(0)} periode ini`,
        });
      }
    }

    // Merchant insights (supports both free-text merchantName and legacy merchants)
    const merchantExpenses = {};
    const withMerchant = [];
    filtered.forEach((t) => {
      const mName = resolveMerchantName(t, merchants);
      if (!mName) return;
      withMerchant.push({ tx: t, name: mName });
      if (t.type === "expense") {
        const key = mName.toLowerCase();
        merchantExpenses[key] = merchantExpenses[key] || { total: 0, count: 0, name: mName };
        merchantExpenses[key].total += t.amount;
        merchantExpenses[key].count += 1;
      }
    });
    const merArr = Object.values(merchantExpenses).sort((a, b) => b.total - a.total);
    if (merArr.length > 0) {
      const top = merArr[0];
      items.push({
        title: "Merchant Teratas",
        body: `${top.name} — ${top.count} transaksi, total ${formatRupiah(top.total)}.`,
        foot: `${top.count}\u00D7 transaksi \u00B7 ${formatRupiah(top.total)}`,
      });
      const lastUsed = withMerchant.sort((a, b) => b.tx.date.localeCompare(a.tx.date));
      if (lastUsed.length > 0) {
        items.push({
          title: "Merchant Terakhir",
          body: `Transaksi terakhir: ${lastUsed[0].name} pada ${formatDateID(lastUsed[0].tx.date)}.`,
          foot: formatDateID(lastUsed[0].tx.date),
        });
      }
      if (merArr.length > 1) {
        items.push({
          title: "Total Merchant",
          body: `${merArr.length} merchant digunakan pada periode ini.`,
          foot: `${merArr.length} merchant aktif`,
        });
      }
    }

    const tints = ["g", "c", "y", "note", "b", "p"];
    list.innerHTML = items.map((item, i) => `
      <div class="dz-insight ${tints[i % tints.length]}">
        <div class="dz-insight-head"><span aria-hidden="true">${escapeHtml(item.icon || insightIcon(item.title))}</span><h4>${escapeHtml(item.title)}</h4></div>
        <p class="dz-insight-body">${escapeHtml(item.body)}</p>
        <span class="dz-insight-foot">${escapeHtml(item.foot || "")}</span>
      </div>`).join("");
  }

  return { render };
})();
