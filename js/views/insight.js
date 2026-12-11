const InsightView = (function () {
  let state = { range: "month", customStart: null, customEnd: null };
  let sort = "date_desc";
  let cache = { tx: [], accounts: [], categories: { income: [], expense: [] }, savingsTargets: [] };

  function render(root, session) {
    const username = session.username;
    root.innerHTML = `
      <div class="inz">
      <div class="topbar topbar-stacked">
        <div class="topbar-title"><h1>Insight &amp; Evaluasi</h1><p>Analisis mendalam kebiasaan finansialmu</p></div>
        <div class="topbar-actions">
          ${renderSortFilter(sort, SORT_OPTIONS, "insightSort")}
          ${renderPeriodFilter(state)}
        </div>
      </div>
      <div id="insightEmptyState"></div>
      <div id="insightContent">
        <div class="grid-2col">
          <div class="doodle-card inz-card">
            ${ScrapDeco.deco("inzDonut")}
            <div class="section-head"><h3>Pengeluaran per Kategori</h3><span class="dz-chip" id="inzDonutMeta">—</span></div>
            <div class="inz-rangesub"><span id="inzDonutSub"></span></div>
            <span class="inz-stamp" id="inzDonutStamp" hidden></span>
            <div class="chart-canvas-wrap" id="donutWrap"><canvas id="donutChart"></canvas><div class="inz-donut-center" id="inzDonutCenter" aria-hidden="true"></div></div>
            <div class="inz-donut-legend" id="inzDonutLegend"></div>
            <div class="inz-memo" id="inzDonutMemo" hidden></div>
          </div>
          <div class="doodle-card inz-card">
            ${ScrapDeco.deco("inzTrend")}
            <div class="section-head"><h3>Tren Saldo Kumulatif</h3><span class="dz-chip" id="inzTrendMeta">—</span></div>
            <div class="inz-rangesub" id="inzTrendRange"></div>
            <div class="chart-canvas-wrap" id="trendWrap"><canvas id="trendChart"></canvas></div>
          </div>
        </div>
        <div class="doodle-card inz-card">
          ${ScrapDeco.deco("inzCompare")}
          <div class="section-head">
            <div class="inz-titlegroup"><h3>Perbandingan Antar Bulan</h3><span class="dz-chip">Health Meter</span></div>
            <span class="dz-chip" id="inzCmpMeta">—</span>
          </div>
          <p class="inz-cmp-sub" id="inzCmpSub">Menghitung rasio pengeluaran terhadap pemasukan...</p>
          <div class="inz-cmp" style="margin-bottom:14px;">
            <div class="inz-cmp-row"><b>Realisasi Pengeluaran vs Pemasukan Periode Ini</b><b id="inzCmpNums">Rp0 / Rp0</b></div>
            <div class="inz-cmp-track"><div class="inz-cmp-fill" id="inzCmpFill" style="width:0%"></div></div>
            <div class="inz-cmp-row sub"><span id="inzCmpLeft">Beban Terpakai: —</span><span id="inzCmpRight">Sisa Cadangan Kas: —</span></div>
          </div>
          <div class="chart-canvas-wrap" id="monthCompareWrap"><canvas id="monthCompareChart"></canvas></div>
        </div>
        <div class="grid-2col">
          <div class="doodle-card inz-card">
            ${ScrapDeco.deco("inzByCategory")}
            <div class="section-head"><h3>Berdasarkan Kategori</h3><span class="dz-chip" id="inzCatMeta">—</span></div>
            <div class="account-list" id="categoryBreakdownList"></div>
          </div>
          <div class="stack-cards">
            <div class="doodle-card inz-card">
              ${ScrapDeco.deco("inzByAccount")}
              <div class="section-head"><h3>Berdasarkan Akun</h3><span class="dz-chip" id="inzAccMeta">—</span></div>
              <div class="account-list" id="accountBreakdownList"></div>
            </div>
            <div class="doodle-card inz-card">
              ${ScrapDeco.deco("inzByMerchant")}
              <div class="section-head"><h3>Berdasarkan Merchant</h3><span class="dz-chip" id="inzMerchMeta">—</span></div>
              <div class="account-list" id="merchantBreakdownList"></div>
              <div class="inz-stickynote" id="inzMerchNote" hidden></div>
            </div>
          </div>
        </div>
      </div>
      </div>`;

    wirePeriodFilter(root, state, () => renderContent());
    wireSortFilter(root, (s) => { sort = s; renderContent(); }, "insightSort", SORT_OPTIONS);
    refreshIcons();
    load(username);
  }

  function load(username) {
    Promise.all([DataStore.getTransactions(username), DataStore.getAccounts(username), DataStore.getCategories(username), DataStore.getSavingsTargets(username)])
      .then(([tx, accounts, categories, savingsTargets]) => { cache = { tx, accounts, categories, savingsTargets: savingsTargets || [], username }; renderContent(); })
      .catch((err) => {
        console.error("[Insight] load error:", err);
        Toast.error("Gagal memuat data insight.");
      });
  }

  function filteredTx() {
    return cache.tx.filter((t) => isWithinRange(t.date, state.range, state.customStart, state.customEnd));
  }

  function renderContent() {
    destroyActiveCharts();
    if (cache.tx.length === 0) {
      document.getElementById("insightContent").style.display = "none";
      document.getElementById("insightEmptyState").innerHTML = `<div class="card">${emptyStateHtml("pie-chart", "Belum ada transaksi.", "Grafik akan muncul otomatis setelah kamu mulai menambahkan transaksi.")}</div>`;
      refreshIcons();
      return;
    }
    document.getElementById("insightContent").style.display = "block";
    document.getElementById("insightEmptyState").innerHTML = "";
    const data = filteredTx();
    const catMap = flattenCategories(cache.categories);
    renderDonutChart(data, catMap);
    renderTrendChart(data);
    renderComparisonChart(data);
    renderCategoryBreakdown(data, catMap);
    renderAccountBreakdown(data);
    renderMerchantBreakdown(data);
    refreshIcons();
  }

  function periodStats(data) {
    let income = 0, expense = 0, saved = 0;
    data.forEach((t) => {
      if (t.type === "income") income += t.amount;
      else if (t.type === "expense") expense += t.amount;
      else if (t.type === "transfer") {
        if (t.toSavingsId) saved += t.amount;
        if (t.fromSavingsId) saved -= t.amount;
      }
    });
    return { income, expense, net: income - expense, saved };
  }

  function chartOrEmpty(wrapId, canvasId, hasData) {
    const wrap = document.getElementById(wrapId);
    if (!wrap) return null;
    if (!hasData) { wrap.innerHTML = emptyStateHtml("bar-chart-2", "Tidak ada data.", "Tidak ada transaksi pada periode ini."); return null; }
    if (!document.getElementById(canvasId)) wrap.innerHTML = `<canvas id="${canvasId}"></canvas>`;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    return canvas.getContext("2d");
  }

  function renderDonutChart(data, catMap) {
    const exp = data.filter((t) => t.type === "expense");
    const ctx = chartOrEmpty("donutWrap", "donutChart", exp.length > 0);
    const donutMeta = document.getElementById("inzDonutMeta");
    const legendEl = document.getElementById("inzDonutLegend");
    const memoEl = document.getElementById("inzDonutMemo");
    const stampEl = document.getElementById("inzDonutStamp");
    const donutSub = document.getElementById("inzDonutSub");
    if (!ctx) {
      if (donutMeta) donutMeta.textContent = "—";
      if (legendEl) legendEl.innerHTML = "";
      if (memoEl) { memoEl.innerHTML = ""; memoEl.hidden = true; }
      if (stampEl) stampEl.hidden = true;
      if (donutSub) donutSub.textContent = "";
      return;
    }
    const byCat = {};
    exp.forEach((t) => { const c = resolveCategory(t, catMap); byCat[c.name] = (byCat[c.name] || 0) + t.amount; });
    const labels = Object.keys(byCat);
    const totalExp = labels.reduce((s, l) => s + byCat[l], 0);
    const pal = chartPalette(labels.length);
    if (donutMeta) donutMeta.textContent = `${labels.length} kategori`;
    if (legendEl) legendEl.innerHTML = labels.map((l, i) => `<span class="inz-legend-tag"><i style="background:${pal[i % pal.length]}"></i>${escapeHtml(l)}</span>`).join("");
    const top3 = labels.map((l) => ({ name: l, total: byCat[l] })).sort((a, b) => b.total - a.total).slice(0, 3);
    const top3Share = totalExp > 0 ? Math.round((top3.reduce((s, x) => s + x.total, 0) / totalExp) * 100) : 0;
    if (donutSub) donutSub.textContent = `Distribusi beban dana periode ini • Total ${formatRupiah(totalExp)}`;
    if (memoEl) {
      memoEl.hidden = false;
      memoEl.innerHTML = `<b>💡 Insight Scrapbook:</b><p>${top3.map((x) => escapeHtml(x.name)).join(", ")} menyerap <b>${top3Share}%</b> total pengeluaran periode ini!</p>`;
    }
    if (stampEl) {
      const hemat = top3Share >= 50;
      stampEl.textContent = hemat ? "PERLU HEMAT" : "ANALISIS SEHAT";
      stampEl.classList.toggle("bad", hemat);
      stampEl.hidden = false;
    }
    const wrapEl = document.getElementById("donutWrap");
    if (wrapEl && !document.getElementById("inzDonutCenter")) {
      wrapEl.insertAdjacentHTML("beforeend", '<div class="inz-donut-center" id="inzDonutCenter" aria-hidden="true"></div>');
    }
    const centerEl = document.getElementById("inzDonutCenter");
    if (centerEl) centerEl.innerHTML = `<span>TOTAL BEBAN</span><strong>${labels.length} Kat</strong><b>${formatRupiah(totalExp)}</b>`;
    trackChart(new Chart(ctx, { type: "doughnut", data: { labels, datasets: [{ data: labels.map((l) => byCat[l]), backgroundColor: pal, borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, animation: { duration: 800, easing: "easeOutQuart" }, plugins: { legend: { display: false }, tooltip: { backgroundColor: "rgba(0,0,0,0.8)", cornerRadius: 8, padding: 10 } } } }));
  }

  function renderTrendChart(data) {
    const accIds = new Set((cache.accounts || []).map((a) => a.id));
    const savIds = new Set((cache.savingsTargets || []).map((s) => s.id));
    const rel = data
      .filter((t) => DataStore.computeTxWealthDelta(t, accIds, savIds) !== 0 || t.type === "income" || t.type === "expense")
      .slice()
      .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
    const ctx = chartOrEmpty("trendWrap", "trendChart", rel.length > 0 || (cache.accounts || []).length > 0);
    const trendMeta = document.getElementById("inzTrendMeta");
    const trendRange0 = document.getElementById("inzTrendRange");
    if (!ctx) { if (trendMeta) trendMeta.textContent = "—"; if (trendRange0) trendRange0.textContent = ""; return; }

    // Saldo kumulatif dihitung dari total kekayaan (Dompet + Tabungan) sehingga
    // transfer internal antar dompet maupun setor/tarik tabungan tidak mengubah
    // saldo total, dan angka akhirnya persis sama dengan total "Berdasarkan Akun".
    const initialAccounts = (cache.accounts || []).reduce((sum, a) => sum + (Number(a.initialBalance) || 0), 0);
    const initialSavings = (cache.savingsTargets || []).reduce((sum, s) => sum + (Number(s.currentAmount) || 0), 0);
    const bounds = _rangeBoundsISO(state.range, state.customStart, state.customEnd);
    let running = initialAccounts + initialSavings;
    if (bounds) {
      (cache.tx || []).forEach((t) => {
        if (String(t.date).slice(0, 10) < bounds.start) {
          running += DataStore.computeTxWealthDelta(t, accIds, savIds);
        }
      });
    }

    let points;
    if (rel.length === 0) {
      const fallbackDate = bounds ? bounds.start : todayISO();
      points = [{ x: fallbackDate, y: running }];
    } else {
      const byDate = {};
      rel.forEach((t) => {
        const d = String(t.date).slice(0, 10);
        byDate[d] = (byDate[d] || 0) + DataStore.computeTxWealthDelta(t, accIds, savIds);
      });
      const dates = Object.keys(byDate).sort();
      points = dates.map((d) => { running += byDate[d]; return { x: d, y: running }; });
    }
    const wealthNow = DataStore.computeTotalWealth(cache.tx, cache.accounts, cache.savingsTargets);
    const shownFinal = (!bounds || bounds.end >= todayISO()) ? wealthNow.total : points[points.length - 1].y;
    if (trendMeta) trendMeta.textContent = `Saldo ${formatRupiah(shownFinal)}`;
    const trendRange = document.getElementById("inzTrendRange");
    if (trendRange) {
      trendRange.textContent = points.length > 1
        ? `Periode ${formatDateShort(points[0].x)} – ${formatDateShort(points[points.length - 1].x)}`
        : (points.length === 1 ? `Posisi ${formatDateShort(points[0].x)}` : "");
    }
    trackChart(new Chart(ctx, { type: "line", data: { labels: points.map((p) => formatDateShort(p.x)), datasets: [{ label: "Saldo Kumulatif", data: points.map((p) => p.y), borderColor: chartIncomeColor("#22C55E"), backgroundColor: chartIncomeFill(), tension: .3, fill: true, pointRadius: 3, pointHoverRadius: 5 }] }, options: { responsive: true, maintainAspectRatio: false, animation: { duration: 800, easing: "easeOutQuart" }, plugins: { legend: { display: false }, tooltip: { backgroundColor: "rgba(0,0,0,0.8)", cornerRadius: 8, padding: 10 } }, scales: { y: { grid: { color: chartGrid("rgba(0,0,0,0.04)") } }, x: { grid: { display: false } } }, hover: { mode: "index", intersect: false } } }));
  }

  function renderComparisonChart(data) {
    const { income, expense } = periodStats(data);
    const net = income - expense;
    const cmpMeta = document.getElementById("inzCmpMeta");
    const subEl = document.getElementById("inzCmpSub");
    const numsEl = document.getElementById("inzCmpNums");
    const fillEl = document.getElementById("inzCmpFill");
    const leftEl = document.getElementById("inzCmpLeft");
    const rightEl = document.getElementById("inzCmpRight");
    if (!numsEl || !fillEl || !leftEl || !rightEl) return;
    if (income <= 0 && expense <= 0) {
      if (cmpMeta) cmpMeta.textContent = "—";
      if (subEl) subEl.textContent = "Belum ada pemasukan maupun pengeluaran pada periode ini.";
      numsEl.textContent = `${formatRupiah(0)} / ${formatRupiah(0)}`;
      fillEl.style.width = "0%";
      fillEl.classList.remove("warn", "bad");
      leftEl.textContent = "Beban Terpakai: —";
      rightEl.textContent = "Sisa Cadangan Kas: —";
      rightEl.classList.remove("up");
    } else {
      const pct = income > 0 ? Math.round((expense / income) * 100) : 100;
      const label = income <= 0 ? "Kritis" : (pct < 80 ? "Aman" : (pct <= 100 ? "Waspada" : "Kritis"));
      if (cmpMeta) cmpMeta.textContent = income > 0 ? `Status: ${label} (${pct}%)` : "Status: Kritis";
      if (subEl) {
        if (income <= 0) {
          subEl.textContent = `Status Kritis: ada pengeluaran ${formatRupiah(expense)} tanpa pemasukan tercatat pada periode ini.`;
        } else if (pct < 80) {
          subEl.textContent = `Status Aman: pengeluaran (${pct}%) terkontrol di bawah batas sehat 80% pemasukan.`;
        } else if (pct <= 100) {
          subEl.textContent = `Status Waspada: pengeluaran sudah mencapai ${pct}% pemasukan (melewati batas aman 80%).`;
        } else {
          subEl.textContent = `Status Kritis: pengeluaran mencapai ${pct}% pemasukan, defisit sebesar ${formatRupiah(expense - income)}.`;
        }
      }
      numsEl.textContent = `${formatRupiah(expense)} / ${formatRupiah(income)}`;
      fillEl.style.width = `${Math.min(pct, 100)}%`;
      fillEl.classList.toggle("warn", income > 0 && pct >= 80 && pct <= 100);
      fillEl.classList.toggle("bad", income <= 0 || pct > 100);
      leftEl.textContent = income > 0 ? `Beban Terpakai: ${pct}%` : "Beban Terpakai: tanpa pemasukan";
      rightEl.textContent = net >= 0
        ? `Sisa Cadangan Kas: ${income > 0 ? Math.max(0, 100 - pct) : 0}% (${formatRupiah(net)})`
        : `Defisit: ${formatRupiah(Math.abs(net))}`;
      rightEl.classList.toggle("up", net >= 0);
    }

    // Bar chart perbandingan antar bulan (hingga 6 bulan terakhir dari seluruh riwayat / rentang aktif)
    const sourceTx = (state.range === "year" || state.range === "custom") ? data : (cache.tx || []);
    const byMonth = {};
    sourceTx.forEach((t) => {
      if (t.type !== "income" && t.type !== "expense") return;
      const m = String(t.date || "").slice(0, 7);
      if (!m) return;
      byMonth[m] = byMonth[m] || { income: 0, expense: 0 };
      byMonth[m][t.type] += t.amount;
    });
    const months = Object.keys(byMonth).sort().slice(-6);
    const barCtx = chartOrEmpty("monthCompareWrap", "monthCompareChart", months.length > 0);
    if (barCtx) {
      const mNames = { "01": "Jan", "02": "Feb", "03": "Mar", "04": "Apr", "05": "Mei", "06": "Jun", "07": "Jul", "08": "Agu", "09": "Sep", "10": "Okt", "11": "Nov", "12": "Des" };
      const labels = months.map((m) => { const [y, mm] = m.split("-"); return `${mNames[mm] || mm} '${String(y).slice(-2)}`; });
      trackChart(new Chart(barCtx, {
        type: "bar",
        data: {
          labels,
          datasets: [
            { label: "Pemasukan", data: months.map((m) => byMonth[m].income), backgroundColor: chartIncomeBar(), borderRadius: 6 },
            { label: "Pengeluaran", data: months.map((m) => byMonth[m].expense), backgroundColor: chartExpenseBar(), borderRadius: 6 },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 700, easing: "easeOutQuart" },
          plugins: {
            legend: { position: "bottom", labels: { boxWidth: 8, font: { size: 11 } } },
            tooltip: { backgroundColor: "rgba(0,0,0,0.8)", cornerRadius: 8, padding: 10 },
          },
          scales: {
            y: { beginAtZero: true, grid: { color: chartGrid("rgba(0,0,0,0.04)") } },
            x: { grid: { display: false } },
          },
        },
      }));
    }
  }

  function renderCategoryBreakdown(data, catMap) {
    const list = document.getElementById("categoryBreakdownList");
    const rel = data.filter((t) => t.type !== "transfer");
    const byId = {};
    rel.forEach((t) => {
      const c = resolveCategory(t, catMap);
      byId[c.id] = byId[c.id] || { total: 0, type: t.type, name: c.name, emoji: c.emoji };
      byId[c.id].total += t.amount;
    });
    const ids = Object.keys(byId);
    const catMeta0 = document.getElementById("inzCatMeta");
    if (ids.length === 0) {
      list.innerHTML = `<p class="muted-note">Tidak ada data untuk filter ini.</p>`;
      if (catMeta0) catMeta0.textContent = "0 pos";
      return;
    }
    const arr = ids.map((id) => ({ id, ...byId[id] }));
    const sortFn = (a, b) => {
      if (sort === "amount_desc") return b.total - a.total;
      if (sort === "amount_asc") return a.total - b.total;
      if (sort === "name_asc") return a.name.localeCompare(b.name, "id");
      if (sort === "name_desc") return b.name.localeCompare(a.name, "id");
      return b.total - a.total;
    };
    const rowHtml = (item, rank) => {
      const grpTotal = item.type === "income" ? incTotal : expTotal;
      const pct = grpTotal > 0 ? Math.round((item.total / grpTotal) * 100) : 0;
      const bar = Math.max(4, Math.round((item.total / maxTotal) * 100));
      const sub = item.type === "expense" && rank !== null && rank < 3
        ? `Pos Terbesar #${rank + 1}`
        : `${item.type === "income" ? "Pemasukan" : "Pengeluaran"} · ${pct}%`;
      return `
      <div class="account-row clickable ${item.type}" data-cat-id="${item.id}">
        <div class="account-logo"><span class="emo">${item.emoji}</span></div>
        <div class="account-info"><div class="acc-name">${escapeHtml(item.name)}</div><div class="acc-type">${escapeHtml(sub)}</div></div>
        <div class="inz-catval">
          <div class="account-balance">${formatRupiah(item.total)}</div>
          <div class="inz-minibar"><i style="width:${bar}%"></i></div>
        </div>
      </div>`;
    };
    const groupLabel = (label, count) => `<div class="cat-group-label">${escapeHtml(label)} <span>${count}</span></div>`;
    const income = arr.filter((i) => i.type === "income").sort(sortFn);
    const expense = arr.filter((i) => i.type === "expense").sort(sortFn);
    const incTotal = income.reduce((s, i) => s + i.total, 0);
    const expTotal = expense.reduce((s, i) => s + i.total, 0);
    const maxTotal = Math.max(1, ...arr.map((i) => i.total));
    const catMeta = document.getElementById("inzCatMeta");
    if (catMeta) catMeta.textContent = `${arr.length} pos`;
    let html = "";
    if (income.length) html += groupLabel("Pemasukan", income.length) + income.map((it) => rowHtml(it, null)).join("");
    if (expense.length) {
      html += groupLabel("Pengeluaran", expense.length);
      const shown = expense.slice(0, 5), rest = expense.slice(5);
      html += shown.map((it, ix) => rowHtml(it, ix)).join("");
      if (rest.length > 0) {
        html += `<div class="inz-more" hidden>${rest.map((it, ix) => rowHtml(it, ix + 5)).join("")}</div>
        <button class="inz-toggle" type="button" id="inzCatToggle"><span>Lihat ${rest.length} kategori lainnya ▼</span></button>`;
      }
    }
    list.innerHTML = html;
    const toggle = document.getElementById("inzCatToggle");
    if (toggle) toggle.addEventListener("click", () => {
      const more = list.querySelector(".inz-more");
      const label = toggle.querySelector("span");
      if (!more) return;
      if (more.hasAttribute("hidden")) {
        more.removeAttribute("hidden");
        if (label) label.textContent = "Tutup kategori ▲";
      } else {
        more.setAttribute("hidden", "");
        if (label) label.textContent = `Lihat ${rest.length} kategori lainnya ▼`;
      }
    });
    list.querySelectorAll("[data-cat-id]").forEach((row) => {
      row.addEventListener("click", () => Router.navigate("insight-detail", { kind: "category", id: row.dataset.catId }));
    });
  }

  function renderAccountBreakdown(data) {
    const list = document.getElementById("accountBreakdownList");
    const accMeta = document.getElementById("inzAccMeta");
    const hasSavings = (cache.savingsTargets || []).length > 0;
    if (cache.accounts.length === 0 && !hasSavings) {
      list.innerHTML = `<p class="muted-note">Belum ada akun.</p>`;
      if (accMeta) accMeta.textContent = "0 akun";
      return;
    }
    const arr = cache.accounts.map((a) => {
      const bal = DataStore.computeAccountBalance(cache.tx, a);
      return { ...a, bal };
    });
    if (sort === "amount_desc") arr.sort((a, b) => b.bal - a.bal);
    else if (sort === "amount_asc") arr.sort((a, b) => a.bal - b.bal);
    else if (sort === "name_asc") arr.sort((a, b) => a.name.localeCompare(b.name, "id"));
    else if (sort === "name_desc") arr.sort((a, b) => b.name.localeCompare(a.name, "id"));
    const wealth = DataStore.computeTotalWealth(cache.tx, cache.accounts, cache.savingsTargets);
    const totalBal = wealth.total;
    if (accMeta) accMeta.textContent = `Total ${formatRupiah(totalBal)}`;
    let rowsHtml = arr.map((a) => {
      const share = totalBal > 0 && a.bal > 0 ? ` · ${Math.round((a.bal / totalBal) * 100)}%` : "";
      return `<div class="account-row clickable" data-acc-id="${a.id}">${accountLogoMarkup(a)}<div class="account-info"><div class="acc-name">${escapeHtml(a.name)}</div><div class="acc-type">Dompet${share}</div></div><div class="account-balance ${a.bal < 0 ? "neg" : ""}">${formatRupiah(a.bal)}</div></div>`;
    }).join("");
    if (hasSavings || wealth.tabungan !== 0) {
      const savShare = totalBal > 0 && wealth.tabungan > 0 ? ` · ${Math.round((wealth.tabungan / totalBal) * 100)}%` : "";
      rowsHtml += `<div class="account-row" data-savings-summary="1"><div class="account-logo" style="width:30px;height:30px;"><i data-lucide="piggy-bank"></i></div><div class="account-info"><div class="acc-name">Total Tabungan</div><div class="acc-type">${(cache.savingsTargets || []).length} target${savShare}</div></div><div class="account-balance ${wealth.tabungan < 0 ? "neg" : ""}">${formatRupiah(wealth.tabungan)}</div></div>`;
    }
    list.innerHTML = rowsHtml;
    list.querySelectorAll("[data-acc-id]").forEach((row) => {
      row.addEventListener("click", () => Router.navigate("insight-detail", { kind: "account", id: row.dataset.accId }));
    });
  }

  function renderMerchantBreakdown(data) {
    const username = cache.username;
    const list = document.getElementById("merchantBreakdownList");
    if (!list) return;
    const merchMeta = document.getElementById("inzMerchMeta");
    const merchNote = document.getElementById("inzMerchNote");
    DataStore.getMerchants(username).then((merchants) => {
      const legacyList = merchants || [];
      const expenses = data.filter((t) => t.type === "expense");
      const byMerchant = {};
      expenses.forEach((t) => {
        const mName = resolveMerchantName(t, legacyList);
        if (!mName) return;
        const key = mName.toLowerCase();
        if (!byMerchant[key]) {
          const matchedLegacy = legacyList.find((m) => (t.merchantId && m.id === t.merchantId) || String(m.name || "").trim().toLowerCase() === key) || null;
          byMerchant[key] = { key, total: 0, count: 0, name: mName, merchant: matchedLegacy };
        }
        byMerchant[key].total += t.amount;
        byMerchant[key].count += 1;
      });
      const arr = Object.values(byMerchant);
      if (arr.length === 0) {
        list.innerHTML = `<p class="muted-note">Tidak ada pengeluaran dengan merchant pada periode ini.</p>`;
        if (merchMeta) merchMeta.textContent = "0 merchant";
        if (merchNote) merchNote.hidden = true;
        return;
      }
      if (merchMeta) merchMeta.textContent = `${arr.length} merchant`;
      const totalExpense = arr.reduce((sum, item) => sum + item.total, 0);

      if (sort === "amount_desc") arr.sort((a, b) => b.total - a.total);
      else if (sort === "amount_asc") arr.sort((a, b) => a.total - b.total);
      else if (sort === "name_asc") arr.sort((a, b) => a.name.localeCompare(b.name, "id"));
      else if (sort === "name_desc") arr.sort((a, b) => b.name.localeCompare(a.name, "id"));
      else arr.sort((a, b) => b.total - a.total);

      list.innerHTML = arr.map((item) => {
        const logo = item.merchant && item.merchant.logo
          ? `<div class="account-logo" style="width:30px;height:30px;"><img src="${item.merchant.logo}" alt="${escapeHtml(item.name)}" loading="lazy"></div>`
          : `<div class="account-logo" style="width:30px;height:30px;"><i data-lucide="store"></i></div>`;
        const pct = totalExpense > 0 ? Math.round((item.total / totalExpense) * 100) : 0;
        return `<div class="account-row clickable" data-merchant-name="${escapeHtml(item.name)}">
          ${logo}
          <div class="account-info"><div class="acc-name">${escapeHtml(item.name)}</div><div class="acc-type">${item.count} transaksi · ${pct}%</div></div>
          <div class="account-balance">${formatRupiah(item.total)}</div>
        </div>`;
      }).join("");
      refreshIcons();
      if (merchNote) {
        const top = arr[0];
        const topShare = totalExpense > 0 ? Math.round((top.total / totalExpense) * 100) : 0;
        merchNote.hidden = false;
        merchNote.innerHTML = `<span aria-hidden="true">📌</span><p>Merchant didominasi <b>${escapeHtml(top.name)}</b> (${top.count} transaksi · ${topShare}%).</p>`;
      }
      list.querySelectorAll("[data-merchant-name]").forEach((row) => {
        row.addEventListener("click", () => Router.navigate("insight-detail", { kind: "merchant", id: row.dataset.merchantName }));
      });
    }).catch((err) => {
      console.error("[Insight] load merchants error:", err);
    });
  }

  return { render };
})();

