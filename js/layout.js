const Layout = (function () {
  const NAV_ITEMS = [
    { key: "dashboard", label: "Dashboard", icon: "layout-dashboard" },
    { key: "transaction", label: "Transaksi", icon: "arrow-left-right" },
    { key: "insight", label: "Insight", icon: "pie-chart" },
    { key: "profile", label: "Profil", icon: "user" },
  ];
  const BN_ICONS = { dashboard: "layout-dashboard", transaction: "arrow-left-right", insight: "pie-chart", profile: "user" };
  const BN_LABELS = { dashboard: "Beranda", transaction: "Catatan", insight: "Insight", profile: "Profil" };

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
    document.querySelectorAll(".bn-item[data-key]").forEach((el) => el.classList.toggle("active", el.dataset.key === activeKey));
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
    const left = NAV_ITEMS.slice(0, 2), right = NAV_ITEMS.slice(2);
    const item = (i) => `<a class="bn-item" href="#/${i.key}" data-key="${i.key}"><i data-lucide="${BN_ICONS[i.key] || i.icon}"></i><span class="bn-label">${BN_LABELS[i.key] || i.label}</span></a>`;
    root.innerHTML = `
      ${left.map(item).join("")}
      <div class="bn-fab-wrap"><button class="bn-fab" id="bnFabBtn" type="button" aria-label="Catat Transaksi"><i data-lucide="plus"></i></button></div>
      ${right.map(item).join("")}`;
    // Ketuk + langsung membuka popup isi transaksi (tanpa menu perantara).
    const fabBtn = document.getElementById("bnFabBtn");
    if (fabBtn) {
      fabBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (typeof window.openAddTransaction === "function") {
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

