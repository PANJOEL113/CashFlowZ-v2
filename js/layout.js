const Layout = (function () {
  const NAV_ITEMS = [
    { key: "dashboard", label: "Dashboard", icon: "layout-dashboard" },
    { key: "transaction", label: "Transaksi", icon: "arrow-left-right" },
    { key: "insight", label: "Insight", icon: "pie-chart" },
    { key: "profile", label: "Profil", icon: "user" },
  ];
  const MOBILE_PILL_LEFT = {
    dashboard: "7px",
    transaction: "calc(25% + 7px)",
    insight: "calc(75% + 7px)",
  };
  let _navResizeObserver = null;

  function renderChrome(session) {
    return DataStore.getProfile(session.username).then((profile) => {
      renderSidebar(profile);
      renderBottomNav();
      wireProfileTriggers(session.username);
      setActive(currentTopKey());
      refreshIcons();
    }).catch((err) => {
      console.error("[Layout] renderChrome error:", err);
      Toast.error("Gagal memuat data profil.");
    });
  }

  function currentTopKey() {
    const path = Router.parseHash().path;
    return path.startsWith("insight") && path !== "profile" ? "insight" : (path === "profile" ? "profile" : path);
  }

  function setActive(activeKey) {
    document.querySelectorAll(".nav-item").forEach((el) => el.classList.toggle("active", el.dataset.key === activeKey));
    document.querySelectorAll(".cf-item[data-key]").forEach((el) => {
      const isCurrent = el.dataset.key === activeKey;
      el.classList.toggle("active", isCurrent);
      if (isCurrent) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });
    const pill = document.getElementById("cfNavPill");
    if (pill) {
      if (MOBILE_PILL_LEFT[activeKey]) {
        pill.style.display = "";
        pill.style.left = MOBILE_PILL_LEFT[activeKey];
      } else {
        pill.style.display = "none";
      }
    }
  }

  function renderSidebar(profile) {
    const root = document.getElementById("sidebar");
    const navHtml = NAV_ITEMS.map((item) => `
      <a class="nav-item" href="#/${item.key}" data-key="${item.key}">
        <i data-lucide="${item.icon}"></i><span>${item.label}</span>
      </a>`).join("");
    root.innerHTML = `
      <div class="sidebar-rings" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="sidebar-brand">
        <img src="asset/logo/wordmark.png" alt="CashFlowZ" style="width:100%;max-width:220px;height:auto;">
      </div>
      <nav class="sidebar-nav">${navHtml}</nav>
      <button class="sidebar-profile" id="sidebarProfileTrigger" type="button">
        ${profile.photo ? `<img class="avatar" src="${profile.photo}" alt="avatar">` : `<div class="avatar">${escapeHtml((profile.name || "U").charAt(0).toUpperCase())}</div>`}
        <div class="profile-meta">
          <div class="profile-name">${escapeHtml(profile.name)}</div>
          <div class="profile-status"><i></i><span>${navigator.onLine ? "Aktif" : "Offline"}</span></div>
        </div>
      </button>`;
  }

  function renderBottomNav() {
    const root = document.getElementById("bottomNav");
    if (!root) return;
    root.hidden = false;
    root.className = "bottom-nav cf-nav";
    root.setAttribute("aria-label", "Navigasi utama");
    root.innerHTML = `
      <svg class="cf-bg" aria-hidden="true"><path></path></svg>
      <span class="cf-pill" id="cfNavPill" style="left:7px;"></span>
      <div class="cf-items">
        <a class="cf-item" href="#/dashboard" data-key="dashboard">
          <span class="material-symbols-outlined" aria-hidden="true">grid_view</span>Beranda
        </a>
        <a class="cf-item" href="#/transaction" data-key="transaction">
          <span class="material-symbols-outlined" aria-hidden="true">swap_horiz</span>Transaksi
        </a>
        <span></span>
        <a class="cf-item" href="#/insight" data-key="insight">
          <span class="material-symbols-outlined" aria-hidden="true">pie_chart</span>Evaluasi
        </a>
      </div>
      <button class="cf-add" id="bnFabBtn" type="button" aria-label="Catat transaksi">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" stroke="#fff" stroke-width="2.75" stroke-linecap="round"></path></svg>
      </button>`;

    const path = root.querySelector(".cf-bg path");
    function drawNotch() {
      if (!path) return;
      const w = root.clientWidth, h = root.clientHeight;
      if (!w || !h) return;
      const cx = w * 0.625, cy = 10, R = 29, f = 10, c = h / 2;
      const dx = Math.sqrt((R + f) ** 2 - (f - cy) ** 2);
      const tx = cx - dx + dx * f / (R + f);
      const ty = f + (cy - f) * f / (R + f);
      path.setAttribute("d", `M${c},0 H${cx - dx} A${f},${f} 0 0 1 ${tx},${ty}
        A${R},${R} 0 0 0 ${2 * cx - tx},${ty} A${f},${f} 0 0 1 ${cx + dx},0
        H${w - c} A${c},${c} 0 0 1 ${w},${c} V${h - c} A${c},${c} 0 0 1 ${w - c},${h}
        H${c} A${c},${c} 0 0 1 0,${h - c} V${c} A${c},${c} 0 0 1 ${c},0 Z`);
    }
    if (_navResizeObserver) _navResizeObserver.disconnect();
    if (typeof ResizeObserver !== "undefined") {
      _navResizeObserver = new ResizeObserver(drawNotch);
      _navResizeObserver.observe(root);
    }
    drawNotch();

    // Ketuk + di mobile membuka bottom sheet "Mau catat apa?" dulu.
    const fabBtn = document.getElementById("bnFabBtn");
    if (fabBtn) {
      fabBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (window.innerWidth <= 900 && window.QuickPickSheet) {
          window.QuickPickSheet.open();
        } else if (typeof window.openAddTransaction === "function") {
          window.openAddTransaction();
        }
      });
    }
  }

  function wireProfileTriggers(username) {
    const sidebarTrigger = document.getElementById("sidebarProfileTrigger");
    if (sidebarTrigger) sidebarTrigger.addEventListener("click", () => Router.navigate("profile"));
  }

  return { renderChrome, setActive, currentTopKey };
})();

const ProfileMenu = (function () {
  function openEditProfileModal(username) {
    DataStore.getProfile(username).then((profile) => {
      Modal.open(`
        <div class="modal-head"><h3>Edit Profil</h3><button class="modal-close" id="editProfileClose"><i data-lucide="x"></i></button></div>
        <div class="modal-body">
          <div class="form-group">
            <label>Foto Profil</label>
            <div style="display:flex;align-items:center;gap:12px;margin-top:4px;">
              ${profile.photo ? `<img src="${profile.photo}" style="width:48px;height:48px;border-radius:50%;object-fit:cover;">` : `<div style="width:48px;height:48px;border-radius:50%;background:var(--brand-300);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:18px;">${escapeHtml((profile.name || "U").charAt(0).toUpperCase())}</div>`}
              <button type="button" class="btn btn-sm btn-outline" id="editProfilePhotoBtn">Ganti</button>
            </div>
          </div>
          <div class="form-group" style="margin-top:14px;">
            <label>Nama Pengguna</label>
            <input type="text" class="form-control" id="editProfileName" value="${escapeHtml(profile.name || "")}" placeholder="Masukkan nama" maxlength="30">
            <span style="font-size:10.5px;color:var(--text-muted);margin-top:2px;display:block;" id="nameCharCount">${(profile.name || "").length}/30</span>
          </div>
          <div class="form-group">
            <label>Email</label>
            <input type="email" class="form-control" id="editProfileEmail" value="${escapeHtml(profile.email || "")}" readonly style="opacity:.6;cursor:not-allowed;background:var(--bg-elevated);">
          </div>
          <div class="form-error" id="editProfileError" style="display:none;"></div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-outline" id="editProfileCancel" type="button">Batal</button>
          <button class="btn btn-primary" id="editProfileSave" type="button"><span id="editProfileSaveLabel">Simpan</span><span id="editProfileSaveSpinner" class="spinner" hidden></span></button>
        </div>
        <input type="file" id="editProfilePhotoInput" accept="image/*" style="display:none;">`, { small: true });
      refreshIcons();
      document.getElementById("editProfileClose").onclick = Modal.close;
      document.getElementById("editProfileCancel").onclick = Modal.close;

      const nameInput = document.getElementById("editProfileName");
      const saveBtn = document.getElementById("editProfileSave");
      const saveLabel = document.getElementById("editProfileSaveLabel");
      const saveSpinner = document.getElementById("editProfileSaveSpinner");
      const errorEl = document.getElementById("editProfileError");
      const charCount = document.getElementById("nameCharCount");

      nameInput.addEventListener("input", () => {
        charCount.textContent = `${nameInput.value.length}/30`;
      });

      saveBtn.addEventListener("click", () => {
        const name = nameInput.value.trim();
        if (!name || name.length < 3) {
          errorEl.textContent = "Nama minimal 3 karakter.";
          errorEl.style.display = "block";
          return;
        }
        if (name.length > 30) {
          errorEl.textContent = "Nama maksimal 30 karakter.";
          errorEl.style.display = "block";
          return;
        }
        errorEl.style.display = "none";
        saveBtn.disabled = true;
        saveLabel.textContent = "Menyimpan...";
        saveSpinner.hidden = false;

        Promise.all([
          DataStore.saveProfile(username, { name }),
          window.FBAuth.updateProfileDisplayName(name).catch((err) => {
            console.error('[EditProfile] updateDisplayName failed:', err);
          }),
        ]).then(() => {
          Modal.close();
          Toast.success("Profil berhasil diperbarui.");
          Layout.renderChrome(currentSession);
        }).catch((err) => {
          console.error("[EditProfile]", err);
          errorEl.textContent = "Gagal menyimpan. Coba lagi.";
          errorEl.style.display = "block";
          saveBtn.disabled = false;
          saveLabel.textContent = "Simpan";
          saveSpinner.hidden = true;
        });
      });

      // Photo change (dengan resize + error handling)
      const photoBtn = document.getElementById("editProfilePhotoBtn");
      const photoInput = document.getElementById("editProfilePhotoInput");
      if (photoBtn) photoBtn.addEventListener("click", () => photoInput.click());
      if (photoInput) {
        photoInput.addEventListener("change", async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          try {
            if (!file.type || !file.type.startsWith("image/")) {
              Toast.error("File harus berupa gambar (JPG/PNG/dll).");
              photoInput.value = "";
              return;
            }
            const img = await readImageFromFile(file);
            const cropArea = await showCropModal(img.src, img);
            if (!cropArea) {
              photoInput.value = "";
              return;
            }
            const jpeg = await cropFromImg(img, cropArea, 300);

            console.log("[EditProfile] result size:", Math.round(jpeg.length / 1024), "KB");

            await DataStore.saveProfile(username, { photo: jpeg });
            Toast.success("Foto profil berhasil diperbarui.");
            photoInput.value = "";
            Modal.close();
            Layout.renderChrome(currentSession);
          } catch (err) {
            console.error("[EditProfile] photo upload error:", err);
            const msg = (err && err.message) || "Gagal mengunggah foto. Coba lagi.";
            Toast.error(msg);
            photoInput.value = "";
          }
        });
      }
    });
  }

  // ==== Crop modal interaktif (geser lingkaran) ====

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
            <div id="pmCropWindow" style="position:absolute;width:${CS}px;height:${CS}px;border:2px solid #fff;border-radius:50%;cursor:grab;top:${cy}px;left:${cx}px;box-shadow:0 0 0 9999px rgba(0,0,0,0.55);touch-action:none;"></div>
          </div>
          <p style="margin-top:8px;font-size:12px;color:var(--text-muted);">Seret lingkaran untuk memilih area foto</p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-outline" id="pmCropCancel">Batal</button>
          <button class="btn btn-primary" id="pmCropSave">Simpan</button>
        </div>`;
      Modal.open(html, { small: true });

      const win = document.getElementById("pmCropWindow");
      if (win) setupDrag(win, constrain, (x, y) => { cx = x; cy = y; });

      document.getElementById("pmCropCancel").onclick = () => Modal.close(() => resolve(null));
      document.getElementById("pmCropSave").onclick = () => {
        const natX = (cx - imgOffX) / scale;
        const natY = (cy - imgOffY) / scale;
        const natS = CS / scale;
        Modal.close(() => resolve({ x: natX, y: natY, size: natS }));
      };
    }).catch((err) => {
      console.error("[EditProfile] load error:", err);
      Toast.error("Gagal memuat data profil.");
    });
  }

  function setupDrag(el, constrainFn, onMove) {
    let dragging = false;
    let startX, startY, startLeft, startTop;

    function pointerDown(e) {
      dragging = true;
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
      const cx = e.type.startsWith("touch") ? e.touches[0].clientX : e.clientX;
      const cy = e.type.startsWith("touch") ? e.touches[0].clientY : e.clientY;
      const pos = constrainFn(startLeft + (cx - startX), startTop + (cy - startY));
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

  function cropFromImg(img, cropArea, outputSize) {
    return new Promise((resolve, reject) => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = outputSize;
        canvas.height = outputSize;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, cropArea.x, cropArea.y, cropArea.size, cropArea.size, 0, 0, outputSize, outputSize);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      } catch (err) {
        reject(new Error("Gagal memproses foto. Coba lagi."));
      }
    });
  }

  return { openEditProfileModal };
})();

const ProfileDrawer = (function () {
  let _initialized = false;
  let _isOpen = false;
  let _editOpen = false;
  let _pendingPhoto = null;
  let _currentProfile = null;

  async function ensureSettingView() {
    if (typeof SettingView === "undefined") {
      await loadScript("js/views/setting.js");
    }
  }

  function ensureDOM() {
    if (_initialized && document.getElementById("cfProfileDrawer")) return;
    _initialized = true;

    const wrap = document.createElement("div");
    wrap.id = "cfDrawerRoot";
    wrap.innerHTML = `
      <div id="cfDrawerBackdrop" class="cf-drawer-backdrop" aria-hidden="true"></div>
      <aside id="cfProfileDrawer" class="cf-drawer" role="dialog" aria-modal="true" aria-label="Panel Profil dan Pengaturan">
        <div class="cf-drawer-scroll">
          <header class="cf-drawer-head">
            <button id="cfOpenEditProfileBtn" type="button" aria-label="Edit profil" class="cf-drawer-profile-btn">
              <div class="cf-drawer-avatar-wrap">
                <div class="cf-drawer-avatar" id="cfDrawerAvatar">U</div>
                <span class="cfm-avatar-badge" aria-hidden="true">
                  <span class="material-symbols-outlined">edit</span>
                </span>
              </div>
              <div style="min-width:0;flex:1;">
                <h2 id="cfDrawerName" class="cf-drawer-name">User</h2>
                <p id="cfDrawerEmail" class="cf-drawer-email"></p>
              </div>
            </button>
            <button id="cfCloseDrawerBtn" type="button" aria-label="Tutup panel profil" class="cf-icon-circle-btn">
              <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
            </button>
          </header>

          <div class="cf-drawer-count">
            <p id="cfDrawerTxCount" class="cfm-mono-label" style="margin:0;text-align:center;">0 catatan tersimpan</p>
            <div class="cfm-divider"></div>
          </div>

          <button type="button" id="cfDrawerExportBtn" class="cf-export-card">
            <div class="cf-export-text">
              <span class="cf-export-title">Export data</span>
              <span class="cf-export-sub">Unduh catatanmu kapan saja</span>
            </div>
            <div class="cf-export-art">
              <svg viewBox="0 0 104 98" width="104" height="98" fill="none" aria-hidden="true">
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
              <span class="cf-export-arrow">
                <span class="material-symbols-outlined" style="font-size:17px;" aria-hidden="true">arrow_forward</span>
              </span>
            </div>
          </button>

          <section class="cf-drawer-group">
            <h3 class="cf-drawer-group-label">KELOLA</h3>
            <div class="cf-drawer-menu">
              <button type="button" id="cfDrawerWalletsBtn" class="cf-drawer-item">
                <div class="cf-drawer-item-left">
                  <div class="cf-drawer-ico is-sage">
                    <span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">account_balance_wallet</span>
                  </div>
                  <div style="min-width:0;">
                    <p class="cf-drawer-item-title">Dompet</p>
                    <p id="cfDrawerWalletsSub" class="cf-drawer-item-sub">0 dompet</p>
                  </div>
                </div>
                <span style="font-size:18px;color:var(--cf-muted);" aria-hidden="true">›</span>
              </button>

              <button type="button" id="cfDrawerCategoriesBtn" class="cf-drawer-item">
                <div class="cf-drawer-item-left">
                  <div class="cf-drawer-ico is-blush">
                    <span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">sell</span>
                  </div>
                  <div style="min-width:0;">
                    <p class="cf-drawer-item-title">Kategori</p>
                    <p id="cfDrawerCategoriesSub" class="cf-drawer-item-sub">0 kategori</p>
                  </div>
                </div>
                <span style="font-size:18px;color:var(--cf-muted);" aria-hidden="true">›</span>
              </button>

              <button type="button" id="cfDrawerSavingsBtn" class="cf-drawer-item">
                <div class="cf-drawer-item-left">
                  <div class="cf-drawer-ico is-sky">
                    <span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">savings</span>
                  </div>
                  <div style="min-width:0;">
                    <p class="cf-drawer-item-title">Tabungan</p>
                    <p id="cfDrawerSavingsSub" class="cf-drawer-item-sub">0 celengan</p>
                  </div>
                </div>
                <span style="font-size:18px;color:var(--cf-muted);" aria-hidden="true">›</span>
              </button>
            </div>
          </section>

          <div class="cfm-divider"></div>

          <section class="cf-drawer-group">
            <h3 class="cf-drawer-group-label">PREFERENSI</h3>
            <div class="cf-drawer-item" style="cursor:default;">
              <div class="cf-drawer-item-left">
                <div class="cf-drawer-ico is-lav">
                  <span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">dark_mode</span>
                </div>
                <span class="cf-drawer-item-title">Mode gelap</span>
              </div>
              <div class="cf-theme-switch" role="group" aria-label="Pilihan mode tampilan">
                <button id="cfThemeLightBtn" type="button" aria-pressed="true" aria-label="Mode terang" class="cf-theme-btn is-active">
                  <span class="material-symbols-outlined" style="font-size:17px;" aria-hidden="true">light_mode</span>
                </button>
                <button id="cfThemeDarkBtn" type="button" aria-pressed="false" aria-label="Mode gelap" class="cf-theme-btn">
                  <span class="material-symbols-outlined" style="font-size:17px;" aria-hidden="true">dark_mode</span>
                </button>
              </div>
            </div>
          </section>

          <div class="cf-drawer-footer">
            <button type="button" id="cfDrawerLogoutBtn" class="cf-logout-btn">
              <span class="cf-drawer-ico is-logout">
                <span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">logout</span>
              </span>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      <div id="cfEditSheetBackdrop" class="cf-sheet-backdrop" aria-hidden="true"></div>
      <section id="cfEditProfileSheet" class="cf-sheet" role="dialog" aria-modal="true" aria-labelledby="cfEditSheetTitle">
        <div class="cf-sheet-head">
          <h2 id="cfEditSheetTitle" class="cf-sheet-title">Edit profil</h2>
          <button id="cfCloseEditSheetBtn" type="button" aria-label="Tutup edit profil" class="cf-icon-circle-btn" style="background:var(--cf-bg);">
            <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
          </button>
        </div>

        <div class="cf-sheet-photo-box">
          <div id="cfEditPhotoPreview" class="cf-sheet-photo-preview">U</div>
          <label for="cfEditPhotoInput" class="cf-sheet-photo-btn">Ganti foto</label>
          <input id="cfEditPhotoInput" type="file" accept="image/*" style="display:none;">
        </div>

        <div class="cf-sheet-fields">
          <div class="cf-field-group">
            <div class="cf-field-label-row">
              <label for="cfEditNameInput" class="cfm-mono-xs">NAMA</label>
              <span id="cfEditNameCount" class="cfm-mono-xs" style="font-variant-numeric:tabular-nums;">0/30</span>
            </div>
            <input id="cfEditNameInput" type="text" maxlength="30" placeholder="Masukkan nama" class="cf-sheet-input">
          </div>
          <div class="cf-field-group">
            <label for="cfEditEmailInput" class="cfm-mono-xs">EMAIL</label>
            <input id="cfEditEmailInput" type="email" readonly class="cf-sheet-input">
          </div>
        </div>

        <button id="cfSaveProfileBtn" type="button" class="cf-sheet-save">Simpan</button>
      </section>`;

    document.body.appendChild(wrap);
    bindEvents();
  }

  function renderAvatarContent(el, photo, name) {
    if (!el) return;
    if (photo) {
      el.innerHTML = `<img src="${escapeHtml(photo)}" alt="${escapeHtml(name || "Profil")}">`;
    } else {
      el.textContent = (name || "U").charAt(0).toUpperCase();
    }
  }

  function syncThemeButtons(theme) {
    const isDark = theme === "dark";
    const lightBtn = document.getElementById("cfThemeLightBtn");
    const darkBtn = document.getElementById("cfThemeDarkBtn");
    if (lightBtn) {
      lightBtn.setAttribute("aria-pressed", String(!isDark));
      lightBtn.classList.toggle("is-active", !isDark);
    }
    if (darkBtn) {
      darkBtn.setAttribute("aria-pressed", String(isDark));
      darkBtn.classList.toggle("is-active", isDark);
    }
  }

  function syncNameState() {
    const input = document.getElementById("cfEditNameInput");
    const count = document.getElementById("cfEditNameCount");
    const saveBtn = document.getElementById("cfSaveProfileBtn");
    if (!input || !count || !saveBtn) return;
    const val = input.value;
    count.textContent = `${val.length}/30`;
    saveBtn.disabled = val.trim().length < 3;
  }

  function resizeImageToDataUrl(file, outputSize) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => reject(new Error("File gambar tidak valid."));
        img.onload = () => {
          const size = Math.min(img.naturalWidth, img.naturalHeight);
          const sx = Math.round((img.naturalWidth - size) / 2);
          const sy = Math.round((img.naturalHeight - size) / 2);
          const canvas = document.createElement("canvas");
          canvas.width = outputSize;
          canvas.height = outputSize;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, sx, sy, size, size, 0, 0, outputSize, outputSize);
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function openEditSheet() {
    const backdrop = document.getElementById("cfEditSheetBackdrop");
    const sheet = document.getElementById("cfEditProfileSheet");
    const preview = document.getElementById("cfEditPhotoPreview");
    const nameInput = document.getElementById("cfEditNameInput");
    const emailInput = document.getElementById("cfEditEmailInput");
    const photoInput = document.getElementById("cfEditPhotoInput");
    if (!backdrop || !sheet || !_currentProfile) return;

    _editOpen = true;
    _pendingPhoto = _currentProfile.photo || null;
    renderAvatarContent(preview, _pendingPhoto, _currentProfile.name);
    if (photoInput) photoInput.value = "";
    if (nameInput) nameInput.value = _currentProfile.name || "";
    if (emailInput) emailInput.value = _currentProfile.email || "";
    syncNameState();

    sheet.classList.add("is-visible");
    requestAnimationFrame(() => {
      backdrop.classList.add("is-open");
      sheet.classList.add("is-open");
    });
  }

  function closeEditSheet() {
    const backdrop = document.getElementById("cfEditSheetBackdrop");
    const sheet = document.getElementById("cfEditProfileSheet");
    if (!_editOpen || !backdrop || !sheet) return;
    _editOpen = false;
    backdrop.classList.remove("is-open");
    sheet.classList.remove("is-open");
    setTimeout(() => {
      if (!_editOpen) sheet.classList.remove("is-visible");
    }, 200);
  }

  function bindEvents() {
    const backdrop = document.getElementById("cfDrawerBackdrop");
    const closeBtn = document.getElementById("cfCloseDrawerBtn");
    const openEditBtn = document.getElementById("cfOpenEditProfileBtn");
    const closeEditBtn = document.getElementById("cfCloseEditSheetBtn");
    const editBackdrop = document.getElementById("cfEditSheetBackdrop");
    const photoInput = document.getElementById("cfEditPhotoInput");
    const nameInput = document.getElementById("cfEditNameInput");
    const saveBtn = document.getElementById("cfSaveProfileBtn");
    const lightBtn = document.getElementById("cfThemeLightBtn");
    const darkBtn = document.getElementById("cfThemeDarkBtn");
    const exportBtn = document.getElementById("cfDrawerExportBtn");
    const walletsBtn = document.getElementById("cfDrawerWalletsBtn");
    const categoriesBtn = document.getElementById("cfDrawerCategoriesBtn");
    const savingsBtn = document.getElementById("cfDrawerSavingsBtn");
    const logoutBtn = document.getElementById("cfDrawerLogoutBtn");

    if (backdrop) backdrop.addEventListener("click", close);
    if (closeBtn) closeBtn.addEventListener("click", close);
    if (openEditBtn) openEditBtn.addEventListener("click", openEditSheet);
    if (closeEditBtn) closeEditBtn.addEventListener("click", closeEditSheet);
    if (editBackdrop) editBackdrop.addEventListener("click", closeEditSheet);
    if (nameInput) nameInput.addEventListener("input", syncNameState);

    if (photoInput) {
      photoInput.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (!file.type || !file.type.startsWith("image/")) {
          Toast.error("File harus berupa gambar (JPG/PNG).");
          photoInput.value = "";
          return;
        }
        try {
          _pendingPhoto = await resizeImageToDataUrl(file, 300);
          renderAvatarContent(document.getElementById("cfEditPhotoPreview"), _pendingPhoto, nameInput ? nameInput.value : "U");
        } catch (err) {
          Toast.error(err.message || "Gagal memproses foto.");
        }
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener("click", async () => {
        const session = currentSession || SessionStore.get();
        if (!session || !nameInput) return;
        const nextName = nameInput.value.trim();
        if (nextName.length < 3 || nextName.length > 30) {
          Toast.error("Nama harus 3–30 karakter.");
          return;
        }
        saveBtn.disabled = true;
        saveBtn.textContent = "Menyimpan...";
        try {
          const updates = { name: nextName };
          if (_pendingPhoto !== (_currentProfile && _currentProfile.photo)) {
            updates.photo = _pendingPhoto;
          }
          await DataStore.saveProfile(session.username, updates);
          if (window.FBAuth && typeof window.FBAuth.updateProfileDisplayName === "function") {
            await window.FBAuth.updateProfileDisplayName(nextName).catch(() => {});
          }
          _currentProfile = Object.assign({}, _currentProfile, updates);
          document.getElementById("cfDrawerName").textContent = nextName;
          renderAvatarContent(document.getElementById("cfDrawerAvatar"), _currentProfile.photo, nextName);
          const dashName = document.getElementById("cfmGreetingName");
          if (dashName) dashName.textContent = nextName + ".";
          const dashAvatar = document.getElementById("cfmAvatarCircle");
          if (dashAvatar) renderAvatarContent(dashAvatar, _currentProfile.photo, nextName);
          Layout.renderChrome(session);
          Toast.success("Profil berhasil diperbarui.");
          closeEditSheet();
        } catch (err) {
          console.error("[ProfileDrawer] save error:", err);
          Toast.error("Gagal menyimpan profil.");
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = "Simpan";
        }
      });
    }

    function setTheme(nextTheme) {
      const session = currentSession || SessionStore.get();
      applyTheme(nextTheme);
      syncThemeButtons(nextTheme);
      if (session) {
        DataStore.saveSettings(session.username, { theme: nextTheme }).catch((err) => {
          console.error("[ProfileDrawer] save theme error:", err);
        });
      }
    }
    if (lightBtn) lightBtn.addEventListener("click", () => setTheme("light"));
    if (darkBtn) darkBtn.addEventListener("click", () => setTheme("dark"));

    if (exportBtn) {
      exportBtn.addEventListener("click", async () => {
        const session = currentSession || SessionStore.get();
        if (!session) return;
        close();
        await ensureSettingView();
        SettingView.openExportModal(session.username);
      });
    }
    if (walletsBtn) {
      walletsBtn.addEventListener("click", async () => {
        const session = currentSession || SessionStore.get();
        if (!session) return;
        close();
        await ensureSettingView();
        SettingView.openAccountManager(session.username);
      });
    }
    if (categoriesBtn) {
      categoriesBtn.addEventListener("click", async () => {
        const session = currentSession || SessionStore.get();
        if (!session) return;
        close();
        await ensureSettingView();
        SettingView.openCategoryManager(session.username);
      });
    }
    if (savingsBtn) {
      savingsBtn.addEventListener("click", async () => {
        const session = currentSession || SessionStore.get();
        if (!session) return;
        close();
        await ensureSettingView();
        SettingView.openSavingsModal(session.username);
      });
    }
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        close();
        Modal.confirmDialog({
          title: "Keluar dari akun ini?",
          message: "Kamu bisa masuk kembali kapan saja.",
          confirmLabel: "Keluar",
          onConfirm: doLogout,
        });
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (_editOpen) closeEditSheet();
      else if (_isOpen) close();
    });
  }

  async function refresh() {
    const session = currentSession || SessionStore.get();
    if (!session) return;
    ensureDOM();
    const username = session.username;
    try {
      const [profile, settings, accounts, transactions, savings, categories] = await Promise.all([
        DataStore.getProfile(username),
        DataStore.getSettings(username),
        DataStore.getAccounts(username),
        DataStore.getTransactions(username),
        DataStore.getSavingsTargets(username),
        DataStore.getCategories(username),
      ]);
      _currentProfile = profile || {};
      const name = _currentProfile.name || "User";
      const allTx = transactions || [];
      const accList = accounts || [];
      const savList = savings || [];
      const catCount = (categories && categories.length)
        ? categories.length
        : ((categories && (categories.income || categories.expense))
          ? (categories.income || []).length + (categories.expense || []).length
          : 0);

      const wealth = DataStore.computeTotalWealth(allTx, accList, savList);
      document.getElementById("cfDrawerName").textContent = name;
      document.getElementById("cfDrawerEmail").textContent = _currentProfile.email || "";
      renderAvatarContent(document.getElementById("cfDrawerAvatar"), _currentProfile.photo, name);
      document.getElementById("cfDrawerTxCount").textContent = `${allTx.length} catatan tersimpan`;
      document.getElementById("cfDrawerWalletsSub").textContent = `${accList.length} dompet · ${formatRupiah(wealth.dompet)}`;
      document.getElementById("cfDrawerCategoriesSub").textContent = `${catCount} kategori`;
      document.getElementById("cfDrawerSavingsSub").textContent = `${savList.length} celengan · ${formatRupiah(wealth.tabungan)}`;
      syncThemeButtons((settings && settings.theme) || document.documentElement.getAttribute("data-theme") || "light");
    } catch (err) {
      console.error("[ProfileDrawer] refresh error:", err);
    }
  }

  function open() {
    if (window.QuickPickSheet) window.QuickPickSheet.close();
    ensureDOM();
    _isOpen = true;
    document.getElementById("cfDrawerBackdrop").classList.add("is-open");
    document.getElementById("cfProfileDrawer").classList.add("is-open");
    refresh();
  }

  function close() {
    if (!_isOpen) return;
    _isOpen = false;
    closeEditSheet();
    const backdrop = document.getElementById("cfDrawerBackdrop");
    const drawer = document.getElementById("cfProfileDrawer");
    if (backdrop) backdrop.classList.remove("is-open");
    if (drawer) drawer.classList.remove("is-open");
  }

  return { open, close, refresh };
})();
window.ProfileDrawer = ProfileDrawer;

const QuickPickSheet = (function () {
  let _init = false;
  let _open = false;

  function ensureDOM() {
    if (_init && document.getElementById("cfQuickPickSheet")) return;
    _init = true;
    const wrap = document.createElement("div");
    wrap.id = "cfQuickPickRoot";
    wrap.innerHTML = `
      <div id="cfQuickPickBackdrop" class="cf-sheet-backdrop" aria-hidden="true"></div>
      <section id="cfQuickPickSheet" class="cfm-qp-sheet" role="dialog" aria-modal="true" aria-labelledby="cfQuickPickTitle">
        <div class="cfm-qp-handle" aria-hidden="true"></div>
        <header style="display:flex;flex-direction:column;gap:4px;">
          <p class="cfm-mono-xs" style="margin:0;letter-spacing:0.1em;">+ CATAT BARU</p>
          <h2 id="cfQuickPickTitle" style="font-family:var(--cf-font-display);font-weight:600;font-size:26px;line-height:32px;letter-spacing:-0.02em;color:var(--cf-ink);margin:0;">Mau catat apa?</h2>
        </header>

        <button type="button" data-pick-type="expense" class="cfm-qp-main">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;">
            <span style="font-family:var(--cf-font-display);font-weight:700;font-size:24px;line-height:1;" aria-hidden="true">−</span>
            <span class="cfm-qp-badge">BIASANYA</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:2px;">
            <span style="font-family:var(--cf-font-display);font-weight:600;font-size:22px;line-height:26px;">Pengeluaran</span>
            <span style="font-family:var(--cf-font-body);font-weight:500;font-size:12px;line-height:17px;">belanja, makan, transport</span>
          </div>
        </button>

        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;">
          <button type="button" data-pick-type="income" class="cfm-qp-subcard">
            <span style="font-family:var(--cf-font-display);font-weight:700;font-size:22px;line-height:1;color:var(--cf-sage-ink);" aria-hidden="true">+</span>
            <div style="display:flex;flex-direction:column;gap:2px;">
              <span style="font-family:var(--cf-font-display);font-weight:600;font-size:18px;line-height:22px;color:var(--cf-ink);">Pendapatan</span>
              <span style="font-family:var(--cf-font-body);font-size:12px;line-height:16px;color:var(--cf-muted);">gaji, tips, bonus</span>
            </div>
          </button>

          <button type="button" data-pick-type="transfer" class="cfm-qp-subcard">
            <span style="font-family:var(--cf-font-display);font-weight:700;font-size:20px;line-height:1;color:var(--cf-accent-ink);" aria-hidden="true">↔</span>
            <div style="display:flex;flex-direction:column;gap:2px;">
              <span style="font-family:var(--cf-font-display);font-weight:600;font-size:18px;line-height:22px;color:var(--cf-ink);">Transfer</span>
              <span style="font-family:var(--cf-font-body);font-size:12px;line-height:16px;color:var(--cf-muted);">antar dompet</span>
            </div>
          </button>
        </div>

        <button type="button" id="cfQuickPickCancel" class="cfm-qp-cancel">Batal</button>
      </section>`;
    document.body.appendChild(wrap);

    const backdrop = document.getElementById("cfQuickPickBackdrop");
    const cancelBtn = document.getElementById("cfQuickPickCancel");
    if (backdrop) backdrop.addEventListener("click", close);
    if (cancelBtn) cancelBtn.addEventListener("click", close);

    wrap.querySelectorAll("[data-pick-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pickedType = btn.getAttribute("data-pick-type") || "expense";
        close();
        if (typeof window.openAddTransaction === "function") {
          window.openAddTransaction(pickedType);
        }
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && _open) close();
    });
  }

  function open() {
    if (window.ProfileDrawer) window.ProfileDrawer.close();
    ensureDOM();
    _open = true;
    const backdrop = document.getElementById("cfQuickPickBackdrop");
    const sheet = document.getElementById("cfQuickPickSheet");
    if (!backdrop || !sheet) return;
    sheet.classList.add("is-visible");
    requestAnimationFrame(() => {
      backdrop.classList.add("is-open");
      sheet.classList.add("is-open");
    });
  }

  function close() {
    if (!_open) return;
    _open = false;
    const backdrop = document.getElementById("cfQuickPickBackdrop");
    const sheet = document.getElementById("cfQuickPickSheet");
    if (backdrop) backdrop.classList.remove("is-open");
    if (sheet) sheet.classList.remove("is-open");
    setTimeout(() => {
      if (!_open && sheet) sheet.classList.remove("is-visible");
    }, 220);
  }

  return { open, close };
})();
window.QuickPickSheet = QuickPickSheet;

