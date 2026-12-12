const SettingView = (function () {
  let accountsCache = [];
  let categoriesCache = { income: [], expense: [] };
  let savingsTargetsCache = [];
  let catMgmtType = "income";

  // Called from the Profile popup's "Kelola Data" section.
  function openAccountManager(username) {
    renderAccountMgmtList(username);
  }
  function openCategoryManager(username, type) {
    catMgmtType = type || "income";
    renderCategoryMgmtList(username);
  }

  function openSavingsModal(username) {
    renderSavingsMgmtList(username);
  }

  function renderSavingsMgmtList(username, onClose) {
    Promise.all([DataStore.getSavingsTargets(username), DataStore.getTransactions(username)]).then(([targets, allTx]) => {
      savingsTargetsCache = targets || [];
      const rows = savingsTargetsCache.length
        ? savingsTargetsCache.map((s) => {
          const totalSaved = Math.max(0, DataStore.computeSavingsBalance(allTx, s));
          return `
          <div class="cat-card" data-id="${s.id}">
            <span class="cat-card-emoji">${s.icon || "🎯"}</span>
            <span class="cat-card-name">${escapeHtml(s.name)}</span>
            <span class="cat-card-sub">${s.targetAmount > 0 ? formatRupiah(s.targetAmount) : "Bebas"} · terkumpul ${formatRupiah(totalSaved)}</span>
            <span class="cat-card-arrow"><i data-lucide="chevron-right"></i></span>
          </div>`;
        }).join("")
        : `<p class="acc-mgmt-empty">Belum ada target tabungan. Klik Tambah untuk membuat target pertamamu.</p>`;

      Modal.open(`
        <div class="modal-head"><h3>Tabungan</h3><button class="modal-close" id="savingsMgmtClose"><i data-lucide="x"></i></button></div>
        <div class="modal-body">
          <div class="acc-mgmt-toolbar" style="margin-top:10px;">
            <button class="btn btn-outline btn-sm" id="savingsAddBtn" type="button"><i data-lucide="plus"></i> Tambah</button>
          </div>
          <div class="cat-card-list" id="savingsMgmtList">${rows}</div>
        </div>`);

      document.getElementById("savingsMgmtClose").onclick = () => { Modal.close(() => { onClose && onClose(); }); };
      document.getElementById("savingsAddBtn").onclick = () => renderSavingsForm(username, null, onClose);

      document.querySelectorAll("#savingsMgmtList .cat-card").forEach((card) => {
        card.addEventListener("click", () => {
          const s = savingsTargetsCache.find((x) => x.id === card.dataset.id);
          if (!s) return;
          showSavingsDetail(s, username, onClose);
        });
      });
      refreshIcons();
    }).catch((err) => {
      console.error("[Setting] load savings error:", err);
      Toast.error("Gagal memuat data tabungan.");
    });
  }

  function renderSavingsForm(username, editTarget, onClose) {
    const isEdit = !!editTarget;
    let chosenIcon = isEdit ? editTarget.icon : "🎯";
    let chosenColor = isEdit ? (editTarget.color || "#d89a3d") : "#d89a3d";

    Modal.open(`
      <div class="modal-head"><h3>${isEdit ? "Edit Tabungan" : "Tambah Tabungan"}</h3><button class="modal-close" id="savingsFormClose"><i data-lucide="x"></i></button></div>
      <div class="modal-body">
        <div class="form-group"><label>Nama Tabungan</label><input type="text" class="form-control" id="savFormName" value="${isEdit ? escapeHtml(editTarget.name) : ""}" placeholder="Contoh: Laptop Gaming"></div>
        <div class="form-group"><label>Target Nominal (Rp)</label><input type="number" min="0" class="form-control" id="savFormTarget" value="${isEdit ? (editTarget.targetAmount || "") : ""}" placeholder="Contoh: 10000000"></div>
        <div class="form-group"><label>Sudah Terkumpul (Rp)</label><input type="number" min="0" class="form-control" id="savFormCurrent" value="${isEdit ? (editTarget.currentAmount || "") : ""}" placeholder="Contoh: 500000"></div>
        <div class="form-row">
          <div class="form-group"><label>Tanggal Target (Opsional)</label><input type="date" class="form-control" id="savFormDueDate" value="${isEdit ? (editTarget.dueDate || "") : ""}"></div>
          <div class="form-group"><label>Warna (Opsional)</label><input type="color" class="form-control" id="savFormColor" value="${chosenColor}"></div>
        </div>
        <div class="form-group"><label>Ikon (Opsional)</label>${emojiPickerHtml("savFormIcon", chosenIcon)}</div>
        <div class="form-group"><label>Catatan (Opsional)</label><textarea class="form-control" id="savFormNote" rows="2" placeholder="Contoh: Dana liburan akhir tahun">${isEdit ? escapeHtml(editTarget.note || "") : ""}</textarea></div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-outline" id="savFormBack" type="button">Kembali</button>
        <button class="btn btn-primary" id="savFormSave" type="button">${isEdit ? "Simpan" : "Tambah"}</button>
      </div>`);
    refreshIcons();
    wireEmojiPicker(document.getElementById("modalBox"), "savFormIcon", chosenIcon, (v) => { chosenIcon = v; });

    document.getElementById("savingsFormClose").onclick = () => { Modal.close(() => { onClose && onClose(); }); };
    document.getElementById("savFormBack").onclick = () => renderSavingsMgmtList(username, onClose);
    document.getElementById("savFormSave").onclick = () => {
      const saveBtn = document.getElementById("savFormSave");
      const name = document.getElementById("savFormName").value.trim();
      const targetAmount = parseFloat(document.getElementById("savFormTarget").value) || 0;
      const currentAmount = parseFloat(document.getElementById("savFormCurrent").value) || 0;
      const dueDate = document.getElementById("savFormDueDate").value;
      const color = document.getElementById("savFormColor").value;
      const note = document.getElementById("savFormNote").value.trim();
      if (!name) return Toast.error("Nama tabungan wajib diisi.");
      const payload = { name, targetAmount: targetAmount > 0 ? targetAmount : 0, currentAmount, dueDate: dueDate || "", color, icon: chosenIcon || "🎯", note };
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span class="btn-spinner"></span> Menyimpan...';
      if (isEdit) {
        DataStore.updateSavingsTarget(username, editTarget.id, payload).then(() => {
          Toast.success("Target tabungan berhasil diperbarui.");
          renderSavingsMgmtList(username, onClose);
        }).catch((err) => {
          console.error(err); Toast.error("Gagal menyimpan. Coba lagi."); saveBtn.disabled = false; saveBtn.innerHTML = "Simpan";
        });
      } else {
        DataStore.addSavingsTarget(username, { id: generateId("sav"), ...payload }).then(() => {
          Toast.success("Target tabungan berhasil ditambahkan.");
          renderSavingsMgmtList(username, onClose);
        }).catch((err) => {
          console.error(err); Toast.error("Gagal menyimpan. Coba lagi."); saveBtn.disabled = false; saveBtn.innerHTML = "Tambah";
        });
      }
    };
  }

  async function openExportModal(username) {
    try {
      const [txs, accs, cats, currentProfile] = await Promise.all([
        DataStore.getTransactions(username),
        DataStore.getAccounts(username),
        DataStore.getCategories(username),
        DataStore.getProfile(username),
      ]);
      await openPdfExportSheet(username, {
        txs,
        accounts: [...accs],
        cats,
        currentProfile,
      });
    } catch (err) {
      console.error("[Setting] load export data error:", err);
      Toast.error("Gagal memuat data ekspor.");
    }
  }

  function buildPdfDonutSvg(items, total, palette, emptyColor) {
    const C = 2 * Math.PI * 22; // 138.23
    if (!items.length || total <= 0) {
      return `<svg viewBox="0 0 64 64" style="width:44px;height:44px;flex-shrink:0;" role="img" aria-label="Belum ada data">
        <circle cx="32" cy="32" r="22" fill="none" stroke="${emptyColor || "#E5DFD3"}" stroke-width="8"></circle>
      </svg>`;
    }
    let offset = 0;
    const segs = items.map((it, idx) => {
      const len = Math.max(2, (it.total / total) * C);
      const gap = items.length > 1 ? 2 : 0;
      const dash = Math.max(1, len - gap);
      const seg = `<circle cx="32" cy="32" r="22" fill="none" stroke="${palette[idx % palette.length]}" stroke-width="8" stroke-dasharray="${dash.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"></circle>`;
      offset += len;
      return seg;
    }).join("");
    return `<svg viewBox="0 0 64 64" style="width:44px;height:44px;flex-shrink:0;" role="img" aria-label="Grafik donat">
      <g transform="rotate(-90 32 32)">
        <circle cx="32" cy="32" r="22" fill="none" stroke="#E5DFD3" stroke-width="8"></circle>
        ${segs}
      </g>
    </svg>`;
  }

  function buildPdfSparklineSvg(txList, start, end, gradId) {
    const byDay = {};
    txList.filter((t) => t.type === "income" || t.type === "expense").forEach((t) => {
      if (!t.date) return;
      byDay[t.date] = (byDay[t.date] || 0) + (t.type === "income" ? t.amount : -t.amount);
    });
    const dates = Object.keys(byDay).sort();
    let pts = [];
    if (dates.length >= 2) {
      let run = 0;
      pts = dates.map((d) => { run += byDay[d]; return { date: d, val: run }; });
    } else if (dates.length === 1) {
      pts = [{ date: dates[0], val: 0 }, { date: dates[0], val: byDay[dates[0]] }];
    } else {
      const fallback = end || start || todayISO();
      pts = [{ date: fallback, val: 0 }, { date: fallback, val: 0 }];
    }
    const vals = pts.map((p) => p.val);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = maxV - minV || 1;
    const coords = pts.map((p, i) => {
      const x = pts.length === 1 ? 120 : 2 + (i / (pts.length - 1)) * 236;
      const y = 30 - ((p.val - minV) / span) * 23;
      return [Number(x.toFixed(1)), Number(y.toFixed(1))];
    });
    const lineD = coords.map((c, i) => (i === 0 ? "M" : "L") + c[0] + "," + c[1]).join(" ");
    const areaD = `${lineD} L${coords[coords.length - 1][0]},32 L${coords[0][0]},32 Z`;
    const last = coords[coords.length - 1];
    return `<svg viewBox="0 0 240 36" style="width:100%;height:36px;overflow:visible;" role="img" aria-label="Grafik arus kas harian">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#E07A50" stop-opacity="0.22"></stop>
          <stop offset="100%" stop-color="#E07A50" stop-opacity="0"></stop>
        </linearGradient>
      </defs>
      <line x1="0" y1="10" x2="240" y2="10" stroke="#E5DFD3" stroke-dasharray="2 2" stroke-width="0.6"></line>
      <line x1="0" y1="21" x2="240" y2="21" stroke="#E5DFD3" stroke-dasharray="2 2" stroke-width="0.6"></line>
      <line x1="0" y1="32" x2="240" y2="32" stroke="#E5DFD3" stroke-width="0.8"></line>
      <path d="${areaD}" fill="url(#${gradId})"></path>
      <path d="${lineD}" fill="none" stroke="#E07A50" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path>
      <circle cx="${last[0]}" cy="${last[1]}" r="2.3" fill="#B84A24"></circle>
    </svg>`;
  }

  async function openPdfExportSheet(username, ctx) {
    const old = document.getElementById("cfPdfExportOverlay");
    if (old) old.remove();

    const txs = ctx.txs || [];
    const accounts = ctx.accounts || [];
    const cats = ctx.cats || { income: [], expense: [] };
    const currentProfile = ctx.currentProfile || null;
    const displayUser = (currentProfile && (currentProfile.name || currentProfile.email)) || username;
    let savingsTargets = [];
    try {
      savingsTargets = (await DataStore.getSavingsTargets(username)) || [];
    } catch (e) {
      savingsTargets = [];
    }

    const catMap = {};
    [...(cats.income || []), ...(cats.expense || [])].forEach((c) => { catMap[c.id] = c; });
    const accMap = {};
    accounts.forEach((a) => { accMap[a.id] = a; });
    const savMap = {};
    savingsTargets.forEach((s) => { savMap[s.id] = s.name; });

    const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const MONTHS_FULL = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const MONTHS_UP = ["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGU", "SEP", "OKT", "NOV", "DES"];
    const fmtRpSpaced = (v) => "Rp " + Math.abs(Math.round(Number(v) || 0)).toLocaleString("id-ID");
    const fmtDateShort = (iso) => {
      if (!iso || iso.length < 10) return iso || "-";
      const [y, m, d] = iso.split("-");
      return `${d} ${MONTHS_SHORT[Number(m) - 1] || m} ${y}`;
    };
    const fmtDayMon = (iso) => {
      if (!iso || iso.length < 10) return "";
      const [, m, d] = iso.split("-");
      return `${d} ${MONTHS_SHORT[Number(m) - 1] || m}`;
    };

    const nowIso = todayISO();
    const nowDt = _parseLocalDate(nowIso);
    const monthStartIso = localDateISO(new Date(nowDt.getFullYear(), nowDt.getMonth(), 1));
    const threeMonthsStartIso = localDateISO(new Date(nowDt.getFullYear(), nowDt.getMonth() - 2, 1));
    const earliestTxDate = txs.length
      ? txs.reduce((min, t) => (t.date && t.date < min ? t.date : min), txs[0].date || nowIso)
      : monthStartIso;

    let activePeriod = (ctx.initialStart || ctx.initialEnd) ? "custom" : "month";
    let activePage = 1;
    const initStart = ctx.initialStart || monthStartIso;
    const initEnd = ctx.initialEnd || nowIso;

    const overlay = document.createElement("div");
    overlay.id = "cfPdfExportOverlay";
    overlay.className = "cf-pdf-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "cfPdfHeading");
    overlay.innerHTML = `
      <div class="cf-pdf-shell">
        <header class="cf-pdf-header">
          <div>
            <span class="cf-pdf-eyebrow">EKSPOR LAPORAN</span>
            <h1 id="cfPdfHeading" class="cf-pdf-title">Ekspor <em>PDF.</em></h1>
          </div>
          <button type="button" id="cfPdfCloseBtn" class="cf-pdf-close" aria-label="Tutup halaman ekspor">
            <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
          </button>
        </header>

        <main class="cf-pdf-main">
          <div class="cf-pdf-left-col">
            <section class="cf-pdf-card" aria-label="Opsi ekspor laporan">
            <div style="display:flex;flex-direction:column;gap:8px;">
              <span class="cf-pdf-sec-label">PERIODE LAPORAN</span>
              <div class="cf-pdf-pills" role="tablist" aria-label="Pilih periode laporan">
                <button type="button" role="tab" aria-selected="${activePeriod === "month"}" data-pdf-period="month" class="cf-pdf-pill ${activePeriod === "month" ? "is-active" : ""}">Bulan Ini</button>
                <button type="button" role="tab" aria-selected="${activePeriod === "3months"}" data-pdf-period="3months" class="cf-pdf-pill ${activePeriod === "3months" ? "is-active" : ""}">3 Bulan</button>
                <button type="button" role="tab" aria-selected="${activePeriod === "all"}" data-pdf-period="all" class="cf-pdf-pill ${activePeriod === "all" ? "is-active" : ""}">Semua</button>
                <button type="button" role="tab" aria-selected="${activePeriod === "custom"}" data-pdf-period="custom" class="cf-pdf-pill ${activePeriod === "custom" ? "is-active" : ""}">Pilih Tanggal</button>
              </div>
            </div>

            <div class="cf-pdf-date-row">
              <div class="cf-pdf-date-left">
                <span class="material-symbols-outlined" style="font-size:16px;color:var(--cf-accent-ink);flex-shrink:0;" aria-hidden="true">calendar_today</span>
                <span id="cfPdfDateRange" class="cf-pdf-date-text"></span>
              </div>
              <span id="cfPdfPeriodBadge" class="cf-pdf-sec-label" style="flex-shrink:0;"></span>
            </div>

            <div id="cfPdfCustomDates" class="cf-pdf-custom-grid ${activePeriod === "custom" ? "" : "is-hidden"}">
              <label class="cf-pdf-custom-field">
                <span>Dari</span>
                <input type="date" id="cfPdfStart" value="${escapeHtml(initStart)}">
              </label>
              <label class="cf-pdf-custom-field">
                <span>Sampai</span>
                <input type="date" id="cfPdfEnd" value="${escapeHtml(initEnd)}">
              </label>
            </div>

            <div class="cf-pdf-divider"></div>

            <div class="cf-pdf-toggle-list">
              <label for="cfPdfToggleTx" class="cf-pdf-toggle-row">
                <div style="min-width:0;">
                  <span class="cf-pdf-toggle-title">Sertakan daftar transaksi</span>
                  <span class="cf-pdf-toggle-sub">Tampilkan rincian setiap transaksi di halaman berikutnya</span>
                </div>
                <div class="cf-pdf-switch">
                  <input type="checkbox" id="cfPdfToggleTx" checked>
                  <div class="cf-pdf-track"><span class="cf-pdf-thumb"></span></div>
                </div>
              </label>

              <label for="cfPdfToggleSav" class="cf-pdf-toggle-row">
                <div style="min-width:0;">
                  <span class="cf-pdf-toggle-title">Sertakan progres tabungan</span>
                  <span class="cf-pdf-toggle-sub">Ringkasan target &amp; dana darurat di lembar utama</span>
                </div>
                <div class="cf-pdf-switch">
                  <input type="checkbox" id="cfPdfToggleSav" checked>
                  <div class="cf-pdf-track"><span class="cf-pdf-thumb"></span></div>
                </div>
              </label>
            </div>
          </section>

            <footer class="cf-pdf-sticky-bar">
              <div class="cf-pdf-actions">
                <button type="button" id="cfPdfDownloadBtn" class="cf-pdf-btn-primary">
                  <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">picture_as_pdf</span>
                  <span>Unduh Laporan PDF</span>
                </button>
                <button type="button" id="cfPdfCsvBtn" class="cf-pdf-btn-secondary">Ekspor CSV</button>
              </div>
              <p id="cfPdfFeedback" class="cf-pdf-feedback" hidden role="status" aria-live="polite"></p>
            </footer>

            <section class="cf-pdf-backup-card" aria-label="Cadangan data JSON">
              <div style="min-width:0;">
                <span class="cf-pdf-sec-label">CADANGAN DATA (JSON)</span>
                <span style="font-size:11px;color:var(--cf-muted);display:block;margin-top:2px;">Simpan atau pulihkan seluruh data akun</span>
              </div>
              <div class="cf-pdf-backup-actions">
                <button type="button" id="cfPdfBackupBtn" class="cf-pdf-btn-mini">Backup</button>
                <button type="button" id="cfPdfImportBtn" class="cf-pdf-btn-mini">Impor</button>
              </div>
            </section>
          </div>

          <section class="cf-pdf-right-col" aria-label="Pratinjau dokumen A4">
            <div class="cf-pdf-preview-head">
              <span id="cfPdfPageLabel" class="cf-pdf-sec-label">PRATINJAU A4 · HALAMAN 1</span>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span id="cfPdfPageCount" class="cf-pdf-sec-label" style="text-transform:none;letter-spacing:0;"></span>
                <div class="cf-pdf-page-pills" role="tablist" aria-label="Pilih halaman pratinjau">
                  <button type="button" id="cfPdfBtnPage1" class="cf-pdf-page-btn is-active" role="tab" aria-selected="true">Hal. 1</button>
                  <button type="button" id="cfPdfBtnPage2" class="cf-pdf-page-btn" role="tab" aria-selected="false">Hal. 2</button>
                </div>
              </div>
            </div>
            <div class="cf-pdf-tray">
              <article id="cfPdfA4Preview" class="cf-pdf-a4"></article>
              <article id="cfPdfA4Page2" class="cf-pdf-a4" hidden></article>
            </div>
          </section>
        </main>
      </div>
    `;
    document.body.appendChild(overlay);

    const closePdf = () => {
      document.removeEventListener("keydown", onEsc);
      overlay.remove();
    };
    const onEsc = (e) => { if (e.key === "Escape") closePdf(); };
    document.addEventListener("keydown", onEsc);
    overlay.querySelector("#cfPdfCloseBtn").addEventListener("click", closePdf);

    const startEl = overlay.querySelector("#cfPdfStart");
    const endEl = overlay.querySelector("#cfPdfEnd");
    const customPanel = overlay.querySelector("#cfPdfCustomDates");
    const toggleTxEl = overlay.querySelector("#cfPdfToggleTx");
    const toggleSavEl = overlay.querySelector("#cfPdfToggleSav");
    const feedbackEl = overlay.querySelector("#cfPdfFeedback");
    const page1El = overlay.querySelector("#cfPdfA4Preview");
    const page2El = overlay.querySelector("#cfPdfA4Page2");
    const pageLabelEl = overlay.querySelector("#cfPdfPageLabel");
    const btnP1 = overlay.querySelector("#cfPdfBtnPage1");
    const btnP2 = overlay.querySelector("#cfPdfBtnPage2");

    function renderPageSwitch(includeTx) {
      if (!includeTx && activePage === 2) activePage = 1;
      btnP2.disabled = !includeTx;
      btnP2.title = includeTx ? "Lihat Lampiran Transaksi (Hal. 2)" : "Aktifkan Lampiran Daftar Transaksi untuk melihat Hal. 2";
      const isP2 = activePage === 2 && includeTx;
      page1El.hidden = isP2;
      page2El.hidden = !isP2;
      btnP1.classList.toggle("is-active", !isP2);
      btnP1.setAttribute("aria-selected", String(!isP2));
      btnP2.classList.toggle("is-active", isP2);
      btnP2.setAttribute("aria-selected", String(isP2));
      pageLabelEl.textContent = isP2 ? "PRATINJAU A4 · HALAMAN 2" : "PRATINJAU A4 · HALAMAN 1";
    }

    function computeRunningBalanceMap() {
      let running = accounts.reduce((s, a) => s + (Number(a.initialBalance) || 0), 0);
      const asc = [...txs].sort((a, b) => {
        const d = (a.date || "").localeCompare(b.date || "");
        return d !== 0 ? d : (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0);
      });
      const map = {};
      asc.forEach((t) => {
        if (t.type === "income") running += Number(t.amount) || 0;
        else if (t.type === "expense") running -= Number(t.amount) || 0;
        else if (t.type === "transfer") {
          const fromSav = !!t.fromSavingsId;
          const toSav = !!t.toSavingsId;
          if (!fromSav && toSav) running -= Number(t.amount) || 0;
          else if (fromSav && !toSav) running += Number(t.amount) || 0;
        }
        if (t.id) map[t.id] = running;
      });
      return map;
    }

    function buildTxLedgerRowData(t, balMap) {
      const isInc = t.type === "income";
      const isTrf = t.type === "transfer";
      const catObj = catMap[t.categoryId];
      const catName = isTrf ? "" : ((catObj && catObj.name) || t.categoryName || "Lainnya");
      const descText = isTrf
        ? (getTxTitle(t, {}) || "Transfer")
        : (typeof formatTxDisplayLabel === "function" ? formatTxDisplayLabel(t, catName) : catName);
      const accLabel = isTrf
        ? `${t.fromSavingsId ? (savMap[t.fromSavingsId] || t.fromSavingsName || "Tabungan") : ((accMap[t.fromAccountId] && accMap[t.fromAccountId].name) || "-")} → ${t.toSavingsId ? (savMap[t.toSavingsId] || t.toSavingsName || "Tabungan") : ((accMap[t.toAccountId] && accMap[t.toAccountId].name) || "-")}`
        : ((accMap[t.accountId] && accMap[t.accountId].name) || "-");
      const masukText = isInc ? `+${fmtRpSpaced(t.amount)}` : "—";
      const keluarText = !isInc && !isTrf ? `-${fmtRpSpaced(t.amount)}` : (isTrf ? fmtRpSpaced(t.amount) : "—");
      const balVal = t.id && Object.prototype.hasOwnProperty.call(balMap, t.id) ? balMap[t.id] : null;
      const saldoText = balVal === null ? "—" : `${balVal < 0 ? "-" : ""}${fmtRpSpaced(Math.abs(balVal))}`;
      return { isInc, isTrf, descText, accLabel, masukText, keluarText, saldoText, dateText: fmtDateShort(t.date) };
    }

    function getActiveRange() {
      if (activePeriod === "month") {
        return {
          start: monthStartIso,
          end: nowIso,
          badge: `${MONTHS_UP[nowDt.getMonth()]} ${nowDt.getFullYear()}`,
          subtitle: `Laporan Arus Kas · ${MONTHS_FULL[nowDt.getMonth()]} ${nowDt.getFullYear()}`,
        };
      }
      if (activePeriod === "3months") {
        const sDt = _parseLocalDate(threeMonthsStartIso);
        return {
          start: threeMonthsStartIso,
          end: nowIso,
          badge: `${MONTHS_UP[sDt.getMonth()]}–${MONTHS_UP[nowDt.getMonth()]} ${nowDt.getFullYear()}`,
          subtitle: "Laporan Arus Kas · 3 Bulan Terakhir",
        };
      }
      if (activePeriod === "all") {
        return {
          start: "",
          end: "",
          badge: "SEMUA WAKTU",
          subtitle: "Laporan Arus Kas · Semua Waktu",
        };
      }
      const s = startEl.value || "";
      const e = endEl.value || "";
      return {
        start: s,
        end: e,
        badge: "KUSTOM",
        subtitle: "Laporan Arus Kas · Rentang Pilihan",
      };
    }

    function computeReportData() {
      const range = getActiveRange();
      const filtered = txs.filter((t) => {
        if (range.start && t.date < range.start) return false;
        if (range.end && t.date > range.end) return false;
        return true;
      }).sort((a, b) => (b.date || "").localeCompare(a.date || ""));

      let totalIncome = 0;
      let totalExpense = 0;
      const expCatMap = {};
      const incCatMap = {};

      filtered.forEach((t) => {
        if (t.type === "income") {
          totalIncome += t.amount;
          const c = catMap[t.categoryId] || { name: t.categoryName || "Lainnya" };
          incCatMap[c.name] = (incCatMap[c.name] || 0) + t.amount;
        } else if (t.type === "expense") {
          totalExpense += t.amount;
          const c = catMap[t.categoryId] || { name: t.categoryName || "Lainnya" };
          expCatMap[c.name] = (expCatMap[c.name] || 0) + t.amount;
        }
      });

      const net = totalIncome - totalExpense;
      const expCats = Object.entries(expCatMap).map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);
      const incCats = Object.entries(incCatMap).map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);

      // Compare vs previous period
      let cmpBadge = "";
      if (range.start && range.end && range.end >= range.start) {
        const s0 = _parseLocalDate(range.start);
        const e0 = _parseLocalDate(range.end);
        const days = Math.max(0, Math.round((e0 - s0) / 86400000));
        const pEnd = new Date(s0.getFullYear(), s0.getMonth(), s0.getDate() - 1);
        const pStart = new Date(pEnd.getFullYear(), pEnd.getMonth(), pEnd.getDate() - days);
        const ps = localDateISO(pStart), pe = localDateISO(pEnd);
        let prevExp = 0;
        txs.forEach((t) => {
          if (t.type === "expense" && t.date >= ps && t.date <= pe) prevExp += t.amount;
        });
        if (prevExp > 0 && totalExpense > 0) {
          const diffPct = Math.round(((totalExpense - prevExp) / prevExp) * 100);
          cmpBadge = `${diffPct >= 0 ? "+" : ""}${diffPct}% vs prd lalu`;
        }
      }

      const walletBalances = accounts.map((a) => ({
        name: a.name,
        balance: DataStore.computeAccountBalance(txs, a),
      }));

      const savList = savingsTargets.map((s) => {
        const saved = Math.max(0, DataStore.computeSavingsBalance(txs, s));
        const target = Number(s.targetAmount) || 0;
        const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 100;
        return { name: s.name, saved, target, pct, hasTarget: target > 0 };
      }).filter((s) => s.saved > 0 || s.hasTarget);

      const dispStart = range.start || earliestTxDate;
      const dispEnd = range.end || nowIso;

      return {
        range,
        dispStart,
        dispEnd,
        filtered,
        totalIncome,
        totalExpense,
        net,
        expCats,
        incCats,
        cmpBadge,
        walletBalances,
        savList,
      };
    }

    function renderPreview() {
      const r = computeReportData();
      const includeTx = toggleTxEl.checked;
      const includeSav = toggleSavEl.checked;

      overlay.querySelector("#cfPdfDateRange").textContent = `${fmtDateShort(r.dispStart)} — ${fmtDateShort(r.dispEnd)}`;
      overlay.querySelector("#cfPdfPeriodBadge").textContent = r.range.badge;
      const estTxPages = includeTx && r.filtered.length > 0 ? Math.max(1, Math.ceil(r.filtered.length / 26)) : 0;
      const totalPages = 1 + estTxPages;
      overlay.querySelector("#cfPdfPageCount").textContent = `${totalPages} halaman`;

      const expPalette = ["#E07A50", "#B84A24", "#D99B26", "#9A9284"];
      const incPalette = ["#4E6E46", "#769A6C", "#A7C29E", "#C8DBC2"];

      const topExp = r.expCats.slice(0, 4);
      const topInc = r.incCats.slice(0, 3);
      const expLegendHtml = topExp.length
        ? topExp.map((c, i) => {
            const pct = r.totalExpense > 0 ? Math.round((c.total / r.totalExpense) * 100) : 0;
            return `<li><span class="cf-pdf-legend-dot" style="background:${expPalette[i % expPalette.length]};"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#1F201D;font-weight:600;">${escapeHtml(c.name)} ${pct}%</span></li>`;
          }).join("")
        : `<li style="color:#666158;">Belum ada pengeluaran</li>`;

      const incLegendHtml = topInc.length
        ? topInc.map((c, i) => {
            const pct = r.totalIncome > 0 ? Math.round((c.total / r.totalIncome) * 100) : 0;
            return `<li><span class="cf-pdf-legend-dot" style="background:${incPalette[i % incPalette.length]};"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#1F201D;font-weight:600;">${escapeHtml(c.name)} ${pct}%</span></li>`;
          }).join("")
        : `<li style="color:#666158;">Belum ada pemasukan</li>`;

      const ledgerSource = r.expCats.length ? r.expCats : r.incCats;
      const isExpenseLedger = r.expCats.length > 0;
      const ledgerHtml = ledgerSource.length
        ? ledgerSource.slice(0, 5).map((c) => {
            const denom = isExpenseLedger ? r.totalExpense : r.totalIncome;
            const pct = denom > 0 ? Math.round((c.total / denom) * 100) : 0;
            return `<div class="cf-pdf-ledger-row">
              <span style="font-weight:600;color:#1F201D;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(c.name)} <span style="color:#666158;font-weight:400;">(${pct}%)</span></span>
              <span style="font-weight:600;color:${isExpenseLedger ? "#B84A24" : "#4E6E46"};font-variant-numeric:tabular-nums;white-space:nowrap;">${isExpenseLedger ? "-" : "+"}${fmtRpSpaced(c.total)}</span>
            </div>`;
          }).join("")
        : `<div class="cf-pdf-ledger-row"><span style="color:#666158;">Belum ada transaksi pada periode ini</span><span>-</span></div>`;

      const savHtml = (includeSav && r.savList.length)
        ? r.savList.slice(0, 2).map((s) => `
          <div class="cf-pdf-sav-box">
            <div style="display:flex;align-items:center;justify-content:space-between;font-size:9px;">
              <span style="font-weight:600;color:#4E6E46;">Progres Tabungan · ${escapeHtml(s.name)}</span>
              <span style="font-family:var(--cf-font-mono);font-size:8.5px;font-weight:600;color:#4E6E46;font-variant-numeric:tabular-nums;">${s.hasTarget ? `${s.pct}%` : fmtRpSpaced(s.saved)}</span>
            </div>
            <div class="cf-pdf-sav-bar"><div class="cf-pdf-sav-fill" style="width:${s.pct}%;"></div></div>
          </div>`).join("")
        : "";

      const midMs = Math.round((_parseLocalDate(r.dispStart).getTime() + _parseLocalDate(r.dispEnd).getTime()) / 2);
      const midIso = localDateISO(new Date(midMs));

      overlay.querySelector("#cfPdfA4Preview").innerHTML = `
        <div class="cf-pdf-a4-top">
          <div style="min-width:0;">
            <div class="cf-pdf-brand">
              <span class="cf-pdf-brand-mark" aria-hidden="true"><i></i></span>
              <span style="font-family:var(--cf-font-display);font-weight:700;font-size:14px;letter-spacing:-0.01em;color:#1F201D;">CashFlowZ</span>
            </div>
            <p style="font-size:10px;font-weight:600;color:#666158;margin:4px 0 0;">${escapeHtml(r.range.subtitle)}</p>
          </div>
          <div style="text-align:right;flex-shrink:0;">
            <span style="font-size:10px;font-weight:700;color:#1F201D;display:block;">${escapeHtml(displayUser)}</span>
            <span style="font-family:var(--cf-font-mono);font-size:8.5px;color:#666158;font-variant-numeric:tabular-nums;display:block;margin-top:2px;">Cetak: ${fmtDateShort(nowIso)}</span>
          </div>
        </div>

        <div class="cf-pdf-sum-grid">
          <div class="cf-pdf-sum-box is-inc">
            <span class="cf-pdf-sum-lbl">Pemasukan</span>
            <span class="cf-pdf-sum-val">+${fmtRpSpaced(r.totalIncome)}</span>
          </div>
          <div class="cf-pdf-sum-box is-exp">
            <span class="cf-pdf-sum-lbl">Pengeluaran</span>
            <span class="cf-pdf-sum-val">-${fmtRpSpaced(r.totalExpense)}</span>
          </div>
          <div class="cf-pdf-sum-box is-net">
            <span class="cf-pdf-sum-lbl" style="color:#666158;">Selisih Bersih</span>
            <span class="cf-pdf-sum-val" style="font-weight:700;">${r.net >= 0 ? "+" : "-"}${fmtRpSpaced(r.net)}</span>
          </div>
        </div>

        <div class="cf-pdf-donut-grid">
          <div class="cf-pdf-mini-card">
            <span style="font-family:var(--cf-font-mono);font-size:8px;text-transform:uppercase;letter-spacing:0.06em;color:#B84A24;">Porsi Pengeluaran</span>
            <div class="cf-pdf-mini-row">
              ${buildPdfDonutSvg(topExp, r.totalExpense, expPalette)}
              <ul class="cf-pdf-legend-ul">${expLegendHtml}</ul>
            </div>
          </div>
          <div class="cf-pdf-mini-card">
            <span style="font-family:var(--cf-font-mono);font-size:8px;text-transform:uppercase;letter-spacing:0.06em;color:#4E6E46;">Porsi Pemasukan</span>
            <div class="cf-pdf-mini-row">
              ${buildPdfDonutSvg(topInc, r.totalIncome, incPalette)}
              <ul class="cf-pdf-legend-ul">${incLegendHtml}</ul>
            </div>
          </div>
        </div>

        <div class="cf-pdf-mini-card" style="gap:4px;">
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;">
            <span style="font-family:var(--cf-font-mono);font-size:8px;text-transform:uppercase;letter-spacing:0.06em;color:#666158;">Arus Kas Harian</span>
            ${r.cmpBadge ? `<span style="font-family:var(--cf-font-mono);font-size:8px;color:#4E6E46;font-weight:600;">${escapeHtml(r.cmpBadge)}</span>` : ""}
          </div>
          ${buildPdfSparklineSvg(r.filtered, r.dispStart, r.dispEnd, "cfPdfSparkPrev")}
          <div style="display:flex;align-items:center;justify-content:space-between;font-family:var(--cf-font-mono);font-size:7.5px;color:#666158;font-variant-numeric:tabular-nums;">
            <span>${fmtDayMon(r.dispStart)}</span>
            <span>${fmtDayMon(midIso)}</span>
            <span>${fmtDayMon(r.dispEnd)}</span>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:6px;">
          <span style="font-family:var(--cf-font-mono);font-size:8.5px;text-transform:uppercase;letter-spacing:0.06em;color:#666158;">Saldo Dompet</span>
          <div class="cf-pdf-wallets-grid">
            ${r.walletBalances.map((w) => `
              <div class="cf-pdf-wallet-item">
                <span style="color:#666158;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(w.name)}</span>
                <span style="font-weight:600;color:${w.balance < 0 ? "#B84A24" : "#1F201D"};font-variant-numeric:tabular-nums;white-space:nowrap;">${w.balance < 0 ? "-" : ""}${fmtRpSpaced(w.balance)}</span>
              </div>`).join("")}
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:4px;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:4px;border-bottom:1px solid rgba(31,32,29,0.15);">
            <span style="font-family:var(--cf-font-mono);font-size:8.5px;text-transform:uppercase;letter-spacing:0.06em;color:#666158;">Ringkasan Kategori</span>
            <span style="font-family:var(--cf-font-mono);font-size:8.5px;text-transform:uppercase;letter-spacing:0.06em;color:#666158;">Nominal</span>
          </div>
          <div style="display:flex;flex-direction:column;">${ledgerHtml}</div>
        </div>

        ${savHtml}

        <div class="cf-pdf-a4-foot">
          <span>${includeTx ? `Lampiran: ${r.filtered.length} transaksi di Hal. 2` : "Ringkasan saja (tanpa lampiran)"}</span>
          <span>Hal. 1 / ${totalPages}</span>
        </div>
      `;

      const balMap = computeRunningBalanceMap();
      const endWalletBal = r.walletBalances.reduce((s, w) => s + w.balance, 0);
      const p2PreviewSlice = r.filtered.slice(0, 12);
      const p2RowsHtml = p2PreviewSlice.length
        ? p2PreviewSlice.map((t) => {
            const row = buildTxLedgerRowData(t, balMap);
            return `<tr${row.isInc ? ' class="is-inc-row"' : ""}>
              <td class="col-date">${escapeHtml(row.dateText)}</td>
              <td class="col-desc">${escapeHtml(row.descText)}</td>
              <td class="col-acc">${escapeHtml(row.accLabel)}</td>
              <td class="col-num ${row.isInc ? "is-inc" : "is-dash"}">${escapeHtml(row.masukText)}</td>
              <td class="col-num ${!row.isInc && !row.isTrf ? "is-exp" : (row.isTrf ? "is-trf" : "is-dash")}">${escapeHtml(row.keluarText)}</td>
              <td class="col-num is-sal">${escapeHtml(row.saldoText)}</td>
            </tr>`;
          }).join("") + (r.filtered.length > 12 ? `<tr><td colspan="6" style="text-align:center;color:#666158;font-style:italic;padding:6px;">+${r.filtered.length - 12} transaksi lainnya akan tercetak lengkap di PDF</td></tr>` : "")
        : `<tr><td colspan="6" style="text-align:center;color:#666158;padding:12px;">Belum ada transaksi pada periode ini.</td></tr>`;

      page2El.innerHTML = `
        <div class="cf-pdf-a4-top">
          <div style="min-width:0;">
            <div class="cf-pdf-brand">
              <span class="cf-pdf-brand-mark" aria-hidden="true"><i></i></span>
              <span style="font-family:var(--cf-font-display);font-weight:700;font-size:14px;letter-spacing:-0.01em;color:#1F201D;">Lampiran Transaksi</span>
            </div>
            <p style="font-size:10px;font-weight:600;color:#666158;margin:4px 0 0;">${r.filtered.length} transaksi · ${fmtDateShort(r.dispStart)} — ${fmtDateShort(r.dispEnd)}</p>
          </div>
          <div style="text-align:right;flex-shrink:0;">
            <span style="font-size:10px;font-weight:700;color:#1F201D;display:block;">${escapeHtml(displayUser)}</span>
            <span style="font-family:var(--cf-font-mono);font-size:8.5px;color:#666158;font-variant-numeric:tabular-nums;display:block;margin-top:2px;">Cetak: ${fmtDateShort(nowIso)}</span>
          </div>
        </div>

        <div class="cf-pdf-p2-strip">
          <div class="cf-pdf-p2-stat is-inc">
            <span class="cf-pdf-p2-lbl">Masuk</span>
            <span class="cf-pdf-p2-val">+${fmtRpSpaced(r.totalIncome)}</span>
          </div>
          <div class="cf-pdf-p2-stat is-exp">
            <span class="cf-pdf-p2-lbl">Keluar</span>
            <span class="cf-pdf-p2-val">-${fmtRpSpaced(r.totalExpense)}</span>
          </div>
          <div class="cf-pdf-p2-stat is-net">
            <span class="cf-pdf-p2-lbl">Saldo Akhir</span>
            <span class="cf-pdf-p2-val">${endWalletBal < 0 ? "-" : ""}${fmtRpSpaced(Math.abs(endWalletBal))}</span>
          </div>
        </div>

        <div class="cf-pdf-p2-table-wrap">
          <table class="cf-pdf-p2-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Keterangan</th>
                <th>Akun</th>
                <th class="col-num" style="color:#4E6E46;">Masuk</th>
                <th class="col-num" style="color:#B84A24;">Keluar</th>
                <th class="col-num">Saldo</th>
              </tr>
            </thead>
            <tbody>${p2RowsHtml}</tbody>
            <tfoot>
              <tr>
                <td colspan="3">Total Mutasi Periode</td>
                <td class="col-num is-inc">+${fmtRpSpaced(r.totalIncome)}</td>
                <td class="col-num is-exp">-${fmtRpSpaced(r.totalExpense)}</td>
                <td class="col-num is-sal">${endWalletBal < 0 ? "-" : ""}${fmtRpSpaced(Math.abs(endWalletBal))}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div class="cf-pdf-a4-foot">
          <span>Lampiran: ${r.filtered.length} transaksi</span>
          <span>Hal. 2 / ${totalPages}</span>
        </div>
      `;

      renderPageSwitch(includeTx);
    }

    function showFeedback(msg) {
      feedbackEl.textContent = msg;
      feedbackEl.hidden = false;
      clearTimeout(feedbackEl._t);
      feedbackEl._t = setTimeout(() => { feedbackEl.hidden = true; }, 3500);
    }

    overlay.querySelectorAll("[data-pdf-period]").forEach((pill) => {
      pill.addEventListener("click", () => {
        activePeriod = pill.getAttribute("data-pdf-period");
        overlay.querySelectorAll("[data-pdf-period]").forEach((p) => {
          const on = p === pill;
          p.classList.toggle("is-active", on);
          p.setAttribute("aria-selected", String(on));
        });
        customPanel.classList.toggle("is-hidden", activePeriod !== "custom");
        renderPreview();
      });
    });

    startEl.addEventListener("change", renderPreview);
    endEl.addEventListener("change", renderPreview);
    toggleTxEl.addEventListener("change", renderPreview);
    toggleSavEl.addEventListener("change", renderPreview);
    btnP1.addEventListener("click", () => {
      activePage = 1;
      renderPageSwitch(toggleTxEl.checked);
    });
    btnP2.addEventListener("click", () => {
      if (!toggleTxEl.checked) return;
      activePage = 2;
      renderPageSwitch(true);
    });

    overlay.querySelector("#cfPdfBackupBtn").addEventListener("click", () => {
      DataStore.getAll(username).then((data) => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `cashflow-backup-${todayISO()}.json`;
        link.click();
        URL.revokeObjectURL(link.href);
        showFeedback("Backup JSON berhasil diunduh.");
        Toast.success("Backup JSON berhasil diunduh.");
      }).catch((err) => {
        console.error("[Setting] backup error:", err);
        Toast.error("Gagal mengambil data backup.");
      });
    });

    overlay.querySelector("#cfPdfImportBtn").addEventListener("click", () => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json";
      input.style.display = "none";
      input.onchange = () => {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const data = JSON.parse(reader.result);
            if (!Array.isArray(data.transactions) || !data.categories) {
              Toast.error("Format backup tidak valid.");
              return;
            }
            const curEmail = String((currentProfile && currentProfile.email) || "").trim().toLowerCase();
            const bakEmail = String((data.profile && data.profile.email) || "").trim().toLowerCase();
            if (curEmail && bakEmail && curEmail !== bakEmail) {
              if (!confirm("Email di file backup (" + bakEmail + ") tidak cocok dengan akun saat ini (" + curEmail + "). Tetap pulihkan?")) return;
            }
            const importBtn = overlay.querySelector("#cfPdfImportBtn");
            if (importBtn) { importBtn.disabled = true; importBtn.textContent = "Memulihkan..."; }
            Toast.info(`Memulihkan ${data.transactions.length} transaksi dari backup...`);
            DataStore.restoreAll(username, data).then(() => {
              Toast.success("Backup berhasil dipulihkan! Memuat ulang...");
              closePdf();
              setTimeout(() => location.reload(), 800);
            }).catch((err) => {
              console.error("[Setting] restoreAll error:", err);
              if (importBtn) { importBtn.disabled = false; importBtn.textContent = "Impor"; }
              Toast.error("Gagal memulihkan backup: " + ((err && err.message) || "Periksa koneksi internet Anda."));
            });
          } catch {
            Toast.error("File backup tidak valid atau rusak.");
          }
        };
        reader.readAsText(file);
        try { document.body.removeChild(input); } catch (e) {}
      };
      document.body.appendChild(input);
      input.click();
    });

    overlay.querySelector("#cfPdfCsvBtn").addEventListener("click", () => {
      const r = computeReportData();
      const rows = ["date,type,category,subcategory,merchant,account,amount,note"];
      const escCsv = (str) => {
        if (str == null) return "";
        const s = String(str).replace(/"/g, '""');
        return /[,"\n\r]/.test(s) ? `"${s}"` : s;
      };
      r.filtered.forEach((t) => {
        let accLabel = "";
        if (t.type === "transfer") {
          const fromLbl = t.fromSavingsId ? (savMap[t.fromSavingsId] || t.fromSavingsName || "Tabungan") : ((accMap[t.fromAccountId] && accMap[t.fromAccountId].name) || t.fromAccountId || "-");
          const toLbl = t.toSavingsId ? (savMap[t.toSavingsId] || t.toSavingsName || "Tabungan") : ((accMap[t.toAccountId] && accMap[t.toAccountId].name) || t.toAccountId || "-");
          accLabel = `${fromLbl} -> ${toLbl}`;
        } else {
          accLabel = (accMap[t.accountId] && accMap[t.accountId].name) || t.accountId || "";
        }
        rows.push([
          escCsv(t.date),
          escCsv(t.type),
          escCsv(t.categoryName || (t.type === "transfer" ? getTxTitle(t, {}) : "")),
          escCsv(t.subcategoryName),
          escCsv(t.merchantName),
          escCsv(accLabel),
          t.amount,
          escCsv(t.note),
        ].join(","));
      });
      const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `CashFlowZ_Laporan_${r.range.badge.replace(/\s+/g, "_")}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      showFeedback(`${a.download} berhasil diunduh.`);
      Toast.success("File CSV siap diunduh.");
    });

    overlay.querySelector("#cfPdfDownloadBtn").addEventListener("click", () => {
      const r = computeReportData();
      const includeTx = toggleTxEl.checked;
      const includeSav = toggleSavEl.checked;
      showFeedback(`Menyiapkan dokumen PDF (${r.range.badge})...`);

      const expPalette = ["#E07A50", "#B84A24", "#D99B26", "#9A9284", "#666158"];
      const incPalette = ["#4E6E46", "#769A6C", "#A7C29E", "#C8DBC2"];
      const topExp = r.expCats.slice(0, 5);
      const topInc = r.incCats.slice(0, 4);
      const midMs = Math.round((_parseLocalDate(r.dispStart).getTime() + _parseLocalDate(r.dispEnd).getTime()) / 2);
      const midIso = localDateISO(new Date(midMs));

      const balMap = computeRunningBalanceMap();
      const endWalletBal = r.walletBalances.reduce((s, w) => s + w.balance, 0);
      const txTableRows = r.filtered.map((t) => {
        const row = buildTxLedgerRowData(t, balMap);
        const masukCell = row.isInc
          ? `<span class="amt-deb">${escapeHtml(row.masukText)}</span>`
          : `<span class="amt-dash">—</span>`;
        const keluarCell = !row.isInc && !row.isTrf
          ? `<span class="amt-kre">${escapeHtml(row.keluarText)}</span>`
          : (row.isTrf ? `<span class="amt-trf">${escapeHtml(row.keluarText)}</span>` : `<span class="amt-dash">—</span>`);
        return `<tr>
          <td class="col-date">${escapeHtml(row.dateText)}</td>
          <td class="col-desc"><strong>${escapeHtml(row.descText)}</strong></td>
          <td class="col-acc">${escapeHtml(row.accLabel)}</td>
          <td class="col-num">${masukCell}</td>
          <td class="col-num">${keluarCell}</td>
          <td class="col-num" style="font-weight:600;color:#1F201D;">${escapeHtml(row.saldoText)}</td>
        </tr>`;
      }).join("");

      const printHtml = `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8">
        <title>CashFlowZ Laporan ${escapeHtml(r.range.badge)}</title>
        <link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,600;0,6..72,700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Fira+Code:wght@500&display=swap" rel="stylesheet">
        <style>
          @page { size: A4; margin: 12mm; }
          * { box-sizing: border-box; }
          body { margin: 0; font-family: "Plus Jakarta Sans", system-ui, sans-serif; color: #1F201D; background: #fff; font-size: 10.5px; line-height: 1.4; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .page-summary { display: block; }
          .page-appendix { display: block; break-before: page; page-break-before: always; }
          .hd { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 10px; border-bottom: 1.5px solid #E5DFD3; margin-bottom: 11px; }
          .brand { font-family: "Newsreader", Georgia, serif; font-size: 19px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
          .mark { width: 17px; height: 17px; border-radius: 5px; background: #E07A50; border: 1.2px solid #1F201D; display: inline-flex; align-items: center; justify-content: center; }
          .mark i { width: 6px; height: 6px; border-radius: 9999px; background: #FCF7EC; display: block; }
          .sub { color: #666158; font-size: 10.5px; font-weight: 600; margin-top: 2px; }
          .meta { text-align: right; font-size: 10.5px; }
          .mono { font-family: "Fira Code", monospace; font-size: 9px; color: #666158; }
          .sum { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 11px; }
          .sbox { border-radius: 9px; padding: 8px 10px; }
          .sbox.inc { background: #EBF2E7; border: 1px solid rgba(78,110,70,0.2); color: #4E6E46; }
          .sbox.exp { background: #FBECE4; border: 1px solid rgba(184,74,36,0.2); color: #B84A24; }
          .sbox.net { background: #FCF7EC; border: 1px solid #E5DFD3; color: #1F201D; }
          .sval { font-family: "Newsreader", Georgia, serif; font-size: 15px; font-weight: 700; margin-top: 3px; display: block; font-variant-numeric: tabular-nums; }
          .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
          .card { border-radius: 10px; background: #FCF7EC; border: 1px solid #E5DFD3; padding: 10px 12px; margin-bottom: 10px; break-inside: avoid; page-break-inside: avoid; }
          .lbl { font-family: "Fira Code", monospace; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.08em; color: #666158; display: block; margin-bottom: 5px; }
          .drow { display: flex; align-items: center; gap: 10px; }
          ul { list-style: none; margin: 0; padding: 0; font-size: 10px; display: flex; flex-direction: column; gap: 3px; }
          li { display: flex; align-items: center; gap: 5px; }
          .dot { width: 7px; height: 7px; border-radius: 9999px; display: inline-block; flex-shrink: 0; }
          .wgrid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 20px; }
          .witem { display: flex; justify-content: space-between; font-size: 10.5px; }
          table { width: 100%; border-collapse: collapse; font-size: 10px; }
          thead { display: table-header-group; }
          tr { break-inside: avoid; page-break-inside: avoid; }
          th { text-align: left; font-family: "Fira Code", monospace; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #666158; padding: 7px 6px; border-bottom: 1.5px solid #1F201D; background: #FCF7EC; }
          th.col-num { text-align: right; }
          td { padding: 6px; border-bottom: 1px dashed #E5DFD3; vertical-align: top; }
          tbody tr:nth-child(even) { background: #FDFBF7; }
          .col-date { white-space: nowrap; color: #666158; font-family: "Fira Code", monospace; font-size: 9px; width: 74px; }
          .col-acc { white-space: nowrap; color: #666158; width: 96px; }
          .col-num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; width: 98px; }
          .tx-note { color: #666158; }
          .amt-deb { font-weight: 700; color: #4E6E46; }
          .amt-kre { font-weight: 700; color: #B84A24; }
          .amt-trf { font-weight: 600; color: #666158; }
          .amt-dash { color: #B8B2A6; }
          .dk-strip { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 12px; }
          .dk-box { border-radius: 9px; padding: 8px 12px; display: flex; align-items: center; justify-content: space-between; }
          .dk-box.deb { background: #EBF2E7; border: 1px solid rgba(78,110,70,0.22); color: #4E6E46; }
          .dk-box.kre { background: #FBECE4; border: 1px solid rgba(184,74,36,0.22); color: #B84A24; }
          .dk-box.sal { background: #FCF7EC; border: 1px solid #E5DFD3; color: #1F201D; }
          .dk-val { font-family: "Newsreader", Georgia, serif; font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; }
          tfoot td { border-top: 1.5px solid #1F201D; border-bottom: none; background: #FCF7EC; font-weight: 700; padding: 8px 6px; }
          .sav { border-radius: 8px; background: #EBF2E7; border: 1px solid rgba(78,110,70,0.2); padding: 7px 10px; margin-top: 6px; }
          .bar { height: 5px; background: #fff; border-radius: 9999px; overflow: hidden; margin-top: 4px; border: 1px solid rgba(78,110,70,0.2); }
          .fill { height: 100%; background: #4E6E46; }
        </style></head><body>
        <section class="page-summary">
          <div class="hd">
            <div>
              <div class="brand"><span class="mark"><i></i></span> CashFlowZ</div>
              <div class="sub">${escapeHtml(r.range.subtitle)} · ${fmtDateShort(r.dispStart)} — ${fmtDateShort(r.dispEnd)}</div>
            </div>
            <div class="meta">
              <strong>${escapeHtml(displayUser)}</strong><br>
              <span class="mono">Cetak: ${fmtDateShort(nowIso)}</span>
            </div>
          </div>
          <div class="sum">
            <div class="sbox inc"><span class="mono" style="color:#4E6E46;">PEMASUKAN</span><span class="sval">+${fmtRpSpaced(r.totalIncome)}</span></div>
            <div class="sbox exp"><span class="mono" style="color:#B84A24;">PENGELUARAN</span><span class="sval">-${fmtRpSpaced(r.totalExpense)}</span></div>
            <div class="sbox net"><span class="mono">SELISIH BERSIH</span><span class="sval">${r.net >= 0 ? "+" : "-"}${fmtRpSpaced(r.net)}</span></div>
          </div>
          <div class="row2">
            <div class="card" style="margin:0;">
              <span class="lbl" style="color:#B84A24;">Porsi Pengeluaran</span>
              <div class="drow">
                ${buildPdfDonutSvg(topExp, r.totalExpense, expPalette)}
                <ul>${topExp.map((c, i) => `<li><span class="dot" style="background:${expPalette[i % expPalette.length]}"></span><span>${escapeHtml(c.name)} (${r.totalExpense > 0 ? Math.round((c.total / r.totalExpense) * 100) : 0}%)</span></li>`).join("") || "<li>Belum ada pengeluaran</li>"}</ul>
              </div>
            </div>
            <div class="card" style="margin:0;">
              <span class="lbl" style="color:#4E6E46;">Porsi Pemasukan</span>
              <div class="drow">
                ${buildPdfDonutSvg(topInc, r.totalIncome, incPalette)}
                <ul>${topInc.map((c, i) => `<li><span class="dot" style="background:${incPalette[i % incPalette.length]}"></span><span>${escapeHtml(c.name)} (${r.totalIncome > 0 ? Math.round((c.total / r.totalIncome) * 100) : 0}%)</span></li>`).join("") || "<li>Belum ada pemasukan</li>"}</ul>
              </div>
            </div>
          </div>
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:baseline;">
              <span class="lbl">Arus Kas Harian</span>
              ${r.cmpBadge ? `<span class="mono" style="color:#4E6E46;font-weight:600;">${escapeHtml(r.cmpBadge)}</span>` : ""}
            </div>
            ${buildPdfSparklineSvg(r.filtered, r.dispStart, r.dispEnd, "cfPdfSparkPrint")}
            <div style="display:flex;justify-content:space-between;margin-top:4px;" class="mono">
              <span>${fmtDayMon(r.dispStart)}</span><span>${fmtDayMon(midIso)}</span><span>${fmtDayMon(r.dispEnd)}</span>
            </div>
          </div>
          <div class="card">
            <span class="lbl">Saldo Dompet</span>
            <div class="wgrid">${r.walletBalances.map((w) => `<div class="witem"><span style="color:#666158;">${escapeHtml(w.name)}</span><strong style="color:${w.balance < 0 ? "#B84A24" : "#1F201D"};">${w.balance < 0 ? "-" : ""}${fmtRpSpaced(w.balance)}</strong></div>`).join("")}</div>
          </div>
          <div class="card">
            <span class="lbl">Ringkasan Kategori</span>
            <table><thead><tr><th>Kategori</th><th class="col-num">Nominal</th></tr></thead><tbody>
              ${(r.expCats.length ? r.expCats : r.incCats).slice(0, 8).map((c) => {
                const isExp = r.expCats.length > 0;
                const denom = isExp ? r.totalExpense : r.totalIncome;
                const pct = denom > 0 ? Math.round((c.total / denom) * 100) : 0;
                return `<tr><td><strong>${escapeHtml(c.name)}</strong> <span style="color:#666158;">(${pct}%)</span></td><td class="col-num" style="font-weight:600;color:${isExp ? "#B84A24" : "#4E6E46"};">${isExp ? "-" : "+"}${fmtRpSpaced(c.total)}</td></tr>`;
              }).join("") || `<tr><td colspan="2" style="color:#666158;">Belum ada data kategori.</td></tr>`}
            </tbody></table>
          </div>
          ${(includeSav && r.savList.length) ? `<div class="card"><span class="lbl" style="color:#4E6E46;">Progres Tabungan</span>${r.savList.slice(0, 3).map((s) => `<div class="sav"><div style="display:flex;justify-content:space-between;font-size:10px;"><strong>${escapeHtml(s.name)}</strong><span>${fmtRpSpaced(s.saved)}${s.hasTarget ? ` / ${fmtRpSpaced(s.target)} (${s.pct}%)` : ""}</span></div><div class="bar"><div class="fill" style="width:${s.pct}%;"></div></div></div>`).join("")}</div>` : ""}
        </section>
        ${(includeTx && r.filtered.length) ? `<section class="page-appendix">
          <div class="hd">
            <div>
              <div class="brand">Lampiran Transaksi</div>
              <div class="sub">${r.filtered.length} transaksi · ${fmtDateShort(r.dispStart)} — ${fmtDateShort(r.dispEnd)}</div>
            </div>
            <div class="meta"><span class="mono">${escapeHtml(displayUser)}</span></div>
          </div>
          <div class="dk-strip">
            <div class="dk-box deb"><span class="mono" style="color:#4E6E46;">MASUK</span><span class="dk-val">+${fmtRpSpaced(r.totalIncome)}</span></div>
            <div class="dk-box kre"><span class="mono" style="color:#B84A24;">KELUAR</span><span class="dk-val">-${fmtRpSpaced(r.totalExpense)}</span></div>
            <div class="dk-box sal"><span class="mono" style="color:#666158;">SALDO AKHIR</span><span class="dk-val">${endWalletBal < 0 ? "-" : ""}${fmtRpSpaced(Math.abs(endWalletBal))}</span></div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Keterangan</th>
                <th>Akun</th>
                <th class="col-num" style="color:#4E6E46;">Masuk</th>
                <th class="col-num" style="color:#B84A24;">Keluar</th>
                <th class="col-num">Saldo</th>
              </tr>
            </thead>
            <tbody>${txTableRows}</tbody>
            <tfoot>
              <tr>
                <td colspan="3">Total Mutasi Periode</td>
                <td class="col-num" style="color:#4E6E46;">+${fmtRpSpaced(r.totalIncome)}</td>
                <td class="col-num" style="color:#B84A24;">-${fmtRpSpaced(r.totalExpense)}</td>
                <td class="col-num">${endWalletBal < 0 ? "-" : ""}${fmtRpSpaced(Math.abs(endWalletBal))}</td>
              </tr>
            </tfoot>
          </table>
        </section>` : ""}
      </body></html>`;

      const oldFrame = document.getElementById("cfPdfPrintFrame");
      if (oldFrame) oldFrame.remove();
      const iframe = document.createElement("iframe");
      iframe.id = "cfPdfPrintFrame";
      iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
      document.body.appendChild(iframe);
      const doc = iframe.contentWindow.document;
      doc.open();
      doc.write(printHtml);
      doc.close();
      setTimeout(() => {
        try {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        } catch (err) {
          console.error("[Export] Print error:", err);
          Toast.error("Gagal membuka dialog cetak PDF.");
        }
        setTimeout(() => { try { iframe.remove(); } catch (e) {} }, 60000);
      }, 350);
    });

    renderPreview();
  }

  // ================= Account management modal =================
  function renderAccountMgmtList(username, onClose) {
    Promise.all([DataStore.getAccounts(username), DataStore.getTransactions(username), DataStore.getAccountUsage(username)]).then(([accounts, allTx, accUsage]) => {
      accountsCache = accounts;
      const sorted = [...accounts].sort((a, b) => (accUsage[b.id] || 0) - (accUsage[a.id] || 0));
      const rows = sorted.length
        ? sorted.map((a) => `
          <div class="cat-card" data-id="${a.id}">
            ${accountLogoMarkup(a, 28)}
            <span class="cat-card-name">${escapeHtml(a.name)}</span>
            <span class="cat-card-sub">${formatRupiah(DataStore.computeAccountBalance(allTx, a))}</span>
            <span class="cat-card-arrow"><i data-lucide="chevron-right"></i></span>
          </div>`).join("")
        : `<p class="acc-mgmt-empty">Belum ada akun. Klik Tambah untuk membuat akun pertamamu.</p>`;

      Modal.open(`
        <div class="modal-head"><h3>Manajemen Akun Saldo</h3><button class="modal-close" id="accMgmtClose"><i data-lucide="x"></i></button></div>
        <div class="modal-body">
          <div class="acc-mgmt-toolbar" style="margin-top:10px;">
            <button class="btn btn-outline btn-sm" id="mgmtAddBtn" type="button"><i data-lucide="plus"></i> Tambah</button>
          </div>
          <div class="cat-card-list" id="mgmtList">${rows}</div>
        </div>`);

      document.getElementById("accMgmtClose").onclick = () => { Modal.close(() => { onClose && onClose(); }); };
      document.getElementById("mgmtAddBtn").onclick = () => renderAccountForm(username, null, onClose);

      document.querySelectorAll("#mgmtList .cat-card").forEach((card) => {
        card.addEventListener("click", () => {
          const a = accountsCache.find((x) => x.id === card.dataset.id);
          if (!a) return;
          showAccountDetail(a, username, onClose);
        });
      });
      refreshIcons();
    }).catch((err) => {
      console.error("[Setting] load accounts error:", err);
      Toast.error("Gagal memuat data akun.");
    });
  }

  const ACCOUNT_LOGO_PRESETS = [
    { id: "cash", label: "Cash", path: "asset/wallets/cash.svg" },
    { id: "brimo", label: "BRImo", path: "asset/wallets/brimo.svg" },
    { id: "cimb", label: "CIMB Niaga", path: "asset/wallets/cimb.svg" },
    { id: "dana", label: "DANA", path: "asset/wallets/dana.svg" },
    { id: "gopay", label: "GoPay", path: "asset/wallets/gopay.svg" },
    { id: "shopeepay", label: "ShopeePay", path: "asset/wallets/shopeepay.svg" },
    { id: "tiktokshop", label: "TikTok Shop", path: "asset/wallets/tiktokshop.svg" },
    { id: "shopee", label: "Shopee", path: "asset/wallets/shopee.svg" },
  ];

  function accountLogoFieldHtml(chosenLogo, extraStyle) {
    const presetButtons = ACCOUNT_LOGO_PRESETS.map((p) => {
      const active = chosenLogo === p.path ? " active" : "";
      return `<button type="button" class="logo-preset-btn${active}" data-logo-path="${p.path}" data-logo-label="${p.label}" title="${p.label}">
        <img src="${p.path}" alt="${p.label}" loading="lazy">
        <span>${p.label}</span>
      </button>`;
    }).join("");
    return `<div class="form-group"${extraStyle ? ` style="${extraStyle}"` : ""}>
      <label>Logo Akun</label>
      <div class="logo-preset-grid" id="logoPresetGrid">${presetButtons}</div>
      <div class="logo-upload-zone" id="logoUploadZone">
        <div class="logo-preview" id="logoPreview">${chosenLogo ? `<img src="${escapeHtml(chosenLogo)}" alt="">` : `<i data-lucide="image-plus"></i>`}</div>
        <div>
          <div class="logo-upload-text">Atau unggah logo sendiri</div>
          <div class="logo-upload-sub">PNG / JPG, opsional</div>
        </div>
        <button type="button" class="logo-clear-btn" id="logoClearBtn" style="display:${chosenLogo ? "inline-flex" : "none"};">Hapus</button>
      </div>
      <input type="file" id="logoInput" accept="image/*" style="display:none;">
    </div>`;
  }

  function wireAccountLogoPicker(initialLogo, onChange, allowAutoName) {
    let lastAutoName = "";
    const previewEl = document.getElementById("logoPreview");
    const clearBtn = document.getElementById("logoClearBtn");
    const presetGrid = document.getElementById("logoPresetGrid");
    const uploadZone = document.getElementById("logoUploadZone");
    const fileInput = document.getElementById("logoInput");

    function sync(logo) {
      onChange(logo || null);
      if (previewEl) {
        previewEl.innerHTML = logo ? `<img src="${escapeHtml(logo)}" alt="">` : `<i data-lucide="image-plus"></i>`;
        if (!logo) refreshIcons();
      }
      if (clearBtn) clearBtn.style.display = logo ? "inline-flex" : "none";
      if (presetGrid) {
        presetGrid.querySelectorAll(".logo-preset-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.logoPath === logo);
        });
      }
    }

    if (presetGrid) {
      presetGrid.addEventListener("click", (e) => {
        const btn = e.target.closest(".logo-preset-btn");
        if (!btn) return;
        sync(btn.dataset.logoPath);
        if (allowAutoName) {
          const nameInput = document.getElementById("accFormName");
          if (nameInput) {
            const cur = nameInput.value.trim();
            if (!cur || cur === lastAutoName) {
              nameInput.value = btn.dataset.logoLabel;
              lastAutoName = btn.dataset.logoLabel;
            }
          }
        }
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (fileInput) fileInput.value = "";
        sync(null);
      });
    }

    if (uploadZone && fileInput) {
      uploadZone.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", (e) => {
        const file = e.target.files[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            const SIZE = 64;
            const canvas = document.createElement("canvas");
            canvas.width = SIZE; canvas.height = SIZE;
            const ctx = canvas.getContext("2d");
            const side = Math.min(img.width, img.height);
            const sx = (img.width - side) / 2;
            const sy = (img.height - side) / 2;
            ctx.drawImage(img, sx, sy, side, side, 0, 0, SIZE, SIZE);
            sync(canvas.toDataURL("image/png"));
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    }
  }

  function renderAccountForm(username, editAcc, onClose) {
    const isEdit = !!editAcc;
    let chosenLogo = isEdit ? (editAcc.logo || null) : null;

    Modal.open(`
      <div class="modal-head"><h3>${isEdit ? "Edit Akun" : "Tambah Akun"}</h3><button class="modal-close" id="accFormClose"><i data-lucide="x"></i></button></div>
      <div class="modal-body">
        <div class="form-group">
          <label>Nama Akun</label>
          <input type="text" class="form-control" id="accFormName" value="${isEdit ? escapeHtml(editAcc.name) : ""}" placeholder="Contoh: Bank Jago, Cash, OVO">
        </div>
        <div class="form-group">
          <label>Saldo Awal (Rp)</label>
          <input type="number" min="0" class="form-control" id="accFormInitialBalance" value="${isEdit ? (editAcc.initialBalance || 0) : 0}" placeholder="0">
          <div class="form-hint">Isi jika akun ini sudah punya saldo sebelum dicatat di aplikasi. Saldo akhir tetap dihitung otomatis dari saldo awal + transaksi terkait.</div>
        </div>
        ${accountLogoFieldHtml(chosenLogo)}
      </div>
      <div class="modal-foot">
        <button class="btn btn-outline" id="accFormBack" type="button">Kembali</button>
        <button class="btn btn-primary" id="accFormSave" type="button">${isEdit ? "Simpan" : "Tambah"}</button>
      </div>`);
    refreshIcons();

    wireAccountLogoPicker(chosenLogo, (logo) => { chosenLogo = logo; }, !isEdit);

    document.getElementById("accFormClose").onclick = () => { Modal.close(() => { onClose && onClose(); }); };
    document.getElementById("accFormBack").onclick = () => renderAccountMgmtList(username, onClose);
    document.getElementById("accFormSave").onclick = () => {
      const saveBtn = document.getElementById("accFormSave");
      const name = document.getElementById("accFormName").value.trim();
      const initialBalance = parseFloat(document.getElementById("accFormInitialBalance").value) || 0;
      if (!name) return Toast.error("Nama akun wajib diisi.");

      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span class="btn-spinner"></span> Menyimpan...';

      if (isEdit) {
        DataStore.updateAccount(username, editAcc.id, { name, logo: chosenLogo, initialBalance }).then(() => {
          Toast.success("Akun berhasil diperbarui."); renderAccountMgmtList(username, onClose);
        }).catch((err) => {
          console.error(err); Toast.error("Gagal menyimpan. Coba lagi."); saveBtn.disabled = false; saveBtn.innerHTML = "Simpan";
        });
      } else {
        DataStore.addAccount(username, { id: generateId("acc"), name, logo: chosenLogo, initialBalance }).then(() => {
          Toast.success("Akun berhasil ditambahkan."); renderAccountMgmtList(username, onClose);
        }).catch((err) => {
          console.error(err); Toast.error("Gagal menyimpan. Coba lagi."); saveBtn.disabled = false; saveBtn.innerHTML = "Tambah";
        });
      }
    };
  }

  // ================= Category management modal =================
  function renderCategoryMgmtList(username, onClose) {
    Promise.all([DataStore.getCategories(username), DataStore.getCategoryUsage(username)]).then(([cats, catUsage]) => {
      categoriesCache = cats;
      const list = (cats[catMgmtType] || []).sort((a, b) => (catUsage[b.id] || 0) - (catUsage[a.id] || 0));
      const rows = list.length
        ? list.map((c) => `
          <div class="cat-card" data-id="${c.id}" data-cat-id="${c.id}">
            <span class="cat-card-emoji">${c.emoji}</span>
            <span class="cat-card-name">${escapeHtml(c.name)}</span>
            <span class="cat-card-arrow"><i data-lucide="chevron-right"></i></span>
          </div>`).join("")
        : `<p class="acc-mgmt-empty">Belum ada kategori. Klik Tambah untuk membuat kategori pertamamu.</p>`;

      Modal.open(`
        <div class="modal-head"><h3>Manajemen Kategori</h3><button class="modal-close" id="catMgmtClose"><i data-lucide="x"></i></button></div>
        <div class="modal-body">
          <div class="type-switch" id="catMgmtTypeSwitch">
            <button type="button" data-type="income" class="${catMgmtType === "income" ? "active" : ""}">Pemasukan</button>
            <button type="button" data-type="expense" class="${catMgmtType === "expense" ? "active" : ""}">Pengeluaran</button>
          </div>
          <div class="acc-mgmt-toolbar" style="margin-top:10px;">
            <button class="btn btn-outline btn-sm" id="catAddBtn" type="button"><i data-lucide="plus"></i> Tambah</button>
          </div>
          <div class="cat-card-list" id="catMgmtList">${rows}</div>
        </div>`);

      document.getElementById("catMgmtClose").onclick = () => { Modal.close(() => { onClose && onClose(); }); };
      document.querySelectorAll("#catMgmtTypeSwitch button").forEach((btn) => {
        btn.onclick = () => { catMgmtType = btn.dataset.type; renderCategoryMgmtList(username, onClose); };
      });
      document.getElementById("catAddBtn").onclick = () => renderCategoryForm(username, null, onClose);

      document.querySelectorAll(".cat-card").forEach((card) => {
        card.addEventListener("click", () => {
          const cat = list.find((c) => c.id === card.dataset.catId);
          if (!cat) return;
          showCategoryDetail(cat, username, onClose);
        });
      });

      refreshIcons();
    }).catch((err) => {
      console.error("[Setting] load categories error:", err);
      Toast.error("Gagal memuat data kategori.");
    });
  }

  function showCategoryDetail(cat, username, onClose) {
    function render() {
      DataStore.getSubcategories(username).then((allSubs) => {
        const subs = (allSubs[cat.id] || []).sort((a, b) => a.name.localeCompare(b.name));
        const subRows = subs.length
          ? subs.map((s) => `<div class="cat-sub-row">
            <span class="cat-sub-bullet"></span>
            <span>${escapeHtml(s.name)}</span>
            <div class="cat-sub-actions">
              <button type="button" class="cat-sub-edit" data-sub-id="${s.id}" title="Edit subkategori"><i data-lucide="pencil"></i></button>
              <button type="button" class="cat-sub-del" data-sub-id="${s.id}" title="Hapus subkategori"><i data-lucide="x"></i></button>
            </div>
          </div>`).join("")
          : `<p class="cat-sub-empty">Belum ada subkategori.</p>`;

        const box = document.getElementById("modalBox");
        box.innerHTML = `
          <div class="modal-head">
            <button class="modal-back" id="catDetailBack" type="button"><i data-lucide="arrow-left"></i></button>
            <h3>${escapeHtml(cat.emoji + " " + cat.name)}</h3>
            <button class="modal-close" id="catDetailClose"><i data-lucide="x"></i></button>
          </div>
          <div class="modal-body">
            <div class="cat-sub-list">${subRows}</div>
            <div class="cat-detail-actions">
              <button class="btn btn-outline btn-sm" id="catDetailEdit" type="button"><i data-lucide="pencil"></i> Edit</button>
              <button class="btn btn-outline btn-sm" id="catDetailAddSub" type="button"><i data-lucide="plus-circle"></i> Subkategori</button>
              <button class="btn btn-outline btn-sm" id="catDetailDelete" type="button"><i data-lucide="trash-2"></i> Hapus</button>
            </div>
          </div>`;
        refreshIcons();

        document.querySelectorAll(".cat-sub-del").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const subId = btn.dataset.subId;
            const sub = subs.find((s) => s.id === subId);
            if (!sub) return;
            Modal.confirmDialog({
              title: 'Hapus subkategori "' + sub.name + '"?',
              message: "Transaksi yang menggunakan subkategori ini tidak akan terpengaruh.",
              confirmLabel: "Hapus",
              onConfirm: () => DataStore.deleteSubcategory(username, cat.id, subId).then(() => {
                Toast.success("Subkategori berhasil dihapus.");
                render();
              }).catch((err) => {
                console.error(err); Toast.error("Gagal menghapus subkategori. Coba lagi.");
              }),
            });
          });
        });

        document.querySelectorAll(".cat-sub-edit").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const subId = btn.dataset.subId;
            const sub = subs.find((s) => s.id === subId);
            if (!sub) return;
            showSubForm(sub);
          });
        });

        document.getElementById("catDetailBack").onclick = () => renderCategoryMgmtList(username, onClose);
        document.getElementById("catDetailClose").onclick = () => { Modal.close(() => { onClose && onClose(); }); };
        document.getElementById("catDetailEdit").onclick = showEdit;
        document.getElementById("catDetailAddSub").onclick = showSubForm;
        document.getElementById("catDetailDelete").onclick = () => {
          Modal.confirmDialog({
            title: 'Hapus kategori "' + cat.name + '"?',
            message: "Transaksi yang menggunakan kategori ini tidak akan dihapus.",
            confirmLabel: "Hapus",
            onConfirm: () => DataStore.deleteCategories(username, catMgmtType, [cat.id]).then(() => {
              Toast.success("Kategori berhasil dihapus."); renderCategoryMgmtList(username, onClose);
            }).catch((err) => {
              console.error(err); Toast.error("Gagal menghapus kategori. Coba lagi.");
            }),
          });
        };
      }).catch((err) => {
        console.error("[Setting] load subcategories error:", err);
        Toast.error("Gagal memuat subkategori.");
      });
    }

    function showEdit() {
      let chosenEmoji = cat.emoji;
      const box = document.getElementById("modalBox");
      box.innerHTML = `
        <div class="modal-head">
          <button class="modal-back" id="catEditBack" type="button"><i data-lucide="arrow-left"></i></button>
          <h3>Edit Kategori</h3>
          <button class="modal-close" id="catEditClose"><i data-lucide="x"></i></button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label>Nama Kategori</label>
            <input type="text" class="form-control" id="catFormName" value="${escapeHtml(cat.name)}" placeholder="Contoh: Makanan">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label>Pilih Emoji</label>
            ${emojiPickerHtml("catEditF", chosenEmoji)}
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-outline" id="catEditCancel" type="button">Batal</button>
          <button class="btn btn-primary" id="catEditSave" type="button">Simpan</button>
        </div>`;
      refreshIcons();
      wireEmojiPicker(box, "catEditF", chosenEmoji, (v) => { chosenEmoji = v; });

      const closeAll = () => { Modal.close(() => { onClose && onClose(); }); };
      document.getElementById("catEditBack").onclick = render;
      document.getElementById("catEditClose").onclick = closeAll;
      document.getElementById("catEditCancel").onclick = render;
      document.getElementById("catEditSave").onclick = () => {
        const name = document.getElementById("catFormName").value.trim();
        if (!name) return Toast.error("Nama kategori wajib diisi.");
        const list = categoriesCache[catMgmtType] || [];
        const clash = list.some((c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== cat.id);
        if (clash) return Toast.error("Kategori dengan nama tersebut sudah ada.");
        DataStore.updateCategory(username, catMgmtType, cat.id, { name, emoji: chosenEmoji }).then(() => {
          cat.name = name; cat.emoji = chosenEmoji;
          Toast.success("Kategori berhasil diperbarui.");
          render();
        }).catch((err) => {
          console.error(err); Toast.error("Gagal menyimpan kategori. Coba lagi.");
        });
      };
      setTimeout(() => document.getElementById("catFormName").focus(), 100);
    }

    function showSubForm(editSub) {
      const isEdit = !!editSub;
      const box = document.getElementById("modalBox");
      box.innerHTML = `
        <div class="modal-head">
          <button class="modal-back" id="subcatBack" type="button"><i data-lucide="arrow-left"></i></button>
          <h3>${isEdit ? "Edit Subkategori" : "Tambah Subkategori"}</h3>
          <button class="modal-close" id="subcatClose"><i data-lucide="x"></i></button>
        </div>
        <div class="modal-body">
          <p style="font-size:12.5px;color:var(--text-secondary);margin-bottom:14px;">Untuk kategori: <strong>${escapeHtml(cat.emoji + " " + cat.name)}</strong></p>
          <div class="form-group" style="margin-bottom:0;">
            <label>Nama Subkategori</label>
            <input type="text" class="form-control" id="subcatFormName" value="${isEdit ? escapeHtml(editSub.name) : ""}" placeholder="Contoh: Makan Siang">
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-outline" id="subcatCancel" type="button">Batal</button>
          <button class="btn btn-primary" id="subcatSave" type="button">${isEdit ? "Simpan" : "Tambah"}</button>
        </div>`;
      refreshIcons();

      document.getElementById("subcatBack").onclick = render;
      document.getElementById("subcatClose").onclick = () => { Modal.close(() => { onClose && onClose(); }); };
      document.getElementById("subcatCancel").onclick = render;
      document.getElementById("subcatSave").onclick = () => {
        const name = document.getElementById("subcatFormName").value.trim();
        if (!name) return Toast.error("Nama subkategori wajib diisi.");
        const promise = isEdit
          ? DataStore.updateSubcategory(username, cat.id, editSub.id, { name })
          : DataStore.addSubcategory(username, cat.id, { id: generateId("subcat"), name });
        promise.then(() => {
          Toast.success(isEdit ? "Subkategori berhasil diperbarui." : "Subkategori berhasil ditambahkan.");
          render();
        }).catch((err) => {
          console.error(err); Toast.error("Gagal menyimpan subkategori. Coba lagi.");
        });
      };
      setTimeout(() => document.getElementById("subcatFormName").focus(), 100);
    }

    render();
  }

  function renderCategoryForm(username, editCat, onClose) {
    const isEdit = !!editCat;
    let chosenEmoji = isEdit ? editCat.emoji : "🏷️";

    Modal.open(`
      <div class="modal-head"><h3>${isEdit ? "Edit Kategori" : "Tambah Kategori"}</h3><button class="modal-close" id="catFormClose"><i data-lucide="x"></i></button></div>
      <div class="modal-body">
        <div class="form-group">
          <label>Nama Kategori (${catMgmtType === "income" ? "Pemasukan" : "Pengeluaran"})</label>
          <input type="text" class="form-control" id="catFormName" value="${isEdit ? escapeHtml(editCat.name) : ""}" placeholder="Contoh: Investasi">
        </div>
        <div class="form-group">
          <label>Pilih Emoji</label>
          ${emojiPickerHtml("catForm", chosenEmoji)}
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-outline" id="catFormBack" type="button">Kembali</button>
        <button class="btn btn-primary" id="catFormSave" type="button">${isEdit ? "Simpan" : "Tambah"}</button>
      </div>`);
    refreshIcons();

    wireEmojiPicker(document.getElementById("modalBox"), "catForm", chosenEmoji, (v) => { chosenEmoji = v; });

    document.getElementById("catFormClose").onclick = () => { Modal.close(() => { onClose && onClose(); }); };
    document.getElementById("catFormBack").onclick = () => renderCategoryMgmtList(username, onClose);
    document.getElementById("catFormSave").onclick = () => {
      const saveBtn = document.getElementById("catFormSave");
      const name = document.getElementById("catFormName").value.trim();
      if (!name) return Toast.error("Nama kategori wajib diisi.");
      const list = categoriesCache[catMgmtType] || [];
      const clash = list.some((c) => c.name.toLowerCase() === name.toLowerCase() && (!isEdit || c.id !== editCat.id));
      if (clash) return Toast.error("Kategori dengan nama tersebut sudah ada.");
      const emoji = chosenEmoji || "🏷️";

      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span class="btn-spinner"></span> Menyimpan...';

      if (isEdit) {
        DataStore.updateCategory(username, catMgmtType, editCat.id, { name, emoji }).then(() => {
          Toast.success("Kategori berhasil diperbarui."); renderCategoryMgmtList(username, onClose);
        }).catch((err) => {
          console.error(err); Toast.error("Gagal menyimpan. Coba lagi."); saveBtn.disabled = false; saveBtn.innerHTML = "Simpan";
        });
      } else {
        DataStore.addCategory(username, catMgmtType, { id: generateId("cat"), name, emoji }).then(() => {
          Toast.success("Kategori berhasil ditambahkan."); renderCategoryMgmtList(username, onClose);
        }).catch((err) => {
          console.error(err); Toast.error("Gagal menyimpan. Coba lagi."); saveBtn.disabled = false; saveBtn.innerHTML = "Tambah";
        });
      }
    };
  }

  // ================= Account detail popup (backable) =================
  function showAccountDetail(acc, username, onClose) {
    Promise.all([DataStore.getAccounts(username), DataStore.getTransactions(username)]).then(([accounts, allTx]) => {
      const balance = DataStore.computeAccountBalance(allTx, acc);

      function render() {
        const box = document.getElementById("modalBox");
        box.innerHTML = `
          <div class="modal-head">
            <button class="modal-back" id="accDetailBack" type="button"><i data-lucide="arrow-left"></i></button>
            <h3>${escapeHtml(acc.name)}</h3>
            <button class="modal-close" id="accDetailClose"><i data-lucide="x"></i></button>
          </div>
          <div class="modal-body">
            <div class="cat-acc-info">
              ${accountLogoMarkup(acc, 48)}
              <div class="cat-acc-bal">${formatRupiah(balance)}</div>
              <div class="cat-acc-sub">Saldo awal: ${formatRupiah(acc.initialBalance || 0)}</div>
            </div>
            <div class="cat-detail-actions" style="margin-top:20px;">
              <button class="btn btn-outline btn-sm" id="accDetailEdit" type="button"><i data-lucide="pencil"></i> Edit</button>
              <button class="btn btn-outline btn-sm" id="accDetailDelete" type="button"><i data-lucide="trash-2"></i> Hapus</button>
            </div>
          </div>`;
        refreshIcons();

        document.getElementById("accDetailBack").onclick = () => renderAccountMgmtList(username, onClose);
        document.getElementById("accDetailClose").onclick = () => { Modal.close(() => { onClose && onClose(); }); };
        document.getElementById("accDetailEdit").onclick = showEdit;
        document.getElementById("accDetailDelete").onclick = () => {
          Modal.confirmDialog({
            title: 'Hapus akun "' + acc.name + '"?',
            message: "Transaksi yang terkait dengan akun ini juga akan terhapus.",
            confirmLabel: "Hapus",
            onConfirm: () => DataStore.deleteAccounts(username, [acc.id]).then(() => {
              Toast.success("Akun berhasil dihapus."); renderAccountMgmtList(username, onClose);
            }).catch((err) => {
              console.error(err); Toast.error("Gagal menghapus akun. Coba lagi.");
            }),
          });
        };
      }

      function showEdit() {
        let chosenLogo = acc.logo || null;
        const box = document.getElementById("modalBox");
        box.innerHTML = `
          <div class="modal-head">
            <button class="modal-back" id="accEditBack" type="button"><i data-lucide="arrow-left"></i></button>
            <h3>Edit Akun</h3>
            <button class="modal-close" id="accEditClose"><i data-lucide="x"></i></button>
          </div>
          <div class="modal-body">
            <div class="form-group">
              <label>Nama Akun</label>
              <input type="text" class="form-control" id="accFormName" value="${escapeHtml(acc.name)}" placeholder="Contoh: Bank Jago, Cash, OVO">
            </div>
            <div class="form-group">
              <label>Saldo Awal (Rp)</label>
              <input type="number" min="0" class="form-control" id="accFormInitialBalance" value="${acc.initialBalance || 0}" placeholder="0">
              <div class="form-hint">Isi jika akun ini sudah punya saldo sebelum dicatat di aplikasi.</div>
            </div>
            ${accountLogoFieldHtml(chosenLogo, "margin-bottom:0;")}
          </div>
          <div class="modal-foot">
            <button class="btn btn-outline" id="accEditCancel" type="button">Batal</button>
            <button class="btn btn-primary" id="accEditSave" type="button">Simpan</button>
          </div>`;
        refreshIcons();

        wireAccountLogoPicker(chosenLogo, (logo) => { chosenLogo = logo; }, false);

        const closeAll = () => { Modal.close(() => { onClose && onClose(); }); };
        document.getElementById("accEditBack").onclick = render;
        document.getElementById("accEditClose").onclick = closeAll;
        document.getElementById("accEditCancel").onclick = render;
        document.getElementById("accEditSave").onclick = () => {
          const name = document.getElementById("accFormName").value.trim();
          const initialBalance = parseFloat(document.getElementById("accFormInitialBalance").value) || 0;
          if (!name) return Toast.error("Nama akun wajib diisi.");
          DataStore.updateAccount(username, acc.id, { name, logo: chosenLogo, initialBalance }).then(() => {
            acc.name = name; acc.logo = chosenLogo; acc.initialBalance = initialBalance;
            Toast.success("Akun berhasil diperbarui.");
            render();
          }).catch((err) => {
            console.error(err); Toast.error("Gagal menyimpan akun. Coba lagi.");
          });
        };
        setTimeout(() => document.getElementById("accFormName").focus(), 100);
      }

      render();
    }).catch((err) => {
      console.error("[Setting] load account detail error:", err);
      Toast.error("Gagal memuat detail akun.");
    });
  }

  // ================= Savings detail popup (backable) =================
  function showSavingsDetail(sav, username, onClose) {
    function render() {
      DataStore.getTransactions(username).then((allTx) => {
        const totalSaved = Math.max(0, DataStore.computeSavingsBalance(allTx, sav));
        const box = document.getElementById("modalBox");
        box.innerHTML = `
          <div class="modal-head">
            <button class="modal-back" id="savDetailBack" type="button"><i data-lucide="arrow-left"></i></button>
            <h3>${escapeHtml(sav.icon + " " + sav.name)}</h3>
            <button class="modal-close" id="savDetailClose"><i data-lucide="x"></i></button>
          </div>
          <div class="modal-body">
            <div class="cat-acc-info">
              <div class="cat-sav-icon">${sav.icon || "🎯"}</div>
              <div class="cat-acc-bal">${formatRupiah(totalSaved)}</div>
              <div class="cat-acc-sub">${sav.targetAmount > 0 ? "Target: " + formatRupiah(sav.targetAmount) : "Target Fleksibel"}${sav.dueDate ? " · Jatuh tempo: " + sav.dueDate : ""}</div>
              ${sav.note ? `<div class="cat-sav-note">${escapeHtml(sav.note)}</div>` : ""}
            </div>
            <div class="cat-detail-actions" style="margin-top:20px;flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" id="savDetailWithdraw" type="button" ${totalSaved <= 0 ? "disabled" : ""}><i data-lucide="arrow-down-to-line"></i> Tarik ke Dompet</button>
              <button class="btn btn-outline btn-sm" id="savDetailEdit" type="button"><i data-lucide="pencil"></i> Edit</button>
              <button class="btn btn-outline btn-sm" id="savDetailDelete" type="button"><i data-lucide="trash-2"></i> Hapus</button>
            </div>
          </div>`;
        refreshIcons();

        document.getElementById("savDetailBack").onclick = () => renderSavingsMgmtList(username, onClose);
        document.getElementById("savDetailClose").onclick = () => { Modal.close(() => { onClose && onClose(); }); };
        document.getElementById("savDetailWithdraw").onclick = () => {
          Modal.close(() => {
            if (typeof window.openAddTransaction === "function") {
              window.openAddTransaction("transfer", { transferDestination: "withdraw_savings", defaultSavingsId: sav.id });
            }
          });
        };
        document.getElementById("savDetailEdit").onclick = showEdit;
        document.getElementById("savDetailDelete").onclick = () => {
          Modal.confirmDialog({
            title: 'Hapus tabungan "' + sav.name + '"?',
            message: "Riwayat transfer ke target ini akan tetap tersimpan.",
            confirmLabel: "Hapus",
            onConfirm: () => DataStore.deleteSavingsTargets(username, [sav.id]).then(() => {
              Toast.success("Target tabungan berhasil dihapus."); renderSavingsMgmtList(username, onClose);
            }).catch((err) => {
              console.error(err); Toast.error("Gagal menghapus target tabungan. Coba lagi.");
            }),
          });
        };
      });
    }

    function showEdit() {
      let chosenIcon = sav.icon || "🎯";
      let chosenColor = sav.color || "#d89a3d";
      const box = document.getElementById("modalBox");
      box.innerHTML = `
        <div class="modal-head">
          <button class="modal-back" id="savEditBack" type="button"><i data-lucide="arrow-left"></i></button>
          <h3>Edit Tabungan</h3>
          <button class="modal-close" id="savEditClose"><i data-lucide="x"></i></button>
        </div>
        <div class="modal-body">
          <div class="form-group"><label>Nama Tabungan</label><input type="text" class="form-control" id="savFormName" value="${escapeHtml(sav.name)}" placeholder="Contoh: Laptop Gaming"></div>
          <div class="form-group"><label>Target Nominal (Rp)</label><input type="number" min="0" class="form-control" id="savFormTarget" value="${sav.targetAmount || ""}" placeholder="Contoh: 10000000"></div>
          <div class="form-group"><label>Sudah Terkumpul (Rp)</label><input type="number" min="0" class="form-control" id="savFormCurrent" value="${sav.currentAmount || ""}" placeholder="Contoh: 500000"></div>
          <div class="form-row">
            <div class="form-group"><label>Tanggal Target (Opsional)</label><input type="date" class="form-control" id="savFormDueDate" value="${sav.dueDate || ""}"></div>
            <div class="form-group"><label>Warna (Opsional)</label><input type="color" class="form-control" id="savFormColor" value="${chosenColor}"></div>
          </div>
          <div class="form-group"><label>Ikon (Opsional)</label>${emojiPickerHtml("savEditF", chosenIcon)}</div>
          <div class="form-group" style="margin-bottom:0;"><label>Catatan (Opsional)</label><textarea class="form-control" id="savFormNote" rows="2" placeholder="Contoh: Dana liburan akhir tahun">${escapeHtml(sav.note || "")}</textarea></div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-outline" id="savEditCancel" type="button">Batal</button>
          <button class="btn btn-primary" id="savEditSave" type="button">Simpan</button>
        </div>`;
      refreshIcons();
      wireEmojiPicker(box, "savEditF", chosenIcon, (v) => { chosenIcon = v; });

      const closeAll = () => { Modal.close(() => { onClose && onClose(); }); };
      document.getElementById("savEditBack").onclick = render;
      document.getElementById("savEditClose").onclick = closeAll;
      document.getElementById("savEditCancel").onclick = render;
      document.getElementById("savEditSave").onclick = () => {
        const name = document.getElementById("savFormName").value.trim();
        const targetAmount = parseFloat(document.getElementById("savFormTarget").value) || 0;
        const currentAmount = parseFloat(document.getElementById("savFormCurrent").value) || 0;
        const dueDate = document.getElementById("savFormDueDate").value;
        const color = document.getElementById("savFormColor").value;
        const note = document.getElementById("savFormNote").value.trim();
        if (!name) return Toast.error("Nama tabungan wajib diisi.");
        DataStore.updateSavingsTarget(username, sav.id, { name, targetAmount: targetAmount > 0 ? targetAmount : 0, currentAmount, dueDate, color, icon: chosenIcon || "🎯", note }).then(() => {
          sav.name = name; sav.targetAmount = targetAmount; sav.currentAmount = currentAmount; sav.dueDate = dueDate; sav.color = color; sav.icon = chosenIcon; sav.note = note;
          Toast.success("Target tabungan berhasil diperbarui.");
          render();
        }).catch((err) => {
          console.error(err); Toast.error("Gagal menyimpan target tabungan. Coba lagi.");
        });
      };
      setTimeout(() => document.getElementById("savFormName").focus(), 100);
    }

    render();
  }

  async function exportPDF(w, username, txs, accounts, categories, savingsTargets) {
    const startEl = document.getElementById("exportStart");
    const endEl = document.getElementById("exportEnd");
    const accEl = document.getElementById("exportAccount");
    const catEl = document.getElementById("exportCategory");
    const typeEl = document.getElementById("exportType");
    if (!startEl || !endEl || !accEl || !catEl || !typeEl) {
      if (w && !w.closed) w.close();
      Toast.error("Modal ekspor sudah ditutup.");
      return;
    }
    const start = startEl.value;
    const end = endEl.value;
    const account = accEl.value;
    const category = catEl.value;
    const type = typeEl.value;

    const filtered = txs.filter((t) => {
      if (start && t.date < start) return false;
      if (end && t.date > end) return false;
      if (type !== "all" && t.type !== type) return false;
      if (account !== "all" && !(t.accountId === account || t.fromAccountId === account || t.toAccountId === account)) return false;
      if (category !== "all" && t.categoryId !== category) return false;
      return true;
    });

    if (filtered.length === 0) {
      if (w && !w.closed) w.close();
      Toast.error("Tidak ada transaksi untuk periode ini.");
      return;
    }

    let totalIncome = 0, totalExpense = 0;
    filtered.forEach((t) => {
      if (t.type === "income") totalIncome += t.amount;
      if (t.type === "expense") totalExpense += t.amount;
    });
    const net = totalIncome - totalExpense;

    const accountData = accounts.map((a) => ({
      name: a.name,
      balance: DataStore.computeAccountBalance(txs, a)
    }));

    const catMap = {};
    [...(categories.income || []), ...(categories.expense || [])].forEach((c) => { catMap[c.id] = c; });

    const catData = {};
    filtered.filter((t) => t.type !== "transfer").forEach((t) => {
      const c = catMap[t.categoryId] || { name: t.categoryName || "Lainnya", icon: t.categoryEmoji || "📁", type: t.type };
      if (!catData[t.categoryId]) catData[t.categoryId] = { name: c.name, icon: c.icon || "📁", type: c.type, total: 0, subs: {} };
      catData[t.categoryId].total += t.amount;
      if (t.subcategoryName) {
        catData[t.categoryId].subs[t.subcategoryName] = (catData[t.categoryId].subs[t.subcategoryName] || 0) + t.amount;
      }
    });

    // Savings progress
    const savData = (savingsTargets || []).map((s) => {
      const totalSaved = Math.max(0, DataStore.computeSavingsBalance(txs, s));
      const hasTarget = Number(s.targetAmount) > 0;
      const pct = hasTarget ? Math.min(100, Math.round((totalSaved / s.targetAmount) * 100)) : 100;
      return { ...s, totalSaved, pct, hasTarget };
    }).filter((s) => s.totalSaved > 0);
    const savStatus = (s) => {
      if (!s.hasTarget) return '<span class="sav-badge sav-flex">Fleksibel</span>';
      if (s.pct >= 100) return '<span class="sav-badge sav-done">✓ Tercapai</span>';
      if (s.pct >= 75) return '<span class="sav-badge sav-close">Hampir Tercapai</span>';
      return '<span class="sav-badge sav-track">On Track</span>';
    };
    const hasSavings = savData.length > 0;

    // Komparasi periode
    let cmpInc = null, cmpExp = null, cmpNet = null;
    if (start && end) {
      const cs0 = _parseLocalDate(start);
      const ce0 = _parseLocalDate(end);
      const days = Math.max(0, Math.round((ce0 - cs0) / 86400000));
      const cmpEnd = new Date(cs0.getFullYear(), cs0.getMonth(), cs0.getDate() - 1);
      const cmpStart = new Date(cmpEnd.getFullYear(), cmpEnd.getMonth(), cmpEnd.getDate() - days);
      const cs = localDateISO(cmpStart), ce = localDateISO(cmpEnd);
      let pi = 0, pe = 0;
      txs.forEach((t) => { if (t.date >= cs && t.date <= ce) { if (t.type === "income") pi += t.amount; if (t.type === "expense") pe += t.amount; } });
      if (totalIncome > 0 && pi > 0) cmpInc = ((totalIncome - pi) / pi) * 100;
      if (totalExpense > 0 && pe > 0) cmpExp = ((totalExpense - pe) / pe) * 100;
      const curNet = totalIncome - totalExpense;
      const prevNet = pi - pe;
      if (prevNet !== 0 && curNet !== 0) cmpNet = ((curNet - prevNet) / Math.abs(prevNet)) * 100;
    }
    const period = [start, end].filter(Boolean).join(" s.d. ") || "Semua waktu";
    const fmt = (v) => "Rp" + Number(v).toLocaleString("id-ID");
    const esc = (s) => { let d = document.createElement("div"); d.textContent = s || ""; return d.innerHTML; };

    // Filtered dates for chart
    const byDate = {};
    filtered.filter((t) => t.type === "income" || t.type === "expense").forEach((t) => {
      byDate[t.date] = byDate[t.date] || { income: 0, expense: 0 };
      byDate[t.date][t.type] += t.amount;
    });
    const chartDates = Object.keys(byDate).sort((a, b) => new Date(a) - new Date(b));

    // Build chart in hidden canvas, get base64
    await ensureChartJs();
    const chartWrap = document.createElement("div");
    chartWrap.style.cssText = "position:fixed;left:-9999px;top:0;z-index:-1;";
    chartWrap.innerHTML = '<canvas id="_pdfChart" width="800" height="300"></canvas>';
    document.body.appendChild(chartWrap);
    const cctx = document.getElementById("_pdfChart").getContext("2d");
    const hasChart = chartDates.length > 0;
    let chartImg = "";
    if (hasChart) {
      const ch = new Chart(cctx, {
        type: "line",
        data: {
          labels: chartDates.map((d) => { const p = d.split("-"); return p[2]+"/"+p[1]; }),
          datasets: [
            { label: "Pemasukan", data: chartDates.map((d) => byDate[d].income), borderColor: "#22C55E", backgroundColor: "rgba(34,197,94,.12)", tension: .35, fill: true, pointRadius: 2 },
            { label: "Pengeluaran", data: chartDates.map((d) => byDate[d].expense), borderColor: "#EF4444", backgroundColor: "rgba(239,68,68,.12)", tension: .35, fill: true, pointRadius: 2 },
          ]
        },
        options: {
          responsive: false, animation: false,
          plugins: { legend: { display: true, position: "bottom", labels: { boxWidth: 7, font: { size: 9 } } } },
          scales: { y: { ticks: { callback: (v) => "Rp" + v.toLocaleString("id-ID") } } }
        }
      });
      chartImg = cctx.canvas.toDataURL("image/png");
      ch.destroy();
    }
    chartWrap.remove();

    // Build donut chart for expense by category
    const donutWrap = document.createElement("div");
    donutWrap.style.cssText = "position:fixed;left:-9999px;top:0;z-index:-1;";
    donutWrap.innerHTML = '<canvas id="_pdfDonut" width="420" height="340"></canvas>';
    document.body.appendChild(donutWrap);
    const dctx = document.getElementById("_pdfDonut").getContext("2d");
    const expByCat = {};
    filtered.filter((t) => t.type === "expense").forEach((t) => {
      const c = catMap[t.categoryId] || { name: t.categoryName || "Lainnya" };
      expByCat[c.name] = (expByCat[c.name] || 0) + t.amount;
    });
    const donutLabels = Object.keys(expByCat);
    const donutData = donutLabels.map((l) => expByCat[l]);
    const hasDonut = donutLabels.length > 0;
    let donutImg = "";
    if (hasDonut) {
      const pal = ["#EF4444","#F97316","#FACC15","#22C55E","#14B8A6","#3B82F6","#6366F1","#A855F7","#EC4899","#64748B"];
      const dh = new Chart(dctx, {
        type: "doughnut",
        data: { labels: donutLabels, datasets: [{ data: donutData, backgroundColor: pal.slice(0, donutLabels.length), borderWidth: 1.5, borderColor: "#fff" }] },
        options: { responsive: false, animation: false, cutout: "30%", layout: { padding: { bottom: 22 } }, plugins: { legend: { display: true, position: "bottom", labels: { boxWidth: 12, font: { size: 11 }, padding: 10, usePointStyle: true, generateLabels: (c) => { const ds = c.data.datasets[0]; const t = ds.data.reduce((a, b) => a + b, 0); return c.data.labels.map((l, i) => ({ text: l + " (" + ((ds.data[i] / t) * 100).toFixed(0) + "%)", fillStyle: ds.backgroundColor[i], strokeStyle: "transparent", pointStyle: "circle", hidden: !ds.data[i], index: i })); } } }, tooltip: { enabled: false } } }
      });
      donutImg = dctx.canvas.toDataURL("image/png");
      dh.destroy();
    }
    donutWrap.remove();

    // Build monthly comparison bar chart
    const monthData = {};
    filtered.filter((t) => t.type === "income" || t.type === "expense").forEach((t) => {
      const m = t.date.slice(0, 7);
      monthData[m] = monthData[m] || { income: 0, expense: 0 };
      monthData[m][t.type] += t.amount;
    });
    const monthLabels = Object.keys(monthData).sort();
    const hasMonthChart = monthLabels.length > 1;
    let barChartImg = "";
    if (hasMonthChart) {
      const bw = document.createElement("div");
      bw.style.cssText = "position:fixed;left:-9999px;top:0;z-index:-1;";
      bw.innerHTML = '<canvas id="_pdfBar" width="700" height="260"></canvas>';
      document.body.appendChild(bw);
      const bctx = document.getElementById("_pdfBar").getContext("2d");
      const mNames = { "01":"Jan","02":"Feb","03":"Mar","04":"Apr","05":"Mei","06":"Jun","07":"Jul","08":"Agu","09":"Sep","10":"Okt","11":"Nov","12":"Des" };
      const bc = new Chart(bctx, {
        type: "bar",
        data: {
          labels: monthLabels.map((m) => { const p = m.split("-"); return (mNames[p[1]] || p[1]) + " " + p[0]; }),
          datasets: [
            { label: "Pemasukan", data: monthLabels.map((m) => monthData[m].income), backgroundColor: "rgba(34,197,94,.7)", borderRadius: 4 },
            { label: "Pengeluaran", data: monthLabels.map((m) => monthData[m].expense), backgroundColor: "rgba(239,68,68,.7)", borderRadius: 4 },
          ]
        },
        options: {
          responsive: false, animation: false,
          plugins: { legend: { display: true, position: "top", labels: { boxWidth: 10, font: { size: 9 }, padding: 8 } } },
          scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: "#f1f5f9" }, ticks: { font: { size: 8 } } } }
        }
      });
      barChartImg = bctx.canvas.toDataURL("image/png");
      bc.destroy();
      bw.remove();
    }

    // Build category rows HTML (split income / expense)
    const catEntries = Object.entries(catData);
    const incomeCats = catEntries.filter(([id, cd]) => cd.type === "income");
    const expenseCats = catEntries.filter(([id, cd]) => cd.type === "expense");
    const buildCatHtml = (entries) => entries.map(([id, cd]) => {
      const subRows = Object.entries(cd.subs).map(([sn, sa]) =>
        `<tr class="sub-row"><td class="sub-name">${esc(sn)}</td><td class="sub-val">${fmt(sa)}</td></tr>`
      ).join("");
      return `<tr class="cat-row"><td class="cat-name">${esc(cd.icon)} ${esc(cd.name)}</td><td class="cat-val">${fmt(cd.total)}</td></tr>${subRows}`;
    }).join("");
    const incomeCatsHtml = buildCatHtml(incomeCats);
    const expenseCatsHtml = buildCatHtml(expenseCats);
    const hasIncomeCats = incomeCats.length > 0;
    const hasExpenseCats = expenseCats.length > 0;

    // Build account rows HTML
    const accRows = accountData.map((a) =>
      `<tr><td class="acc-name">🏦 ${esc(a.name)}</td><td class="acc-val${a.balance < 0 ? ' neg' : ''}">${fmt(a.balance)}</td></tr>`
    ).join("");
    const hasAccs = accountData.length > 0;

    // Top 5 income & expense
    const topIncome = filtered.filter((t) => t.type === "income").sort((a, b) => b.amount - a.amount).slice(0, 5);
    const topExpense = filtered.filter((t) => t.type === "expense").sort((a, b) => b.amount - a.amount).slice(0, 5);
    const hasTopIncome = topIncome.length > 0;
    const hasTopExpense = topExpense.length > 0;
    const topTxRow = (tx, rank) => {
      const c = catMap[tx.categoryId] || {};
      const icon = c.emoji || tx.categoryEmoji || "📄";
      const name = c.name || tx.categoryName || "";
      const sub = tx.subcategoryName || "";
      const sdate = tx.date ? tx.date.slice(5) : "";
      const cls = tx.type === "income" ? "inc" : "exp";
      const rankCls = rank === 1 ? "top-first" : rank <= 3 ? "top-top3" : "";
      return `<tr class="${rankCls}"><td class="top-rank">${rank}</td><td class="top-date">${sdate}</td><td class="top-cat">${icon}</td><td class="top-name">${esc(name)}${sub ? '<span class="top-note"> · ' + esc(sub) + '</span>' : ''}</td><td class="top-val ${cls}">${fmt(tx.amount)}</td></tr>`;
    };
    const topIncomeHtml = hasTopIncome ? topIncome.map((tx, i) => topTxRow(tx, i + 1)).join("") : "";
    const topExpenseHtml = hasTopExpense ? topExpense.map((tx, i) => topTxRow(tx, i + 1)).join("") : "";

    const today = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
    const pageTitle = "Laporan Keuangan" + (period !== "Semua waktu" ? " - " + period : "");
    // Logo resmi: mark tanpa tulisan (asset/logo/mark.png, di-generate dari
    // asset/LOGO FIKS/LOGO ONLY.svg). Dibuat absolut karena dokumen laporan
    // dibuka lewat window.open("") -> about:blank, agar path pasti resolve.
    const reportLogoUrl = new URL("asset/logo/mark.png", document.baseURI).href;
    const pageHtml = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><title>${pageTitle}</title>
<style>
  @page { margin: 30mm 20mm 22mm; size: A4; orphans: 3; widows: 3; @bottom-right { content: "Halaman " counter(page); font: 8px 'Plus Jakarta Sans',sans-serif; color: #94a3b8; } }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Plus Jakarta Sans', 'Segoe UI', -apple-system, Arial, Helvetica, sans-serif; font-size: 9.5pt; color: #1e293b; line-height: 1.6; -webkit-print-color-adjust: exact; print-color-adjust: exact; }

  /* ===== PAGE ===== */
  .page { position: relative; }

  /* ===== HEADER ===== */
  .hd { display: flex; align-items: stretch; justify-content: space-between; padding-bottom: 14px; border-bottom: 1.5px solid #e2e8f0; margin-bottom: 22px; }
  .hd-l { display: flex; align-items: center; gap: 14px; }
  .hd-logo { width: 46px; height: 46px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
  .hd-logo img { width: 100%; height: 100%; object-fit: contain; }
  .hd-info h1 { font-size: 22pt; font-weight: 800; color: #0f172a; letter-spacing: -.8px; margin: 0; line-height: 1.2; }
  .hd-period { display: inline-block; font-size: 7.5pt; font-weight: 600; color: #15803d; background: #dcfce7; padding: 2px 10px; border-radius: 20px; margin-top: 4px; letter-spacing: .2px; }
  .hd-r { text-align: right; font-size: 8pt; color: #94a3b8; display: flex; flex-direction: column; justify-content: flex-end; line-height: 1.6; }
  .hd-r .un { font-weight: 600; color: #475569; }

  /* ===== SUMMARY CARDS ===== */
  .sum { display: flex; gap: 16px; margin-bottom: 24px; page-break-inside: avoid; }
  .sum-c { flex: 1; border-radius: 14px; padding: 22px 16px 12px; position: relative; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,.05); border: 1px solid rgba(255,255,255,.5); }
  .sum-c .accent { position: absolute; top: 0; left: 16px; right: 16px; height: 3px; border-radius: 0 0 3px 3px; }
  .sum-c .si { font-size: 26pt; margin-bottom: 4px; line-height: 1.2; }
  .sum-c .sl { font-size: 6.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 6px; }
  .sum-c .sv { font-size: 20pt; font-weight: 800; letter-spacing: -.5px; line-height: 1.2; }
  .cmp-pill { display: inline-block; font-size: 6.5pt; font-weight: 700; padding: 2px 8px; border-radius: 12px; vertical-align: middle; margin-left: 6px; line-height: 1.5; }
  .cmp-up { color: #15803d; background: #dcfce7; }
  .cmp-dn { color: #b91c1c; background: #fee2e2; }
  .sg { background: linear-gradient(180deg, #f0fdf4, #dcfce7); } .sg .accent { background: #22C55E; } .sg .sv { color: #15803d; }
  .sr { background: linear-gradient(180deg, #fef2f2, #fee2e2); } .sr .accent { background: #ef4444; } .sr .sv { color: #b91c1c; }
  .sb { background: linear-gradient(180deg, #f0f9ff, #e0f2fe); } .sb .accent { background: #0ea5e9; } .sb .sv { color: #0284c7; }
  .sb .sv.neg { color: #b91c1c; }

  /* ===== SECTIONS ===== */
  .sec { margin-bottom: 24px; page-break-inside: avoid; }
  .sec-hd { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
  .sec-hd .sico { width: 28px; height: 28px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 13pt; color: #fff; flex-shrink: 0; }
  .sec-hd h2 { font-size: 12pt; font-weight: 700; color: #0f172a; margin: 0; letter-spacing: -.3px; }
  .sec-hd .sline { flex: 1; height: .5px; background: linear-gradient(90deg, #cbd5e1, transparent); }

  /* ===== CHARTS ===== */
  .chart-card { border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px; background: #fafafa; box-shadow: 0 1px 4px rgba(0,0,0,.03); height: 100%; }
  .chart-label { font-size: 9pt; font-weight: 700; color: #334155; margin-bottom: 10px; }
  .donut-card { padding-top: 24px; padding-bottom: 4px; }
  .donut-card .chart-label { font-size: 12pt; font-weight: 800; color: #0f172a; letter-spacing: -.3px; margin-bottom: 14px; padding: 0 4px; }
  .chart-wrap { text-align: center; }
  .chart-wrap img { max-width: 100%; height: auto; border-radius: 6px; }

  /* ===== TABLES (base) ===== */
  .twrap { border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background: #f1f5f9; }
  .twrap.sg { background: linear-gradient(180deg, #ecfdf5, #bbf7d0); }
  .twrap.sr { background: linear-gradient(180deg, #fef2f2, #fecaca); }
  table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
  table td { padding: 7px 12px; border-bottom: 1px solid #f1f5f9; }
  table tr:last-child td { border-bottom: none; }

  /* ===== TOP TRANSACTIONS ===== */
  .top-grid { display: flex; gap: 16px; }
  .top-col { flex: 1; min-width: 0; }
  .top-subhd { font-size: 8pt; font-weight: 700; color: #475569; margin-bottom: 8px; padding: 0 4px; text-transform: uppercase; letter-spacing: .8px; }
  .top-rank { width: 24px; font-size: 8pt; font-weight: 700; color: #94a3b8; text-align: center; }
  .top-date { font-size: 7pt; color: #94a3b8; width: 1%; white-space: nowrap; }
  .top-cat { font-size: 10pt; width: 1%; }
  .top-name { color: #1e293b; font-weight: 600; }
  .top-note { font-size: 7.5pt; color: #94a3b8; font-weight: 400; }
  .top-val { text-align: right; font-weight: 700; font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 9pt; white-space: nowrap; }
  .top-val.inc { color: #15803d; }
  .top-val.exp { color: #b91c1c; }
  .top-first td { background: #fdfbf7; }
  .top-first .top-rank { color: #f59e0b; font-size: 9pt; }
  .top-top3 .top-rank { color: #64748b; }

  /* ===== ACCOUNTS ===== */
  .acc-name { font-weight: 600; font-size: 10pt; }
  .acc-val { text-align: right; font-weight: 700; font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 9.5pt; }
  .acc-val.neg { color: #dc2626; }

  /* ===== CATEGORIES ===== */
  .cat-row td { padding: 10px 12px 4px; font-weight: 700; font-size: 10pt; border-bottom: none; color: #0f172a; }
  .cat-val { text-align: right; font-weight: 700; font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 10pt; }
  .cat-total td { padding: 10px 12px; font-weight: 800; font-size: 10.5pt; border-top: 2px solid #cbd5e1; border-bottom: none; color: #0f172a; }
  .sub-row td { padding: 2px 12px 2px 40px; color: #64748b; font-size: 8.5pt; border-bottom: 1px solid #f1f5f9; }
  .sub-val { text-align: right; font-weight: 500; font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 8.5pt; }

  /* ===== SAVINGS ===== */
  .sav-card { border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px; margin-bottom: 12px; page-break-inside: avoid; background: #fafafa; }
  .sav-hd { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
  .sav-hd .sav-icon { font-size: 20pt; }
  .sav-hd .sav-name { font-weight: 700; font-size: 11pt; color: #0f172a; }
  .sav-hd .sav-due { font-size: 7.5pt; color: #94a3b8; margin-left: auto; }
  .sav-bar { height: 18px; background: #e2e8f0; border-radius: 10px; overflow: hidden; margin: 6px 0 8px; }
  .sav-bar-fill { height: 100%; border-radius: 10px; background: linear-gradient(90deg, #ec4899, #f472b6); transition: none; }
  .sav-meta { display: flex; justify-content: space-between; align-items: center; font-size: 9pt; }
  .sav-meta .sav-amt { font-weight: 700; font-family: 'JetBrains Mono', 'Courier New', monospace; color: #0f172a; }
  .sav-meta .sav-pct { font-weight: 600; color: #475569; }
  .sav-badge { display: inline-block; font-size: 7pt; font-weight: 600; padding: 2px 8px; border-radius: 10px; }
  .sav-track { background: #eff6ff; color: #2563eb; }
  .sav-close { background: #fef3c7; color: #b45309; }
  .sav-done { background: #dcfce7; color: #15803d; }
  .sav-flex { background: #f1f5f9; color: #64748b; }

  /* ===== MONTHLY TABLE ===== */
  .mo-name { font-weight: 600; font-size: 9pt; color: #1e293b; }
  .mo-val { text-align: right; font-weight: 700; font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 9pt; }
  .mo-val.neg { color: #dc2626; }

  /* ===== PAGE BREAK ===== */
  .pb { page-break-before: always; }

  /* ===== WATERMARK ===== */
  .wm { position: fixed; top: 50%; left: 50%; transform: translate(-50%,-50%) rotate(-35deg); font-size: 60pt; font-weight: 900; color: rgba(0,0,0,.035); letter-spacing: 8px; white-space: nowrap; pointer-events: none; z-index: 0; text-align: center; width: 110%; }

  /* ===== NO DATA ===== */
  .no-data { color: #94a3b8; font-style: italic; font-size: 9.5pt; padding: 14px 0; text-align: center; }

  /* ===== FOOTER ===== */
  .ft { margin-top: 30px; padding-top: 14px; border-top: 1.5px solid #cbd5e1; display: flex; justify-content: space-between; align-items: center; font-size: 7pt; color: #94a3b8; }
  .ft strong { color: #22C55E; font-weight: 700; }
  .ft-l { text-align: left; }
  .ft-c { text-align: center; }
  .ft-r { font-family: 'JetBrains Mono', 'Courier New', monospace; }

  @media print {
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style></head>
<body>
<div class="page">
<div class="wm">CashFlowZ</div>

  <!-- ===== HEADER ===== -->
  <div class="hd">
    <div class="hd-l">
      <div class="hd-logo"><img src="${esc(reportLogoUrl)}" alt="CashFlowZ"></div>
      <div class="hd-info">
        <h1>Laporan Keuangan</h1>
        <span class="hd-period">${esc(period)}</span>
      </div>
    </div>
    <div class="hd-r">
      <span class="un">${esc(username)}</span>
      <span>Dicetak: ${today}</span>
    </div>
  </div>

  <!-- ===== RINGKASAN ===== -->
  <div class="sum">
    <div class="sum-c sg">
      <div class="accent"></div>
      <div class="si">📈</div>
      <div class="sl">Pemasukan</div>
      <div class="sv">${fmt(totalIncome)}${cmpInc != null ? `<span class="cmp-pill ${cmpInc >= 0 ? 'cmp-up' : 'cmp-dn'}">${cmpInc >= 0 ? '↗' : '↘'} ${Math.abs(cmpInc).toFixed(1)}%</span>` : ''}</div>
    </div>
    <div class="sum-c sr">
      <div class="accent"></div>
      <div class="si">📉</div>
      <div class="sl">Pengeluaran</div>
      <div class="sv">${fmt(totalExpense)}${cmpExp != null ? `<span class="cmp-pill ${cmpExp > 0 ? 'cmp-dn' : 'cmp-up'}">${cmpExp > 0 ? '↗' : '↘'} ${Math.abs(cmpExp).toFixed(1)}%</span>` : ''}</div>
    </div>
    <div class="sum-c sb">
      <div class="accent"></div>
      <div class="si">💰</div>
      <div class="sl">Saldo Bersih</div>
      <div class="sv${net < 0 ? ' neg' : ''}">${fmt(net)}${cmpNet != null ? `<span class="cmp-pill ${cmpNet >= 0 ? 'cmp-up' : 'cmp-dn'}">${cmpNet >= 0 ? '↗' : '↘'} ${Math.abs(cmpNet).toFixed(1)}%</span>` : ''}</div>
    </div>
  </div>

  <!-- ===== TRANSAKSI TERBESAR ===== -->
  ${hasTopIncome || hasTopExpense ? `<div class="sec">
    <div class="sec-hd"><div class="sico" style="background:linear-gradient(135deg,#f59e0b,#fbbf24);">🔥</div><h2>Transaksi Terbesar</h2><div class="sline"></div></div>
    <div class="twrap"><div class="top-grid">
      ${hasTopIncome ? `<div class="top-col"><div class="top-subhd">📈 Pemasukan</div><table><tbody>${topIncomeHtml}</tbody></table></div>` : ''}
      ${hasTopExpense ? `<div class="top-col"><div class="top-subhd">📉 Pengeluaran</div><table><tbody>${topExpenseHtml}</tbody></table></div>` : ''}
    </div></div>
  </div>` : ''}

  <!-- ===== GRAFIK ===== -->
  ${hasChart || hasDonut ? `<div class="sec">
    <div class="sec-hd"><div class="sico" style="background:linear-gradient(135deg,#059669,#22C55E);">📊</div><h2>Grafik</h2><div class="sline"></div></div>
    <div style="display:flex;gap:24px;align-items:stretch;">
      ${hasChart ? `<div style="flex:3;min-width:0;">
        <div class="chart-card dz-deco-host">
          ${ScrapDeco.deco("rptChart")}
          <div class="chart-label">📈 Arus Kas</div>
          <div class="chart-wrap"><img src="${chartImg}" alt="Grafik Cashflow"></div>
        </div>
      </div>` : ''}
      ${hasDonut ? `<div style="flex:1;min-width:0;">
        <div class="chart-card donut-card dz-deco-host">
          ${ScrapDeco.deco("rptDonut")}
          <div class="chart-label">🍩 Distribusi Pengeluaran</div>
          <div class="chart-wrap"><img src="${donutImg}" alt="Pengeluaran per Kategori"></div>
        </div>
      </div>` : ''}
    </div>
    ${hasMonthChart ? `<div class="chart-card dz-deco-host" style="margin-top:16px;">
      ${ScrapDeco.deco("rptMonth")}
      <div class="chart-label">📊 Perbandingan Bulanan</div>
      <div class="chart-wrap"><img src="${barChartImg}" alt="Perbandingan Bulanan"></div>
    </div>` : ''}
  </div>` : ''}

  <!-- ===== SALDO PER AKUN ===== -->
  <div class="sec">
    <div class="sec-hd"><div class="sico" style="background:linear-gradient(135deg,#6366f1,#818cf8);">🏦</div><h2>Saldo Per Akun</h2><div class="sline"></div></div>
    ${hasAccs ? `<div class="twrap"><table><tbody>${accRows}</tbody></table></div>` : '<p class="no-data">Belum ada akun.</p>'}
  </div>

  <!-- ===== KATEGORI PEMASUKAN ===== -->
  ${hasIncomeCats ? `<div class="sec">
    <div class="sec-hd"><div class="sico" style="background:linear-gradient(135deg,#22C55E,#6EE7B7);">📈</div><h2>Kategori Pemasukan</h2><div class="sline"></div></div>
    <div class="twrap sg"><table><tbody>${incomeCatsHtml}<tr class="cat-total"><td class="cat-name">Total Pemasukan</td><td class="cat-val">${fmt(totalIncome)}</td></tr></tbody></table></div>
  </div>` : ''}

  <!-- ===== KATEGORI PENGELUARAN ===== -->
  ${hasExpenseCats ? `<div class="sec">
    <div class="sec-hd"><div class="sico" style="background:linear-gradient(135deg,#ef4444,#fca5a5);">📉</div><h2>Kategori Pengeluaran</h2><div class="sline"></div></div>
    <div class="twrap sr"><table><tbody>${expenseCatsHtml}<tr class="cat-total"><td class="cat-name">Total Pengeluaran</td><td class="cat-val">${fmt(totalExpense)}</td></tr></tbody></table></div>
  </div>` : ''}

  <!-- ===== RINGKASAN TABUNGAN ===== -->
  ${hasSavings ? `<div class="sec pb">
    <div class="sec-hd"><div class="sico" style="background:linear-gradient(135deg,#ec4899,#f472b6);">🎯</div><h2>Ringkasan Tabungan</h2><div class="sline"></div></div>
    ${savData.map((s) => `
    <div class="sav-card dz-deco-host">
      ${ScrapDeco.deco("rptSavings")}
      <div class="sav-hd">
        <span class="sav-icon">${esc(s.icon || "🎯")}</span>
        <span class="sav-name">${esc(s.name)}</span>
        ${s.dueDate ? `<span class="sav-due">Target: ${esc(s.dueDate)}</span>` : ''}
        ${savStatus(s)}
      </div>
      <div class="sav-bar"><div class="sav-bar-fill" style="width:${s.pct}%"></div></div>
      <div class="sav-meta">
        <span class="sav-amt">${fmt(s.totalSaved)}${s.hasTarget ? ' / ' + fmt(s.targetAmount) : ''}</span>
        <span class="sav-pct">${s.hasTarget ? s.pct + '%' : 'Fleksibel'}</span>
      </div>
    </div>`).join('')}
  </div>` : ''}

  <!-- ===== FOOTER ===== -->
  <div class="ft">
    <span class="ft-l">Dicetak: ${today}</span>
    <span class="ft-c">Dibuat oleh <strong>CashFlowZ</strong></span>
    <span class="ft-r">v1.6</span>
  </div>

</div>
</body></html>`;

    if (!w || w.closed) { Toast.error("Pop-up ditutup. Coba lagi."); return; }
    w.document.write(pageHtml);
    w.document.close();
    w.focus();
    setTimeout(() => { w.print(); }, 400);
  }

  return { openAccountManager, openCategoryManager, openSavingsModal, openExportModal };
})();

