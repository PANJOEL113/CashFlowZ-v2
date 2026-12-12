const DashboardView = (function () {
  let state = { range: "month", customStart: null, customEnd: null, chartSpan: "1m", walletExpanded: false };
  const SHORT_DAYS = ["MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"];
  const SHORT_MONTHS = ["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGU", "SEP", "OKT", "NOV", "DES"];
  const FULL_MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

  function isMobileLayout() {
    return window.innerWidth <= 900;
  }

  function render(root, session) {
    const username = session.username;
    if (isMobileLayout()) {
      renderMobile(root, username);
      return;
    }

    const now = new Date();
    const dayStr = SHORT_DAYS[now.getDay()];
    const monStr = SHORT_MONTHS[now.getMonth()];
    const ddStr = String(now.getDate()).padStart(2, "0");
    const yearNum = now.getFullYear();
    const fullMonth = FULL_MONTHS[now.getMonth()];

    root.innerHTML = `
      <div class="cfd-page">
        <header class="cfd-header">
          <div class="cfd-header-left">
            <p class="cfd-eyebrow">
              <span class="cfd-eyebrow-brand">CFLOWZ</span> · ${dayStr}, ${ddStr} ${monStr} ${yearNum}
            </p>
            <h1 class="cfd-greeting">Halo, <em id="cfdGreetingName">...</em></h1>
          </div>
        </header>

        <section class="cfd-summary-grid" aria-label="Ringkasan keuangan">
          <div class="cfd-card cfd-stat-card is-sage-border">
            <div class="cfd-stat-top">
              <span class="cfd-mono-label">SUDAH KELUAR ${monStr}</span>
              <span id="cfdBurnPill" class="cfd-pill-sage">0% TERPAKAI</span>
            </div>
            <p id="cfdExpenseTotal" class="cfd-stat-val">Rp 0</p>
            <p id="cfdPeriodRange" class="cfd-stat-sub">Periode 1–${now.getDate()} ${fullMonth} ${yearNum}</p>
          </div>

          <div class="cfd-card cfd-stat-card">
            <span class="cfd-mono-label">TOTAL PEMASUKAN</span>
            <p id="cfdIncomeTotal" class="cfd-stat-val is-income">Rp 0</p>
            <p class="cfd-stat-sub">Rezeki masuk periode ini</p>
          </div>

          <div class="cfd-card cfd-stat-card">
            <span class="cfd-mono-label">ARUS KAS BERSIH</span>
            <p id="cfdNetTotal" class="cfd-stat-val">Rp 0</p>
            <p id="cfdNetCompare" class="cfd-stat-sub is-income">Periode bulan ini</p>
          </div>

          <div class="cfd-card cfd-stat-card">
            <div class="cfd-stat-top">
              <span class="cfd-mono-label">SALDO AKTIF</span>
              <a href="#/insight" class="cfd-chev-link" aria-label="Lihat detail saldo">›</a>
            </div>
            <p id="cfdBalanceTotal" class="cfd-stat-val">Rp 0</p>
            <div class="cfd-stat-foot">
              <span class="cfd-mono-xs">TABUNGAN</span>
              <span id="cfdSavingsTotal" class="cfd-stat-foot-val">Rp 0</span>
            </div>
          </div>
        </section>

        <div class="cfd-workspace">
          <div class="cfd-col-left">
            <section class="cfd-card cfd-chart-card">
              <header class="cfd-card-head">
                <div>
                  <h2 class="cfd-card-title is-chart">Arus kas <em>harian</em></h2>
                  <p class="cfd-card-sub">Pemasukan sage vs pengeluaran oranye</p>
                </div>
                <div class="cfd-range-pills" role="group" aria-label="Rentang grafik">
                  <button type="button" data-chart-range="1m" class="cfd-range-btn is-active">Bulan Ini</button>
                  <button type="button" data-chart-range="6m" class="cfd-range-btn">6 Bulan</button>
                  <button type="button" data-chart-range="12m" class="cfd-range-btn">12 Bulan</button>
                </div>
              </header>

              <div class="cfd-legend">
                <span class="cfd-legend-item"><span class="cfd-legend-dot is-inc"></span> PEMASUKAN</span>
                <span class="cfd-legend-item"><span class="cfd-legend-dot is-exp"></span> PENGELUARAN</span>
              </div>

              <div class="cfd-chart-wrap" id="cfdChartWrap"><canvas id="dashboardChart"></canvas></div>
            </section>

            <div class="cfd-subgrid">
              <section class="cfd-card cfd-wish-card">
                <div style="display:flex;flex-direction:column;gap:14px;">
                  <header class="cfd-card-head">
                    <div>
                      <h2 class="cfd-card-title">Wishlist Tabungan</h2>
                      <p class="cfd-card-sub">Buku impian &amp; celengan</p>
                    </div>
                    <button type="button" id="cfdManageSavingsBtn" class="cfd-text-link">Atur ›</button>
                  </header>
                  <div class="cfd-wish-list" id="cfdWishList"></div>
                </div>
                <button type="button" id="cfdManageSavingsBtnBottom" class="cfd-btn-soft">
                  <span>Kelola target</span>
                  <span aria-hidden="true">›</span>
                </button>
              </section>

              <section class="cfd-card cfd-insight-card">
                <div style="display:flex;flex-direction:column;gap:4px;">
                  <span class="cfd-mono-xs">EVALUASI &amp; INSIGHT</span>
                  <h2 class="cfd-insight-headline" id="cfdInsightHeadline">Menyiapkan ringkasan bulan ini...</h2>
                </div>

                <div style="display:flex;flex-direction:column;gap:8px;">
                  <div class="cfd-score-row">
                    <div class="cfd-score-left">
                      <span class="cfd-score-val" id="cfdScoreVal">—<span>/100</span></span>
                      <span class="cfd-pill-sage" id="cfdScorePill">—</span>
                    </div>
                    <span class="cfd-card-sub" id="cfdScoreNote" style="margin:0;"></span>
                  </div>
                  <div class="cfd-progress-track">
                    <div class="cfd-progress-fill" id="cfdScoreBar" style="width:0%;"></div>
                  </div>
                </div>

                <div class="cfd-insight-lines" id="cfdInsightLines"></div>

                <a href="#/insight" class="cfd-btn-outline-accent">
                  <span>Lihat evaluasi lengkap</span>
                  <span aria-hidden="true">→</span>
                </a>
              </section>
            </div>
          </div>

          <div class="cfd-col-right">
            <section class="cfd-card cfd-wallet-card">
              <div class="cfd-card-head">
                <div>
                  <h2 class="cfd-card-title">Kantong Dompet</h2>
                  <span class="cfd-mono-xs" id="cfdWalletCount">0 AKUN AKTIF</span>
                </div>
                <div class="cfd-wallet-total-wrap">
                  <span class="cfd-mono-xs" style="display:block;">TOTAL SALDO</span>
                  <span class="cfd-wallet-total" id="cfdWalletTotal">Rp 0</span>
                </div>
              </div>
              <div class="cfd-wallet-list" id="cfdWalletList"></div>
            </section>

            <section class="cfd-card cfd-recent-card">
              <header class="cfd-card-head">
                <div>
                  <h2 class="cfd-card-title">Transaksi Terbaru</h2>
                  <p class="cfd-mono-xs" id="cfdRecentSub" style="margin:2px 0 0;">0 CATATAN</p>
                </div>
                <a href="#/transaction" class="cfd-text-link">Lihat semua ↗</a>
              </header>
              <div class="cfd-tx-list" id="cfdRecentList"></div>
            </section>
          </div>
        </div>
      </div>`;

    const openSavings = async () => {
      if (typeof SettingView === "undefined") await loadScript("js/views/setting.js");
      SettingView.openSavingsModal(username);
    };
    const manageBtnTop = document.getElementById("cfdManageSavingsBtn");
    const manageBtnBottom = document.getElementById("cfdManageSavingsBtnBottom");
    if (manageBtnTop) manageBtnTop.addEventListener("click", openSavings);
    if (manageBtnBottom) manageBtnBottom.addEventListener("click", openSavings);

    DataStore.getProfile(username).then((profile) => {
      const name = (profile && profile.name) || "User";
      const el = document.getElementById("cfdGreetingName");
      if (el) el.textContent = name + ".";
    }).catch(() => {});

    destroyActiveCharts();
    Promise.all([
      DataStore.getTransactions(username),
      DataStore.getAccounts(username),
      DataStore.getCategories(username),
      DataStore.getSavingsTargets(username),
    ]).then(([allTx, accounts, categories, savingsTargets]) => {
      const txList = allTx || [];
      const accList = accounts || [];
      const savList = savingsTargets || [];
      const catMap = flattenCategories(categories);
      const accountsById = {};
      accList.forEach((a) => (accountsById[a.id] = a));

      const filtered = txList.filter((t) => isWithinRange(t.date, "month"));
      let income = 0, expense = 0;
      filtered.forEach((t) => {
        if (t.type === "income") income += t.amount;
        if (t.type === "expense") expense += t.amount;
      });
      const net = income - expense;
      const burnPct = income > 0 ? Math.round((expense / income) * 100) : (expense > 0 ? 100 : 0);

      document.getElementById("cfdExpenseTotal").textContent = formatRupiahSpaced(expense);
      document.getElementById("cfdIncomeTotal").textContent = formatRupiahSpaced(income);
      document.getElementById("cfdNetTotal").textContent = (net > 0 ? "+" : "") + formatRupiahSpaced(net);

      const burnPill = document.getElementById("cfdBurnPill");
      if (burnPill) {
        burnPill.textContent = `${burnPct}% TERPAKAI`;
        burnPill.classList.toggle("is-warn", burnPct >= 80);
      }

      const prevRange = prevPeriodRange("month");
      const netCompareEl = document.getElementById("cfdNetCompare");
      if (prevRange && netCompareEl) {
        let prevInc = 0, prevExp = 0;
        txList.filter((t) => t.date >= prevRange[0] && t.date <= prevRange[1]).forEach((t) => {
          if (t.type === "income") prevInc += t.amount;
          if (t.type === "expense") prevExp += t.amount;
        });
        const prevNet = prevInc - prevExp;
        if (prevNet !== 0) {
          const pct = ((net - prevNet) / Math.abs(prevNet)) * 100;
          netCompareEl.textContent = `${pct >= 0 ? "Naik" : "Turun"} ${Math.abs(pct).toFixed(1)}% vs lalu`;
          netCompareEl.classList.toggle("is-income", pct >= 0);
          netCompareEl.classList.toggle("is-expense", pct < 0);
        } else {
          netCompareEl.textContent = "Periode bulan ini";
        }
      }

      const wealth = DataStore.computeTotalWealth(txList, accList, savList);
      document.getElementById("cfdBalanceTotal").textContent = formatRupiahSpaced(wealth.dompet);
      document.getElementById("cfdSavingsTotal").textContent = formatRupiahSpaced(wealth.tabungan);
      document.getElementById("cfdWalletTotal").textContent = formatRupiahSpaced(wealth.dompet);
      document.getElementById("cfdWalletCount").textContent = `${accList.length} AKUN AKTIF`;

      const walletListEl = document.getElementById("cfdWalletList");
      if (walletListEl) {
        if (accList.length === 0) {
          walletListEl.innerHTML = `<p style="padding:12px 0;margin:0;font-size:12px;color:var(--cf-muted);">Belum ada dompet. Tambah lewat Profil → Dompet.</p>`;
        } else {
          walletListEl.innerHTML = accList.map((a) => {
            const bal = DataStore.computeAccountBalance(txList, a);
            return `
              <div class="cfd-wallet-row">
                <div class="cfd-wallet-left">
                  <div class="cfd-wallet-icon" title="${escapeHtml(a.name)}">${accountLogoMarkup(a, 22)}</div>
                  <span class="cfd-wallet-name">${escapeHtml(a.name)}</span>
                </div>
                <span class="cfd-wallet-val ${bal === 0 ? "is-zero" : ""}">${formatRupiahSpaced(bal)}</span>
              </div>`;
          }).join("");
        }
      }

      renderCashflowChart("cfdChartWrap", txList, state.chartSpan);
      document.querySelectorAll(".cfd-range-btn").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-chart-range") === state.chartSpan);
        btn.addEventListener("click", () => {
          state.chartSpan = btn.getAttribute("data-chart-range") || "1m";
          document.querySelectorAll(".cfd-range-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
          renderCashflowChart("cfdChartWrap", txList, state.chartSpan);
        });
      });

      const wishEl = document.getElementById("cfdWishList");
      if (wishEl) {
        if (savList.length === 0) {
          wishEl.innerHTML = `<p style="margin:0;font-size:12px;color:var(--cf-muted);">Belum ada target tabungan. Klik Atur untuk membuat.</p>`;
        } else {
          const bgTints = ["", "is-sky", "is-blush", "is-butter"];
          wishEl.innerHTML = savList.map((target, idx) => {
            const saved = Math.max(0, DataStore.computeSavingsBalance(txList, target));
            const { isFlexible, nominal, pct } = calcSavingsProgress(target, saved);
            const note = target.note
              ? escapeHtml(target.note)
              : (isFlexible ? "Celengan bebas" : `Target ${formatRupiahSpaced(nominal)}`);
            const statusText = isFlexible
              ? "TARGET FLEKSIBEL AKTIF"
              : `${pct}% DARI ${formatRupiahSpaced(nominal).toUpperCase()}`;
            return `
              <div class="cfd-wish-item">
                <div class="cfd-wish-top">
                  <div class="cfd-wish-left">
                    <div class="cfd-circle-icon ${bgTints[idx % bgTints.length]}">
                      ${(!target.icon || target.icon === "🐷" || target.icon === "🐸") ? gamaChanSvg(22) : `<span aria-hidden="true">${escapeHtml(target.icon)}</span>`}
                    </div>
                    <div style="min-width:0;">
                      <p class="cfd-wish-name">${escapeHtml(target.name)}</p>
                      <p class="cfd-wish-note">${note}</p>
                    </div>
                  </div>
                  <span class="cfd-wish-amt">${formatRupiahSpaced(saved)}</span>
                </div>
                <div class="cfd-progress-track">
                  <div class="cfd-progress-fill ${isFlexible ? "" : "is-orange"}" style="width:${pct}%;"></div>
                </div>
                <span class="cfd-mono-xs" style="color:${isFlexible ? "var(--cf-sage-ink)" : "var(--cf-muted)"};">${statusText}</span>
              </div>`;
          }).join("");
        }
      }

      const recentListEl = document.getElementById("cfdRecentList");
      const recentSubEl = document.getElementById("cfdRecentSub");
      const recent = txList.slice(0, 5);
      if (recentSubEl) recentSubEl.textContent = `${recent.length} DARI ${txList.length} CATATAN`;
      if (recentListEl) {
        if (recent.length === 0) {
          recentListEl.innerHTML = `<p style="padding:16px 0;margin:0;font-size:12px;color:var(--cf-muted);">Belum ada transaksi. Tekan tombol Catat Baru untuk memulai.</p>`;
        } else {
          const txTints = ["is-blush", "is-butter", "is-lavender", ""];
          recentListEl.innerHTML = recent.map((t, idx) => {
            const isTransfer = t.type === "transfer";
            const cat = isTransfer ? { name: "Transfer", emoji: "🔁" } : resolveCategory(t, catMap);
            const acc = accountsById[t.accountId];
            const accName = acc ? acc.name.toUpperCase() : "AKUN";
            const subNote = formatTxSubNote(t);
            const notePart = subNote ? ` · ${escapeHtml(subNote.toUpperCase())}` : "";
            const meta = `${formatShortDateUpper(t.date)} · ${escapeHtml(accName)}${notePart}`;
            const sign = t.type === "income" ? "+" : (t.type === "expense" ? "-" : "");
            const amtClass = t.type === "income" ? "is-inc" : (t.type === "transfer" ? "is-trf" : "");
            return `
              <div class="cfd-tx-row tx-row" data-id="${escapeHtml(t.id)}">
                <div class="cfd-tx-left">
                  <div class="cfd-circle-icon ${txTints[idx % txTints.length]}">
                    <span aria-hidden="true">${escapeHtml(cat.emoji || "💳")}</span>
                  </div>
                  <div style="min-width:0;">
                    <p class="cfd-tx-title">${escapeHtml(cat.name)}</p>
                    <p class="cfd-tx-meta">${meta}</p>
                  </div>
                </div>
                <span class="cfd-tx-amt ${amtClass}">${sign}${formatRupiahSpaced(t.amount)}</span>
              </div>`;
          }).join("");
          wireTxRowActions(recentListEl, username, accList, categories);
        }
      }

      const headlineEl = document.getElementById("cfdInsightHeadline");
      const scoreValEl = document.getElementById("cfdScoreVal");
      const scorePillEl = document.getElementById("cfdScorePill");
      const scoreNoteEl = document.getElementById("cfdScoreNote");
      const scoreBarEl = document.getElementById("cfdScoreBar");
      const insightLinesEl = document.getElementById("cfdInsightLines");

      const score = income > 0 ? Math.max(10, Math.min(100, Math.round(100 - (burnPct * 0.25)))) : (expense > 0 ? 35 : 80);
      const statusText = burnPct >= 100 ? "Kritis" : (burnPct >= 80 ? "Waspada" : "Sehat");
      if (headlineEl) {
        if (net >= 0) {
          headlineEl.innerHTML = `Bulan ini masih aman, sisa <span>${formatRupiahSpaced(net)}.</span>`;
        } else {
          headlineEl.innerHTML = `Pengeluaran melebihi pemasukan <span style="color:var(--cf-accent-ink);">${formatRupiahSpaced(Math.abs(net))}.</span>`;
        }
      }
      if (scoreValEl) scoreValEl.innerHTML = `${score}<span>/100</span>`;
      if (scorePillEl) {
        scorePillEl.textContent = statusText;
        scorePillEl.classList.toggle("is-warn", burnPct >= 80);
      }
      if (scoreNoteEl) scoreNoteEl.innerHTML = `Pengeluaran <strong style="color:var(--cf-ink);">${burnPct}%</strong> dari pemasukan.`;
      if (scoreBarEl) scoreBarEl.style.width = `${score}%`;

      const expTx = filtered.filter((t) => t.type === "expense");
      const lines = [];
      if (expTx.length > 0) {
        const byDay = {};
        const byCatCount = {};
        expTx.forEach((t) => {
          byDay[t.date] = (byDay[t.date] || 0) + t.amount;
          const cname = resolveCategory(t, catMap).name;
          byCatCount[cname] = (byCatCount[cname] || 0) + 1;
        });
        const activeDays = Object.keys(byDay).length;
        const avgDay = Math.round(expense / Math.max(1, activeDays));
        const topDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
        const ratioTop = avgDay > 0 ? (topDay[1] / avgDay).toFixed(1).replace(".", ",") : "1,0";
        const topCat = Object.entries(byCatCount).sort((a, b) => b[1] - a[1])[0];

        lines.push(`<strong>${formatShortDateUpper(topDay[0])}</strong> paling boros: <strong style="color:var(--cf-accent-ink);">${formatRupiahSpaced(topDay[1])}</strong>, sekitar <strong style="color:var(--cf-accent-ink);">${ratioTop}x</strong> rata-rata harianmu.`);
        lines.push(`Rata-rata keluar <strong>${formatRupiahSpaced(avgDay)}</strong> per hari dari <strong>${activeDays}</strong> hari aktif.`);
        if (topCat) lines.push(`${escapeHtml(topCat[0])} paling sering muncul: <strong>${topCat[1]}</strong> transaksi.`);
      } else {
        lines.push("Belum ada pengeluaran tercatat di bulan ini.");
      }
      if (insightLinesEl) insightLinesEl.innerHTML = lines.map((l) => `<p class="cfd-insight-line">${l}</p>`).join("");
    }).catch((err) => {
      console.error("[Dashboard] desktop load error:", err);
      Toast.error("Gagal memuat data dashboard.");
    });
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
    const chartOptions = {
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
    };
    ensureChartJs().then(() => {
      const liveCanvas = document.getElementById("dashboardChart");
      if (!liveCanvas) return;
      const liveCtx = liveCanvas.getContext("2d");
      if (liveCtx) trackChart(new Chart(liveCtx, chartOptions));
    }).catch((err) => console.error("[Dashboard] Chart.js load error:", err));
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

  /* ==================== MOBILE-FIRST REDESIGN ==================== */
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

  function filterByChartSpan(allTx, span) {
    const now = new Date();
    const monthsBack = span === "12m" ? 11 : (span === "6m" ? 5 : 0);
    const start = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
    const startIso = localDateISO(start);
    return allTx.filter((t) => t.date >= startIso && (t.type === "income" || t.type === "expense"));
  }

  function renderCashflowChart(wrapId, allTx, span) {
    const wrap = document.getElementById(wrapId);
    if (!wrap) return;
    destroyActiveCharts();
    const relevant = filterByChartSpan(allTx, span);
    if (relevant.length === 0) {
      wrap.innerHTML = `<div style="height:100%;display:flex;align-items:center;justify-content:center;text-align:center;color:var(--cf-muted);font-size:12px;">Belum ada data arus kas pada rentang ini.</div>`;
      return;
    }
    wrap.innerHTML = `<canvas id="dashboardChart"></canvas>`;
    const byKey = {};
    const groupByMonth = span !== "1m";
    relevant.forEach((t) => {
      const k = groupByMonth ? t.date.slice(0, 7) : t.date;
      byKey[k] = byKey[k] || { income: 0, expense: 0 };
      byKey[k][t.type] += t.amount;
    });
    const keys = Object.keys(byKey).sort();
    const labels = keys.map((k) => {
      if (groupByMonth) {
        const m = parseInt(k.slice(5, 7), 10) - 1;
        return SHORT_MONTHS[m] || k;
      }
      return formatShortDateUpper(k);
    });
    const canvas = document.getElementById("dashboardChart");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const styles = getComputedStyle(document.documentElement);
    const sageColor = styles.getPropertyValue("--cf-sage").trim() || "#6F8A5F";
    const orangeColor = styles.getPropertyValue("--cf-accent").trim() || "#E07A50";
    const sageBg = styles.getPropertyValue("--cf-sage-bg").trim() || "#EBF2E7";
    const orangeBg = styles.getPropertyValue("--cf-blush").trim() || "#FBECE4";
    const gridColor = styles.getPropertyValue("--cf-border").trim() || "#E8DFCB";
    const tickColor = styles.getPropertyValue("--cf-muted").trim() || "#666158";

    const mobileChartConfig = {
      type: "line",
      data: {
        labels,
        datasets: [
          { label: "Pemasukan", data: keys.map((k) => byKey[k].income), borderColor: sageColor, backgroundColor: sageBg, borderWidth: 2, tension: 0.38, fill: true, pointRadius: 0, pointHoverRadius: 4, pointBackgroundColor: sageColor },
          { label: "Pengeluaran", data: keys.map((k) => byKey[k].expense), borderColor: orangeColor, backgroundColor: orangeBg, borderWidth: 2, tension: 0.38, fill: true, pointRadius: 0, pointHoverRadius: 4, pointBackgroundColor: orangeColor },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 450, easing: "easeOutQuart" },
        plugins: {
          legend: { display: false },
          tooltip: { backgroundColor: "rgba(31,32,29,0.9)", titleFont: { size: 11 }, bodyFont: { size: 11 }, padding: 8, cornerRadius: 8 },
        },
        scales: {
          y: {
            ticks: { color: tickColor, font: { family: "Fira Code, monospace", size: 9 }, callback: (v) => shortRp(v), maxTicksLimit: 4 },
            grid: { color: gridColor, tickLength: 0 },
            border: { display: false },
          },
          x: {
            ticks: { color: tickColor, font: { family: "Fira Code, monospace", size: 9 }, autoSkip: true, maxTicksLimit: 4, maxRotation: 0 },
            grid: { display: false },
            border: { display: false },
          },
        },
        hover: { mode: "index", intersect: false },
      },
    };
    ensureChartJs().then(() => {
      const liveCanvas = document.getElementById("dashboardChart");
      if (!liveCanvas) return;
      const liveCtx = liveCanvas.getContext("2d");
      if (liveCtx) trackChart(new Chart(liveCtx, mobileChartConfig));
    }).catch((err) => console.error("[Dashboard] Chart.js load error:", err));
  }

  function renderMobile(root, username) {
    state.walletExpanded = false;
    const now = new Date();
    const dayStr = SHORT_DAYS[now.getDay()];
    const monStr = SHORT_MONTHS[now.getMonth()];
    const ddStr = String(now.getDate()).padStart(2, "0");

    root.innerHTML = `
      <div class="cfm-page">
        <header class="cfm-header">
          <div class="cfm-header-left">
            <p class="cfm-eyebrow">
              <span class="cfm-eyebrow-brand">CFLOWZ</span> · ${dayStr}, ${ddStr} ${monStr}
            </p>
            <h1 class="cfm-greeting">Halo, <em id="cfmGreetingName">...</em></h1>
          </div>
          <button type="button" id="open-drawer-btn" aria-label="Buka Panel Profil" class="cfm-avatar-btn">
            <span class="cfm-avatar-circle" id="cfmAvatarCircle">U</span>
          </button>
        </header>

        <section class="cfm-card is-hero" aria-label="Ringkasan pengeluaran bulan ini">
          <div class="cfm-hero-top">
            <div class="cfm-hero-meta">
              <span class="cfm-mono-label">SUDAH KELUAR ${monStr}</span>
              <span class="cfm-pill-sage" id="cfmBurnPill">0% TERPAKAI</span>
            </div>
            <p class="cfm-hero-amount" id="cfmExpenseTotal">Rp 0</p>
          </div>
          <div class="cfm-divider"></div>
          <div class="cfm-hero-grid">
            <div class="cfm-subbox">
              <span class="cfm-mono-xs">Total Pemasukan</span>
              <p class="cfm-subbox-val is-income" id="cfmIncomeTotal">Rp 0</p>
              <p class="cfm-subbox-note">Rezeki masuk periode ini</p>
            </div>
            <div class="cfm-subbox">
              <span class="cfm-mono-xs">Arus Kas Bersih</span>
              <p class="cfm-subbox-val" id="cfmNetTotal">Rp 0</p>
              <p class="cfm-subbox-note" id="cfmNetCompare">Periode bulan ini</p>
            </div>
          </div>
        </section>

        <section class="cfm-section">
          <div class="cfm-section-head">
            <h2 class="cfm-section-title">Kantong Dompet</h2>
          </div>
          <div class="cfm-card is-wallet">
            <button type="button" id="cfmWalletToggle" aria-expanded="false" aria-controls="cfmWalletStack" class="cfm-wallet-toggle">
              <span class="cfm-mono-label">TOTAL SALDO</span>
              <div class="cfm-wallet-total-wrap">
                <span class="cfm-wallet-total" id="cfmWalletTotal">Rp 0</span>
                <span id="cfmWalletChevron" class="material-symbols-outlined cfm-wallet-chevron" aria-hidden="true">expand_more</span>
              </div>
            </button>
            <div id="cfmWalletStack" class="cfm-wallet-stack"></div>
          </div>
        </section>

        <section class="cfm-card">
          <div class="cfm-card-head-row">
            <span class="cfm-mono-label">RINGKASAN SALDO</span>
            <a href="#/insight" class="cfm-mono-link">EVALUASI ›</a>
          </div>
          <div class="cfm-saldo-grid">
            <div class="cfm-saldo-col">
              <span class="cfm-mono-xs">SALDO</span>
              <span class="cfm-saldo-val" id="cfmSaldoDompet">Rp 0</span>
            </div>
            <div class="cfm-saldo-col">
              <span class="cfm-mono-xs">TABUNGAN</span>
              <span class="cfm-saldo-val" id="cfmSaldoTabungan">Rp 0</span>
            </div>
          </div>
        </section>

        <section class="cfm-card">
          <header style="display:flex;flex-direction:column;gap:12px;">
            <div>
              <h2 class="cfm-section-title">Arus kas harian</h2>
              <p class="cfm-chart-sub">Pemasukan sage vs pengeluaran oranye</p>
            </div>
            <div class="cfm-range-pills" role="group" aria-label="Rentang grafik">
              <button type="button" data-chart-range="1m" class="cfm-range-btn is-active">Bulan Ini</button>
              <button type="button" data-chart-range="6m" class="cfm-range-btn">6 Bulan</button>
              <button type="button" data-chart-range="12m" class="cfm-range-btn">12 Bulan</button>
            </div>
          </header>
          <div class="cfm-legend">
            <span class="cfm-legend-item"><span class="cfm-legend-dot is-inc"></span> PEMASUKAN</span>
            <span class="cfm-legend-item"><span class="cfm-legend-dot is-exp"></span> PENGELUARAN</span>
          </div>
          <div class="cfm-chart-wrap" id="cfmChartWrap"><canvas id="dashboardChart"></canvas></div>
        </section>

        <section class="cfm-card">
          <header class="cfm-card-head-row">
            <div>
              <h2 class="cfm-section-title">Wishlist Tabungan</h2>
              <p class="cfm-chart-sub">Buku impian dan celengan berjangka</p>
            </div>
            <button type="button" id="cfmManageSavingsBtn" class="cfm-link">Atur ›</button>
          </header>
          <div class="cfm-wish-list" id="cfmWishList"></div>
        </section>

        <section class="cfm-section">
          <header class="cfm-section-head">
            <div>
              <h2 class="cfm-section-title">Transaksi Terbaru</h2>
              <p class="cfm-mono-xs" id="cfmRecentSub" style="margin:2px 0 0;">0 CATATAN</p>
            </div>
            <a href="#/transaction" class="cfm-link">Lihat semua ↗</a>
          </header>
          <div class="cfm-tx-list" id="cfmRecentList"></div>
        </section>

        <section class="cfm-card is-insight">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <span class="cfm-mono-xs">EVALUASI &amp; INSIGHT</span>
            <h2 class="cfm-insight-headline" id="cfmInsightHeadline">Menyiapkan ringkasan bulan ini...</h2>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;padding-top:4px;">
            <div class="cfm-score-row">
              <div class="cfm-score-left">
                <span class="cfm-score-val" id="cfmScoreVal">—<span>/100</span></span>
                <span class="cfm-pill-sage" id="cfmScorePill">—</span>
              </div>
              <span class="cfm-subbox-note" id="cfmScoreNote"></span>
            </div>
            <div class="cfm-progress-track">
              <div class="cfm-progress-fill" id="cfmScoreBar" style="width:0%;"></div>
            </div>
          </div>
          <div class="cfm-insight-lines" id="cfmInsightLines"></div>
          <a href="#/insight" class="cfm-btn-outline-pill">
            <span>Lihat evaluasi lengkap</span>
            <span aria-hidden="true">→</span>
          </a>
        </section>
      </div>`;

    const drawerBtn = document.getElementById("open-drawer-btn");
    if (drawerBtn) {
      drawerBtn.addEventListener("click", () => {
        if (window.ProfileDrawer) window.ProfileDrawer.open();
      });
    }

    const manageSavingsBtn = document.getElementById("cfmManageSavingsBtn");
    if (manageSavingsBtn) {
      manageSavingsBtn.addEventListener("click", async () => {
        if (typeof SettingView === "undefined") await loadScript("js/views/setting.js");
        SettingView.openSavingsModal(username);
      });
    }

    const walletToggle = document.getElementById("cfmWalletToggle");
    const walletStack = document.getElementById("cfmWalletStack");
    const walletCard = walletStack ? walletStack.closest(".cfm-card.is-wallet") : null;
    const walletChevron = document.getElementById("cfmWalletChevron");
    let _walletAnimTimer = null;

    function setWalletExpanded(next) {
      if (state.walletExpanded === next) return;
      state.walletExpanded = next;
      if (walletToggle) walletToggle.setAttribute("aria-expanded", String(next));
      if (walletChevron) walletChevron.classList.toggle("is-open", next);
      if (!walletStack || !walletCard) return;

      if (_walletAnimTimer) {
        clearTimeout(_walletAnimTimer);
        _walletAnimTimer = null;
      }

      const chips = Array.from(walletStack.querySelectorAll(".cfm-wallet-chip"));
      const firstCardH = walletCard.getBoundingClientRect().height;
      const firstRects = chips.map((c) => c.getBoundingClientRect());

      walletCard.style.height = "";
      walletStack.classList.remove("is-revealed");
      walletStack.classList.toggle("is-expanded", next);

      const lastCardH = walletCard.getBoundingClientRect().height;
      const lastRects = chips.map((c) => c.getBoundingClientRect());

      walletCard.style.transition = "none";
      walletCard.style.height = `${firstCardH}px`;
      walletCard.style.overflow = "hidden";

      chips.forEach((chip, i) => {
        const dx = firstRects[i].left - lastRects[i].left;
        const dy = firstRects[i].top - lastRects[i].top;
        chip.style.transition = "none";
        chip.style.transform = `translate(${dx}px, ${dy}px)`;
      });
      void walletCard.offsetHeight;

      requestAnimationFrame(() => {
        walletCard.style.transition = "height 300ms cubic-bezier(0.22, 1, 0.36, 1)";
        walletCard.style.height = `${lastCardH}px`;

        chips.forEach((chip, i) => {
          const delay = next ? i * 16 : (chips.length - 1 - i) * 10;
          chip.style.transition = `transform 300ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`;
          chip.style.transform = "";
        });
        if (next) walletStack.classList.add("is-revealed");

        _walletAnimTimer = setTimeout(() => {
          walletCard.style.height = "";
          walletCard.style.overflow = "";
          walletCard.style.transition = "";
          _walletAnimTimer = null;
        }, 360);
      });
    }
    if (walletToggle) walletToggle.addEventListener("click", () => setWalletExpanded(!state.walletExpanded));
    if (walletStack) walletStack.addEventListener("click", () => { if (!state.walletExpanded) setWalletExpanded(true); });

    DataStore.getProfile(username).then((profile) => {
      const name = (profile && profile.name) || "User";
      const nameEl = document.getElementById("cfmGreetingName");
      const avatarEl = document.getElementById("cfmAvatarCircle");
      if (nameEl) nameEl.textContent = name + ".";
      if (avatarEl) {
        if (profile && profile.photo) {
          avatarEl.innerHTML = `<img src="${escapeHtml(profile.photo)}" alt="${escapeHtml(name)}">`;
        } else {
          avatarEl.textContent = name.charAt(0).toUpperCase();
        }
      }
    }).catch(() => {});

    destroyActiveCharts();
    Promise.all([
      DataStore.getTransactions(username),
      DataStore.getAccounts(username),
      DataStore.getCategories(username),
      DataStore.getSavingsTargets(username),
    ]).then(([allTx, accounts, categories, savingsTargets]) => {
      const txList = allTx || [];
      const accList = accounts || [];
      const savList = savingsTargets || [];
      const catMap = flattenCategories(categories);
      const accountsById = {};
      accList.forEach((a) => (accountsById[a.id] = a));

      const filtered = txList.filter((t) => isWithinRange(t.date, "month"));
      let income = 0, expense = 0;
      filtered.forEach((t) => {
        if (t.type === "income") income += t.amount;
        if (t.type === "expense") expense += t.amount;
      });
      const net = income - expense;
      const burnPct = income > 0 ? Math.round((expense / income) * 100) : (expense > 0 ? 100 : 0);

      document.getElementById("cfmExpenseTotal").textContent = formatRupiahSpaced(expense);
      document.getElementById("cfmIncomeTotal").textContent = formatRupiahSpaced(income);
      document.getElementById("cfmNetTotal").textContent = (net > 0 ? "+" : "") + formatRupiahSpaced(net);

      const burnPill = document.getElementById("cfmBurnPill");
      if (burnPill) {
        burnPill.textContent = `${burnPct}% TERPAKAI`;
        burnPill.classList.toggle("is-warn", burnPct >= 80);
      }

      const prevRange = prevPeriodRange("month");
      const netCompareEl = document.getElementById("cfmNetCompare");
      if (prevRange && netCompareEl) {
        let prevInc = 0, prevExp = 0;
        txList.filter((t) => t.date >= prevRange[0] && t.date <= prevRange[1]).forEach((t) => {
          if (t.type === "income") prevInc += t.amount;
          if (t.type === "expense") prevExp += t.amount;
        });
        const prevNet = prevInc - prevExp;
        if (prevNet !== 0) {
          const pct = ((net - prevNet) / Math.abs(prevNet)) * 100;
          netCompareEl.textContent = `${pct >= 0 ? "Naik" : "Turun"} ${Math.abs(pct).toFixed(1)}% vs lalu`;
        } else {
          netCompareEl.textContent = "Periode bulan ini";
        }
      }

      // Wallets
      const wealth = DataStore.computeTotalWealth(txList, accList, savList);
      document.getElementById("cfmWalletTotal").textContent = formatRupiahSpaced(wealth.dompet);
      document.getElementById("cfmSaldoDompet").textContent = formatRupiahSpaced(wealth.dompet);
      document.getElementById("cfmSaldoTabungan").textContent = formatRupiahSpaced(wealth.tabungan);

      if (accList.length === 0) {
        if (walletStack) walletStack.innerHTML = `<span style="font-size:12px;color:var(--cf-muted);">Belum ada dompet. Tambah lewat Profil → Dompet.</span>`;
      } else if (walletStack) {
        walletStack.innerHTML = accList.map((a) => {
          const bal = DataStore.computeAccountBalance(txList, a);
          return `
            <div class="cfm-wallet-item">
              <div class="cfm-wallet-row-left">
                <div class="cfm-wallet-chip" title="${escapeHtml(a.name)}">${accountLogoMarkup(a, 24)}</div>
                <span class="cfm-wallet-row-name">${escapeHtml(a.name)}</span>
              </div>
              <span class="cfm-wallet-row-val ${bal === 0 ? "is-zero" : ""}">${formatRupiahSpaced(bal)}</span>
            </div>`;
        }).join("");
      }

      // Chart + range buttons
      renderCashflowChart("cfmChartWrap", txList, state.chartSpan);
      document.querySelectorAll(".cfm-range-btn").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-chart-range") === state.chartSpan);
        btn.addEventListener("click", () => {
          state.chartSpan = btn.getAttribute("data-chart-range") || "1m";
          document.querySelectorAll(".cfm-range-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
          renderCashflowChart("cfmChartWrap", txList, state.chartSpan);
        });
      });

      // Wishlist Tabungan
      const wishEl = document.getElementById("cfmWishList");
      if (savList.length === 0) {
        wishEl.innerHTML = `<p style="margin:0;font-size:12px;color:var(--cf-muted);">Belum ada target tabungan. Ketuk Atur untuk membuat.</p>`;
      } else {
        const bgTints = ["", "is-sky", "is-blush", "is-butter"];
        wishEl.innerHTML = savList.map((target, idx) => {
          const saved = Math.max(0, DataStore.computeSavingsBalance(txList, target));
          const { isFlexible, nominal, pct } = calcSavingsProgress(target, saved);
          const note = target.note
            ? escapeHtml(target.note)
            : (isFlexible ? "Celengan bebas tanpa nominal target" : `Target ${formatRupiahSpaced(nominal)}`);
          const statusText = isFlexible
            ? "TARGET FLEKSIBEL AKTIF"
            : `${pct}% DARI ${formatRupiahSpaced(nominal).toUpperCase()}`;
          return `
            <div class="cfm-wish-item">
              <div class="cfm-wish-top">
                <div class="cfm-wish-left">
                  <div class="cfm-circle-icon ${bgTints[idx % bgTints.length]}">
                    ${(!target.icon || target.icon === "🐷" || target.icon === "🐸") ? gamaChanSvg(24) : `<span aria-hidden="true">${escapeHtml(target.icon)}</span>`}
                  </div>
                  <div style="min-width:0;">
                    <p class="cfm-wish-name">${escapeHtml(target.name)}</p>
                    <p class="cfm-wish-note">${note}</p>
                  </div>
                </div>
                <span class="cfm-wish-amt">${formatRupiahSpaced(saved)}</span>
              </div>
              <div class="cfm-progress-track">
                <div class="cfm-progress-fill ${isFlexible ? "" : "is-orange"}" style="width:${pct}%;"></div>
              </div>
              <span class="cfm-mono-xs" style="color:${isFlexible ? "var(--cf-sage-ink)" : "var(--cf-muted)"};">${statusText}</span>
            </div>`;
        }).join("");
      }

      // Recent Transactions
      const recentListEl = document.getElementById("cfmRecentList");
      const recentSubEl = document.getElementById("cfmRecentSub");
      const recent = txList.slice(0, 5);
      recentSubEl.textContent = `${recent.length} DARI ${txList.length} CATATAN`;
      if (recent.length === 0) {
        recentListEl.innerHTML = `<p style="padding:16px 0;margin:0;font-size:12px;color:var(--cf-muted);">Belum ada transaksi. Tekan tombol + untuk mencatat.</p>`;
      } else {
        const txTints = ["is-blush", "is-butter", "is-lavender", ""];
        recentListEl.innerHTML = recent.map((t, idx) => {
          const isTransfer = t.type === "transfer";
          const cat = isTransfer ? { name: "Transfer", emoji: "🔁" } : resolveCategory(t, catMap);
          const acc = accountsById[t.accountId];
          const accName = acc ? acc.name.toUpperCase() : "AKUN";
          const subNote = formatTxSubNote(t);
          const notePart = subNote ? ` · ${escapeHtml(subNote.toUpperCase())}` : "";
          const meta = `${formatShortDateUpper(t.date)} · ${escapeHtml(accName)}${notePart}`;
          const sign = t.type === "income" ? "+" : (t.type === "expense" ? "-" : "");
          const amtClass = t.type === "income" ? "is-inc" : (t.type === "transfer" ? "is-trf" : "");
          return `
            <div class="cfm-tx-row tx-row" data-id="${escapeHtml(t.id)}">
              <div class="cfm-tx-left">
                <div class="cfm-circle-icon ${txTints[idx % txTints.length]}">
                  <span aria-hidden="true">${escapeHtml(cat.emoji || "💳")}</span>
                </div>
                <div style="min-width:0;">
                  <p class="cfm-tx-title">${escapeHtml(cat.name)}</p>
                  <p class="cfm-tx-meta">${meta}</p>
                </div>
              </div>
              <span class="cfm-tx-amt ${amtClass}">${sign}${formatRupiahSpaced(t.amount)}</span>
            </div>`;
        }).join("");
        wireTxRowActions(recentListEl, username, accList, categories);
      }

      // Evaluasi & Insight
      const headlineEl = document.getElementById("cfmInsightHeadline");
      const scoreValEl = document.getElementById("cfmScoreVal");
      const scorePillEl = document.getElementById("cfmScorePill");
      const scoreNoteEl = document.getElementById("cfmScoreNote");
      const scoreBarEl = document.getElementById("cfmScoreBar");
      const insightLinesEl = document.getElementById("cfmInsightLines");

      const score = income > 0 ? Math.max(10, Math.min(100, Math.round(100 - (burnPct * 0.25)))) : (expense > 0 ? 35 : 80);
      const statusText = burnPct >= 100 ? "Kritis" : (burnPct >= 80 ? "Waspada" : "Sehat");
      if (net >= 0) {
        headlineEl.innerHTML = `Bulan ini masih aman, sisa <span>${formatRupiahSpaced(net)}.</span>`;
      } else {
        headlineEl.innerHTML = `Pengeluaran melebihi pemasukan <span style="color:var(--cf-accent-ink);">${formatRupiahSpaced(Math.abs(net))}.</span>`;
      }
      scoreValEl.innerHTML = `${score}<span>/100</span>`;
      scorePillEl.textContent = statusText;
      scorePillEl.classList.toggle("is-warn", burnPct >= 80);
      scoreNoteEl.innerHTML = `Pengeluaran <strong style="color:var(--cf-ink);">${burnPct}%</strong> dari pemasukan.`;
      scoreBarEl.style.width = `${score}%`;

      const expTx = filtered.filter((t) => t.type === "expense");
      const lines = [];
      if (expTx.length > 0) {
        const byDay = {};
        const byCatCount = {};
        expTx.forEach((t) => {
          byDay[t.date] = (byDay[t.date] || 0) + t.amount;
          const cname = resolveCategory(t, catMap).name;
          byCatCount[cname] = (byCatCount[cname] || 0) + 1;
        });
        const activeDays = Object.keys(byDay).length;
        const avgDay = Math.round(expense / Math.max(1, activeDays));
        const topDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
        const ratioTop = avgDay > 0 ? (topDay[1] / avgDay).toFixed(1).replace(".", ",") : "1,0";
        const topCat = Object.entries(byCatCount).sort((a, b) => b[1] - a[1])[0];

        lines.push(`<strong>${formatShortDateUpper(topDay[0])}</strong> paling boros: <strong style="color:var(--cf-accent-ink);">${formatRupiahSpaced(topDay[1])}</strong>, sekitar <strong style="color:var(--cf-accent-ink);">${ratioTop}x</strong> rata-rata harianmu.`);
        lines.push(`Rata-rata keluar <strong>${formatRupiahSpaced(avgDay)}</strong> per hari dari <strong>${activeDays}</strong> hari aktif.`);
        if (topCat) lines.push(`${escapeHtml(topCat[0])} paling sering muncul: <strong>${topCat[1]}</strong> transaksi.`);
      } else {
        lines.push("Belum ada pengeluaran tercatat di bulan ini.");
      }
      insightLinesEl.innerHTML = lines.map((l) => `<p class="cfm-insight-line">${l}</p>`).join("");
    }).catch((err) => {
      console.error("[Dashboard] mobile load error:", err);
      Toast.error("Gagal memuat data dashboard.");
    });
  }

  return { render };
})();
