const ProfileView = (function () {
  let _activeConnUnsub = null;

  function cleanupConnListener() {
    if (_activeConnUnsub) {
      _activeConnUnsub();
      _activeConnUnsub = null;
    }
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
      <div class="prf-page">
        <header class="prf-head">
          <div class="prf-head-main">
            <h1 class="prf-head-title">Profil</h1>
            <p class="prf-head-sub">Kelola akun dan pengaturan</p>
          </div>
        </header>
        <section class="doodle-card prf-card">
          ${ScrapDeco.deco("prfCard")}
          <div id="profileContent"></div>
        </section>
      </div>`;

    Promise.all([
      DataStore.getProfile(username),
      DataStore.getSettings(username),
      DataStore.getAccounts(username),
      DataStore.getTransactions(username),
      DataStore.getSavingsTargets(username),
    ])
      .then(([profile, settings, accounts, transactions, savings]) => {
        const content = document.getElementById("profileContent");
        if (!content) return;
        const counts = {
          accounts: (accounts || []).length,
          transactions: (transactions || []).length,
          savings: (savings || []).length,
        };
        content.innerHTML = buildProfileHTML(profile || {}, settings || {}, counts);
        wire(content, username);
        refreshIcons();
      })
      .catch((err) => {
        console.error("[ProfileView] render error:", err);
        Toast.error("Gagal memuat data profil.");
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
