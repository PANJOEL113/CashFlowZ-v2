const ProfileView = (function () {
  let _activeConnUnsub = null;

  function cleanupConnListener() {
    if (_activeConnUnsub) {
      _activeConnUnsub();
      _activeConnUnsub = null;
    }
  }

  function formatRupiahSpaced(amount) {
    const n = Math.round(Number(amount) || 0);
    const sign = n < 0 ? "-" : "";
    return sign + "Rp " + Math.abs(n).toLocaleString("id-ID");
  }

  function render(root, session) {
    cleanupConnListener();
    if (window.innerWidth <= 900 && window.ProfileDrawer) {
      Router.navigate("dashboard");
      setTimeout(() => window.ProfileDrawer.open(), 60);
      return;
    }
    const username = session.username;
    root.innerHTML = `
      <div class="cfp-page">
        <header class="cfd-header">
          <div>
            <p class="cfd-eyebrow">
              <span class="cfd-eyebrow-brand">CFLOWZ</span> · <span id="cfpTxCountEyebrow">0 CATATAN TERSIMPAN</span>
            </p>
            <h1 class="cfd-greeting" style="font-size:28px;line-height:32px;">Profil &amp; <em style="font-style:italic;color:var(--cf-accent-em);">Pengaturan.</em></h1>
          </div>
        </header>
        <div id="profileContent" style="display:flex;flex-direction:column;gap:14px;">
          <div class="cfp-strip" style="justify-content:center;color:var(--cf-muted);font-size:13px;">Memuat profil...</div>
        </div>
      </div>`;

    Promise.all([
      DataStore.getProfile(username),
      DataStore.getSettings(username),
      DataStore.getAccounts(username),
      DataStore.getTransactions(username),
      DataStore.getSavingsTargets(username),
      DataStore.getCategories(username),
    ])
      .then(([profile, settings, accounts, transactions, savings, categories]) => {
        const content = document.getElementById("profileContent");
        if (!content) return;
        const txList = transactions || [];
        const accList = accounts || [];
        const savList = savings || [];
        const catsObj = categories || { income: [], expense: [] };
        const eyebrowEl = document.getElementById("cfpTxCountEyebrow");
        if (eyebrowEl) eyebrowEl.textContent = `${txList.length} CATATAN TERSIMPAN`;
        content.innerHTML = buildDesktopProfileHTML(profile || {}, settings || {}, accList, txList, savList, catsObj);
        wireDesktop(content, username, settings || {});
      })
      .catch((err) => {
        console.error("[ProfileView] render error:", err);
        Toast.error("Gagal memuat data profil.");
      });
  }

  function buildDesktopProfileHTML(profile, settings, accounts, transactions, savings, categories) {
    const name = profile.name || "User";
    const email = profile.email || "";
    const avatarInner = profile.photo
      ? `<img src="${escapeHtml(profile.photo)}" alt="${escapeHtml(name)}">`
      : escapeHtml(name.charAt(0).toUpperCase());

    const wealth = DataStore.computeTotalWealth(transactions, accounts, savings);
    const allCats = [...(categories.expense || []), ...(categories.income || [])];
    const chipTints = ["var(--cf-blush)", "var(--cf-butter)", "var(--cf-lavender)", "var(--cf-sage-bg)"];
    const isDark = (settings.theme || document.documentElement.getAttribute("data-theme")) === "dark";

    const walletsHtml = accounts.length === 0
      ? `<p style="padding:12px 0;margin:0;font-size:12.5px;color:var(--cf-muted);">Belum ada dompet. Klik Tambah untuk membuat.</p>`
      : accounts.map((a) => {
          const bal = DataStore.computeAccountBalance(transactions, a);
          return `
            <div class="cfp-wallet-row">
              <span style="font-weight:600;font-size:13.5px;display:inline-flex;align-items:center;gap:10px;color:var(--cf-ink);">
                <span style="width:24px;height:24px;border-radius:6px;background:var(--cf-bg);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${accountLogoMarkup(a, 18)}</span>
                <span>${escapeHtml(a.name)}</span>
              </span>
              <span style="font-family:var(--cf-font-display);font-weight:600;font-size:15px;font-variant-numeric:tabular-nums;color:${bal === 0 ? "var(--cf-muted)" : "var(--cf-ink)"};">${formatRupiahSpaced(bal)}</span>
            </div>`;
        }).join("");

    const savingsHtml = savings.length === 0
      ? `<p style="padding:12px 0;margin:0;font-size:12.5px;color:var(--cf-muted);">Belum ada target tabungan. Klik Tambah untuk membuat.</p>`
      : savings.map((s) => {
          const saved = Math.max(0, DataStore.computeSavingsBalance(transactions, s));
          const nom = Number(s.targetAmount);
          const desc = s.note
            ? escapeHtml(s.note)
            : (nom > 0 ? `Target ${formatRupiahSpaced(nom)}` : "Celengan bebas tanpa nominal target");
          return `
            <div class="cfp-savings-item">
              <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                <span style="display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                  ${(!s.icon || s.icon === "🐷" || s.icon === "🐸") ? gamaChanSvg(22) : `<span style="font-size:18px;" aria-hidden="true">${escapeHtml(s.icon)}</span>`}
                </span>
                <div style="min-width:0;">
                  <p style="margin:0;font-weight:700;font-size:13.5px;color:var(--cf-ink);">${escapeHtml(s.name)}</p>
                  <p style="margin:0;font-size:11.5px;color:var(--cf-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${desc}</p>
                </div>
              </div>
              <span style="font-family:var(--cf-font-display);font-weight:600;font-size:16px;font-variant-numeric:tabular-nums;color:var(--cf-ink);flex-shrink:0;">${formatRupiahSpaced(saved)}</span>
            </div>`;
        }).join("");

    const catsHtml = allCats.length === 0
      ? `<p style="margin:0;font-size:12.5px;color:var(--cf-muted);">Belum ada kategori.</p>`
      : allCats.map((c, idx) => `
          <span class="cfp-cat-chip" style="background:${chipTints[idx % chipTints.length]};">
            <span aria-hidden="true">${escapeHtml(c.emoji || "🏷️")}</span>
            <span>${escapeHtml(c.name)}</span>
          </span>`).join("");

    return `
      <!-- Top Slim Profile Strip -->
      <section aria-label="Ringkasan profil" class="cfp-strip">
        <div class="cfp-strip-left">
          <div id="strip-profile-avatar" class="cfp-avatar">${avatarInner}</div>
          <div style="min-width:0;">
            <h2 id="strip-profile-name" class="cfp-strip-name">${escapeHtml(name)}</h2>
            <p class="cfp-strip-email">${escapeHtml(email || "—")}</p>
          </div>
        </div>

        <div class="cfp-strip-right">
          <div class="cfp-strip-stats">
            <div class="cfp-strip-stat">
              <p class="cfd-mono-xs" style="margin:0;font-size:9.5px;">CATATAN</p>
              <p class="cfp-strip-stat-val">${transactions.length}</p>
            </div>
            <div class="cfp-strip-stat">
              <p class="cfd-mono-xs" style="margin:0;font-size:9.5px;">DOMPET</p>
              <p class="cfp-strip-stat-val">${accounts.length}</p>
            </div>
            <div class="cfp-strip-stat">
              <p class="cfd-mono-xs" style="margin:0;font-size:9.5px;">TABUNGAN</p>
              <p class="cfp-strip-stat-val">${savings.length}</p>
            </div>
          </div>

          <button id="editProfileBtn" type="button" class="cfp-edit-btn">
            <span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">edit</span>
            <span>Edit profil</span>
          </button>
        </div>
      </section>

      <!-- Two-Column Grid -->
      <div class="cfp-grid">
        <!-- Left Column: Dompet, then Tabungan -->
        <div class="cfp-col-6">
          <section class="cfp-card">
            <div class="cfp-card-head">
              <div>
                <h2 class="cfp-card-title">Kantong <em>Dompet.</em></h2>
                <span class="cfd-mono-xs" style="font-size:9.5px;display:block;margin-top:3px;">${accounts.length} AKUN AKTIF</span>
              </div>
              <div style="display:flex;align-items:center;gap:12px;flex-shrink:0;">
                <span style="font-family:var(--cf-font-display);font-weight:600;font-size:18px;font-variant-numeric:tabular-nums;color:var(--cf-ink);">${formatRupiahSpaced(wealth.dompet)}</span>
                <button type="button" data-action="manage-account" class="cfp-add-btn">
                  <span class="cfp-add-ico"><span class="material-symbols-outlined" style="font-size:13px;" aria-hidden="true">add</span></span>
                  <span>Tambah</span>
                </button>
              </div>
            </div>
            <div class="cfp-wallet-list">${walletsHtml}</div>
          </section>

          <section class="cfp-card">
            <div class="cfp-card-head" style="border-bottom:none;padding-bottom:0;">
              <div>
                <h2 class="cfp-card-title">Wishlist <em>Tabungan.</em></h2>
                <span class="cfd-mono-xs" style="font-size:9.5px;display:block;margin-top:3px;">${savings.length} CELENGAN AKTIF</span>
              </div>
              <button type="button" data-action="savings" class="cfp-add-btn">
                <span class="cfp-add-ico"><span class="material-symbols-outlined" style="font-size:13px;" aria-hidden="true">add</span></span>
                <span>Tambah</span>
              </button>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">${savingsHtml}</div>
          </section>
        </div>

        <!-- Right Column: Kategori, Export Data, Mode Gelap & Keluar -->
        <div class="cfp-col-6">
          <section class="cfp-card">
            <div class="cfp-card-head">
              <div>
                <h2 class="cfp-card-title">Daftar <em>Kategori.</em></h2>
                <span class="cfd-mono-xs" style="font-size:9.5px;display:block;margin-top:3px;">${allCats.length} KATEGORI AKTIF</span>
              </div>
              <button type="button" data-action="manage-category" class="cfp-add-btn">
                <span class="cfp-add-ico"><span class="material-symbols-outlined" style="font-size:13px;" aria-hidden="true">add</span></span>
                <span>Tambah</span>
              </button>
            </div>
            <div class="cfp-cat-chips">${catsHtml}</div>
          </section>

          <button type="button" data-action="export" class="cfp-export-card">
            <div style="display:flex;flex-direction:column;gap:4px;min-width:0;z-index:2;padding-right:8px;">
              <span class="cfd-mono-xs" style="font-size:9.5px;">ARSIP &amp; LAPORAN</span>
              <span style="font-family:var(--cf-font-display);font-weight:600;font-size:24px;line-height:28px;letter-spacing:-0.01em;color:var(--cf-ink);">Export <em style="font-style:italic;color:var(--cf-accent-em);">data.</em></span>
              <span style="font-size:12.5px;line-height:17px;color:var(--cf-muted);">Unduh catatanmu kapan saja</span>
            </div>

            <div style="position:relative;width:104px;height:94px;flex-shrink:0;display:flex;align-items:center;justify-content:center;">
              <svg viewBox="0 0 104 98" style="width:100%;height:100%;overflow:visible;" fill="none" aria-hidden="true">
                <circle cx="52" cy="48" r="36" stroke="#E07A50" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.65"></circle>
                <g transform="rotate(-11 46 48)">
                  <rect x="26" y="18" width="40" height="52" rx="6" fill="#FCF7EC" stroke="#D4C7AE" stroke-width="1.5"></rect>
                  <line x1="34" y1="30" x2="56" y2="30" stroke="#E8DFCB" stroke-width="2" stroke-linecap="round"></line>
                  <line x1="34" y1="38" x2="50" y2="38" stroke="#E8DFCB" stroke-width="2" stroke-linecap="round"></line>
                </g>
                <g transform="rotate(7 54 48)">
                  <rect x="34" y="20" width="42" height="54" rx="6" fill="#FCF7EC" stroke="#1F201D" stroke-width="1.5"></rect>
                  <circle cx="48" cy="42" r="1.8" fill="#1F201D"></circle>
                  <circle cx="62" cy="42" r="1.8" fill="#1F201D"></circle>
                  <path d="M49 50 C52 54, 58 54, 61 50" stroke="#1F201D" stroke-width="1.6" stroke-linecap="round" fill="none"></path>
                  <line x1="42" y1="62" x2="68" y2="62" stroke="#E8DFCB" stroke-width="2" stroke-linecap="round"></line>
                </g>
              </svg>
              <span class="cfp-export-arrow">
                <span class="material-symbols-outlined" style="font-size:17px;" aria-hidden="true">arrow_forward</span>
              </span>
            </div>
          </button>

          <footer class="cfp-footer-bar">
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="width:32px;height:32px;border-radius:10px;background:var(--cf-lavender);color:var(--cf-ink);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                <span class="material-symbols-outlined" style="font-size:17px;" aria-hidden="true">dark_mode</span>
              </span>
              <span style="font-weight:600;font-size:13.5px;color:var(--cf-ink);">Mode gelap</span>
              <div class="cfp-theme-pill" role="group" aria-label="Pilihan mode tampilan">
                <button id="cfpThemeLightBtn" type="button" aria-pressed="${!isDark}" aria-label="Mode terang" class="cfp-theme-btn ${!isDark ? "is-active" : ""}">
                  <span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">light_mode</span>
                </button>
                <button id="cfpThemeDarkBtn" type="button" aria-pressed="${isDark}" aria-label="Mode gelap" class="cfp-theme-btn ${isDark ? "is-active" : ""}">
                  <span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">dark_mode</span>
                </button>
              </div>
            </div>

            <button type="button" data-action="logout" class="cfp-logout-btn">
              <span class="material-symbols-outlined" style="font-size:17px;" aria-hidden="true">logout</span>
              <span>Keluar</span>
            </button>
          </footer>
        </div>
      </div>`;
  }

  function wireDesktop(container, username) {
    const editBtn = container.querySelector("#editProfileBtn");
    if (editBtn) {
      editBtn.addEventListener("click", () => ProfileMenu.openEditProfileModal(username));
    }

    const lightBtn = container.querySelector("#cfpThemeLightBtn");
    const darkBtn = container.querySelector("#cfpThemeDarkBtn");
    function setTheme(nextTheme) {
      applyTheme(nextTheme);
      if (lightBtn) {
        lightBtn.classList.toggle("is-active", nextTheme === "light");
        lightBtn.setAttribute("aria-pressed", String(nextTheme === "light"));
      }
      if (darkBtn) {
        darkBtn.classList.toggle("is-active", nextTheme === "dark");
        darkBtn.setAttribute("aria-pressed", String(nextTheme === "dark"));
      }
      DataStore.saveSettings(username, { theme: nextTheme }).catch((err) => {
        console.error("[ProfileView] save theme error:", err);
      });
    }
    if (lightBtn) lightBtn.addEventListener("click", () => setTheme("light"));
    if (darkBtn) darkBtn.addEventListener("click", () => setTheme("dark"));

    ["manage-account", "manage-category", "savings", "export", "logout"].forEach((action) => {
      const el = container.querySelector(`[data-action="${action}"]`);
      if (!el) return;
      if (action === "logout") {
        el.addEventListener("click", () => {
          Modal.confirmDialog({
            title: "Keluar dari akun ini?",
            message: "Kamu bisa masuk kembali kapan saja.",
            confirmLabel: "Keluar",
            onConfirm: doLogout,
          });
        });
      } else {
        el.addEventListener("click", () => openMenuAction(action, username));
      }
    });
  }

  function plural(n, word) {
    return `${n} ${word}`;
  }

  function buildProfileHTML(profile, settings, counts) {
    const status = ConnectionStatus.getStatus();
    const pending = ConnectionStatus.getPendingCount();
    const name = profile.name || "User";
    const accCount = counts.accounts;
    const txCount = counts.transactions;
    const wishCount = counts.savings;
    const avatarInner = profile.photo
      ? `<img class="pp-avatar" src="${escapeHtml(profile.photo)}" alt="${escapeHtml(name)}">`
      : `<span class="pp-avatar-fallback">${escapeHtml(name.charAt(0).toUpperCase())}</span>`;
    return `
      <div class="prf-id">
        <div class="prf-id-left">
          <span class="prf-avatar-wrap">
            <button type="button" id="ppAvatarBtn" class="prf-avatar-btn" title="Ganti foto profil">${avatarInner}</button>
            <i class="prf-avatar-dot" data-status="${status}" aria-hidden="true"></i>
          </span>
          <div class="prf-id-text">
            <div class="prf-id-name-row">
              <h2 class="prf-id-name">${escapeHtml(name)}</h2>
              <span class="prf-chip-status" data-status="${status}"><i></i>${statusLabel(status, pending)}</span>
            </div>
            <p class="prf-email">${escapeHtml(profile.email || "")}</p>
          </div>
        </div>
        <div class="prf-id-right">
          <div class="prf-stats">
            <div class="prf-stat"><span>Kantong</span><b>${plural(accCount, "Akun")}</b></div>
            <div class="prf-stat"><span>Transaksi</span><b>${plural(txCount, "Catatan")}</b></div>
          </div>
          <button type="button" class="doodle-btn prf-cta" id="editProfileBtn"><i data-lucide="pencil"></i> Edit Profil</button>
        </div>
      </div>
      <div class="pp-photo-actions" id="ppPhotoActions">
        <button type="button" class="btn btn-sm" data-action="photo">Ganti Foto</button>
        <button type="button" class="btn btn-sm btn-outline" data-action="clear-photo">Hapus</button>
      </div>

      <div class="prf-grid">
        <div class="prf-col">
          <div class="prf-block">
            <h3 class="prf-col-title">Menu Profil</h3>
            <div class="prf-menu">
            <button type="button" class="prf-item" data-action="manage-account">
              <span class="prf-item-left">
                <span class="prf-ico mint"><i data-lucide="wallet-cards"></i></span>
                <span class="prf-item-text">
                  <b>Dompet</b>
                  <small>Kelola ${accCount} akun kas, e-wallet, &amp; rekening bank</small>
                </span>
              </span>
              <span class="prf-item-right">
                <span class="prf-badge">${accCount} Terhubung</span>
                <i data-lucide="chevron-right"></i>
              </span>
            </button>
            <button type="button" class="prf-item" data-action="manage-category">
              <span class="prf-item-left">
                <span class="prf-ico amber"><i data-lucide="tags"></i></span>
                <span class="prf-item-text">
                  <b>Kategori</b>
                  <small>Atur pos pemasukan, pengeluaran &amp; stiker ikon</small>
                </span>
              </span>
              <span class="prf-item-right"><i data-lucide="chevron-right"></i></span>
            </button>
            <button type="button" class="prf-item" data-action="savings">
              <span class="prf-item-left">
                <span class="prf-ico pink"><i data-lucide="piggy-bank"></i></span>
                <span class="prf-item-text">
                  <b>Tabungan</b>
                  <small>Wishlist impian, target celengan, &amp; saving</small>
                </span>
              </span>
              <span class="prf-item-right">
                <span class="prf-badge ok">${plural(wishCount, "Wishlist")}</span>
                <i data-lucide="chevron-right"></i>
              </span>
            </button>
            </div>
          </div>
        </div>

        <div class="prf-col">
          <div class="prf-block">
            <h3 class="prf-col-title">Preferensi</h3>
            <div class="prf-menu">
              <div class="prf-item is-static">
                <span class="prf-item-left">
                  <span class="prf-ico indigo"><i data-lucide="moon"></i></span>
                  <span class="prf-item-text">
                    <b>Dark Mode</b>
                    <small>Beralih ke mode malam scrapbook</small>
                  </span>
                </span>
                <label class="switch"><input type="checkbox" id="ppDarkSwitch" ${settings.theme === "dark" ? "checked" : ""}><span class="slider"></span></label>
              </div>
              <button type="button" class="prf-item" data-action="export">
                <span class="prf-item-left">
                  <span class="prf-ico orange"><i data-lucide="download"></i></span>
                  <span class="prf-item-text">
                    <b>Ekspor Data</b>
                    <small>Unduh format CSV / Excel / PDF</small>
                  </span>
                </span>
                <span class="prf-item-right"><i data-lucide="chevron-right"></i></span>
              </button>
            </div>
          </div>

          <div class="prf-danger">
            <button type="button" class="prf-logout" data-action="logout">
              <span class="prf-ico red"><i data-lucide="log-out"></i></span>
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>
      <input type="file" id="ppPhotoInput" accept="image/*" style="display:none;">
    `;
  }

  function statusLabel(status, pending) {
    if (status === "pending" && pending > 0) return `${pending} pending`;
    const map = { online: "Online", offline: "Offline", syncing: "Syncing...", pending: "Pending Sync" };
    return map[status] || "Online";
  }

  function wire(container, username) {
    const photoInput = container.querySelector("#ppPhotoInput");
    const photoActions = container.querySelector("#ppPhotoActions");
    const avatarBtn = container.querySelector("#ppAvatarBtn");
    const darkSwitch = container.querySelector("#ppDarkSwitch");

    if (!photoInput || !photoActions) {
      console.warn("[ProfileView] photoInput/photoActions tidak ditemukan di DOM");
      return;
    }

    const editBtn = container.querySelector("#editProfileBtn");
    if (editBtn) {
      editBtn.addEventListener("click", () => ProfileMenu.openEditProfileModal(username));
    }

    if (avatarBtn) {
      avatarBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        photoActions.classList.toggle("show");
      });
    }

    if (darkSwitch) darkSwitch.addEventListener("change", () => toggleTheme(username));

    const photoBtn = container.querySelector('[data-action="photo"]');
    if (photoBtn) {
      photoBtn.addEventListener("click", () => photoInput.click());
    }

    const clearBtn = container.querySelector('[data-action="clear-photo"]');
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        const session = currentSession;
        DataStore.saveProfile(username, { photo: null })
          .then(() => {
            Toast.success("Foto profil dihapus.");
            if (session) render(document.getElementById("viewRoot"), session);
          })
          .catch((err) => {
            console.error("[ProfileView] clear photo error:", err);
            Toast.error("Gagal menghapus foto. Coba lagi.");
          });
      });
    }

    photoInput.addEventListener("change", handlePhotoChange);

    async function handlePhotoChange(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      try {
        if (!file.type || !file.type.startsWith("image/")) {
          Toast.error("File harus berupa gambar (JPG/PNG/dll).");
          photoInput.value = "";
          return;
        }

        const img = await readImageFromFile(file);
        const displayUrl = img.src;
        const cropArea = await showCropModal(displayUrl, img);
        if (!cropArea) {
          photoInput.value = "";
          return;
        }

        console.log("[ProfileView] crop area:", cropArea);
        const resultDataUrl = await cropFromOriginal(img, cropArea, 300);

        console.log("[ProfileView] result size:", Math.round(resultDataUrl.length / 1024), "KB");

        await DataStore.saveProfile(username, { photo: resultDataUrl });
        Toast.success("Foto profil berhasil diperbarui.");
        photoInput.value = "";
        updateAvatarDisplay(resultDataUrl);
      } catch (err) {
        console.error("[ProfileView] upload error:", err);
        const msg = (err && err.message) || "Gagal mengunggah foto. Coba lagi.";
        Toast.error(msg);
        photoInput.value = "";
      }
    }

    const menuActions = [
      "manage-account", "manage-category", "savings", "export", "logout",
    ];
    menuActions.forEach((action) => {
      const el = container.querySelector(`[data-action="${action}"]`);
      if (!el) return;
      if (action === "logout") {
        el.addEventListener("click", () => {
          Modal.confirmDialog({
            title: "Keluar dari akun ini?",
            message: "Kamu bisa masuk kembali kapan saja.",
            confirmLabel: "Keluar",
            onConfirm: doLogout,
          });
        });
      } else {
        el.addEventListener("click", () => openMenuAction(action, username));
      }
    });

    cleanupConnListener();
    _activeConnUnsub = ConnectionStatus.onChange((_status, _pending) => {
      // Pakai status turunan (syncing/pending ikut dihitung) agar sama dengan render awal.
      const status = ConnectionStatus.getStatus();
      const pending = ConnectionStatus.getPendingCount();
      const chip = container.querySelector(".prf-chip-status");
      if (chip) {
        chip.setAttribute("data-status", status);
        chip.innerHTML = `<i></i>${escapeHtml(statusLabel(status, pending))}`;
      }
      const dot = container.querySelector(".prf-avatar-dot");
      if (dot) dot.setAttribute("data-status", status);
      refreshIcons();
    });

    window.removeEventListener("profileViewCleanup", cleanupConnListener);
    window.addEventListener("profileViewCleanup", cleanupConnListener, { once: true });
  }

  function showCropModal(dataUrl, img) {
    return new Promise((resolve) => {
      const VW = 280;
      const VH = 280;
      const CS = Math.round(VW * 0.55);

      const scale = Math.min(VW / img.naturalWidth, VH / img.naturalHeight);
      const dispW = Math.round(img.naturalWidth * scale);
      const dispH = Math.round(img.naturalHeight * scale);
      const imgOffX = Math.round((VW - dispW) / 2);
      const imgOffY = Math.round((VH - dispH) / 2);
      const imgRight = imgOffX + dispW;
      const imgBottom = imgOffY + dispH;

      let cx = Math.round((VW - CS) / 2);
      let cy = Math.round((VH - CS) / 2);

      function constrain(x, y) {
        return {
          x: Math.max(imgOffX, Math.min(imgRight - CS, x)),
          y: Math.max(imgOffY, Math.min(imgBottom - CS, y)),
        };
      }

      const html = `
        <div class="modal-head"><h3>Atur Foto Profil</h3></div>
        <div class="modal-body" style="text-align:center;">
          <div style="position:relative;width:${VW}px;height:${VH}px;margin:0 auto;overflow:hidden;border-radius:8px;background:#111;">
            <img src="${dataUrl}" style="position:absolute;top:0;left:0;width:100%;height:100%;object-fit:contain;pointer-events:none;">
            <div id="ppCropWindow" style="position:absolute;width:${CS}px;height:${CS}px;border:2px solid #fff;border-radius:50%;cursor:grab;top:${cy}px;left:${cx}px;box-shadow:0 0 0 9999px rgba(0,0,0,0.55);touch-action:none;"></div>
          </div>
          <p style="margin-top:8px;font-size:12px;color:var(--text-muted);">Seret lingkaran untuk memilih area foto</p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-outline" id="ppCropCancel">Batal</button>
          <button class="btn btn-primary" id="ppCropSave">Simpan</button>
        </div>`;
      Modal.open(html, { small: true });

      const win = document.getElementById("ppCropWindow");
      if (win) setupDrag(win, constrain, (x, y) => { cx = x; cy = y; });

      document.getElementById("ppCropCancel").onclick = () => Modal.close(() => resolve(null));
      document.getElementById("ppCropSave").onclick = () => {
        const natCropX = (cx - imgOffX) / scale;
        const natCropY = (cy - imgOffY) / scale;
        const natCropSize = CS / scale;
        Modal.close(() => resolve({ x: natCropX, y: natCropY, size: natCropSize }));
      };
    });
  }

  function setupDrag(el, constrainFn, onMove) {
    let dragging = false;
    let startX, startY, startLeft, startTop;

    function pointerDown(e) {
      dragging = true;
      const rect = el.getBoundingClientRect();
      startLeft = el.offsetLeft;
      startTop = el.offsetTop;
      if (e.type.startsWith("touch")) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        document.addEventListener("touchmove", pointerMove, { passive: false });
        document.addEventListener("touchend", pointerUp);
      } else {
        startX = e.clientX;
        startY = e.clientY;
        document.addEventListener("mousemove", pointerMove);
        document.addEventListener("mouseup", pointerUp);
        e.preventDefault();
      }
    }

    function pointerMove(e) {
      if (!dragging) return;
      const clientX = e.type.startsWith("touch") ? e.touches[0].clientX : e.clientX;
      const clientY = e.type.startsWith("touch") ? e.touches[0].clientY : e.clientY;
      const dx = clientX - startX;
      const dy = clientY - startY;
      const pos = constrainFn(startLeft + dx, startTop + dy);
      el.style.left = pos.x + "px";
      el.style.top = pos.y + "px";
      if (e.type.startsWith("touch")) e.preventDefault();
    }

    function pointerUp() {
      if (!dragging) return;
      dragging = false;
      const left = parseInt(el.style.left, 10);
      const top = parseInt(el.style.top, 10);
      if (!isNaN(left) && !isNaN(top) && onMove) onMove(left, top);
      document.removeEventListener("mousemove", pointerMove);
      document.removeEventListener("mouseup", pointerUp);
      document.removeEventListener("touchmove", pointerMove);
      document.removeEventListener("touchend", pointerUp);
    }

    el.addEventListener("mousedown", pointerDown);
    el.addEventListener("touchstart", pointerDown, { passive: true });
  }

  function cropFromOriginal(img, cropArea, outputSize) {
    return new Promise((resolve, reject) => {
      try {
        const srcX = cropArea.x;
        const srcY = cropArea.y;
        const srcSize = cropArea.size;

        const canvas = document.createElement("canvas");
        canvas.width = outputSize;
        canvas.height = outputSize;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, srcX, srcY, srcSize, srcSize, 0, 0, outputSize, outputSize);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      } catch (err) {
        reject(new Error("Gagal memproses foto. Coba lagi."));
      }
    });
  }

  function updateAvatarDisplay(dataUrl) {
    const avatarBtn = document.getElementById("ppAvatarBtn");
    if (avatarBtn) {
      avatarBtn.innerHTML = `<img class="pp-avatar" src="${dataUrl}" alt="avatar">`;
    }
    const photoActions = document.getElementById("ppPhotoActions");
    if (photoActions) photoActions.classList.remove("show");
  }

  function openMenuAction(action, username) {
    switch (action) {
      case "manage-account": SettingView.openAccountManager(username); break;
      case "manage-category": SettingView.openCategoryManager(username); break;
      case "savings": SettingView.openSavingsModal(username); break;
      case "export": SettingView.openExportModal(username); break;
    }
  }

  return { render };
})();
