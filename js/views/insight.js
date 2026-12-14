const InsightView = (function () {
  let state = { range: "month", customStart: null, customEnd: null };
  let sort = "date_desc";
  let cache = { tx: [], accounts: [], categories: { income: [], expense: [] }, savingsTargets: [] };

  let mState = {
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    tab: "semua",
    compareMode: "same-date",
    nwRange: "3B",
    amTab: "akun",
    mobMerchExpanded: false,
  };
  const FULL_MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const SHORT_MONTHS_UP = ["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGU", "SEP", "OKT", "NOV", "DES"];
  const DONUT_COLORS = ["#E07A50", "#4C653D", "#D99B26", "#3B6E8C", "#8C5E8A", "#9A9284"];

  function isMobileLayout() {
    return window.innerWidth <= 900;
  }

  function formatRupiahSpaced(amount) {
    const n = Math.round(Number(amount) || 0);
    const sign = n < 0 ? "-" : "";
    return sign + "Rp " + Math.abs(n).toLocaleString("id-ID");
  }

  function render(root, session) {
    const username = session.username;
    if (isMobileLayout()) {
      renderMobile(root, username);
      return;
    }

    root.innerHTML = `
      <div class="cfe-page">
        <header class="cfd-header" style="flex-wrap:wrap;">
          <div class="cfd-header-left">
            <p class="cfd-eyebrow">
              <span class="cfd-eyebrow-brand">CFLOWZ</span> · LAPORAN BULANAN
            </p>
            <h1 class="cfd-greeting">Insight &amp; <em>Evaluasi.</em></h1>
          </div>

          <div class="cfe-controls">
            <div class="cfe-month-stepper">
              <button type="button" id="cfePrevMonthBtn" aria-label="Bulan sebelumnya" class="cfe-step-btn">
                <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">chevron_left</span>
              </button>
              <span id="cfeMonthLabel" class="cfe-month-label">${SHORT_MONTHS_UP[mState.month]} ${mState.year}</span>
              <button type="button" id="cfeNextMonthBtn" aria-label="Bulan berikutnya" class="cfe-step-btn">
                <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">chevron_right</span>
              </button>
            </div>

            <div class="cfe-tabs" role="tablist" aria-label="Filter jenis transaksi">
              <button type="button" role="tab" aria-selected="${mState.tab === "semua"}" data-rapor-tab="semua" class="cfe-tab-btn ${mState.tab === "semua" ? "is-active" : ""}">Semua</button>
              <button type="button" role="tab" aria-selected="${mState.tab === "pengeluaran"}" data-rapor-tab="pengeluaran" class="cfe-tab-btn ${mState.tab === "pengeluaran" ? "is-active" : ""}">Pengeluaran</button>
              <button type="button" role="tab" aria-selected="${mState.tab === "pemasukan"}" data-rapor-tab="pemasukan" class="cfe-tab-btn ${mState.tab === "pemasukan" ? "is-active" : ""}">Pemasukan</button>
            </div>
          </div>
        </header>

        <div id="cfeBody" style="display:flex;flex-direction:column;gap:20px;">
          <div class="cfe-grid-12">
            <div class="cfe-rapor-card" style="min-height:280px;justify-content:center;align-items:center;color:var(--cf-muted);font-size:13px;">Memuat rapor...</div>
            <div class="cfe-donut-card" style="min-height:280px;justify-content:center;align-items:center;color:var(--cf-muted);font-size:13px;">Memuat rincian kategori...</div>
          </div>
        </div>
      </div>`;

    document.getElementById("cfePrevMonthBtn").addEventListener("click", () => {
      mState.month -= 1;
      if (mState.month < 0) { mState.month = 11; mState.year -= 1; }
      renderDesktopSections();
    });
    document.getElementById("cfeNextMonthBtn").addEventListener("click", () => {
      mState.month += 1;
      if (mState.month > 11) { mState.month = 0; mState.year += 1; }
      renderDesktopSections();
    });
    document.querySelectorAll(".cfe-tab-btn[data-rapor-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mState.tab = btn.getAttribute("data-rapor-tab") || "semua";
        document.querySelectorAll(".cfe-tab-btn[data-rapor-tab]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-selected", String(b === btn));
        });
        renderDesktopSections();
      });
    });

    Promise.all([
      DataStore.getTransactions(username),
      DataStore.getAccounts(username),
      DataStore.getCategories(username),
      DataStore.getSavingsTargets(username),
      DataStore.getMerchants(username),
    ]).then(([tx, accounts, categories, savingsTargets, merchants]) => {
      cache = { tx: tx || [], accounts: accounts || [], categories: categories || { income: [], expense: [] }, savingsTargets: savingsTargets || [], merchants: merchants || [], username };
      renderDesktopSections();
    }).catch((err) => {
      console.error("[Insight] desktop load error:", err);
      Toast.error("Gagal memuat data evaluasi.");
    });
  }

  function openDesktopDetailModal(title, innerHtml) {
    if (typeof Modal === "undefined") return;
    Modal.open(`
      <div class="cfe-sheet-modal">
        <header class="cfe-sheet-head">
          <h3 class="cfe-sheet-title">${escapeHtml(title)}</h3>
          <button class="cfd-qp-close" id="cfeModalClose" type="button" aria-label="Tutup" style="width:32px;height:32px;">
            <span class="material-symbols-outlined" style="font-size:17px;" aria-hidden="true">close</span>
          </button>
        </header>
        <div style="display:flex;flex-direction:column;gap:14px;">${innerHtml}</div>
      </div>`);
    const closeBtn = document.getElementById("cfeModalClose");
    if (closeBtn) closeBtn.onclick = Modal.close;
  }

  function renderDesktopSections() {
    const body = document.getElementById("cfeBody");
    const monthLabel = document.getElementById("cfeMonthLabel");
    if (!body || !monthLabel) return;

    const y = mState.year;
    const m = mState.month;
    const mk = monthKey(y, m);
    const monthName = FULL_MONTHS[m];
    const monthShort = SHORT_MONTHS_UP[m];
    monthLabel.textContent = `${monthShort} ${y}`;

    const prevM = m === 0 ? 11 : m - 1;
    const prevY = m === 0 ? y - 1 : y;
    const prevMk = monthKey(prevY, prevM);
    const prevMonthName = FULL_MONTHS[prevM];

    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const prevDaysInMonth = new Date(prevY, prevM + 1, 0).getDate();
    const now = new Date();
    const isCurrentMonth = now.getFullYear() === y && now.getMonth() === m;
    const elapsedDays = isCurrentMonth ? now.getDate() : daysInMonth;

    const allTx = cache.tx || [];
    const monthTx = allTx.filter((t) => String(t.date || "").startsWith(mk));
    const prevMonthTx = allTx.filter((t) => String(t.date || "").startsWith(prevMk));
    const catMap = flattenCategories(cache.categories);

    let income = 0, expense = 0;
    const byDayExpense = {};
    const byDayIncome = {};
    monthTx.forEach((t) => {
      if (t.type === "income") {
        income += t.amount;
        const d = parseInt(String(t.date).slice(8, 10), 10);
        byDayIncome[d] = (byDayIncome[d] || 0) + t.amount;
      } else if (t.type === "expense") {
        expense += t.amount;
        const d = parseInt(String(t.date).slice(8, 10), 10);
        byDayExpense[d] = (byDayExpense[d] || 0) + t.amount;
      }
    });

    const activeFlowType = mState.tab === "pemasukan" ? "income" : "expense";
    const heroPrimaryLabel = mState.tab === "pemasukan" ? "Pemasukan" : "Pengeluaran";
    const heroPrimaryVal = mState.tab === "pemasukan" ? income : expense;
    const heroSecondaryLabel = mState.tab === "pemasukan" ? "Pengeluaran" : "Pemasukan";
    const heroSecondaryVal = mState.tab === "pemasukan" ? expense : income;
    const net = income - expense;

    let prevExpSame = 0, prevExpFull = 0, prevIncSame = 0, prevIncFull = 0;
    prevMonthTx.forEach((t) => {
      const d = parseInt(String(t.date).slice(8, 10), 10);
      if (t.type === "expense") {
        prevExpFull += t.amount;
        if (d <= elapsedDays) prevExpSame += t.amount;
      } else if (t.type === "income") {
        prevIncFull += t.amount;
        if (d <= elapsedDays) prevIncSame += t.amount;
      }
    });
    const prevHeroRef = mState.tab === "pemasukan" ? prevIncFull : prevExpFull;
    let vsLastText = "–";
    if (prevHeroRef > 0 && heroPrimaryVal > 0) {
      const diffPct = Math.round(((heroPrimaryVal - prevHeroRef) / prevHeroRef) * 100);
      vsLastText = `${diffPct >= 0 ? "+" : ""}${diffPct}%`;
    }

    const avgPerDay = Math.round(heroPrimaryVal / Math.max(1, elapsedDays));
    const dayMap = mState.tab === "pemasukan" ? byDayIncome : byDayExpense;
    const peakEntry = Object.entries(dayMap).sort((a, b) => b[1] - a[1])[0];
    const peakDayText = peakEntry ? `Hari tertinggi · ${peakEntry[0]} ${monthShort.charAt(0) + monthShort.slice(1).toLowerCase()}` : "Hari tertinggi · –";
    const peakDayVal = peakEntry ? formatRupiahSpaced(peakEntry[1]) : "Rp 0";

    // Category aggregation
    const catTotals = {};
    monthTx.filter((t) => t.type === activeFlowType).forEach((t) => {
      const c = resolveCategory(t, catMap);
      if (!catTotals[c.name]) catTotals[c.name] = { name: c.name, emoji: c.emoji || "📦", total: 0, txs: [] };
      catTotals[c.name].total += t.amount;
      catTotals[c.name].txs.push(t);
    });
    const sortedCats = Object.values(catTotals).sort((a, b) => b.total - a.total);
    const totalCatAmt = sortedCats.reduce((s, c) => s + c.total, 0);

    const top5 = sortedCats.slice(0, 5);
    const restCats = sortedCats.slice(5);
    const donutSlices = top5.map((c, idx) => ({
      key: `cat-${idx}`,
      name: c.name,
      total: c.total,
      pct: totalCatAmt > 0 ? Math.round((c.total / totalCatAmt) * 100) : 0,
      color: DONUT_COLORS[idx],
      txs: c.txs,
      isMerged: false,
    }));
    if (restCats.length > 0) {
      const restTotal = restCats.reduce((s, c) => s + c.total, 0);
      donutSlices.push({
        key: "cat-merged",
        name: `Lainnya · ${restCats.length} kat.`,
        total: restTotal,
        pct: totalCatAmt > 0 ? Math.round((restTotal / totalCatAmt) * 100) : 0,
        color: DONUT_COLORS[5],
        txs: restCats.flatMap((c) => c.txs),
        isMerged: true,
        children: restCats,
      });
    }

    const CIRC = 339.29;
    let offsetAcc = 0;
    const gap = donutSlices.length > 1 ? 2.7 : 0;
    const donutCirclesHtml = donutSlices.map((sl) => {
      const segLen = Math.max(2, (totalCatAmt > 0 ? (sl.total / totalCatAmt) * CIRC : 0) - gap);
      const dashOffset = -offsetAcc;
      offsetAcc += segLen + gap;
      return `<circle data-donut-key="${sl.key}" cx="180" cy="114" r="54" fill="none" stroke="${sl.color}" stroke-width="15" stroke-dasharray="${segLen.toFixed(2)} ${CIRC}" stroke-dashoffset="${dashOffset.toFixed(2)}" stroke-linecap="butt" style="cursor:pointer;"></circle>`;
    }).join("");

    const calloutSlots = [
      { poly: "230,78 244,58 256,58", dot: [230, 78], pos: "right:0;top:42px;" },
      { poly: "218,162 238,180 256,180", dot: [218, 162], pos: "right:0;top:166px;" },
      { poly: "150,168 130,186 98,186", dot: [150, 168], pos: "left:0;top:170px;" },
      { poly: "122,128 106,130 92,130", dot: [122, 128], pos: "left:0;top:114px;" },
      { poly: "124,88 108,76 92,76", dot: [124, 88], pos: "left:0;top:60px;" },
      { poly: "154,58 138,26 98,26", dot: [154, 58], pos: "left:0;top:10px;" },
    ];
    const calloutLinesHtml = donutSlices.map((sl, i) => {
      const slot = calloutSlots[i];
      if (!slot) return "";
      return `<polyline points="${slot.poly}" fill="none" stroke="#666158" stroke-width="1"></polyline><circle cx="${slot.dot[0]}" cy="${slot.dot[1]}" r="2.5" fill="${sl.color}"></circle>`;
    }).join("");
    const calloutBtnsHtml = donutSlices.map((sl, i) => {
      const slot = calloutSlots[i];
      if (!slot) return "";
      return `
        <button type="button" data-donut-key="${sl.key}" class="cfe-donut-callout" style="${slot.pos}">
          <span class="cfe-donut-callout-name">${escapeHtml(sl.name)}</span>
          <span class="cfe-donut-callout-meta">${formatRupiahSpaced(sl.total)} · ${sl.pct}%</span>
        </button>`;
    }).join("");

    // Account breakdown
    const accStats = (cache.accounts || []).map((a, idx) => {
      let inc = 0, exp = 0;
      const txs = [];
      monthTx.forEach((t) => {
        if (t.accountId === a.id || t.fromAccountId === a.id || t.toAccountId === a.id) {
          txs.push(t);
          if (t.type === "income" && t.accountId === a.id) inc += t.amount;
          if (t.type === "expense" && t.accountId === a.id) exp += t.amount;
        }
      });
      return { acc: a, inc, exp, txs, bal: DataStore.computeAccountBalance(allTx, a), color: DONUT_COLORS[idx % DONUT_COLORS.length] };
    });
    const totalAccExp = accStats.reduce((s, a) => s + a.exp, 0);
    const activeAccExp = accStats.filter((a) => a.exp > 0);
    const accBarHtml = totalAccExp > 0
      ? activeAccExp.map((a) => `<div style="height:100%;width:${((a.exp / totalAccExp) * 100).toFixed(1)}%;background:${a.color};" title="${escapeHtml(a.acc.name)}"></div>`).join("")
      : `<div style="height:100%;width:100%;background:var(--cf-border);"></div>`;
    const accLegendHtml = activeAccExp.map((a) => {
      const pct = Math.round((a.exp / totalAccExp) * 100);
      return `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:8px;height:8px;border-radius:50%;background:${a.color};"></span>${escapeHtml(a.acc.name)} ${pct}%</span>`;
    }).join("");

    // Merchant breakdown
    const merchMap = {};
    monthTx.filter((t) => t.type === "expense").forEach((t) => {
      const mName = resolveMerchantName(t, cache.merchants || []);
      if (!mName) return;
      const key = mName.toLowerCase();
      if (!merchMap[key]) merchMap[key] = { name: mName, total: 0, count: 0, txs: [] };
      merchMap[key].total += t.amount;
      merchMap[key].count += 1;
      merchMap[key].txs.push(t);
    });
    const merchStats = Object.values(merchMap).sort((a, b) => b.total - a.total).map((mItem, idx) => ({
      ...mItem,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
    }));
    const totalMerchExp = merchStats.reduce((s, mItem) => s + mItem.total, 0);
    const merchBarHtml = totalMerchExp > 0
      ? merchStats.slice(0, 6).map((mItem) => `<div style="height:100%;width:${((mItem.total / totalMerchExp) * 100).toFixed(1)}%;background:${mItem.color};" title="${escapeHtml(mItem.name)}"></div>`).join("")
      : `<div style="height:100%;width:100%;background:var(--cf-border);"></div>`;
    const merchLegendHtml = merchStats.slice(0, 5).map((mItem) => {
      const pct = totalMerchExp > 0 ? Math.round((mItem.total / totalMerchExp) * 100) : 0;
      return `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:8px;height:8px;border-radius:50%;background:${mItem.color};"></span>${escapeHtml(mItem.name)} ${pct}%</span>`;
    }).join("");

    // Comparison
    const cmpPrev = mState.compareMode === "full-month" ? prevExpFull : prevExpSame;
    const cmpCurr = expense;
    const cmpMax = Math.max(1, cmpPrev, cmpCurr);
    const prevBarH = cmpPrev > 0 ? Math.max(8, Math.round((cmpPrev / cmpMax) * 96)) : 8;
    const currBarH = cmpCurr > 0 ? Math.max(8, Math.round((cmpCurr / cmpMax) * 96)) : 8;
    let cmpDesc = "Belum ada pengeluaran pada periode pembanding.";
    if (cmpPrev > 0 && cmpCurr > 0) {
      const diff = Math.round(((cmpCurr - cmpPrev) / cmpPrev) * 100);
      cmpDesc = diff >= 0 ? `Pengeluaran naik ${diff}% dibanding ${prevMonthName}.` : `Pengeluaran hemat ${Math.abs(diff)}% dibanding ${prevMonthName}.`;
    } else if (cmpPrev > 0 && cmpCurr === 0) {
      cmpDesc = `Belum ada pengeluaran di ${monthName} (periode lalu ${formatRupiahSpaced(cmpPrev)}).`;
    }

    // Calendar Heatmap (Monday-first)
    const firstDow = new Date(y, m, 1).getDay();
    const emptySlots = firstDow === 0 ? 6 : firstDow - 1;
    const maxDayExp = Math.max(1, ...Object.values(byDayExpense));
    let calHtml = `<span></span>`.repeat(emptySlots);
    for (let d = 1; d <= daysInMonth; d++) {
      const amt = byDayExpense[d] || 0;
      const isFuture = isCurrentMonth && d > now.getDate();
      let lvl = "";
      if (amt > 0) {
        const r = amt / maxDayExp;
        lvl = r >= 0.7 ? "is-lvl3" : (r >= 0.35 ? "is-lvl2" : "is-lvl1");
      }
      const dd = String(d).padStart(2, "0");
      calHtml += `<button type="button" data-open-day="${d}" class="cfe-cal-day ${lvl}${isFuture ? " is-future" : ""}"><span>${dd}</span>${lvl === "is-lvl3" ? `<span style="width:4px;height:4px;border-radius:50%;background:#fff;margin-top:2px;"></span>` : ""}</button>`;
    }

    // Weekday pattern (Mon=0 .. Sun=6)
    const weekdaySum = [0, 0, 0, 0, 0, 0, 0];
    monthTx.filter((t) => t.type === "expense").forEach((t) => {
      const dt = _parseLocalDate(t.date);
      const wd = dt.getDay() === 0 ? 6 : dt.getDay() - 1;
      weekdaySum[wd] += t.amount;
    });
    const wdTotal = weekdaySum.reduce((s, v) => s + v, 0);
    const wdPeakIdx = wdTotal > 0 ? weekdaySum.indexOf(Math.max(...weekdaySum)) : -1;
    const wdNames = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
    const weekdayHtml = wdNames.map((nm, idx) => {
      const pct = wdTotal > 0 ? Math.round((weekdaySum[idx] / wdTotal) * 100) : 0;
      const isPeak = idx === wdPeakIdx && pct > 0;
      return `<span class="cfe-wd-pill ${isPeak ? "is-peak" : ""}">${nm} ${pct}%</span>`;
    }).join("");

    // Net worth / saldo progression (SVG 880x140)
    const wealth = DataStore.computeTotalWealth(allTx, cache.accounts, cache.savingsTargets);
    const nwMonths = mState.nwRange === "1T" ? 12 : (mState.nwRange === "3B" ? 3 : 1);
    const nwStart = new Date(now.getFullYear(), now.getMonth() - nwMonths + 1, 1);
    const nwStartIso = localDateISO(nwStart);
    const sortedAll = allTx.slice().sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    (cache.accounts || []).forEach((a) => { running += Number(a.initialBalance || 0); });
    const nwPoints = [];
    sortedAll.forEach((t) => {
      if (t.type === "income") running += t.amount;
      else if (t.type === "expense") running -= t.amount;
      if (t.date >= nwStartIso) nwPoints.push({ date: t.date, val: running });
    });
    if (nwPoints.length === 0) nwPoints.push({ date: nwStartIso, val: wealth.dompet }, { date: localDateISO(now), val: wealth.dompet });
    if (nwPoints.length === 1) nwPoints.unshift({ date: nwStartIso, val: nwPoints[0].val });

    const nwMin = Math.min(...nwPoints.map((p) => p.val));
    const nwMax = Math.max(...nwPoints.map((p) => p.val));
    const nwSpan = Math.max(1, nwMax - nwMin);
    const nwCoords = nwPoints.map((p, i) => {
      const x = 18 + (i / (nwPoints.length - 1)) * 844;
      const yCoord = 104 - ((p.val - nwMin) / nwSpan) * 76;
      return `${x.toFixed(1)},${yCoord.toFixed(1)}`;
    });
    const nwLineD = "M" + nwCoords.join(" L");
    const nwAreaD = nwLineD + ` L862,112 L18,112 Z`;
    const lastCoord = nwCoords[nwCoords.length - 1].split(",");
    const nwStartLabel = `${nwStartIso.slice(8, 10)} ${SHORT_MONTHS_UP[parseInt(nwStartIso.slice(5, 7), 10) - 1] || ""} ${nwStartIso.slice(0, 4)}`;

    body.innerHTML = `
      <!-- Row 1: Rapor Card (5 cols) + Category Donut (7 cols) -->
      <div class="cfe-grid-12">
        <section class="cfe-rapor-card">
          <div class="cfe-bookmark" aria-hidden="true"><span class="cfe-bookmark-dot"></span></div>
          <div style="padding-right:32px;">
            <h2 class="cfe-rapor-title">Rapor <em>${monthName}.</em></h2>
            <p class="cfd-card-sub" style="margin-top:2px;font-variant-numeric:tabular-nums;">1–${elapsedDays} ${monthName} ${y} · ${monthTx.length} catatan</p>
          </div>

          <div class="cfe-rapor-center">
            <span class="cfd-card-sub" style="margin:0;font-weight:500;">${heroPrimaryLabel}</span>
            <p class="cfe-rapor-big">${formatRupiahSpaced(heroPrimaryVal)}</p>
          </div>

          <div class="cfe-rapor-subgrid">
            <div class="cfe-rapor-subcard">
              <span style="font-size:11px;color:var(--cf-muted);display:block;">${heroSecondaryLabel}</span>
              <span class="cfe-rapor-subval ${mState.tab === "pemasukan" ? "" : "is-inc"}">${formatRupiahSpaced(heroSecondaryVal)}</span>
            </div>
            <div class="cfe-rapor-subcard">
              <span style="font-size:11px;color:var(--cf-muted);display:block;">vs bulan lalu</span>
              <span class="cfe-rapor-subval">${vsLastText}</span>
            </div>
          </div>

          <div class="cfe-rapor-net-row">
            <span style="font-size:13px;color:var(--cf-muted);">Selisih arus uang</span>
            <span class="cfe-rapor-net-val" style="color:${net < 0 ? "var(--cf-accent-ink)" : "var(--cf-ink)"};">${net > 0 ? "+" : ""}${formatRupiahSpaced(net)}</span>
          </div>

          <div class="cfe-rapor-foot">
            <div>
              <span style="font-size:11px;color:var(--cf-muted);display:block;">Rata-rata/hari</span>
              <p style="margin:2px 0 0;font-size:14px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(avgPerDay)}</p>
            </div>
            <div style="text-align:right;">
              <span style="font-size:11px;color:var(--cf-muted);display:block;">${peakDayText}</span>
              <p style="margin:2px 0 0;font-size:14px;font-weight:600;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;">${peakDayVal}</p>
            </div>
          </div>
        </section>

        <section class="cfe-donut-card">
          <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:8px;">
            <div>
              <span class="cfd-mono-label" style="display:block;font-weight:600;">${monthName} ${y}</span>
              <h2 class="cfe-card-title" style="font-size:24px;">Rincian <em>per kategori</em></h2>
            </div>
            <span class="cfd-mono-xs">${sortedCats.length} KATEGORI</span>
          </div>

          ${sortedCats.length === 0 ? `
            <p style="padding:36px 0;text-align:center;font-size:13px;color:var(--cf-muted);margin:0;">Belum ada ${heroPrimaryLabel.toLowerCase()} pada ${monthName} ${y}.</p>
          ` : `
            <div class="cfe-donut-wrap">
              <svg viewBox="0 0 360 228" style="width:100%;height:100%;overflow:visible;" role="img" aria-label="Donut ${heroPrimaryLabel.toLowerCase()} per kategori">
                <g transform="rotate(-90 180 114)">
                  <circle cx="180" cy="114" r="54" fill="none" stroke="var(--cf-border)" stroke-width="15"></circle>
                  ${donutCirclesHtml}
                </g>
                ${calloutLinesHtml}
              </svg>
              <div class="cfe-donut-center">
                <span style="font-size:11px;font-weight:500;color:var(--cf-muted);">${heroPrimaryLabel}</span>
                <span style="font-family:var(--cf-font-display);font-size:16px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;line-height:1.2;margin-top:2px;">${formatRupiahSpaced(totalCatAmt)}</span>
              </div>
              ${calloutBtnsHtml}
            </div>
          `}

          <button type="button" id="cfeAllCatBtn" class="cfd-btn-soft" style="padding:10px 16px;font-size:13px;">
            <span>Lihat semua kategori</span>
            <span aria-hidden="true">↗</span>
          </button>
        </section>
      </div>

      <!-- Row 2: Rincian per akun / merchant (Tabbed 6 cols) + Aktivitas per hari (6 cols) -->
      <div class="cfe-grid-12">
        <section class="cfe-col-6">
          <div style="display:flex;flex-direction:column;gap:16px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap;">
              <div style="min-width:0;">
                <span class="cfd-mono-label" style="display:block;font-weight:600;">${monthName} ${y}</span>
                <h2 id="cfeAmTitle" class="cfe-card-title" style="white-space:nowrap;">Rincian <em>per ${mState.amTab === "merchant" ? "merchant" : "akun"}</em></h2>
              </div>
              <div class="cfe-am-tabs" role="tablist" aria-label="Pilih rincian akun atau merchant">
                <button type="button" role="tab" aria-selected="${mState.amTab !== "merchant"}" data-am-tab="akun" class="cfe-am-tab-btn ${mState.amTab !== "merchant" ? "is-active" : ""}">
                  <span class="material-symbols-outlined" style="font-size:14px;" aria-hidden="true">account_balance_wallet</span>
                  <span>Akun</span>
                  <span class="cfe-am-count">${accStats.length}</span>
                </button>
                <button type="button" role="tab" aria-selected="${mState.amTab === "merchant"}" data-am-tab="merchant" class="cfe-am-tab-btn ${mState.amTab === "merchant" ? "is-active" : ""}">
                  <span class="material-symbols-outlined" style="font-size:14px;" aria-hidden="true">storefront</span>
                  <span>Merchant</span>
                  <span class="cfe-am-count">${merchStats.length}</span>
                </button>
              </div>
            </div>

            <div class="cfe-am-stage">
              <div id="cfeAmPanelAkun" class="cfe-am-panel ${mState.amTab === "merchant" ? "is-hidden-left" : ""}">
                <div style="display:flex;flex-direction:column;gap:6px;">
                  <div class="cfe-stacked-bar">${accBarHtml}</div>
                  ${accLegendHtml ? `<div class="cfe-bar-legend">${accLegendHtml}</div>` : ""}
                </div>

                <div class="cfe-list-box">
                  ${accStats.length === 0 ? `<p style="padding:16px 0;margin:0;font-size:12px;color:var(--cf-muted);">Belum ada akun.</p>` : accStats.map((a, idx) => `
                    <button type="button" data-acc-idx="${idx}" class="cfe-list-row ${a.exp === 0 && a.inc === 0 ? "is-dim" : ""}">
                      <div style="display:flex;align-items:center;gap:12px;">
                        <span class="cfd-wallet-icon" style="border-radius:9999px;width:36px;height:36px;">${accountLogoMarkup(a.acc, 20)}</span>
                        <div>
                          <span style="font-size:14px;font-weight:600;color:var(--cf-ink);display:block;">${escapeHtml(a.acc.name)}</span>
                          ${a.inc > 0 || a.exp > 0 ? `<span style="font-size:11px;color:var(--cf-muted);font-variant-numeric:tabular-nums;">Masuk ${formatRupiahSpaced(a.inc)} · Keluar ${formatRupiahSpaced(a.exp)}</span>` : ""}
                        </div>
                      </div>
                      <span style="font-family:var(--cf-font-display);font-weight:600;font-size:15px;color:${a.bal > 0 ? "var(--cf-ink)" : "var(--cf-muted)"};font-variant-numeric:tabular-nums;text-align:right;">
                        ${formatRupiahSpaced(a.bal)}
                      </span>
                    </button>`).join("")}
                </div>
              </div>

              <div id="cfeAmPanelMerchant" class="cfe-am-panel ${mState.amTab !== "merchant" ? "is-hidden-right" : ""}">
                ${merchStats.length === 0 ? `
                  <p style="padding:20px 0;margin:0;font-size:12px;color:var(--cf-muted);">Belum ada catatan merchant di ${monthName} ${y}.</p>
                ` : `
                  <div style="display:flex;flex-direction:column;gap:6px;">
                    <div class="cfe-stacked-bar">${merchBarHtml}</div>
                    ${merchLegendHtml ? `<div class="cfe-bar-legend">${merchLegendHtml}</div>` : ""}
                  </div>

                  <div class="cfe-list-box">
                    ${merchStats.slice(0, 6).map((mItem, idx) => `
                      <button type="button" data-merch-idx="${idx}" class="cfe-list-row">
                        <div style="display:flex;align-items:center;gap:12px;">
                          <span class="cfd-circle-icon is-blush" style="width:36px;height:36px;color:${mItem.color};">
                            <span class="material-symbols-outlined" style="font-size:19px;" aria-hidden="true">storefront</span>
                          </span>
                          <div>
                            <span style="font-size:14px;font-weight:600;color:var(--cf-ink);display:block;">${escapeHtml(mItem.name)}</span>
                            <span style="font-size:11px;color:var(--cf-muted);font-variant-numeric:tabular-nums;">${mItem.count} transaksi</span>
                          </div>
                        </div>
                        <span style="font-family:var(--cf-font-display);font-weight:600;font-size:15px;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;text-align:right;">Keluar ${formatRupiahSpaced(mItem.total)}</span>
                      </button>`).join("")}
                  </div>
                `}
              </div>
            </div>
          </div>

          <p id="cfeAmFooterNote" style="margin:0;padding-top:10px;border-top:1px solid var(--cf-border);font-size:12px;color:var(--cf-muted);">
            ${mState.amTab === "merchant"
              ? `${merchStats.length} merchant aktif · total belanja <strong style="font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(totalMerchExp)}</strong> periode ini.`
              : `${accStats.length} akun terhubung · total saldo <strong style="font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(accStats.reduce((s, a) => s + a.bal, 0))}</strong>.`}
          </p>
        </section>

        <!-- Aktivitas per hari (Calendar Heatmap + Compact Daily List, 6 cols) -->
        <section class="cfe-col-6">
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
              <div>
                <span class="cfd-mono-label" style="display:block;font-weight:600;">${monthName} ${y}</span>
                <h2 class="cfe-card-title">Aktivitas per <em>hari</em></h2>
              </div>
              <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--cf-muted);padding-top:4px;">
                <span>Sedikit</span>
                <span style="width:10px;height:10px;border-radius:9999px;background:var(--cf-border);"></span>
                <span style="width:10px;height:10px;border-radius:9999px;background:#F8D3BF;"></span>
                <span style="width:10px;height:10px;border-radius:9999px;background:#EC9E7B;"></span>
                <span style="width:10px;height:10px;border-radius:9999px;background:#E07A50;"></span>
                <span>Banyak</span>
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:6px;">
              <div class="cfe-cal-grid" style="font-size:11px;font-weight:600;color:var(--cf-muted);text-transform:uppercase;">
                <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span>
              </div>
              <div class="cfe-cal-grid">${calHtml}</div>
            </div>

            <div class="cfe-cal-list-wrap">
              <div class="cfe-cal-list-head">
                <span id="cfeCalListHeading">Catatan keluar bulan ini</span>
                <button type="button" id="cfeCalResetBtn" class="cfe-cal-reset-btn" style="display:none;">Lihat semua</button>
              </div>
              <ul id="cfeCalDayList" class="cfe-cal-list"></ul>
            </div>
          </div>

          <div style="padding-top:10px;border-top:1px solid var(--cf-border);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <span style="font-size:11.5px;font-weight:600;color:var(--cf-ink);">Pola sepekan</span>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${weekdayHtml}</div>
          </div>
        </section>
      </div>

      <!-- Row 3: Bulan ini vs bulan lalu (5 cols) + Perkembangan saldo (7 cols) -->
      <div class="cfe-grid-12">
        <section class="cfe-col-5">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
            <div>
              <span class="cfd-mono-label" style="display:block;font-weight:600;">${prevMonthName} ${prevY} → ${monthName} ${y}</span>
              <h2 class="cfe-card-title">Bulan ini vs <em>bulan lalu</em></h2>
            </div>
            <span style="font-size:11px;color:var(--cf-muted);white-space:nowrap;">${mState.compareMode === "full-month" ? `1–${prevDaysInMonth} ${prevMonthName.slice(0,3)}` : `1–${elapsedDays} ${monthName.slice(0,3)}`}</span>
          </div>

          <div class="cfe-cmp-toggle">
            <button type="button" data-compare-mode="same-date" class="cfe-cmp-btn ${mState.compareMode === "same-date" ? "is-active" : ""}">Tanggal yang sama</button>
            <button type="button" data-compare-mode="full-month" class="cfe-cmp-btn ${mState.compareMode === "full-month" ? "is-active" : ""}">Bulan penuh</button>
          </div>

          <div class="cfe-cmp-bars">
            <div class="cfe-cmp-col">
              <span style="font-size:12px;font-weight:600;color:var(--cf-muted);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(cmpPrev)}</span>
              <div class="cfe-cmp-bar-prev cf-cmp-bar-grow" style="height:${prevBarH}px;"></div>
              <span style="font-size:12px;color:var(--cf-muted);padding-bottom:8px;">${prevMonthName} ${prevY}</span>
            </div>
            <div class="cfe-cmp-col">
              <span style="font-size:12px;font-weight:600;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(cmpCurr)}</span>
              <div class="cfe-cmp-bar-curr cf-cmp-bar-grow" style="height:${currBarH}px;"></div>
              <span style="font-size:12px;font-weight:600;color:var(--cf-ink);padding-bottom:8px;">${monthName} ${y}</span>
            </div>
          </div>

          <p style="margin:0;font-size:12px;color:var(--cf-muted);">${cmpDesc}</p>
        </section>

        <!-- Perkembangan saldo (7 cols) -->
        <section class="cfe-col-7">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
            <div>
              <span class="cfd-mono-label" style="display:block;font-weight:600;">Total semua dompet</span>
              <h2 class="cfe-card-title" style="font-size:24px;">Perkembangan <em>saldo</em></h2>
            </div>

            <div style="display:flex;align-items:center;gap:12px;">
              <span style="font-family:var(--cf-font-display);font-size:22px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;text-align:right;">${formatRupiahSpaced(wealth.dompet)}</span>
              <div class="cfe-nw-pills">
                <button type="button" data-nw-range="1B" class="cfe-nw-btn ${mState.nwRange === "1B" ? "is-active" : ""}">1B</button>
                <button type="button" data-nw-range="3B" class="cfe-nw-btn ${mState.nwRange === "3B" ? "is-active" : ""}">3B</button>
                <button type="button" data-nw-range="1T" class="cfe-nw-btn ${mState.nwRange === "1T" ? "is-active" : ""}">1T</button>
              </div>
            </div>
          </div>

          <div class="cfe-nw-chart-box">
            <svg viewBox="0 0 880 140" style="width:100%;height:160px;overflow:visible;" role="img" aria-label="Grafik perkembangan saldo">
              <defs>
                <linearGradient id="cfeNetWorthArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#E07A50" stop-opacity="0.28"></stop>
                  <stop offset="100%" stop-color="#E07A50" stop-opacity="0.0"></stop>
                </linearGradient>
              </defs>
              <line x1="12" y1="24" x2="868" y2="24" stroke="var(--cf-border)" stroke-dasharray="3 3"></line>
              <line x1="12" y1="68" x2="868" y2="68" stroke="var(--cf-border)" stroke-dasharray="3 3"></line>
              <line x1="12" y1="112" x2="868" y2="112" stroke="var(--cf-border)"></line>
              <path d="${nwAreaD}" fill="url(#cfeNetWorthArea)"></path>
              <path d="${nwLineD}" fill="none" stroke="#E07A50" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>
              <circle cx="${lastCoord[0]}" cy="${lastCoord[1]}" r="4" fill="#E07A50"></circle>
              <text x="16" y="132" font-size="11" fill="#666158" font-family="Fira Code">${nwStartLabel}</text>
              <text x="812" y="132" font-size="11" fill="#666158" font-family="Fira Code">HARI INI</text>
            </svg>
          </div>
        </section>
      </div>

      <!-- Row 4: Kartu Struk Evaluasi Bulanan -->
      <section id="ai-statistik-card" class="cf-receipt-card is-stat"></section>`;

    // Interactive drilldowns (matching mobile sheet style)
    function showCatModal(catObj) {
      if (!catObj) return;
      const pct = totalCatAmt > 0 ? Math.round((catObj.total / totalCatAmt) * 100) : 0;
      const childrenHtml = (catObj.isMerged && catObj.children)
        ? `<div class="cfe-sheet-box">${catObj.children.map((ch, idx) => {
            const chPct = totalCatAmt > 0 ? Math.round((ch.total / totalCatAmt) * 100) : 0;
            return `
              <button type="button" data-merged-cat-idx="${idx}" class="cfe-sheet-row" style="cursor:pointer;">
                <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                  <span style="width:8px;height:8px;border-radius:50%;background:${DONUT_COLORS[(idx + 2) % DONUT_COLORS.length]};flex-shrink:0;"></span>
                  <span style="font-size:13px;font-weight:600;color:var(--cf-ink);">${escapeHtml(ch.name)}</span>
                </div>
                <span style="font-size:12px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(ch.total)} · ${chPct}% ›</span>
              </button>`;
          }).join("")}</div>`
        : "";
      const rowsHtml = (catObj.txs || []).slice(0, 15).map((t) => {
        const subNote = formatTxSubNote(t);
        const label = subNote ? `${catObj.name} · ${subNote}` : catObj.name;
        return `
        <div style="padding:12px 14px;border-radius:16px;background:var(--cf-surface);border:1px solid var(--cf-border);display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span style="font-size:13px;font-weight:600;color:var(--cf-ink);">${parseInt(t.date.slice(8, 10), 10)} ${monthName.slice(0, 3)} · ${escapeHtml(label)}</span>
          <span style="font-size:13px;font-weight:600;color:${activeFlowType === "income" ? "var(--cf-sage-ink)" : "var(--cf-accent-ink)"};font-variant-numeric:tabular-nums;">${activeFlowType === "income" ? "+" : "-"}${formatRupiahSpaced(t.amount)}</span>
        </div>`;
      }).join("");
      openDesktopDetailModal(`Detail kategori: ${catObj.name}`, `
        <div>
          <h3 style="margin:0;font-family:var(--cf-font-display);font-size:24px;font-weight:600;color:var(--cf-ink);">${escapeHtml(catObj.name)}</h3>
          <span style="font-size:12px;color:var(--cf-muted);">${monthName} ${y}</span>
        </div>
        <div>
          <p style="margin:0;font-family:var(--cf-font-display);font-size:30px;font-weight:600;line-height:1.15;color:${activeFlowType === "income" ? "var(--cf-sage-ink)" : "var(--cf-accent-ink)"};font-variant-numeric:tabular-nums;">${formatRupiahSpaced(catObj.total)}</p>
          <p style="margin:4px 0 0;font-size:12px;color:var(--cf-muted);">${pct}% dari total ${heroPrimaryLabel.toLowerCase()} · ${(catObj.txs || []).length} transaksi</p>
        </div>
        ${childrenHtml}
        <div style="display:flex;flex-direction:column;gap:8px;">${rowsHtml}</div>
        <a href="#/transaction" class="cfe-sheet-cta" onclick="Modal.close()">Lihat semua transaksi ↗</a>`);

      if (catObj.isMerged && catObj.children) {
        document.querySelectorAll("[data-merged-cat-idx]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const child = catObj.children[Number(btn.getAttribute("data-merged-cat-idx"))];
            if (child) showCatModal(child);
          });
        });
      }
    }

    body.querySelectorAll("[data-donut-key]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const key = el.getAttribute("data-donut-key");
        showCatModal(donutSlices.find((s) => s.key === key));
      });
    });

    const allCatBtn = document.getElementById("cfeAllCatBtn");
    if (allCatBtn) {
      allCatBtn.addEventListener("click", () => {
        const listHtml = sortedCats.length === 0
          ? `<p style="margin:0;font-size:13px;color:var(--cf-muted);">Belum ada data kategori.</p>`
          : sortedCats.map((c, idx) => {
              const pct = totalCatAmt > 0 ? Math.round((c.total / totalCatAmt) * 100) : 0;
              return `
                <button type="button" data-allcat-idx="${idx}" class="cfe-sheet-row" style="cursor:pointer;">
                  <span style="font-size:13px;font-weight:600;color:var(--cf-ink);">${escapeHtml(c.emoji)} ${escapeHtml(c.name)}</span>
                  <span style="font-size:13px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(c.total)} · ${pct}% ›</span>
                </button>`;
            }).join("");
        openDesktopDetailModal(`Semua kategori · ${monthName} ${y}`, `
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;">
            <h3 style="margin:0;font-family:var(--cf-font-display);font-size:22px;font-weight:600;color:var(--cf-ink);">${sortedCats.length} kategori</h3>
            <span style="font-family:var(--cf-font-display);font-size:18px;font-weight:600;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(totalCatAmt)}</span>
          </div>
          <div class="cfe-sheet-box">${listHtml}</div>
          <a href="#/transaction" class="cfe-sheet-cta" onclick="Modal.close()">Lihat semua transaksi ↗</a>`);
        document.querySelectorAll("[data-allcat-idx]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const c = sortedCats[Number(btn.getAttribute("data-allcat-idx"))];
            if (c) showCatModal(c);
          });
        });
      });
    }

    body.querySelectorAll("[data-acc-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const a = accStats[Number(btn.getAttribute("data-acc-idx"))];
        if (!a) return;
        const txsHtml = a.txs.length === 0
          ? `<p style="padding:12px 0;margin:0;font-size:12px;color:var(--cf-muted);">Belum ada transaksi tercatat di akun ${escapeHtml(a.acc.name)} pada ${monthName} ${y}.</p>`
          : a.txs.slice(0, 12).map((t) => {
              const cat = t.type === "transfer" ? { name: "Transfer" } : resolveCategory(t, catMap);
              return `
                <div class="cfe-sheet-row">
                  <span style="font-size:13px;font-weight:500;color:var(--cf-ink);">${parseInt(t.date.slice(8, 10), 10)} ${monthName.slice(0, 3)} · ${escapeHtml(formatTxDisplayLabel(t, cat.name))}</span>
                  <span style="font-size:13px;font-weight:600;color:${t.type === "income" ? "var(--cf-sage-ink)" : "var(--cf-accent-ink)"};font-variant-numeric:tabular-nums;">${t.type === "income" ? "+" : "-"}${formatRupiahSpaced(t.amount)}</span>
                </div>`;
            }).join("");
        openDesktopDetailModal(`Detail akun: ${a.acc.name}`, `
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="cfd-wallet-icon" style="width:40px;height:40px;border-radius:12px;">${accountLogoMarkup(a.acc, 24)}</div>
            <div>
              <h3 style="margin:0;font-family:var(--cf-font-display);font-size:22px;font-weight:600;color:var(--cf-ink);">${escapeHtml(a.acc.name)}</h3>
              <span style="font-size:12px;color:var(--cf-muted);">${monthName} ${y}</span>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">
            <div class="cfe-rapor-subcard"><span style="font-size:11px;color:var(--cf-muted);display:block;">Masuk</span><span style="font-size:12px;font-weight:600;color:var(--cf-sage-ink);font-variant-numeric:tabular-nums;">+${formatRupiahSpaced(a.inc)}</span></div>
            <div class="cfe-rapor-subcard"><span style="font-size:11px;color:var(--cf-muted);display:block;">Keluar</span><span style="font-size:12px;font-weight:600;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;">-${formatRupiahSpaced(a.exp)}</span></div>
            <div class="cfe-rapor-subcard"><span style="font-size:11px;color:var(--cf-muted);display:block;">Saldo</span><span style="font-size:12px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(a.bal)}</span></div>
          </div>
          <div class="cfe-sheet-box">${txsHtml}</div>
          <a href="#/transaction" class="cfe-sheet-cta" onclick="Modal.close()">Lihat semua transaksi ↗</a>`);
      });
    });

    body.querySelectorAll("[data-merch-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mItem = merchStats[Number(btn.getAttribute("data-merch-idx"))];
        if (!mItem) return;
        const pct = totalMerchExp > 0 ? Math.round((mItem.total / totalMerchExp) * 100) : 0;
        const txsHtml = mItem.txs.slice(0, 12).map((t) => {
          const cat = resolveCategory(t, catMap);
          return `
            <div class="cfe-sheet-row">
              <span style="font-size:13px;font-weight:500;color:var(--cf-ink);">${parseInt(t.date.slice(8, 10), 10)} ${monthName.slice(0, 3)} · ${escapeHtml(formatTxDisplayLabel(t, cat.name))}</span>
              <span style="font-size:13px;font-weight:600;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;">-${formatRupiahSpaced(t.amount)}</span>
            </div>`;
        }).join("");
        openDesktopDetailModal(`Detail merchant: ${mItem.name}`, `
          <div style="display:flex;align-items:center;gap:12px;">
            <span style="width:44px;height:44px;border-radius:16px;background:var(--cf-blush);color:${mItem.color};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              <span class="material-symbols-outlined" style="font-size:22px;" aria-hidden="true">storefront</span>
            </span>
            <div>
              <h3 style="margin:0;font-family:var(--cf-font-display);font-size:22px;font-weight:600;color:var(--cf-ink);">${escapeHtml(mItem.name)}</h3>
              <span style="font-size:12px;color:var(--cf-muted);">${monthName} ${y} · ${pct}% porsi belanja</span>
            </div>
          </div>
          <div>
            <p style="margin:0;font-family:var(--cf-font-display);font-size:30px;font-weight:600;line-height:1.15;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(mItem.total)}</p>
            <p style="margin:4px 0 0;font-size:12px;color:var(--cf-muted);">${mItem.count} transaksi tercatat di ${escapeHtml(mItem.name)}</p>
          </div>
          <div class="cfe-sheet-box">${txsHtml}</div>
          <a href="#/transaction" class="cfe-sheet-cta" onclick="Modal.close()">Lihat semua transaksi ↗</a>`);
      });
    });

    body.querySelectorAll("[data-compare-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mState.compareMode = btn.getAttribute("data-compare-mode") || "same-date";
        renderDesktopSections();
      });
    });

    const calListEl = document.getElementById("cfeCalDayList");
    const calHeadingEl = document.getElementById("cfeCalListHeading");
    const calResetBtn = document.getElementById("cfeCalResetBtn");
    const accNameMap = {};
    (cache.accounts || []).forEach((a) => { if (a && a.id) accNameMap[a.id] = a.name; });
    const monthExpItems = monthTx
      .filter((t) => t.type === "expense")
      .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0));
    let selectedCalDay = null;

    function renderCalListRows(txRows) {
      if (!calListEl) return;
      calListEl.classList.remove("cf-rcp-fade");
      void calListEl.offsetWidth;
      calListEl.classList.add("cf-rcp-fade");
      if (!txRows || txRows.length === 0) {
        calListEl.innerHTML = `<li style="color:var(--cf-muted);font-size:12px;">Tidak ada catatan keluar.</li>`;
        return;
      }
      calListEl.innerHTML = txRows.slice(0, 4).map((t) => {
        const dNum = parseInt(String(t.date || "").slice(8, 10), 10) || 1;
        const cat = resolveCategory(t, catMap);
        const accName = accNameMap[t.accountId] || "";
        const metaParts = [t.merchantName, accName].filter(Boolean).join(" · ");
        return `
          <li class="cfe-cal-list-row">
            <span class="cfe-cal-list-left"><span class="cfe-cal-dot">•</span><strong>${dNum} ${monthName.slice(0, 3)}</strong> — ${escapeHtml(cat.name)}${metaParts ? ` (${escapeHtml(metaParts)})` : ""}</span>
            <span class="cfe-cal-list-amt">${formatRupiahSpaced(t.amount)}</span>
          </li>`;
      }).join("");
    }

    function resetCalList() {
      selectedCalDay = null;
      body.querySelectorAll("[data-open-day]").forEach((b) => b.classList.remove("is-cal-selected"));
      if (calHeadingEl) calHeadingEl.textContent = "Catatan keluar bulan ini";
      if (calResetBtn) calResetBtn.style.display = "none";
      renderCalListRows(monthExpItems);
    }

    renderCalListRows(monthExpItems);
    if (calResetBtn) calResetBtn.addEventListener("click", resetCalList);

    body.querySelectorAll("[data-open-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const d = Number(btn.getAttribute("data-open-day"));
        if (selectedCalDay === d) {
          resetCalList();
          return;
        }
        selectedCalDay = d;
        body.querySelectorAll("[data-open-day]").forEach((b) => b.classList.toggle("is-cal-selected", b === btn));
        const dayIso = `${mk}-${String(d).padStart(2, "0")}`;
        const dayTxs = monthExpItems.filter((t) => t.date === dayIso);
        if (calHeadingEl) calHeadingEl.textContent = `Catatan keluar · ${d} ${monthName.slice(0, 3)}`;
        if (calResetBtn) calResetBtn.style.display = "inline-block";
        renderCalListRows(dayTxs);
      });
    });

    body.querySelectorAll("[data-am-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextTab = btn.getAttribute("data-am-tab") || "akun";
        if (mState.amTab === nextTab) return;
        mState.amTab = nextTab;
        const isMerch = nextTab === "merchant";
        body.querySelectorAll("[data-am-tab]").forEach((b) => {
          const active = b === btn;
          b.setAttribute("aria-selected", String(active));
          b.classList.toggle("is-active", active);
        });
        const pAkun = document.getElementById("cfeAmPanelAkun");
        const pMerch = document.getElementById("cfeAmPanelMerchant");
        const amTitle = document.getElementById("cfeAmTitle");
        const amNote = document.getElementById("cfeAmFooterNote");
        if (pAkun) pAkun.classList.toggle("is-hidden-left", isMerch);
        if (pMerch) pMerch.classList.toggle("is-hidden-right", !isMerch);
        if (amTitle) amTitle.innerHTML = isMerch ? `Rincian <em>per merchant</em>` : `Rincian <em>per akun</em>`;
        if (amNote) {
          amNote.innerHTML = isMerch
            ? `${merchStats.length} merchant aktif · total belanja <strong style="font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(totalMerchExp)}</strong> periode ini.`
            : `${accStats.length} akun terhubung · total keluar <strong style="font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(accStats.reduce((s, a) => s + a.exp, 0))}</strong> periode ini.`;
        }
      });
    });

    body.querySelectorAll("[data-nw-range]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mState.nwRange = btn.getAttribute("data-nw-range") || "3B";
        renderDesktopSections();
      });
    });

    renderAiStatistikCard(y, m);
  }

  function renderAiStatistikCard(y, m) {
    const el = document.getElementById("ai-statistik-card");
    if (!el || typeof AIStats === "undefined") return;
    const metrics = AIStats.computeMetrics(y, m, cache.tx || [], cache.categories || []);
    const username = cache.username;
    const runLoad = (force) => {
      el.innerHTML = AIStats.renderStatistikHtml({ metrics, ai: null, updatedAt: null, loading: metrics.currCount > 0 });
      if (metrics.currCount === 0) return;
      AIStats.loadAnalysis({ year: y, month: m, metrics, username, force }).then((res) => {
        const currEl = document.getElementById("ai-statistik-card");
        if (!currEl) return;
        currEl.innerHTML = AIStats.renderStatistikHtml({ metrics, ai: res.ai, updatedAt: res.updatedAt, loading: false });
        const btn = currEl.querySelector("#ai-refresh-btn");
        if (btn) btn.addEventListener("click", () => runLoad(true));
      });
    };
    runLoad(false);
    if (window._cfScrollToAiStat) {
      window._cfScrollToAiStat = false;
      setTimeout(() => {
        const target = document.getElementById("ai-statistik-card");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    }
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
    ensureChartJs().then(() => {
      if (!document.getElementById("insightContent")) return;
      renderDonutChart(data, catMap);
      renderTrendChart(data);
      renderComparisonChart(data);
    }).catch((err) => console.error("[Insight] Chart.js load error:", err));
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

  /* ==================== MOBILE-FIRST REDESIGN ==================== */
  function renderMobile(root, username) {
    root.innerHTML = `
      <div class="cfm-inz-page">
        <header class="cfm-header">
          <div class="cfm-header-left">
            <h1 class="cfm-greeting">Insight &amp; <em>Evaluasi.</em></h1>
          </div>
          <button type="button" id="open-drawer-btn" aria-label="Buka Panel Profil" class="cfm-avatar-btn">
            <span class="cfm-avatar-circle" id="cfmInzAvatarCircle">U</span>
          </button>
        </header>

        <section style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;align-items:center;justify-content:flex-start;">
            <div class="cfm-stepper-pill">
              <button type="button" id="cfmPrevMonthBtn" aria-label="Bulan sebelumnya" class="cfm-stepper-btn">
                <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">chevron_left</span>
              </button>
              <span class="cfm-stepper-label" id="cfmMonthLabel">—</span>
              <button type="button" id="cfmNextMonthBtn" aria-label="Bulan berikutnya" class="cfm-stepper-btn">
                <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">chevron_right</span>
              </button>
            </div>
          </div>

          <div class="cfm-seg-3" role="tablist" aria-label="Filter jenis transaksi">
            <button type="button" role="tab" data-rapor-tab="semua" class="cfm-seg-3-btn ${mState.tab === "semua" ? "is-active" : ""}">Semua</button>
            <button type="button" role="tab" data-rapor-tab="pengeluaran" class="cfm-seg-3-btn ${mState.tab === "pengeluaran" ? "is-active" : ""}">Pengeluaran</button>
            <button type="button" role="tab" data-rapor-tab="pemasukan" class="cfm-seg-3-btn ${mState.tab === "pemasukan" ? "is-active" : ""}">Pemasukan</button>
          </div>
        </section>

        <div id="cfmInzBody" style="display:flex;flex-direction:column;gap:20px;"></div>
      </div>

      <div id="cfmInzSheetOverlay" class="cfm-sheet-backdrop" style="display:none;align-items:flex-end;justify-content:center;position:fixed;inset:0;z-index:140;background:rgba(31,32,29,0.45);backdrop-filter:blur(2px);" role="dialog" aria-modal="true" aria-labelledby="cfmInzSheetTitle">
        <div id="cfmInzSheetCard" style="width:100%;max-width:448px;border-top-left-radius:28px;border-top-right-radius:28px;background:var(--cf-surface);border-top:1px solid var(--cf-border);border-left:1px solid var(--cf-border);border-right:1px solid var(--cf-border);padding:12px 20px calc(28px + env(safe-area-inset-bottom, 0px));max-height:84vh;overflow-y:auto;box-shadow:0 -12px 32px rgba(0,0,0,0.2);">
          <div style="width:40px;height:4px;border-radius:9999px;background:var(--cf-dot);margin:0 auto 12px;" aria-hidden="true"></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:16px;">
            <span id="cfmInzSheetTitle" class="cfm-mono-label">Detail</span>
            <button type="button" id="cfmInzSheetClose" aria-label="Tutup rincian" class="cf-icon-circle-btn" style="width:32px;height:32px;">
              <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
            </button>
          </div>
          <div id="cfmInzSheetBody" style="display:flex;flex-direction:column;gap:16px;"></div>
        </div>
      </div>`;

    const drawerBtn = document.getElementById("open-drawer-btn");
    if (drawerBtn) {
      drawerBtn.addEventListener("click", () => {
        if (window.ProfileDrawer) window.ProfileDrawer.open();
      });
    }

    DataStore.getProfile(username).then((profile) => {
      const name = (profile && profile.name) || "User";
      const avatarEl = document.getElementById("cfmInzAvatarCircle");
      if (avatarEl) {
        if (profile && profile.photo) {
          avatarEl.innerHTML = `<img src="${escapeHtml(profile.photo)}" alt="${escapeHtml(name)}">`;
        } else {
          avatarEl.textContent = name.charAt(0).toUpperCase();
        }
      }
    }).catch(() => {});

    document.getElementById("cfmPrevMonthBtn").addEventListener("click", () => {
      mState.month -= 1;
      if (mState.month < 0) { mState.month = 11; mState.year -= 1; }
      renderMobileSections();
    });
    document.getElementById("cfmNextMonthBtn").addEventListener("click", () => {
      mState.month += 1;
      if (mState.month > 11) { mState.month = 0; mState.year += 1; }
      renderMobileSections();
    });
    document.querySelectorAll("[data-rapor-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mState.tab = btn.getAttribute("data-rapor-tab") || "semua";
        document.querySelectorAll("[data-rapor-tab]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-selected", String(b === btn));
        });
        renderMobileSections();
      });
    });

    const existingOverlay = document.getElementById("cfmInzSheetOverlay");
    if (existingOverlay && !root.contains(existingOverlay)) {
      existingOverlay.remove();
    }
    const sheetOverlay = root.querySelector("#cfmInzSheetOverlay");
    const sheetClose = root.querySelector("#cfmInzSheetClose");
    if (sheetOverlay && sheetOverlay.parentNode !== document.body) {
      document.body.appendChild(sheetOverlay);
    }
    function closeSheet() {
      if (!sheetOverlay) return;
      sheetOverlay.style.display = "none";
      sheetOverlay.style.opacity = "0";
      sheetOverlay.style.pointerEvents = "none";
    }
    if (sheetClose) sheetClose.addEventListener("click", closeSheet);
    if (sheetOverlay) {
      sheetOverlay.addEventListener("click", (e) => {
        if (e.target === sheetOverlay || e.target.closest('a[href^="#/"]')) closeSheet();
      });
    }
    if (!window.__cfmInzHashCleanup) {
      window.__cfmInzHashCleanup = true;
      window.addEventListener("hashchange", () => {
        const ov = document.getElementById("cfmInzSheetOverlay");
        if (ov && !location.hash.startsWith("#/insight")) {
          ov.remove();
        }
      });
    }
    if (!window.__cfmInzEscWired) {
      window.__cfmInzEscWired = true;
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          const ov = document.getElementById("cfmInzSheetOverlay");
          if (ov && ov.style.display === "flex") {
            ov.style.display = "none";
            ov.style.opacity = "0";
            ov.style.pointerEvents = "none";
          }
        }
      });
    }

    Promise.all([
      DataStore.getTransactions(username),
      DataStore.getAccounts(username),
      DataStore.getCategories(username),
      DataStore.getSavingsTargets(username),
      DataStore.getMerchants(username),
    ]).then(([tx, accounts, categories, savingsTargets, merchants]) => {
      cache = { tx: tx || [], accounts: accounts || [], categories: categories || { income: [], expense: [] }, savingsTargets: savingsTargets || [], merchants: merchants || [], username };
      renderMobileSections();
    }).catch((err) => {
      console.error("[Insight] mobile load error:", err);
      Toast.error("Gagal memuat data evaluasi.");
    });
  }

  function openMobileSheet(title, html) {
    const overlay = document.getElementById("cfmInzSheetOverlay");
    const titleEl = document.getElementById("cfmInzSheetTitle");
    const bodyEl = document.getElementById("cfmInzSheetBody");
    if (!overlay || !titleEl || !bodyEl) return;
    titleEl.textContent = title;
    bodyEl.innerHTML = html;
    overlay.style.display = "flex";
    overlay.style.opacity = "1";
    overlay.style.pointerEvents = "auto";
  }

  function monthKey(y, m) {
    return `${y}-${String(m + 1).padStart(2, "0")}`;
  }

  function renderMobileSections() {
    const body = document.getElementById("cfmInzBody");
    const monthLabel = document.getElementById("cfmMonthLabel");
    if (!body || !monthLabel) return;

    const y = mState.year;
    const m = mState.month;
    const mk = monthKey(y, m);
    const monthName = FULL_MONTHS[m];
    const monthShort = SHORT_MONTHS_UP[m];
    monthLabel.textContent = `${monthShort} ${y}`;

    const prevM = m === 0 ? 11 : m - 1;
    const prevY = m === 0 ? y - 1 : y;
    const prevMk = monthKey(prevY, prevM);
    const prevMonthName = FULL_MONTHS[prevM];

    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const prevDaysInMonth = new Date(prevY, prevM + 1, 0).getDate();
    const now = new Date();
    const isCurrentMonth = now.getFullYear() === y && now.getMonth() === m;
    const elapsedDays = isCurrentMonth ? now.getDate() : daysInMonth;

    const allTx = cache.tx || [];
    const monthTx = allTx.filter((t) => String(t.date || "").startsWith(mk));
    const prevMonthTx = allTx.filter((t) => String(t.date || "").startsWith(prevMk));
    const catMap = flattenCategories(cache.categories);

    let income = 0, expense = 0;
    const byDayExpense = {};
    const byDayIncome = {};
    monthTx.forEach((t) => {
      if (t.type === "income") {
        income += t.amount;
        const d = parseInt(String(t.date).slice(8, 10), 10);
        byDayIncome[d] = (byDayIncome[d] || 0) + t.amount;
      } else if (t.type === "expense") {
        expense += t.amount;
        const d = parseInt(String(t.date).slice(8, 10), 10);
        byDayExpense[d] = (byDayExpense[d] || 0) + t.amount;
      }
    });

    const activeFlowType = mState.tab === "pemasukan" ? "income" : "expense";
    const heroPrimaryLabel = mState.tab === "pemasukan" ? "Pemasukan" : "Pengeluaran";
    const heroPrimaryVal = mState.tab === "pemasukan" ? income : expense;
    const heroSecondaryLabel = mState.tab === "pemasukan" ? "Pengeluaran" : "Pemasukan";
    const heroSecondaryVal = mState.tab === "pemasukan" ? expense : income;
    const net = income - expense;

    let prevExpSame = 0, prevExpFull = 0, prevIncSame = 0, prevIncFull = 0;
    prevMonthTx.forEach((t) => {
      const d = parseInt(String(t.date).slice(8, 10), 10);
      if (t.type === "expense") {
        prevExpFull += t.amount;
        if (d <= elapsedDays) prevExpSame += t.amount;
      } else if (t.type === "income") {
        prevIncFull += t.amount;
        if (d <= elapsedDays) prevIncSame += t.amount;
      }
    });
    const prevHeroRef = mState.tab === "pemasukan" ? prevIncFull : prevExpFull;
    let vsLastText = "–";
    if (prevHeroRef > 0 && heroPrimaryVal > 0) {
      const diffPct = Math.round(((heroPrimaryVal - prevHeroRef) / prevHeroRef) * 100);
      vsLastText = `${diffPct >= 0 ? "+" : ""}${diffPct}%`;
    }

    const avgPerDay = Math.round(heroPrimaryVal / Math.max(1, elapsedDays));
    const dayMap = mState.tab === "pemasukan" ? byDayIncome : byDayExpense;
    const peakEntry = Object.entries(dayMap).sort((a, b) => b[1] - a[1])[0];
    const peakDayText = peakEntry ? `Hari tertinggi · ${peakEntry[0]} ${monthShort.slice(0, 1) + monthShort.slice(1).toLowerCase()}` : "Hari tertinggi · –";
    const peakDayVal = peakEntry ? formatRupiahSpaced(peakEntry[1]) : "Rp 0";

    // Category aggregation
    const catTotals = {};
    monthTx.filter((t) => t.type === activeFlowType).forEach((t) => {
      const c = resolveCategory(t, catMap);
      if (!catTotals[c.name]) catTotals[c.name] = { name: c.name, emoji: c.emoji || "📦", total: 0, txs: [] };
      catTotals[c.name].total += t.amount;
      catTotals[c.name].txs.push(t);
    });
    const sortedCats = Object.values(catTotals).sort((a, b) => b.total - a.total);
    const totalCatAmt = sortedCats.reduce((s, c) => s + c.total, 0);

    // Build Donut segments (top 5 + Lainnya)
    const top5 = sortedCats.slice(0, 5);
    const restCats = sortedCats.slice(5);
    const donutSlices = top5.map((c, idx) => ({
      key: `cat-${idx}`,
      name: c.name,
      total: c.total,
      pct: totalCatAmt > 0 ? Math.round((c.total / totalCatAmt) * 100) : 0,
      color: DONUT_COLORS[idx],
      txs: c.txs,
      isMerged: false,
    }));
    if (restCats.length > 0) {
      const restTotal = restCats.reduce((s, c) => s + c.total, 0);
      donutSlices.push({
        key: "cat-merged",
        name: `Lainnya · ${restCats.length} kat.`,
        total: restTotal,
        pct: totalCatAmt > 0 ? Math.round((restTotal / totalCatAmt) * 100) : 0,
        color: DONUT_COLORS[5],
        txs: restCats.flatMap((c) => c.txs),
        isMerged: true,
        children: restCats,
      });
    }

    const CIRC = 314.16;
    let offsetAcc = 0;
    const gap = donutSlices.length > 1 ? 2.5 : 0;
    const donutCirclesHtml = donutSlices.map((sl) => {
      const segLen = Math.max(2, (totalCatAmt > 0 ? (sl.total / totalCatAmt) * CIRC : 0) - gap);
      const dashOffset = -offsetAcc;
      offsetAcc += segLen + gap;
      return `<circle data-donut-key="${sl.key}" cx="159" cy="114" r="50" fill="none" stroke="${sl.color}" stroke-width="14" stroke-dasharray="${segLen.toFixed(2)} ${CIRC}" stroke-dashoffset="${dashOffset.toFixed(2)}" stroke-linecap="butt" style="cursor:pointer;"></circle>`;
    }).join("");

    // Fixed non-overlapping callout positions for up to 6 slices
    const calloutSlots = [
      { poly: "205,80 216,62 222,62", dot: [205, 80], pos: "right:0;top:46px;" },
      { poly: "193,160 210,178 222,178", dot: [193, 160], pos: "right:0;top:162px;" },
      { poly: "133,165 116,184 86,184", dot: [133, 165], pos: "left:0;top:168px;" },
      { poly: "104,128 92,130 78,130", dot: [104, 128], pos: "left:0;top:114px;" },
      { poly: "107,90 94,78 78,78", dot: [107, 90], pos: "left:0;top:62px;" },
      { poly: "136,62 122,28 86,28", dot: [136, 62], pos: "left:0;top:12px;" },
    ];
    const calloutLinesHtml = donutSlices.map((sl, i) => {
      const slot = calloutSlots[i];
      if (!slot) return "";
      return `<polyline points="${slot.poly}" fill="none" stroke="#666158" stroke-width="1"></polyline><circle cx="${slot.dot[0]}" cy="${slot.dot[1]}" r="2.5" fill="${sl.color}"></circle>`;
    }).join("");
    const calloutBtnsHtml = donutSlices.map((sl, i) => {
      const slot = calloutSlots[i];
      if (!slot) return "";
      return `
        <button type="button" data-donut-key="${sl.key}" class="cfm-donut-callout" style="${slot.pos}">
          <span class="cfm-donut-callout-name">${escapeHtml(sl.name)}</span>
          <span class="cfm-donut-callout-meta">${formatRupiahSpaced(sl.total)} · ${sl.pct}%</span>
        </button>`;
    }).join("");

    // Account breakdown
    const accStats = (cache.accounts || []).map((a, idx) => {
      let inc = 0, exp = 0;
      const txs = [];
      monthTx.forEach((t) => {
        if (t.accountId === a.id || t.fromAccountId === a.id || t.toAccountId === a.id) {
          txs.push(t);
          if (t.type === "income" && t.accountId === a.id) inc += t.amount;
          if (t.type === "expense" && t.accountId === a.id) exp += t.amount;
        }
      });
      return { acc: a, inc, exp, txs, bal: DataStore.computeAccountBalance(allTx, a), color: DONUT_COLORS[idx % DONUT_COLORS.length] };
    });
    const totalAccExp = accStats.reduce((s, a) => s + a.exp, 0);
    const activeAccExp = accStats.filter((a) => a.exp > 0);
    const accBarHtml = totalAccExp > 0
      ? activeAccExp.map((a) => `<div style="height:100%;width:${((a.exp / totalAccExp) * 100).toFixed(1)}%;background:${a.color};"></div>`).join("")
      : `<div style="height:100%;width:100%;background:var(--cf-border);"></div>`;
    const accLegendHtml = activeAccExp.map((a) => {
      const pct = Math.round((a.exp / totalAccExp) * 100);
      return `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:8px;height:8px;border-radius:50%;background:${a.color};"></span>${escapeHtml(a.acc.name)} ${pct}%</span>`;
    }).join("");

    // Merchant breakdown
    const merchMap = {};
    monthTx.filter((t) => t.type === "expense").forEach((t) => {
      const mName = resolveMerchantName(t, cache.merchants || []);
      if (!mName) return;
      const key = mName.toLowerCase();
      if (!merchMap[key]) merchMap[key] = { name: mName, total: 0, count: 0, txs: [] };
      merchMap[key].total += t.amount;
      merchMap[key].count += 1;
      merchMap[key].txs.push(t);
    });
    const merchStats = Object.values(merchMap).sort((a, b) => b.total - a.total).map((m, idx) => ({
      ...m,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
    }));
    const totalMerchExp = merchStats.reduce((s, m) => s + m.total, 0);
    const merchBarHtml = totalMerchExp > 0
      ? merchStats.slice(0, 6).map((m) => `<div style="height:100%;width:${((m.total / totalMerchExp) * 100).toFixed(1)}%;background:${m.color};"></div>`).join("")
      : `<div style="height:100%;width:100%;background:var(--cf-border);"></div>`;
    const merchLegendHtml = merchStats.slice(0, 5).map((m) => {
      const pct = totalMerchExp > 0 ? Math.round((m.total / totalMerchExp) * 100) : 0;
      return `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:8px;height:8px;border-radius:50%;background:${m.color};"></span>${escapeHtml(m.name)} ${pct}%</span>`;
    }).join("");

    // Comparison
    const cmpPrev = mState.compareMode === "full-month" ? prevExpFull : prevExpSame;
    const cmpCurr = expense;
    const cmpMax = Math.max(1, cmpPrev, cmpCurr);
    const prevBarH = cmpPrev > 0 ? Math.max(8, Math.round((cmpPrev / cmpMax) * 80)) : 6;
    const currBarH = cmpCurr > 0 ? Math.max(8, Math.round((cmpCurr / cmpMax) * 80)) : 6;
    let cmpDesc = "Belum ada pengeluaran pada periode pembanding.";
    if (cmpPrev > 0 && cmpCurr > 0) {
      const diff = Math.round(((cmpCurr - cmpPrev) / cmpPrev) * 100);
      cmpDesc = diff >= 0 ? `Pengeluaran naik ${diff}% dibanding ${prevMonthName}.` : `Pengeluaran hemat ${Math.abs(diff)}% dibanding ${prevMonthName}.`;
    } else if (cmpPrev > 0 && cmpCurr === 0) {
      cmpDesc = `Belum ada pengeluaran di ${monthName} (periode lalu ${formatRupiahSpaced(cmpPrev)}).`;
    }

    // Calendar Heatmap (Monday-first)
    const firstDow = new Date(y, m, 1).getDay();
    const emptySlots = firstDow === 0 ? 6 : firstDow - 1;
    const maxDayExp = Math.max(1, ...Object.values(byDayExpense));
    let calHtml = `<span></span>`.repeat(emptySlots);
    for (let d = 1; d <= daysInMonth; d++) {
      const amt = byDayExpense[d] || 0;
      const isFuture = isCurrentMonth && d > now.getDate();
      let lvl = "";
      if (amt > 0) {
        const r = amt / maxDayExp;
        lvl = r >= 0.7 ? "is-lvl3" : (r >= 0.35 ? "is-lvl2" : "is-lvl1");
      }
      const dd = String(d).padStart(2, "0");
      calHtml += `<button type="button" data-open-day="${d}" class="cfm-cal-day ${lvl}${isFuture ? " is-future" : ""}"><span>${dd}</span>${lvl === "is-lvl3" ? `<span style="width:4px;height:4px;border-radius:50%;background:#fff;margin-top:2px;"></span>` : ""}</button>`;
    }

    // Weekday pattern (Mon=0 .. Sun=6)
    const weekdaySum = [0, 0, 0, 0, 0, 0, 0];
    monthTx.filter((t) => t.type === "expense").forEach((t) => {
      const dt = _parseLocalDate(t.date);
      const wd = dt.getDay() === 0 ? 6 : dt.getDay() - 1;
      weekdaySum[wd] += t.amount;
    });
    const wdTotal = weekdaySum.reduce((s, v) => s + v, 0);
    const wdPeakIdx = wdTotal > 0 ? weekdaySum.indexOf(Math.max(...weekdaySum)) : -1;
    const wdNames = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
    const weekdayHtml = wdNames.map((nm, idx) => {
      const pct = wdTotal > 0 ? Math.round((weekdaySum[idx] / wdTotal) * 100) : 0;
      const isPeak = idx === wdPeakIdx && pct > 0;
      return `
        <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
          <span class="cfm-weekday-circle ${isPeak ? "is-peak" : ""}">${pct}%</span>
          <span class="cfm-mono-xs" style="${isPeak ? "color:var(--cf-ink);font-weight:700;" : ""}">${nm}</span>
        </div>`;
    }).join("");

    // Net worth / saldo progression
    const wealth = DataStore.computeTotalWealth(allTx, cache.accounts, cache.savingsTargets);
    const nwMonths = mState.nwRange === "1T" ? 12 : (mState.nwRange === "3B" ? 3 : 1);
    const nwStart = new Date(now.getFullYear(), now.getMonth() - nwMonths + 1, 1);
    const nwStartIso = localDateISO(nwStart);
    const sortedAll = allTx.slice().sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    (cache.accounts || []).forEach((a) => { running += Number(a.initialBalance || 0); });
    const nwPoints = [];
    sortedAll.forEach((t) => {
      if (t.type === "income") running += t.amount;
      else if (t.type === "expense") running -= t.amount;
      if (t.date >= nwStartIso) nwPoints.push({ date: t.date, val: running });
    });
    if (nwPoints.length === 0) nwPoints.push({ date: nwStartIso, val: wealth.dompet }, { date: localDateISO(now), val: wealth.dompet });
    if (nwPoints.length === 1) nwPoints.unshift({ date: nwStartIso, val: nwPoints[0].val });

    const nwMin = Math.min(...nwPoints.map((p) => p.val));
    const nwMax = Math.max(...nwPoints.map((p) => p.val));
    const nwSpan = Math.max(1, nwMax - nwMin);
    const nwCoords = nwPoints.map((p, i) => {
      const x = 12 + (i / (nwPoints.length - 1)) * 276;
      const yCoord = 76 - ((p.val - nwMin) / nwSpan) * 54;
      return `${x.toFixed(1)},${yCoord.toFixed(1)}`;
    });
    const nwLineD = "M" + nwCoords.join(" L");
    const nwAreaD = nwLineD + ` L288,84 L12,84 Z`;
    const lastCoord = nwCoords[nwCoords.length - 1].split(",");

    body.innerHTML = `
      <!-- Hero Rapor -->
      <section class="cfm-inz-hero">
        <div class="cfm-bookmark" aria-hidden="true"><span class="cfm-bookmark-dot"></span></div>
        <div style="padding-right:32px;">
          <h2 class="cfm-inz-hero-title">Rapor <em>${monthName}.</em></h2>
          <p class="cfm-chart-sub" style="margin-top:2px;">1–${elapsedDays} ${monthName} ${y} · ${monthTx.length} catatan</p>
        </div>
        <div class="cfm-inz-center-metric">
          <span class="cfm-subbox-note">${heroPrimaryLabel}</span>
          <p class="cfm-inz-big-val">${formatRupiahSpaced(heroPrimaryVal)}</p>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;">
          <div class="cfm-inz-subcard">
            <span class="cfm-subbox-note">${heroSecondaryLabel}</span>
            <span class="cfm-inz-subval ${mState.tab === "pemasukan" ? "" : "is-inc"}">${formatRupiahSpaced(heroSecondaryVal)}</span>
          </div>
          <div class="cfm-inz-subcard">
            <span class="cfm-subbox-note">vs bulan lalu</span>
            <span class="cfm-inz-subval">${vsLastText}</span>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 4px;">
          <span class="cfm-subbox-note" style="font-size:13px;">Selisih arus uang</span>
          <span style="font-family:var(--cf-font-display);font-size:18px;font-weight:700;font-variant-numeric:tabular-nums;color:${net < 0 ? "var(--cf-accent-ink)" : "var(--cf-ink)"};">${net > 0 ? "+" : ""}${formatRupiahSpaced(net)}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding-top:8px;border-top:1px solid var(--cf-border);">
          <div>
            <span class="cfm-subbox-note">Rata-rata/hari</span>
            <p style="margin:2px 0 0;font-size:14px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(avgPerDay)}</p>
          </div>
          <div style="text-align:right;">
            <span class="cfm-subbox-note">${peakDayText}</span>
            <p style="margin:2px 0 0;font-size:14px;font-weight:600;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;">${peakDayVal}</p>
          </div>
        </div>
      </section>

      <!-- Rincian per Kategori -->
      <section class="cfm-inz-card">
        <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:8px;">
          <div>
            <span class="cfm-mono-label">${monthName.toUpperCase()} ${y}</span>
            <h2 class="cfm-inz-title">Rincian <em>per kategori</em></h2>
          </div>
          <span class="cfm-mono-label">${sortedCats.length} kategori</span>
        </div>
        ${sortedCats.length === 0 ? `<p class="cfm-subbox-note">Belum ada ${heroPrimaryLabel.toLowerCase()} pada bulan ini.</p>` : `
          <div class="cfm-inz-donut-box">
            <svg viewBox="0 0 318 228" style="width:100%;height:100%;overflow:visible;" role="img" aria-label="Donut rincian per kategori">
              <g transform="rotate(-90 159 114)">
                <circle cx="159" cy="114" r="50" fill="none" stroke="var(--cf-border)" stroke-width="14"></circle>
                ${donutCirclesHtml}
              </g>
              ${calloutLinesHtml}
            </svg>
            <div class="cfm-inz-donut-center">
              <span style="font-size:11px;color:var(--cf-muted);">${heroPrimaryLabel}</span>
              <span style="font-family:var(--cf-font-display);font-size:14px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(totalCatAmt)}</span>
            </div>
            ${calloutBtnsHtml}
          </div>
          <button type="button" id="cfmAllCatsBtn" class="cfm-inz-pill-btn">
            <span>Lihat semua kategori</span><span aria-hidden="true">↗</span>
          </button>
        `}
      </section>

      <!-- Rincian per Akun -->
      <section class="cfm-inz-card">
        <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:8px;">
          <div>
            <span class="cfm-mono-label">${monthName.toUpperCase()} ${y}</span>
            <h2 class="cfm-inz-title">Rincian <em>per akun</em></h2>
          </div>
          <span class="cfm-mono-label">Porsi pengeluaran</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <div class="cfm-stacked-bar">${accBarHtml}</div>
          <div style="display:flex;flex-wrap:wrap;gap:12px;font-size:11px;color:var(--cf-muted);">${accLegendHtml || "<span>Belum ada pengeluaran akun</span>"}</div>
        </div>
        <div class="cfm-acc-box">
          ${accStats.map((a, idx) => `
            <button type="button" data-acc-idx="${idx}" class="cfm-acc-row ${(a.inc === 0 && a.exp === 0) ? "is-dim" : ""}">
              <div class="cfm-tx-left">
                <div class="cfm-wallet-chip" style="border-radius:50%;">${accountLogoMarkup(a.acc, 22)}</div>
                <div style="min-width:0;">
                  <span style="font-size:14px;font-weight:600;color:var(--cf-ink);display:block;">${escapeHtml(a.acc.name)}</span>
                  <span style="font-size:11px;color:var(--cf-muted);font-variant-numeric:tabular-nums;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Saldo ${formatRupiahSpaced(a.bal)}${(a.inc === 0 && a.exp === 0) ? "" : ` · Keluar ${formatRupiahSpaced(a.exp)}`}</span>
                </div>
              </div>
              <span class="material-symbols-outlined" style="font-size:18px;color:var(--cf-muted);" aria-hidden="true">chevron_right</span>
            </button>
          `).join("")}
        </div>
      </section>

      <!-- Rincian per Merchant (hanya pengeluaran, disembunyikan di tab Pemasukan; minimized jika kosong) -->
      ${mState.tab === "pemasukan" ? "" : (merchStats.length === 0 ? `<section class="cfm-inz-card" style="padding:14px 16px;gap:8px;">
        <button type="button" id="cfmMerchMinToggle" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;background:none;border:none;padding:0;cursor:pointer;text-align:left;">
          <div style="min-width:0;">
            <span class="cfm-mono-label" style="display:block;">RINCIAN PER MERCHANT</span>
            <span style="font-size:12.5px;color:var(--cf-muted);">Belum ada transaksi merchant bulan ini</span>
          </div>
          <span class="material-symbols-outlined" style="font-size:18px;color:var(--cf-muted);transform:${mState.mobMerchExpanded ? "rotate(180deg)" : "none"};transition:transform 150ms ease;" aria-hidden="true">expand_more</span>
        </button>
        ${mState.mobMerchExpanded ? `<p class="cfm-subbox-note" style="margin:4px 0 0;padding-top:8px;border-top:1px dashed var(--cf-border);">Catat transaksi dengan memilih merchant agar rincian belanja per toko tampil di sini.</p>` : ""}
      </section>` : `<section class="cfm-inz-card">
        <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:8px;">
          <div>
            <span class="cfm-mono-label">${monthName.toUpperCase()} ${y}</span>
            <h2 class="cfm-inz-title">Rincian <em>per merchant</em></h2>
          </div>
          <span class="cfm-mono-label">Porsi belanja</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <div class="cfm-stacked-bar">${merchBarHtml}</div>
          <div style="display:flex;flex-wrap:wrap;gap:12px;font-size:11px;color:var(--cf-muted);">${merchLegendHtml}</div>
        </div>
        <div class="cfm-acc-box">
          ${merchStats.map((m, idx) => `
            <button type="button" data-merch-idx="${idx}" class="cfm-acc-row">
              <div class="cfm-tx-left">
                <span style="width:36px;height:36px;border-radius:50%;background:var(--cf-blush);color:${m.color};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                  <span class="material-symbols-outlined" style="font-size:19px;" aria-hidden="true">storefront</span>
                </span>
                <div style="min-width:0;">
                  <span style="font-size:14px;font-weight:600;color:var(--cf-ink);display:block;">${escapeHtml(m.name)}</span>
                  <span style="font-size:11px;color:var(--cf-muted);font-variant-numeric:tabular-nums;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${m.count} transaksi · Keluar ${formatRupiahSpaced(m.total)}</span>
                </div>
              </div>
              <span class="material-symbols-outlined" style="font-size:18px;color:var(--cf-muted);" aria-hidden="true">chevron_right</span>
            </button>
          `).join("")}
        </div>
      </section>`)}

      <!-- Bulan ini vs bulan lalu -->
      <section class="cfm-inz-card">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
          <div>
            <span class="cfm-mono-label">${prevMonthName} ${prevY} → ${monthName} ${y}</span>
            <h2 class="cfm-inz-title">Bulan ini vs <em>bulan lalu</em></h2>
          </div>
          <button type="button" id="cfmShareCompareBtn" class="cfm-pg-btn" style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;">
            <span class="material-symbols-outlined" style="font-size:14px;" aria-hidden="true">ios_share</span>
            <span>Bagikan</span>
          </button>
        </div>
        <div class="cfm-compare-seg">
          <button type="button" data-compare-mode="same-date" class="cfm-compare-btn ${mState.compareMode === "same-date" ? "is-active" : ""}">Tanggal yang sama</button>
          <button type="button" data-compare-mode="full-month" class="cfm-compare-btn ${mState.compareMode === "full-month" ? "is-active" : ""}">Bulan penuh</button>
        </div>
        <span class="cfm-mono-label">${mState.compareMode === "full-month" ? `Bulan penuh · 1–${prevDaysInMonth} ${prevMonthName.slice(0,3)} vs 1–${daysInMonth} ${monthName.slice(0,3)}` : `Tanggal yang sama · 1–${elapsedDays}`}</span>
        <div class="cfm-compare-bars">
          <div class="cfm-compare-col">
            <span style="font-size:12px;font-weight:600;color:var(--cf-muted);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(cmpPrev)}</span>
            <div style="width:56px;height:${prevBarH}px;border-radius:8px 8px 0 0;background:var(--cf-border);"></div>
            <span style="font-size:11px;color:var(--cf-muted);padding-bottom:8px;">${prevMonthName} ${prevY}</span>
          </div>
          <div class="cfm-compare-col">
            <span style="font-size:12px;font-weight:600;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(cmpCurr)}</span>
            <div style="width:56px;height:${currBarH}px;border-radius:12px 12px 0 0;background:linear-gradient(to top, var(--cf-accent), #F2B59B);"></div>
            <span style="font-size:11px;font-weight:600;color:var(--cf-ink);padding-bottom:8px;">${monthName} ${y}</span>
          </div>
        </div>
        <p class="cfm-subbox-note">${cmpDesc}</p>
      </section>

      <!-- Aktivitas per hari -->
      <section class="cfm-inz-card">
        <div>
          <span class="cfm-mono-label">${monthName.toUpperCase()} ${y}</span>
          <h2 class="cfm-inz-title">Aktivitas per <em>hari</em></h2>
          <p class="cfm-chart-sub">Pilih tanggal untuk melihat pengeluarannya.</p>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div class="cfm-cal-grid" style="font-size:11px;font-weight:600;color:var(--cf-muted);text-transform:uppercase;">
            <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span>
          </div>
          <div class="cfm-cal-grid">${calHtml}</div>
          <div style="display:flex;align-items:center;justify-content:flex-end;gap:6px;padding-top:4px;font-size:11px;color:var(--cf-muted);">
            <span>Sedikit</span>
            <span style="width:10px;height:10px;border-radius:50%;background:var(--cf-border);"></span>
            <span style="width:10px;height:10px;border-radius:50%;background:var(--cf-accent-soft);"></span>
            <span style="width:10px;height:10px;border-radius:50%;background:#EC9E7B;"></span>
            <span style="width:10px;height:10px;border-radius:50%;background:var(--cf-accent);"></span>
            <span>Banyak</span>
          </div>
        </div>
        <div style="padding-top:12px;border-top:1px solid var(--cf-border);display:flex;flex-direction:column;gap:10px;">
          <span style="font-size:12px;font-weight:600;color:var(--cf-ink);">Pola hari dalam sepekan</span>
          <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center;">${weekdayHtml}</div>
        </div>
      </section>

      <!-- Perkembangan saldo -->
      <section class="cfm-inz-card">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
          <div>
            <span class="cfm-mono-label">Total semua dompet</span>
            <h2 class="cfm-inz-title">Perkembangan <em>saldo</em></h2>
          </div>
          <span style="font-family:var(--cf-font-display);font-size:19px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;white-space:nowrap;">${formatRupiahSpaced(wealth.total)}</span>
        </div>
        <div style="border-radius:16px;background:var(--cf-surface);border:1px solid var(--cf-border);padding:12px;">
          <svg viewBox="0 0 300 100" style="width:100%;height:96px;overflow:visible;" role="img" aria-label="Grafik perkembangan saldo">
            <defs>
              <linearGradient id="cfmNwArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#E07A50" stop-opacity="0.28"></stop>
                <stop offset="100%" stop-color="#E07A50" stop-opacity="0.0"></stop>
              </linearGradient>
            </defs>
            <line x1="8" y1="22" x2="292" y2="22" stroke="var(--cf-border)" stroke-dasharray="3 3"></line>
            <line x1="8" y1="54" x2="292" y2="54" stroke="var(--cf-border)" stroke-dasharray="3 3"></line>
            <line x1="8" y1="84" x2="292" y2="84" stroke="var(--cf-border)"></line>
            <path d="${nwAreaD}" fill="url(#cfmNwArea)"></path>
            <path d="${nwLineD}" fill="none" stroke="var(--cf-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
            <circle cx="${lastCoord[0]}" cy="${lastCoord[1]}" r="3.5" fill="var(--cf-accent)"></circle>
            <text x="8" y="98" font-size="9.5" fill="var(--cf-muted)" font-family="Plus Jakarta Sans">${nwPoints[0].date.slice(8, 10)} ${SHORT_MONTHS_UP[parseInt(nwPoints[0].date.slice(5, 7), 10) - 1] || ""}</text>
            <text x="256" y="98" font-size="9.5" fill="var(--cf-muted)" font-family="Plus Jakarta Sans">Hari ini</text>
          </svg>
        </div>
        <div class="cfm-nw-range">
          <button type="button" data-nw-range="1B" class="cfm-nw-btn ${mState.nwRange === "1B" ? "is-active" : ""}">1B</button>
          <button type="button" data-nw-range="3B" class="cfm-nw-btn ${mState.nwRange === "3B" ? "is-active" : ""}">3B</button>
          <button type="button" data-nw-range="1T" class="cfm-nw-btn ${mState.nwRange === "1T" ? "is-active" : ""}">1T</button>
        </div>
      </section>

      <!-- Kartu Struk Evaluasi Bulanan -->
      <section id="ai-statistik-card" class="cf-receipt-card is-stat is-stat-mobile"></section>
    `;

    // Wire interactive handlers
    const showCategorySheet = (catObj) => {
      const pct = totalCatAmt > 0 ? Math.round((catObj.total / totalCatAmt) * 100) : 0;
      const childrenHtml = (catObj.isMerged && catObj.children)
        ? `<div class="cfm-acc-box">${catObj.children.map((ch, idx) => {
            const chPct = totalCatAmt > 0 ? Math.round((ch.total / totalCatAmt) * 100) : 0;
            return `
              <div class="cfm-acc-row" style="cursor:default;">
                <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                  <span style="width:8px;height:8px;border-radius:50%;background:${DONUT_COLORS[(idx + 2) % DONUT_COLORS.length]};flex-shrink:0;"></span>
                  <span style="font-size:13px;font-weight:600;color:var(--cf-ink);">${escapeHtml(ch.name)}</span>
                </div>
                <span style="font-size:12px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(ch.total)} · ${chPct}%</span>
              </div>`;
          }).join("")}</div>`
        : "";
      const rowsHtml = catObj.txs.slice(0, 15).map((t) => `
        <div style="padding:12px 14px;border-radius:16px;background:var(--cf-surface);border:1px solid var(--cf-border);display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span style="font-size:13px;font-weight:600;color:var(--cf-ink);">${parseInt(t.date.slice(8, 10), 10)} ${monthName.slice(0, 3)} · ${escapeHtml(formatTxDisplayLabel(t, catObj.name))}</span>
          <span style="font-size:13px;font-weight:600;color:${activeFlowType === "income" ? "var(--cf-sage-ink)" : "var(--cf-accent-ink)"};font-variant-numeric:tabular-nums;">${activeFlowType === "income" ? "+" : "-"}${formatRupiahSpaced(t.amount)}</span>
        </div>`).join("");
      openMobileSheet(`Detail kategori: ${catObj.name}`, `
        <div>
          <h3 class="cfm-inz-title" style="margin:0;">${escapeHtml(catObj.name)}</h3>
          <span class="cfm-subbox-note">${monthName} ${y}</span>
        </div>
        <div>
          <p class="cfm-inz-big-val" style="font-size:30px;color:${activeFlowType === "income" ? "var(--cf-sage-ink)" : "var(--cf-accent-ink)"};">${formatRupiahSpaced(catObj.total)}</p>
          <p class="cfm-subbox-note">${pct}% dari total ${heroPrimaryLabel.toLowerCase()} · ${catObj.txs.length} transaksi</p>
        </div>
        ${childrenHtml}
        <div style="display:flex;flex-direction:column;gap:8px;">${rowsHtml}</div>
        <a href="#/transaction" class="cfm-sheet-save" style="text-align:center;text-decoration:none;display:block;">Lihat semua transaksi ↗</a>
      `);
    };

    body.querySelectorAll("[data-donut-key]").forEach((el) => {
      el.addEventListener("click", () => {
        const sl = donutSlices.find((s) => s.key === el.getAttribute("data-donut-key"));
        if (!sl) return;
        showCategorySheet(sl);
      });
    });

    const allCatsBtn = document.getElementById("cfmAllCatsBtn");
    if (allCatsBtn) {
      allCatsBtn.addEventListener("click", () => {
        const listHtml = sortedCats.map((c, i) => {
          const pct = totalCatAmt > 0 ? Math.round((c.total / totalCatAmt) * 100) : 0;
          return `
            <button type="button" data-sheet-cat-idx="${i}" class="cfm-acc-row">
              <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                <span style="width:8px;height:8px;border-radius:50%;background:${DONUT_COLORS[i % DONUT_COLORS.length]};flex-shrink:0;"></span>
                <span style="font-size:13px;font-weight:600;color:var(--cf-ink);truncate;">${escapeHtml(c.name)}</span>
              </div>
              <span style="font-size:12px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(c.total)} · ${pct}%</span>
            </button>`;
        }).join("");
        openMobileSheet(`Semua kategori · ${monthName} ${y}`, `
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;">
            <h3 class="cfm-inz-title">${sortedCats.length} kategori</h3>
            <span style="font-family:var(--cf-font-display);font-size:16px;font-weight:600;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(totalCatAmt)}</span>
          </div>
          <div class="cfm-acc-box">${listHtml}</div>
        `);
        document.querySelectorAll("[data-sheet-cat-idx]").forEach((b) => {
          b.addEventListener("click", () => {
            const c = sortedCats[Number(b.getAttribute("data-sheet-cat-idx"))];
            if (c) showCategorySheet(c);
          });
        });
      });
    }

    body.querySelectorAll("[data-acc-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const a = accStats[Number(btn.getAttribute("data-acc-idx"))];
        if (!a) return;
        const txsHtml = a.txs.length === 0
          ? `<p class="cfm-subbox-note">Belum ada transaksi tercatat di akun ${escapeHtml(a.acc.name)} pada ${monthName} ${y}.</p>`
          : a.txs.slice(0, 12).map((t) => {
              const cat = t.type === "transfer" ? { name: "Transfer" } : resolveCategory(t, catMap);
              return `
                <div style="padding:10px 0;border-top:1px solid var(--cf-border);display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:13px;font-weight:500;color:var(--cf-ink);">${parseInt(t.date.slice(8, 10), 10)} ${monthName.slice(0, 3)} · ${escapeHtml(formatTxDisplayLabel(t, cat.name))}</span>
                  <span style="font-size:13px;font-weight:600;color:${t.type === "income" ? "var(--cf-sage-ink)" : "var(--cf-accent-ink)"};font-variant-numeric:tabular-nums;">${t.type === "income" ? "+" : "-"}${formatRupiahSpaced(t.amount)}</span>
                </div>`;
            }).join("");
        openMobileSheet(`Detail akun: ${a.acc.name}`, `
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="cfm-wallet-chip">${accountLogoMarkup(a.acc, 24)}</div>
            <div><h3 class="cfm-inz-title">${escapeHtml(a.acc.name)}</h3><span class="cfm-subbox-note">${monthName} ${y}</span></div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">
            <div class="cfm-inz-subcard"><span class="cfm-subbox-note">Masuk</span><span style="font-size:12px;font-weight:600;color:var(--cf-sage-ink);font-variant-numeric:tabular-nums;">+${formatRupiahSpaced(a.inc)}</span></div>
            <div class="cfm-inz-subcard"><span class="cfm-subbox-note">Keluar</span><span style="font-size:12px;font-weight:600;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;">-${formatRupiahSpaced(a.exp)}</span></div>
            <div class="cfm-inz-subcard"><span class="cfm-subbox-note">Saldo</span><span style="font-size:12px;font-weight:600;color:var(--cf-ink);font-variant-numeric:tabular-nums;">${formatRupiahSpaced(a.bal)}</span></div>
          </div>
          <div class="cfm-acc-box">${txsHtml}</div>
          <a href="#/transaction" class="cfm-sheet-save" style="text-align:center;text-decoration:none;display:block;">Lihat semua transaksi ↗</a>
        `);
      });
    });

    body.querySelectorAll("[data-merch-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mItem = merchStats[Number(btn.getAttribute("data-merch-idx"))];
        if (!mItem) return;
        const pct = totalMerchExp > 0 ? Math.round((mItem.total / totalMerchExp) * 100) : 0;
        const txsHtml = mItem.txs.slice(0, 12).map((t) => {
          const cat = resolveCategory(t, catMap);
          return `
            <div style="padding:10px 0;border-top:1px solid var(--cf-border);display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:13px;font-weight:500;color:var(--cf-ink);">${parseInt(t.date.slice(8, 10), 10)} ${monthName.slice(0, 3)} · ${escapeHtml(formatTxDisplayLabel(t, cat.name))}</span>
              <span style="font-size:13px;font-weight:600;color:var(--cf-accent-ink);font-variant-numeric:tabular-nums;">-${formatRupiahSpaced(t.amount)}</span>
            </div>`;
        }).join("");
        openMobileSheet(`Detail merchant: ${mItem.name}`, `
          <div style="display:flex;align-items:center;gap:12px;">
            <span style="width:44px;height:44px;border-radius:16px;background:var(--cf-blush);color:${mItem.color};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              <span class="material-symbols-outlined" style="font-size:22px;">storefront</span>
            </span>
            <div>
              <h3 class="cfm-inz-title">${escapeHtml(mItem.name)}</h3>
              <span class="cfm-subbox-note">${monthName} ${y} · ${pct}% porsi belanja</span>
            </div>
          </div>
          <div>
            <p class="cfm-inz-big-val" style="font-size:30px;color:var(--cf-accent-ink);">${formatRupiahSpaced(mItem.total)}</p>
            <p class="cfm-subbox-note">${mItem.count} transaksi tercatat di ${escapeHtml(mItem.name)}</p>
          </div>
          <div class="cfm-acc-box">${txsHtml}</div>
          <a href="#/transaction" class="cfm-sheet-save" style="text-align:center;text-decoration:none;display:block;">Lihat semua transaksi ↗</a>
        `);
      });
    });

    body.querySelectorAll("[data-compare-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mState.compareMode = btn.getAttribute("data-compare-mode") || "same-date";
        renderMobileSections();
      });
    });

    const shareBtn = document.getElementById("cfmShareCompareBtn");
    if (shareBtn) {
      shareBtn.addEventListener("click", () => {
        const text = `Rapor ${monthName} ${y} (CashFlowZ): Pengeluaran ${formatRupiahSpaced(expense)}, Pemasukan ${formatRupiahSpaced(income)}, Selisih ${formatRupiahSpaced(net)}.`;
        if (navigator.share) {
          navigator.share({ title: `Rapor ${monthName} ${y}`, text }).catch(() => {});
        } else if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(() => Toast.success("Ringkasan disalin ke clipboard."));
        }
      });
    }

    body.querySelectorAll("[data-open-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const d = Number(btn.getAttribute("data-open-day"));
        const dayIso = `${mk}-${String(d).padStart(2, "0")}`;
        const dayTxs = monthTx.filter((t) => t.date === dayIso);
        const listHtml = dayTxs.length === 0
          ? `<p class="cfm-subbox-note">Tidak ada transaksi tercatat pada ${d} ${monthName} ${y}.</p>`
          : `<div class="cfm-acc-box">${dayTxs.map((t) => {
              const cat = t.type === "transfer" ? { name: "Transfer" } : resolveCategory(t, catMap);
              return `
                <div style="padding:12px 0;border-top:1px solid var(--cf-border);display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:13px;font-weight:600;color:var(--cf-ink);">${escapeHtml(formatTxDisplayLabel(t, cat.name))}</span>
                  <span style="font-size:13px;font-weight:600;color:${t.type === "income" ? "var(--cf-sage-ink)" : "var(--cf-accent-ink)"};font-variant-numeric:tabular-nums;">${t.type === "income" ? "+" : "-"}${formatRupiahSpaced(t.amount)}</span>
                </div>`;
            }).join("")}</div>`;
        openMobileSheet(`${d} ${monthName} ${y} · ${dayTxs.length} catatan`, `
          ${listHtml}
          <a href="#/transaction" class="cfm-sheet-save" style="text-align:center;text-decoration:none;display:block;">Lihat semua transaksi ↗</a>
        `);
      });
    });

    const merchMinToggle = document.getElementById("cfmMerchMinToggle");
    if (merchMinToggle) {
      merchMinToggle.addEventListener("click", () => {
        mState.mobMerchExpanded = !mState.mobMerchExpanded;
        renderMobileSections();
      });
    }

    body.querySelectorAll("[data-nw-range]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mState.nwRange = btn.getAttribute("data-nw-range") || "3B";
        renderMobileSections();
      });
    });

    renderAiStatistikCard(y, m);
  }

  return { render };
})();

